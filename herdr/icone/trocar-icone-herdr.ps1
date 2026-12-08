# Troca o ícone embutido no herdr-app.exe pelo solarius.ico.
# Rode de novo depois de cada atualização do HERDR (com o HERDR fechado).
# Para voltar atrás: copie herdr-app.exe.original-backup por cima de herdr-app.exe.
param(
  [string]$Exe = "$env:LOCALAPPDATA\Programs\herdr-app\herdr-app.exe",
  [string]$Ico = "$PSScriptRoot\solarius.ico"
)
$ErrorActionPreference = 'Stop'
if (Get-Process herdr-app -ErrorAction SilentlyContinue) { throw "Feche o HERDR antes de trocar o ícone." }
$backup = "$Exe.original-backup"
if (-not (Test-Path $backup)) { Copy-Item $Exe $backup }

Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.IO;
using System.Runtime.InteropServices;
public static class IconSwap {
  [DllImport("kernel32", SetLastError=true, CharSet=CharSet.Unicode)] static extern IntPtr LoadLibraryEx(string f, IntPtr h, uint fl);
  [DllImport("kernel32")] static extern bool FreeLibrary(IntPtr h);
  delegate bool EnumName(IntPtr h, IntPtr type, IntPtr name, IntPtr p);
  delegate bool EnumLang(IntPtr h, IntPtr type, IntPtr name, ushort lang, IntPtr p);
  [DllImport("kernel32")] static extern bool EnumResourceNames(IntPtr h, IntPtr type, EnumName cb, IntPtr p);
  [DllImport("kernel32")] static extern bool EnumResourceLanguages(IntPtr h, IntPtr type, IntPtr name, EnumLang cb, IntPtr p);
  [DllImport("kernel32")] static extern IntPtr FindResourceEx(IntPtr h, IntPtr type, IntPtr name, ushort lang);
  [DllImport("kernel32")] static extern IntPtr LoadResource(IntPtr h, IntPtr r);
  [DllImport("kernel32")] static extern IntPtr LockResource(IntPtr r);
  [DllImport("kernel32")] static extern uint SizeofResource(IntPtr h, IntPtr r);
  [DllImport("kernel32", SetLastError=true, CharSet=CharSet.Unicode)] static extern IntPtr BeginUpdateResource(string f, bool del);
  [DllImport("kernel32", SetLastError=true)] static extern bool UpdateResource(IntPtr h, IntPtr type, IntPtr name, ushort lang, byte[] data, uint size);
  [DllImport("kernel32", SetLastError=true)] static extern bool EndUpdateResource(IntPtr h, bool discard);
  static readonly IntPtr RT_ICON = (IntPtr)3, RT_GROUP_ICON = (IntPtr)14;
  static bool IsInt(IntPtr p) { return ((long)p >> 16) == 0; }

  public static string Run(string exe, string ico) {
    // 1) Ler o que existe: grupos de ícone, línguas e IDs de RT_ICON.
    IntPtr m = LoadLibraryEx(exe, IntPtr.Zero, 0x2 | 0x20);
    if (m == IntPtr.Zero) throw new Exception("Não abri o exe: " + Marshal.GetLastWin32Error());
    var groups = new List<IntPtr>(); var iconIds = new List<int>();
    EnumResourceNames(m, RT_GROUP_ICON, (h,t,n,p) => { if (!IsInt(n)) throw new Exception("Grupo de ícone com nome de texto; não suportado."); groups.Add(n); return true; }, IntPtr.Zero);
    EnumResourceNames(m, RT_ICON, (h,t,n,p) => { if (IsInt(n)) iconIds.Add((int)n); return true; }, IntPtr.Zero);
    if (groups.Count == 0) throw new Exception("O exe não tem ícone embutido.");
    IntPtr g = groups[0]; ushort lang = 0;
    EnumResourceLanguages(m, RT_GROUP_ICON, g, (h,t,n,l,p) => { lang = l; return false; }, IntPtr.Zero);
    IntPtr r = FindResourceEx(m, RT_GROUP_ICON, g, lang);
    byte[] oldGrp = new byte[SizeofResource(m, r)];
    Marshal.Copy(LockResource(LoadResource(m, r)), oldGrp, 0, oldGrp.Length);
    var oldIcons = new List<int>();
    int oldCount = BitConverter.ToUInt16(oldGrp, 4);
    for (int i = 0; i < oldCount; i++) oldIcons.Add(BitConverter.ToUInt16(oldGrp, 6 + 14*i + 12));
    var oldIconLang = new Dictionary<int, ushort>();
    foreach (int id in oldIcons) { ushort il = lang; EnumResourceLanguages(m, RT_ICON, (IntPtr)id, (h,t,n,l,p) => { il = l; return false; }, IntPtr.Zero); oldIconLang[id] = il; }
    FreeLibrary(m);

    // 2) Ler o .ico.
    byte[] d = File.ReadAllBytes(ico);
    int count = BitConverter.ToUInt16(d, 4);
    int nextId = 1; foreach (int id in iconIds) if (id >= nextId) nextId = id + 1;
    var grp = new MemoryStream(); var w = new BinaryWriter(grp);
    w.Write((ushort)0); w.Write((ushort)1); w.Write((ushort)count);

    // 3) Gravar: apagar os ícones antigos do grupo, pôr os novos e o grupo novo.
    IntPtr u = BeginUpdateResource(exe, false);
    if (u == IntPtr.Zero) throw new Exception("BeginUpdateResource falhou: " + Marshal.GetLastWin32Error());
    try {
      foreach (int id in oldIcons) UpdateResource(u, RT_ICON, (IntPtr)id, oldIconLang[id], null, 0);
      for (int i = 0; i < count; i++) {
        int o = 6 + 16*i;
        uint size = BitConverter.ToUInt32(d, o + 8), off = BitConverter.ToUInt32(d, o + 12);
        byte[] img = new byte[size]; Array.Copy(d, off, img, 0, size);
        int id = nextId + i;
        if (!UpdateResource(u, RT_ICON, (IntPtr)id, lang, img, size)) throw new Exception("UpdateResource RT_ICON falhou: " + Marshal.GetLastWin32Error());
        w.Write(d[o]); w.Write(d[o+1]); w.Write(d[o+2]); w.Write((byte)0);
        w.Write((ushort)1); w.Write(BitConverter.ToUInt16(d, o + 6)); w.Write(size); w.Write((ushort)id);
      }
      byte[] gb = grp.ToArray();
      if (!UpdateResource(u, RT_GROUP_ICON, g, lang, gb, (uint)gb.Length)) throw new Exception("UpdateResource RT_GROUP_ICON falhou: " + Marshal.GetLastWin32Error());
    } catch { EndUpdateResource(u, true); throw; }
    if (!EndUpdateResource(u, false)) throw new Exception("EndUpdateResource falhou: " + Marshal.GetLastWin32Error());
    return "Grupo " + (int)g + " (língua " + lang + "): " + oldCount + " ícones antigos trocados por " + count + " novos.";
  }
}
'@
[IconSwap]::Run($Exe, $Ico)

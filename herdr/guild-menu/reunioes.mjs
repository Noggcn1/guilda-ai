import { readFileSync, readdirSync, lstatSync } from "node:fs";
import { homedir } from "node:os";
import { join, isAbsolute } from "node:path";

try {
  const base = process.platform === "win32" ? "Music" : process.platform === "darwin" ? "Movies" : "Documents";
  let raiz = join(homedir(), base, "meetily-recordings");
  if (process.env.APPDATA) {
    try {
      const prefs = JSON.parse(readFileSync(join(process.env.APPDATA, "com.meetily.ai", "recording_preferences.json"), "utf8"));
      const dir = prefs.preferences?.save_folder;
      if (dir && isAbsolute(dir)) raiz = dir;
    } catch (e) { if (e.code !== "ENOENT") throw e; }
  }
  const items = [];
  let dirs = [];
  try { dirs = readdirSync(raiz, { withFileTypes: true }); }
  catch (e) { if (e.code !== "ENOENT") throw e; }
  for (const d of dirs) {
    if (!d.isDirectory()) continue;
    const path = join(raiz, d.name, "transcripts.json");
    try {
      const st = lstatSync(path);
      if (st.isFile() && st.size) items.push({ path, name: d.name, time: st.mtimeMs });
    } catch (e) { if (e.code !== "ENOENT") throw e; }
  }
  console.log(JSON.stringify({ raiz, items: items.sort((a,b) => b.time - a.time) }));
} catch (e) { console.log(JSON.stringify({ error: e.message })); }

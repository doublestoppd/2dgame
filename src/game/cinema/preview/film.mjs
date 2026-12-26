#!/usr/bin/env node
// Contact sheets and frames of the cutscenes, without a browser. From the project folder:
//
//   node src/game/cinema/preview/film.mjs list
//   node src/game/cinema/preview/film.mjs shot a1_lake [--state predawn] [--at 0,1.5,4] [--n 6] [--dur 8] [--set line=true] [--calm] [--watch]
//   node src/game/cinema/preview/film.mjs scene sample_dawn [--step 0.5] [--calm] [--map overworld --spawn intro_fish]
//   node src/game/cinema/preview/film.mjs script '[["bars"],["wait",1]]'
//   node src/game/cinema/preview/film.mjs record sample_dawn [--fps 30]      (frames, and an .mp4 where ffmpeg is installed)
//
// Pictures go to $CINE_OUT, or the folder given with --out (default ../cine/sheets when ../cine exists, else ./sheets).
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { deflateSync } from 'node:zlib';
import { createServer } from 'vite';

const [cmd = 'list', name = '', ...rest] = process.argv.slice(2);
const opt = {};
for (let i = 0; i < rest.length; i++) if (rest[i].startsWith('--')) opt[rest[i].slice(2)] = rest[i + 1] && !rest[i + 1].startsWith('--') ? rest[++i] : true;
const shared = resolve('../cine');
const out = resolve(String(opt.out ?? process.env.CINE_OUT ?? (existsSync(shared) ? `${shared}/sheets` : 'sheets')));
mkdirSync(out, { recursive: true });

const table = Int32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c; });
const crc = (b) => { let c = -1; for (const x of b) c = table[(c ^ x) & 255] ^ (c >>> 8); return (c ^ -1) >>> 0; };
const chunk = (type, data) => { const b = Buffer.alloc(data.length + 12); b.writeUInt32BE(data.length); b.write(type, 4, 'latin1'); data.copy(b, 8); b.writeUInt32BE(crc(b.subarray(4, data.length + 8)), data.length + 8); return b; };
function png(img) {
  const raw = Buffer.alloc((img.width * 3 + 1) * img.height);
  for (let y = 0, o = 0, i = 0; y < img.height; y++) { o++; for (let x = 0; x < img.width; x++, i += 4) { raw[o++] = img.data[i]; raw[o++] = img.data[i + 1]; raw[o++] = img.data[i + 2]; } }
  const head = Buffer.alloc(13); head.writeUInt32BE(img.width); head.writeUInt32BE(img.height, 4); head[8] = 8; head[9] = 2;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('IDAT', deflateSync(raw, { level: 6 })), chunk('IEND', Buffer.alloc(0))]);
}
const save = (file, img) => { writeFileSync(`${out}/${file}.png`, png(img)); console.log(`${out}/${file}.png`); };
const value = (v) => (v === 'true' ? true : v === 'false' ? false : v !== '' && !Number.isNaN(Number(v)) ? Number(v) : v);
const place = { map: opt.map, spawn: opt.spawn, calm: opt.calm === true, read: opt.read ? Number(opt.read) : undefined };
for (const k of Object.keys(place)) if (place[k] === undefined) delete place[k];
const zoom = Number(opt.zoom ?? 4);

const server = await createServer({ configFile: false, root: process.cwd(), logLevel: 'error', server: { middlewareMode: true, hmr: false, ws: false, watch: opt.watch ? {} : null }, optimizeDeps: { noDiscovery: true, include: [] }, appType: 'custom' });
const load = () => server.ssrLoadModule('/src/game/cinema/preview/render.ts');
async function run() {
  const r = await load();
  if (cmd === 'list') {
    console.log('Shots:'); for (const id of r.shotIds()) console.log(`  ${id}  ${r.statesOf(id).join(' | ')}`);
    console.log('Scenes:'); for (const id of r.sceneIds()) console.log(`  ${id}`);
  } else if (cmd === 'shot') {
    const look = Object.fromEntries(String(opt.set ?? '').split(',').filter(Boolean).map((kv) => { const [k, v = 'true'] = kv.split('='); return [k, value(v)]; }));
    const s = r.shotSheet(name, { state: opt.state, look, dur: opt.dur && Number(opt.dur), n: opt.n && Number(opt.n), at: opt.at && String(opt.at).split(',').map(Number), zoom, calm: opt.calm === true });
    save(`${name.replace(/:/g, '_')}${opt.state ? `_${opt.state}` : ''}${opt.calm ? '_calm' : ''}`, s.image);
    s.notes.forEach((n) => console.log(n));
  } else if (cmd === 'scene') {
    const s = r.sceneSheet(name, { ...place, step: opt.step && Number(opt.step), zoom });
    save(`scene_${name}${opt.calm ? '_calm' : ''}`, s.image);
    s.notes.forEach((n) => console.log(n));
    console.log(`all its drawings: ${Math.round(r.paintTime(name))} ms on this machine`);
  } else if (cmd === 'record' || cmd === 'script') {
    const what = cmd === 'script' ? JSON.parse(name) : name;
    const id = cmd === 'script' ? String(opt.name ?? 'script') : name;
    const fps = Number(opt.fps ?? (cmd === 'script' ? 4 : 30));
    const dir = `${out}/${id}_frames`;
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    let i = 0;
    r.play(what, fps, (img) => writeFileSync(`${dir}/${String(i++).padStart(5, '0')}.png`, png(img)), place).forEach((n) => console.log(n));
    console.log(`${i} frames in ${dir}`);
    if (cmd === 'record') {
      const f = spawnSync('ffmpeg', ['-y', '-loglevel', 'error', '-framerate', String(fps), '-i', `${dir}/%05d.png`, '-vf', 'scale=iw*2:ih*2:flags=neighbor', '-pix_fmt', 'yuv420p', '-crf', '16', `${out}/${id}.mp4`]);
      if (f.status === 0) { console.log(`${out}/${id}.mp4`); if (!opt.keep) rmSync(dir, { recursive: true, force: true }); }
    }
  } else console.log('Say one of: list, shot, scene, script, record. See the top of film.mjs.');
}
try { await run(); } catch (e) { console.error(String(e?.stack ?? e)); process.exitCode = 1; }
if (opt.watch) {
  console.log('Watching. Save a file to draw again; Ctrl+C to stop.');
  let t = null;
  server.watcher.on('change', (f) => { if (!f.includes('/src/')) return; clearTimeout(t); t = setTimeout(async () => { server.moduleGraph.invalidateAll(); try { await run(); } catch (e) { console.error(String(e?.message ?? e)); } }, 150); });
} else { await server.close(); process.exit(); }

// Render a real camera move of a 3D room as video (30 fps), instead of stills.
// Usage: node studio/3d/seq.js <body> <shots.js> <out.mp4> [shot,shot,…] [step]
//   <shots.js> exports [{ name, dur, at: u => ({ pos, tgt, fov, state }) }] with u = seconds inside the shot. Works with every body (window.setCam is in tail.html).
//   [shot,…] renders only these shots; [step] renders every n-th frame to <out>_NNNN.jpg for a quick check (no mp4).
const { chromium } = (() => { try { return require('playwright'); } catch { return require('/opt/node22/lib/node_modules/playwright'); } })();
const fs = require('fs'), path = require('path'), http = require('http'), { spawn } = require('child_process');
const [,, body, shotsFile, out, only, step] = process.argv;
const W = 1080, H = 1920, FPS = 30, dir = __dirname, page = `_seq_${body}_${process.pid}.html`;
let shots = require(path.resolve(shotsFile)); if (only) shots = shots.filter(s => only.split(',').includes(s.name));
fs.writeFileSync(path.join(dir, page), ['head.html', `bodies/${body}.html`, 'tail.html'].map(f => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n'));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json' };
const server = http.createServer((q, res) => {
  const f = path.join(dir, decodeURIComponent(new URL(q.url, 'http://x').pathname));
  if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
}).listen(0, '127.0.0.1', async () => {
  const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
  const p = await b.newPage({ viewport: { width: W, height: H } });
  p.on('pageerror', e => { console.log('PAGEERR', e.message); process.exit(1); });
  await p.addInitScript(`window.RW=${W};window.RH=${H};`);
  await p.goto(`http://127.0.0.1:${server.address().port}/${page}`); await p.waitForFunction('window.READY === true', null, { timeout: 180000 });
  const ff = step ? null : spawn('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-c:v', 'libx264', '-preset', 'medium', '-crf', '14', '-pix_fmt', 'yuv420p', out], { stdio: ['pipe', 'inherit', 'inherit'] });
  const t0 = Date.now(); let k = 0;
  for (const s of shots) for (let n = 0; n < Math.round(s.dur * FPS); n += +(step || 1)) {
    const f = s.at(n / FPS);
    const d = await p.evaluate(f => { window.setCam(f.pos, f.tgt, f.fov); window.setState(f.state); return window.render('x'); }, f);
    const buf = Buffer.from(d.split(',')[1], 'base64');
    if (ff) { if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r)); } else fs.writeFileSync(`${out}_${s.name}_${String(n).padStart(4, '0')}.jpg`, buf);
    if (++k % 30 === 0) console.log(s.name, n, ((Date.now() - t0) / k / 1000).toFixed(2) + ' s/frame');
  }
  if (ff) { ff.stdin.end(); await new Promise(r => ff.on('close', r)); }
  await b.close(); server.close(); fs.unlinkSync(path.join(dir, page));
  console.log('done', k, 'frames', ((Date.now() - t0) / 1000).toFixed(0) + 's');
});

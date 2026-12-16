#!/usr/bin/env node
// Take a screenshot of the running game in headless Chromium.
//
//   node tools/shot.mjs "<query>" out.png [--wait ms] [--size 1280x720] [--eval "js"] [--keys "KeyJ,Space"]
//
// <query> is the page query string, e.g.
//   "?debug=match&chars=brann,brann&stage=plaza&cpu=5,5&t=600&freeze=1"
//   debug=match  jump straight into a match      chars=a,b[,c,d]  fighters
//   cpu=5,5      CPU level per fighter (0=human) t=N              simulate N frames first
//   freeze=1     stop after t frames (deterministic screenshot)
//   hit=1        show hitboxes                   stage=<id>       stage
//   pal=0,1      palette per fighter             training=1       training mode
// --keys presses the given key codes for a moment before the screenshot.
// Prints any page errors; exits 1 if there were errors.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = process.argv.slice(2);
const pos = args.filter((a, i) => !a.startsWith('--') && !(args[i - 1] || '').startsWith('--'));
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : args[i + 1]; };
const query = pos[0] || '';
const out = pos[1] || path.join(root, 'scratch', 'shot.png');
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.json': 'application/json' };

export function serve(dir = root) {
  return new Promise((resolve) => {
    const srv = http.createServer((req, res) => {
      let p = decodeURIComponent(req.url.split('?')[0]);
      if (p === '/') p = '/index.html';
      const file = path.join(dir, p);
      if (!file.startsWith(dir) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      fs.createReadStream(file).pipe(res);
    });
    srv.listen(0, '127.0.0.1', () => resolve({ srv, url: `http://127.0.0.1:${srv.address().port}` }));
  });
}

if (import.meta.url === new URL('file://' + process.argv[1]).href) {
  const { srv, url } = await serve();
  const [w, h] = String(opt('size', '1280x720')).split('x').map(Number);
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  await page.goto(url + '/index.html' + query);
  try { await page.waitForFunction('window.__ready === true', null, { timeout: 60000 }); }
  catch (e) { errors.push('timeout waiting for __ready'); }
  const keys = opt('keys');
  if (keys) { for (const kk of keys.split(',')) { await page.keyboard.down(kk); await page.waitForTimeout(80); await page.keyboard.up(kk); await page.waitForTimeout(120); } }
  const ev = opt('eval');
  if (ev) { try { const r = await page.evaluate(ev); if (r !== undefined) console.log('eval:', JSON.stringify(r)); } catch (e) { errors.push('eval: ' + e.message); } }
  await page.waitForTimeout(+opt('wait', 300));
  const pageErrors = await page.evaluate('window.__errors || []');
  for (const e of pageErrors) errors.push('page: ' + e);
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  await page.screenshot({ path: out });
  await browser.close(); srv.close();
  console.log('wrote', out);
  if (errors.length) { console.log('ERRORS:\n  ' + [...new Set(errors)].join('\n  ')); process.exit(1); }
}

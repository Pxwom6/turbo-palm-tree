#!/usr/bin/env node
// Bundle the whole game into ONE self-contained HTML file: dist/skybreak.html
// (no assets — every sprite, stage and sound is generated at runtime).
//   node tools/build.mjs [--out dist/skybreak.html] [--no-minify]
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i < 0 ? d : (args[i + 1] && !args[i + 1].startsWith('--') ? args[i + 1] : true); };
const out = path.resolve(root, opt('out', 'dist/skybreak.html'));

const res = await build({
  entryPoints: [path.join(root, 'src/main.js')],
  bundle: true, format: 'esm', target: 'es2020', write: false,
  minify: !opt('no-minify'), legalComments: 'none', logLevel: 'warning',
  // Character/stage modules are imported with static paths through the
  // registries; the template-literal import in chardef.js is Node-tool only.
  external: [],
  plugins: [{
    // A roster/stage file that does not exist (yet) becomes an empty module,
    // exactly like the dev server's 404 (the registries skip it).
    name: 'optional-content',
    setup(b) {
      b.onResolve({ filter: /^\.\/[a-z]+\.js$/ }, (a) => {
        if (!/src[\\/](chars|stages)$/.test(a.resolveDir)) return undefined;
        const p = path.join(a.resolveDir, a.path);
        if (fs.existsSync(p)) return { path: p };
        console.warn('  (missing, skipped) ' + path.relative(root, p));
        return { path: p, namespace: 'empty' };
      });
      b.onLoad({ filter: /.*/, namespace: 'empty' }, () => ({ contents: 'export default null;', loader: 'js' }));
    },
  }],
});
let js = res.outputFiles[0].text;
js = js.replace(/<\/script/gi, '<\\/script');

const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8')
  .replace(/<script type="module" src="src\/main.js"><\/script>/, () => `<script type="module">\n${js}\n</script>`);
if (!html.includes(js.slice(0, 50))) throw new Error('failed to inline the bundle');
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, html);
console.log(`wrote ${path.relative(root, out)} (${(html.length / 1024).toFixed(0)} KiB)`);

// Rebuild the self-contained offline and GitHub Pages version with Node.js.
const fs = require('node:fs');
const path = require('node:path');
const read = (name) => fs.readFileSync(path.join(__dirname, name), 'utf8');
const modules = ['data', 'geometry', 'motor', 'app', 'signals', 'diagnostics', 'simulation'];
const app = modules.map((name) => read('src/' + name + '.js')).join('\n');
const bundle = '(()=>{\n' + read('vendor/runtime.js') + app + '\n})();';
new Function(bundle); // Fail on invalid syntax before writing the result.
const page = read('src/index.html')
  .replace('<!--DIAGNOSTICS-->', () => read('src/diagnostics.html'))
  .replace('/*CSS*/', () => read('src/style.css') + '\n' + read('src/diagnostics.css'))
  .replace('/*APP*/', () => bundle.replace(/<\/script/gi, '<\\/script'));
const out = path.join(__dirname, 'docs');
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, 'index.html'), page);
fs.writeFileSync(path.join(out, '.nojekyll'), '');

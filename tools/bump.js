// Cambia la versión en js/config.js y en sw.js. Uso: node tools/bump.js 1.2.3
const fs = require('fs'), path = require('path');
const v = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(v || '')) { console.error('Uso: node tools/bump.js 1.2.3'); process.exit(1); }
const root = path.join(__dirname, '..');
const edit = (f, re, rep) => { const p = path.join(root, f); const t = fs.readFileSync(p, 'utf8'); if (!re.test(t)) throw new Error('No encontré la versión en ' + f); fs.writeFileSync(p, t.replace(re, rep)); };
edit('js/config.js', /self\.APP_VERSION = '[^']+';/, `self.APP_VERSION = '${v}';`);
edit('sw.js', /const SW_BUILD = '[^']+';/, `const SW_BUILD = '${v}';`);
console.log('Versión', v);

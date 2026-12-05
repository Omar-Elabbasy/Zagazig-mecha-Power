import fs from 'node:fs';
import path from 'node:path';

const ROOT = '/downloads/site';
const files = [];
function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (e.name === 'node_modules' || e.name === '.git') continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name.endsWith('.html')) files.push(p);
  }
}
walk(ROOT);

let checked = 0;
const bad = [];
for (const f of files) {
  const html = fs.readFileSync(f, 'utf8');
  const re = /href="([^"]+)"/g;
  let m;
  while ((m = re.exec(html))) {
    const href = m[1];
    if (/^(https?:|mailto:|tel:|#|data:)/.test(href)) continue;
    const clean = href.split('#')[0].split('?')[0];
    if (!clean) continue;
    checked++;
    const target = path.resolve(path.dirname(f), clean);
    if (!fs.existsSync(target)) bad.push(`${path.relative(ROOT, f)} -> ${href}`);
  }
}
console.log(`pages=${files.length} internal_links=${checked} broken=${bad.length}`);
console.log(bad.slice(0, 15).join('\n'));

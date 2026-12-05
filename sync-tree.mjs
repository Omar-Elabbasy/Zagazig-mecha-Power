#!/usr/bin/env node
/**
 * زحف شجرة درايف — يقرأ كل فولدر جوه الموقع (بأي عمق) ويكتب data/drive-tree.json
 * عشان الفولدرات تبقى صفحات جوه الموقع مش لينكات لبره.
 *
 * التشغيل: node sync-tree.mjs [--max-depth 6] [--max-folders 900]
 * بيكمّل نفسه: أي فولدر اتقرأ قبل كده مش بيتقرأ تاني، فتقدر تشغله أكتر من مرة.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(ROOT, 'data');
const treePath = path.join(DATA, 'drive-tree.json');

const args = process.argv.slice(2);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 ? Number(args[i + 1]) : def;
};
const MAX_DEPTH = opt('--max-depth', 6);
const MAX_FOLDERS = opt('--max-folders', 900);
const CONCURRENCY = opt('--concurrency', 8);
const BUDGET_MS = opt('--budget', 100000);

const drive = JSON.parse(fs.readFileSync(path.join(DATA, 'drive.json'), 'utf8'));
const tree = fs.existsSync(treePath) ? JSON.parse(fs.readFileSync(treePath, 'utf8')) : {};
tree.folders = tree.folders || {};

const idFromUrl = (u) => {
  const m = String(u || '').match(/(?:folders\/|file\/d\/)([-\w]{10,})/);
  return m ? m[1] : null;
};

async function listFolder(id) {
  const res = await fetch(`https://drive.google.com/embeddedfolderview?id=${id}#list`, {
    headers: { 'user-agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(25000),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const html = await res.text();
  const entries = [];
  const re =
    /<div class="flip-entry" id="entry-([^"]+)".*?href="(https:\/\/drive\.google\.com\/(?:drive\/folders|file\/d)\/([^"?]+))[^"]*"[^>]*>(.*?)<\/a>/gs;
  let m;
  while ((m = re.exec(html))) {
    const title = m[4]
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .trim();
    entries.push({
      id: m[3],
      name: title,
      url: m[2],
      kind: m[2].includes('folders') ? 'folder' : 'file',
    });
  }
  return entries;
}

/* ---------- بذور الشجرة: كل فولدر ظاهر في drive.json ---------- */
const seeds = new Map(); // id -> name (للتسمية بس)
const addSeed = (url, name) => {
  const id = idFromUrl(url);
  if (!id) return;
  if (!seeds.has(id)) seeds.set(id, name || '');
};

for (const [yearId, y] of Object.entries(drive.years || {})) {
  if (y.root) addSeed(y.root.url, y.root.name);
  if (y.shared) for (const s of y.shared) if (s.kind !== 'file') addSeed(s.url, s.name);
  for (const t of Object.values(y.terms || {})) {
    if (t.root) addSeed(t.root.url, t.root.name);
    if (t.shared) for (const s of t.shared) if (s.kind !== 'file') addSeed(s.url, s.name);
    for (const rec of Object.values(t.courses || {})) {
      if (rec.url) addSeed(rec.url, rec.folder || rec.course);
      for (const sub of rec.subfolders || []) if (sub.kind !== 'file') addSeed(sub.url, sub.name);
      for (const f of rec.extraFolders || []) {
        addSeed(f.url, f.name);
        for (const s of f.subfolders || []) addSeed(s.url, s.name);
      }
      for (const list of Object.values(rec.optionFolders || {})) for (const x of list) addSeed(x.url, x.name);
    }
  }
}

const REFRESH = args.includes('--refresh');
const started = Date.now();

/* ---------- --refresh: أعد قراءة كل فولدر موجود عشان نلقط الملفات الجديدة ----------
   لو القراءة فشلت بنسيب القديم زي ما هو (مش بنمسح حاجة بسبب خطأ مؤقت). */
let refreshed = 0, refreshFailed = 0;
if (REFRESH) {
  const STAMP = (args[args.indexOf('--stamp') + 1] || new Date().toISOString().slice(0, 10));
  const ids = Object.keys(tree.folders).filter((id) => tree.folders[id].rs !== STAMP);
  for (let i = 0; i < ids.length && Date.now() - started < BUDGET_MS; i += CONCURRENCY) {
    await Promise.all(
      ids.slice(i, i + CONCURRENCY).map(async (id) => {
        const f = tree.folders[id];
        try {
          const entries = await listFolder(id);
          f.folders = entries.filter((e) => e.kind === 'folder');
          f.files = entries.filter((e) => e.kind === 'file');
          delete f.error;
          f.rs = STAMP;
          refreshed++;
        } catch {
          refreshFailed++;
        }
      })
    );
  }
  save();
  console.log(`فاضل ${Object.values(tree.folders).filter((x) => x.rs !== STAMP).length} فولدر لسه ما اتحدّثش في دورة ${STAMP}.`);
  console.log(`تحديث: اتقرأ ${refreshed} فولدر من تاني، فشل ${refreshFailed}.`);
}

const queue = [...seeds.entries()].filter(([id]) => !tree.folders[id]).map(([id, name]) => ({ id, name, depth: 0, parent: null }));
// كمّل من حيث ما وقفت: أي فولدر اتقرأ قبل كده ولسه أطفاله مش مقروءين
for (const f of Object.values(tree.folders)) {
  if (f.error) continue;
  if ((f.depth || 0) + 1 > MAX_DEPTH) continue;
  for (const child of f.folders || []) {
    if (!tree.folders[child.id] && !queue.some((q) => q.id === child.id)) {
      queue.push({ id: child.id, name: child.name, depth: (f.depth || 0) + 1, parent: f.id });
    }
  }
}
let done = 0;
let failed = 0;
let truncatedByDepth = 0;

function save() {
  fs.writeFileSync(treePath, JSON.stringify(tree, null, 1));
}

while (queue.length && Object.keys(tree.folders).length < MAX_FOLDERS && Date.now() - started < BUDGET_MS) {
  const batch = queue.splice(0, CONCURRENCY);
  await Promise.all(
    batch.map(async (job) => {
      if (tree.folders[job.id]) return;
      try {
        const entries = await listFolder(job.id);
        const folders = entries.filter((e) => e.kind === 'folder');
        const files = entries.filter((e) => e.kind === 'file');
        tree.folders[job.id] = {
          id: job.id,
          name: job.name || '',
          url: `https://drive.google.com/drive/folders/${job.id}`,
          parent: job.parent,
          depth: job.depth,
          folders,
          files,
        };
        done++;
        if (job.depth + 1 <= MAX_DEPTH) {
          for (const f of folders) {
            if (!tree.folders[f.id]) queue.push({ id: f.id, name: f.name, depth: job.depth + 1, parent: job.id });
          }
        } else if (folders.length) {
          truncatedByDepth += folders.length;
          tree.folders[job.id].truncated = true;
        }
      } catch (err) {
        failed++;
        tree.folders[job.id] = {
          id: job.id,
          name: job.name || '',
          url: `https://drive.google.com/drive/folders/${job.id}`,
          parent: job.parent,
          depth: job.depth,
          folders: [],
          files: [],
          error: String(err && err.message ? err.message : err),
        };
      }
    })
  );
  save();
}

/* ---------- تصليح الأب والأعماق ----------
   بعض الفولدرات بتتقرأ كبذور (parent = null) رغم إنها جوه فولدر تاني،
   فبنعيد بناء الأب من الشجرة نفسها عشان الـ breadcrumbs و"رجوع" يبقوا صح. */
function repairParents() {
  const best = new Map();
  for (const f of Object.values(tree.folders)) {
    const fd = f.depth || 0;
    for (const c of f.folders || []) {
      const cur = best.get(c.id);
      if (!cur || fd < cur.depth) best.set(c.id, { parent: f.id, depth: fd });
    }
  }
  let fixed = 0;
  for (const f of Object.values(tree.folders)) {
    const rec = best.get(f.id);
    if (!rec || rec.parent === f.id) continue;
    // ممنوع دورة: الأب الجديد لازم مايكونش من نسل الابن
    let cur = tree.folders[rec.parent];
    let guard = 0;
    let cycle = false;
    while (cur && guard++ < 25) {
      if (cur.id === f.id) { cycle = true; break; }
      cur = cur.parent ? tree.folders[cur.parent] : null;
    }
    if (cycle) continue;
    if (f.parent !== rec.parent) {
      f.parent = rec.parent;
      fixed++;
    }
  }
  // إعادة حساب العمق من سلسلة الأب
  for (const f of Object.values(tree.folders)) {
    let d = 0;
    let cur = f;
    let guard = 0;
    while (cur && cur.parent && guard++ < 25) {
      cur = tree.folders[cur.parent];
      d++;
    }
    f.depth = d;
  }
  return fixed;
}

const repaired = repairParents();
save();
const total = Object.keys(tree.folders).length;
const withFiles = Object.values(tree.folders).filter((f) => f.files.length).length;
console.log(`اتصلّح أب ${repaired} فولدر.`);
console.log(
  `اتقرأ ${done} فولدر في الدورة دي (فشل ${failed}). الشجرة فيها ${total} فولدر، ${withFiles} فيهم ملفات، ${queue.length} مستنيين، ${truncatedByDepth} فولدر اتوقف عند أقصى عمق.`
);
if (queue.length) console.log('فيه فولدرات لسه — شغّل الأمر تاني عشان يكمّل.');

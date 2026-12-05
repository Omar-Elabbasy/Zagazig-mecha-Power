#!/usr/bin/env node
/**
 * سحب لينكات درايف — يقرأ فولدر عام على درايف ويحطه على المواد.
 *
 * الاستخدام:
 *   node sync-drive.mjs <yearId> <folderUrl>
 *
 * مثال:
 *   node sync-drive.mjs second https://drive.google.com/drive/folders/19L3vWRuf7vo1HZMangcke851zLI9mqLM
 *
 * بيعرف لوحده إذا كان الفولدر فيه ترمات (First Term / الترم الأول …) أو إنه ترم واحد.
 * الأسماء اللي مش متطابقة بتتسجل في "shared" وبتطلع في التقرير، مش بتتخمّن.
 * المطابقة بتتم من data/drive-aliases.json (اسم الفولدر الإنجليزي → اسم المادة في اللائحة).
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const DATA = path.join(ROOT, 'data');
const drivePath = path.join(DATA, 'drive.json');
const aliasPath = path.join(DATA, 'drive-aliases.json');

const aliases = fs.existsSync(aliasPath) ? JSON.parse(fs.readFileSync(aliasPath, 'utf8')) : {};
const allowPath = path.join(DATA, 'shared-allow.json');
const allowShared = fs.existsSync(allowPath) ? JSON.parse(fs.readFileSync(allowPath, 'utf8')) : [];
// الفولدرات اللي بتبان إنها نشرات/تجميعات/درجات بتروح لبلوك "نشرات وتجميعات" حتى لو مش مادة.
// أي فولدر تاني مش متطابق بيتسجل "unmapped" وبيطلع في التقرير، ومش بيتنشر — عشان مادة مش تتحول لنشرة.
const SHARED_RE = /نشر|تجميع|تجمعي|ميد|فاينل|درجات|جدول|تعريف|مراجع|ملخص|امتحان|bullet|exam|grade/i;
const curriculum = JSON.parse(fs.readFileSync(path.join(DATA, 'curriculum.json'), 'utf8'));
const optPath = path.join(DATA, 'elective-options.json');
const optSpecs = fs.existsSync(optPath) ? JSON.parse(fs.readFileSync(optPath, 'utf8')) : {};
// لينكات فولدرات اتبعتت لوحدها (مش جوه شجرة الفرقة) — data/drive-extra.json
const extraPath = path.join(DATA, 'drive-extra.json');
const extras = fs.existsSync(extraPath) ? JSON.parse(fs.readFileSync(extraPath, 'utf8')) : [];

const [yearId, folderUrl, forcedTermId] = process.argv.slice(2);
if (!yearId || !folderUrl) {
  console.error('الاستخدام: node sync-drive.mjs <yearId> <folderUrl> [termId]');
  console.error('  termId اختياري: لو الفولدر بتاع ترم واحد ومش متقسم لمجلدات ترمات.');
  process.exit(1);
}

const year = curriculum.years.find((y) => y.id === yearId);
if (!year) {
  console.error(`مفيش فرقة بالمعرّف: ${yearId}. المتاح: ${curriculum.years.map((y) => y.id).join(', ')}`);
  process.exit(1);
}

/* ---------- قراءة درايف ---------- */

const idFromUrl = (u) => {
  const m = String(u).match(/(?:folders\/|file\/d\/)([-\w]{10,})/);
  return m ? m[1] : null;
};

const norm = (s = '') =>
  String(s)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآا]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

async function listFolder(id) {
  const url = `https://drive.google.com/embeddedfolderview?id=${id}#list`;
  const res = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0' } });
  if (!res.ok) throw new Error(`فشل قراءة الفولدر ${id}: HTTP ${res.status}`);
  const html = await res.text();
  const entries = [];
  const re =
    /<div class="flip-entry" id="entry-([^"]+)".*?href="(https:\/\/drive\.google\.com\/(?:drive\/folders|file\/d)\/([^"?]+))[^"]*"[^>]*>(.*?)<\/a>.*?<div class="flip-entry-last-modified"><div>([^<]*)<\/div>/gs;
  let m;
  while ((m = re.exec(html))) {
    const [, , link, fid, inner, modified] = m;
    const title = inner
      .replace(/<[^>]+>/g, '')
      .replace(/&amp;/g, '&')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .trim();
    entries.push({
      title,
      url: link,
      id: fid,
      kind: link.includes('folders') ? 'folder' : 'file',
      modified: (modified || '').trim(),
    });
  }
  return entries;
}

const isTermName = (t) => /term|ترم|فصل/i.test(t);

/* ---------- المطابقة ---------- */

function matchCourse(term, folderTitle, yearId) {
  // المطابقة بالاسم بالظبط بس (بعد التوحيد). أي حاجة مش واضحة بتتسجل shared، مش بتتخمّن.
  // مفتاح الأسماء ممكن يكون "first:control" عشان نفس اسم الفولدر يتكرر في فرقتين بمعنى مختلف.
  const keys = Object.keys(aliases);
  const pref = yearId + ':';
  const scoped = keys.find((k) => k.startsWith(pref) && norm(k.slice(pref.length)) === norm(folderTitle));
  const aliasKey = scoped || keys.find((k) => !k.includes(':') && norm(k) === norm(folderTitle));
  const wanted = aliasKey ? norm(aliases[aliasKey]) : norm(folderTitle);
  const courses = term.courses || [];
  return courses.find((c) => norm(c.name) === wanted) || null;
}

/* ---------- التشغيل ---------- */

const store = fs.existsSync(drivePath) ? JSON.parse(fs.readFileSync(drivePath, 'utf8')) : {};
store.years = store.years || {};
const yearStore = (store.years[yearId] = store.years[yearId] || { terms: {} });

const rootId = idFromUrl(folderUrl);
const rootEntries = await listFolder(rootId);
console.log(`فولدر ${year.name}: ${rootEntries.length} عنصر`);

const termFolders = rootEntries.filter((e) => e.kind === 'folder' && isTermName(e.title));
const jobs = [];

if (forcedTermId) {
  const term = year.terms.find((t) => t.id === forcedTermId);
  if (!term) {
    console.error(`مفيش ترم بالمعرّف ${forcedTermId}. المتاح: ${year.terms.map((t) => t.id).join(', ')}`);
    process.exit(1);
  }
  jobs.push({ term, folder: { title: term.name, url: folderUrl, id: rootId } });
} else if (termFolders.length) {
  yearStore.root = { name: `فولدر ${year.name}`, url: folderUrl, id: rootId };
  // أي حاجة على مستوى الفرقة نفسه
  yearStore.shared = rootEntries.filter((e) => e.kind === 'file');
  for (const tf of termFolders) {
    const term = year.terms.find((t) => norm(t.name).includes(norm(tf.title)) || norm(tf.title).includes(norm(t.name))) ||
      year.terms[termFolders.indexOf(tf)];
    if (!term) continue;
    jobs.push({ term, folder: tf });
  }
} else {
  const term = year.terms[0];
  jobs.push({ term, folder: { title: term.name, url: folderUrl, id: rootId } });
}

const unmatched = [];

for (const { term, folder } of jobs) {
  const entries = await listFolder(folder.id);
  const tStore = (yearStore.terms[term.id] = yearStore.terms[term.id] || {});
  tStore.name = folder.title;
  tStore.url = folder.url;
  tStore.courses = tStore.courses || {};
  tStore.shared = [];
  tStore.unmapped = [];

  for (const e of entries) {
    if (e.kind === 'file') {
      tStore.shared.push({ name: e.title, url: e.url, kind: 'file' });
      continue;
    }
    const course = matchCourse(term, e.title, yearId);
    if (!course) {
      if (SHARED_RE.test(e.title) || allowShared.includes(e.title)) {
        tStore.shared.push({ name: e.title, url: e.url, kind: 'folder' });
      } else {
        tStore.unmapped = tStore.unmapped || [];
        tStore.unmapped.push({ name: e.title, url: e.url });
      }
      unmatched.push(`${year.name} / ${term.name}: ${e.title}`);
      continue;
    }
    let subs = [];
    try {
      subs = (await listFolder(e.id)).map((s) => ({ name: s.title, url: s.url, kind: s.kind }));
    } catch (err) {
      console.warn(`  تحذير: مش قادر أقرأ ${e.title} (${err.message})`);
    }
    const rec = {
      course: course.name,
      folder: e.title,
      url: e.url,
      subfolders: subs,
    };
    // المواد الاختيارية اللي فولدرها جواه خيارين: بنقرأ كل خيار كمان عشان صفحته تبقى كاملة
    const spec = optSpecs[course.code];
    if (spec) {
      rec.optionFolders = {};
      for (const o of spec.options || []) {
        const sub = subs.find((x) => x.name === o.folder);
        if (!sub) continue;
        try {
          const inner = await listFolder(sub.url.match(/folders\/([-\w]+)/)[1]);
          rec.optionFolders[o.folder] = inner.map((x) => ({ name: x.title, url: x.url, kind: x.kind }));
        } catch (err) {
          console.warn(`  تحذير: مش قادر أقرأ خيار ${o.folder} (${err.message})`);
          rec.optionFolders[o.folder] = [];
        }
      }
    }
    tStore.courses[norm(course.name)] = rec;
    console.log(`  ✓ ${e.title} → ${course.name} (${subs.length} عنصر)`);
  }
}

// فولدرات اتبعتت لوحدها لمادة معينة
for (const x of extras) {
  if (x.year !== yearId) continue;
  const term = year.terms.find((t) => t.id === x.term);
  const course = term && (term.courses || []).find((c) => norm(c.name) === norm(x.course));
  if (!term || !course) {
    console.warn(`  تحذير: مفيش مادة ${x.course} في ${x.year}/${x.term}`);
    continue;
  }
  const tStore = (yearStore.terms[term.id] = yearStore.terms[term.id] || {});
  tStore.courses = tStore.courses || {};
  const id = idFromUrl(x.url);
  let subs = [];
  try {
    subs = (await listFolder(id)).map((s) => ({ name: s.title, url: s.url, kind: s.kind }));
  } catch (err) {
    console.warn(`  تحذير: مش قادر أقرأ فولدر ${x.course} (${err.message})`);
  }
  const key = norm(course.name);
  if (x.extra) {
    // فولدر زيادة جنب فولدر المادة الأساسي (مراجعات مثلًا)
    const rec = (tStore.courses[key] = tStore.courses[key] || {
      course: course.name,
      folder: course.name,
      url: x.url,
      subfolders: [],
    });
    rec.extraFolders = rec.extraFolders || [];
    rec.extraFolders.push({ name: x.title || course.name, url: x.url, subfolders: subs });
    console.log(`  ✓ (فولدر إضافي) ${x.course} / ${x.title || course.name} (${subs.length} عنصر)`);
  } else {
    tStore.courses[key] = {
      course: course.name,
      folder: x.title || course.name,
      url: x.url,
      subfolders: subs,
      direct: true,
    };
    console.log(`  ✓ (لينك مباشر) ${x.course} (${subs.length} عنصر)`);
  }
}

fs.writeFileSync(drivePath, JSON.stringify(store, null, 2));
console.log(`\nاتحفظ في data/drive.json`);
if (unmatched.length) {
  console.log(`\nفولدرات مش متطابقة (اتسجلت كـ shared، مش متخمّنة):`);
  unmatched.forEach((u) => console.log('  - ' + u));
  console.log('لو فيه واحد منهم مادة، ضيفه في data/drive-aliases.json وشغّل تاني.');
}

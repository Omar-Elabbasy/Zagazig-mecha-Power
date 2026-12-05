#!/usr/bin/env node
/**
 * فحص لينكات درايف — بيتأكد إن كل فولدر محفوظ في data/drive.json لسه موجود ومتاح للعامة.
 * التشغيل: node check-links.mjs
 * بيخرج بكود 1 لو فيه أي لينك بايظ، عشان يوقف النشر.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const drivePath = path.join(ROOT, 'data/drive.json');
if (!fs.existsSync(drivePath)) {
  console.log('مفيش data/drive.json — مفيش لينكات تتفحص.');
  process.exit(0);
}
const drive = JSON.parse(fs.readFileSync(drivePath, 'utf8'));

const idFromUrl = (u) => {
  const m = String(u).match(/(?:folders\/|file\/d\/)([-\w]{10,})/);
  return m ? m[1] : null;
};

const jobs = [];
const add = (label, url, kind) => {
  if (!url) return;
  jobs.push({ label, url, kind: kind || (url.includes('/folders/') ? 'folder' : 'file') });
};

for (const [yearId, y] of Object.entries(drive.years || {})) {
  if (y.root) add(`${yearId} / فولدر الفرقة`, y.root.url, 'folder');
  (y.shared || []).forEach((f) => add(`${yearId} / ملف فرقة: ${f.name}`, f.url, f.kind));
  for (const [termId, t] of Object.entries(y.terms || {})) {
    if (t.url) add(`${yearId} / ${t.name}`, t.url, 'folder');
    (t.shared || []).forEach((s) => add(`${yearId} / ${t.name} / مشترك: ${s.name}`, s.url, s.kind));
    for (const c of Object.values(t.courses || {})) {
      add(`${yearId} / ${c.course}`, c.url, 'folder');
      (c.subfolders || []).forEach((s) => add(`${yearId} / ${c.course} / ${s.name}`, s.url, s.kind));
      (c.extraFolders || []).forEach((f) => {
        add(`${yearId} / ${c.course} / ${f.name}`, f.url, 'folder');
        (f.subfolders || []).forEach((s) => add(`${yearId} / ${c.course} / ${f.name} / ${s.name}`, s.url, s.kind));
      });
      Object.entries(c.optionFolders || {}).forEach(([optName, list]) =>
        (list || []).forEach((s) => add(`${yearId} / ${c.course} / ${optName} / ${s.name}`, s.url, s.kind))
      );
    }
  }
}

const seen = new Set();
const uniq = jobs.filter((j) => {
  if (seen.has(j.url)) return false;
  seen.add(j.url);
  return true;
});

console.log(`بفحص ${uniq.length} لينك…`);

const fails = [];
const checked = [];
const CHUNK = 6;

async function checkFolder(url, retry = true) {
  const id = idFromUrl(url);
  if (!id) return { ok: false, reason: 'لينك مش مفهوم' };
  const res = await fetch(`https://drive.google.com/embeddedfolderview?id=${id}#list`, {
    headers: { 'user-agent': 'Mozilla/5.0' },
  });
  if (res.status >= 500 && retry) {
    await new Promise((r) => setTimeout(r, 1200));
    return checkFolder(url, false);
  }
  if (!res.ok) return { ok: false, reason: `HTTP ${res.status}` };
  const html = await res.text();
  if (/request access|اطلب الوصول|You need access/i.test(html)) return { ok: false, reason: 'مش متاح للعامة' };
  if (!html.includes('flip-entries')) return { ok: false, reason: 'مفيش قائمة (غالبًا اتقفل أو اتحول)' };
  const hasEntries = /class="flip-entry"/.test(html);
  return { ok: true, empty: !hasEntries };
}

async function checkFile(url) {
  const id = idFromUrl(url);
  if (!id) return { ok: false, reason: 'لينك مش مفهوم' };
  const res = await fetch(`https://drive.google.com/file/d/${id}/view`, {
    headers: { 'user-agent': 'Mozilla/5.0' },
    redirect: 'follow',
  });
  if (!res.ok) return { ok: false, reason: `HTTP ${res.status}` };
  const html = await res.text();
  if (/request access|اطلب الوصول|You need access/i.test(html)) return { ok: false, reason: 'مش متاح للعامة' };
  return { ok: true };
}

for (let i = 0; i < uniq.length; i += CHUNK) {
  const batch = uniq.slice(i, i + CHUNK);
  const results = await Promise.all(
    batch.map(async (j) => {
      try {
        const r = j.kind === 'file' ? await checkFile(j.url) : await checkFolder(j.url);
        return { ...j, ...r };
      } catch (err) {
        return { ...j, ok: false, reason: err.message };
      }
    })
  );
  results.forEach((r) => {
    checked.push(r);
    if (!r.ok) fails.push(r);
  });
  process.stdout.write('.');
}
process.stdout.write('\n');

const empties = checked.filter((c) => c.ok && c.empty);

const reportPath = path.join(ROOT, 'data/link-report.json');
fs.writeFileSync(
  reportPath,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      total: checked.length,
      empty: empties.map((e) => e.url),
      failed: fails.map((f) => ({ url: f.url, reason: f.reason })),
    },
    null,
    2
  )
);
console.log(`\nاتحفظ تقرير في data/link-report.json (${empties.length} فاضي، ${fails.length} بايظ).`);
console.log(`\nتمام: ${checked.length - fails.length}/${checked.length} لينك شغال.`);
if (empties.length) {
  console.log(`فولدرات فاضية (${empties.length}):`);
  empties.slice(0, 10).forEach((e) => console.log('  - ' + e.label));
}
if (fails.length) {
  console.log(`\nلينكات بايظة (${fails.length}):`);
  fails.forEach((f) => console.log(`  - ${f.label}\n    ${f.url}\n    ${f.reason}`));
  process.exit(1);
}

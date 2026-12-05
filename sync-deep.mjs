#!/usr/bin/env node
/**
 * قراءة أعمق لفولدرات الفيديوهات والامتحانات جوه كل مادة.
 * بيضيف لكل مادة: videos[] (ملفات فيديو) و examFiles[] (ملفات امتحانات).
 * التشغيل: node sync-deep.mjs   (بعد sync-drive وقبل build)
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const drivePath = path.join(ROOT, 'data/drive.json');
const drive = JSON.parse(fs.readFileSync(drivePath, 'utf8'));

const VIDEO_RE = /فديو|فيديو|video|playlist|ريكورد|record/i;
const EXAM_RE = /امتحان|exam|final|mid|فاينل|ميد|quiz|كويز/i;
const VIDEO_FILE_RE = /\.(mp4|mov|m4v|webm|mkv)$/i;

async function listFolder(id) {
  const res = await fetch(`https://drive.google.com/embeddedfolderview?id=${id}#list`, {
    headers: { 'user-agent': 'Mozilla/5.0' },
    signal: AbortSignal.timeout(20000),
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
      .trim();
    entries.push({ title, url: m[2], id: m[3], kind: m[2].includes('folders') ? 'folder' : 'file' });
  }
  return entries;
}

const fileId = (url) => {
  const m = String(url).match(/(?:file\/d\/|folders\/)([-\w]{10,})/);
  return m ? m[1] : null;
};
const cleanName = (n) =>
  n
    .replace(/\.(mp4|mov|m4v|webm|mkv|pdf)$/i, '')
    .replace(/_+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const yearOf = (n) => {
  const m = String(n).match(/(20\d{2})/);
  return m ? m[1] : null;
};

// كل الفولدرات المطلوبة الأول
const jobs = [];
for (const y of Object.values(drive.years || {})) {
  for (const t of Object.values(y.terms || {})) {
    for (const rec of Object.values(t.courses || {})) {
      rec.videos = [];
      rec.examFiles = [];
      for (const sub of rec.subfolders || []) {
        const isVideo = VIDEO_RE.test(sub.name);
        const isExam = EXAM_RE.test(sub.name);
        if (!isVideo && !isExam) continue;
        jobs.push({ rec, sub, isVideo, isExam, url: sub.url, depth: 1 });
      }
    }
  }
}

let done = 0;
const CONC = 10;
let idx = 0;

async function work() {
  while (idx < jobs.length) {
    const j = jobs[idx++];
    try {
      const entries = await listFolder(fileId(j.url));
      for (const e of entries) {
        if (e.kind === 'file') {
          if (j.isVideo && (VIDEO_FILE_RE.test(e.title) || /playlist|بلاي/i.test(e.title))) {
            j.rec.videos.push({
              title: cleanName(e.title),
              drive: fileId(e.url),
              url: e.url,
              playlist: !VIDEO_FILE_RE.test(e.title),
              from: j.sub.name,
            });
          } else if (j.isExam) {
            j.rec.examFiles.push({ title: cleanName(e.title), url: e.url, drive: fileId(e.url), year: yearOf(e.title), from: j.sub.name });
          }
        } else if (j.isVideo && j.depth === 1) {
          // فولدر جوه فولدر الفيديوهات
          jobs.push({ rec: j.rec, sub: { name: `${j.sub.name} / ${e.title}` }, isVideo: true, isExam: false, url: e.url, depth: 2 });
        }
      }
    } catch (err) {
      /* تجاهل الفولدر اللي مش بيتقرأ */
    }
    done++;
    if (done % 25 === 0) console.log(`  ${done}/${jobs.length}...`);
  }
}

await Promise.all(Array.from({ length: CONC }, work));

let videos = 0;
let exams = 0;
for (const y of Object.values(drive.years || {})) {
  for (const t of Object.values(y.terms || {})) {
    for (const rec of Object.values(t.courses || {})) {
      videos += rec.videos.length;
      exams += rec.examFiles.length;
    }
  }
}
fs.writeFileSync(drivePath, JSON.stringify(drive, null, 2));
console.log(`${videos} فيديو و${exams} ملف امتحان في ${jobs.length} فولدر.`);

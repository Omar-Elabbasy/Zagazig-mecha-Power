#!/usr/bin/env node
/**
 * مولّد الموقع — بيقرأ data/curriculum.json (+ data/drive.json) وينتج صفحات HTML ثابتة.
 * التشغيل: node build.mjs
 *
 * لإضافة مادة: ضيف { "code": "...", "name": "..." } في الترم المناسب.
 * لربط فولدر درايف: node sync-drive.mjs <yearId> <folderUrl> وبعدها build تاني.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/curriculum.json'), 'utf8'));
const drivePath = path.join(ROOT, 'data/drive.json');
const drive = fs.existsSync(drivePath) ? JSON.parse(fs.readFileSync(drivePath, 'utf8')) : { years: {} };
const reportPath = path.join(ROOT, 'data/link-report.json');
const linkReport = fs.existsSync(reportPath) ? JSON.parse(fs.readFileSync(reportPath, 'utf8')) : { empty: [], failed: [] };
const optPath = path.join(ROOT, 'data/elective-options.json');
const electiveOptionsData = fs.existsSync(optPath) ? JSON.parse(fs.readFileSync(optPath, 'utf8')) : {};
const treePath = path.join(ROOT, 'data/drive-tree.json');
const tree = fs.existsSync(treePath) ? JSON.parse(fs.readFileSync(treePath, 'utf8')) : { folders: {} };
const TF = tree.folders || {};

// قوائم تشغيل يوتيوب لكل مادة (data/playlists.json) — بتظهر كبلوك جوه صفحة المادة
const playlistsPath = path.join(ROOT, 'data/playlists.json');
const playlistData = fs.existsSync(playlistsPath) ? JSON.parse(fs.readFileSync(playlistsPath, 'utf8')) : { courses: [] };
const plVidsPath = path.join(ROOT, 'data/playlist-videos.json');
const playlistVideos = fs.existsSync(plVidsPath) ? JSON.parse(fs.readFileSync(plVidsPath, 'utf8')) : {};
// أسئلة السنين — خانة «امتحانات سابقة»: data/past-exams.json (فرقة > مواد > ملف كل مادة + الأوراق اللي جواه)
const pastPath = path.join(ROOT, 'data/past-exams.json');
const PAST = fs.existsSync(pastPath) ? JSON.parse(fs.readFileSync(pastPath, 'utf8')) : { years: [] };
const pastFor = (y) => (PAST.years || []).find((x) => x.id === y.id) || { subjects: [] };
// رقم نسخة للـ CSS/JS: لو الملف اتغير اللينك بيتغير والموبايل ما يفضلش على نسخة قديمة
const assetV = (rel) => {
  try { return createHash('md5').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex').slice(0, 8); } catch { return '0'; }
};
const CSS_V = assetV('assets/css/style.css');
const JS_V = assetV('assets/js/site.js');
// مفتاح واحد للصوت: false = الملخصات الصوتية مخفية خالص من الموقع (مفيش بلوك ولا تبويب ولا لينك صوت).
// الملفات نفسها و data/audio.json وأداة التوليد كلهم زي ما هما، فلو رجعناها true بترجع بنفس المحتوى بالظبط.
const AUDIO_ENABLED = false;
// الكتالوج والملفات عايشين بره الموقع في مجلد خاص (audio-private جنب مجلد الموقع)،
// فمش بيتنشروا على Pages. لو المفتاح اتفتح، البناء بيرجّع الملفات لمكانها وينشرها تاني.
const AUDIO_STAGING = path.join(ROOT, '..', 'audio-private');
const audioCatalogPath = [path.join(ROOT, 'data/audio.json'), path.join(AUDIO_STAGING, 'audio.json')].find((p) => fs.existsSync(p)) || '';
const AUDIO = AUDIO_ENABLED && audioCatalogPath ? JSON.parse(fs.readFileSync(audioCatalogPath, 'utf8')).courses : {};
if (AUDIO_ENABLED && fs.existsSync(path.join(AUDIO_STAGING, 'audio')) && !fs.existsSync(path.join(ROOT, 'assets/audio'))) {
  fs.cpSync(path.join(AUDIO_STAGING, 'audio'), path.join(ROOT, 'assets/audio'), { recursive: true });
}
// درجات المواد من لائحة الكلية: سنة > ترم > اسم المادة. مفيش بيانات = مفيش سطر في الصفحة
const GRADES = fs.existsSync(path.join(ROOT, 'data/grades.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'data/grades.json'), 'utf8')).years : {};
const gradeFor = (y, t, name) => ((GRADES[y] || {})[t] || {})[name] || null;
const gradesLine = (g) => g ? `<div class="grade-line"><span class="gl-t">الدرجات</span><span class="gl-v"><b>${g.total}</b> = ${g.oral} شفوي/عملي + ${g.coursework} أعمال سنة + ${g.written} تحريري</span></div>` : '';
// شريط هادي أعلى صفحة كل مادة (صفحات المواد والاختياري بس)
const SALAH = `<div class="salah-strip">ما تنساش تصلي على النبي ﷺ</div>`;
// شريط هادي أعلى كل صفحة مادة
// حديث/بسملة أعلى الصفحة الرئيسية: بيتقرا من data/home-verse.json، ولو الملف مش موجود مفيش حاجة بتظهر
const VERSE = fs.existsSync(path.join(ROOT, 'data/verse.json')) ? JSON.parse(fs.readFileSync(path.join(ROOT, 'data/verse.json'), 'utf8')) : null;
// الترتيب: بسملة / اسم الموقع / حديث + رواه مسلم — عشان الآية تبان لوحدها ومحدش يقرا الحديث على إنه قرآن
const verseBox = (base = '') => VERSE
  ? `<div class="header-verse"><div class="wrap"><div class="verse-box"><span class="vb-b">${esc(VERSE.basmala)}</span><a class="vb-name" href="${base}index.html">${esc(site.shortTitle)}</a><span class="vb-h">${esc(VERSE.hadith)}</span>${VERSE.source ? `<span class="vb-s">${esc(VERSE.source)}</span>` : ''}</div></div></div>`
  : '';
const YT = playlistData.channel || { name: 'YouTube', url: '' };
const playlistsFor = (yearId, courseName) => {
  const hit = (playlistData.courses || []).find((x) => x.year === yearId && x.course === courseName);
  return hit ? hit.playlists || [] : [];
};
// لينكات فاضية أو بايظة بتتشال من الصفحات — عشان مفيش طالب يدوس على فولدر فاضي
const HIDDEN = new Set([...(linkReport.empty || []), ...((linkReport.failed || []).map((f) => f.url))]);
// جداول المحاضرات والامتحانات القديمة اتشالت من الموقع (قسم الجداول اتشال)، والملفات نفسها لسه على درايف
const isTimetable = (n) => /جدول/.test(String(n || ''));
// كمان ملفات أرقام الجلوس/السكاشن اتشالت بقرار منه (١٥ دقيقة بعد الجداول)
const HIDDEN_SHARED_NAMES = new Set(["أرقام جلوس ثالثه قوى ميكانيكية حديث.pdf", "جلوس و سكاشن 3 قوى ميكانيكية حديثة.pdf"].map((n) => n.trim()));
const hiddenCount = { n: 0 };
const isHidden = (url) => {
  const hide = HIDDEN.has(url);
  if (hide) hiddenCount.n++;
  return hide;
};

// ملفات الصور وأسماء واتساب العشوائية: مش محتوى دراسي — بتتشال من العرض (والملف نفسه بيفضل على درايف)
const JUNK_RE = /\.(jpe?g|png|webp|heic|heif|gif|bmp|tiff?|svg)$/i;
const JUNK_NAME = /^\s*(whatsapp\s*(image|voice|video|audio|ptt)|img[-_ ]?\d|image\s*\d|photo\s*\d|vid[-_ ]?\d|audio[-_ ]?\d)/i;
const isJunkFile = (name) => JUNK_RE.test(String(name || '')) || JUNK_NAME.test(String(name || ''));
const realFiles = (f) => ((f && f.files) || []); // كل الملفات بتتعرض زي ما هي — الصور جزء من المحتوى
// البلوك بتاع «الجديد» للمستندات والفيديوهات بس
const DOC_EXT_RE = /\.(pdf|pptx?|ppsx?|docx?|xlsx?|csv|mp4|m4v|mov|wmv|avi|mkv|webm|m4a|mp3)$/i;

// One entry per paper: a paper can carry more than one downloadable file, e.g. a
// second scan of the same paper or the Word original next to its PDF.
const MIME_BY_EXT = {
  pdf: 'application/pdf',
  doc: 'application/msword',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
};
function paperDlItems(papers) {
  const out = [];
  for (const p of papers) {
    const list = Array.isArray(p.downloads) && p.downloads.length
      ? p.downloads
      : (p.pdf ? [{ label: 'تحميل PDF', file: p.pdf }] : []);
    const multi = list.length > 1;
    for (const d of list) {
      const ext = String(d.file).split('.').pop().toLowerCase();
      const lbl = d.label || (ext === 'pdf' ? 'تحميل PDF' : `تحميل ${ext.toUpperCase()}`);
      out.push({
        title: multi ? `${p.title} — ${d.label || ext.toUpperCase()}` : p.title,
        label: lbl,
        file: d.file,
        mime: d.mime || MIME_BY_EXT[ext] || 'application/octet-stream'
      });
    }
  }
  return out;
}
const isDocFile = (name) => !!String(name || '').trim();

const site = data.site;
// وين تروح طلبات "مواد ناقصة": واتساب الرقم اللي المشروع كله متبني عليه
const WA = 'https://wa.me/201125509387?text=';
const waLink = (what) => WA + encodeURIComponent(what || 'عندي مواد ناقصة للموقع');
const years = data.years;
const SHOW_SHARED = !!site.showShared; // بلوك فولدرات الفرقة المشتركة (نشرات/تجميعات) — بيتفعّل لما يتأكد

/* ---------------- helpers ---------------- */

const esc = (s = '') =>
  String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const norm = (s = '') =>
  String(s)
    .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
    .replace(/[أإآا]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

const AR2LAT = {
  ا: 'a', أ: 'a', إ: 'e', آ: 'aa', ب: 'b', ت: 't', ث: 'th', ج: 'j', ح: 'h', خ: 'kh',
  د: 'd', ذ: 'dh', ر: 'r', ز: 'z', س: 's', ش: 'sh', ص: 's', ض: 'd', ط: 't', ظ: 'z',
  ع: 'a', غ: 'g', ف: 'f', ق: 'q', ك: 'k', ل: 'l', م: 'm', ن: 'n', ه: 'h', و: 'w',
  ي: 'y', ى: 'a', ة: 'h', ء: '', ئ: 'e', ؤ: 'o', ' ': '-',
};

const slugify = (s) =>
  String(s || '')
    .trim()
    .split('')
    .map((ch) => (ch in AR2LAT ? AR2LAT[ch] : ch))
    .join('')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);

const icon = (name, cls = '') => {
  const paths = {
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.2-3.2"/>',
    arrowLeft: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
    play: '<path d="M7 4.5v15l13-7.5-13-7.5Z" fill="currentColor" stroke="none"/>',
    pause: '<rect x="8" y="5" width="2.8" height="14" rx="1" fill="currentColor" stroke="none"/><rect x="13.2" y="5" width="2.8" height="14" rx="1" fill="currentColor" stroke="none"/>',
    chevronDown: '<path d="m6 9 6 6 6-6"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2.5"/><path d="m16 11 5-3v8l-5-3"/>',
    folder: '<path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h3.2l2 2.5h7.8A2.5 2.5 0 0 1 21 10v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7.5Z"/>',
    file: '<path d="M14 3v5h5"/><path d="M19 8.5V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h6.5L19 8.5Z"/>',
    download: '<path d="M12 4v10.5"/><path d="m7.5 10.5 4.5 4.5 4.5-4.5"/><path d="M5 20h14"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v18H6.5A2.5 2.5 0 0 1 4 18.5v-13Z"/><path d="M8 3v18"/>',
    board: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M12 16v4"/><path d="M8 20h8"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M8 3v4"/><path d="M16 3v4"/><path d="M3 10h18"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
    link: '<path d="M10 13a5 5 0 0 0 7 0l2-2a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-2 2a5 5 0 0 0 7 7l1-1"/>',
    menu: '<path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h8"/>',
    cloud: '<path d="M6.5 19a4.5 4.5 0 0 1-.4-9 6 6 0 0 1 11.6 1.3A3.6 3.6 0 0 1 17.5 19h-11Z"/>',
    star: '<path d="m12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8-5.4 2.8 1-6L3.2 9.6l6.1-.9L12 3.2Z"/>',
    lock: '<rect x="4.5" y="10.5" width="15" height="10" rx="2.5"/><path d="M8 10.5V7a4 4 0 0 1 8 0v3.5"/>',
    fb: '<rect x="3" y="3" width="18" height="18" rx="4.5"/><path d="M15.6 8.2h-1.4c-1.1 0-1.8.7-1.8 1.8v1.5h3l-.4 2.6h-2.6V21"/>',
    yt: '<rect x="2.5" y="5" width="19" height="14" rx="4"/><path d="m10.5 9 5 3-5 3z" fill="currentColor" stroke="none"/>',
    yts: '<rect x="1.5" y="4.5" width="21" height="15" rx="4.5" fill="currentColor" stroke="none"/><path d="m10 8.6 5.6 3.4-5.6 3.4z" fill="#fff" stroke="none"/>',
    fbs: '<g transform="scale(0.046875)"><path d="M512 256C512 114.6 397.4 0 256 0S0 114.6 0 256C0 376 82.7 476.8 194.2 502.5V332.5H135.8V256H194.2V212.3C194.2 137.4 224.8 105 293.3 105C326.3 105 373.9 111.4 373.9 111.4V176H340.6C307.8 176 297.6 196.4 297.6 217.3V256H370.8L359.1 332.5H297.6V502.5C409.1 476.8 512 376 512 256z" fill="currentColor" stroke="none"/></g>',
    home: '<path d="M4 10.6 12 4l8 6.6"/><path d="M6.2 9.8V19a1.4 1.4 0 0 0 1.4 1.4h8.8A1.4 1.4 0 0 0 17.8 19V9.8"/>',
  };
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || ''}</svg>`;
};

// ===== فيديوهات صفحة فيسبوك =====
const FB_PAGE = 'https://www.facebook.com/zu.mech.power.tlabyt';
const FB_SHARE = 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent('https://omar-elabbasy.github.io/Zagazig-mecha-Power/');

// بلاي ليست فيديوهات الشرح بتاعتنا (مش قناة حد تاني)
const YT_PLAYLIST = 'https://www.youtube.com/playlist?list=PLJ-CCysq9V40';
const YT_PLAYLIST_TITLE = 'فيديوهات ميكانيكا باور — الزقازيق';
const VIDEOS = (() => {
  try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'videos.json'), 'utf8')).videos || []; } catch { return []; }
})();
const fbVideoUrl = (v) => `https://www.facebook.com/reel/${v.fb}/`;
const mmss = (n) => (n ? `${Math.floor(n / 60)}:${String(Math.round(n % 60)).padStart(2, '0')}` : '');
const videosForCourse = (c) => VIDEOS.filter((v) => v.year === c.year.id && (v.course === c.name || v.course === displayName(c)));

const courseSlug = (c) => c.slug || slugify(c.name);
const yearUrl = (y, base = '') => `${base}years/${y.id}.html`;
const courseUrl = (c, base = '') => `${base}courses/${courseSlug(c)}.html`;
const optionSlug = (c, o) => `${courseSlug(c)}-${slugify(o.label)}`.slice(0, 80);
const optionUrl = (c, o, base = '') => `${base}courses/${optionSlug(c, o)}.html`;

const allCourses = () =>
  years.flatMap((y) =>
    (y.terms || []).flatMap((t) =>
      (t.courses || []).map((c) => ({ ...c, slug: courseSlug(c), year: y, term: t }))
    )
  );

const counts = (c) => ({
  lectures: (c.lectures || []).length,
  sections: (c.sections || []).length,
  drive: (c.drive || []).length,
  exams: (c.exams || []).length,
  extras: (c.extras || []).length,
});

const totalFor = (y) => (y.terms || []).reduce((a, t) => a + (t.courses || []).length, 0);

// المواد الاختيارية: بنعرض اسم الفولدر زي ما هو على درايف، وجنبه تاج "اختياري N"
const electiveNo = (name) => {
  const m = String(name || '').match(/اختياري\s*\(?\s*(\d+)/);
  return m ? m[1] : null;
};
const displayName = (c) => c.display || c.name;
const electiveTag = (c, entry) =>
  entry && electiveNo(c.name) ? `<span class="chip elect">اختياري ${electiveNo(c.name)}</span>` : '';

/* ---------- drive lookups ---------- */

const yearDrive = (y) => (drive.years || {})[y.id] || null;
const termDrive = (y, t) => {
  const yd = yearDrive(y);
  return (yd && yd.terms && yd.terms[t.id]) || null;
};
const driveEntry = (c) => {
  const td = termDrive(c.year, c.term);
  if (!td || !td.courses) return null;
  const entry = td.courses[norm(c.name)] || null;
  if (!entry) return null;
  if (HIDDEN.has(entry.url)) return null;
  const subs = (entry.subfolders || []).filter((s) => {
    if (HIDDEN.has(s.url)) return false;
    // فولدر معروف إنه فاضي جوه شجرة درايف: مش بيتعرض أصلاً (مفيش صناديق فاضية)
    if (s.kind !== 'file') {
      const fid = driveFileId(s.url);
      if (fid && TF[fid] && !TF[fid].error && !folderHasContent(fid)) return false;
    }
    return true;
  });
  return { ...entry, subfolders: subs };
};
const findSub = (entry, re) => (entry ? (entry.subfolders || []).filter((s) => re.test(s.name)) : []);
// مادة اختيارية فولدرها فيه أكتر من خيار (زي اختياري 1 و2): بنعرض الخيارات بأسمائها الحقيقية
const electiveOptions = (c, entry) => {
  const spec = electiveOptionsData[c.code];
  if (!spec || !entry) return null;
  const subs = entry.subfolders || [];
  const opts = (spec.options || [])
    .map((o) => {
      const sub = subs.find((s) => s.name === o.folder);
      return sub ? { label: o.label, folder: sub.name, url: sub.url } : null;
    })
    .filter(Boolean);
  if (!opts.length) return null;
  return { ...spec, options: opts, rest: subs.filter((s) => !opts.some((o) => o.folder === s.name)) };
};

/* ---------------- shared chrome ---------------- */

function header(base, active = '') {
  const nav = [
    ['الرئيسية', `${base}index.html`, 'home'],
    ['الفرق الدراسية', `${base}index.html#years`, 'years'],
    ['كل المواد', `${base}courses/index.html`, 'courses'],
    ['الفيديوهات', `${base}videos/index.html`, 'videos'],
    ['المفضلة', `${base}favorites.html`, 'favs'],
    ['عن الموقع', `${base}index.html#about`, 'about'],
  ];
  return `
<header class="site-header" id="siteHeader">
  <div class="wrap header-inner">
    <a class="logo" href="${base}index.html" aria-label="${esc(site.title)}">
      <img class="logo-badge" src="${base}assets/img/badge.png" width="26" height="30" alt="" decoding="async">
      <span class="logo-omar">Omar Elabbasy</span>
    </a>
    <nav class="nav" id="siteNav">
      ${nav.map(([label, href, key]) => `<a href="${href}"${active === key ? ' class="active"' : ''}>${label}</a>`).join('\n      ')}
      <a class="nav-cta" href="${FB_PAGE}" target="_blank" rel="noopener">${icon('fb')}<span>تابعنا على فيسبوك</span></a>
    </nav>
    <div class="header-actions">
      <span class="views-chip header-views" id="viewsChip" data-views="site" hidden>${icon('eye')}<span id="viewsNum"></span></span>
      <a class="search-link" href="${base}search.html">${icon('search')}<span>ابحث عن مادة</span></a>
      <button class="theme-toggle" id="themeToggle" type="button" aria-label="تبديل الوضع الليلي" title="الوضع الليلي"><svg class="i-moon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg><svg class="i-sun" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg></button>
      <button class="nav-toggle" id="navToggle" aria-label="القائمة">${icon('menu')}</button>
    </div>
  </div>
  ${active === 'home' ? verseBox(base) : ''}
</header>`;
}

function footer(base) {
  return `
<footer class="site-footer">
  <div class="wrap">
    <div class="footer-grid">
      <div>
        <div class="footer-brand">
          <span class="logo-mark">ق</span>
          <span>
            <span class="logo-name">${esc(site.title)}</span>
            <span class="logo-sub">${esc(site.department)}</span>
          </span>
        </div>
      </div>
      <div class="footer-links">
        <a href="${base}index.html">الرئيسية</a>
        <a href="${base}index.html#years">الفرق الدراسية</a>
        <a href="${base}courses/index.html">كل المواد</a>
        <a href="${base}exams/index.html">امتحانات سابقة</a>
        <a href="${base}search.html">بحث</a>
        <a href="${esc(waLink('عندي مواد ناقصة للموقع'))}" target="_blank" rel="noopener">ابعت مواد ناقصة</a>
        <a href="${FB_PAGE}" target="_blank" rel="noopener">تابعنا على فيسبوك</a>
        <a href="${FB_SHARE}" target="_blank" rel="noopener">شارك الصفحة</a>
      </div>
    </div>
    <div class="footer-bottom">
      <span>آخر تحديث: <span id="last-sync">…</span></span>
    </div>
  </div>
</footer>`;
}


// خلفيات خفيفة لكل مادة: رسمة خطية واحدة بتتكرر بشفافية عالية (SVG جوه الصفحة نفسها، من غير ملفات صور)
const MOTIFS = {
  turbine: '<circle cx="32" cy="32" r="29"/><circle cx="32" cy="32" r="5"/>' + [0, 60, 120, 180, 240, 300].map((a) => `<ellipse cx="32" cy="17" rx="5" ry="11" transform="rotate(${a} 32 32)"/>`).join(''),
  plant: '<path d="M4 58 C12 44 14 32 12 20 L12 14 H30 L30 20 C28 32 30 44 38 58 Z"/><rect x="44" y="12" width="7" height="46"/><path d="M14 8 q4 -6 9 -2 q5 -5 8 1"/><path d="M42 8 q3 -5 6 -2 q3 -3 6 1"/>',
  thermo: '<path d="M8 56 V6 M8 56 H60"/><path d="M20 42 L20 22 Q38 12 50 24 L50 42 Q36 48 20 42 Z"/>',
  fluid: '<path d="M2 18 q8 -9 15 0 t15 0 t15 0 t15 0"/><path d="M2 32 q8 -9 15 0 t15 0 t15 0 t15 0"/><path d="M2 46 q8 -9 15 0 t15 0 t15 0 t15 0"/>',
  heat: '<path d="M6 54 H58 M6 46 H58 V54 H6 Z"/>' + [12, 22, 32, 42, 52].map((x) => `<path d="M${x} 46 V26"/>`).join('') + '<path d="M18 20 q-4 -5 0 -10 M32 20 q-4 -5 0 -10 M46 20 q-4 -5 0 -10"/>',
  snow: [0, 60, 120].map((a) => `<path d="M32 4 V60 M25 11 L32 18 L39 11 M25 53 L32 46 L39 53" transform="rotate(${a} 32 32)"/>`).join(''),
  piston: '<rect x="20" y="4" width="24" height="30" rx="2"/><rect x="22" y="16" width="20" height="9"/><path d="M32 25 L32 46"/><circle cx="32" cy="52" r="8"/><circle cx="32" cy="52" r="1.5"/>',
  flame: '<path d="M32 4 C40 18 50 26 46 42 C44 52 38 58 32 58 C26 58 18 52 18 42 C18 33 24 29 26 21 C29 25 30 14 32 4 Z"/><path d="M32 34 C36 40 38 44 36 49 C35 52 33 53 32 53 C30 53 28 52 28 49 C28 44 30 42 32 34 Z"/>',
  sun: '<circle cx="32" cy="32" r="10"/>' + [0, 45, 90, 135, 180, 225, 270, 315].map((a) => `<path d="M32 8 V16" transform="rotate(${a} 32 32)"/>`).join(''),
  battery: '<rect x="8" y="18" width="42" height="28" rx="4"/><path d="M50 27 H56 V37 H50"/><path d="M30 24 L22 33 H30 L24 41"/>',
  bolt: '<path d="M36 4 L14 36 H29 L26 60 L50 26 H34 Z"/>',
  hydraulic: '<rect x="6" y="24" width="36" height="16" rx="2"/><path d="M24 24 V40 M42 32 H60 M14 24 V12 H4 M34 40 V54 H46"/>',
  control: '<circle cx="10" cy="26" r="4"/><rect x="22" y="16" width="20" height="20"/><path d="M14 26 H22 M42 26 H58 M50 26 V50 H10 V30"/><path d="M16 23 L19 26 L16 29"/>',
  wave: '<path d="M2 32 C6 6 12 6 16 32 S26 58 30 32 S38 18 42 32 S48 38 52 32 S58 31 62 32"/>',
  mesh: '<path d="M4 14 H60 M4 26 H60 M4 38 H60 M4 50 H60 M14 4 V60 M26 4 V60 M38 4 V60 M50 4 V60"/><ellipse cx="32" cy="32" rx="14" ry="8"/>',
  airfoil: '<path d="M16 34 C24 22 44 24 52 34 C44 38 26 40 16 34 Z"/><path d="M2 20 C20 12 40 12 62 22 M2 48 C20 56 40 56 62 46 M2 34 H12"/>',
  nozzle: '<path d="M4 14 C20 14 24 26 32 26 C40 26 44 14 60 14 M4 50 C20 50 24 38 32 38 C40 38 44 50 60 50"/><path d="M8 32 H56"/><path d="M50 28 L56 32 L50 36"/>',
  exchanger: '<rect x="8" y="16" width="48" height="32" rx="6"/><path d="M8 26 H56 M8 32 H56 M8 38 H56"/><path d="M2 22 H8 M56 42 H62"/>',
  pipe: '<path d="M2 24 H20 M44 24 H62 M2 40 H20 M44 40 H62"/><circle cx="32" cy="32" r="14"/><path d="M26 38 V26 L40 32 Z"/>',
  drop: '<path d="M22 6 C30 18 36 24 36 32 C36 39 30 44 22 44 C14 44 8 39 8 32 C8 24 14 18 22 6 Z"/><path d="M48 24 C53 31 56 35 56 40 C56 45 52 48 48 48 C44 48 40 45 40 40 C40 35 43 31 48 24 Z"/><path d="M4 56 q7 -6 14 0 t14 0 t14 0"/>',
  square: '<path d="M8 56 V8 L56 56 Z"/><path d="M18 56 V38 L36 56"/>',
  code: '<path d="M22 16 L6 32 L22 48 M42 16 L58 32 L42 48 M36 10 L28 54"/>',
  crystal: '<path d="M32 6 L56 18 V44 L32 58 L8 44 V18 Z M8 18 L32 30 L56 18 M32 30 V58"/>',
  beam: '<rect x="6" y="26" width="52" height="8"/><path d="M14 8 V24 M26 8 V24 M38 8 V24 M50 8 V24 M11 20 L14 24 L17 20 M23 20 L26 24 L29 20 M35 20 L38 24 L41 20 M47 20 L50 24 L53 20"/><path d="M10 34 L4 46 H16 Z M54 34 L48 46 H60 Z"/>',
  truss: '<path d="M4 44 H60 L46 20 H18 Z M18 20 L32 44 L46 20 M4 44 L18 20"/>',
  gear: '<circle cx="32" cy="32" r="16"/><circle cx="32" cy="32" r="6"/>' + [0, 45, 90, 135].map((a) => `<rect x="28" y="4" width="8" height="10" transform="rotate(${a} 32 32)"/><rect x="28" y="50" width="8" height="10" transform="rotate(${a} 32 32)"/>`).join(''),
  gauge: '<circle cx="32" cy="34" r="24"/><path d="M32 34 L44 20"/><path d="M12 34 H16 M48 34 H52 M32 14 V18 M18 20 L21 23 M46 20 L43 23"/>',
  leaf: '<path d="M10 54 C8 28 24 10 54 8 C56 38 40 54 10 54 Z"/><path d="M10 54 C22 40 34 28 46 18"/>',
};
// اسم المادة → رسمة. المواد اللي ملهاش رسمة صادقة بتفضل من غير خلفية.
const MOTIF_RULES = [
  [/آلات الموائع/, 'turbine'], [/محطات الطاقة/, 'plant'], [/ديناميكا حرارية|الديناميكا الحرارية/, 'thermo'],
  [/ديناميكا الموائع الحسابية/, 'mesh'], [/ميكانيكا موائع|ميكانيكا الموائع/, 'fluid'], [/انتقال/, 'heat'],
  [/التبريد وتكييف/, 'snow'], [/محركات الاحتراق/, 'piston'], [/الوقود والاحتراق/, 'flame'],
  [/الطاقة المتجددة|منظومات الطاقة الهجينة/, 'sun'], [/تخزين الطاقة/, 'battery'], [/ترشيد الطاقة|مصادر الطاقة|الكهربية/, 'bolt'],
  [/الهيدروليكية/, 'hydraulic'], [/التحكم في منظومات/, 'control'], [/الاهتزازات/, 'wave'],
  [/الديناميكا الهوائية/, 'airfoil'], [/ديناميكا الغازات/, 'nozzle'], [/المبادلات الحرارية/, 'exchanger'],
  [/خطوط الأنابيب/, 'pipe'], [/تحلية المياه/, 'drop'], [/الرسم الهندسي/, 'square'], [/برمجة/, 'code'],
  [/علوم المواد|علم الفلزات/, 'crystal'], [/تحليل الاجهادات/, 'beam'], [/نظرية الانشاءات/, 'truss'],
  [/أسس التصميم|ميكانيكا الآلات/, 'gear'], [/القياس والمعايرة/, 'gauge'], [/البيئة|البيئي/, 'leaf'],
];
const motifFor = (name) => { const hit = MOTIF_RULES.find(([re]) => re.test(name)); return hit ? hit[1] : ''; };
const BG_OP = process.env.BG_OP || '.30';
const BG_SC = Number(process.env.BG_SC || 2);
const bgStyle = (key) => {
  const m = MOTIFS[key];
  if (!m) return '';
  const T = Math.round(208 * BG_SC); // حجم البلاطة بيكبر مع الرسمة
  const g = `<g fill='none' stroke='#0B3C4D' stroke-opacity='${BG_OP}' stroke-width='${(1.6 / BG_SC * 1.25).toFixed(2)}' stroke-linecap='round' stroke-linejoin='round'>`;
  const one = (x, y, r) => `<g transform='translate(${x} ${y}) rotate(${r}) scale(${BG_SC})'>${m}</g>`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='${T}' height='${T}' viewBox='0 0 ${T} ${T}'>${g}${one(T * 0.12, T * 0.12, -8)}${one(T * 0.62, T * 0.62, 10)}</g></svg>`;
  const HO = process.env.HERO_OP || '.40';
  const hsvg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='-2 -2 68 68'><g fill='none' stroke='#fff' stroke-opacity='${HO}' stroke-width='1' stroke-linecap='round' stroke-linejoin='round'>${m}</g></svg>`;
  const dsvg = svg.replace("stroke='#0B3C4D' stroke-opacity='${BG_OP}'", "stroke='#8CC9DB' stroke-opacity='.20'");
  const enc = (x) => encodeURIComponent(x).replace(/'/g, '%27');
  return `<style>body{background-image:url("data:image/svg+xml,${enc(svg)}");background-size:${T}px ${T}px}:root[data-theme="dark"] body{background-image:url("data:image/svg+xml,${enc(dsvg)}")}.page-hero::before{content:"";position:absolute;inset-inline-end:-40px;inset-block-start:-30px;width:min(300px,72vw);aspect-ratio:1;background:url("data:image/svg+xml,${enc(hsvg)}") center/contain no-repeat;pointer-events:none}</style>`;
};

// شريط تنقّل ثابت تحت الشاشة — موبايل بس
function tabbar(base, active = '') {
  const items = [
    ['index.html', 'home', 'الرئيسية', 'home'],
    ['index.html#years', 'years', 'الفرق', 'folder'],
    ['courses/index.html', 'courses', 'المواد', 'book'],
    ['videos/index.html', 'videos', 'الفيديوهات', 'video'],
    ['favorites.html', 'favs', 'المفضلة', 'star'],
  ];
  return `<nav class="tabbar" aria-label="تنقل سريع">
  ${items
    .map(
      ([href, key, label, ic]) =>
        `<a href="${base}${href}"${active === key ? ' class="active" aria-current="page"' : ''}>${icon(ic)}<span>${label}</span></a>`
    )
    .join('\n  ')}
  <span class="tb-off" aria-disabled="true">${icon('board')}<span>تدريب</span></span>
</nav>`;
}

function layout({ base = '', title, desc, active, body, bg = '', ctx = null, headExtra = '' }) {
  return `<!doctype html>
<html lang="ar" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc || site.description)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc || site.description)}">
<meta property="og:type" content="website">
<script>(function(){try{var t=localStorage.getItem('zmp:theme');if(t!=='dark'&&t!=='light')t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';document.documentElement.setAttribute('data-theme',t);document.documentElement.style.backgroundColor=t==='dark'?'#0C161C':'#F5F7F9'}catch(e){}})()</script>
<meta name="color-scheme" content="light dark">
<meta name="theme-color" content="#0B3C4D">
<link rel="manifest" href="${base}manifest.webmanifest">
<link rel="apple-touch-icon" href="${base}assets/icons/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="ميكانيكا باور الزقازيق">
<link rel="stylesheet" href="${base}assets/css/style.css?v=${CSS_V}">
${bg}
<link rel="icon" href="data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' rx='24' fill='%230B3C4D'/><text x='50' y='72' font-size='58' font-family='sans-serif' font-weight='bold' fill='%23E79A2E' text-anchor='middle'>ق</text></svg>">
${headExtra}</head>
<body>
${header(base, active)}
${body}
${ctx ? `<div id="zmpCtx" hidden data-subject="${esc(ctx.subject)}" data-page="${esc(ctx.page)}"></div>` : ''}
${footer(base)}
${tabbar(base, active)}
<script src="${base}assets/js/site.js?v=${JS_V}"></script>
</body>
</html>
`;
}

/* ---------------- pieces ---------------- */

function noticeBar() {
  return `<div class="notice">${icon('info')}<div>${esc(site.notice)}</div></div>`;
}

const driveFileId = (url) => {
  const m = String(url || '').match(/(?:file\/d\/|folders\/)([-\w]{10,})/);
  return m ? m[1] : null;
};

// أساس اللينكات الداخلية وقت بناء الصفحة الحالية ('' من الجذر، '../' من جوه مجلد)
let CUR_BASE = '';

// فولدرات درايف اللي بقت صفحات جوه الموقع: مفتاحها id الفولدر
const contentMemo = new Map();
function folderHasContent(id, seen = new Set()) {
  const f = TF[id];
  if (!f) return false;
  if (contentMemo.has(id)) return contentMemo.get(id);
  if (seen.has(id)) return false;
  seen.add(id);
  let ok = realFiles(f).length > 0;
  if (!ok) ok = (f.folders || []).some((c) => folderHasContent(c.id, seen));
  contentMemo.set(id, ok);
  return ok;
}
// null معناها: الفولدر مش معروف أو قراءته فشلت — ساعتها بنسيب لينك درايف زي ما هو
const folderInSite = (url) => {
  const id = driveFileId(url);
  if (!id || !TF[id] || TF[id].error) return null;
  return folderHasContent(id) ? id : null;
};

// صف لينك: الملف بيتفتح جوه الصفحة (preview)، والفولدر بيفتح صفحته جوه الموقع.
// لينك درايف بيفضل للاحتياطي بس (فولدر مش معروف أو قراءته فشلت).
const outboundFolders = new Map();
let NEW_ON = false; // شارة «جديد» بتظهر في صفحات المواد بس
function driveRow(title, url, note, compact = false, kind = 'folder') {
  const isFile = kind === 'file' || /\/file\/d\//.test(String(url || ''));
  const id = driveFileId(url);

  if (isFile) {
    const isVideo = /\.(mp4|mov|m4v|webm|mkv|avi)$/i.test(String(title || ''));
    const attrs = id
      ? ` data-preview="drive:${id}" data-title="${esc(String(title || '').replace(/(\.(pdf|pptx?|ppsx|docx?|xlsx?|csv|mp4|mov|m4v|webm|mkv|avi|mp3|m4a|zip|rar|7z|png|jpe?g|gif|txt|rtf))+$/i, ''))}" class="link-row previewable${isVideo ? ' is-video' : ''}"`
      : ` class="link-row"`;
    return `<a${id ? ` id="f-${esc(id)}"` : ''}${attrs} href="${id ? `#file=${esc(id)}` : esc(url)}"${id ? '' : ' target="_blank" rel="noopener"'}>
    <span class="ic">${icon(isVideo ? 'video' : 'file')}</span>
    <span class="txt"><b>${esc(String(title || '').replace(/(\.(pdf|pptx?|ppsx|docx?|xlsx?|csv|mp4|mov|m4v|webm|mkv|avi|mp3|m4a|zip|rar|7z|png|jpe?g|gif|txt|rtf))+$/i, ''))}</b>${note ? `<span>${esc(note)}</span>` : ''}</span>
    <span class="go">${NEW_ON && id && isNewFile(id) ? '<em class="new-pill">جديد</em>' : ''}${id ? (isVideo ? 'شغّل' : 'اعرض') : 'فتح'}${icon('arrowLeft')}</span>
  </a>`;
  }

  const f = id ? TF[id] : null;
  if (f && f.error) {
    return `<div class="link-row is-locked">
    <span class="ic" style="color:var(--accent)">${icon('lock')}</span>
    <span class="txt"><b>${esc(title)}</b><span>محتاج صلاحية — الفولدر مش متشارك على درايف</span></span>
    <span class="go">مقفول</span>
  </div>`;
  }
  if (f && !f.error) {
    if (!folderHasContent(id)) return ''; // فولدر فاضي: مش بيتعرض خالص
    const bits = [];
    if ((f.folders || []).length) bits.push(`${f.folders.length} فولدر`);
    if (realFiles(f).length) bits.push(`${realFiles(f).length} ملف`);
    return `<a class="link-row" href="${CUR_BASE}folders/${id}.html">
    <span class="ic">${icon('folder')}</span>
    <span class="txt"><b>${esc(title)}</b>${note ? `<span>${esc(note)}</span>` : bits.length ? `<span>${esc(bits.join(' · '))}</span>` : ''}</span>
    <span class="go">${compact ? '' : 'افتح'}${icon('arrowLeft')}</span>
  </a>`;
  }

  if (id) outboundFolders.set(id, title);
  return `<div class="link-row">
    <span class="ic">${icon('folder')}</span>
    <span class="txt"><b>${esc(title)}</b>${note ? `<span>${esc(note)}</span>` : '<span>مش متاح جوه الموقع دلوقتي</span>'}</span>
    <span class="go">—</span>
  </div>`;
}

function courseCard(c, base = '', showTerm = false) {
  const n = counts(c);
  const entry = driveEntry(c);
  const name = displayName(c, entry);
  const chips = [];
  if (n.lectures) chips.push(`<span class="chip">${icon('video')}${n.lectures} محاضرة</span>`);
  if (n.sections) chips.push(`<span class="chip">${icon('board')}${n.sections} سكشن</span>`);
  if (n.exams) chips.push(`<span class="chip">${icon('file')}${n.exams} امتحان</span>`);
  const slotOpts = electiveOptions(c, entry);
  if (slotOpts) chips.push(`<span class="chip">${icon('folder')}${slotOpts.options.length} خيارات</span>`);
  else if (entry) chips.push(`<span class="chip">${icon('cloud')}درايف · ${(entry.subfolders || []).length}</span>`);
  if (!chips.length) chips.push(`<span class="chip">${icon('file')}المحتوى هيتضاف</span>`);

  return `
    <article class="course-card">
      <button class="fav-btn" type="button" data-fav="${esc(courseSlug(c))}" aria-pressed="false" aria-label="ضيف ${esc(name)} لموادي" title="ضيف لموادي">${icon('star')}</button>
      ${showTerm && c.term ? `<div class="top"><span class="chip">${esc(c.term.name)}</span></div>` : ''}
      <h3><a href="${courseUrl({ slug: courseSlug(c) }, base)}">${esc(name)}</a></h3>
      ${c.summary ? `<p>${esc(c.summary)}</p>` : ''}
      <div class="chips">${electiveTag(c, entry)}${chips.join('')}</div>
      <div class="foot"><span>افتح المادة</span><span>${icon('arrowLeft')}</span></div>
    </article>`;
}

// فولدر المادة نفسه (وأي فولدر إضافي) → بيانات المادة، عشان الـ breadcrumbs والبحث
const COURSE_BY_FOLDER = {};
allCourses().forEach((c) => {
  const entry = driveEntry(c);
  if (!entry) return;
  const info = { slug: courseSlug(c), name: displayName(c), yearId: c.year.id, yearName: c.year.name };
  [entry.url, ...(entry.extraFolders || []).map((f) => f.url)].forEach((u) => {
    const fid = driveFileId(u);
    if (fid && !COURSE_BY_FOLDER[fid]) COURSE_BY_FOLDER[fid] = info;
  });
});

/* ---------------- pages ---------------- */

function buildHome() {
  const base = '';
  const termCount = years.reduce((a, y) => a + (y.terms || []).length, 0);
  const coursesTotal = allCourses().length;
  const withDrive = allCourses().filter((c) => driveEntry(c)).length;

  const yearsGrid = years
    .map((y) => {
      const names = allCourses()
        .filter((c) => c.year.id === y.id)
        .slice(0, 3)
        .map((c) => c.name)
        .join(' · ');
      return `
      <a class="year-card" href="${yearUrl(y, base)}" data-year="${esc(y.id)}" data-year-name="${esc(y.name)}">
        <span class="num">${esc(y.num)}</span>
        <h3>${esc(y.name)}</h3>
        <p class="names">${esc(names)} …</p>
        <span class="meta"><span>${(y.terms || []).length} ترم · ${totalFor(y)} مادة</span><span class="arrow">${icon('arrowLeft')}</span></span>
      </a>`;
    })
    .join('\n');

  const jumpRows = years
    .map(
      (y) => `
        <a class="jump-row" href="${yearUrl(y, base)}">
          <span class="jn">${esc(y.num)}</span>
          <span class="jt">${esc(y.name)}</span>
          <span class="jc">${totalFor(y)} مادة</span>
        </a>`
    )
    .join('');

  const features = [
    ['video', 'محاضرات بالفيديو', 'محاضرات الدكاترة مرتبة بالترم، مضمّنة من يوتيوب ومش مرفوعة على الموقع.'],
    ['board', 'سكاشن', 'شرح السكاشن والمسائل من هيئة المعاونة، جنب محاضرة كل أسبوع.'],
    ['cloud', 'لينكات درايف', 'فولدر لكل مادة فيه السلايدات والشيتات، لينك واحد بدل ما تدور في جروبات.'],
    ['file', 'امتحانات سابقة', 'امتحانات السنين اللي فاتت في مكان واحد، مع الحلول لو موجودة.'],
  ]
    .map(
      ([ic, t, d]) => `
      <div class="feature">
        <span class="ic">${icon(ic)}</span>
        <h3>${t}</h3>
        <p>${d}</p>
      </div>`
    )
    .join('\n');

  // كارت آخر واحد: بلاغ عن حاجة ناقصة — واتساب مباشرة، والرقم مش مكتوب على الصفحة
  const reportCard = `
      <div class="feature">
        <span class="ic">${icon('info')}</span>
        <h3>حاجة ناقصة أو عندك اقتراح أو إضافة</h3>
        <p>لو لقيت مادة ناقصة أو ملف مش بيفتح، ابعت لنا وهنضيفها.</p>
        <a class="btn btn-primary feature-btn" href="${esc(waLink('السلام عليكم، فيه حاجة ناقصة على الموقع: '))}" target="_blank" rel="noopener">ابعتلنا</a>
      </div>`;

  const body = `
<section class="hero">
  <div class="wrap">
    <div class="hero-grid">
      <div class="hero-main">
        <div class="hero-top">
          <span class="eyebrow"><span class="dot"></span>${esc(site.faculty)}</span>
          <a class="hero-follow" href="${FB_PAGE}" target="_blank" rel="noopener">${icon('fbs')}<b>تابعنا</b></a>
          <a class="hero-follow hero-follow-yt" href="${YT_PLAYLIST}" target="_blank" rel="noopener">${icon('yts')}<b>يوتيوب</b></a>
        </div>
        <h1>كل مواد <span class="hl">قوى ميكانيكا</span><br>في مكان واحد</h1>
        <p class="lead">محاضرات وسكاشن بالفيديو، لينكات درايف، وامتحانات السنين اللي فاتت — مرتبة بالفرقة والترم والمادة، بدل ما تدور في درايفات وجروبات متفرقة.</p>
        <div class="hero-actions">
          <a class="btn btn-primary" href="${yearUrl(years[0], base)}">ابدأ من ${esc(years[0].name)} ${icon('arrowLeft')}</a>
          <a class="btn btn-ghost" href="${base}courses/index.html">كل المواد (${coursesTotal})</a>
        </div>
      </div>
      <aside class="hero-side">
        <div class="jump-card">
          <span class="jump-title">ادخل على فرقتك</span>
          ${jumpRows}
        </div>
      </aside>
    </div>
    <div class="stats">
      <div class="stat"><b>${years.length}</b><span>فرق دراسية</span></div>
      <div class="stat"><b>${termCount}</b><span>ترمات</span></div>
      <div class="stat"><b>${coursesTotal}</b><span>مادة على اللائحة</span></div>
      <div class="stat"><b>${withDrive}</b><span>مادة عليها محتوى درايف</span></div>
    </div>
  </div>
</section>

<section class="section fav-entry-sec"><div class="wrap">
  <div class="link-list">
  <a class="link-row fav-entry" href="${base}favorites.html"><span class="ic">${icon('star')}</span><span class="txt"><b>المفضلة</b><span id="favFilesCount">الملفات اللي تحط عليها نجمة بتتجمع هنا</span></span><span class="go">افتح${icon('arrowLeft')}</span></a>
  </div>
</div></section>
<section class="section" id="mycourses" hidden>
  <div class="wrap">
    <div class="block-head"><h2><span class="ic">${icon('star')}</span>موادي</h2><span class="hint">محفوظة على جهازك</span></div>
    <div class="links" id="favList"></div>
  </div>
</section>
<script type="application/json" id="courseIndex">${JSON.stringify(allCourses().map((c) => ({ s: c.slug, n: displayName(c), u: courseUrl({ slug: c.slug }, ''), y: c.year.name, yid: c.year.id, t: c.term.name }))).replace(/</g, '\\u003c')}</script>
<section class="section" id="years">
  <div class="wrap">
    <div class="section-head">
      <div>
        <h2>الفرق الدراسية</h2>
        <p>اختار فرقتك، وبعدين الترم، وهتلاقي كل موادها بترتيبها.</p>
      </div>
    </div>
    <div style="margin-bottom:22px">${noticeBar()}</div>
    <div class="year-bar" id="yearBar" hidden><span id="yearBarTxt"></span><button type="button" id="yearChange" class="year-change"></button></div>
    <div class="years">
      ${yearsGrid}
    </div>
  </div>
</section>

<section class="section" id="exams">
  <div class="wrap">
    <div class="section-head">
      <div>
        <h2>امتحانات سابقة</h2>
        <p>أسئلة السنين لكل مادة، متفَرّغة من أوراق الامتحانات نفسها.</p>
      </div>
      <a class="link-more" href="${base}exams/index.html">كل الامتحانات ${icon('arrowLeft')}</a>
    </div>
    <div class="exams-grid">${years.map((y) => pastYearCard(y, base)).join('\n')}</div>
  </div>
</section>

<section class="section section-alt">
  <div class="wrap">
    <div class="section-head">
      <div>
        <h2>إيه اللي هتلاقيه في كل مادة</h2>
        <p>كل صفحة مادة فيها أربع حاجات أساسية، وبتتحدث أول بأول.</p>
      </div>
    </div>
    <div class="features">${features}${reportCard}</div>
  </div>
</section>

<section class="section" id="about">
  <div class="wrap">
    <div class="section-head">
      <div>
        <h2>عن الموقع</h2>
      </div>
    </div>
    <p class="about-made">الموقع ده مبادرة طلابية بتجمع محتوى قسم هندسة القوى الميكانيكية بجامعة الزقازيق في مكان واحد: محاضرات، سكاشن، لينكات درايف، وامتحانات سابقة، بدل ما كل حاجة تبقى متفرقة.</p>
    <p class="about-by">عامله <b>Omar Elabbasy</b>، طالب في القسم، الفرقة الرابعة.</p>
    <p class="about-dua">لا تنسونا من صالح دعائكم.</p>
    <p class="about-dua">شارك الموقع مع غيرك لتعم الفائدة.</p>
    <div class="notice">${icon('info')}<div><b>الموقع مش تابع رسمي للكلية،</b> ومحتواه ملك أصحابه من أعضاء هيئة التدريس والهيئة المعاونة. الموقع بينظّم اللينكات بس.</div></div>
  </div>
</section>
`;
  return layout({
    base,
    title: `${site.title} — ${site.tagline}`,
    desc: site.description,
    active: 'home',
    body,
  });
}

function sharedBlock(y, t, base) {
  if (!SHOW_SHARED) return '';
  const td = termDrive(y, t);
  const shared = ((td && td.shared) || []).filter((s) => !HIDDEN.has(s.url) && !(s.kind === 'file' && isTimetable(s.name)) && !HIDDEN_SHARED_NAMES.has(String(s.name || '').trim()));
  if (!shared.length) return '';
  return `
      <div class="block-head" style="margin:36px 0 14px">
        <h2 style="font-size:17px"><span class="ic">${icon('cloud')}</span>نشرات وتجميعات</h2>
        <span class="hint">${esc(t.name)} على درايف</span>
      </div>
      <div class="sub-grid">
        ${shared.map((s) => driveRow(s.name, s.url, s.kind === 'file' ? 'ملف' : 'فولدر', true)).join('')}
      </div>`;
}

function buildYear(y) {
  const base = '../';
  CUR_BASE = base;
  const terms = y.terms || [];
  const termNav = terms
    .map(
      (t, i) =>
        `<a class="pill${i === 0 ? ' active' : ''}" href="#${t.id}" data-term="${t.id}">${esc(t.name)} <span class="count">${(t.courses || []).length}</span></a>`
    )
    .join('');

  const termSections = terms
    .map((t) => {
      const courses = (t.courses || []).map((c) => courseCard({ ...c, year: y, term: t }, base)).join('\n');
      const td = termDrive(y, t);
      return `
    <section class="section tight" id="${t.id}" data-term-section>
      <div class="section-head">
        <div>
          <h2>${esc(t.name)}</h2>
          <p>${(t.courses || []).length} مادة</p>
        </div>
        ${td ? `<a class="link-more" href="${base}drive/${y.id}.html">${icon('cloud')}درايف الترم كامل ${icon('arrowLeft')}</a>` : ''}
      </div>
      ${(t.courses || []).length ? `<div class="courses">${courses}</div>` : `<div class="empty">المقررات هتتضاف.</div>`}
      ${sharedBlock(y, t, base)}
    </section>`;
    })
    .join('\n');

  const idx = years.findIndex((x) => x.id === y.id);
  const prev = years[idx - 1];
  const next = years[idx + 1];
  const yd = yearDrive(y);
  const yearFiles = ((yd && yd.shared) || []).filter((f) => !HIDDEN.has(f.url) && !(f.kind === 'file' && isTimetable(f.name)) && !HIDDEN_SHARED_NAMES.has(String(f.name || '').trim()));

  const NM_CSS = y.id === 'fourth' ? `<style>

/* ===== بلوك «المنهج الجديد 2027» — معاينة ===== */
.nm { padding: 24px 0 4px; }
.nm-box { position: relative; overflow: hidden; background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); box-shadow: var(--shadow-sm); }
.nm-box::before { content: ""; position: absolute; inset-inline: 0; top: 0; height: 3px; background: linear-gradient(90deg, var(--accent), var(--brand-2)); }
.nm-head { display: flex; align-items: center; gap: 12px; padding: 16px 18px 12px; border-bottom: 1px solid var(--line-2); }
.nm-head > div { flex: 1 1 auto; min-width: 0; }
.nm-badge { flex: none; font-size: 11px; font-weight: 800; color: #3B2503; background: var(--accent); border-radius: 999px; padding: 3px 10px; letter-spacing: .02em; }
.nm-head h2 { margin: 0; font-size: 19px; font-weight: 800; letter-spacing: -.2px; color: var(--ink); }
.nm-legend { margin-inline-start: auto; flex: none; font-size: 11.5px; color: var(--muted); border: 1px dashed var(--bd); border-radius: 999px; padding: 3px 10px; white-space: nowrap; }
.nm-grid { display: grid; grid-template-columns: 1fr 1fr; align-items: start; gap: 12px; padding: 14px 18px 16px; }
.nm-col { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.nm-card { background: var(--tint-2); border: 1px solid var(--line-2); border-radius: 14px; padding: 12px 12px 13px; }
.nm-card h3 { display: flex; align-items: center; gap: 8px; margin: 0 0 9px; font-size: 14.5px; font-weight: 800; color: var(--brand); }
.nm-card h3 .n { flex: none; width: 21px; height: 21px; border-radius: 7px; display: grid; place-items: center; background: var(--tint); border: 1px solid var(--bd); color: var(--brand-2); font-size: 11.5px; font-weight: 800; }
.nm-lines { list-style: none; margin: 0; padding: 0; display: grid; gap: 7px; }
.nm-line { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 7px; background: var(--card); border: 1px solid var(--line); border-radius: 10px; padding: 7px 9px 8px; }
.nm-chap { flex: 1 1 auto; min-width: 0; font-size: 12.8px; line-height: 1.7; font-weight: 600; color: var(--ink); }
.nm-by { flex: none; display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; font-size: 12.2px; color: var(--ink-2); }
.nm-arrow { color: var(--muted); font-weight: 700; }
.nm-doc { font-weight: 700; color: var(--brand-2); }
.nm-file { font-size: 10.8px; font-weight: 700; color: var(--brand-2); background: var(--tint); border: 1px solid var(--bd); border-radius: 999px; padding: 0 7px; line-height: 1.65; }
.nm-tag { font-size: 10.5px; font-weight: 800; color: var(--warn-ink); background: var(--warn-bg); border: 1px solid var(--warn-bd); border-radius: 999px; padding: 0 7px; line-height: 1.65; }
.nm-miss { font-size: 11.2px; font-weight: 600; color: var(--muted); border: 1px dashed var(--bd); border-radius: 6px; padding: 0 6px; line-height: 1.6; }
.nm-note { flex: 1 1 100%; font-size: 11.6px; line-height: 1.7; color: var(--muted); }
.nm-check { flex: 1 1 100%; list-style: none; margin: 1px 0 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }
.nm-check li { display: flex; align-items: baseline; gap: 6px; font-size: 11.6px; line-height: 1.6; color: var(--muted); }
.nm-check .mk { flex: none; font-size: 11px; line-height: 1.6; color: var(--muted); }
.nm-check .mk.on { color: #1F8A5B; font-weight: 700; }
.nm-check .tx { flex: 1 1 auto; min-width: 0; }
.nm-check .tx b { color: var(--ink); font-weight: 700; }
@media (max-width: 760px) {
  .nm-grid { grid-template-columns: 1fr; padding: 12px 12px 14px; }
  .nm-col { display: contents; }
  .nm-head { padding: 14px 13px 11px; }
  .nm-legend { display: none; }
}

</style>\n` : '';
  const NM_DOCS_BLOCK = y.id === 'fourth' ? (() => {
    const cards = NEWMAP.subjects.map((sub) => {
      const docs = NMDOCS.filter((d) => d.subjects.has(sub.name));
      return `<article class="nm-card"><h3><span class="n">${sub.n}</span>${esc(sub.name)}</h3>
        <p class="hint" style="margin:0 0 8px">دكاترة المادة على الموقع:</p>
        <div style="display:flex;gap:6px;flex-wrap:wrap">${docs.map((d) => `<a class="chip" href="${base}doctors/${d.pageSlug}.html">${icon('file')}د. ${esc(d.label)}</a>`).join('')}</div>
      </article>`;
    });
    const col = (arr) => `<div class="nm-col">${arr.join('')}</div>`;
    const left = cards.filter((_, i) => i % 2 === 0);
    const right = cards.filter((_, i) => i % 2 === 1);
    return `\n<section class="nm" id="nm-doctors"><div class="wrap"><div class="nm-box"><div class="nm-head"><span class="nm-badge">جديد</span><div><h2>صفحة لكل دكتور</h2></div><span class="nm-legend">اضغط على اسم الدكتور</span></div><div class="nm-grid">${col(left)}${col(right)}</div></div></div></section>\n`;
  })() : '';
  const NM_BLOCK = y.id === 'fourth' ? `\n<section class="nm" id="newmap"><div class="wrap"><div class="nm-box"><div class="nm-head"><span class="nm-badge">جديد</span><div><h2>المنهج الجديد 2027</h2></div><span class="nm-legend">الشابتر ← الدكتور اللي شرحه</span></div><div class="nm-grid"><div class="nm-col"><article class="nm-card"><h3><span class="n">1</span>محطات القوى</h3><ul class="nm-lines"><li class="nm-line"><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور محمد خيري</span><span class="nm-file">ملف</span><span class="nm-file">فيديوهات</span></div><ul class="nm-check"><li><span class="mk">☐</span><span class="tx"><b>Combustion</b> — شرح محاضرة في الكلية، وملف المحاضرة اتبعت</span></li><li><span class="mk">☐</span><span class="tx"><b>Telegram</b> — وبعدها ٣ فيديوهات اتبعتوا على التليجرام</span></li></ul></li><li class="nm-line"><div class="nm-chap"><span class="nm-chap">بويلرات ومحطات</span></div><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور عبد السلام زقلط</span></div><span class="nm-note">مسألة بتتكرر بقالها حوالي 10 سنين بتغيير أرقام بسيطة، بتيجي في الميد والفاينل، ونظري 5 أسئلة ثابتة</span></li><li class="nm-line"><div class="nm-chap"><span class="nm-chap">3 سلايدات على الدرايف</span></div><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور الشحات</span><span class="nm-file">السلايدات</span></div></li><li class="nm-line"><div class="nm-chap"><span class="nm-chap">السلايد الأول — Gas Turbine (كامل)</span></div><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور هشام</span><span class="nm-file">السلايدات</span></div><span class="nm-note">السلايد التاني Modification: مقرر لحد صفحة 22 بس — من 23 لآخر السلايد مش مقرر</span></li></ul></article><article class="nm-card"><h3><span class="n">2</span>تبريد وتكييف 2</h3><ul class="nm-lines"><li class="nm-line"><div class="nm-chap"><span class="nm-chap">محاضرة العمليات — اتلغت</span></div><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور محمد السيد</span></div></li><li class="nm-line"><div class="nm-chap"><span class="nm-chap">محاضرة واحدة بعد الميد، شرح فيها العمليات (Cooling Load و Duct Sizing)</span></div><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور عماد زيدان</span></div></li><li class="nm-line"><div class="nm-chap"><span class="nm-chap">محاضرة في الكلية، ومحاضرة تانية يوم التلات ١٥/١٢ (هتتعدل أو هتتضاف)</span></div><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور محمد عبدالعزيز</span></div></li></ul></article></div><div class="nm-col"><article class="nm-card"><h3><span class="n">3</span>CFD</h3><ul class="nm-lines"><li class="nm-line"><div class="nm-chap"><span class="nm-chap">Chapter 1</span></div><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور مفرح</span></div><span class="nm-note">4 محاضرات للشابترين</span><ul class="nm-check"><li><span class="mk on">✓</span><span class="tx">Classification of PDEs</span></li><li><span class="mk on">✓</span><span class="tx">Finite Difference Approximation</span></li></ul></li><li class="nm-line"><div class="nm-chap"><span class="nm-chap">Chapter 2</span></div><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور مفرح</span></div></li><li class="nm-line"><div class="nm-chap"><span class="nm-chap">Parabolic — قبل الميد</span></div><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور إسلام سيف</span></div></li><li class="nm-line"><div class="nm-chap"><span class="nm-chap">Elliptic — بعد الميد</span></div><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور إسلام سيف</span></div></li><li class="nm-line"><div class="nm-chap"><span class="nm-chap">Hyperbolic — بعد الميد</span></div><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور إسلام سيف</span></div></li><li class="nm-line"><div class="nm-chap"><span class="nm-chap">4 محاضرات — التالتة شرح، والرابعة شرح شابتر</span></div><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور محمد برعي</span><span class="nm-file">فولدر شرح طلبة 2027</span></div><ul class="nm-check"><li><span class="tx"><b>Chapter 3</b> — Navier Stokes Solution</span></li><li><span class="tx"><b>Chapter 4</b> — Grid Generation</span></li></ul></li></ul></article><article class="nm-card"><h3><span class="n">4</span>تربو</h3><ul class="nm-lines"><li class="nm-line"><div class="nm-chap"><span class="nm-chap">Axial Compressor — أول شابتر</span></div><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور جبران</span></div></li><li class="nm-line"><div class="nm-chap"><span class="nm-chap">Axial Turbine</span></div><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور جبران</span></div></li><li class="nm-line"><div class="nm-chap"><span class="nm-chap">Radial Turbine — بعد الميد</span></div><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور إسلام سيف</span></div></li><li class="nm-line"><div class="nm-chap"><span class="nm-chap">Centrifugal Compressor</span></div><div class="nm-by"><span class="nm-arrow">←</span><span class="nm-doc">دكتور محمد عميرة</span></div></li></ul></article></div></div></div></div></section>\n` : '';
  const body = `
<section class="page-hero">
  <div class="wrap">
    <nav class="crumbs">
      <a href="${base}index.html">الرئيسية</a><span class="sep">/</span>
      <a href="${base}index.html#years">الفرق الدراسية</a><span class="sep">/</span>
      <span class="current">${esc(y.name)}</span>
    </nav>
    <h1>${esc(y.name)} — هندسة القوى الميكانيكية</h1>
    <p class="lede">${(y.terms || []).length} ترم، ${totalFor(y)} مادة.</p>
    <div class="drv-open"><a class="btn btn-outline" href="${base}drive/${y.id}.html">${icon('cloud')}الدرايف كامل</a><a class="btn btn-outline" href="${base}exams/${y.id}.html">${icon('file')}امتحانات سابقة</a></div>
  </div>
</section>
${NM_BLOCK}${NM_DOCS_BLOCK}${y.id === 'fourth' ? audioTeaserBlock(base) : ''}
<div class="term-nav">
  <div class="wrap">
    <span class="label">الترم:</span>
    ${termNav}
  </div>
</div>

<div class="wrap">
  ${termSections}
  ${SHOW_SHARED && yearFiles.length ? `<div class="block"><div class="block-head"><h2><span class="ic">${icon('file')}</span>ملفات الفرقة</h2></div><div class="sub-grid">${yearFiles.map((f) => driveRow(f.name, f.url, 'ملف', true)).join('')}</div></div>` : ''}
  <div class="pager">
    ${next ? `<a href="${yearUrl(next, base)}"><span class="k">الفرقة اللي بعدها</span><span class="v">${esc(next.name)}</span></a>` : '<span></span>'}
    ${prev ? `<a href="${yearUrl(prev, base)}" style="text-align:left"><span class="k">الفرقة اللي قبلها</span><span class="v">${esc(prev.name)}</span></a>` : '<span></span>'}
  </div>
</div>
`;
  return layout({
    base,
    title: `${y.name} — ${site.title}`,
    desc: `${y.name} هندسة القوى الميكانيكية — كلية الهندسة جامعة الزقازيق: ${totalFor(y)} مادة على ترمين.`,
    active: 'years',
    body,
    headExtra: NM_CSS + (y.id === 'fourth' ? TEASER_CSS : ''),
  });
}

function posterBlock(item) {
  const yt = item.youtube || '';
  return `<div class="poster${yt ? '' : ' pending'}" ${yt ? `data-yt="${esc(yt)}"` : ''}>
      <span class="tag">${yt ? 'يوتيوب' : 'الفيديو هيتضاف'}</span>
      <span class="play">${icon('play')}</span>
    </div>`;
}

/* ---------- صفحة المادة ---------- */

// صفحة مادة كاملة. o = { entry, pageName, option? } — الـ option بتتبعت بس لصفحات خيارات المواد الاختيارية
function buildCoursePage(c, o) {
  NEW_ON = true;
  const base = '../';
  CUR_BASE = base;
  const n = counts(c);
  const y = c.year;
  const t = c.term;
  const entry = o.entry || null;
  const nf = courseNewFiles(c);
  const nmDocs = (typeof NM_BY_COURSE !== 'undefined' ? NM_BY_COURSE.get(courseSlug(c)) : null) || [];
  const audioSum = AUDIO_SUM[courseSlug(c)] || [];
  const audioSumBlock = audioSum.length ? `<div class="wrap"><section class="block" id="audio">
    <div class="block-head"><h2><span class="ic">${icon('play')}</span>ملخصات صوتية</h2><span class="hint">${audioSum.length} محاضرة</span></div>
    ${audioSum.map((it) => `<div class="card" style="margin-top:12px">
      <h3 style="margin:0 0 6px;font-size:16px">${esc(it.title)}</h3>
      <p class="hint" style="margin:0 0 10px">المصدر: ${esc(it.source)} · المدة ${esc(it.duration)}</p>
      ${it.note ? `<p class="hint" style="margin:0 0 10px;font-size:12px">${esc(it.note)}</p>` : ''}
      <audio controls preload="metadata" src="${base}${esc(it.src)}" style="width:100%"></audio>
    </div>`).join('')}
  </section></div>` : '';
  const nmDocsBlock = nmDocs.length ? `<div class="wrap"><section class="block"><div class="block-head"><h2><span class="ic">${icon('file')}</span>الدكاترة</h2><span class="hint">من خريطة المنهج الجديد 2027</span></div><div class="links">${nmDocs.map((d) => `<a class="link-row" href="${base}doctors/${d.slug}.html"><span class="ic">${icon('file')}</span><span class="txt"><b>د. ${esc(d.name)}</b><span>شابتراته وملفاته في المادة دي</span></span><span class="go">افتح${icon('arrowLeft')}</span></a>`).join('')}</div></section></div>` : '';
  const nfShow = nf.slice(0, 8);
  const newBlock = nf.length ? `<div class="wrap"><section class="new-in-course">
    <h2>${icon('file')}الجديد في المادة<span class="cnt">${nf.length} ملف</span></h2>
    <div class="links">${nfShow.map((i) => `<a class="link-row" href="${base}folders/${i.folder}.html#f-${esc(i.fid)}"><span class="ic">${icon('file')}</span><span class="txt"><b>${esc(i.name.replace(/(\.(pdf|pptx?|ppsx|docx?|xlsx?|csv|mp4|mov|m4v|webm|mkv|avi|mp3|m4a|zip|rar|7z|png|jpe?g|gif|txt|rtf))+$/i, ''))}</b><span>${esc(fmtDate(i.date))}</span></span><span class="go"><em class="new-pill">جديد</em></span></a>`).join('')}</div>
    ${nf.length > nfShow.length ? `<p class="new-more">+${nf.length - nfShow.length} ملف كمان في فولدرات المادة</p>` : ''}
  </section></div>` : `<div class="wrap"><section class="new-in-course is-empty">
    <h2>${icon('file')}الجديد في المادة<span class="cnt quiet">مفيش جديد دلوقتي</span></h2>
  </section></div>`;
  const pageName = o.pageName || displayName(c);
  const option = o.option || null;

  const playerSrc = (v) => (v.youtube ? `https://www.youtube-nocookie.com/embed/${esc(v.youtube)}` : '');
  const drivePoster = (v) =>
    v.drive
      ? `<div class="poster previewable" data-preview="drive:${esc(v.drive)}" data-title="${esc(v.title || '')}" role="button" tabindex="0">
      <span class="tag">درايف</span>
      <span class="play">${icon('play')}</span>
    </div>`
      : posterBlock(v);

  const videoCards = (list) =>
    (list || [])
      .filter((v) => !v.playlist)
      .map(
        (v) => `
      <article class="video-card play">
        ${
          playerSrc(v)
            ? `<div class="frame"><iframe src="${playerSrc(v)}" loading="lazy" allow="autoplay; encrypted-media; fullscreen" allowfullscreen title="${esc(v.title)}"></iframe></div>`
            : drivePoster(v)
        }
        <div class="body">
          <h4>${esc(v.title)}</h4>
          <div class="meta">${playerSrc(v) || v.drive ? '<span class="badge">متاح</span>' : '<span class="badge pending">قريبًا</span>'}${v.from ? `<span>${esc(v.from)}</span>` : ''}${v.url ? (() => { const fid = driveFileId(v.url); return `<a class="mini${fid ? ' previewable' : ''}"${fid ? ` data-preview="drive:${esc(fid)}" data-title="${esc(v.title || '')}"` : ''} href="${fid ? `#file=${esc(fid)}` : esc(v.url)}"${fid ? '' : ' target="_blank" rel="noopener"'}>درايف</a>`; })() : ''}</div>
        </div>
      </article>`
      )
      .join('');

  const playlistRows = (list) =>
    (list || [])
      .filter((v) => v.playlist)
      .map((v) => driveRow(v.title, v.url, 'قائمة تشغيل', false, 'file'))
      .join('');

  const extras = (c.extras || [])
    .map((x) =>
      x.url
        ? `<a class="chip" href="${esc(x.url)}" target="_blank" rel="noopener">${icon('link')}${esc(x.title)}</a>`
        : `<span class="chip">${icon('link')}${esc(x.title)} <span style="opacity:.6">— قريبًا</span></span>`
    )
    .join('');

  const slot = (text) => `<div class="slot">${icon('info')}<span>${text}</span></div>`;

  /* --- مطابقة فولدرات درايف مع أقسام الصفحة --- */
  const subs = entry ? entry.subfolders || [] : [];
  const driveVideos = (entry && entry.videos) || [];
  const playlists = playlistsFor(y.id, pageName);
  const driveExams = (entry && entry.examFiles) || [];
  const RE = {
    lectures: /محاضر|lecture|شرح|فديو|فيديو|video|playlist/i,
    sections: /شيت|سكشن|sheet|section|مسائل|tutorial/i,
    exams: /امتحان|exam|فاينل|final|ميد|mid|quiz|كويز/i,
    extras: /ملخص|summary|مرجع|مراجع|review|مراجعة|mcq|pdf|كتاب|book/i,
  };
  const rowsFor = (re) =>
    subs.filter((s) => re.test(s.name)).map((s) => driveRow(s.name, s.url, '')).join('');

  const lectureRows = rowsFor(RE.lectures);
  const sectionRows = rowsFor(RE.sections);
  const examRows = rowsFor(RE.exams);
  const extraRows = rowsFor(RE.extras);

  const extraFolders = (entry && entry.extraFolders) || [];
  const driveBlockContent = entry
    ? `
    <div class="link-list">
      ${driveRow(pageName, entry.url, `${entry.direct && entry.folder && entry.folder.trim() !== pageName ? entry.folder.trim() + ' · ' : ''}${subs.length} عنصر جوه الفولدر`)}
    </div>
    ${
      subs.length
        ? `<div class="sub-grid" style="margin-top:10px">${subs.map((s) => driveRow(s.name, s.url, s.kind === 'file' ? 'ملف' : '', true, s.kind)).join('')}</div>`
        : ''
    }
    ${extraFolders
      .filter((f) => folderInSite(f.url) || !TF[driveFileId(f.url)])
      .map(
        (f) => `
    <div class="link-list" style="margin-top:10px">
      ${driveRow(f.name, f.url, `${(f.subfolders || []).length} عنصر جوه الفولدر`)}
    </div>`
      )
      .join('')}`
    : '';

  // كارت قائمة تشغيل يوتيوب — بيفتح مشغل جوه الصفحة زي باقي الفيديوهات
  const playlistCards = playlists
    .map((p, pi) => {
      const vids = playlistVideos[p.id] || [];
      const panelId = `pl-${esc(p.id)}-${pi}`;
      const list = vids.length
        ? `<button type="button" class="pl-toggle" aria-expanded="false" aria-controls="${panelId}">
            <span class="pl-toggle-t">${esc(p.title)}</span>
            <span class="pl-toggle-n">${vids.length} فيديو</span>
            <span class="pl-toggle-i" aria-hidden="true">▾</span>
          </button>
          <ol class="pl-list" id="${panelId}" hidden>
            ${vids
              .map(
                (v, i) =>
                  `<li data-vid="${esc(v.id)}"><button type="button" class="pl-check" aria-pressed="false" aria-label="علّم الفيديو كمشاهَد"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg></button><button type="button" class="pl-item" data-vid="${esc(v.id)}"><span class="pl-n">${i + 1}</span><span class="pl-t">${esc(v.title)}</span></button></li>`
              )
              .join('')}
          </ol>`
        : '';
      return `
      <article class="video-card play">
        <div class="poster" data-ytlist="${esc(p.id)}" data-title="${esc(p.title)}">
          ${vids.length ? `<img class="thumb" src="https://i.ytimg.com/vi/${esc(vids[0].id)}/hqdefault.jpg" alt="" loading="lazy" decoding="async" onerror="this.remove()">` : ''}
          <span class="play">${icon('play')}</span>
        </div>
        <div class="body">
          <h4>${esc(p.title)}</h4>
          <div class="meta"><span class="badge">قائمة تشغيل · يوتيوب</span><span>${esc(p.channel || YT.name)}</span></div>
          ${vids.length ? `<div class="pl-prog" data-total="${vids.length}"><div class="pl-prog-t"><span class="pl-prog-l">خلصت 0 من ${vids.length} · 0%</span><button type="button" class="pl-resume" hidden>كمّل من آخر فيديو</button></div><div class="pl-bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div></div>` : ''}
          ${list}
        </div>
      </article>`;
    })
    .join('');

  // مفيش قسم فاضي: أي قسم مفيهوش محتوى بيتشال خالص من الصفحة
  const audioData = !option ? AUDIO[courseSlug(c)] : null;
  const gradeData = !option ? gradeFor(y.id, t.id, c.name) : null;
  const audioHtml = audioData
    ? `<div class="aud" id="aud" data-base="${base}">
  <p class="aud-note">${esc(audioData.note)}</p>
  <ol class="aud-list">${audioData.lectures
    .map((l) => `<li><button type="button" class="aud-item" data-i="${l.n - 1}" data-src="${l.base}"><span class="aud-play">${icon('play')}</span><span class="aud-t"><b>محاضرة ${l.n}</b> ${esc(l.title)}</span></button></li>`)
    .join('')}</ol>
  <div class="aud-player" hidden>
    <div class="aud-now" id="audNow"></div>
    <input type="range" id="audSeek" min="0" max="1000" value="0" aria-label="موضع التشغيل">
    <div class="aud-time"><span id="audCur">0:00</span><span id="audDur">0:00</span></div>
    <div class="aud-ctl">
      <button type="button" id="audBack" aria-label="رجوع عشر ثواني">-10</button>
      <button type="button" id="audToggle" class="aud-main" aria-label="تشغيل">${icon('play')}</button>
      <button type="button" id="audFwd" aria-label="تقديم عشر ثواني">+10</button>
      <button type="button" id="audRate" aria-label="السرعة">1x</button>
    </div>
    <audio id="audEl" preload="none"></audio>
  </div>
  <details class="aud-tr" id="audTr"><summary>النص المكتوب</summary><div id="audText"></div></details>
  <script type="application/json" id="audData">${JSON.stringify(audioData.lectures.map((l) => ({ n: l.n, t: l.title, b: l.base, x: l.text }))).replace(/</g, '\\u003c')}</script>
  <script src="${base}assets/js/audio.js?v=${assetV('assets/js/audio.js')}" defer></script>
</div>`
    : '';
  const blockDefs = [
    ...(AUDIO_ENABLED ? [{ id: 'audio', title: 'ملخصات صوتية', ic: 'play', has: !!audioHtml, html: audioHtml }] : []),
    {
      id: 'lectures',
      title: 'المحاضرات',
      ic: 'video',
      has: !!(c.lectures || []).length || driveVideos.some((v) => !v.playlist) || !!playlistRows(driveVideos) || !!lectureRows,
      html: [
        videoCards([...(c.lectures || []), ...driveVideos]).trim()
          ? `<div class="video-grid">${videoCards([...(c.lectures || []), ...driveVideos])}</div>`
          : '',
        playlistRows(driveVideos) ? `<div class="link-list" style="margin-top:12px">${playlistRows(driveVideos)}</div>` : '',
        !(c.lectures || []).length && !driveVideos.length && lectureRows ? `<div class="link-list">${lectureRows}</div>` : '',
      ].join(''),
    },
    {
      id: 'sections',
      title: 'السكاشن',
      ic: 'board',
      has: n.sections > 0 || !!sectionRows,
      html: n.sections ? `<div class="video-grid">${videoCards(c.sections)}</div>` : `<div class="link-list">${sectionRows}</div>`,
    },
    {
      id: 'yt',
      title: 'يوتيوب',
      ic: 'video',
      has: playlists.length > 0,
      html: `<div class="video-grid">${playlistCards}</div>`,
    },
    { id: 'drive', title: 'الدرايف', ic: 'cloud', has: !!entry, html: driveBlockContent },
    {
      id: 'exams',
      title: 'الامتحانات',
      ic: 'file',
      has: n.exams > 0 || driveExams.length > 0 || !!examRows,
      html: driveExams.length
        ? `<div class="link-list">${driveExams
            .slice()
            .sort((a, b) => String(b.year || '0').localeCompare(String(a.year || '0')))
            .map((e) => driveRow(e.title, e.url, e.year ? `امتحان ${e.year}` : e.from || 'امتحان', false, 'file'))
            .join('')}</div>`
        : n.exams
        ? (c.exams || [])
            .map(
              (e) => `
      <div class="exam-row${e.url ? '' : ' disabled'}">
        <span class="name">${esc(e.title)}</span>
        <span class="type">${esc(e.type || 'PDF')}</span>
        <span class="dl">${e.url ? `<a href="${esc(e.url)}" target="_blank" rel="noopener">تحميل</a>` : 'قريبًا'}</span>
      </div>`
            )
            .join('')
        : `<div class="link-list">${examRows}</div>`,
    },
    {
      id: 'extras',
      title: 'مصادر إضافية',
      ic: 'book',
      has: n.extras > 0 || !!extraRows,
      html: n.extras ? `<div class="chips-row">${extras}</div>` : `<div class="link-list">${extraRows}</div>`,
    },
  ];

  const shown = blockDefs.filter((b) => b.has);

  const blocks = shown
    .map(
      (b) => `
  <section class="block" id="${b.id}">
    <div class="block-head">
      <h2><span class="ic">${icon(b.ic)}</span>${b.title}</h2>
    </div>
    ${b.html}
  </section>`
    )
    .join('');

  const sectionNav = shown
    .map((b, i) => `<a href="#${b.id}"${i === 0 ? ' class="active"' : ''} data-sec="${b.id}">${b.title === 'مصادر إضافية' ? 'إضافي' : b.title}</a>`)
    .join('');

  // صفحة مفيهاش أي محتوى: سطر واحد واضح بدل صناديق فاضية
  // مادة مفيهاش محتوى: لو ليها ملاحظة من اللائحة بتظهر هنا، وإلا سطر واحد بيوضح إن المحتوى هيتضاف
  const emptyPanel = `
  <section class="block">
    <div class="block-head">
      <h2><span class="ic">${icon('info')}</span>${c.note ? 'عن المادة' : 'المحتوى'}</h2>
    </div>
    ${
      c.note
        ? `<p class="empty-note note-lead">${esc(c.note)}</p>`
        : `<p class="empty-note">المادة متسجلة من اللائحة، ومحتواها هيتضاف أول بأول. مفيش مواد مرفوعة للمادة دي لسه.</p>`
    }
    <p style="margin-top:14px"><a class="btn btn-outline" href="${esc(waLink(`عندي مواد لمادة ${pageName}`))}" target="_blank" rel="noopener">عندك مواد للمادة دي؟ ابعتها على واتساب</a></p>
  </section>`;

  /* --- التنقل --- */
  let pagerNext = '';
  let pagerPrev = '';
  if (option) {
    const other = option.other;
    const slotHref = `${base}courses/${option.slotFile}`;
    pagerNext = other
      ? `<a href="${base}${optionUrl(c, other)}"><span class="k">الخيار التاني</span><span class="v">${esc(other.label)}</span></a>`
      : '';
    pagerPrev = `<a href="${slotHref}" style="text-align:left"><span class="k">رجوع</span><span class="v">${esc(option.slotName)}</span></a>`;
  } else {
    const siblings = allCourses().filter((x) => x.year.id === y.id && x.term.id === t.id);
    const i = siblings.findIndex((x) => x.slug === courseSlug(c));
    const prevC = siblings[i - 1];
    const nextC = siblings[i + 1];
    pagerNext = nextC
      ? `<a href="${courseUrl(nextC, base)}"><span class="k">المادة اللي بعدها</span><span class="v">${esc(nextC.name)}</span></a>`
      : '';
    pagerPrev = prevC
      ? `<a href="${courseUrl(prevC, base)}" style="text-align:left"><span class="k">المادة اللي قبلها</span><span class="v">${esc(prevC.name)}</span></a>`
      : '';
  }

  const crumbs = `
      <a href="${base}index.html">الرئيسية</a><span class="sep">/</span>
      <a href="${yearUrl(y, base)}">${esc(y.name)}</a><span class="sep">/</span>
      <a href="${yearUrl(y, base)}#${t.id}">${esc(t.name)}</a><span class="sep">/</span>
      ${option ? `<a href="${base}courses/${option.slotFile}">${esc(option.slotName)}</a><span class="sep">/</span>` : ''}
      <span class="current">${esc(pageName)}</span>`;

  const body = `
${SALAH}
<section class="page-hero" style="padding-bottom:56px">
  <div class="wrap">
    <nav class="crumbs">${crumbs}</nav>
  </div>
</section>


<div class="wrap">
  <div class="course-head">
    <div class="main">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <span class="chip">${esc(y.name)} — ${esc(t.name)}</span>
        ${option ? electiveTag(c, entry) : electiveTag(c, entry)}
        ${entry ? `<span class="chip">${icon('cloud')}محتوى على درايف</span>` : ''}
        ${option ? '' : `<span class="chip views-chip" id="viewsChip" data-views="c-${esc(courseSlug(c))}" hidden>${icon('eye')}<span id="viewsNum"></span></span>`}
      </div>
      <h1>${esc(pageName)}</h1>
      <p class="sub">${esc(c.summary || (option ? `خيار من ${option.slotName}. محاضرات وسكاشن وامتحانات الخيار ده في صفحة واحدة.` : c.note ? 'مادة من لائحة الكلية، والتفاصيل في الملاحظة تحت.' : 'كل محاضرات وسكاشن وامتحانات المادة هتتجمع هنا في صفحة واحدة.'))}</p>
    </div>
    <div class="actions">
      ${
        entry
          ? (() => {
              const fid = folderInSite(entry.url);
              return fid
                ? `<a class="btn btn-primary" href="${base}folders/${fid}.html">${icon('folder')}كل محتوى المادة</a>`
                : `<a class="btn btn-primary" href="${base}drive/${y.id}.html">${icon('cloud')}درايف المادة كامل</a>`;
            })()
          : ''
      }
      ${!option && courseSlug(c) === QUIZ.course ? `<a class="btn btn-outline" href="${base}quiz/${QUIZ.course}.html">${icon('file')}امتحن نفسك</a>` : ''}
      <button type="button" class="btn btn-outline" id="sharePage" data-share-title="${esc(pageName)}">${icon('link')}شارك المادة</button>
      <button class="btn btn-outline fav-btn-lg" type="button" data-fav="${esc(courseSlug(c))}" aria-pressed="false">${icon('star')}<span class="fav-txt">ضيف لموادي</span></button>
    </div>
  </div>
  ${gradesLine(gradeData)}
</div>
${nmDocsBlock}
${audioSumBlock}

<div class="wrap">
  <div class="course-search">
    <span class="cs-ic">${icon('search')}</span>
    <input id="courseSearchInput" type="search" placeholder="دوّر في ملفات ${esc(pageName)} — اكتب اسم ملف أو محاضرة" autocomplete="off" aria-label="بحث في ملفات المادة">
    <button type="button" class="cs-clear" id="courseSearchClear" hidden aria-label="مسح البحث">مسح</button>
  </div>
  <div class="cs-bar" id="courseSearchBar" hidden><span id="courseSearchCount"></span><a class="cs-all" href="${base}search.html">ابحث في الموقع كله</a></div>
  <p class="cs-empty" id="courseSearchEmpty" hidden>مفيش نتايج للكلمة دي في ملفات المادة. جرّب كلمة أقصر، أو <a href="${base}search.html">ابحث في الموقع كله</a>.</p>
</div>
${newBlock}

${shown.length ? `<div class="section-nav"><div class="wrap">${sectionNav}</div></div>` : ''}

<div class="wrap">
  ${shown.length ? blocks : emptyPanel}
  <div class="pager">
    ${pagerNext || '<span></span>'}
    ${pagerPrev || '<span></span>'}
  </div>
</div>
`;
  NEW_ON = false;
  return layout({
    base,
    title: `${pageName} — ${y.name} — ${site.title}`,
    desc: c.summary || `${pageName} — ${y.name} ${t.name} — محاضرات وسكاشن وامتحانات.`,
    active: 'courses',
    bg: bgStyle(motifFor(pageName)),
    body,
    ctx: { subject: pageName, page: `courses/${courseSlug(c)}.html` },
  });
}

/* ---------- صفحة المادة الاختيارية اللي فولدرها فيه أكتر من خيار ---------- */

// صفحة اختيار: عنوان المادة وتاجها والخيارات بس. كل خيار ليه صفحته الكاملة.
function buildElectiveSlot(c, entry, opts) {
  const base = '../';
  CUR_BASE = base;
  const y = c.year;
  const t = c.term;
  const pageName = displayName(c);
  const no = electiveNo(c.name);
  NEW_ON = true;
  const nf = courseNewFiles(c);
  const nfShow = nf.slice(0, 8);
  const newBlock = nf.length ? `<div class="wrap"><section class="new-in-course">
    <h2>${icon('file')}الجديد في المادة<span class="cnt">${nf.length} ملف</span></h2>
    <div class="links">${nfShow.map((i) => `<a class="link-row" href="${base}folders/${i.folder}.html#f-${esc(i.fid)}"><span class="ic">${icon('file')}</span><span class="txt"><b>${esc(i.name.replace(/(\.(pdf|pptx?|ppsx?|docx?|xlsx?|csv|mp4|m4v|mov|wmv|avi|mkv|webm|m4a|mp3))+$/i, ''))}</b><span>${esc(fmtDate(i.date))}</span></span><span class="go"><em class="new-pill">جديد</em></span></a>`).join('')}</div>
    ${nf.length > nfShow.length ? `<p class="new-more">+${nf.length - nfShow.length} ملف كمان في فولدرات المادة</p>` : ''}
  </section></div>` : `<div class="wrap"><section class="new-in-course is-empty">
    <h2>${icon('file')}الجديد في المادة<span class="cnt quiet">مفيش جديد دلوقتي</span></h2>
  </section></div>`;
  NEW_ON = false;

  const cards = opts.options
    .map((o) => {
      const sub = (entry && entry.optionFolders && entry.optionFolders[o.folder]) || [];
      const count = sub.length;
      return `
      <a class="opt-card" href="${base}${optionUrl(c, o)}">
        <span class="oc-top">
          <span class="oc-ic">${icon('folder')}</span>
          <span class="oc-meta">${count ? `${count} عنصر` : 'المحتوى هيتضاف'}</span>
        </span>
        <b>${esc(o.label)}</b>
        <span class="oc-folder">${esc(o.folder)}</span>
        ${
          count
            ? `<span class="oc-chips">${sub
                .slice(0, 4)
                .map((x) => `<span class="oc-chip">${esc(x.name)}</span>`)
                .join('')}${count > 4 ? `<span class="oc-chip">+${count - 4}</span>` : ''}</span>`
            : ''
        }
        <span class="oc-go">افتح الخيار ${icon('arrowLeft')}</span>
      </a>`;
    })
    .join('');

  const body = `
${SALAH}
<section class="page-hero" style="padding-bottom:56px">
  <div class="wrap">
    <nav class="crumbs">
      <a href="${base}index.html">الرئيسية</a><span class="sep">/</span>
      <a href="${yearUrl(y, base)}">${esc(y.name)}</a><span class="sep">/</span>
      <a href="${yearUrl(y, base)}#${t.id}">${esc(t.name)}</a><span class="sep">/</span>
      <span class="current">${esc(pageName)}</span>
    </nav>
  </div>
</section>

<div class="wrap">
  <div class="course-head">
    <div class="main">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <span class="chip">${esc(y.name)} — ${esc(t.name)}</span>
        ${no ? `<span class="chip elect">اختياري ${no}</span>` : ''}
      </div>
      <h1>${esc(pageName)}</h1>
      <p class="sub">المادة دي بتتاخد كواحد من ${opts.options.length === 2 ? 'خيارين' : `${opts.options.length} خيارات`} — اختار اللي بتدرسه عشان تشوف محاضراته وسكاشنه وامتحاناته.</p>
    </div>
    <div class="actions">
      ${entry ? `<a class="btn btn-primary" href="${base}drive/${y.id}.html">${icon('cloud')}درايف المادة كامل</a>` : ''}
      <button type="button" class="btn btn-outline" id="sharePage" data-share-title="${esc(pageName)}">${icon('link')}شارك المادة</button>
    </div>
  </div>
  ${gradesLine(gradeFor(y.id, t.id, c.name))}
</div>

${newBlock}
<div class="wrap">
  <div class="opt-cards">${cards}</div>
</div>
`;
  return layout({
    base,
    title: `${pageName} — ${y.name} — ${site.title}`,
    desc: `${pageName} — ${y.name} ${t.name} — اختار الخيار اللي بتدرسه.`,
    active: 'courses',
    body,
  });
}

function buildCourse(c) {
  const entry = driveEntry(c);
  const opts = electiveOptions(c, entry);
  if (opts) return buildElectiveSlot(c, entry, opts);
  return buildCoursePage(c, { entry, pageName: displayName(c) });
}


// ===== صفحات الفيديوهات (قسم منفصل عن محتوى المواد) =====
function videoCard(v, base = '../') {
  const y = years.find((x) => x.id === v.year);
  const href = fbVideoUrl(v);
  const course = allCourses().find((c) => c.year.id === v.year && (c.name === v.course || displayName(c) === v.course));
  const badge = [v.format === 'reel' ? 'ريل' : 'فيديو', mmss(v.duration)].filter(Boolean).join(' · ');
  return `<article class="vid-card">
  <a class="vid-thumb" href="${href}" target="_blank" rel="noopener" aria-label="افتح على فيسبوك">
    ${v.thumb ? `<img src="${base}${esc(v.thumb)}" alt="" loading="lazy">` : ''}
    <span class="vid-play">${icon('play')}</span>
    ${badge ? `<span class="vid-badge">${esc(badge)}</span>` : ''}
  </a>
  <div class="vid-body">
    <h3>${esc(v.title)}</h3>
    ${v.desc ? `<p>${esc(v.desc)}</p>` : ''}
    <div class="vid-meta">${y ? `<span>${esc(y.name)}</span>` : ''}${course ? `<a href="${base}videos/${course.slug}.html">${esc(displayName(course))}</a>` : `<span>${esc(v.course)}</span>`}</div>
    <a class="vid-open" href="${href}" target="_blank" rel="noopener">فتح على فيسبوك ${icon('arrowLeft')}</a>
  </div>
</article>`;
}

function videosSorted(list) {
  return list.slice().sort((a, b) => String(b.published || '').localeCompare(String(a.published || '')) || String(a.fb).localeCompare(String(b.fb)));
}

function buildVideosIndex() {
  const base = '../';
  const total = VIDEOS.length;
  const yearCards = years.map((y) => {
    const list = VIDEOS.filter((v) => v.year === y.id);
    const coursesN = new Set(list.map((v) => v.course)).size;
    return `<a class="vyd-card" href="${base}videos/${y.id}.html">
      <span class="vyd-badge">${icon('video')}</span>
      <b>${esc(y.name)}</b>
      <span class="vyd-num">${list.length ? `${list.length} فيديو في ${coursesN} مادة` : 'لسه مفيش فيديوهات'}</span>
      <span class="vyd-go">${list.length ? 'شوف الفيديوهات' : 'افتح الصفحة'}${icon('arrowLeft')}</span>
    </a>`;
  }).join('\n');
  const body = `
<section class="page-hero">
  <div class="wrap">
    <nav class="crumbs"><a href="${base}index.html">الرئيسية</a><span class="sep">/</span><span class="current">الفيديوهات</span></nav>
    <h1>الفيديوهات</h1>
    <p class="lede">${total} فيديو قصير من صفحتنا على فيسبوك — فكرة واحدة في كل فيديو، مرتبة بالفرقة والمادة. الضغط على أي فيديو بيفتحه على فيسبوك في تاب جديد.</p>
    <div class="hero-actions"><a class="btn btn-primary" href="${FB_PAGE}" target="_blank" rel="noopener">${icon('fb')}تابعنا على فيسبوك</a></div>
  </div>
</section>
<section class="section tight"><div class="wrap">
  <div class="section-head"><div><h2>فيديوهات الشرح</h2><p>شرح كامل للمواد، فيديو ورا فيديو، من إعداد فريق الموقع.</p></div></div>
  <div class="link-list">
    <a class="link-row" href="${YT_PLAYLIST}" target="_blank" rel="noopener"><span class="ic">${icon('video')}</span><span class="txt"><b>${esc(YT_PLAYLIST_TITLE)}</b><span>البلاي ليست الكاملة على يوتيوب — بتتحدث أول بأول</span></span><span class="go">اتفرج${icon('arrowLeft')}</span></a>
  </div>
</div></section>
<section class="section"><div class="wrap">
  <div class="section-head"><div><h2>بالفرقة</h2><p>اختار فرقتك تشوف فيديوهات موادها.</p></div></div>
  <div class="vyd-grid">${yearCards}</div>
</div></section>
<section class="section"><div class="wrap">
  <div class="section-head"><div><h2>كل الفيديوهات</h2><p>الأحدث الأول.</p></div></div>
  <div class="vid-grid">${videosSorted(VIDEOS).map((v) => videoCard(v, base)).join('\n')}</div>
</div></section>`;
  return layout({ base, title: `الفيديوهات — ${site.title}`, desc: 'فيديوهات قصيرة في مواد قسم قوى ميكانيكا، مرتبة بالفرقة والمادة.', active: 'videos', body });
}

function buildVideosYear(y) {
  const base = '../';
  const list = videosSorted(VIDEOS.filter((v) => v.year === y.id));
  const byCourse = new Map();
  list.forEach((v) => {
    const c = allCourses().find((x) => x.year.id === y.id && (x.name === v.course || displayName(x) === v.course));
    const key = c ? c.slug : v.course;
    if (!byCourse.has(key)) byCourse.set(key, { c, name: c ? displayName(c) : v.course, list: [] });
    byCourse.get(key).list.push(v);
  });
  const rows = [...byCourse.values()].map(({ c, name, list: vs }) => `<a class="link-row" href="${c ? `${base}videos/${c.slug}.html` : fbVideoUrl(vs[0])}"${c ? '' : ' target="_blank" rel="noopener"'}>
    <span class="ic">${icon('video')}</span>
    <span class="txt"><b>${esc(name)}</b><span>${vs.length} فيديو${c && c.term ? ` · ${esc(c.term.name)}` : ''}</span></span>
    <span class="go">${c ? 'شوف' : 'على فيسبوك'}${icon('arrowLeft')}</span>
  </a>`).join('\n');
  const idx = years.findIndex((x) => x.id === y.id);
  const next = years[idx + 1];
  const prev = years[idx - 1];
  const body = `
<section class="page-hero">
  <div class="wrap">
    <nav class="crumbs"><a href="${base}index.html">الرئيسية</a><span class="sep">/</span><a href="${base}videos/index.html">الفيديوهات</a><span class="sep">/</span><span class="current">${esc(y.name)}</span></nav>
    <h1>فيديوهات ${esc(y.name)}</h1>
    <p class="lede">${list.length ? `${list.length} فيديو في ${byCourse.size} مادة.` : 'لسه مفيش فيديوهات للفرقة دي — أول ما ينزل فيديو هيظهر هنا.'}</p>
  </div>
</section>
<div class="wrap">
  ${list.length ? `<div class="links">${rows}</div>` : `<div class="empty-panel">${icon('video')}<b>لسه مفيش فيديوهات</b><span>تابعنا على فيسبوك وهتلاقي كل جديد.</span><a class="btn btn-primary" href="${FB_PAGE}" target="_blank" rel="noopener">${icon('fb')}تابعنا</a></div>`}
  <div class="pager">
    ${next ? `<a href="${base}videos/${next.id}.html"><span class="k">الفرقة اللي بعدها</span><span class="v">${esc(next.name)}</span></a>` : '<span></span>'}
    ${prev ? `<a href="${base}videos/${prev.id}.html" style="text-align:left"><span class="k">الفرقة اللي قبلها</span><span class="v">${esc(prev.name)}</span></a>` : '<span></span>'}
  </div>
</div>`;
  return layout({ base, title: `فيديوهات ${y.name} — ${site.title}`, desc: `فيديوهات ${y.name} في مواد قسم قوى ميكانيكا.`, active: 'videos', body });
}

function buildVideosCourse(c) {
  const base = '../';
  const list = videosSorted(videosForCourse(c));
  const body = `
<section class="page-hero">
  <div class="wrap">
    <nav class="crumbs">
      <a href="${base}index.html">الرئيسية</a><span class="sep">/</span>
      <a href="${base}videos/index.html">الفيديوهات</a><span class="sep">/</span>
      <a href="${base}videos/${c.year.id}.html">${esc(c.year.name)}</a><span class="sep">/</span>
      <span class="current">${esc(displayName(c))}</span>
    </nav>
    <h1>فيديوهات ${esc(displayName(c))}</h1>
    <p class="lede">${list.length} فيديو قصير في المادة دي — ${esc(c.year.name)}، ${esc(c.term.name)}.</p>
    <div class="hero-actions">
      <a class="btn btn-outline" href="${base}courses/${c.slug}.html">${icon('book')}صفحة المادة</a>
      <a class="btn btn-ghost" href="${FB_PAGE}" target="_blank" rel="noopener">${icon('fb')}تابعنا على فيسبوك</a>
    </div>
  </div>
</section>
<div class="wrap">
  <div class="vid-grid">${list.map((v) => videoCard(v, base)).join('\n')}</div>
  <div class="pager">
    <a href="${base}videos/${c.year.id}.html"><span class="k">رجوع</span><span class="v">فيديوهات ${esc(c.year.name)}</span></a>
    <span></span>
  </div>
</div>`;
  return layout({ base, title: `فيديوهات ${displayName(c)} — ${site.title}`, desc: `فيديوهات ${displayName(c)} — ${c.year.name} ${c.term.name}.`, active: 'videos', bg: bgStyle(motifFor(displayName(c))), body });
}

/* ---------- خانة «امتحانات سابقة» ---------- */

const PAST_KIND = { final: 'فاينال', midterm: 'ميدتيرم', quiz: 'كويز' };
const pastCache = new Map();
// بيانات أسئلة مادة واحدة (الأوراق + الأسئلة) — بتتقري مرة واحدة وقت البناء
function pastData(s) {
  if (!s || !s.data) return null;
  if (!pastCache.has(s.data)) pastCache.set(s.data, JSON.parse(fs.readFileSync(path.join(ROOT, s.data), 'utf8')));
  return pastCache.get(s.data);
}
const pastQCount = (s) => {
  const d = pastData(s);
  return d ? d.questions.length : 0;
};
const termKey = (s) => {
  const t = String((s && s.term) || '');
  if (t.indexOf('ثاني') > -1) return 'second';
  if (t.indexOf('أول') > -1) return 'first';
  return '';
};
const papersWord = (n) => (n === 1 ? 'ورقة واحدة' : n === 2 ? 'ورقتين' : `${n} أوراق`);
const papersLine = (s) => {
  const d = pastData(s);
  const pd = pastPapersData(s);
  const parts = [];
  if (d) parts.push(`${d.questions.length} سؤال من ${d.papers.length} أوراق`);
  if (pd) parts.push(`${pd.papers.length} ورقة بصورها الأصلية`);
  return parts.join(' · ');
};

const pastPapersCache = new Map();
// أوراق امتحان بتتعرض بصورها الأصلية (أسئلة مقالية/تصميم بمخططات) — مفيش تفريغ
function pastPapersData(s) {
  if (!s || !s.papers) return null;
  if (!pastPapersCache.has(s.papers))
    pastPapersCache.set(s.papers, JSON.parse(fs.readFileSync(path.join(ROOT, s.papers), 'utf8')));
  return pastPapersCache.get(s.papers);
}

function buildPastExamPapers(y, s) {
  const base = '../';
  const d = pastPapersData(s) || { papers: [] };
  const papers = d.papers || [];
  const totalPages = papers.reduce((a, p) => a + (p.pages || 0), 0);
  // A subject page can carry papers from two courses (elective 1 and 2); each paper
  // says which course it belongs to so the course strip can filter them.
  const courses = [];
  for (const p of papers) if (p.course && !courses.includes(p.course)) courses.push(p.course);
  const courseCount = (c) => papers.filter((p) => p.course === c).length;
  const secs = papers
    .map(
      (p) => `
  <section class="q-paper" id="p-${esc(p.id)}" data-paper="${esc(p.id)}"${p.course ? ` data-course="${esc(p.course)}"` : ''}>
    ${p.note ? `<p class="q-hint" style="margin:10px 0 0">${esc(p.note)}</p>` : ''}
    <div class="paper-imgs">
      ${(p.images || [])
        .map(
          (im, i) =>
            `<img src="${base}${esc(im)}" alt="${esc(p.title)} — صفحة ${i + 1}" loading="lazy" decoding="async">`
        )
        .join('\n      ')}
    </div>
  </section>`
    )
    .join('\n');

  const body = `
<section class="page-hero">
  <div class="wrap">
    <nav class="crumbs">
      <a href="${base}index.html">الرئيسية</a><span class="sep">/</span>
      <a href="${base}exams/index.html">امتحانات سابقة</a><span class="sep">/</span>
      <a href="${base}exams/${y.id}.html">${esc(y.name)}</a><span class="sep">/</span>
      <span class="current">${esc(s.course)}</span>
    </nav>
    <h1>امتحانات ${esc(s.course)}</h1>
    <p class="lede">${papersWord(papers.length)} · ${totalPages} صفحة، بصورها الأصلية من أوراق الامتحانات. الصفحات بتتقرا هنا جوه الموقع، ومفيش أي تحويل لموقع تاني.</p>
  </div>
</section>

${
  courses.length > 1
    ? `<div class="term-nav q-filter q-course-filter">
  <div class="wrap">
    <span class="label">المقرر:</span>
    <button type="button" class="pill active" data-course="all" aria-pressed="true">كل المقررات <span class="count">${papers.length}</span></button>
    ${courses
      .map(
        (c) =>
          `<button type="button" class="pill" data-course="${esc(c)}" aria-pressed="false">${esc(c)} <span class="count">${courseCount(c)}</span></button>`
      )
      .join('\n    ')}
  </div>
</div>`
    : ''
}
${
  papers.length > 1
    ? `<div class="term-nav q-filter">
  <div class="wrap">
    <span class="label">الورقة:</span>
    <button type="button" class="pill active" data-paper="all" aria-pressed="true">كل الأوراق <span class="count">${papers.length}</span></button>
    ${papers
      .map(
        (p) =>
          `<button type="button" class="pill" data-paper="${esc(p.id)}"${p.course ? ` data-course="${esc(p.course)}"` : ''} aria-pressed="false">${esc(String(p.title).replace(/^امتحان\s*/, ''))} <span class="count">${p.pages || 0}</span></button>`
      )
      .join('\n    ')}
  </div>
</div>`
    : ''
}
${
  paperDlItems(papers).length
    ? `<div class="wrap"><details class="q-hint" style="margin-top:16px"><summary>تحميل PDF — ${papers.filter((p) => p.pdf).length} ورقة</summary><ul style="margin:8px 0 0;padding-inline-start:18px">${paperDlItems(papers)
        .map((it) => `<li><a class="dl-link" href="${base}${esc(it.file)}" download type="${esc(it.mime)}">${icon('download')}<span>${esc(it.title)}</span></a></li>`)
        .join('')}</ul></details></div>`
    : ''
}
<div class="wrap">
  ${d.note ? `<p class="q-hint" style="margin-top:22px">${esc(d.note)}</p>` : ''}
  <div id="qList">
    ${secs}
  </div>

  <div class="pager">
    <a href="${base}exams/${y.id}.html"><span class="k">رجوع</span><span class="v">امتحانات ${esc(y.name)}</span></a>
    <a href="${base}exams/index.html"><span class="k">الخانة</span><span class="v">امتحانات سابقة</span></a>
  </div>
</div>
${papers.length > 1 ? `<script src="${base}assets/js/paper-pills.js?v=${assetV('assets/js/paper-pills.js')}" defer></script>` : ''}
`;
  return layout({
    base,
    title: `امتحانات ${esc(s.course)} — ${esc(y.name)} — ${site.title}`,
    desc: `أوراق امتحانات ${esc(s.course)} — ${esc(y.name)} — بصورها الأصلية جوه الموقع.`,
    active: 'exams',
    body,
  });
}

// كارت الفرقة في خانة «امتحانات سابقة» (بيستخدم في الصفحة الرئيسية وصفحة الخانة)
function pastYearCard(y, base = '') {
  const subs = pastFor(y).subjects || [];
  const q = subs.reduce((a, s) => a + pastQCount(s), 0);
  const chips = subs.length
    ? `<span class="chip">${icon('file')}${subs.length} مادة</span><span class="chip">${q} سؤال</span>`
    : `<span class="chip">${icon('file')}الملفات بتتجمع</span>`;
  return `
    <article class="course-card">
      <h3><a href="${base}exams/${y.id}.html">${esc(y.name)}</a></h3>
      <p>أسئلة السنين لمواد ${esc(y.name)}، كل مادة في صفحة جوه الموقع.</p>
      <div class="chips">${chips}</div>
      <div class="foot"><span>افتح الفرقة</span><span>${icon('arrowLeft')}</span></div>
    </article>`;
}

function buildPastExamsIndex() {
  const base = '../';
  const cards = years.map((y) => pastYearCard(y, base)).join('\n');

  const body = `
<section class="page-hero">
  <div class="wrap">
    <nav class="crumbs"><a href="${base}index.html">الرئيسية</a><span class="sep">/</span><span class="current">امتحانات سابقة</span></nav>
    <h1>امتحانات سابقة</h1>
    <p class="lede">أسئلة السنين لكل مادة، متفَرّغة من أوراق الامتحانات نفسها وبتتقرا جوه الموقع. اختار الفرقة.</p>
  </div>
</section>
<div class="wrap">
  <section class="section tight">
    <div class="exams-grid">${cards}</div>
  </section>
</div>
`;
  return layout({
    base,
    title: `امتحانات سابقة — ${site.title}`,
    desc: 'أسئلة السنين لكل مادة في الفرق الأربعة — هندسة القوى الميكانيكية جامعة الزقازيق.',
    active: 'exams',
    body,
  });
}

function buildPastExamsYear(y) {
  const base = '../';
  const subs = pastFor(y).subjects || [];
  const blocks = subs
    .map((s) => {
      const d = pastData(s);
      const pp = pastPapersData(s);
      const rows = '';
      return `
  <section class="section tight" data-term="${termKey(s)}">
    <div class="section-head">
      <div>
        <h2>${esc(s.course)}</h2>
        <p>${[s.term, papersLine(s)].filter(Boolean).join(' · ')}</p>
      </div>
    </div>
    ${[
      d && s.slug
        ? `<a class="link-row" href="${base}exams/${s.slug}.html">
      <span class="ic">${icon('file')}</span>
      <span class="txt"><b>أسئلة السنين — كل الأوراق</b><span>${[`${d.questions.length} سؤال`, `${d.papers.length} أوراق`, 'بتتقرا جوه الموقع'].join(' · ')}</span></span>
      <span class="go">افتح${icon('arrowLeft')}</span>
    </a>`
        : '',
      pp && (s.papers_slug || s.slug)
        ? `<a class="link-row" href="${base}exams/${s.papers_slug || s.slug}.html">
      <span class="ic">${icon('file')}</span>
      <span class="txt"><b>الامتحانات — كل الأوراق</b><span>${[papersWord(pp.papers.length), `${pp.papers.reduce((a, p) => a + (p.pages || 0), 0)} صفحة`, 'بصورها الأصلية جوه الموقع'].join(' · ')}</span></span>
      <span class="go">افتح${icon('arrowLeft')}</span>
    </a>`
        : '',
    ]
      .filter(Boolean)
      .join('\n    ')}
    ${rows ? `<div style="margin-top:12px">${rows}</div>` : ''}
  </section>`;
    })
    .join('\n');

  const empty = `<div class="empty">أسئلة السنين لمواد <b>${esc(y.name)}</b> لسه بتتجمع. لو عندك أوراق امتحانات قديمة، <a href="${esc(waLink(`عندي أوراق امتحانات قديمة — ${y.name}`))}" target="_blank" rel="noopener">ابعتلنا</a> وهنفرّغها ونحطها هنا.</div>`;

  const idx = years.findIndex((x) => x.id === y.id);
  const prev = years[idx - 1];
  const next = years[idx + 1];

  const body = `
<section class="page-hero">
  <div class="wrap">
    <nav class="crumbs">
      <a href="${base}index.html">الرئيسية</a><span class="sep">/</span>
      <a href="${base}exams/index.html">امتحانات سابقة</a><span class="sep">/</span>
      <span class="current">${esc(y.name)}</span>
    </nav>
    <h1>امتحانات سابقة — ${esc(y.name)}</h1>
    <p class="lede">${subs.length ? `${subs.length} مادة فيها أسئلة سنين.` : 'الملفات بتتجمع.'}</p>
  </div>
</section>
${
  subs.length > 0
    ? `<div class="term-nav q-filter">
  <div class="wrap">
    <span class="label">الترم:</span>
    <button type="button" class="pill active" data-term="all" aria-pressed="true">الكل <span class="count">${subs.length}</span></button>
    <button type="button" class="pill" data-term="first" aria-pressed="false">الترم الأول <span class="count">${subs.filter((x) => termKey(x) === 'first').length}</span></button>
    <button type="button" class="pill" data-term="second" aria-pressed="false">الترم الثاني <span class="count">${subs.filter((x) => termKey(x) === 'second').length}</span></button>
  </div>
</div>`
    : ''
}
<div class="wrap">
  <div id="termSections">${subs.length ? blocks : empty}</div>
  <div class="pager">
    ${next ? `<a href="${base}exams/${next.id}.html"><span class="k">الفرقة اللي بعدها</span><span class="v">${esc(next.name)}</span></a>` : '<span></span>'}
    ${prev ? `<a href="${base}exams/${prev.id}.html" style="text-align:left"><span class="k">الفرقة اللي قبلها</span><span class="v">${esc(prev.name)}</span></a>` : '<span></span>'}
  </div>
</div>
<script src="${base}assets/js/year-terms.js?v=${assetV('assets/js/year-terms.js')}" defer></script>
`;
  return layout({
    base,
    title: `امتحانات سابقة ${y.name} — ${site.title}`,
    desc: `أسئلة السنين لمواد ${y.name} — هندسة القوى الميكانيكية جامعة الزقازيق.`,
    active: 'exams',
    body,
  });
}

// صفحة أسئلة مادة واحدة جوه الموقع: الأوراق بترتيبها، وكل سؤال بسياقه وملاحظته، من غير إجابات
function buildPastExamQuestions(y, s) {
  const base = '../';
  const d = pastData(s);
  const papers = d.papers || [];
  const qs = d.questions || [];

  const pills = [
    `<button type="button" class="pill active" data-paper="all">كل الأوراق <span class="count">${qs.length}</span></button>`,
    ...papers.map(
      (p) =>
        `<button type="button" class="pill" data-paper="${esc(p.id)}">${esc(p.title.replace(/^امتحان\s*/, ''))} <span class="count">${p.question_count || 0}</span></button>`
    ),
  ].join('\n      ');

  const sections = papers
    .map((p) => {
      const list = qs.filter((q) => q.paper_id === p.id);
      const cards = list
        .map(
          (q) => `
      <article class="q-card" data-p="${esc(q.paper_id)}">
        <div class="q-head"><span class="q-num">${esc(String(q.number))}</span><span class="q-tag">${esc(p.kind_ar || PAST_KIND[p.kind] || 'سؤال')}</span></div>
        ${(q.context || []).length ? `<div class="q-ctx">${esc(q.context.join(' '))}</div>` : ''}
        <p class="q-text">${esc(q.text || '')}</p>
        ${(q.options || []).length ? `<ol class="q-opts">${q.options.map((o) => `<li><b>${esc(o.key)}</b><span>${esc(o.text)}</span></li>`).join('')}</ol>` : ''}
        ${q.note ? `<p class="q-note">${esc(q.note)}</p>` : ''}
      </article>`
        )
        .join('');
      return `
  <section class="q-paper" id="p-${esc(p.id)}">
    <div class="section-head">
      <div>
        <h2>${esc(p.title)}</h2>
        <p>${[p.question_count ? `${p.question_count} سؤال` : '', p.pages ? `${p.pages} صفحة` : '', p.date || ''].filter(Boolean).join(' · ')}</p>
      </div>
      ${paperDlItems([p]).map((it) => `<a class="q-dl" href="${base}${esc(it.file)}" download type="${esc(it.mime)}">${icon('download')}<span>${esc(it.label)}</span></a>`).join('')}
    </div>
    ${p.note ? `<p class="q-hint" style="margin:0 0 14px">${esc(p.note)}</p>` : ''}
    ${cards}
  </section>`;
    })
    .join('\n');

  const note = (d.notes || [])[0] || '';

  const body = `
<section class="page-hero">
  <div class="wrap">
    <nav class="crumbs">
      <a href="${base}index.html">الرئيسية</a><span class="sep">/</span>
      <a href="${base}exams/index.html">امتحانات سابقة</a><span class="sep">/</span>
      <a href="${base}exams/${y.id}.html">${esc(y.name)}</a><span class="sep">/</span>
      <span class="current">${esc(s.course)}</span>
    </nav>
    <h1>أسئلة السنين — ${esc(s.course)}</h1>
    <p class="lede">${qs.length} سؤال من ${papersWord(papers.length)}، منقولين بالحرف من أوراق الامتحانات. مفيش إجابات، لأن الأوراق الأصلية مفيهاش مفتاح.</p>
  </div>
</section>

<div class="term-nav q-filter">
  <div class="wrap">
    <span class="label">الورقة:</span>
    ${pills}
  </div>
</div>

<div class="wrap">
  <div class="course-search">
    <span class="cs-ic">${icon('search')}</span>
    <input id="qSearch" type="search" placeholder="دوّر في نص السؤال أو الخيارات" autocomplete="off" aria-label="بحث في الأسئلة">
    <button type="button" class="cs-clear" id="qClear" hidden>مسح</button>
  </div>
  <div class="cs-bar">${d.all_pdf ? `<a class="q-dl q-dl-all" href="${base}${esc(d.all_pdf)}" download type="application/pdf">${icon('download')}<span>حمّل الكل (${papers.length} أوراق)</span></a>` : ''}<span id="qCount">${qs.length} سؤال</span></div>
  ${note ? `<p class="q-hint">${esc(note)}</p>` : ''}
  <p class="cs-empty" id="qEmpty" hidden>مفيش سؤال فيه الكلمة دي. جرّب كلمة أقصر.</p>

  <div id="qList">
    ${sections}
  </div>

  <div class="pager">
    <a href="${base}exams/${y.id}.html"><span class="k">رجوع</span><span class="v">امتحانات ${esc(y.name)}</span></a>
    <span></span>
  </div>
</div>
<script src="${base}assets/js/exams.js?v=${assetV('assets/js/exams.js')}" defer></script>
`;
  return layout({
    base,
    title: `أسئلة السنين — ${esc(s.course)} — ${site.title}`,
    desc: `${qs.length} سؤال من أسئلة سنين ${s.course} — ${y.name} — هندسة القوى الميكانيكية جامعة الزقازيق.`,
    active: 'exams',
    body,
  });
}

function buildCoursesIndex() {
  const base = '../';
  const groups = years
    .map((y) => {
      const rows = (y.terms || [])
        .map((t) =>
          (t.courses || []).length
            ? `
        <div style="margin-top:18px">
          <div class="section-head" style="margin-bottom:12px"><div><h2 style="font-size:17px">${esc(t.name)}</h2></div></div>
          <div class="courses">${(t.courses || []).map((c) => courseCard({ ...c, year: y, term: t }, base, true)).join('')}</div>
        </div>`
            : ''
        )
        .join('');
      return `
      <section class="section tight" id="year-${y.id}">
        <div class="section-head">
          <div>
            <h2>${esc(y.name)}</h2>
            <p>${totalFor(y)} مادة على ${(y.terms || []).length} ترم</p>
          </div>
          <a class="link-more" href="${yearUrl(y, base)}">صفحة الفرقة ${icon('arrowLeft')}</a>
        </div>
        ${rows || '<div class="empty">المقررات هتتضاف.</div>'}
      </section>`;
    })
    .join('');

  const body = `
<section class="page-hero">
  <div class="wrap">
    <nav class="crumbs"><a href="${base}index.html">الرئيسية</a><span class="sep">/</span><span class="current">كل المواد</span></nav>
    <h1>كل مواد القسم</h1>
    <p class="lede">قائمة واحدة بكل مواد الفرق الأربعة، ${allCourses().length} مادة.</p>
  </div>
</section>
<div class="wrap">
  ${groups}
</div>
`;
  return layout({ base, title: `كل المواد — ${site.title}`, active: 'courses', body });
}

function buildSearch() {
  const base = '';
  const body = `
<section class="page-hero">
  <div class="wrap">
    <nav class="crumbs"><a href="${base}index.html">الرئيسية</a><span class="sep">/</span><span class="current">بحث</span></nav>
    <h1>ابحث في الموقع</h1>
    <p class="lede">اكتب اسم مادة، دكتور، ملف، أو قائمة تشغيل.</p>
  </div>
</section>
<div class="wrap" style="padding-top:30px">
  <div class="search-box">
    ${icon('search')}
    <input id="searchInput" type="search" placeholder="مثال: موايع، د أيمن، شيت" autocomplete="off" autofocus>
  </div>
  <div class="results" id="searchResults"></div>
</div>
`;
  return layout({ base, title: `بحث — ${site.title}`, active: 'search', body });
}

const folderNames = (entry) => {
  if (!entry) return '';
  const names = [];
  for (const s of entry.subfolders || []) names.push(s.name);
  for (const f of entry.extraFolders || []) names.push(f.name, ...(f.subfolders || []).map((x) => x.name));
  for (const v of entry.videos || []) names.push(v.title);
  for (const e of entry.examFiles || []) names.push(e.title);
  for (const list of Object.values(entry.optionFolders || {})) for (const x of list) names.push(x.name);
  return names.join(' · ');
};

function buildSearchIndex() {
  // صيغة مضغوطة: [نوع، العنوان، السياق، اللينك]. الأنواع: 0 مادة، 1 خيار، 2 فرقة، 3 قائمة تشغيل، 4 فولدر، 5 ملف
  const rows = [];
  allCourses().forEach((c) => {
    const entry = driveEntry(c);
    const name = displayName(c, entry);
    const ctx = `${c.year.name} — ${c.term.name}`;
    rows.push([0, name, ctx + (c.name !== name ? ` · ${c.name}` : ''), `courses/${c.slug}.html`]);
    const opts = electiveOptions(c, entry);
    if (opts) opts.options.forEach((o) => rows.push([1, o.label, `${name} — ${ctx}`, optionUrl(c, o)]));
    playlistsFor(c.year.id, name).forEach((p) => rows.push([3, p.title, `${p.channel || ''} · ${name}`, `courses/${c.slug}.html#yt`]));
  });
  years.forEach((y) => rows.push([2, y.name, '', `years/${y.id}.html`]));
  DOCTORS.forEach((d) => rows.push([6, 'د. ' + d.display, `${new Set(d.items.map((i) => i.owner.slug)).size} مادة · ${d.items.length} فولدر`, `doctors/${docSlug(d.key)}.html`]));
  // الفولدرات والملفات اللي ليها صفحات جوه الموقع (أسماء الدكاترة والفولدرات والملفات)
  Object.entries(TF)
    .filter(([id, f]) => !f.error && folderHasContent(id))
    .sort((x, y) => (x[1].depth || 0) - (y[1].depth || 0))
    .forEach(([id, f]) => {
      const owner = COURSE_BY_FOLDER[id] || null;
      const chain = folderChain(id);
      const oi = chain.findIndex((x) => COURSE_BY_FOLDER[x.id]);
      const ownerRow = oi >= 0 ? COURSE_BY_FOLDER[chain[oi].id] : null;
      const trail = [ownerRow ? ownerRow.name : '', ...chain.slice(oi + 1, -1).map((x) => x.name)].filter(Boolean).join(' › ');
      rows.push([4, f.name || 'فولدر', trail, `folders/${id}.html`]);
      realFiles(f).forEach((x) => {
        const fid = driveFileId(x.url);
        const here = [trail, f.name].filter(Boolean).join(' › ');
        rows.push([5, x.name, here, `folders/${id}.html${fid ? '#f-' + fid : ''}`]);
      });
    });
  return JSON.stringify({ v: 2, items: rows });
}

/* ---------- صفحات الفولدرات: التنقل جوه الموقع بدل ما نروح درايف ---------- */

function folderChain(id) {
  const chain = [];
  let cur = TF[id];
  let guard = 0;
  while (cur && guard++ < 15) {
    chain.unshift(cur);
    cur = cur.parent ? TF[cur.parent] : null;
  }
  return chain;
}

// اسم المادة اللي الملف تابع ليها (للمفضلة): المادة لو الفولدر متوصل بيها، وإلا أقرب اسم مادة أو اسم مستعار
function subjectOfFolder(id) {
  const chain = folderChain(id);
  const oi = chain.findIndex((x) => COURSE_BY_FOLDER[x.id]);
  if (oi >= 0) return COURSE_BY_FOLDER[chain[oi].id].name;
  for (let i = chain.length - 1; i >= 0; i--) {
    const hit = allCourses().find((c) => displayName(c) === chain[i].name || c.name === chain[i].name);
    if (hit) return displayName(hit);
  }
  for (let i = chain.length - 1; i >= 0; i--) {
    const al = aliasOf(chain[i].name);
    if (al) return al;
  }
  for (let i = chain.length - 1; i >= 0; i--) {
    const n = chain[i].name || '';
    if (!/^\s*(د\.?|دكتور)/.test(n) && !/Mech\s*Power/i.test(n)) return n;
  }
  return (chain[0] || {}).name || '';
}

function buildFolderPage(id) {
  const base = '../';
  CUR_BASE = base;
  const f = TF[id];
  const chain = folderChain(id);
  const ownerIdx = chain.findIndex((x) => COURSE_BY_FOLDER[x.id]);
  const owner = ownerIdx >= 0 ? COURSE_BY_FOLDER[chain[ownerIdx].id] : null;

  const crumbs = [
    `<a href="${base}index.html">الرئيسية</a>`,
    owner ? `<a href="${base}years/${owner.yearId}.html">${esc(owner.yearName)}</a>` : '',
    owner ? `<a href="${base}courses/${owner.slug}.html">${esc(owner.name)}</a>` : '',
    ...chain.slice(ownerIdx + 1).map((x, i, arr) =>
      i === arr.length - 1 ? `<span class="current">${esc(x.name || 'فولدر')}</span>` : `<a href="${base}folders/${x.id}.html">${esc(x.name || 'فولدر')}</a>`
    ),
  ]
    .filter(Boolean)
    .join('<span class="sep">/</span>');

  const subs = (f.folders || []).filter((x) => TF[x.id] && (TF[x.id].error || folderHasContent(x.id)));
  const files = realFiles(f);
  const parent = f.parent ? TF[f.parent] : null;
  const backHref = parent && folderHasContent(parent.id) ? `${base}folders/${parent.id}.html` : owner ? `${base}courses/${owner.slug}.html` : `${base}index.html`;

  const body = `
<section class="page-hero" style="padding-bottom:56px">
  <div class="wrap">
    <nav class="crumbs">${crumbs}</nav>
  </div>
</section>

<div class="wrap">
  <div class="course-head">
    <div class="main">
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <span class="chip">${icon('folder')}${subs.length} فولدر · ${files.length} ملف</span>
      </div>
      <h1>${esc(f.name || 'فولدر')}</h1>
      <p class="sub">${subs.length ? 'اختار الفولدر اللي بعده، أو افتح أي ملف من هنا على طول.' : 'كل الملفات اللي في الفولدر ده، بتتفتح هنا على طول.'}</p>
    </div>

  </div>
</div>

<div class="wrap">
  ${
    subs.length
      ? `<section class="block">
    <div class="block-head"><h2><span class="ic">${icon('folder')}</span>الفولدرات</h2><span class="hint">${subs.length}</span></div>
    <div class="links">${subs.map((x) => driveRow(x.name, x.url, '')).join('')}</div>
  </section>`
      : ''
  }
  ${
    files.length
      ? `<section class="block">
    <div class="block-head"><h2><span class="ic">${icon('file')}</span>الملفات</h2><span class="hint">${files.length} ملف</span></div>
    <div class="links">${files.map((x) => driveRow(x.name, x.url, '', false, 'file')).join('')}</div>
  </section>`
      : ''
  }
  <div class="pager">
    <a href="${backHref}"><span class="k">رجوع</span><span class="v">${esc(parent && folderHasContent(parent.id) ? parent.name || 'الفولدر الأب' : owner ? owner.name : 'الرئيسية')}</span></a>
    <span></span>
  </div>
</div>
`;
  return layout({ base, title: `${f.name || 'فولدر'} — ${owner ? owner.name + ' — ' : ''}${site.title}`, active: owner ? 'courses' : '', body, ctx: { subject: owner ? owner.name : subjectOfFolder(id), page: `folders/${id}.html` } });
}


/* ---------------- درايف الفرقة: نافذة درايف جوه الموقع + قايمة قابلة للبحث ---------------- */

const yearRootId = (y) => {
  const yd = yearDrive(y);
  const cand = [yd && yd.root && yd.root.url, ...Object.values((yd && yd.terms) || {}).flatMap((t) => [t.root && t.root.url, t.url])];
  for (const u of cand) {
    const id = driveFileId(u);
    if (id && TF[id] && !TF[id].error) return id;
  }
  return null;
};

function walkYear(rootId) {
  const folders = [];
  const files = [];
  const seen = new Set();
  const queue = [[rootId, '']];
  while (queue.length) {
    const [id, trail] = queue.shift();
    if (seen.has(id)) continue;
    seen.add(id);
    const f = TF[id];
    if (!f || f.error) continue;
    for (const sub of f.folders || []) {
      if (!TF[sub.id] || TF[sub.id].error) continue;
      folders.push({ id: sub.id, n: sub.name, u: sub.url, p: trail });
      queue.push([sub.id, trail ? `${trail} / ${sub.name}` : sub.name]);
    }
    for (const fl of realFiles(f)) {
      const fid = driveFileId(fl.url);
      if (!fid) continue;
      files.push({ id: fid, n: fl.name, u: fl.url, p: trail });
    }
  }
  return { folders, files };
}

const DRIVE_CSS = `<style>
.drv-tabs{display:flex;gap:8px;margin:18px 0 14px;flex-wrap:wrap}
.drv-tab{border:1px solid var(--line);background:var(--card);color:var(--ink-2);font:inherit;font-weight:700;font-size:14.5px;padding:9px 18px;border-radius:999px;cursor:pointer;display:inline-flex;align-items:center;gap:7px}
.drv-tab.active{background:var(--brand);border-color:var(--brand);color:#fff}
.drv-pane{display:none}
.drv-pane.active{display:block}
.drv-frame{position:relative;height:clamp(540px,80vh,920px);border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;background:var(--card)}
.drv-frame iframe{position:absolute;inset:0;width:100%;height:100%;border:0;display:block}
.drv-note{color:var(--muted);font-size:13.5px;margin:10px 2px 0;line-height:1.7}
.drv-search{display:block;margin:0 0 8px}
.drv-search input{width:100%;box-sizing:border-box;padding:14px 16px;border-radius:var(--radius-sm);border:1px solid var(--line);background:var(--card);color:var(--ink);font:inherit}
.drv-search input:focus{outline:2px solid var(--brand-2);outline-offset:1px}
.drv-meta{color:var(--muted);font-size:13px;margin:0 2px 12px}
.drv-open{display:flex;gap:10px;flex-wrap:wrap;margin-top:14px}
@media(max-width:640px){.drv-frame{height:clamp(460px,72vh,760px)}}
@media(max-width:767px){.drv-tabs{display:none}#pane-drive{display:none !important}#pane-list{display:block}}
</style>`;

function buildDrivePage(y) {
  const base = '../';
  CUR_BASE = base;
  const rootId = yearRootId(y);
  if (!rootId) return null;
  const { folders, files } = walkYear(rootId);
  if (!folders.length && !files.length) return null;
  const topFolders = (TF[rootId].folders || []).filter((x) => TF[x.id]);
  const lockedCount = topFolders.filter((x) => TF[x.id].error).length;

  const body = `
<section class="page-hero">
  <div class="wrap">
    <nav class="crumbs">
      <a href="${base}index.html">الرئيسية</a><span class="sep">/</span>
      <a href="${base}years/${y.id}.html">${esc(y.name)}</a><span class="sep">/</span>
      <span class="current">درايف الفرقة</span>
    </nav>
    <h1>درايف ${esc(y.name)}</h1>
    <p class="lede">${folders.length} فولدر و ${files.length} ملف.</p>
  </div>
</section>

<div class="wrap">
  <section class="drv-pane active" id="pane-list">
    ${
      topFolders.length
        ? `<div class="block"><div class="block-head"><h2><span class="ic">${icon('folder')}</span>الفولدرات</h2><span class="hint">${topFolders.length}</span></div>
      <div class="links">${topFolders.map((x) => driveRow(x.name, x.url, '')).join('')}</div></div>`
        : ''
    }
    <div class="block">
      <div class="block-head"><h2><span class="ic">${icon('file')}</span>كل ملفات الفرقة</h2><span class="hint">${files.length} ملف</span></div>
      <label class="drv-search"><input type="search" id="drvQ" placeholder="دوّر على ملف بالاسم أو باسم الفولدر…" autocomplete="off"></label>
      <p class="drv-meta" id="drvMeta"></p>
      <div class="links" id="drvResults"></div>
    </div>
  </section>
</div>

<script>
(function(){
  var loaded=false,IDX=null;
  var box=document.getElementById('drvResults'),q=document.getElementById('drvQ'),meta=document.getElementById('drvMeta');
  function esc(x){return String(x).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
  function norm(s){return String(s).replace(/[\u064B-\u065F\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').toLowerCase()}
  var ICON='<span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5"/></svg></span>';
  function row(f){
    var nm=f.n.replace(/\.(pdf|pptx?|ppsx|docx?|xlsx?|csv|mp4|mov|m4v|webm|mkv|avi|mp3|m4a|zip|rar|7z|png|jpe?g|gif|txt|rtf|wmv)$/i,'');
    return '<a class="link-row previewable" data-preview="drive:'+esc(f.id)+'" data-title="'+esc(nm)+'" href="#file='+esc(f.id)+'">'+ICON+
      '<span class="txt"><b>'+esc(nm)+'</b><span>'+esc(f.p||'فولدر الفرقة')+'</span></span><span class="go">اعرض</span></a>';
  }
  function render(){
    if(!IDX||!box)return;
    var term=norm((q&&q.value||'').trim());
    var list=term?IDX.files.filter(function(f){return norm(f.n).indexOf(term)>-1||norm(f.p).indexOf(term)>-1}):IDX.files.slice(0,40);
    box.innerHTML=list.length?list.slice(0,150).map(row).join(''):'<div class="empty">مفيش ملف بالاسم ده.</div>';
    if(meta)meta.textContent=term?(list.length+' نتيجة'):('أول '+Math.min(40,IDX.files.length)+' من '+IDX.files.length+' ملف');
  }
  function load(){
    loaded=true;
    fetch('${base}data/drive-${y.id}.json').then(function(r){return r.json()}).then(function(j){IDX=j;render()}).catch(function(){if(box)box.innerHTML='<div class="empty">القايمة مش متاحة دلوقتي — استخدم نافذة درايف.</div>'});
  }
  if(q)q.addEventListener('input',render);
  load();
})();
</script>
`;

  return {
    html: layout({
      base,
      title: `درايف ${y.name} — ${site.title}`,
      desc: `كل ملفات ${y.name} على درايف — تتصفح وتفتح جوه الموقع من غير ما تسيبه.`,
      active: 'years',
      bg: DRIVE_CSS,
      body,
      ctx: { subject: y.name, page: `drive/${y.id}.html` },
    }),
    index: JSON.stringify({ year: y.id, name: y.name, folders: folders.length, files: files.map((f) => ({ id: f.id, n: f.n, p: f.p })) }),
  };
}

/* ---------------- write ---------------- */

function buildFavoritesPage() {
  const base = '';
  CUR_BASE = base;
  const body = `
<section class="page-hero" style="padding-bottom:40px"><div class="wrap">
  <nav class="crumbs"><a href="${base}index.html">الرئيسية</a><span class="sep">/</span><span class="current">المفضلة</span></nav>
  <h1 style="margin:10px 0 6px">المفضلة</h1>
  <p class="sub">الملفات اللي حطيت عليها نجمة. محفوظة على جهازك بس.</p>
</div></section>
<div class="wrap" style="padding-bottom:40px">
  <div id="favPage"></div>
  <p class="fav-empty" id="favEmpty" hidden>لسه ما حطيتش نجمة على أي ملف. افتح أي مادة وادوس على النجمة جنب الملف، وهيظهر هنا.</p>
</div>`;
  return layout({ base, title: `المفضلة — ${site.title}`, active: 'favs', body });
}

function write(rel, content) {
  const p = path.join(ROOT, rel);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, content);
}

const problems = [];
const seen = new Set();
allCourses().forEach((c) => {
  if (!c.name) problems.push(`مادة بدون اسم في ${c.year.name} / ${c.term.name}`);
  if (seen.has(c.slug)) problems.push(`slug مكرر: ${c.slug} (${c.name})`);
  seen.add(c.slug);
});
if (problems.length) {
  console.error('مشاكل في data/curriculum.json:\n- ' + problems.join('\n- '));
  process.exit(1);
}


// ===== جديد: أول مرة الملف ظهر في الشجرة (بيتحدّث وقت البناء بس) =====
const NEW_DAYS = 14;
const FS_PATH = path.join(ROOT, 'data', 'first-seen.json');
const todayCairo = process.env.TODAY || new Intl.DateTimeFormat('en-CA', { timeZone: 'Africa/Cairo' }).format(new Date());
const firstSeen = (() => { try { return JSON.parse(fs.readFileSync(FS_PATH, 'utf8')); } catch { return null; } })();
const NEWITEMS = [];
// أسماء فولدرات درايف الإنجليزية → اسم المادة في اللائحة (data/drive-aliases.json)
const DRIVE_ALIASES = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data/drive-aliases.json'), 'utf8')); } catch { return {}; } })();
const aliasOf = (n) => {
  const key = String(n || '').trim();
  if (DRIVE_ALIASES[key]) return DRIVE_ALIASES[key];
  const noYear = key.replace(/\s*\d{4}\s*$/, '').trim();
  return DRIVE_ALIASES[noYear] || '';
};
(function trackNew() {
  const baseline = firstSeen === null; // أول تشغيل: كل اللي موجود دلوقتي يعتبر قديم
  const seen = firstSeen || {};
  Object.entries(TF).forEach(([id, f]) => {
    if (f.error || !folderHasContent(id)) return;
    realFiles(f).forEach((x) => {
      const fid = driveFileId(x.url);
      if (!fid) return;
      if (!(fid in seen)) seen[fid] = baseline ? '0' : todayCairo;
    });
  });
  if (!process.env.NO_WRITE_SEEN) fs.writeFileSync(FS_PATH, JSON.stringify(seen));
  const cutoff = new Date(todayCairo + 'T00:00:00Z').getTime() - NEW_DAYS * 86400000;
  Object.entries(TF).forEach(([id, f]) => {
    if (f.error || !folderHasContent(id)) return;
    const chain = folderChain(id);
    const oi = chain.findIndex((x) => COURSE_BY_FOLDER[x.id]);
    /* اسم المادة اللي بيتعرض في «الجديد في المادة»: المادة لو الفولدر متوصل بيها،
       وإلا أقرب فولدر اسمه زي اسم مادة، وإلا اسم الفولدر نفسه (من غير فولدرات الدكاترة) */
    const labelOf = () => {
      for (let i = chain.length - 1; i >= 0; i--) {
        const hit = allCourses().find((c) => displayName(c) === chain[i].name || c.name === chain[i].name);
        if (hit) return displayName(hit);
      }
      for (let i = chain.length - 1; i >= 0; i--) {
        const al = aliasOf(chain[i].name);
        if (al) return al;
      }
      for (let i = chain.length - 1; i >= 0; i--) {
        const n = chain[i].name || '';
        if (!/^\s*(د\.?|دكتور)/.test(n) && !/Mech\s*Power/i.test(n)) return n;
      }
      return (chain[0] || {}).name || '';
    };
    const owner = oi >= 0 ? COURSE_BY_FOLDER[chain[oi].id] : { name: labelOf(), slug: null };
    realFiles(f).forEach((x) => {
      const fid = driveFileId(x.url);
      const d = fid && seen[fid];
      if (!d || d === '0') return;
      if (!owner.slug) return;
      if (new Date(d + 'T00:00:00Z').getTime() < cutoff) return;
      NEWITEMS.push({ fid, name: x.name, folder: id, owner, date: d });
    });
  });
  NEWITEMS.sort((a, b) => (a.date < b.date ? 1 : -1));
})();
const NEW_BY_COURSE = NEWITEMS.reduce((m, i) => ((m[i.owner.slug] = (m[i.owner.slug] || 0) + 1), m), {});
const NEW_CUT = new Date(todayCairo + 'T00:00:00Z').getTime() - NEW_DAYS * 86400000;
function isNewFile(fid) {
  const d = fid && firstSeen ? firstSeen[fid] : null;
  if (!d || d === '0') return false;
  return new Date(d + 'T00:00:00Z').getTime() >= NEW_CUT;
}
function countNewUnder(fid, seen = new Set()) {
  if (!fid || seen.has(fid)) return 0;
  seen.add(fid);
  const f = TF[fid];
  if (!f || f.error) return 0;
  let n = 0;
  realFiles(f).forEach((x) => { const id = driveFileId(x.url); if (isNewFile(id) && isDocFile(x.name)) n++; });
  (f.folders || []).forEach((x) => { const id = driveFileId(x.url); if (id) n += countNewUnder(id, seen); });
  return n;
}
function courseNewCount(c) {
  const e = driveEntry(c);
  if (!e) return 0;
  const fid = driveFileId(e.url) || e.folder;
  return fid ? countNewUnder(fid) : 0;
}
function courseNewFiles(c) {
  const e = driveEntry(c);
  if (!e) return [];
  const out = [];
  const seen = new Set();
  const walk = (fid) => {
    if (!fid || seen.has(fid)) return;
    seen.add(fid);
    const f = TF[fid];
    if (!f || f.error) return;
    realFiles(f).forEach((x) => {
      const id = driveFileId(x.url);
      if (isNewFile(id) && isDocFile(x.name)) out.push({ fid: id, name: x.name, folder: fid, date: firstSeen[id] });
    });
    (f.folders || []).forEach((x) => { const id = driveFileId(x.url); if (id) walk(id); });
  };
  walk(driveFileId(e.url) || e.folder);
  out.sort((a, b) => (a.date < b.date ? 1 : -1));
  return out;
}
const fmtDate = (d) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ''));
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(d || '');
};

// ===== آخر الإضافات + RSS (ستاتيك بالكامل) =====
const SITE_URL = process.env.SITE_URL || decodeURIComponent(FB_SHARE.split('u=')[1]); // نفس الهوست بتاع المشاركة، مفيش كتابة بالإيد
const AR_DATE = (d) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || '')); return m ? `${m[3]}/${m[2]}/${m[1]}` : String(d || ''); };
function buildNewPage() {
  const base = '';
  const groups = new Map();
  NEWITEMS.forEach((it) => { if (!groups.has(it.date)) groups.set(it.date, []); groups.get(it.date).push(it); });
  const dates = [...groups.keys()].sort((a, b) => (a < b ? 1 : -1));
  const sections = dates.map((d) => `<section class="block">
    <div class="block-head"><h2><span class="ic">${icon('file')}</span>${AR_DATE(d)}</h2><span class="hint">${groups.get(d).length} ملف</span></div>
    <div class="links">${groups.get(d).map((it) => `<a class="link-row" href="folders/${it.folder}.html#f-${esc(it.fid)}">
      <span class="ic">${icon('file')}</span>
      <span class="txt"><b>${esc(it.name.replace(/(\.(pdf|pptx?|ppsx|docx?|xlsx?|csv|mp4|mov|m4v|webm|mkv|avi|mp3|m4a|zip|rar|7z|png|jpe?g|gif|txt|rtf))+$/i, ''))}</b><span>${esc(it.owner.name)}</span></span>
      <span class="go">افتح${icon('arrowLeft')}</span></a>`).join('')}</div>
  </section>`).join('');
  const body = `
<section class="page-hero">
  <div class="wrap">
    <nav class="crumbs"><a href="index.html">الرئيسية</a><span class="sep">/</span><span class="current">آخر الإضافات</span></nav>
    <h1>آخر الإضافات</h1>
    <p class="lede">كل ملف جديد نزل على الموقع في آخر ${NEW_DAYS} يوم، مرتب بالأحدث. تقدر تشترك في التحديثات من خلال RSS: <a href="feed.xml">feed.xml</a></p>
  </div>
</section>
<div class="wrap">${NEWITEMS.length ? sections : '<section class="block"><p class="hint">مفيش إضافات جديدة في الفترة الأخيرة.</p></section>'}</div>`;
  return layout({ base, title: `آخر الإضافات — ${site.title}`, desc: `أحدث الملفات اللي اتضافت على موقع ميكانيكا باور الزقازيق في آخر ${NEW_DAYS} يوم.`, active: '', body });
}
function buildFeed() {
  const items = NEWITEMS.slice(0, 60);
  const updated = items.length ? `${items[0].date}T12:00:00Z` : new Date().toISOString();
  const entries = items.map((it) => {
    const link = `${SITE_URL}folders/${it.folder}.html#f-${it.fid}`;
    return `  <entry>
    <title>${esc(it.name)} — ${esc(it.owner.name)}</title>
    <link href="${esc(link)}"/>
    <id>${esc(link)}</id>
    <updated>${it.date}T12:00:00Z</updated>
    <summary>${esc(it.owner.name)} — ${esc(it.name)}</summary>
  </entry>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="utf-8"?>
<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="ar">
  <title>${esc(site.title)} — آخر الإضافات</title>
  <subtitle>${esc(site.description || '')}</subtitle>
  <link href="${esc(SITE_URL)}feed.xml" rel="self"/>
  <link href="${esc(SITE_URL)}new.html"/>
  <id>${esc(SITE_URL)}</id>
  <updated>${updated}</updated>
  <author><name>Omar Elabbasy</name></author>
${entries}
</feed>
`;
}
write('new.html', buildNewPage());
write('feed.xml', buildFeed());

// ===== صفحات الدكاترة (تجريبي: دكتور واحد بس لحد ما نراجع التجميع) =====
const DOCTOR_MIN_FOLDERS = 4; // الدكاترة اللي ليهم 4 فولدرات أو أكتر (موافقة صاحب الموقع)
const DOC_HOLD_YEARS = new Set(['fourth']); // الفرقة الرابعة مستنية توجيهات صاحب الموقع
const nzAr = (s) => String(s).replace(/[\u064B-\u065F\u0640]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
const DOC_GEN = new Set('مذكرات مذكره ملخص ملخصات ورق مراجعه مراجعات منهج كامل شيتات شيت اسئله امتحانات امتحان ميد فاينل محاضرات محاضره الاسبوع حل اهم مسائل تجميعات للمنهج سكاشن سكشن pdf pdfs ملف ملفات'.split(' '));
const DOC_RE = /(?:^|[\s\-_(])(?:[اأ]\.?\s*د\.?|دكتور|الدكتور|دكتوره|د)(?:\s*[./\\\-]+\s*|\s+)([^\d()\[\]/\\.\-_,]+(?:\s+[^\d()\[\]/\\.\-_,]+){0,2})/i;
function doctorOf(name) {
  const m = DOC_RE.exec(nzAr(name || '').trim());
  if (!m) return null;
  const out = [];
  for (const w of m[1].trim().split(/\s+/)) { if (DOC_GEN.has(w) || w.toLowerCase() === 'pdf') break; out.push(w); }
  return out.length ? out.slice(0, 3).join(' ') : null;
}
const folderFileCount = (id, g = 0) => {
  const f = TF[id];
  if (!f || f.error || g > 12) return 0;
  return realFiles(f).length + (f.folders || []).reduce((n, s) => n + folderFileCount(s.id, g + 1), 0);
};
function collectDoctors() {
  const map = new Map();
  Object.entries(TF).forEach(([id, f]) => {
    if (f.error || !folderHasContent(id)) return;
    const key = doctorOf(f.name);
    if (!key) return;
    const chain = folderChain(id);
    const oi = chain.findIndex((x) => COURSE_BY_FOLDER[x.id]);
    if (oi < 0) return;
    const owner = COURSE_BY_FOLDER[chain[oi].id];
    if (DOC_HOLD_YEARS.has(owner.yearId)) return;
    const trail = chain.slice(oi + 1, -1).map((x) => x.name).filter(Boolean).join(' › ');
    const e = map.get(key) || { key, names: new Map(), items: [] };
    e.names.set(f.name, (e.names.get(f.name) || 0) + 1);
    e.items.push({ id, name: f.name, owner, trail, n: folderFileCount(id) });
    map.set(key, e);
  });
  return [...map.values()];
}
const docSlug = (key) => 'd-' + createHash('md5').update(key).digest('hex').slice(0, 6);
const DOCTORS = collectDoctors().filter((d) => d.items.length >= DOCTOR_MIN_FOLDERS).sort((a, b) => b.items.length - a.items.length);
const rawDocName = (name, k) => {
  const m = DOC_RE.exec(String(name || '').trim());
  return m ? m[1].trim().split(/\s+/).slice(0, k).join(' ') : null;
};
DOCTORS.forEach((d) => {
  const c = new Map();
  d.items.forEach((it) => { const r = rawDocName(it.name, d.key.split(' ').length); if (r) c.set(r, (c.get(r) || 0) + 1); });
  d.display = [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || d.key;
});

// ===== خريطة «المنهج الجديد 2027»: تجميع لكل دكتور =====
const AUDIO_SUM = (() => { try { return JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'audio-summaries.json'), 'utf8')); } catch { return {}; } })();

/* ---------- خانة «ملخصات صوتية» في صفحة الفرقة الرابعة (٤ مواد) ---------- */
const AUDIO_Y4_ORDER = ['dynamyka-almwaea-alhsabyh', 'altbryd-wtkyyf-alhwa-2', 'mhtat-altaqh', 'aalat-almwaea-2'];
const AUDIO_Y4_NAMES = {
  'dynamyka-almwaea-alhsabyh': ['CFD', 'تطبيقات الحاسب في هندسة القوى الميكانيكية'],
  'altbryd-wtkyyf-alhwa-2': ['تبريد وتكييف ٢', 'التبريد وتكييف الهواء (٢)'],
  'mhtat-altaqh': ['محطات القوى', 'محطات الطاقة'],
  'aalat-almwaea-2': ['آلات الموائع ٢', 'التربوماكينات'],
};
const AUDIO_Y4_GROUPS = {
  'dynamyka-almwaea-alhsabyh': [
    ['د. مفرح', [
      ['الفصل ١ — تصنيف المعادلات', [5]],
      ['الفصل ٢ — الفروق المحدودة', [6]],
    ]],
    ['د. إسلام سيف', [
      ['Parabolic', [7]],
      ['Elliptic', [20]],
      ['Hyperbolic', [21]],
    ]],
    ['د. محمد برعي', [
      ['Introduction · Order of Accuracy', [2, 3]],
      ['الفصل ٣ — Consistency · Linearization · Irregular Boundaries', [13, 14, 15]],
      ['الفصل ٤ — الاستقرار · Error Analysis · Numerical Viscosity', [1, 16, 17]],
      ['الفصل ٨ — Navier–Stokes', [18]],
      ['الفصل ٩ — Grid Generation', [19]],
    ]],
    ['شيتات المادة', [
      ['الشيت ١ — تصنيف المعادلات', [22]],
      ['الشيت ٢ — الفروق المحدودة', [23]],
      ['الشيت ٣ — المعادلات المكافئة', [24]],
      ['الشيت ٤ — استقرار فون نيومان', [25]],
      ['الشيت ٥ — الحالة المستقرة ودالة التيار', [26]],
      ['فاينل ٢٠٢٢ — أنماط متكررة', [27]],
    ]],
  ],
  'altbryd-wtkyyf-alhwa-2': [
    ['محاضرة ١ — سيكرومتري', [1]],
    ['محاضرة ٢ — العمليات السيكرومترية', [2]],
    ['حمل التبريد', [3, 5]],
    ['تصميم الدكتات', [4]],
    ['دوائر الهواء — د. عماد زيدان', [
      ['دوائر الهواء (١) — دورة الصيف', [6]],
      ['دوائر الهواء (٢) — البايباس وإعادة التسخين', [7]],
      ['دوائر الهواء (٣) — الشتاء والتبخيري', [8]],
    ]],
  ],
  'mhtat-altaqh': [
    ['مقدمة وتصنيف', [1]],
    ['دورة البخار', [2, 3, 4]],
    ['الغلاية — نظري', [5]],
    ['دورة الغاز والدورة المركبة', [6, 7]],
  ],
  'aalat-almwaea-2': [
    ['مقدمة', [1]],
    ['الضواغط', [2, 3]],
    ['التربينات', [4, 5]],
    ['المطابقة', [6]],
  ],
};
/* ---------- «ملخصات صوتية»: صفحة مستقلة + خانة تعريفية في صفحة رابعة ---------- */
const ar2lat = (s) => String(s || '').replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)));
const durSecs = (s) => { const p = ar2lat(s).split(':').map(Number); return p.length === 2 && p.every((x) => isFinite(x)) ? p[0] * 60 + p[1] : 0; };
const ausMmss = (t) => `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
const ausTitle = (it) => String(it.title).replace(/^ملخص صوتي — /, '');
const ausFile = (it) => (String(it.src).split('/').pop() || 'summary.mp3');

const TEASER_CSS = `<style>
.aus { padding: 24px 0 4px; }
.ateaser { display: flex; align-items: center; gap: 13px; background: var(--card); border: 1px solid var(--line); border-radius: var(--radius); box-shadow: var(--shadow-sm); padding: 15px 16px; text-decoration: none; color: inherit; }
.ateaser-ic { flex: none; width: 40px; height: 40px; border-radius: 50%; background: var(--brand); color: #fff; display: grid; place-items: center; }
.ateaser-ic svg { width: 16px; height: 16px; }
.ateaser-tx { flex: 1 1 auto; min-width: 0; display: flex; flex-direction: column; gap: 3px; text-align: right; }
.ateaser-tx b { font-size: 15.5px; font-weight: 800; color: var(--brand); }
.ateaser-tx span { font-size: 12.2px; line-height: 1.8; color: var(--muted); }
.ateaser-go { flex: none; font-size: 12.5px; font-weight: 800; color: var(--brand-2); display: flex; align-items: center; gap: 4px; }
.ateaser-go svg { width: 14px; height: 14px; }
@media (max-width: 760px) {
  .ateaser { padding: 13px 14px; gap: 11px; }
  .ateaser-tx b { font-size: 14.5px; }
}
</style>`;

const AUDIO_PAGE_CSS = `<style>
.apage { padding-top: 18px; padding-bottom: 46px; }
.atabs { display: flex; gap: 8px; overflow-x: auto; margin: 0 0 16px; padding: 2px 0 6px; scrollbar-width: none; }
.atabs::-webkit-scrollbar { display: none; }
.atab { flex: none; border: 1px solid var(--bd); background: var(--card); color: var(--ink-2); border-radius: 999px; padding: 7px 15px; font: inherit; font-size: 13px; font-weight: 700; cursor: pointer; }
.atab[aria-selected="true"] { background: var(--brand); border-color: var(--brand); color: #fff; }
.apanel[hidden] { display: none; }
.apanel-h { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; margin: 0 0 14px; padding-bottom: 10px; border-bottom: 1px solid var(--line-2); }
.apanel-h h2 { margin: 0; font-size: 17px; font-weight: 800; color: var(--brand); }
.apanel-h .an { font-size: 11px; font-weight: 800; color: var(--brand-2); background: var(--tint); border: 1px solid var(--bd); border-radius: 999px; padding: 1px 8px; }
.apanel-h .as { flex: 1 1 100%; font-size: 11.5px; color: var(--muted); }
.adoc { margin: 0 0 9px; font-size: 13px; font-weight: 800; color: var(--brand); background: var(--tint); border: 1px solid var(--bd); border-radius: 9px; padding: 5px 11px; }
.adoc-b { margin: 0 0 16px; }
.ach { background: var(--card); border: 1px solid var(--line); border-radius: 12px; margin: 0 0 8px; box-shadow: var(--shadow-sm); overflow: hidden; }
.ach-h { width: 100%; display: flex; align-items: center; gap: 9px; background: none; border: 0; padding: 12px 13px; font: inherit; font-size: 13.5px; font-weight: 800; color: var(--ink); text-align: right; cursor: pointer; line-height: 1.6; }
.ach-h .ach-n { flex: none; font-size: 11px; font-weight: 800; color: var(--brand-2); background: var(--tint); border: 1px solid var(--bd); border-radius: 999px; padding: 1px 8px; }
.ach-h .ach-ar { flex: none; margin-inline-start: auto; color: var(--muted); transition: transform .18s; display: flex; }
.ach-h .ach-ar svg { width: 15px; height: 15px; }
.ach.open .ach-ar { transform: rotate(180deg); }
.ach-b { border-top: 1px solid var(--line-2); padding: 11px 13px 13px; display: grid; gap: 14px; }
.ach-b[hidden] { display: none; }
.ai-t { margin: 0 0 3px; font-size: 13.2px; font-weight: 700; line-height: 1.65; color: var(--ink); }
.ai-d { margin: 0; font-size: 12.2px; line-height: 1.85; color: var(--muted); }
.apl { display: flex; align-items: center; gap: 10px; margin-top: 9px; max-width: 560px; }
.apl-btn { flex: none; width: 34px; height: 34px; border-radius: 50%; border: 0; background: var(--brand); color: #fff; display: grid; place-items: center; cursor: pointer; padding: 0; }
.apl-btn svg { width: 13px; height: 13px; }
.apl-btn .i-pause { display: none; }
.apl-btn.is-playing .i-play { display: none; }
.apl-btn.is-playing .i-pause { display: block; }
.apl-track { flex: 1 1 auto; height: 6px; border-radius: 999px; background: var(--line-2); position: relative; cursor: pointer; }
.apl-fill { position: absolute; inset: 0; border-radius: 999px; background: var(--brand-2); transform: scaleX(0); transform-origin: right center; }
.apl-time { flex: none; font-size: 11.5px; font-weight: 700; color: var(--muted); font-variant-numeric: tabular-nums; direction: ltr; }
.apl-dl { flex: none; width: 30px; height: 30px; border-radius: 50%; border: 1px solid var(--bd); background: var(--card); color: var(--brand-2); display: grid; place-items: center; }
.apl-dl svg { width: 14px; height: 14px; }
.apl-track { touch-action: none; }
@media (max-width: 760px) {
  .atabs { flex-wrap: nowrap; overflow-x: auto; }
  .atab { padding: 5px 9px; font-size: 11px; }
  .atabs { gap: 5px; }
  .ach-h { font-size: 13px; padding: 11px 12px; }
  .ach-b { padding: 10px 12px 12px; }
  .apl-btn { width: 32px; height: 32px; }
}
</style>`;

const audioPlayer = (base, it) => {
  const s = durSecs(it.duration);
  return `<div class="apl" data-src="${base}${esc(it.src)}" data-secs="${s}">
          <button class="apl-btn" type="button" aria-label="تشغيل: ${esc(ausTitle(it))}"><span class="i-play">${icon('play')}</span><span class="i-pause">${icon('pause')}</span></button>
          <div class="apl-track" role="slider" tabindex="0" aria-label="شريط التقدم"><div class="apl-fill"></div></div>
          <span class="apl-time">0:00 / ${ausMmss(s)}</span>
          <a class="apl-dl" href="${base}${esc(it.src)}" download="${esc(ausFile(it))}" aria-label="تحميل ${esc(ausTitle(it))}">${icon('download')}</a>
        </div>`;
};

const audioTotal = () => AUDIO_Y4_ORDER.reduce((s, k) => s + ((AUDIO_SUM[k] || []).length), 0);

function audioTeaserBlock(base) {
  const total = audioTotal();
  if (!total) return '';
  return `
<section class="aus" id="audio"><div class="wrap">
  <a class="ateaser" href="${base}audio.html">
    <span class="ateaser-ic">${icon('play')}</span>
    <span class="ateaser-tx"><b>ملخصات صوتية</b><span>${total} ملخص صوتي للفرقة الرابعة، مرتبة بالدكتور والمادة.</span></span>
    <span class="ateaser-go">افتح${icon('arrowLeft')}</span>
  </a>
</div></section>
`;
}

const AUDIO_PAGE_JS = `<script>(function(){
var tabs=[].slice.call(document.querySelectorAll('.atab'));
var panels=[].slice.call(document.querySelectorAll('.apanel'));
function pick(id){tabs.forEach(function(t){t.setAttribute('aria-selected',t.getAttribute('data-tab')===id?'true':'false');});panels.forEach(function(p){p.hidden=p.getAttribute('data-tab')!==id;});}
tabs.forEach(function(t){t.addEventListener('click',function(){pick(t.getAttribute('data-tab'));});});
function shut(scope,keep){[].slice.call(scope.querySelectorAll('.ach')).forEach(function(c){if(c===keep)return;c.classList.remove('open');var h=c.querySelector('.ach-h'),b=c.querySelector('.ach-b');if(h)h.setAttribute('aria-expanded','false');if(b)b.hidden=true;});}
[].slice.call(document.querySelectorAll('.ach')).forEach(function(c){var h=c.querySelector('.ach-h'),b=c.querySelector('.ach-b');if(!h||!b)return;h.addEventListener('click',function(){var open=!c.classList.contains('open');shut(c.closest('.apanel')||document,c);c.classList.toggle('open',open);h.setAttribute('aria-expanded',open?'true':'false');b.hidden=!open;});});
var stops=[];
[].slice.call(document.querySelectorAll('.apl')).forEach(function(p){
  var src=p.getAttribute('data-src'),secs=parseInt(p.getAttribute('data-secs'),10)||0;
  var btn=p.querySelector('.apl-btn'),track=p.querySelector('.apl-track'),fill=p.querySelector('.apl-fill'),time=p.querySelector('.apl-time');
  var audio=null;
  function fmt(s){if(!isFinite(s)||s<0)s=0;s=Math.floor(s);var m=Math.floor(s/60),x=s%60;return m+':'+(x<10?'0':'')+x;}
  function paint(){var d=(audio&&isFinite(audio.duration)&&audio.duration>0)?audio.duration:secs;var c=(audio&&audio.currentTime)||0;fill.style.transform='scaleX('+(d?Math.min(1,c/d):0)+')';time.textContent=fmt(c)+' / '+fmt(d);}
  function stop(){if(audio&&!audio.paused)audio.pause();btn.classList.remove('is-playing');}
  function make(){if(audio)return audio;audio=new Audio();audio.preload='metadata';audio.src=src;
    audio.addEventListener('timeupdate',paint);audio.addEventListener('loadedmetadata',paint);
    audio.addEventListener('play',function(){btn.classList.add('is-playing');});
    audio.addEventListener('pause',function(){btn.classList.remove('is-playing');});
    audio.addEventListener('ended',function(){btn.classList.remove('is-playing');try{audio.currentTime=0;}catch(e){}paint();});
    return audio;}
  btn.addEventListener('click',function(){var a=make();if(a.paused){stops.forEach(function(f){if(f!==stop)f();});var r=a.play();if(r&&r.catch)r.catch(function(){});}else{a.pause();}});
  var dragging=false;
  function seekAt(x){var a=make();var r=track.getBoundingClientRect();if(!r.width)return;var ratio=(r.right-x)/r.width;ratio=Math.max(0,Math.min(1,ratio));var d=(isFinite(a.duration)&&a.duration>0)?a.duration:secs;fill.style.transform='scaleX('+ratio+')';if(d){try{a.currentTime=ratio*d;}catch(err){}paint();}}
  function down(e){dragging=true;try{track.setPointerCapture(e.pointerId);}catch(err){}seekAt(e.clientX);e.preventDefault();}
  function move(e){if(!dragging)return;seekAt(e.clientX);e.preventDefault();}
  function up(e){if(!dragging)return;dragging=false;try{track.releasePointerCapture(e.pointerId);}catch(err){}seekAt(e.clientX);}
  track.addEventListener('pointerdown',down);
  track.addEventListener('pointermove',move);
  track.addEventListener('pointerup',up);
  track.addEventListener('pointercancel',function(){dragging=false;});
  track.addEventListener('click',function(e){if(e.detail===0)seekAt(e.clientX);});
  track.addEventListener('keydown',function(e){if(e.key!=='ArrowRight'&&e.key!=='ArrowLeft')return;var a=make();var d=(isFinite(a.duration)&&a.duration>0)?a.duration:secs;if(!d)return;e.preventDefault();var step=e.key==='ArrowRight'?-5:5;a.currentTime=Math.max(0,Math.min(d,(a.currentTime||0)+step));paint();});
  stops.push(stop);
  paint();
});
})();</script>`;

function buildAudioPage() {
  const base = '';
  CUR_BASE = base;
  const total = audioTotal();
  if (!total) return '';
  const firstIdx = AUDIO_Y4_ORDER.findIndex((s) => (AUDIO_SUM[s] || []).length);
  const tabs = AUDIO_Y4_ORDER.map((slug, i) => `<button class="atab" type="button" role="tab" data-tab="${esc(slug)}" aria-selected="${i === firstIdx ? 'true' : 'false'}">${esc(AUDIO_Y4_NAMES[slug][0])}</button>`).join('');
  const panels = AUDIO_Y4_ORDER.map((slug, idx) => {
    const items = AUDIO_SUM[slug] || [];
    if (!items.length) return '';
    const byN = new Map(items.map((i) => [i.n, i]));
    const rowsFor = (ns) => ns.map((n) => byN.get(n)).filter(Boolean).map((it) => `<div class="ai">
          <p class="ai-t">${esc(ausTitle(it))}</p>
          ${it.desc ? `<p class="ai-d">${esc(it.desc)}</p>` : ''}
          ${audioPlayer(base, it)}
        </div>`).join('');
    let first = true;
    const chapter = (label, ns, badge) => {
      const open = first; first = false;
      const num = badge == null ? ns.length : badge;
      return `<div class="ach${open ? ' open' : ''}">
        <button class="ach-h" type="button" aria-expanded="${open ? 'true' : 'false'}">${esc(label)}<span class="ach-n">${num}</span><span class="ach-ar">${icon('chevronDown')}</span></button>
        <div class="ach-b"${open ? '' : ' hidden'}>${rowsFor(ns)}</div>
      </div>`;
    };
    const groups = (AUDIO_Y4_GROUPS[slug] || []).map(([label, ns]) => {
      if (Array.isArray(ns[0])) return `<h3 class="adoc">${esc(label)}</h3><div class="adoc-b">${ns.map(([sub, subNs], k) => chapter(sub, subNs, k + 1)).join('')}</div>`;
      return chapter(label, ns);
    }).join('');
    return `<section class="apanel" role="tabpanel" data-tab="${esc(slug)}"${idx === firstIdx ? '' : ' hidden'}>
      <div class="apanel-h"><h2>${esc(AUDIO_Y4_NAMES[slug][0])}</h2><span class="an">${items.length} ملخص</span><span class="as">${esc(AUDIO_Y4_NAMES[slug][1])}</span></div>
      ${groups}
    </section>`;
  }).join('\n');
  const body = `
<section class="page-hero"><div class="wrap">
  <nav class="crumbs"><a href="${base}index.html">الرئيسية</a><span class="sep">/</span><a href="${base}years/fourth.html">الفرقة الرابعة</a><span class="sep">/</span><span class="current">ملخصات صوتية</span></nav>
  <h1 style="margin:10px 0 6px">ملخصات صوتية</h1>
  <p class="sub">${total} ملخص للفرقة الرابعة، مرتبة بالدكتور، وتحت كل دكتور شباتره بترقيمه هو — مش بديل عن المحاضرة ولا عن المصدر.</p>
</div></section>
<div class="wrap apage">
  <div class="atabs" role="tablist">${tabs}</div>
  ${panels}
</div>
${AUDIO_PAGE_JS}`;
  return layout({ base, title: `ملخصات صوتية — ${site.title}`, desc: `ملخصات صوتية لمحاضرات الفرقة الرابعة (CFD، تبريد وتكييف ٢، محطات القوى، آلات الموائع ٢)، مرتبة بالدكتور والشابتر.`, active: '', body, headExtra: AUDIO_PAGE_CSS });
}

const NEWMAP = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'newmap.json'), 'utf8'));
const NM_COURSE = { 'محطات القوى': 'mhtat-altaqh', 'تبريد وتكييف 2': 'altbryd-wtkyyf-alhwa-2', 'CFD': 'dynamyka-almwaea-alhsabyh', 'تربو': null };
const docLabel = (v) => String(v || '').replace(/^دكتور\s*/, '').replace(/^د\.?\s*/, '').replace(/\s+/g, ' ').trim();
const normDoc = (v) => docLabel(v).replace(/[إأآ]/g, 'ا').replace(/ى/g, 'ي');
const nmDocSlug = (name) => 'nm-' + createHash('md5').update('nm:' + name).digest('hex').slice(0, 6);
const NMDOCS = (() => {
  const m = new Map();
  NEWMAP.subjects.forEach((sub) => (sub.items || []).forEach((it) => {
    const name = normDoc(it.doctor); if (!name) return;
    if (!m.has(name)) m.set(name, { name, label: docLabel(it.doctor), subjects: new Map() });
    const d = m.get(name);
    if (!d.subjects.has(sub.name)) d.subjects.set(sub.name, { name: sub.name, n: sub.n, course: NM_COURSE[sub.name] || null, items: [] });
    d.subjects.get(sub.name).items.push(it);
  }));
  return [...m.values()];
})();
const DOC_BY_NAME = new Map(DOCTORS.map((d) => [normDoc(d.display), d]));
NMDOCS.forEach((d) => {
  const hit = DOC_BY_NAME.get(d.name) || null;
  d.drive = hit;
  d.pageSlug = hit ? docSlug(hit.key) : nmDocSlug(d.name);
});
const NM_BY_SLUG = new Map(NMDOCS.map((d) => [d.pageSlug, d]));
const NM_BY_COURSE = new Map();
NMDOCS.forEach((d) => d.subjects.forEach((sub) => {
  if (!sub.course) return;
  if (!NM_BY_COURSE.has(sub.course)) NM_BY_COURSE.set(sub.course, []);
  NM_BY_COURSE.get(sub.course).push({ name: d.name, slug: d.pageSlug });
}));

function nmDoctorSection(d, base) {
  const subs = [...d.subjects.values()].sort((a, b) => a.n - b.n);
  const totalCh = subs.reduce((n, s) => n + s.items.length, 0);
  const rows = subs.map((sub) => `<a class="link-row" href="${sub.course ? `${base}courses/${sub.course}.html` : `${base}years/fourth.html#newmap`}">
      <span class="ic">${icon('folder')}</span>
      <span class="txt"><b>${esc(sub.name)}</b><span>${sub.items.length} شابتر${sub.course ? ' · صفحة المادة' : ''}</span></span>
      <span class="go">افتح${icon('arrowLeft')}</span></a>`).join('');
  const cards = subs.map((sub) => `<div class="card" style="margin-top:12px">
      <h3 style="margin:0 0 10px;font-size:16px">${esc(sub.name)}</h3>
      <ul style="list-style:none;margin:0;padding:0;display:grid;gap:8px">
        ${sub.items.map((it) => `<li>
          ${it.chapter ? `<p style="margin:0 0 4px;font-weight:600">${esc(it.chapter)}</p>` : ''}
          ${(it.files || []).length ? `<p style="margin:0 0 4px;display:flex;gap:6px;flex-wrap:wrap">${it.files.map((f) => `<span class="chip">${esc(f)}</span>`).join('')}</p>` : ''}
          ${(it.checks || []).length ? `<ul style="margin:0 0 4px;padding-inline-start:18px">${it.checks.map((c) => `<li>${esc(c.text)}</li>`).join('')}</ul>` : ''}
          ${it.note ? `<p class="q-note">${esc(it.note)}</p>` : ''}
        </li>`).join('')}
      </ul>
    </div>`).join('');
  return `<section class="block">
    <div class="block-head"><h2><span class="ic">${icon('file')}</span>من خريطة المنهج الجديد 2027</h2><span class="hint">${subs.length} مادة · ${totalCh} شابتر</span></div>
    <div class="links">${rows}</div>
    ${cards}
  </section>`;
}

function buildDoctorPage(d, nm) {
  const base = '../';
  CUR_BASE = base;
  const byCourse = new Map();
  (d ? d.items : []).forEach((it) => { const k = it.owner.slug; if (!byCourse.has(k)) byCourse.set(k, { owner: it.owner, items: [] }); byCourse.get(k).items.push(it); });
  const groups = [...byCourse.values()].sort((a, b) => years.findIndex((y) => y.id === a.owner.yearId) - years.findIndex((y) => y.id === b.owner.yearId));
  const display = 'د. ' + (d ? d.display : nm.label);
  const nmChapters = nm ? [...nm.subjects.values()].reduce((n, sub) => n + sub.items.length, 0) : 0;
  const chips = [];
  if (nm) chips.push(`<span class="chip">${icon('file')}${nm.subjects.size} مادة · ${nmChapters} شابتر في المنهج الجديد</span>`);
  if (d) chips.push(`<span class="chip">${icon('folder')}${groups.length} مادة · ${d.items.length} فولدر على الدرايف</span>`);
  const subs = [];
  if (nm) subs.push('شابتراته وملفاته من خريطة «المنهج الجديد 2027» للفرقة الرابعة.');
  if (d) subs.push('وكل الفولدرات اللي اسمه مكتوب عليها في الدرايف، متجمعة حسب المادة — التجميع بالاسم المكتوب على الفولدر، فممكن يكون ناقص.');
  const body = `
<section class="page-hero" style="padding-bottom:56px"><div class="wrap"><nav class="crumbs"><a href="${base}index.html">الرئيسية</a><span class="sep">/</span><a href="${base}years/fourth.html">الفرقة الرابعة</a><span class="sep">/</span><span class="current">${esc(display)}</span></nav></div></section>
<div class="wrap">
  <div class="course-head"><div class="main">
    <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">${chips.join('')}</div>
    <h1>${esc(display)}</h1>
    <p class="sub">${subs.join(' ')}</p>
  </div></div>
</div>
<div class="wrap">
  ${nm ? nmDoctorSection(nm, base) : ''}
  ${groups.map((g) => `<section class="block">
    <div class="block-head"><h2><span class="ic">${icon('folder')}</span>${esc(g.owner.name)}</h2><span class="hint">${esc(g.owner.yearName)}</span></div>
    <div class="links">${g.items.map((it) => `<a class="link-row" href="${base}folders/${it.id}.html">
      <span class="ic">${icon('folder')}</span>
      <span class="txt"><b>${esc(it.name)}</b><span>${esc([it.trail, it.n + ' ملف'].filter(Boolean).join(' · '))}</span></span>
      <span class="go">افتح${icon('arrowLeft')}</span></a>`).join('')}</div>
    <p class="hint" style="margin:8px 4px 0"><a href="${base}courses/${g.owner.slug}.html">صفحة المادة</a></p>
  </section>`).join('')}
</div>`;
  return layout({ base, title: `${display} — ${site.title}`, active: '', body });
}
DOCTORS.forEach((d) => write(`doctors/${docSlug(d.key)}.html`, buildDoctorPage(d, NM_BY_SLUG.get(docSlug(d.key)) || null)));
NMDOCS.filter((d) => !d.drive).forEach((d) => write(`doctors/${d.pageSlug}.html`, buildDoctorPage(null, d)));

// ===== امتحن نفسك (المادة التجريبية: الديناميكا الحرارية 1، اتوافق على نشرها) =====
const QUIZ = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'quizzes.json'), 'utf8'));
function buildQuizPage() {
  const base = '../';
  CUR_BASE = base;
  const c = allCourses().find((x) => courseSlug(x) === QUIZ.course);
  const name = displayName(c);
  const data = {
    questions: QUIZ.questions,
    sourceLabel: QUIZ.source.file,
    sheetHref: `${base}folders/${QUIZ.source.folderId}.html#f-${QUIZ.source.fileId}`,
  };
  const body = `
<section class="page-hero" style="padding-bottom:56px"><div class="wrap"><nav class="crumbs"><a href="${base}index.html">الرئيسية</a><span class="sep">/</span><a href="${base}courses/${QUIZ.course}.html">${esc(name)}</a><span class="sep">/</span><span class="current">امتحن نفسك</span></nav></div></section>
<div class="wrap">
  <div class="course-head"><div class="main">
    <div style="display:flex;gap:8px;flex-wrap:wrap"><span class="chip">${QUIZ.questions.length} مسائل محلولة</span></div>
    <h1>امتحن نفسك: ${esc(name)}</h1>
    <p class="sub">مسائل بأرقامها الأصلية من شيت 7 (الإنتروبي)، بإجابات اختيار من متعدد. الإجابة الصح من حل الشيت، والغلط أخطاء حساب شائعة.</p>
  </div></div>
</div>
<div class="wrap"><div id="quiz" class="quiz"></div></div>
<script type="application/json" id="quizData">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>
<script src="${base}assets/js/quiz.js?v=${assetV('assets/js/quiz.js')}"></script>`;
  return layout({ base, title: `امتحن نفسك — ${name} — ${site.title}`, active: 'courses', body });
}
if (QUIZ) write(`quiz/${QUIZ.course}.html`, buildQuizPage());


// ===== صفحة أوفلاين (PWA) =====
function buildOffline() {
  const body = `
<section class="page-hero">
  <div class="wrap">
    <nav class="crumbs"><a href="index.html">الرئيسية</a><span class="sep">/</span><span class="current">مفيش اتصال</span></nav>
    <h1>مفيش اتصال بالنت</h1>
    <p class="lede">الصفحة دي مش محفوظة على جهازك. أي صفحة فتحتها قبل كده من التطبيق بتشتغل عادي من غير نت.</p>
  </div>
</section>
<div class="wrap">
  <section class="section tight">
    <div class="card">
      <p>شغّل النت تاني واضغط «إعادة المحاولة».</p>
      <p><button type="button" class="pill active" onclick="location.reload()">إعادة المحاولة</button> <a class="pill" href="index.html">الرئيسية</a> <a class="pill" href="courses/index.html">المواد</a> <a class="pill" href="exams/index.html">امتحانات سابقة</a> <a class="pill" href="search.html">البحث</a></p>
    </div>
  </section>
</div>`;
  return layout({
    base: '',
    title: `مفيش اتصال — ${site.title}`,
    desc: 'الصفحة مش محفوظة على جهازك ومفيش اتصال بالنت.',
    active: '',
    body,
    headExtra: '<meta name="robots" content="noindex">\n'
  });
}
write('offline.html', buildOffline());

write('index.html', buildHome());
write('search.html', buildSearch());
write('favorites.html', buildFavoritesPage());
write('search-index.json', buildSearchIndex());

const SW_SRC = `/* مولّد من build.mjs. النسخة: __V__ */
const VER = '__V__';
const CORE = 'zmp-core-' + VER;
const RUNTIME = 'zmp-runtime';
const SHELL = ['./', 'index.html', 'offline.html', 'search.html', 'search-index.json', 'courses/index.html', 'exams/index.html', 'years/first.html', 'years/second.html', 'years/third.html', 'years/fourth.html', 'videos/index.html', 'favorites.html', 'assets/css/style.css?v=__CSS__', 'assets/js/site.js?v=__JS__', 'assets/css/fonts.css', 'assets/fonts/cairo-400-arabic.woff2', 'assets/fonts/cairo-700-arabic.woff2', 'assets/fonts/cairo-400-latin.woff2', 'assets/fonts/cairo-700-latin.woff2', 'assets/img/badge.png', 'assets/icons/icon-192.png', 'assets/icons/icon-maskable-192.png', 'assets/icons/icon-maskable-512.png', 'assets/icons/apple-touch-icon.png', 'manifest.webmanifest'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CORE).then((c) => Promise.all(SHELL.map((u) => c.add(new Request(u, { cache: 'reload' })).catch(() => null)))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('zmp-core-') && k !== CORE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

const networkFirst = async (req, store) => {
  try {
    const res = await fetch(req);
    if (res && res.ok) { const c = await caches.open(store); c.put(req, res.clone()); }
    return res;
  } catch (err) {
    const hit = await caches.match(req, { ignoreSearch: false }) || await caches.match(req, { ignoreSearch: true });
    if (hit) return hit;
    throw err;
  }
};

const cacheFirst = async (req) => {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.ok) {
    // الملفات الكبيرة (PDF) مش بنخزنها في الكاش عشان ما ناكلش مساحة الجهاز
    const len = parseInt(res.headers.get('content-length') || '0', 10);
    if (!len || len < 20 * 1024 * 1024) { const c = await caches.open(RUNTIME); c.put(req, res.clone()); }
  }
  return res;
};

// الصوت: بيتخزن كامل مرة واحدة، وبعدها بيتقدّم بطلبات Range (206) من الكاش، فبيشتغل أوفلاين وعلى iOS
const audioResp = async (req) => {
  const cache = await caches.open(RUNTIME);
  let hit = await cache.match(req.url);
  if (!hit) {
    try {
      const res = await fetch(req.url);
      if (!res || !res.ok) return res;
      await cache.put(req.url, res.clone());
      hit = res;
    } catch (err) { return Response.error(); }
  }
  const range = req.headers.get('range');
  if (!range) return hit;
  const buf = await hit.arrayBuffer();
  const m = /bytes=(\\d*)-(\\d*)/.exec(range) || [];
  let s = m[1] ? parseInt(m[1], 10) : 0;
  let en = m[2] ? parseInt(m[2], 10) : buf.byteLength - 1;
  if (!m[1] && m[2]) { s = Math.max(0, buf.byteLength - parseInt(m[2], 10)); en = buf.byteLength - 1; }
  en = Math.min(en, buf.byteLength - 1);
  if (s > en) return new Response(null, { status: 416, headers: { 'Content-Range': 'bytes */' + buf.byteLength } });
  return new Response(buf.slice(s, en + 1), { status: 206, headers: { 'Content-Type': hit.headers.get('Content-Type') || 'audio/ogg', 'Content-Range': 'bytes ' + s + '-' + en + '/' + buf.byteLength, 'Content-Length': String(en - s + 1), 'Accept-Ranges': 'bytes' } });
};

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (url.pathname.includes('/assets/audio/')) { e.respondWith(audioResp(req)); return; }
  const isHTML = req.mode === 'navigate' || (req.headers.get('accept') || '').includes('text/html');
  if (isHTML) {
    e.respondWith(networkFirst(req, RUNTIME).catch(async () => {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      // صفحة الأوفلاين بتتحوّل لمسارها في الجذر عشان مسارات الـCSS والخطوط النسبية تشتغل صح
      if (await caches.match('offline.html')) return Response.redirect(new URL('offline.html', self.registration.scope).href, 302);
      return caches.match('index.html');
    }));
  } else if (url.pathname.endsWith('.json')) {
    e.respondWith(networkFirst(req, RUNTIME));
  } else {
    e.respondWith(cacheFirst(req));
  }
});
`;
const BUILD_STAMP = Date.now().toString(36);
write('sw.js', SW_SRC.replace(/__V__/g, CSS_V + JS_V + '-' + BUILD_STAMP).replace(/__CSS__/g, CSS_V).replace(/__JS__/g, JS_V));

write('courses/index.html', buildCoursesIndex());
years.forEach((y) => write(`years/${y.id}.html`, buildYear(y)));
write('audio.html', buildAudioPage());

// ===== خانة «امتحانات سابقة» =====
write('exams/index.html', buildPastExamsIndex());
years.forEach((y) => write(`exams/${y.id}.html`, buildPastExamsYear(y)));
years.forEach((y) =>
  (pastFor(y).subjects || []).forEach((s) => {
    if (s.slug && pastData(s)) write(`exams/${s.slug}.html`, buildPastExamQuestions(y, s));
    const ps = s.papers_slug || s.slug;
    if (ps && s.papers) write(`exams/${ps}.html`, buildPastExamPapers(y, s));
  })
);

// ===== الفيديوهات (قسم منفصل) =====
write('videos/index.html', buildVideosIndex());
years.forEach((y) => write(`videos/${y.id}.html`, buildVideosYear(y)));
allCourses().forEach((c) => { if (videosForCourse(c).length) write(`videos/${c.slug}.html`, buildVideosCourse(c)); });
const unmatched = VIDEOS.filter((v) => !allCourses().some((c) => c.year.id === v.year && (c.name === v.course || displayName(c) === v.course)));
if (unmatched.length) console.warn('فيديوهات من غير مادة مطابقة: ' + unmatched.map((v) => `${v.year}/${v.course}`).join(', '));
years.forEach((y) => {
  const d = buildDrivePage(y);
  if (!d) return;
  write(`drive/${y.id}.html`, d.html);
  write(`data/drive-${y.id}.json`, d.index);
});
allCourses().forEach((c) => {
  write(`courses/${c.slug}.html`, buildCourse(c));
  const entry = driveEntry(c);
  const opts = electiveOptions(c, entry);
  if (!opts) return;
  opts.options.forEach((o) => {
    const oEntry = {
      url: o.url,
      folder: o.folder,
      subfolders: ((entry.optionFolders || {})[o.folder] || []).filter((x) => !HIDDEN.has(x.url)),
    };
    const other = opts.options.find((x) => x.folder !== o.folder) || null;
    write(
      optionUrl(c, o),
      buildCoursePage(c, {
        entry: oEntry,
        pageName: o.label,
        option: { ...o, slotFile: `${c.slug}.html`, slotName: displayName(c), other },
      })
    );
  });
});
let folderPages = 0;
const writtenFolders = new Set();
for (const id of Object.keys(TF)) {
  if (!folderHasContent(id)) continue;
  write(`folders/${id}.html`, buildFolderPage(id));
  writtenFolders.add(id);
  folderPages++;
}
// تنضيف صفحات الفولدرات القديمة اللي مابقاش ليها محتوى معروض (صور/أسماء واتساب بس)
try {
  for (const fn of fs.readdirSync(path.join(ROOT, 'folders'))) {
    if (!/\.html$/.test(fn)) continue;
    const id = fn.replace(/\.html$/, '');
    if (!writtenFolders.has(id)) fs.unlinkSync(path.join(ROOT, 'folders', fn));
  }
} catch (e) {}
write('.nojekyll', '');

const linked = allCourses().filter((c) => driveEntry(c)).length;
console.log(`تم بناء ${years.length} فرقة و${allCourses().length} مادة، منها ${linked} مادة مربوطة بدرايف، و${folderPages} صفحة فولدر جوه الموقع.`);
if (outboundFolders.size) console.log(`فولدرات لسه بتفتح درايف: ${outboundFolders.size}`);

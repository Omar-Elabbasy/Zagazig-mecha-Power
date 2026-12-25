/* تفاعلات بسيطة: القائمة، التنقل بين الأقسام، نسخ اللينك، والبحث */

(function () {
  /* --- الوضع الليلي --- */
  var tbtn = document.getElementById('themeToggle');
  var root = document.documentElement;
  var setTheme = function (t, save) {
    root.setAttribute('data-theme', t);
    root.style.backgroundColor = t === 'dark' ? '#0C161C' : '#F5F7F9';
    if (save) { try { localStorage.setItem('zmp:theme', t); } catch (e) {} }
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t === 'dark' ? '#0C161C' : '#0B3C4D');
    if (tbtn) tbtn.setAttribute('aria-pressed', t === 'dark' ? 'true' : 'false');
  };
  if (tbtn) {
    setTheme(root.getAttribute('data-theme') || 'light', false);
    tbtn.addEventListener('click', function () { setTheme(root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark', true); });
  }
  try {
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function (e) {
      var saved = null; try { saved = localStorage.getItem('zmp:theme'); } catch (x) {}
      if (!saved) setTheme(e.matches ? 'dark' : 'light', false);
    });
  } catch (e) {}

  'use strict';

  /* --- قائمة الموبايل --- */
  var header = document.getElementById('siteHeader');
  /* ارتفاع الهيدر الحقيقي (بيقيس الشريط اللي فيه البسملة كمان) — التنقل اللاصق بيعتمد عليه */
  (function () {
    if (!header) return;
    var sync = function () {
      document.documentElement.style.setProperty('--header-h', Math.round(header.getBoundingClientRect().height) + 'px');
    };
    /* شريط البسملة بيفضل ظاهر فوق الصفحة، وبينزل بره الشاشة أول ما تبدأ تقرا */
    /* عتبتين مش عتبة واحدة: بيتقفل بعد 110px وبيتفتح تاني تحت 30px،
       عشان مايفضلش يتقفل ويتفتح على نفس النقطة ويرجّ الصفحة. */
    var COLLAPSE_AT = 110;
    var EXPAND_AT = 30;
    var tick = false;
    var onScroll = function () {
      if (tick) return;
      tick = true;
      requestAnimationFrame(function () {
        tick = false;
        var y = window.scrollY || document.documentElement.scrollTop || 0;
        var isCompact = header.classList.contains('compact');
        if (!isCompact && y > COLLAPSE_AT) {
          header.classList.add('compact');
          sync();
        } else if (isCompact && y < EXPAND_AT) {
          header.classList.remove('compact');
          sync();
        }
      });
    };
    sync();
    addEventListener('resize', sync);
    addEventListener('load', sync);
    addEventListener('scroll', onScroll, { passive: true });
  })();
  var toggle = document.getElementById('navToggle');
  if (header && toggle) {
    toggle.addEventListener('click', function () {
      header.classList.toggle('open');
    });
  }

  /* --- اختيار الفرقة: مرة واحدة، محفوظ على جهاز الطالب بس، ومفيش حاجة بتتبعت لأي مكان --- */
  var YEAR_KEY = 'zmp:year';
  var YEAR_SKIP = 'zmp:year-skip';
  var YEARS = [['first', 'الفرقة الأولى'], ['second', 'الفرقة الثانية'], ['third', 'الفرقة الثالثة'], ['fourth', 'الفرقة الرابعة']];
  function getYear() { try { var v = localStorage.getItem(YEAR_KEY); return YEARS.some(function (y) { return y[0] === v; }) ? v : ''; } catch (e) { return ''; } }
  function setYear(v) { try { if (v) { localStorage.setItem(YEAR_KEY, v); localStorage.removeItem(YEAR_SKIP); } else { localStorage.removeItem(YEAR_KEY); } } catch (e) {} }
  function yearName(v) { for (var i = 0; i < YEARS.length; i++) if (YEARS[i][0] === v) return YEARS[i][1]; return ''; }
  var yearsBox = document.querySelector('#years .years');
  var applyYear = function () {
    if (!yearsBox) return;
    var my = getYear();
    var cards = yearsBox.querySelectorAll('.year-card');
    for (var i = 0; i < cards.length; i++) {
      var mine = my && cards[i].getAttribute('data-year') === my;
      cards[i].classList.toggle('mine', !!mine);
      var tag = cards[i].querySelector('.mine-tag');
      if (mine && !tag) { tag = document.createElement('em'); tag.className = 'mine-tag'; tag.textContent = 'فرقتك'; cards[i].insertBefore(tag, cards[i].firstChild); }
      if (!mine && tag) tag.remove();
      if (mine) yearsBox.insertBefore(cards[i], yearsBox.firstChild);
    }
    var bar = document.getElementById('yearBar');
    if (bar) {
      bar.hidden = false;
      document.getElementById('yearBarTxt').textContent = my ? 'فرقتك: ' + yearName(my) : 'ما اخترتش فرقتك لسه.';
      document.getElementById('yearChange').textContent = my ? 'غيّرها' : 'اختار فرقتك';
    }
    if (typeof renderFavs === 'function') renderFavs();
  };
  var closePicker = function () { var d = document.getElementById('yearPicker'); if (d) d.remove(); };
  var openPicker = function () {
    if (document.getElementById('yearPicker')) return;
    var w = document.createElement('div');
    w.id = 'yearPicker'; w.className = 'year-picker'; w.setAttribute('role', 'dialog'); w.setAttribute('aria-modal', 'true'); w.setAttribute('aria-labelledby', 'ypTitle');
    var cur = getYear();
    w.innerHTML = '<div class="yp-card"><h2 id="ypTitle">انت في الفرقة الكام؟</h2><p>هنفتحلك فرقتك الأول. الاختيار بيتحفظ على جهازك بس، ومش بيتبعت لأي مكان.</p><div class="yp-opts">' +
      YEARS.map(function (y) { return '<button type="button" class="yp-opt' + (cur === y[0] ? ' on' : '') + '" data-y="' + y[0] + '">' + y[1] + '</button>'; }).join('') +
      '</div><button type="button" class="yp-skip">مش دلوقتي</button></div>';
    document.body.appendChild(w);
    w.addEventListener('click', function (e) {
      var o = e.target.closest ? e.target.closest('.yp-opt') : null;
      if (o) { setYear(o.getAttribute('data-y')); closePicker(); applyYear(); return; }
      if ((e.target.closest && e.target.closest('.yp-skip')) || e.target === w) {
        try { if (!getYear()) localStorage.setItem(YEAR_SKIP, '1'); } catch (er) {}
        closePicker(); applyYear();
      }
    });
    document.addEventListener('keydown', function esc(e) { if (e.key === 'Escape') { closePicker(); document.removeEventListener('keydown', esc); } });
    var first = w.querySelector('.yp-opt'); if (first) first.focus();
  };
  if (yearsBox) {
    var yc = document.getElementById('yearChange');
    if (yc) yc.addEventListener('click', openPicker);
    var skipped = false;
    try { skipped = !!localStorage.getItem(YEAR_SKIP); } catch (e) {}
    if (!getYear() && !skipped) openPicker();
  }

  /* --- مفضلة الملفات: نجمة على كل ملف، محفوظة على الجهاز بس --- */
  var FF_KEY = 'zmp:favfiles';
  var ffiles = [];
  try { ffiles = JSON.parse(localStorage.getItem(FF_KEY) || '[]') || []; } catch (e) { ffiles = []; }
  if (!Array.isArray(ffiles)) ffiles = [];
  var saveFF = function () { try { localStorage.setItem(FF_KEY, JSON.stringify(ffiles)); } catch (e) {} };
  var ffIndex = function (id) { for (var i = 0; i < ffiles.length; i++) if (ffiles[i].id === id) return i; return -1; };
  var ffStar = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8-5.4 2.8 1-6L3.2 9.6l6.1-.9L12 3.2Z"/></svg>';
  var ctxEl = document.getElementById('zmpCtx');
  var paintFF = function () {
    var els = document.querySelectorAll('.fav-file');
    for (var i = 0; i < els.length; i++) {
      var on = ffIndex(els[i].getAttribute('data-ff')) > -1;
      els[i].classList.toggle('on', on);
      els[i].setAttribute('aria-pressed', on ? 'true' : 'false');
    }
    var cnt = document.getElementById('favFilesCount');
    if (cnt) cnt.textContent = ffiles.length ? ffiles.length + ' ملف في المفضلة' : 'الملفات اللي تحط عليها نجمة بتتجمع هنا';
  };
  if (ctxEl) {
    var ffRows = document.querySelectorAll('a.link-row[data-preview^="drive:"]');
    for (var ffR = 0; ffR < ffRows.length; ffR++) {
      var ffId = ffRows[ffR].getAttribute('data-preview').slice(6);
      var ffStarEl = document.createElement('span');
      ffStarEl.className = 'fav-file'; ffStarEl.setAttribute('role', 'button'); ffStarEl.setAttribute('tabindex', '0');
      ffStarEl.setAttribute('data-ff', ffId); ffStarEl.setAttribute('aria-label', 'ضيف الملف للمفضلة'); ffStarEl.title = 'ضيف للمفضلة';
      ffStarEl.innerHTML = ffStar;
      var ffGo = ffRows[ffR].querySelector('.go');
      ffRows[ffR].insertBefore(ffStarEl, ffGo);
    }
  }
  var toggleFF = function (el) {
    var id = el.getAttribute('data-ff');
    var at = ffIndex(id);
    if (at > -1) { ffiles.splice(at, 1); }
    else {
      var row = el.closest('a.link-row');
      var nm = row ? (row.getAttribute('data-title') || '') : '';
      ffiles.push({ id: id, n: nm, s: ctxEl ? ctxEl.getAttribute('data-subject') : '', p: ctxEl ? ctxEl.getAttribute('data-page') : '' });
    }
    saveFF();
    paintFF();
    renderFFPage();
  };
  document.addEventListener('click', function (e) {
    var el = e.target.closest ? e.target.closest('.fav-file') : null;
    if (!el) return;
    e.preventDefault(); e.stopImmediatePropagation();
    toggleFF(el);
  });
  document.addEventListener('keydown', function (e) {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.classList && e.target.classList.contains('fav-file')) {
      e.preventDefault(); toggleFF(e.target);
    }
  });
  var renderFFPage = function () {
    var box = document.getElementById('favPage');
    if (!box) return;
    var empty = document.getElementById('favEmpty');
    var groups = [], map = {};
    var esc = function (x) { return String(x).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    ffiles.forEach(function (f) {
      var k = f.s || 'ملفات تانية';
      if (!map[k]) { map[k] = { name: k, items: [] }; groups.push(map[k]); }
      map[k].items.push(f);
    });
    var base = location.pathname.replace(/[^\/]*$/, '');
    box.innerHTML = groups.map(function (g) {
      return '<section class="fav-group"><h2>' + esc(g.name) + '</h2><div class="links">' + g.items.map(function (f) {
        var href = base + (f.p || 'index.html') + '#file=' + encodeURIComponent(f.id);
        return '<a class="link-row previewable" data-preview="drive:' + esc(f.id) + '" data-title="' + esc(f.n) + '" href="' + esc(href) + '">' +
          '<span class="ic"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5Z"/><path d="M14 3v5h5"/></svg></span>' +
          '<span class="txt"><b>' + esc(f.n.replace(/(\.(pdf|pptx?|ppsx|docx?|xlsx?|csv|mp4|mov|m4v|webm|mkv|avi|mp3|m4a|zip|rar|7z|png|jpe?g|gif|txt|rtf))+$/i, '')) + '</b><span>' + esc(g.name) + '</span></span>' +
          '<span class="fav-file on" role="button" tabindex="0" data-ff="' + esc(f.id) + '" aria-pressed="true" aria-label="شيل من المفضلة" title="شيل من المفضلة">' + ffStar + '</span>' +
          '<span class="go">افتح</span></a>';
      }).join('') + '</div></section>';
    }).join('');
    if (empty) empty.hidden = ffiles.length > 0;
  };
  paintFF();
  renderFFPage();

  /* --- موادي: نجمة على كل مادة، محفوظة في المتصفح بتاع الطالب --- */
  var FAV_KEY = 'zmp:favs';
  var favs = [];
  try { favs = JSON.parse(localStorage.getItem(FAV_KEY) || '[]') || []; } catch (e) { favs = []; }
  if (!Array.isArray(favs)) favs = [];
  var saveFavs = function () { try { localStorage.setItem(FAV_KEY, JSON.stringify(favs)); } catch (e) {} };
  var isFav = function (slug) { return favs.indexOf(slug) > -1; };
  var favIcon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m12 3.2 2.7 5.5 6.1.9-4.4 4.3 1 6-5.4-2.8-5.4 2.8 1-6L3.2 9.6l6.1-.9L12 3.2Z"/></svg>';
  var renderFavs = function () {
    var list = document.getElementById('favList');
    var box = document.getElementById('mycourses');
    if (!list || !box) return;
    var idx = document.getElementById('courseIndex');
    var all = [];
    try { all = JSON.parse(idx ? idx.textContent : '[]'); } catch (e) { all = []; }
    var items = all.filter(function (c) { return isFav(c.s); });
    var my = getYear();
    if (my) items.sort(function (a, b) { return (b.yid === my) - (a.yid === my); });
    box.hidden = items.length === 0;
    list.innerHTML = items.map(function (c) {
      return '<div class="link-row fav-row">' +
        '<button class="fav-btn fav-btn-row on" type="button" data-fav="' + c.s + '" aria-pressed="true" aria-label="شيل ' + c.n + ' من موادي" title="شيل من موادي">' + favIcon + '</button>' +
        '<a class="txt" href="' + c.u + '"><b>' + c.n + '</b><span>' + c.y + ' · ' + c.t + '</span></a>' +
        '<a class="go" href="' + c.u + '">افتح</a></div>';
    }).join('');
  };
  var paintFavs = function () {
    var btns = document.querySelectorAll('[data-fav]');
    for (var i = 0; i < btns.length; i++) {
      var on = isFav(btns[i].getAttribute('data-fav'));
      btns[i].classList.toggle('on', on);
      btns[i].setAttribute('aria-pressed', on ? 'true' : 'false');
      var tx = btns[i].querySelector('.fav-txt');
      if (tx) tx.textContent = on ? 'في موادي' : 'ضيف لموادي';
    }
    renderFavs();
  };
  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('[data-fav]') : null;
    if (!btn) return;
    e.preventDefault();
    e.stopPropagation();
    var slug = btn.getAttribute('data-fav');
    var at = favs.indexOf(slug);
    if (at > -1) favs.splice(at, 1); else favs.push(slug);
    saveFavs();
    paintFavs();
  });
  paintFavs();
  applyYear();

  /* --- تمييز الترم الحالي في صفحة الفرقة --- */
  var termPills = document.querySelectorAll('.term-nav .pill');
  var termSections = document.querySelectorAll('[data-term-section]');
  if (termPills.length && termSections.length && 'IntersectionObserver' in window) {
    var termObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          var id = e.target.id;
          termPills.forEach(function (p) {
            p.classList.toggle('active', p.getAttribute('data-term') === id);
          });
        });
      },
      { rootMargin: '-120px 0px -60% 0px', threshold: 0 }
    );
    termSections.forEach(function (s) { termObserver.observe(s); });
  }

  /* --- تمييز القسم الحالي في صفحة المادة --- */
  var secLinks = document.querySelectorAll('.section-nav a');
  var blocks = document.querySelectorAll('.block');
  if (secLinks.length && blocks.length && 'IntersectionObserver' in window) {
    var secObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (e) {
          if (!e.isIntersecting) return;
          var id = e.target.id;
          secLinks.forEach(function (a) {
            a.classList.toggle('active', a.getAttribute('data-sec') === id);
          });
        });
      },
      { rootMargin: '-120px 0px -65% 0px', threshold: 0 }
    );
    blocks.forEach(function (b) { secObserver.observe(b); });
  }

  /* --- تشغيل فيديو يوتيوب عند الضغط على الكارت --- */
  document.querySelectorAll('.poster[data-yt]').forEach(function (poster) {
    poster.style.cursor = 'pointer';
    poster.addEventListener('click', function () {
      var id = poster.getAttribute('data-yt');
      if (!id) return;
      var frame = document.createElement('iframe');
      frame.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0';
      frame.title = 'فيديو';
      frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      frame.setAttribute('allowfullscreen', '');
      frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;z-index:2';
      poster.appendChild(frame);
    });
  });

  /* --- قوائم تشغيل يوتيوب: مشغل، قائمة فيديوهات، تقدّم المشاهدة (محفوظ في المتصفح) --- */
  var STORE = 'zmp:v1';
  var store = {};
  try { store = JSON.parse(localStorage.getItem(STORE) || '{}') || {}; } catch (e) { store = {}; } /* لو التخزين مش متاح العلامات بتشتغل في الذاكرة لحد ما الصفحة تتقفل */
  function save() { try { localStorage.setItem(STORE, JSON.stringify(store)); } catch (e) {} }
  function st(pid) { return store[pid] || (store[pid] = { done: {}, last: '' }); }

  var ytReady = null;
  function loadYT() {
    if (ytReady) return ytReady;
    ytReady = new Promise(function (resolve) {
      if (window.YT && window.YT.Player) return resolve();
      var prev = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = function () { if (prev) prev(); resolve(); };
      var s = document.createElement('script');
      s.src = 'https://www.youtube.com/iframe_api';
      s.async = true;
      document.head.appendChild(s);
    });
    return ytReady;
  }

  function refresh(card) {
    var poster = card.querySelector('.poster[data-ytlist]');
    var pid = poster.getAttribute('data-ytlist');
    var s = st(pid), cur = card.getAttribute('data-cur') || '';
    var items = card.querySelectorAll('.pl-list li');
    var total = items.length, n = 0;
    items.forEach(function (li) {
      var v = li.getAttribute('data-vid'), on = !!s.done[v];
      if (on) n++;
      li.classList.toggle('done', on);
      var c = li.querySelector('.pl-check');
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
      c.setAttribute('aria-label', on ? 'شيل علامة المشاهدة' : 'علّم الفيديو كمشاهَد');
      li.querySelector('.pl-item').classList.toggle('on', v === cur);
    });
    var prog = card.querySelector('.pl-prog');
    if (!prog || !total) return;
    var pct = Math.round((n / total) * 100);
    prog.querySelector('.pl-prog-l').textContent = 'خلصت ' + n + ' من ' + total + ' · ' + pct + '%';
    var bar = prog.querySelector('.pl-bar');
    bar.setAttribute('aria-valuenow', pct);
    bar.firstElementChild.style.width = pct + '%';
    prog.classList.toggle('full', n === total);
    var rb = prog.querySelector('.pl-resume');
    var hasLast = s.last && card.querySelector('.pl-list li[data-vid="' + s.last + '"]');
    rb.hidden = !hasLast;
  }

  function mark(card, vid, on) {
    var pid = card.querySelector('.poster[data-ytlist]').getAttribute('data-ytlist');
    var s = st(pid);
    if (on) s.done[vid] = 1; else delete s.done[vid];
    save();
    refresh(card);
  }

  function play(card, vid) {
    var poster = card.querySelector('.poster[data-ytlist]');
    var pid = poster.getAttribute('data-ytlist');
    var old = poster._pl;
    if (old) { clearInterval(old.timer); try { old.player.destroy(); } catch (e) {} poster._pl = null; }
    var holder = document.createElement('div');
    holder.className = 'pl-frame';
    poster.querySelectorAll('iframe,.pl-frame').forEach(function (x) { x.remove(); });
    poster.appendChild(holder);
    var state = { timer: null, player: null };
    poster._pl = state;
    function cur() {
      try { var d = state.player.getVideoData(); return d && d.video_id; } catch (e) { return ''; }
    }
    function tick() {
      var v = cur();
      if (!v) return;
      if (card.getAttribute('data-cur') !== v) {
        card.setAttribute('data-cur', v);
        if (card.querySelector('.pl-list li[data-vid="' + v + '"]')) { st(pid).last = v; save(); }
        refresh(card);
      }
      try {
        var d = state.player.getDuration(), t = state.player.getCurrentTime();
        if (d > 0 && t / d >= 0.9 && !st(pid).done[v] && card.querySelector('.pl-list li[data-vid="' + v + '"]')) mark(card, v, true);
      } catch (e) {}
    }
    loadYT().then(function () {
      var vars = { autoplay: 1, rel: 0, playsinline: 1, enablejsapi: 1, origin: location.origin };
      var opts = {
        host: 'https://www.youtube-nocookie.com',
        width: '100%', height: '100%',
        playerVars: vars,
        events: {
          onReady: function (e) { tick(); },
          onStateChange: function (e) {
            if (e.data === 1) {
              clearInterval(state.timer);
              tick();
              state.timer = setInterval(tick, 1000);
            } else {
              clearInterval(state.timer);
              tick();
              if (e.data === 0) {
                var v = cur();
                if (v && card.querySelector('.pl-list li[data-vid="' + v + '"]')) mark(card, v, true);
              }
            }
          }
        }
      };
      if (vid) { opts.videoId = vid; vars.list = pid; vars.listType = 'playlist'; }
      else { vars.list = pid; vars.listType = 'playlist'; }
      state.player = new YT.Player(holder, opts);
      holder.id = holder.id || '';
      var f = poster.querySelector('iframe');
      if (f) { f.title = poster.getAttribute('data-title') || 'قائمة تشغيل'; f.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;z-index:2'; }
    });
    if (vid) { card.setAttribute('data-cur', vid); var q = st(pid); q.last = vid; save(); refresh(card); }
  }

  /* تفويض أحداث: شغال حتى لو العناصر اتبنت بعد التحميل، ومن غير ما نربط مستمع بكل زرار */
  function cardOf(el) { return el.closest ? el.closest('.video-card') : null; }
  function posterOf(card) { return card && card.querySelector('.poster[data-ytlist]'); }
  document.addEventListener('click', function (e) {
    var t = e.target; if (!t || !t.closest) return;
    var el;
    if ((el = t.closest('.pl-check'))) {
      var li = el.closest('li'), card = cardOf(el), p = posterOf(card);
      if (li && p) mark(card, li.getAttribute('data-vid'), !st(p.getAttribute('data-ytlist')).done[li.getAttribute('data-vid')]);
      return;
    }
    if ((el = t.closest('.pl-item'))) {
      var card2 = cardOf(el), p2 = posterOf(card2);
      if (card2 && p2) { play(card2, el.getAttribute('data-vid')); p2.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
      return;
    }
    if ((el = t.closest('.pl-resume'))) {
      var card3 = cardOf(el), p3 = posterOf(card3);
      var l = p3 && st(p3.getAttribute('data-ytlist')).last;
      if (l) { play(card3, l); p3.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); }
      return;
    }
    if ((el = t.closest('.pl-toggle'))) {
      var panel = document.getElementById(el.getAttribute('aria-controls'));
      var open = el.getAttribute('aria-expanded') === 'true';
      el.setAttribute('aria-expanded', open ? 'false' : 'true');
      if (panel) panel.hidden = open;
      return;
    }
    if ((el = t.closest('.poster[data-ytlist]'))) {
      if (!el._pl) play(cardOf(el), null);
    }
  });
  document.querySelectorAll('.poster[data-ytlist]').forEach(function (p) { p.style.cursor = 'pointer'; });
  document.querySelectorAll('.video-card').forEach(function (card) { if (posterOf(card)) refresh(card); });

  /* --- نسخ لينك المادة --- */
  /* شارك المادة: شيت المشاركة الأصلية لو موجودة، ولو مش موجودة أو فشلت أو رمت خطأ بننسخ اللينك،
     ولو النسخ نفسه فشل بنعرض اللينك للطالب. مفيش حالة بتعدي من غير أي رد فعل. */
  var shareBtn = document.getElementById('sharePage');
  if (shareBtn) {
    var shareOrig = shareBtn.innerHTML;
    var shareSay = function (txt) {
      shareBtn.innerHTML = shareOrig.replace('شارك المادة', txt);
      clearTimeout(shareBtn._t);
      shareBtn._t = setTimeout(function () { shareBtn.innerHTML = shareOrig; }, 2200);
    };
    var legacyCopy = function (url) {
      try {
        var ta = document.createElement('textarea');
        ta.value = url;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.top = '-1000px';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        ta.setSelectionRange(0, ta.value.length);
        var ok = document.execCommand('copy');
        document.body.removeChild(ta);
        return !!ok;
      } catch (e) { return false; }
    };
    var copyLink = function (url, ok, fail) {
      var withLegacy = function () { legacyCopy(url) ? ok() : fail(); };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(ok, withLegacy);
        return;
      }
      withLegacy();
    };
    shareBtn.addEventListener('click', function () {
      var url = location.href.split('#')[0];
      var title = shareBtn.getAttribute('data-share-title') || document.title;
      var copied = function () { shareSay('اتنسخ اللينك'); };
      var failed = function () {
        shareSay('اللينك في الرسالة');
        try { window.prompt('انسخ اللينك:', url); } catch (e) {}
      };
      var fallback = function () { copyLink(url, copied, failed); };
      if (navigator.share) {
        var p = null;
        try { p = navigator.share({ title: title, text: title, url: url }); } catch (e) { p = null; }
        if (p && typeof p.then === 'function') {
          p.then(function () { shareSay('تمت المشاركة'); }, function (err) {
            if (err && err.name === 'AbortError') return; // المستخدم قفل الشيت بنفسه
            fallback();
          });
          return;
        }
      }
      fallback();
    });
  }

  var copyBtn = document.getElementById('copyLink');
  if (copyBtn) {
    copyBtn.addEventListener('click', function () {
      var rel = copyBtn.getAttribute('data-copy');
      var url = new URL(rel, location.href).href;
      var done = function () {
        var old = copyBtn.innerHTML;
        copyBtn.innerHTML = copyBtn.innerHTML.replace('انسخ اللينك', 'اتنسخ');
        setTimeout(function () { copyBtn.innerHTML = old; }, 1600);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(url).then(done, done);
      } else {
        var ta = document.createElement('textarea');
        ta.value = url;
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
        done();
      }
    });
  }

  /* --- البحث: فهرس ثابت يتحمّل مرة واحدة، تطبيع عربي، نتايج مقسّمة بالنوع --- */
  var input = document.getElementById('searchInput');
  var results = document.getElementById('searchResults');
  if (input && results) {
    var KINDS = [
      [6, 'الدكاترة'], [0, 'المواد'], [3, 'قوائم التشغيل'], [4, 'الفولدرات والدكاترة'], [5, 'الملفات'], [1, 'خيارات المواد الاختيارية'], [2, 'الفرق']
    ];
    var LIMIT = 6;
    var rows = null, expanded = {};
    var norm = function (s) {
      return String(s || '')
        .replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, '')
        .replace(/[أإآٱ]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ة/g, 'ه')
        .replace(/ؤ/g, 'و')
        .replace(/ئ/g, 'ي')
        .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 1632); })
        .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 1776); })
        .toLowerCase()
        .replace(/\s+/g, ' ')
        .trim();
    };
    var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
    var qs = /[?&]q=([^&]*)/.exec(location.search);
    if (qs) { try { input.value = decodeURIComponent(qs[1].replace(/\+/g, ' ')); } catch (e) {} }
    results.innerHTML = '<div class="empty">بيحمّل الفهرس…</div>';
    fetch('search-index.json')
      .then(function (r) { return r.json(); })
      .then(function (d) {
        rows = d.items.map(function (r) { return { k: r[0], t: r[1], c: r[2], u: r[3], nt: norm(r[1]), nc: norm(r[2]) }; });
        render();
      })
      .catch(function () { results.innerHTML = '<div class="empty">الفهرس مش متاح دلوقتي. افتح الصفحة مرة وانت متصل بالنت وبعدين هتشتغل أوفلاين.</div>'; });

    function score(it, toks) {
      var s = 0;
      for (var i = 0; i < toks.length; i++) {
        var k = toks[i], p = it.nt.indexOf(k);
        if (p === -1) {
          if (it.nc.indexOf(k) === -1) return -1;
          s += 1;
        } else {
          s += p === 0 ? 6 : it.nt.charAt(p - 1) === ' ' ? 4 : 2;
        }
      }
      if (it.nt === toks.join(' ')) s += 8;
      return s;
    }

    function row(it) {
      return '<a class="result-row" href="' + esc(it.u) + '"><span><b>' + esc(it.t) + '</b>' +
        (it.c ? '<span class="path">' + esc(it.c) + '</span>' : '') + '</span></a>';
    }

    function render() {
      if (!rows) return;
      var q = norm(input.value);
      if (!q) {
        results.innerHTML = '<div class="empty">اكتب اسم مادة، دكتور، ملف، أو قائمة تشغيل. مش لازم الكلمة كاملة.</div>';
        return;
      }
      var toks = q.split(' ');
      var found = {};
      rows.forEach(function (it) {
        var s = score(it, toks);
        if (s < 0) return;
        (found[it.k] = found[it.k] || []).push({ s: s, it: it });
      });
      var html = '', any = false;
      KINDS.forEach(function (g) {
        var list = found[g[0]];
        if (!list) return;
        any = true;
        list.sort(function (a, b) { return b.s - a.s || a.it.t.length - b.it.t.length; });
        var open = expanded[g[0]];
        var shown = open ? list.slice(0, 200) : list.slice(0, LIMIT);
        html += '<section class="res-group"><h3>' + g[1] + ' <span class="cnt">' + list.length + '</span></h3>' +
          shown.map(function (x) { return row(x.it); }).join('') +
          (list.length > LIMIT && !open ? '<button type="button" class="res-more" data-k="' + g[0] + '">عرض كل النتايج (' + list.length + ')</button>' : '') +
          '</section>';
      });
      results.innerHTML = any ? html : '<div class="empty">مفيش نتيجة. جرّب كلمة أقصر أو بحروف تانية.</div>';
    }

    var timer = null;
    input.addEventListener('input', function () {
      expanded = {};
      clearTimeout(timer);
      timer = setTimeout(render, 70);
    });
    results.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('.res-more');
      if (b) { expanded[b.getAttribute('data-k')] = true; render(); }
    });
  }
})();

/* عرض الملفات جوه الموقع: PDF وفيديو من درايف، ويوتيوب — بدل ما كل لمسة تروح درايف */
(function () {
  var modal = document.createElement('div');
  modal.className = 'preview-modal';
  modal.setAttribute('aria-hidden', 'true');
  modal.innerHTML =
    '<div class="pm-box" role="dialog" aria-modal="true">' +
    '<div class="pm-head">' +
    '<span class="pm-title"></span>' +
    '<span class="pm-actions"><a class="pm-dl" target="_blank" rel="noopener" download>تحميل</a><a class="pm-drive" target="_blank" rel="noopener">افتح في درايف</a>' +
    '<button class="pm-close" type="button" aria-label="إغلاق">&times;</button></span>' +
    '</div>' +
    '<div class="pm-body"></div>' +
    '</div>';
  document.body.appendChild(modal);

  var box = modal.querySelector('.pm-body');
  var title = modal.querySelector('.pm-title');
  var drive = modal.querySelector('.pm-drive');
  var dl = modal.querySelector('.pm-dl');

  function open(src, label, driveUrl, dlId) {
    box.innerHTML = '<iframe src="' + src + '" allow="autoplay; encrypted-media; fullscreen" allowfullscreen loading="eager" title="' + label + '"></iframe>';
    title.textContent = label || '';
    if (drive) { drive.href = '#'; drive.style.display = 'none'; }
    if (dl) {
      if (dlId) { dl.href = 'https://drive.google.com/uc?export=download&id=' + dlId; dl.style.display = ''; }
      else { dl.removeAttribute('href'); dl.style.display = 'none'; }
    }
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
  }

  function close() {
    modal.classList.remove('open');
    modal.setAttribute('aria-hidden', 'true');
    box.innerHTML = '';
    document.body.style.overflow = '';
  }

  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-preview]');
    if (el) {
      e.preventDefault();
      var val = el.getAttribute('data-preview') || '';
      var label = el.getAttribute('data-title') || '';
      var href = el.getAttribute('href') || '';
      if (val.indexOf('drive:') === 0) {
        open('https://drive.google.com/file/d/' + val.slice(6) + '/preview', label, href, val.slice(6));
      } else if (val.indexOf('yt:') === 0) {
        open('https://www.youtube-nocookie.com/embed/' + val.slice(3) + '?autoplay=1', label, href);
      }
      return;
    }
    if (e.target.closest('.pm-close') || e.target === modal) close();
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') close();
  });

  // لينك مباشر لملف: #file=<driveId>
  function fromHash() {
    var m = (location.hash || '').match(/^#file=([-\w]+)/);
    if (!m) return;
    var el = document.querySelector('[data-preview="drive:' + m[1] + '"]');
    var label = el ? el.getAttribute('data-title') : 'ملف';
    var href = el ? el.getAttribute('href') : '#';
    open('https://drive.google.com/file/d/' + m[1] + '/preview', label, href);
  }
  fromHash();
  window.addEventListener('hashchange', fromHash);

  // عدّاد زيارات لكل مادة — خدمة مجانية بدون كوكيز وبدون حساب.
  // لو الخدمة وقعت أو اتحجبت، الشريحة بتفضل مخفية والصفحة بتشتغل عادي.
  (function views() {
    var chip = document.getElementById('viewsChip');
    var num = document.getElementById('viewsNum');
    if (!chip || !num || !window.fetch) return;
    var key = chip.getAttribute('data-views');
    if (!key) return;
    var NS = 'zagazig-mech-power-v1';
    var seenKey = 'vseen:' + key;
    var first = false;
    try { first = !sessionStorage.getItem(seenKey); } catch (err) {}
    var url = 'https://abacus.jasoncameron.dev/' + (first ? 'hit' : 'get') + '/' + NS + '/' + encodeURIComponent(key);
    var opts = {};
    var timer = null;
    if (window.AbortController) {
      var ctl = new AbortController();
      opts.signal = ctl.signal;
      timer = setTimeout(function () { ctl.abort(); }, 4000);
    }
    fetch(url, opts)
      .then(function (r) { if (!r.ok) throw new Error('bad'); return r.json(); })
      .then(function (d) {
        var n = d && typeof d.value === 'number' ? d.value : 0;
        if (!n || n < 1) return;
        num.textContent = String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',') + ' زيارة';
        chip.hidden = false;
        if (first) { try { sessionStorage.setItem(seenKey, '1'); } catch (err) {} }
      })
      .catch(function () {})
      .then(function () { if (timer) clearTimeout(timer); });
  })();
})();

/* --- PWA: تسجيل الـ service worker + رسالة "في تحديث جديد" --- */
(function () {
  if (!('serviceWorker' in navigator)) return;
  var s = document.querySelector('script[src*="assets/js/site.js"]');
  if (!s) return;
  var base = s.getAttribute('src').split('assets/js/site.js')[0];
  var refreshing = false;
  function prompt(reg) {
    if (document.getElementById('updToast')) return;
    var d = document.createElement('div');
    d.id = 'updToast'; d.className = 'upd-toast'; d.setAttribute('role', 'status');
    d.innerHTML = '<span>في تحديث جديد</span><button type="button" class="upd-go">حدّث</button><button type="button" class="upd-x" aria-label="إغلاق">×</button>';
    document.body.appendChild(d);
    d.querySelector('.upd-go').onclick = function () { if (reg.waiting) reg.waiting.postMessage('SKIP_WAITING'); };
    d.querySelector('.upd-x').onclick = function () { d.remove(); };
  }
  navigator.serviceWorker.addEventListener('controllerchange', function () {
    if (refreshing) return; refreshing = true; location.reload();
  });
  window.addEventListener('load', function () {
    navigator.serviceWorker.register(base + 'sw.js').then(function (reg) {
      if (reg.waiting && navigator.serviceWorker.controller) prompt(reg);
      reg.addEventListener('updatefound', function () {
        var w = reg.installing;
        if (!w) return;
        w.addEventListener('statechange', function () {
          if (w.state === 'installed' && navigator.serviceWorker.controller) prompt(reg);
        });
      });
      setInterval(function () { reg.update().catch(function () {}); }, 3600000);
    }).catch(function () {});
  });
})();

/* آخر تحديث: بيتقرأ من data/last-sync.json (الصفحات نفسها مش بتتغير) */
(function(){
  var el=document.getElementById('last-sync'); if(!el) return;
  var sc=document.querySelector('script[src*="assets/js/site.js"]'); if(!sc) return;
  var base=sc.getAttribute('src').split('assets/js/site.js')[0];
  fetch(base+'data/last-sync.json?t='+Date.now(),{cache:'no-store'}).then(function(r){return r.json()}).then(function(d){
    if(d&&d.date) el.textContent=d.date;
  }).catch(function(){ el.textContent=''; el.parentNode.style.display='none'; });
})();

/* ===== بحث جوه صفحة المادة: بيدوّر في ملفات المادة دي بس ===== */
(function () {
  var input = document.getElementById('courseSearchInput');
  if (!input) return;
  var clearBtn = document.getElementById('courseSearchClear');
  var bar = document.getElementById('courseSearchBar');
  var countEl = document.getElementById('courseSearchCount');
  var emptyEl = document.getElementById('courseSearchEmpty');

  var norm = function (s) {
    return String(s || '')
      .replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و')
      .replace(/ئ/g, 'ي')
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 1632); })
      .replace(/[۰-۹]/g, function (d) { return String(d.charCodeAt(0) - 1776); })
      .toLowerCase()
      .replace(/\s+/g, ' ')
      .trim();
  };

  var items = [].slice.call(
    document.querySelectorAll('.block .link-row, .block .exam-row, .block .vid-card, .block .video-card, .block .chips-row .chip, .new-in-course .link-row')
  );
  if (!items.length) { if (input.parentNode) input.parentNode.style.display = 'none'; return; }
  var secs = [].slice.call(document.querySelectorAll('.block, .new-in-course'));

  items.forEach(function (el) {
    el.__csHay = norm(el.textContent);
    el.__csSec = el.closest ? el.closest('.block, .new-in-course') : null;
  });
  var total = items.length;

  function apply() {
    var q = norm(input.value);
    var toks = q ? q.split(' ').filter(Boolean) : [];
    var shown = 0;
    items.forEach(function (el) {
      var ok = true;
      for (var i = 0; i < toks.length; i++) {
        if (el.__csHay.indexOf(toks[i]) === -1) { ok = false; break; }
      }
      el.classList.toggle('cs-hide', !ok);
      if (ok) shown++;
    });
    secs.forEach(function (sec) {
      var its = items.filter(function (el) { return el.__csSec === sec; });
      var any = its.some(function (el) { return !el.classList.contains('cs-hide'); });
      sec.classList.toggle('cs-hide', its.length > 0 && !any);
    });
    var active = toks.length > 0;
    if (clearBtn) clearBtn.hidden = !active;
    if (bar) bar.hidden = !active;
    if (countEl) countEl.innerHTML = active ? '<b>' + shown + '</b> نتيجة من ' + total + ' في المادة' : '';
    if (emptyEl) emptyEl.hidden = !(active && shown === 0);
  }

  var t = null;
  input.addEventListener('input', function () {
    clearTimeout(t);
    t = setTimeout(apply, 120);
  });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { input.value = ''; apply(); }
  });
  if (clearBtn) clearBtn.addEventListener('click', function () { input.value = ''; input.focus(); apply(); });
  apply();
})();

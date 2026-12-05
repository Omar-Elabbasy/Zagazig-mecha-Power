/* تفاعلات بسيطة: القائمة، التنقل بين الأقسام، نسخ اللينك، والبحث */

(function () {
  'use strict';

  /* --- قائمة الموبايل --- */
  var header = document.getElementById('siteHeader');
  var toggle = document.getElementById('navToggle');
  if (header && toggle) {
    toggle.addEventListener('click', function () {
      header.classList.toggle('open');
    });
  }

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

  /* --- تشغيل قائمة تشغيل يوتيوب: الكارت يشغل من الأول، وزرار العنوان يفتح كل الفيديوهات --- */
  function ytPlay(poster, vid) {
    var list = poster.getAttribute('data-ytlist');
    if (!list) return;
    var src = vid
      ? 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(vid) + '?list=' + encodeURIComponent(list) + '&autoplay=1&rel=0&playsinline=1'
      : 'https://www.youtube-nocookie.com/embed/videoseries?list=' + encodeURIComponent(list) + '&autoplay=1&rel=0&playsinline=1';
    var frame = poster.querySelector('iframe');
    if (!frame) {
      frame = document.createElement('iframe');
      frame.title = poster.getAttribute('data-title') || 'قائمة تشغيل';
      frame.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture';
      frame.setAttribute('allowfullscreen', '');
      frame.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;z-index:2';
      poster.appendChild(frame);
    }
    frame.src = src;
  }
  document.querySelectorAll('.poster[data-ytlist]').forEach(function (poster) {
    poster.style.cursor = 'pointer';
    poster.addEventListener('click', function () {
      if (!poster.querySelector('iframe')) ytPlay(poster, null);
    });
  });
  document.querySelectorAll('.pl-toggle').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var panel = document.getElementById(btn.getAttribute('aria-controls'));
      var open = btn.getAttribute('aria-expanded') === 'true';
      btn.setAttribute('aria-expanded', open ? 'false' : 'true');
      if (panel) panel.hidden = open;
    });
  });
  document.querySelectorAll('.pl-item').forEach(function (item) {
    item.addEventListener('click', function () {
      var card = item.closest('.video-card');
      var poster = card && card.querySelector('.poster[data-ytlist]');
      if (!poster) return;
      card.querySelectorAll('.pl-item.on').forEach(function (x) { x.classList.remove('on'); });
      item.classList.add('on');
      ytPlay(poster, item.getAttribute('data-vid'));
      poster.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    });
  });

  /* --- نسخ لينك المادة --- */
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

  /* --- البحث --- */
  var input = document.getElementById('searchInput');
  var results = document.getElementById('searchResults');
  if (input && results) {
    var items = [];
    var norm = function (s) {
      return String(s || '')
        .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
        .replace(/[أإآا]/g, 'ا')
        .replace(/ى/g, 'ي')
        .replace(/ة/g, 'ه')
        .toLowerCase()
        .trim();
    };

    fetch('search-index.json')
      .then(function (r) { return r.json(); })
      .then(function (d) { items = d; render(''); })
      .catch(function () { results.innerHTML = '<div class="empty">البحث مش شغال على الملف ده محليًا.</div>'; });

    function render(q) {
      var nq = norm(q);
      var list = nq
        ? items.filter(function (it) {
            return norm(it.t + ' ' + (it.a || '') + ' ' + it.y + ' ' + it.tm + ' ' + (it.f || '')).indexOf(nq) !== -1;
          })
        : items.slice(0, 8);
      if (!list.length) {
        results.innerHTML = '<div class="empty">مفيش مادة بالاسم ده. جرّب كلمة أقصر.</div>';
        return;
      }
      results.innerHTML = list
        .slice(0, 30)
        .map(function (it) {
          return (
            '<a class="result-row" href="' + it.u + '">' +
            '<span><b>' + it.t + '</b>' + (it.y ? ' <span class="path">' + it.y + ' — ' + it.tm + '</span>' : '') +
              (input.value && it.f && norm(it.f).indexOf(norm(input.value)) !== -1
                ? ' <span class="path">· فيه: ' + it.f.split(' · ').filter(function (x) { return norm(x).indexOf(norm(input.value)) !== -1; }).slice(0, 2).join('، ') + '</span>'
                : '') + '</span>' +
            '<span class="kind">' + it.k + '</span></a>'
          );
        })
        .join('');
    }

    input.addEventListener('input', function () { render(input.value); });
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
    '<span class="pm-actions"><a class="pm-drive" target="_blank" rel="noopener">افتح في درايف</a>' +
    '<button class="pm-close" type="button" aria-label="إغلاق">&times;</button></span>' +
    '</div>' +
    '<div class="pm-body"></div>' +
    '</div>';
  document.body.appendChild(modal);

  var box = modal.querySelector('.pm-body');
  var title = modal.querySelector('.pm-title');
  var drive = modal.querySelector('.pm-drive');

  function open(src, label, driveUrl) {
    box.innerHTML = '<iframe src="' + src + '" allow="autoplay; encrypted-media; fullscreen" allowfullscreen loading="eager" title="' + label + '"></iframe>';
    title.textContent = label || '';
    drive.href = driveUrl || '#';
    drive.style.display = driveUrl ? '' : 'none';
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
        open('https://drive.google.com/file/d/' + val.slice(6) + '/preview', label, href);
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
    var href = el ? el.getAttribute('href') : 'https://drive.google.com/file/d/' + m[1] + '/view';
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

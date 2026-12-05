(function () {
  var root = document.getElementById('aud');
  if (!root) return;
  var data = JSON.parse(document.getElementById('audData').textContent);
  var base = root.getAttribute('data-base') || '';
  var el = document.getElementById('audEl');
  var player = root.querySelector('.aud-player');
  var items = root.querySelectorAll('.aud-item');
  var seek = document.getElementById('audSeek'), cur = document.getElementById('audCur'), dur = document.getElementById('audDur');
  var toggle = document.getElementById('audToggle'), rateBtn = document.getElementById('audRate');
  var now = document.getElementById('audNow'), text = document.getElementById('audText'), tr = document.getElementById('audTr');
  var rates = [1, 1.25, 1.5, 1.75, 2, 0.75], ri = 0, idx = -1, dragging = false;
  var canOgg = !!(el.canPlayType && el.canPlayType('audio/ogg; codecs=opus'));
  var KEY = 'zmp-audio-pos';
  var PLAY = toggle.innerHTML;
  var PAUSE = '<svg viewBox="0 0 24 24" width="22" height="22"><path d="M7 4h4v16H7zM13 4h4v16h-4z" fill="currentColor"/></svg>';
  function fmt(s) { if (!isFinite(s)) return '0:00'; s = Math.floor(s); return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2); }
  function save() { try { localStorage.setItem(KEY + '-' + location.pathname, JSON.stringify({ i: idx, t: el.currentTime })); } catch (e) {} }
  function load(i, autoplay, t0) {
    idx = i; var d = data[i];
    el.src = base + d.b + (canOgg ? '.ogg' : '.m4a');
    el.playbackRate = rates[ri];
    player.hidden = false;
    now.textContent = 'محاضرة ' + d.n + ': ' + d.t;
    text.innerHTML = ''; d.x.split(/\n\s*\n/).forEach(function (p) { var e = document.createElement('p'); e.textContent = p; text.appendChild(e); });
    items.forEach(function (b, k) { b.classList.toggle('on', k === i); });
    seek.value = 0; cur.textContent = '0:00'; dur.textContent = '0:00';
    if (t0) el.addEventListener('loadedmetadata', function f() { el.removeEventListener('loadedmetadata', f); el.currentTime = t0; });
    if (autoplay) el.play().catch(function () {});
    if ('mediaSession' in navigator) {
      try { navigator.mediaSession.metadata = new MediaMetadata({ title: 'محاضرة ' + d.n + ': ' + d.t, artist: 'مرجع ميكانيكا قوى الزقازيق' }); } catch (e) {}
    }
  }
  items.forEach(function (b) {
    b.addEventListener('click', function () {
      var i = +b.getAttribute('data-i');
      if (i === idx) { el.paused ? el.play() : el.pause(); } else load(i, true);
    });
  });
  toggle.addEventListener('click', function () { if (idx < 0) return load(0, true); el.paused ? el.play() : el.pause(); });
  document.getElementById('audBack').addEventListener('click', function () { el.currentTime = Math.max(0, el.currentTime - 10); });
  document.getElementById('audFwd').addEventListener('click', function () { el.currentTime = Math.min(el.duration || 1e9, el.currentTime + 10); });
  rateBtn.addEventListener('click', function () { ri = (ri + 1) % rates.length; el.playbackRate = rates[ri]; rateBtn.textContent = rates[ri] + 'x'; });
  el.addEventListener('play', function () { toggle.innerHTML = PAUSE; toggle.setAttribute('aria-label', 'إيقاف'); });
  el.addEventListener('pause', function () { toggle.innerHTML = PLAY; toggle.setAttribute('aria-label', 'تشغيل'); save(); });
  el.addEventListener('loadedmetadata', function () { dur.textContent = fmt(el.duration); });
  el.addEventListener('timeupdate', function () {
    cur.textContent = fmt(el.currentTime);
    if (!dragging && el.duration) seek.value = Math.round(el.currentTime / el.duration * 1000);
    if (Math.floor(el.currentTime) % 5 === 0) save();
  });
  seek.addEventListener('input', function () { dragging = true; if (el.duration) cur.textContent = fmt(seek.value / 1000 * el.duration); });
  seek.addEventListener('change', function () { if (el.duration) el.currentTime = seek.value / 1000 * el.duration; dragging = false; });
  el.addEventListener('ended', function () { if (idx + 1 < data.length) load(idx + 1, true); });
  try {
    var s = JSON.parse(localStorage.getItem(KEY + '-' + location.pathname) || 'null');
    if (s && s.i >= 0 && s.i < data.length && s.t > 3) { load(s.i, false, s.t); }
  } catch (e) {}
})();

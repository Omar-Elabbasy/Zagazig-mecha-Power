(function () {
  var root = document.getElementById('quiz');
  if (!root) return;
  var data = JSON.parse(document.getElementById('quizData').textContent);
  var Q = data.questions, i = 0, score = 0, answers = [];
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var shuffle = function (a) { a = a.slice(); for (var k = a.length - 1; k > 0; k--) { var j = Math.floor(Math.random() * (k + 1)); var t = a[k]; a[k] = a[j]; a[j] = t; } return a; };
  var LET = ['أ', 'ب', 'ج', 'د'];

  function start() { i = 0; score = 0; answers = []; show(); }

  function show() {
    var q = Q[i];
    var opts = shuffle(q.options);
    root.innerHTML =
      '<div class="qz-top"><span>سؤال ' + (i + 1) + ' من ' + Q.length + '</span><span class="qz-score">' + score + ' صح</span></div>' +
      '<div class="qz-bar"><i style="width:' + (i / Q.length * 100) + '%"></i></div>' +
      '<div class="qz-card"><div class="qz-src">' + esc(data.sourceLabel) + ' · مسألة ' + q.num + '</div>' +
      '<p class="qz-q" dir="ltr">' + esc(q.text) + '</p>' +
      '<div class="qz-ask">الإجابة (' + esc(q.unit) + ')</div>' +
      '<div class="qz-opts">' + opts.map(function (o, k) {
        return '<button type="button" class="qz-opt" data-ok="' + (o.ok ? 1 : 0) + '"><span class="qz-l">' + LET[k] + '</span><span class="qz-v" dir="ltr">' + esc(o.t) + '</span></button>';
      }).join('') + '</div>' +
      '<div class="qz-fb" hidden></div></div>';
    var done = false;
    root.querySelectorAll('.qz-opt').forEach(function (b) {
      b.addEventListener('click', function () {
        if (done) return; done = true;
        var ok = b.getAttribute('data-ok') === '1';
        if (ok) score++;
        answers.push(ok);
        root.querySelectorAll('.qz-opt').forEach(function (x) {
          x.disabled = true;
          if (x.getAttribute('data-ok') === '1') x.classList.add('right');
        });
        if (!ok) b.classList.add('wrong');
        var fb = root.querySelector('.qz-fb');
        fb.hidden = false;
        fb.innerHTML = '<b>' + (ok ? 'صح' : 'غلط. الصح ' + esc(q.answer) + ' ' + esc(q.unit)) + '</b>' +
          '<div class="qz-steps" dir="ltr">' + q.steps.map(function (s) { return '<div>' + esc(s) + '</div>'; }).join('') + '</div>' +
          '<button type="button" class="btn btn-primary qz-next">' + (i + 1 < Q.length ? 'السؤال اللي بعده' : 'شوف النتيجة') + '</button>';
        fb.querySelector('.qz-next').addEventListener('click', function () { i++; i < Q.length ? show() : finish(); });
        fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    });
  }

  function finish() {
    var pct = Math.round(score / Q.length * 100);
    root.innerHTML = '<div class="qz-card qz-res"><div class="qz-big" dir="ltr">' + score + ' / ' + Q.length + '</div><div class="qz-pct">' + pct + '%</div>' +
      '<p>' + (pct >= 85 ? 'ممتاز، إنت ماسك الجزء ده.' : pct >= 50 ? 'كويس. راجع المسائل اللي غلطت فيها في الشيت.' : 'محتاج تراجع الشيت تاني وبعدين جرّب.') + '</p>' +
      '<div class="qz-dots">' + answers.map(function (a, k) { return '<span class="' + (a ? 'ok' : 'no') + '">' + (k + 1) + '</span>'; }).join('') + '</div>' +
      '<div class="qz-actions"><button type="button" class="btn btn-primary" id="qzAgain">ابدأ من الأول</button>' +
      '<a class="btn btn-outline" href="' + esc(data.sheetHref) + '">افتح الشيت</a></div></div>';
    document.getElementById('qzAgain').addEventListener('click', start);
  }
  start();
})();

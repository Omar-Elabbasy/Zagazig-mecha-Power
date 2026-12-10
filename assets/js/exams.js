/* فلتر الورقة + البحث في صفحة أسئلة السنين (امتحانات سابقة) */
(function () {
  var list = document.getElementById('qList');
  if (!list) return;
  var cards = [].slice.call(list.querySelectorAll('.q-card'));
  var papers = [].slice.call(list.querySelectorAll('.q-paper'));
  var pills = [].slice.call(document.querySelectorAll('.q-filter .pill'));
  var input = document.getElementById('qSearch');
  var clearBtn = document.getElementById('qClear');
  var countEl = document.getElementById('qCount');
  var emptyEl = document.getElementById('qEmpty');
  var paper = 'all';

  var norm = function (s) {
    return String(s || '')
      .toLowerCase()
      .replace(/[\u064B-\u0652\u0670]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي')
      .replace(/ة/g, 'ه')
      .replace(/[ؤئ]/g, 'ء')
      .replace(/\s+/g, ' ');
  };

  cards.forEach(function (c) {
    c.setAttribute('data-s', norm(c.textContent));
  });

  function apply() {
    var q = norm(input.value.trim());
    var shown = 0;
    cards.forEach(function (c) {
      var okPaper = paper === 'all' || c.getAttribute('data-p') === paper;
      var okText = !q || (c.getAttribute('data-s') || '').indexOf(q) > -1;
      var show = okPaper && okText;
      c.classList.toggle('cs-hide', !show);
      if (show) shown++;
    });
    papers.forEach(function (p) {
      var any = p.querySelector('.q-card:not(.cs-hide)');
      p.classList.toggle('cs-hide', !any);
    });
    countEl.textContent = shown + ' سؤال';
    emptyEl.hidden = shown > 0;
    clearBtn.hidden = !input.value;
  }

  pills.forEach(function (b) {
    b.addEventListener('click', function () {
      paper = b.getAttribute('data-paper') || 'all';
      pills.forEach(function (x) {
        x.classList.toggle('active', x === b);
        x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
      });
      if (b.scrollIntoView) b.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      apply();
    });
  });
  input.addEventListener('input', apply);
  input.addEventListener('search', apply);
  clearBtn.addEventListener('click', function () {
    input.value = '';
    input.focus();
    apply();
  });
  apply();
})();

/* فلتر الترم في صفحات الفرق (امتحانات سابقة) */
(function () {
  var wrap = document.getElementById('termSections');
  if (!wrap) return;
  var secs = [].slice.call(wrap.querySelectorAll('section[data-term]'));
  var pills = [].slice.call(document.querySelectorAll('.q-filter .pill[data-term]'));
  if (!secs.length || !pills.length) return;
  function apply(term) {
    secs.forEach(function (s) {
      var t = s.getAttribute('data-term') || '';
      var show = term === 'all' || (t !== '' && t === term);
      s.classList.toggle('cs-hide', !show);
    });
  }
  pills.forEach(function (b) {
    b.addEventListener('click', function () {
      var term = b.getAttribute('data-term') || 'all';
      pills.forEach(function (x) {
        x.classList.toggle('active', x === b);
        x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
      });
      if (b.scrollIntoView) b.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      apply(term);
    });
  });
  apply('all');
})();

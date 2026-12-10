/* فلتر الورقة في صفحات أوراق الامتحانات المصوّرة */
(function () {
  var list = document.getElementById('qList');
  if (!list) return;
  var secs = [].slice.call(list.querySelectorAll('.q-paper[data-paper]'));
  var pills = [].slice.call(document.querySelectorAll('.q-filter .pill[data-paper]'));
  if (!secs.length || !pills.length) return;
  function apply(paper) {
    secs.forEach(function (s) {
      s.classList.toggle('cs-hide', paper !== 'all' && s.getAttribute('data-paper') !== paper);
    });
  }
  pills.forEach(function (b) {
    b.addEventListener('click', function () {
      var paper = b.getAttribute('data-paper') || 'all';
      pills.forEach(function (x) {
        x.classList.toggle('active', x === b);
        x.setAttribute('aria-pressed', x === b ? 'true' : 'false');
      });
      if (b.scrollIntoView) b.scrollIntoView({ inline: 'nearest', block: 'nearest' });
      apply(paper);
    });
  });
  apply('all');
})();

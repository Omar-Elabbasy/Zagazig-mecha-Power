/* فلتر الورقة والمقرر في صفحات أوراق الامتحانات المصوّرة */
(function () {
  var list = document.getElementById('qList');
  if (!list) return;
  var secs = [].slice.call(list.querySelectorAll('.q-paper[data-paper]'));
  var pills = [].slice.call(document.querySelectorAll('.q-filter .pill[data-paper]'));
  var coursePills = [].slice.call(document.querySelectorAll('.q-course-filter .pill[data-course]'));
  if (!secs.length || !pills.length) return;
  var course = 'all';
  var paper = 'all';
  var allPill = pills.filter(function (b) { return (b.getAttribute('data-paper') || '') === 'all'; })[0] || null;
  var allCount = allPill ? allPill.querySelector('.count') : null;
  function render() {
    var shown = 0;
    secs.forEach(function (s) {
      var c = s.getAttribute('data-course') || '';
      var inCourse = !(course !== 'all' && c && c !== course);
      var hidden = !inCourse || (paper !== 'all' && s.getAttribute('data-paper') !== paper);
      s.classList.toggle('cs-hide', hidden);
      if (inCourse) shown++;
      if (!hidden) {
        var imgs = s.querySelectorAll('img[loading="lazy"]');
        for (var i = 0; i < imgs.length; i++) imgs[i].setAttribute('loading', 'eager');
      }
    });
    if (allCount) allCount.textContent = String(shown);
    pills.forEach(function (b) {
      var c = b.getAttribute('data-course') || '';
      var outOfCourse = course !== 'all' && c && c !== course;
      var on = b.getAttribute('data-paper') === paper && !outOfCourse;
      b.classList.toggle('cs-hide', outOfCourse);
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    coursePills.forEach(function (b) {
      var on = (b.getAttribute('data-course') || 'all') === course;
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }
  pills.forEach(function (b) {
    b.addEventListener('click', function () {
      paper = b.getAttribute('data-paper') || 'all';
      render();
      if (b.scrollIntoView) b.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    });
  });
  coursePills.forEach(function (b) {
    b.addEventListener('click', function () {
      course = b.getAttribute('data-course') || 'all';
      paper = 'all';
      render();
    });
  });
  render();
})();

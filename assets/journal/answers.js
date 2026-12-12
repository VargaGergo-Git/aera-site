(() => {
  const box = document.querySelector('.find input');
  const topics = [...document.querySelectorAll('.topic')];
  const quickLinks = document.querySelectorAll('.topics a');
  const empty = document.querySelector('.answers [role=status]');
  const clean = s => s.normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/ß/g, 'ss');
  const answers = [...document.querySelectorAll('.answers details')];
  const contents = answers.map(d => clean(d.closest('.topic').querySelector('h3').textContent + ' ' + d.textContent));

  function filter() {
    const words = clean(box.value.trim()).split(/\s+/);
    answers.forEach((answer,i) => {
      answer.hidden = !words.every(word => contents[i].includes(word));
    });
    topics.forEach((topic,i) => {
      topic.hidden = !topic.querySelector('details:not([hidden])');
      quickLinks[i].hidden = topic.hidden;
    });
    empty.hidden = topics.some(t => !t.hidden);
    document.querySelector('.topics').hidden = !empty.hidden;
  }

  function showLinked() {
    const topic = document.getElementById(location.hash.slice(1));
    if (!topic || !topic.closest('.answers')) return;
    if (topic.closest('[hidden]')) {
      box.value = '';
      filter();
    }
    if (topic.tagName === 'DETAILS') topic.open = true;
    topic.scrollIntoView({behavior: 'instant', block: 'start'});
  }
  box.addEventListener('input', filter);
  for (const answer of answers) {
    answer.addEventListener('toggle', () => {
      if (!answer.open && location.hash !== '#' + answer.id) return;
      const next = new URL(location.href);
      next.hash = answer.open ? answer.id : '';
      history.replaceState(null,'',next);
    });
  }
  window.addEventListener('hashchange', showLinked);
  window.addEventListener('pageshow', () => {
    filter();
    showLinked();
  });
})();

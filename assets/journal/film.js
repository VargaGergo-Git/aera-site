(() => {
  const story = document.querySelector('#story');
  const pages = [...story.querySelectorAll('.moment')];
  const bars = [...story.querySelectorAll('.markers i')];
  const seek = story.querySelector('.markers input');
  const run = story.querySelector('.run');
  const transport = story.querySelector('.transport');
  const message = story.querySelector('#announcement');
  const counter = story.querySelector('.counter');
  const trail = story.querySelector('#summit-trail');
  const marker = story.querySelector('.hiker');
  const starts = [0];
  for (const page of pages) starts.push(starts.at(-1) + Number(page.dataset.seconds));
  const end = starts.at(-1);
  let current = -1, elapsed = 0, start, frame, animations = [], length;

  function display(seconds, announce = false) {
    elapsed = Math.max(0, Math.min(end, seconds));
    const index = Math.min(pages.length - 1, starts.findLastIndex(time => time <= elapsed));
    const page = pages[index];
    const local = elapsed - starts[index];
    const progress = local / (starts[index + 1] - starts[index]);
    if (index !== current) {
      current = index;
      for (const language of document.querySelectorAll('.language a')) language.hash = page.id;
      pages.forEach((item, i) => {
        item.inert = i !== index;
        item.classList.toggle('active', i === index);
        bars[i].classList.toggle('played', i < index);
        bars[i].classList.toggle('now', i === index);
      });
      if (pages[index+1]) pages[index+1].querySelector('img').loading = 'eager';
      animations = page.getAnimations({subtree:true});
      for (const animation of animations) animation.pause();
      if (announce || frame || location.hash === '#play') {
        history.replaceState(null, '', '#' + page.id);
        if (document.activeElement !== seek) message.textContent = page.querySelector('h2').textContent + ' ' + page.querySelector('p').textContent;
      }
    }
    const still = !local && (announce || !frame);
    for (const animation of animations) animation.currentTime = still ? 10000 : local * 1000;
    if (page.id === 'flyover') {
      length ||= trail.getTotalLength();
      const fraction = still || reduced.matches ? 1 : Math.min(1, progress * 1.08);
      const point = trail.getPointAtLength(length * fraction);
      marker.setAttribute('cx', point.x);
      marker.setAttribute('cy', point.y);
      page.style.setProperty('--travel', fraction);
    }
    transport.style.setProperty('--progress', progress);
    const second = Math.floor(elapsed);
    const clock = Math.floor(second/60) + ':' + String(second%60).padStart(2,'0');
    if (seek.valueAsNumber !== second || announce || !seek.hasAttribute('aria-valuetext')) {
      seek.value = second;
      seek.setAttribute('aria-valuetext',clock + ' · ' + page.querySelector('h2').textContent);
      counter.textContent = clock + ' / 1:00';
    }
  }

  function tick(time) {
    display((time-start)/1000);
    if (elapsed === end) return play(false);
    frame = requestAnimationFrame(tick);
  }
  function play(playing) {
    const finished = !playing && elapsed === end;
    const title = playing ? run.dataset.pause : finished ? run.dataset.replay : run.dataset.play;
    run.setAttribute('aria-label', title);
    run.querySelector('span').textContent = title;
    story.classList.toggle('running', playing);
    story.classList.toggle('finished', finished);
    cancelAnimationFrame(frame);
    frame = 0;
    if (playing) {
      if (elapsed === end) elapsed = 0;
      start = performance.now() - elapsed * 1000;
      frame = requestAnimationFrame(tick);
    }
  }
  function jump(index) {
    display(starts[(index + pages.length) % pages.length], true);
    play(false);
  }
  function restore() {
    const index = pages.findIndex(page => page.id === location.hash.slice(1));
    const autoplay = location.hash === '#play';
    display(starts[Math.max(index,0)]);
    play(autoplay);
  }

  transport.addEventListener('click', e => e.target.closest('button')?.focus({preventScroll:true}));
  run.addEventListener('click', () => play(!frame));
  story.querySelector('.back').onclick = () => jump(current-1);
  story.querySelector('.ahead').onclick = () => jump(current+1);
  seek.addEventListener('input', () => {
    display(seek.valueAsNumber, true);
    play(false);
  });
  story.addEventListener('keydown', e => {
    if (e.target === seek || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
    e.preventDefault();
    if (e.key === 'Home') jump(0);
    if (e.key === 'End') jump(pages.length-1);
    if (e.key === 'ArrowLeft') jump(current-1);
    if (e.key === 'ArrowRight') jump(current+1);
  });
  const canvas = story.querySelector('.moments');
  canvas.addEventListener('focusin', () => play(false));
  let touch;
  canvas.addEventListener('touchstart', e => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
  }, {passive:true});
  canvas.addEventListener('touchend', e => {
    if (!touch || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(46,Math.abs(dy)*1.5)) jump(current+(dx<0?1:-1));
    touch = null;
  }, {passive:true});
  addEventListener('hashchange',restore);
  document.addEventListener('visibilitychange', () => { if (document.hidden) play(false); });
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) play(false); }).observe(canvas);
  restore();
})();

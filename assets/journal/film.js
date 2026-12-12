(() => {
  const story = document.querySelector('#story');
  const pages = [...story.querySelectorAll('.moment')];
  const bars = story.querySelectorAll('.markers i');
  const seek = story.querySelector('.markers input');
  const run = story.querySelector('.run');
  const transport = story.querySelector('.transport');
  const message = story.querySelector('#announcement');
  let current = 0, progress = 0, start, frame;
  function show(index, updateURL = true) {
    current = (pages.length + index) % pages.length;
    story.classList.remove('held');
    progress = 0;
    start = performance.now();
    const page = pages[current];
    if (updateURL) history.replaceState(null,'','#' + page.id);
    for (const language of document.querySelectorAll('.language a')) language.hash = page.id;
    pages.forEach((item,i) => {
      item.inert = current !== i;
      item.classList.toggle('active', i === current);
      bars[i].classList.toggle('played',i < current);
      bars[i].classList.toggle('now',current === i);
    });
    const label = (current+1) + ' / ' + pages.length;
    story.querySelector('.counter').textContent = label;
    const title = label + ' · ' + page.querySelector('h2').textContent;
    seek.value = current + 1;
    seek.setAttribute('aria-valuetext',title);
    if (updateURL && !frame && document.activeElement !== seek) message.textContent = title + ' ' + page.querySelector('p').textContent;
    transport.style.removeProperty('--progress');
  }
  function toggle(playing) {
    const title = playing ? run.dataset.pause : run.dataset.play;
    run.setAttribute('aria-label',title);
    run.querySelector('span').textContent = title;
    story.classList.toggle('running',playing);
    story.classList.toggle('held',!playing);
    cancelAnimationFrame(frame);
    frame = 0;
    if (playing) {
      if (progress === 1) show(0);
      start = performance.now() - progress * duration();
      frame = requestAnimationFrame(advance);
    }
  }
  function duration() {
    return Number(pages[current].dataset.seconds)*1000;
  }
  function advance(time) {
    progress = Math.max(0, Math.min(1,(time-start)/duration()));
    transport.style.setProperty('--progress',progress);
    if (progress >= 1) {
      if (current === pages.length-1) return toggle(false);
      show(current+1);
    }
    frame = requestAnimationFrame(advance);
  }
  function jump(index) {
    if (frame) toggle(false);
    show(index);
  }
  function restore() {
    const index = pages.findIndex(page => page.id === location.hash.slice(1));
    if (frame) toggle(false);
    show(Math.max(0,index),false);
  }
  run.addEventListener('click',() => toggle(!frame));
  story.querySelector('.back').onclick = () => jump(current-1);
  story.querySelector('.ahead').onclick = () => jump(current+1);
  seek.addEventListener('input',() => jump(Number(seek.value) - 1));
  story.addEventListener('keydown',e => {
    if (e.target === seek || e.altKey || e.ctrlKey || e.metaKey) return;
    if (!['ArrowLeft','ArrowRight','Home','End'].includes(e.key)) return;
    e.preventDefault();
    if (e.key === 'Home') jump(0);
    if (e.key === 'End') jump(pages.length - 1);
    if (e.key === 'ArrowLeft') jump(current-1);
    if (e.key === 'ArrowRight') jump(current+1);
  });
  const canvas = story.querySelector('.moments');
  canvas.addEventListener('focusin',() => { if (frame) toggle(false); });
  let touch;
  canvas.addEventListener('touchstart',e => {
    touch = e.touches.length === 1 ? e.touches[0] : null;
  },{passive:true});
  canvas.addEventListener('touchend',e => {
    if (!touch || e.touches.length) return;
    const dx = e.changedTouches[0].clientX - touch.clientX;
    const dy = e.changedTouches[0].clientY - touch.clientY;
    if (Math.abs(dx) > Math.max(46,Math.abs(dy)*1.5)) jump(current+(dx<0?1:-1));
    touch = null;
  },{passive:true});
  addEventListener('hashchange',restore);
  document.addEventListener('visibilitychange',() => { if (document.hidden && frame) toggle(false); });
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting && frame) toggle(false); }).observe(transport);
  restore();
})();

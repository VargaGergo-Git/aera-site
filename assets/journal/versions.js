(() => {
  const versions = [...document.querySelectorAll('.release')];
  const rail = document.querySelector('.rail .column');
  const links = [...rail.querySelectorAll('a')];
  const input = document.querySelector('#releases input');
  const empty = document.getElementById('empty');
  const count = document.getElementById('found');
  const plain = text => text.toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/['’]/g,'');
  const words = versions.map(row => plain(row.textContent + ' ' + row.id.replaceAll('-','.')));
  const lists = versions.map(row => row.querySelector('.whole'));
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // On a phone every list starts closed, so a version stays one or two screens long.
  if (matchMedia('(max-width: 800px)').matches) lists.forEach(list => { if (list) list.open = false; });

  // Searching opens the full list of every version that matches, and puts them back afterwards.
  let resting = null;
  function find() {
    const terms = plain(input.value).trim().split(/\s+/).filter(Boolean);
    if (terms.length && !resting) resting = lists.map(list => list?.open);
    let shown = 0;
    for (const [i,row] of versions.entries()) {
      row.hidden = !terms.every(term => words[i].includes(term));
      links[i].hidden = row.hidden;
      if (!row.hidden) shown++;
      if (lists[i]) lists[i].open = terms.length ? !row.hidden : resting ? resting[i] : lists[i].open;
    }
    if (!terms.length) resting = null;
    empty.hidden = shown > 0;
    count.textContent = terms.length ? count.dataset.label + ' ' + shown : '';
    mark();
  }
  // The version on screen is the one marked in the row of versions.
  let now = null;
  function mark() {
    const line = innerHeight*.4;
    const i = versions.findIndex(row => !row.hidden && row.getBoundingClientRect().bottom > line);
    if (links[i] === now) return;
    now?.removeAttribute('aria-current');
    now = links[i];
    if (!now) return;
    now.setAttribute('aria-current','location');
    rail.scrollTo({left:now.offsetLeft - rail.clientWidth/2 + now.offsetWidth/2, behavior:calm ? 'auto' : 'smooth'});
  }
  let waiting = false;
  addEventListener('scroll',() => {
    if (waiting) return;
    waiting = true;
    requestAnimationFrame(() => { waiting = false; mark(); });
  },{passive:true});
  function arrive() {
    const target = document.getElementById(location.hash.slice(1));
    if (target?.classList.contains('release') && target.hidden) {
      input.value = '';
      find();
      target.scrollIntoView();
    }
  }
  input.addEventListener('input',find);
  empty.querySelector('button').addEventListener('click',() => {
    input.value = '';
    find();
    input.focus();
  });
  addEventListener('hashchange',arrive);
  addEventListener('pageshow',() => { find(); arrive(); });

  const seen = (items,act,threshold) => {
    const eye = new IntersectionObserver(rows => rows.forEach(row => act(row.target,row.isIntersecting)),{threshold});
    items.forEach(item => eye.observe(item));
  };
  seen(document.querySelectorAll('video[data-roll]'),(film,on) => {
    if (calm) return;
    if (on) film.play().catch(() => {});
    else film.pause();
  },.35);

  // The route in a painting is walked once, when its place comes into view.
  const places = [...document.querySelectorAll('.poster:has(.way)')];
  if (!calm) {
    places.forEach(place => place.classList.add('ahead'));
    seen(places,(place,on) => { if (on) place.classList.remove('ahead'); },.3);
  }

  // 3.2: a finger takes the route on one bank and sets it down on the other.
  const river = document.querySelector('figure.river');
  if (river && !calm) {
    const {near,far} = JSON.parse(river.dataset.banks);
    const lines = river.querySelectorAll('.casing,.line');
    const glass = river.querySelector('.glass'), zoom = river.querySelector('.zoom'), touch = river.querySelector('.touch');
    const ease = x => x < .5 ? 4*x*x*x : 1 - (2 - 2*x)**3/2;
    const mix = (a,b,x) => a + (b - a)*x;
    const middle = (near.length-1)/2;
    // The middle is held, so it leads; the ends stay on their bridges and follow last.
    const pose = (x,held) => {
      const at = near.map(([nx,ny],i) => {
        const late = Math.abs(i - middle)/middle*.42;
        const k = ease(Math.min(1,Math.max(0,(x - late)/(1 - .42))));
        return [mix(nx,far[i][0],k),mix(ny,far[i][1],k)];
      });
      const d = 'M' + at.map(p => p.map(v => v.toFixed(1)).join(' ')).join('L');
      lines.forEach(line => line.setAttribute('d',d));
      const [fx,fy] = at[middle];
      touch.setAttribute('transform',`translate(${fx} ${fy})`);
      glass.setAttribute('transform',`translate(${fx-225} ${mix(fy-150,fy+190,ease(x))}) scale(${.75+.25*held})`);
      zoom.setAttribute('transform',`scale(1.75) translate(${-fx} ${-fy})`);
      touch.style.opacity = glass.style.opacity = held;
    };
    let on = false, start = 0;
    const frame = now => {
      if (!on) return;
      const s = ((now - start)/1000) % 9;
      const x = s < 1.1 ? 0 : s < 4.1 ? (s-1.1)/3 : s < 7.6 ? 1 : 1 - Math.min(1,(s-7.6)/.9);
      pose(x,Math.min(1,Math.max(0,Math.min((s-.6)/.35,(7.6-s)/.35))));
      requestAnimationFrame(frame);
    };
    pose(0,0);
    seen([river],(_,yes) => {
      if (yes && !on) { on = true; start = performance.now(); requestAnimationFrame(frame); }
      else if (!yes) on = false;
    },.4);
  }
})();

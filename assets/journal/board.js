(() => {
  const byId = id => document.getElementById(id);
  const label = JSON.parse(byId('frCopy').textContent);
  const lang = document.documentElement.lang;
  const dialog = byId('compose');
  const form = byId('frNew');
  const title = form.elements.idea;
  const list = byId('frRows');
  const find = byId('frSearch');
  const blank = byId('frBlank');
  const call = async (path, body) => {
    if (window.FR_DEMO) return window.FR_DEMO(path, body);
    const response = await fetch((window.FR_API || '/api/requests') + path, body
      ? {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)}
      : {cache:'no-store'});
    if (!response.ok) throw response;
    return response.json();
  };
  let voter, votes = {}, posts = [], pending = false;
  const rows = new Map();
  const date = new Intl.DateTimeFormat(lang, {month:'short', day:'numeric', year:'numeric'});
  try {
    voter = localStorage.getItem('frVoter');
    votes = JSON.parse(localStorage.getItem('frVotes')) || {};
  } catch {}
  if (!voter) {
    voter = crypto.randomUUID?.() || String(Math.random()).slice(2) + Date.now();
    try { localStorage.setItem('frVoter', voter); } catch {}
  }
  function record(id, voted) {
    if (voted) votes[id] = 1;
    else delete votes[id];
    try { localStorage.setItem('frVotes', JSON.stringify(votes)); } catch {}
  }
  function openForm() {
    dialog.showModal();
    title.focus();
  }
  byId('suggest').onclick = openForm;
  byId('frCancel').onclick = () => dialog.close();
  dialog.addEventListener('cancel', e => { if (pending) e.preventDefault(); });
  function message(err) {
    return err.status === 429 ? label.limited : label.fail;
  }
  function empty(heading, text, action, fn) {
    blank.hidden = false;
    byId('frBlankTitle').textContent = heading;
    byId('frBlankText').textContent = text;
    byId('blankAction').textContent = action;
    byId('blankAction').onclick = fn;
  }
  function normalize(value) {
    return value.toLocaleLowerCase(lang).normalize('NFD').replace(/\p{M}/gu,'').trim();
  }
  function addPost(post) {
    const row = byId('request-row').content.firstElementChild.cloneNode(true);
    rows.set(post.id,row);
    const node = cls => row.querySelector('.' + cls);
    const topic = node('topic');
    const vote = node('vote');
    const thread = node('thread');
    const action = node('detail-action');
    const status = node('row-status');
    const time = row.querySelector('time');
    row.id = 'idea-' + post.id;
    row.dataset.id = post.id;
    row.dataset.state = post.status;
    topic.textContent = post.title;
    node('idea-text').textContent = post.details || '';
    node('state').textContent = label[post.status];
    time.dateTime = new Date(post.created).toISOString();
    time.textContent = date.format(post.created);
    thread.id = row.id + '-details';
    function expand(open) {
      thread.hidden = !open;
      row.classList.toggle('expanded', open);
      for (const b of [topic, action]) {
        b.setAttribute('aria-expanded', open);
        b.setAttribute('aria-controls', thread.id);
      }
    }
    expand(false);
    topic.onclick = () => expand(thread.hidden);
    action.onclick = () => {
      expand(thread.hidden);
      if (!thread.hidden) thread.querySelector('input').focus({preventScroll:true});
    };
    function updateVote() {
      const mine = !!votes[post.id];
      vote.setAttribute('aria-pressed',mine);
      vote.setAttribute('aria-label',(mine?label.voted:label.vote) + ', ' + post.title + ', ' + post.votes + (lang === 'ja' ? '' : ' ') + (post.votes === 1 ? label.singleVote : label.votes));
      vote.querySelector('strong').textContent = post.votes;
    }
    updateVote();
    vote.onclick = async () => {
      if (vote.disabled) return;
      vote.disabled = true;
      status.textContent = '';
      try {
        const response = await call('/vote',{id:post.id,voter});
        record(post.id,response.voted);
        post.votes = response.votes;
        updateVote();
        if (response.voted && !reduced.matches) {
          vote.querySelector('svg').animate([{transform:'translateY(0)'},{transform:'translateY(-5px)'},{transform:'none'}],{duration:380});
        }
      } catch (error) {
        status.textContent = message(error);
      } finally { vote.disabled = false; }
    };
    post.comments ||= [];
    function renderComments() {
      const count = post.comments.length;
      action.querySelector('span').textContent = count ? count+(lang==='ja'?'':' ')+(count===1?label.one:label.many) : label.add;
      node('replies').replaceChildren(...post.comments.map(c => {
        const p = document.createElement('p');
        p.textContent = c.text;
        return p;
      }));
    }
    renderComments();
    node('comment').onsubmit = async e => {
      e.preventDefault();
      const f = e.currentTarget;
      const field = f.elements.comment;
      const text = field.value.trim();
      if (text.length<2 || field.disabled) return field.focus();
      field.disabled = f.querySelector('button').disabled = true;
      status.textContent = '';
      try {
        post.comments.push(await call('/comment',{id:post.id,text}));
        f.reset();
        renderComments();
        status.textContent = label.thanksAdd;
      } catch (error) {
        status.textContent = message(error);
      } finally { field.disabled = f.querySelector('button').disabled = false; }
    };
    return row;
  }

  function show() {
    const q = normalize(find.value);
    const type = document.querySelector('[name=frSort]:checked').value;
    const age = p => p.votes / Math.pow(2+Math.max(0,Date.now()-p.created)/3600000,1.2);
    const matches = posts.filter(p => (type!=='shipped' || p.status==='done') &&
      normalize(p.title+' '+(p.details||'')).includes(q));
    matches.sort((a,b) => type==='new' ? b.created-a.created : type==='trending' ? age(b)-age(a) : b.votes-a.votes);
    byId('frTools').hidden = !posts.length;
    byId('frCount').textContent = posts.length ? matches.length : '';
    list.replaceChildren(...matches.map(p => rows.get(p.id) || addPost(p)));
    list.setAttribute('aria-busy','false');
    blank.hidden = true;
    if (matches.length) return;
    if (q) empty(label.nomatch,'',label.clear,() => { find.value=''; show(); find.focus(); });
    else if (type==='shipped') empty(label.noship,'',label.all,() => { byId('s1').checked=true; show(); });
    else empty(label.empty,label.prompt,label.newTitle,openForm);
  }
  async function load() {
    blank.hidden = true;
    list.setAttribute('aria-busy','true');
    list.textContent = label.loading;
    try {
      const result = await call('/posts');
      const ids = new Set(result.map(p => p.id));
      posts = result.filter(p => (p.lang || 'en')===lang).concat(posts.filter(p => !ids.has(p.id)));
      show();
    } catch {
      list.setAttribute('aria-busy','false');
      list.replaceChildren();
      empty(label.offline,'',label.retry,load);
    }
  }
  document.querySelectorAll('[name=frSort]').forEach(r => r.onchange=show);
  find.oninput = show;
  function reveal(id) {
    find.value = '';
    byId('s3').checked = true;
    show();
    const row = rows.get(id);
    const button = row.querySelector('.topic');
    if (button.getAttribute('aria-expanded')==='false') button.click();
    button.focus({preventScroll:true});
    row.scrollIntoView({block:'center',behavior:reduced.matches?'auto':'smooth'});
  }
  title.oninput = () => {
    const words = normalize(title.value).split(/[^\p{L}\d]+/u).filter(w => w.length>3);
    const matches = posts.map(p => ({p,hits:words.filter(w => normalize(p.title+' '+(p.details||'')).includes(w)).length}))
      .filter(item => item.hits).sort((a,b)=>b.hits-a.hits).slice(0,2);
    const similar = byId('frSim');
    similar.hidden = !matches.length;
    similar.textContent = label.similar;
    for (const {p} of matches) {
      const b = document.createElement('button');
      b.type='button';
      b.textContent = p.title;
      b.onclick = () => { dialog.close(); reveal(p.id); };
      similar.append(b);
    }
  };
  form.onsubmit = async e => {
    e.preventDefault();
    if (pending) return;
    const status = byId('frStatus');
    const name = title.value.trim();
    if (name.length<4) {
      status.textContent = label.short;
      title.focus();
      return;
    }
    status.textContent = '';
    pending = true;
    const payload = {title:name,details:form.elements.details.value.trim(),email:form.elements.email.value.trim(),lang,voter};
    const controls = dialog.querySelectorAll('input,textarea,button');
    controls.forEach(el => el.disabled = true);
    try {
      const post = await call('/posts',payload);
      record(post.id,true);
      posts.push(post);
      form.reset();
      byId('frSim').hidden = true;
      dialog.close();
      byId('frMsg').textContent = label.thanksSent;
      reveal(post.id);
    } catch (error) {
      status.textContent = message(error);
    } finally {
      controls.forEach(el => el.disabled = false);
      pending = false;
    }
  };
  load();
})();

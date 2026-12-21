import { prepare, legend, tone, bounds, limit, courses } from './course-model.mjs';
import { routeFeatures, breath } from './stroke.mjs';

const $ = selector => document.querySelector(selector);
const all = selector => [...document.querySelectorAll(selector)];
const words = JSON.parse($('#course-copy').textContent);
const t = name => words[name] || name;
const lang = document.documentElement.lang;
const local = obj => obj[lang] || obj.en;
const number = (v, decimals=0) => v.toLocaleString(lang, {minimumFractionDigits:decimals, maximumFractionDigits:decimals});
const km = m => number(m/1000,2)+' km';
const duration = minutes => ['hour','minute'].map((unit,i) => {
  const value = i ? minutes%60 : Math.floor(minutes/60);
  return value ? (lang==='en' ? value+(i?' m':' h') : value.toLocaleString(lang,{style:'unit',unit,unitDisplay:'short'})) : '';
}).join(' ').trim();
const root = document.documentElement;
const requested = new URLSearchParams(location.search).get('route');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const dark = () => root.dataset.theme==='dark';
const version = new URL(import.meta.url).search;
const file = name => new URL('./'+name+version,import.meta.url);
const icon = path => '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="'+path+'"/></svg>';
const left = icon('M15 5l-7 7 7 7'), right = icon('M9 5l7 7-7 7');
const wave = icon('M3 8q2 2 4.5 0t4.5 0 4.5 0 4.5 0M3 13q2 2 4.5 0t4.5 0 4.5 0 4.5 0M3 18q2 2 4.5 0t4.5 0 4.5 0 4.5 0');
const sight = icon('M3 20V4m1 1c6-5 10 5 17 0v10c-7 5-11-5-17 0');
const drop = icon('M12 2C10 6 5 11 5 15a7 7 0 0 0 14 0c0-4-5-9-7-13Z');
const nameOf = stop => stop.water ? t('Water stop') : local(stop.title);
const marks = {
  hike:icon('M15 4a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM12 8l-2 6 4 2 1 5M10 14l-2 4-3 3m7-13 3 4 4-2M20 7l-3 14M8 7l-2 6'),
  run:icon('M15.5 5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM6 10l3-3 4 1 3 4 3-1M13 8l-3 6 5 2 2 5M10 14l-2 4H4')
};
const pressed = (element,yes) => element.setAttribute('aria-pressed',String(yes));
const main = $('main');
const towns = ['Zermatt','New York','Budapest'];
$('.towns').innerHTML = towns.map((town,i)=>`<button data-index="${i}">${town}</button>`).join('');
$('.examples').innerHTML = `
<div class="journey">
  <div class="landscape">
    <div class="scene">
      <img class="ground" alt="" draggable="false">
      <canvas aria-hidden="true"></canvas>
      <div class="spots"></div>
      <div class="marker" hidden><span></span></div>
    </div>
    <div class="map-tools">
      <div class="maps glass" role="group" aria-label="${t('Map')}"><button>${t('Map')}</button><button>${t('Satellite')}</button></div>
      <button class="watch glass"></button>
    </div>
    <button class="whole glass" aria-label="${t('Whole route')}" hidden>${icon('M3 9V3h6m6 0h6v6m0 6v6h-6m-6 0H3v-6')}</button>
    <div class="course-credits">
      <a class="source" target="_blank" rel="noopener"></a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>
      <button type="button" aria-controls="credits" aria-haspopup="dialog" aria-label="${t('Map credits')}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M11 11h1v5h1M12 7.6v.2"/></svg></button>
    </div>
  </div>
  <section class="course-sheet">
    <div class="course-kind"><span></span><b></b><small></small></div>
    <h2 aria-live="polite"></h2>
    <dl>${['Distance','Time','Elevation'].map(str=>'<div><dt>'+t(str)+'</dt><dd></dd></div>').join('')}</dl>
    <div class="looks" role="group" aria-label="${t('Elevation')}">${['surface','grade','way'].map(look=>`<button data-look-at="${look}">${t(look[0].toUpperCase()+look.slice(1))}</button>`).join('')}</div>
    <div class="hill">
      <output for="metres"></output>
      <div class="plot">
        <svg class="profile" aria-hidden="true"></svg>
        <div class="ruler" hidden></div>
        <input id="metres" type="range" min="0" step="1" aria-label="${t('Distance')}">
      </div>
    </div>
    <div class="hills-key"></div>
    <div class="visit" role="group" aria-label="${t('Sights')}">
      <button class="to-place" aria-live="polite"></button>
      <button class="prior" aria-label="${t('Previous')}">${left}</button>
      <button class="following" aria-label="${t('Next')}">${right}</button>
    </div>
  </section>
</div>
<p class="unavailable" role="alert" hidden>${t('Unavailable')}</p>`;
$('.course-credits button').onclick = () => {
  if (playing) pause();
  $('#credits').showModal();
};
$('.skip').onclick = () => ($('.towns button[aria-pressed=true]') || $('.towns button')).focus();
const scene = $('.scene'), img = $('.ground'), ctx = $('.scene canvas').getContext('2d');
const ruler = $('.ruler'), slider = $('#metres'), plot = $('.plot'), marker = $('.marker');
let course, look='grade', focus, current, selected=0, satellite=true, playing=false;
let pos, width, height, visibleWidth, cam, segments, arrows, chartY, box, seq=0, shot=0;
let playFrame, cameraFrame;
const touchSelection = () => course.stops[selected];
const scale = point => [(point[0]-cam.x)*cam.size+width/2,(point[1]-cam.y)*cam.size+height/2];
const path = points => {
  const pen = new Path2D();
  for (const point of points) pen.lineTo(...scale(point));
  return pen;
};
const mapURL = id => file(id+'-'+(satellite?'satellite':dark()?'dark':'light')+'.webp').href;
async function backdrop(id) {
  const next = new Image();
  next.src = mapURL(id);
  await next.decode();
  return next.src;
}
function showMap(src) {
  img.src=src;
  const source=$('.source');
  const [credit,url]=!satellite
    ? ['OpenFreeMap','https://openfreemap.org/']
    : new URL(src).pathname.endsWith('zermatt-five-lakes-satellite.webp')
      ? ['©swisstopo','https://www.swisstopo.admin.ch/en/terms-of-use-free-geodata-and-geoservices']
      : ['EOxCloudless','https://cloudless.eox.at/'];
  source.textContent=credit;
  source.href=url;
  all('.maps button').forEach((el,i)=>pressed(el,!!i===satellite));
}
async function layers() {
  const request = ++shot;
  try {
    const src = await backdrop(course.id);
    if(request!==shot)return;
    showMap(src);
    paint();
  } catch {
    if(request===shot) {
      satellite=new URL(img.src).pathname.endsWith('-satellite.webp');
      $('.unavailable').hidden=false;
    }
  }
}
function mapSize(points, zoom=false) {
  const [x0,y0,x1,y1] = bounds(points);
  const w = visibleWidth-60, h = height-122;
  const max = Math.min(w/box[0],h/box[1]);
  const size = Math.max(width,height,Math.min(w/(x1-x0),h/(y1-y0),max*(zoom?3.5:1)));
  const x = limit((x0+x1)/2+(width-visibleWidth)/(2*size),width/(2*size),1-width/(2*size));
  const offset = course.sport==='hike' && !zoom && visibleWidth<530 ? 42 : 20;
  const y = limit((y0+y1)/2-offset/size,height/(2*size),1-height/(2*size));
  return {x,y,size};
}
function camera(points=course.points,animate=true) {
  cancelAnimationFrame(cameraFrame);
  const end = mapSize(points,points!==course.points), from = cam;
  $('.whole').hidden = points===course.points;
  if (!animate || reduced.matches || !from) {cam=end;paint();return}
  const began=performance.now();
  function transition(now) {
    const f=1-(1-limit((now-began)/360,0,1))**3;
    for(const k of ['x','y','size']) cam[k]=from[k]+(end[k]-from[k])*f;
    paint();
    if(f<1) cameraFrame=requestAnimationFrame(transition);
  }
  cam={...from};
  cameraFrame=requestAnimationFrame(transition);
}
function stroke(p,color,w) {
  ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke(p);
}
function disc(x,y,r,fill,border,edge=2) {
  ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fillStyle=fill;ctx.fill();
  ctx.strokeStyle=border;ctx.lineWidth=edge;ctx.stroke();
}
function flag(point,finish) {
  const [x,y]=scale(point);
  disc(x,y,12,finish?'#202124':'#249852','#fff',2.4);
  ctx.fillStyle='white';ctx.fillRect(x-5,y-6,1.7,13);
  ctx.fillRect(x-4,y-6,10,7);
  if(finish) {
    ctx.fillStyle='#202124';
    for(let i=0;i<4;i++) ctx.fillRect(x-4+i*2.5,y-6+i%2*3.5,2.5,3.5);
  }
}
function paint() {
  const d=dark()||satellite;
  img.style.transform='translate('+(width/2-cam.x*cam.size)+'px,'+(height/2-cam.y*cam.size)+'px) scale('+cam.size/1000+')';
  ctx.clearRect(0,0,width,height);
  ctx.lineCap=ctx.lineJoin='round';
  const line=path(course.points);
  const w=limit(width/68,5.8,8.5)*breath(course.metres/(cam.size*course.mapSpan));
  if(focus)stroke(line,d?'#838893':'#a3a6ac',w*.66);
  else stroke(line,d?'#231b13':'#423321',w+1.9);
  for (const run of segments) {
    if(focus && !run.hot)continue;
    const piece=path(run.path);
    if(focus)stroke(piece,d?'#231b13':'#423321',w+1.9);
    stroke(piece,tone(run.key,d),w);
  }
  const placed=[];
  const pins=all('.spots button').sort((a,b)=>a.classList.contains('water')-b.classList.contains('water'));
  for(const el of pins) {
    const i=+el.dataset.i, [x,y]=scale(course.point(course.stops[i].at));
    const collision=placed.some(p=>Math.hypot(p[0]-x,p[1]-y)<31);
    el.hidden=collision||x<14||x>visibleWidth-14||y<75||y>height-17;
    if(!el.hidden) placed.push([x,y]);
    el.style.left=x+'px';el.style.top=y+'px';
  }
  for(const [point,finish] of [[course.points[0],false],[course.points.at(-1),true]]) {
    if(finish && course.shape==='loop')continue;
    const [x,y]=scale(point);
    if(placed.some(p=>Math.hypot(p[0]-x,p[1]-y)<28))continue;
    flag(point,finish);
    placed.push([x,y]);
  }
  for(const arrow of arrows) {
    if(focus && !segments.some(s=>s.hot && s.path.some(p=>Math.hypot(p[0]-arrow.at[0],p[1]-arrow.at[1])*cam.size<20))) continue;
    const [x,y]=scale(arrow.at);
    if(placed.some(p=>Math.hypot(p[0]-x,p[1]-y)<24))continue;
    ctx.save();ctx.translate(x,y);ctx.rotate(arrow.angle);
    disc(0,0,8,'#fff','#362415',1.45);
    stroke(new Path2D('M-3.6 0H3.5M.2 -3.4L3.6 0 .2 3.4'),'#362415',1.95);
    ctx.restore();
  }
  cursor();
}
function locate() {
  width=scene.clientWidth;height=scene.clientHeight;
  const rect=scene.getBoundingClientRect(), sheet=$('.course-sheet').getBoundingClientRect();
  visibleWidth=sheet.left>rect.left+1?sheet.left-rect.left:width;
  const ratio=Math.min(3,devicePixelRatio);
  ctx.canvas.width=width*ratio;ctx.canvas.height=height*ratio;ctx.scale(ratio,ratio);
  const [x,y,u,v]=bounds(course.points);
  box=[u-x,v-y];
  const base=mapSize(course.points);
  const mpp=course.metres/course.points.slice(1).reduce((sum,p,i)=>sum+base.size*Math.hypot(p[0]-course.points[i][0],p[1]-course.points[i][1]),0);
  arrows=routeFeatures(course.line,null,'plain',dark(),mpp).features
    .filter(f=>f.geometry.type==='Point')
    .map(f=>({at:course.project(f.geometry.coordinates),angle:f.properties.heading*Math.PI/180}));
  refresh(false);
}
function cursor() {
  const intro=pos==null && !focus && course.sport==='hike';
  marker.hidden=pos==null&&!intro;
  if(marker.hidden)return;
  const m=intro?touchSelection().at:pos;
  const [x,y]=scale(course.point(m));
  marker.style.left=x+'px';marker.style.top=y+'px';
  const label=marker.firstElementChild;
  const place=course.stops.find(s=>Math.abs(m-s.at)<1);
  const text=place?nameOf(place):m===0?t('Start'):m===course.metres?t('Finish'):km(m);
  if(label.textContent!==text)label.textContent=text;
  marker.classList.toggle('intro',intro);
  const half=label.offsetWidth/2+9;
  const ceiling=$('.map-tools').offsetTop+$('.map-tools').offsetHeight;
  const below=y<ceiling+label.offsetHeight+22;
  marker.classList.toggle('below',below);
  label.style.setProperty('--shift',limit(x,half,visibleWidth-half)-x+'px');
}
function read() {
  const end=course.metres;
  const active=pos!=null;
  const m=active?pos:course.steepest?(course.steepest[1]+.05)*1000:0;
  const f=limit(m/end,0,1);
  const z=f*(course.profile.length-1), k=Math.floor(z);
  const interp=series=>series[k]+((series[k+1]??series[k])-series[k])*(z-k);
  const value=km(m)+' · '+number(interp(course.profile))+' m';
  const title=course.steepest?t('Steepest')+' '+number(Math.abs(course.steepest[0])*100)+'%':t('Elevation');
  $('.hill output').textContent=active?value:title;
  ruler.hidden=!active&&!course.steepest;
  ruler.style.left=f*100+'%';ruler.style.height=chartY(interp(course.curve))+'px';
  slider.value=m;slider.setAttribute('aria-valuetext',active?value:title);
  cursor();
}
function chart() {
  const svg=$('.profile'), w=plot.clientWidth, h=plot.clientHeight-28;
  const curve=course.curve, lo=Math.min(...curve), hi=Math.max(...curve), span=Math.max(40,hi-lo);
  const top=hi+.12*span,bottom=lo-.3*span;
  chartY=v=>2+(h-4)*(top-v)/(top-bottom);
  const x=m=>m/course.metres*w;
  const points=curve.map((v,i)=>(w*i/(curve.length-1)).toFixed(2)+' '+chartY(v).toFixed(2));
  const path='M'+points.join('L');
  const was=svg.querySelector('.bands');
  const fill=course[look].map(([a,b,key])=>`<rect x="${x(a)}" width="${x(b-a)+.35}" height="${h}" fill="${tone(key,dark())}" opacity="${focus && !focus.keys.includes(key) ? .22 : 1}"/>`).join('');
  const tall=chartY(lo)-chartY(hi)>17;
  const lines=[[chartY(hi),Math.max(...course.profile)]];
  if(tall)lines.push([chartY(lo),Math.min(...course.profile)]);
  const guides=lines.map(([y,v])=>`<path d="M0 ${y}h${w}" stroke-dasharray="2 3" opacity=".22"/><text x="${w+7}" y="${y+4}">${number(v)} m</text>`).join('');
  const step=course.metres>20000?10000:2000;
  let ticks='';
  for(let m=step;m<=course.metres;m+=step)ticks+=`<text x="${x(m)}" y="${h+23}" text-anchor="middle">${m/1000}${m+step>course.metres?' km':''}</text>`;
  const road=look==='surface'?course.way.filter(r=>r[2]==='Busy road').map(([a,b])=>
    `<rect x="${x(a)}" width="${x(b-a)}" height="4" y="${h-4}" fill="${tone('Busy road',dark())}"/>`).join(''):'';
  svg.innerHTML=`<defs><clipPath id="slope"><path d="${path} V${h} H0Z"/></clipPath>
    <linearGradient id="wash" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#fff" stop-opacity=".02"/><stop offset="1" stop-color="#fff" stop-opacity=".15"/></linearGradient></defs>
    <g class="bands" stroke="none" clip-path="url(#slope)">${fill}<rect width="100%" height="${h}" fill="url(#wash)"/></g>
    <g stroke-width="1">${guides}${ticks}</g><path d="${path}" stroke="#654014" stroke-width="4.7"/><path d="${path}" stroke="#f59c19" stroke-width="2.9"/>
    <g stroke="none">${road}</g>`;
  if(was && svg.dataset.look!==look && !reduced.matches && svg.dataset.route===course.id) {
    was.removeAttribute('class');
    svg.querySelector('.bands').after(was);
    was.animate({opacity:[1,0]},{duration:245,easing:'ease-out'}).onfinish=()=>was.remove();
  }
  svg.dataset.look=look;
  svg.dataset.route=course.id;
  read();
}
function keys() {
  const values=legend(course,look);
  const holder=$('.hills-key');
  const prev=[...holder.children].indexOf(document.activeElement);
  holder.replaceChildren();
  for(const item of values) {
    const button=document.createElement('button');
    const colors=item.keys.slice(0,3).map(key=>tone(key,dark()));
    if(item.bar)button.className='busy';
    const swatch=colors.length===1?colors[0]:'linear-gradient(90deg,'+colors.map((c,i)=>c+' '+i*100/colors.length+'% '+(i+1)*100/colors.length+'%').join(',')+')';
    const amount=item.bar||look==='grade'?(item.length<1000?number(Math.round(item.length/10)*10)+' m':number(item.length/1000,1)+' km'):number(100*item.length/course.metres)+'%';
    button.innerHTML=`<i style="background:${swatch}"></i><span>${t(item.name)} <small>${amount}</small></span>`;
    if(item.name==='Other')button.setAttribute('aria-label',item.keys.map(t).join(', ')+', '+amount);
    pressed(button,item.name===focus?.name);
    button.onclick=()=>{
      pos=null;pause();focus=focus?.name===item.name?null:item;refresh(true)
    };
    holder.append(button);
  }
  if(prev>=0)holder.children[prev]?.focus({preventScroll:true});
}
function refresh(animate) {
  const runs=focus?.bar?course.way:course[look];
  segments=runs.map(([a,b,key])=>({a,b,key,hot:focus?.keys.includes(key),path:course.segment(a,b)}));
  keys();
  const targets=segments.filter(r=>r.hot).flatMap(r=>r.path);
  camera(targets.length?targets:course.points,animate);
  chart();
}
function visit() {
  const here=touchSelection();
  const button=$('.to-place');
  button.innerHTML=(here.water?drop:course.sport==='hike'?wave:sight)+'<span></span><small></small>';
  button.querySelector('span').textContent=nameOf(here);
  button.querySelector('small').textContent=km(here.at)+'  ·  '+(selected+1)+' / '+course.stops.length;
  all('.spots button').forEach(el=>pressed(el,+el.dataset.i===selected));
}
function pick(index) {
  pause();
  selected=(index+course.stops.length)%course.stops.length;
  if(focus){focus=null;refresh(false)}
  pos=touchSelection().at;read();visit();watch();
  camera([course.point(pos)]);
}
function whole() {
  pos=null;pause();focus=null;refresh(true)
}
function watch() {
  const end=pos===course.metres;
  $('.watch').innerHTML=icon(playing?'M6 4h4v16H6zM14 4h4v16h-4z':'M6 3l14 9-14 9Z')+t(playing?'Pause':end?'Replay':'Play');
}
function pause() {
  cancelAnimationFrame(playFrame);playing=false;watch();
}
function play() {
  if(playing){pause();return}
  if(pos==null||pos>=course.metres){pos=0;selected=0;visit()}
  playing=true;focus=null;refresh(true);watch();
  let start,hold=0;
  function tick(now) {
    const dt=start?Math.min(now-start,60):0;start=now;
    if(now>=hold){
      const next=course.stops.find(s=>s.at>pos)?.at??course.metres;
      pos=Math.min(next,pos+dt*course.metres/22000);
      if(pos===next) {
        const i=course.stops.findIndex(s=>s.at===pos);
        if(i>=0){selected=i;visit();hold=now+1200}
      }
      read();
      if(pos===course.metres){pause();return}
    }
    playFrame=requestAnimationFrame(tick);
  }
  playFrame=requestAnimationFrame(tick);
}
function seek(m) {
  if(playing)pause();
  pos=limit(m,0,course.metres);
  const i=Math.max(0,course.stops.findLastIndex(s=>s.at<=pos));
  if(i!==selected){selected=i;visit()}
  if(focus||!$('.whole').hidden) {
    focus=null;refresh(false)
  }
  read();
}
slider.oninput=()=>seek(+slider.value);
slider.onchange=()=>watch();
slider.onkeydown=e=>{
  if(!['ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].includes(e.key))return;
  e.preventDefault();
  seek(+slider.value+(['ArrowLeft','ArrowDown'].includes(e.key)?-1:1)*(e.shiftKey?250:25));watch();
};
function onMap(event){
  const rect=scene.getBoundingClientRect();
  const x=event.clientX-rect.left,y=event.clientY-rect.top;
  let at=null,best=33;
  const distances=course.line.cumulative;
  for(let i=1;i<course.points.length;i++){
    const [a,b]=scale(course.points[i-1]),[c,d]=scale(course.points[i]);
    const dx=c-a,dy=d-b;
    const f=limit(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy||1),0,1);
    const dist=Math.hypot(a+dx*f-x,b+dy*f-y);
    if(dist<best){best=dist;at=distances[i-1]+f*(distances[i]-distances[i-1])}
  }
  if(at!=null){seek(at);watch()}
  else if(!$('.whole').hidden)whole()
}
scene.addEventListener('click',e=>{if(course&&!e.target.closest('button'))onMap(e)});
$('.prior').onclick=()=>pick(selected-1);
$('.following').onclick=()=>pick(selected+1);
$('.to-place').onclick=()=>pick(selected);
$('.whole').onclick=whole;
$('.watch').onclick=play;
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause()});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&course&&!$('.whole').hidden)whole()});
all('.maps button').forEach((el,i)=>el.onclick=()=>{
  satellite=!!i;$('.unavailable').hidden=true;layers();
});
function selectLook(value) {
  look=value;focus=null;
  all('.looks button').forEach((el,i)=>{
    const on=el.dataset.lookAt===look;pressed(el,on);
    if(on)$('.looks').style.setProperty('--at',i*100+'%')
  });
}
all('.looks button').forEach(el=>el.onclick=()=>{
  if(!playing && !$('.whole').hidden)pos=null;
  selectLook(el.dataset.lookAt);refresh(true);watch();
});
new MutationObserver(()=>{if(course){layers();keys();chart();paint()}}).observe(root,{attributes:true,attributeFilter:['data-theme']});
new ResizeObserver(()=>{if(course)locate()}).observe(scene);

async function open(index) {
  const request=++seq,id=courses[index];
  if(playing)pause();
  $('.unavailable').hidden=true;
  main.setAttribute('aria-busy','true');
  try {
    const [response,src]=await Promise.all([fetch(file(id+'.json')),backdrop(id)]);
    if(!response.ok)throw Error(id);
    const data=prepare(await response.json());
    if(request!==seq)return;
    const ready=src===mapURL(id)?src:await backdrop(id);
    if(request!==seq)return;
    if(playing)pause();
    ++shot;
    showMap(ready);
    course=data;current=index;pos=null;selected=0;
    slider.max=Math.ceil(course.metres);
    const hike=course.sport==='hike';
    $('.course-sheet h2').textContent=local(course.title);
    $('.course-kind span').innerHTML=marks[course.sport];
    $('.course-kind b').textContent=t(hike?'Hike':'Run')+' · '+t(course.shape==='loop'?'Loop':'One way');
    $('.course-kind small').textContent=t('pace');
    const figures=all('.courses dd');
    figures[0].innerHTML=number(course.km,2)+'<small> km</small>';
    figures[1].textContent=duration(course.minutes);
    figures[2].innerHTML=number(course.climb)+'<small> m</small>';
    $('.spots').replaceChildren();
    course.stops.forEach((s,i)=>{
      const button=document.createElement('button');
      button.dataset.i=i;button.innerHTML=s.water?drop:hike?wave:sight;
      if(s.water)button.className='water';
      button.setAttribute('aria-label',nameOf(s)+', '+km(s.at));
      button.onclick=()=>pick(i);
      $('.spots').append(button);
    });
    all('.towns button').forEach((el,i)=>pressed(el,i===index));
    selectLook('grade');watch();locate();visit();
    const query=index?'?route='+id:'';
    history.replaceState(null,'',location.pathname+query);
    for(const a of all('.language a'))a.search=query;
    main.dataset.ready='true';
  }catch(error){
    if(request===seq){$('.unavailable').hidden=false;console.error(error)}
  } finally {if(request===seq)main.removeAttribute('aria-busy')}
}
all('.towns button').forEach((el,i)=>el.onclick=()=>{if(i!==current||main.hasAttribute('aria-busy'))open(i)});
open(Math.max(0,courses.indexOf(requested)));

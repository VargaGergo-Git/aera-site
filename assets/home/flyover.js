(async () => {
  const version = new URL(document.currentScript.src).search;
  const view = document.querySelector('.relief');
  const terrain = view.querySelector('.terrain');
  const track = view.querySelector('.track');
  const gl = terrain.getContext('webgl2', {alpha: true, antialias: true, powerPreference: 'low-power'});
  if (!gl || typeof seceda === 'undefined' || !window.DecompressionStream) return;

  const vertex = `#version 300 es
    layout(location = 0) in vec3 position;
    layout(location = 1) in vec3 normal;
    uniform mat4 projection;
    uniform vec3 eye;
    out vec3 world, n;
    out float distanceToEye;
    void main() {
      gl_Position = projection * vec4(position - eye, 1.);
      n = normal;
      world = position;
      distanceToEye = length(position - eye);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec3 world, n;
    in float distanceToEye;
    uniform sampler2D closeRange, wholeArea;
    uniform float night;
    out vec4 paint;
    void main() {
      vec3 normal = normalize(n);
      vec2 field = world.xz / (5400.);
      vec3 high = texture(closeRange, field + .5).rgb;
      vec3 low = texture(wholeArea, world.xz / 19800. + .5).rgb;
      float far = smoothstep(.405, .49, max(abs(field.x),abs(field.y)));
      vec3 colour = mix(high,low,far);
      float sun = dot(normal, normalize(vec3(-.69,.67,.40)));
      float luma = dot(colour,vec3(.2126,.7152,.0722));
      float shade = 1. - smoothstep(.18,.62,luma);
      float grass = smoothstep(.017,.16,colour.g-colour.b) * (1.-smoothstep(.06,.22,colour.r-colour.g));
      colour += vec3(-.057,.04,.031)*grass;
      colour = mix(vec3(luma),colour,1.12);
      colour *= .79 + .29 * (sun*.5+.5);
      colour += vec3(.01,.044,.072)*shade;
      colour *= vec3(1.055,1.012,.956);
      colour = mix(colour,colour * vec3(.46,.59,.78),night);
      vec3 air = mix(vec3(.79,.875,.915), vec3(.14,.213,.3),night);
      float distanceFade = smoothstep(450.,9600.,distanceToEye);
      float haze = .044 * distanceFade + smoothstep(.21,1.,distanceFade)*.7;
      vec3 mist = mix(vec3(.945,.9,.8),vec3(.158,.24,.31),night);
      air = mix(air,mist,smoothstep(7400.,10300.,distanceToEye));
      colour = mix(colour,air,haze);
      paint = vec4(colour, 1.);
    }`;
  const program = gl.createProgram();
  function attach(type, code) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, code);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, vertex);
  attach(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const x = seceda.x, z = x;
  const w = x.length, h = z.length;
  const loadTerrain = async () => {
    const response = await fetch(seceda.terrain + version);
    if (!response.ok) return null;
    const raw = response.body.pipeThrough(new DecompressionStream('gzip'));
    return new Response(raw).arrayBuffer();
  };
  const loadTexture = async url => {
    const photo = new Image();
    photo.src = url + version;
    await photo.decode();
    return photo;
  };
  const [values, far, close] = await Promise.all([
    loadTerrain(), loadTexture(seceda.far), loadTexture(seceda.close)
  ]).catch(() => []);
  if (values?.byteLength !== w*h*2) return;
  function texture(photo, name, index) {
    gl.activeTexture(gl.TEXTURE0 + index);
    gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,photo);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
    gl.generateMipmap(gl.TEXTURE_2D);
    const filter = gl.getExtension('EXT_texture_filter_anisotropic');
    if (filter) gl.texParameterf(gl.TEXTURE_2D,filter.TEXTURE_MAX_ANISOTROPY_EXT,4);
    gl.uniform1i(gl.getUniformLocation(program,name),index);
  }
  texture(far,'wholeArea',0);
  texture(close,'closeRange',1);
  const heights = new Int16Array(values);
  for (let i=1;i<heights.length;i++) heights[i] += heights[i%w ? i-1 : i-w];
  const coords = new Float32Array(w*h*6);
  const strips = new Uint32Array((w*2+1)*(h-1));
  let k = 0, v = 0;
  for (let j = 0; j < h; j++) {
    for (let i = 0; i < w; i++) {
      const n = j*w + i;
      const l = Math.max(i-1,0), r = Math.min(i+1,w-1);
      const u = Math.max(j-1,0), b = Math.min(j+1,h-1);
      const dx = (heights[j*w+l] - heights[j*w+r]) / (x[r]-x[l]);
      const dz = (heights[u*w+i] - heights[b*w+i]) / (z[b]-z[u]);
      coords[v++] = x[i];
      coords[v++] = heights[n];
      coords[v++] = z[j];
      coords[v++] = dx;
      coords[v++] = 1;
      coords[v++] = dz;
      if (j < h-1) {
        strips[k++] = n;
        strips[k++] = n+w;
      }
    }
    if (j < h-1) strips[k++] = 0xffffffff;
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,coords,gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,strips,gl.STATIC_DRAW);
  for (let attr = 0; attr < 2; attr++) {
    gl.enableVertexAttribArray(attr);
    gl.vertexAttribPointer(attr,3,gl.FLOAT,false,24,attr*12);
  }
  gl.enable(gl.DEPTH_TEST);
  const camera = gl.getUniformLocation(program,'projection');
  const eye = gl.getUniformLocation(program,'eye');
  const night = gl.getUniformLocation(program,'night');
  const ctx = track.getContext('2d');

  const mix = (a,b,t) => a + (b-a)*t;
  function ground([east,,south]) {
    const i = x.findIndex(n => n > east)-1, j = z.findIndex(n => n > south)-1;
    const t = (east-x[i]) / (x[i+1]-x[i]);
    const n = j*w + i;
    const y = mix(mix(heights[n],heights[n+1],t),mix(heights[n+w],heights[n+w+1],t),
      (south-z[j])/(z[j+1]-z[j]));
    return [east,y+6,south];
  }
  const route = seceda.route.map(ground);
  const aim = route.map((_,i) => {
    const around = route.slice(Math.max(0,i-12),i+13);
    return [0,1,2].map(axis => around.reduce((sum,node) => sum + node[axis],0) / around.length);
  });
  const control = view.querySelector('input');
  const toggle = view.querySelector('button');
  const sign = view.querySelector('.altitude');
  const distance = view.querySelector('.distance');
  const locale = document.documentElement.lang;
  const km = new Intl.NumberFormat(locale,{minimumFractionDigits:2,maximumFractionDigits:2});

  function paint(progress) {
    const width = view.clientWidth, height = view.clientHeight;
    const aspect = width / height;
    const dpr = Math.min(2,devicePixelRatio,1750/width);
    if (terrain.width !== Math.round(width*dpr) || terrain.height !== Math.round(height*dpr)) {
      track.width = terrain.width = Math.round(width*dpr);
      track.height = terrain.height = Math.round(height*dpr);
      gl.viewport(0,0,terrain.width,terrain.height);
    }
    const p = progress*(route.length-1);
    const step = Math.min(route.length-2,Math.floor(p));
    const point = route[step].map((v,i)=>mix(v,route[step+1][i],p-step));
    const near = Math.min(1,progress*7,(1-progress)*7);
    const follow = near*near*(3-2*near);
    const angle = -.78 + .66 * Math.sin(progress * Math.PI*2);
    const tilt = mix(.55,.445,follow) + Math.max(0,1.35-aspect)*.25;
    const radius = mix(3890,1470,follow);
    const focus = aim[step].map((v,i)=>mix(v,aim[step+1][i],p-step));
    const target = [mix(95,focus[0],follow),mix(2210,focus[1],follow),mix(10,focus[2],follow)];
    const sa = Math.sin(angle), ca = Math.cos(angle), st = Math.sin(tilt), ct = Math.cos(tilt);
    const pos = [target[0]+radius*sa*ct,target[1]+radius*st,target[2]+radius*ca*ct];
    const f = 2.26 * Math.min(1,aspect / 1.24), fx = f/aspect;
    const lift = mix(width <= 800 ? .31 : .205, width <= 800 ? .15 : .04,follow);
    gl.uniformMatrix4fv(camera,false,[
      fx*ca, -f*sa*st - lift*sa*ct, -sa*ct, -sa*ct,
      0, f*ct - lift*st, -st, -st,
      -fx*sa, -f*ca*st - lift*ca*ct, -ca*ct, -ca*ct,
      0, 0, -40, 0
    ]);
    gl.uniform3fv(eye,pos);
    gl.uniform1f(night,document.documentElement.dataset.theme === 'dark' ? 1 : 0);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.drawElements(gl.TRIANGLE_STRIP,strips.length,gl.UNSIGNED_INT,0);

    function project([x,y,z]) {
      const dx = x-pos[0], dy = y-pos[1], dz = z-pos[2];
      const away = dx*sa + dz*ca;
      const depth = -away*ct - dy*st;
      if (depth < 30) return null;
      return [(1+fx*(dx*ca-dz*sa)/depth)*width/2,(1-lift-f*(dy*ct-away*st)/depth)*height/2];
    }
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,width,height);
    ctx.lineJoin = ctx.lineCap = 'round';
    const line = route.map(project);
    const marker = project(point);
    const thin = width < 600 ? 3.2 : 5;
    function path(nodes, colour, weight) {
      ctx.beginPath();
      let start = true;
      for (const pt of nodes) {
        if (!pt) { start = true; continue; }
        if (start) ctx.moveTo(...pt);
        else ctx.lineTo(...pt);
        start = false;
      }
      ctx.strokeStyle = colour;
      ctx.lineWidth = thin+weight;
      ctx.stroke();
    }
    ctx.shadowColor = '#12291c77';
    ctx.shadowBlur = 4;
    ctx.shadowOffsetY = 2;
    path(line,'#20150566', 7);
    ctx.shadowColor = 'transparent';
    path(line, progress > 0 ? '#fff9e6' : '#fff1c8', 3);
    if (!progress) path(line,'#fc651b',.4);
    path([...line.slice(0,step+1),marker],'#fa621a',.6);
    sign.style.left = marker[0] + 'px';
    sign.style.top = marker[1] + 'px';
    const elevation = Math.round(mix(seceda.route[step][1],seceda.route[step+1][1],p-step)) + ' m';
    const readout = km.format(progress*10.23) + ' km';
    sign.querySelector('span').textContent = elevation;
    distance.textContent = readout;
    control.value = progress * control.max;
    control.setAttribute('aria-valuetext',readout + ', ' + elevation);
    control.parentElement.style.setProperty('--position',progress*100+'%');
  }

  let progress = 0, frame = 0, last;
  function pause() {
    cancelAnimationFrame(frame);
    frame = 0;
    toggle.setAttribute('aria-label',toggle.dataset.play);
    toggle.classList.remove('playing');
  }
  function advance(time) {
    progress = Math.min(1,progress + Math.min(time-last,100)/25500);
    last = time;
    paint(progress);
    if (progress === 1) pause();
    else frame = requestAnimationFrame(advance);
  }
  toggle.addEventListener('click', () => {
    if (frame) return pause();
    if (progress === 1) progress = 0;
    toggle.classList.add('playing');
    toggle.setAttribute('aria-label',toggle.dataset.pause);
    last = performance.now();
    frame = requestAnimationFrame(advance);
  });
  control.addEventListener('pointerdown',pause);
  control.addEventListener('input', () => {
    pause();
    progress = control.valueAsNumber/control.max;
    paint(progress);
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  document.addEventListener('click', () => { if (frame && document.querySelector('dialog[open]')) pause(); });
  new IntersectionObserver(([entry]) => { if (!entry.isIntersecting) pause(); }).observe(view);
  terrain.addEventListener('webglcontextlost', () => {
    pause();
    view.classList.remove('ready');
  });
  const repaint = () => paint(progress);
  new ResizeObserver(repaint).observe(view);
  new MutationObserver(repaint).observe(document.documentElement,{attributeFilter: ['data-theme']});
  paint(progress);
  view.classList.add('ready');
})();

// The valley. Two paintings of the same place, night and morning, and a depth map.
// Light arrives far hills first, the way it does; mist and a small parallax follow the depth.
const VERT = `attribute vec2 p; varying vec2 v; void main(){ v = vec2(p.x*.5+.5, .5-p.y*.5); gl_Position = vec4(p,0.,1.); }`;
const FRAG = `precision highp float;
varying vec2 v;
uniform sampler2D N, M, D, R;
uniform vec4 box;
uniform vec2 res, focus, par, size;
uniform float t, mist, time, zoom, cut, front, deep, gloom;
vec3 toLin(vec3 c){ return mix(c/12.92, pow((c+.055)/1.055, vec3(2.4)), step(.04045, c)); }
vec3 toS(vec3 c){ c = clamp(c,0.,1.); return mix(c*12.92, 1.055*pow(c, vec3(1./2.4))-.055, step(.0031308, c)); }
vec3 lab(vec3 s){ vec3 c = toLin(s);
  vec3 l = vec3(dot(c,vec3(.4122214708,.5363325363,.0514459929)), dot(c,vec3(.2119034982,.6806995451,.1073969566)), dot(c,vec3(.0883024619,.2817188376,.6299787005)));
  l = pow(max(l,0.), vec3(1./3.));
  return vec3(dot(l,vec3(.2104542553,.793617785,-.0040720468)), dot(l,vec3(1.9779984951,-2.428592205,.4505937099)), dot(l,vec3(.0259040371,.7827717662,-.808675766))); }
vec3 rgb(vec3 o){
  vec3 l = vec3(o.x+.3963377774*o.y+.2158037573*o.z, o.x-.1055613458*o.y-.0638541728*o.z, o.x-.0894841775*o.y-1.291485548*o.z);
  l = l*l*l;
  return toS(vec3(dot(l,vec3(4.0767416621,-3.3077115913,.2309699292)), dot(l,vec3(-1.2684380046,2.6097574011,-.3413193965)), dot(l,vec3(-.0041960863,-.7034186147,1.707614701)))); }
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ float a=.5,s=0.; for(int i=0;i<4;i++){ s+=a*vn(p); p=p*2.03+vec2(17.,9.); a*=.5; } return s; }
void main(){
  float va = res.x/res.y, pa = size.x/size.y;
  vec2 s = (va>pa ? vec2(1.,pa/va) : vec2(va/pa,1.))/zoom;
  vec2 uv = focus*(1.-s)+v*s, u0 = uv;
  float dd = texture2D(D,uv).r;
  for(int i=0;i<3;i++){ dd = texture2D(D,uv).r; uv = u0 - par*dd*dd; }
  uv = clamp(uv, .001, .999);
  vec4 dm = texture2D(D,uv);
  float d = dm.r*dm.r, land = dm.g;
  if(front>.5 && cut>.0 && dm.r<cut-.26) { gl_FragColor=vec4(0.); return; }
  vec3 n = lab(texture2D(N,uv).rgb), m = lab(texture2D(M,uv).rgb);
  // the morning's own blue comes in high up; the meadow keeps its green
  float top = smoothstep(.34,1.,clamp((.655-uv.y)/.655,0.,1.))*(1.-land);
  m = mix(m, vec3(.880,-.030,-.052), top*.86); m.yz *= 1.+.14*land;
  // stars go out as the sky warms
  float star = smoothstep(.34,.46,n.x)*(1.-land)*step(.36,1.-uv.y);
  n.x = mix(n.x, .255, star*smoothstep(.10,.24,t)); star *= 1.-smoothstep(.06,.18,t);
  // how late the light reaches this spot: high sky last, near ground last
  float hz = .655, h = clamp((hz-uv.y)/hz,0.,1.);
  float late = mix(h*.55, .12+d*.75, land);
  float k = smoothstep(0.,1.,clamp((t*1.75-late)/1.0,0.,1.));
  // between night and morning the sky passes ember, rose and violet, never grey
  vec3 ember = vec3(.755,.095,.085), rose = vec3(.62,.115,.012), violet = vec3(.40,.055,-.075);
  ember = mix(ember, vec3(.640,.128,.088), deep); rose = mix(rose, vec3(.520,.128,.014), deep); violet = mix(violet, vec3(.350,.062,-.092), deep);
  vec3 sky = mix(ember,rose,smoothstep(.0,.30,h)); sky = mix(sky,violet,smoothstep(.22,.95,h));
  sky.x += (n.x-.27)*.5 + (m.x-.93)*.4;
  vec3 ground = mix(n,m,.42); ground.yz += vec2(.030,-.006)*(1.-d*.8);
  vec3 mid = mix(sky,ground,land);
  vec3 c = (1.-k)*(1.-k)*n + 2.*k*(1.-k)*mid + k*k*m;
  // stars breathe a little
  c.x += star*.10*sin(time*1.7+h21(floor(uv*220.))*6.28);
  // valley mist, thickest between the far hills and the meadow
  float band = smoothstep(.0,.03,d)*(1.-smoothstep(.10,.34,d))*land + land*.25*(1.-smoothstep(.0,.05,d));
  float f = fbm(vec2(uv.x*5.5-time*.012, uv.y*15.)+d*8.);
  float g = fbm(vec2(uv.x*2.2+time*.007, uv.y*7.+3.));
  float a = clamp(band*mist*smoothstep(.22,.78,f*.65+g*.55)*1.25,0.,.86);
  vec3 mn = vec3(.47,-.028,-.052), mw = vec3(.80,.045,.030), mm = vec3(.93,.008,.036);
  vec3 mc = (1.-k)*(1.-k)*mn + 2.*k*(1.-k)*mw + k*k*mm;
  mc = mix(mc, vec3(mix(.74,.50,deep),.004,-.030), gloom*.75);
  c = mix(c,mc,a);
  c.x *= 1.-gloom*.10; c.yz = mix(c.yz, c.yz*.72+vec2(.004,-.014), gloom);
  // the runner is out once there is light to run by, and always solid
  vec2 q = (uv-box.xy)/box.zw;
  if(q.x>0. && q.x<1. && q.y>0. && q.y<1.){ vec4 r = texture2D(R,q); vec3 rl = lab(r.rgb); rl.x *= mix(.60,1.,smoothstep(.2,.9,k)); c = mix(c, rl, r.a*smoothstep(.20,.27,t)); }
  vec3 o = rgb(c);
  o += (h21(gl_FragCoord.xy*.71)-.5)*.012;
  float al = 1.;
  float cu = cut-.22*smoothstep(.915,.975,uv.y);
  if(front>.5) al = cut>.0 ? smoothstep(cu-.03,cu+.03,dm.r) : smoothstep(.35,.75,land);
  gl_FragColor = vec4(o*al, al);
}`;
const load = src => new Promise((ok, no) => { const i = new Image(); i.decoding = 'async'; i.onload = () => ok(i); i.onerror = no; i.src = src; });

export class Valley {
  constructor(canvas, art, front = false) {
    const gl = this.gl = canvas.getContext('webgl', { alpha: front, premultipliedAlpha: true, antialias: false, powerPreference: 'high-performance' });
    if (!gl) throw new Error('no webgl');
    this.canvas = canvas; this.front = front;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; };
    const pr = this.pr = gl.createProgram(); gl.attachShader(pr, sh(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
    this.u = new Proxy({}, { get: (o, k) => o[k] ??= gl.getUniformLocation(pr, k) });
    art.forEach((img, i) => {
      gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
      const f = i === 3 ? gl.RGBA : gl.RGB; gl.texImage2D(gl.TEXTURE_2D, 0, f, f, gl.UNSIGNED_BYTE, img);
      for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b);
      gl.uniform1i(this.u['NMDR'[i]], i);
    });
    gl.uniform2f(this.u.size, art[0].naturalWidth, art[0].naturalHeight);
    /* where the runner stands: in the wide painting, or in its tall crop */
    const tall = art[0].naturalWidth < art[0].naturalHeight, X = .29594, W = .03946;
    gl.uniform4f(this.u.box, tall ? (X * 3548 - 1000) / 1300 : X, .83991, tall ? W * 3548 / 1300 : W, .09696);
    gl.uniform1f(this.u.front, front ? 1 : 0);
  }
  size(w, h, dpr) { const c = this.canvas; c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); this.gl.viewport(0, 0, c.width, c.height); this.gl.uniform2f(this.u.res, c.width, c.height); }
  draw(s) {
    const { gl, u } = this;
    gl.uniform1f(u.t, s.t); gl.uniform1f(u.mist, s.mist); gl.uniform1f(u.time, s.time); gl.uniform1f(u.zoom, s.zoom); gl.uniform1f(u.cut, s.cut ?? 0); gl.uniform1f(u.deep, s.deep); gl.uniform1f(u.gloom, s.gloom ?? 0);
    gl.uniform2f(u.focus, s.fx, s.fy); gl.uniform2f(u.par, s.px, s.py);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}
export const loadArt = tall => Promise.all([...['night', 'morning', 'depth'].map(n => n + (tall ? '-tall' : '')), 'runner'].map(n => load(new URL(`art/${n}.webp`, import.meta.url).href)));

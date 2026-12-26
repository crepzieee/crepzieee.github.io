{
const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)');

/* ---------- Low Tide screenshots ---------- */
const shots = [
  ['sea-dusk', 'Gold water when the sun is low'],
  ['tide-queen', 'The Tide Queen in her lagoon'],
  ['outfits', 'Eight of the seventeen outfits'],
  ['maw', 'A spell that opens a hole in the world'],
  ['tyrant', 'Grandmother, a very old tyrant'],
  ['leviathan', 'Sea monster bones on the home beach'],
  ['kraken-eye', 'The Kraken comes up to look at you'],
  ['wizard', 'Old Fathom sells spells'],
  ['sea-king', 'Swimming with the blood of the Sea King'],
  ['king', 'The stone king in the home bay'],
  ['wheel', 'At the wheel'],
];
const reel = $('reel');
reel.innerHTML = shots.map(([f, t]) =>
  `<figure><img src="img/lt-${f}.jpg" width="960" height="600" loading="lazy" alt=""><figcaption>${t}</figcaption></figure>`).join('');
const slide = n => reel.scrollBy({left: n * (reel.firstElementChild.offsetWidth + 14), behavior: still.matches ? 'auto' : 'smooth'});
$('back').onclick = () => slide(-1);
$('next').onclick = () => slide(1);
reel.onkeydown = e => {
  const n = {ArrowLeft: -1, ArrowRight: 1}[e.key];
  if (n) { e.preventDefault(); slide(n); }
};

/* ---------- The sea ---------- */
const frag = `
precision highp float;
uniform vec2 size; uniform float time, hour, turn;
const float H = .37;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}
float fbm(vec2 p){ float v = 0., a = .5; for(int i=0;i<5;i++){ v += a*noise(p); p = p*2.03 + 7.1; a *= .5; } return v; }
vec3 three(vec3 day, vec3 dusk, vec3 night){
  return hour < .5 ? mix(day, dusk, smoothstep(.08, .46, hour)) : mix(dusk, night, smoothstep(.52, .88, hour));
}
vec2 sunAt(){ return vec2(size.x > size.y ? .795 : .62, H + .43 - .86*hour); }
vec3 sky(vec2 p, float wide){
  float y = clamp((p.y - H)/(1. - H), 0., 1.);
  vec3 low  = three(vec3(.70,.90,.96), vec3(1.,.60,.30), vec3(.10,.17,.38));
  vec3 mid  = three(vec3(.33,.70,.90), vec3(.88,.36,.36), vec3(.05,.09,.25));
  vec3 high = three(vec3(.09,.42,.74), vec3(.23,.23,.50), vec3(.015,.03,.11));
  vec3 c = mix(low, mid, smoothstep(0., .42, y));
  c = mix(c, high, smoothstep(.25, 1., y));
  vec2 d = (p - sunAt())*vec2(wide, 1.);
  float r = length(d), up = 1. - smoothstep(.55, .72, hour);
  c += up*three(vec3(1.,.95,.8), vec3(1.,.55,.2), vec3(0.))*(.34*exp(-r*5.) + .22*exp(-r*16.));
  return c;
}
void main(){
  vec2 p = gl_FragCoord.xy/size; float wide = size.x/size.y;
  float dark = smoothstep(.55, .85, hour);
  vec2 sun = sunAt(), moon = vec2(size.x > size.y ? .795 : .34, mix(.3, size.x > size.y ? .80 : .66, smoothstep(.55, 1., hour)));
  vec3 c;
  if(p.y > H){
    c = sky(p, wide);
    float r = length((p - sun)*vec2(wide, 1.));
    c = mix(c, three(vec3(1.,.99,.93), vec3(1.,.86,.55), vec3(1.,.5,.3)), 1. - smoothstep(.062, .065, r));
    if(dark > 0.){
      vec2 g = p*size/ (size.y/210.), id = floor(g);
      float h = hash(id);
      float s = step(.982, h)*smoothstep(.45, .05, length(fract(g) - .5));
      c += dark*s*(.55 + .45*sin(time*2. + h*900.))*smoothstep(H, H + .3, p.y);
      vec2 md = (p - moon)*vec2(wide, 1.); float m = length(md);
      float disc = 1. - smoothstep(.044, .047, m);
      c += dark*vec3(.45,.55,.8)*.5*exp(-m*8.);
      c = mix(c, vec3(.96,.95,.86) - .16*fbm(md*34. + 3.), disc*dark);
    }
    float k = 1./(p.y - H + .16);
    vec2 q = vec2((p.x - .5)*wide*k*1.1 + time*.012, k*2.1);
    float cl = smoothstep(.46, .82, fbm(q) + .06);
    float lit = fbm(q + vec2(.12, -.2));
    vec3 cc = mix(three(vec3(.74,.85,.92), vec3(.62,.27,.40), vec3(.05,.08,.18)), three(vec3(1.), vec3(1.,.66,.42), vec3(.13,.18,.34)), smoothstep(.7, .3, lit));
    c = mix(c, cc, cl*.85*smoothstep(H, H + .12, p.y));
    c = mix(c, sky(vec2(p.x, H), wide), smoothstep(.05, 0., p.y - H)*.6);
  } else {
    float d = H - p.y, z = .11/(d + .006);
    vec2 w = vec2((p.x - .5)*wide*z*6.5, z*6.5);
    vec2 n = vec2(0.); float a = 1., f = 2.2;
    for(int i=0;i<8;i++){
      float fi = float(i), an = fi*2.4 + .6;
      vec2 dir = vec2(cos(an), sin(an));
      float ph = dot(w, dir)*f + time*(.7 + fi*.22) + 2.*noise(w*f*.28 + fi*9.);
      n += dir*cos(ph)*a*smoothstep(90., 12., z*f);
      a *= .74; f *= 1.62;
    }
    n *= .34;
    float look = clamp(H + d*.9 + n.y*.16 + .02, H, 1.);
    vec3 refl = sky(vec2(p.x + n.x*.04, look), wide);
    vec3 deep = three(vec3(.0,.30,.42), vec3(.05,.17,.28), vec3(.008,.03,.085));
    vec3 body = three(vec3(.03,.56,.62), vec3(.14,.36,.42), vec3(.02,.07,.16));
    float fres = clamp(.80 - d*1.55 + n.y*.42, .06, .92);
    c = mix(mix(deep, body, clamp(.45 + n.y*.7, 0., 1.)), refl, fres);
    float up = 1. - smoothstep(.50, .66, hour);
    float wS = .035 + d*.38;
    float gs = exp(-pow((p.x - sun.x)*wide/wS, 2.));
    c += up*gs*smoothstep(.10, .55, n.y + n.x*.4)*three(vec3(1.,.97,.85), vec3(1.,.66,.30), vec3(0.))*1.15;
    float gm = exp(-pow((p.x - moon.x)*wide/(wS*.8), 2.));
    c += dark*gm*smoothstep(.12, .5, n.y + n.x*.4)*vec3(.75,.83,1.)*.9;
    c = mix(c, refl, exp(-d*46.)*.7);
  }
  if(dark > 0.){
    vec2 L = LAMP; vec2 v = (p - L)*vec2(wide, 1.); float r = length(v);
    float ang = atan(v.y, v.x);
    float aim = 3.02 + .30*sin(turn);
    float da = abs(atan(sin(ang - aim), cos(ang - aim)));
    c += dark*vec3(1.,.86,.55)*(smoothstep(.10, 0., da)*.42*exp(-r*.8)*step(H, p.y) + .55*exp(-r*22.));
  }
  c += (hash(gl_FragCoord.xy) - .5)/255.;
  gl_FragColor = vec4(c, 1.);
}`;

const sea = $('sea'), hero = $('top'), dial = $('hour'), when = $('when');
const gl = sea.getContext('webgl', {antialias: false, powerPreference: 'low-power'});
let hour = dial.value / 100, want = hour, wake = 0, draw = () => {};

/* the drawn ship and lighthouse take their colours from the hour */
const tones = {
  sail: ['#fffaf0', '#ffdcb0', '#6f80ad'], hull: ['#8a3b22', '#5a2430', '#10162f'], gold: ['#f6c04d', '#f0a040', '#5a5f86'],
  iron: ['#33231f', '#2c1a2c', '#070b1a'], stripe: ['#d8432f', '#c23a35', '#4a2c4e'], rock: ['#5d6a5e', '#4a3444', '#0b1226'],
  lamp: ['#fff2c0', '#ffe08a', '#ffe9a0'],
};
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const paint = () => {
  const i = hour < .5 ? 0 : 1, t = Math.min(1, Math.max(0, i ? (hour - .52) / .36 : (hour - .08) / .38));
  for (const k in tones) {
    const a = rgb(tones[k][i]), b = rgb(tones[k][i + 1]);
    hero.style.setProperty('--' + k, `rgb(${a.map((v, j) => Math.round(v + (b[j] - v) * t))})`);
  }
};
const name = () => {
  const v = +dial.value;
  dial.ariaValueText = when.textContent = v < 18 ? 'Midday' : v < 36 ? 'Afternoon' : v < 53 ? 'Sunset' : v < 70 ? 'Nightfall' : 'Night';
};
paint(); name();

if (gl) {
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }'));
  gl.attachShader(prog, make(gl.FRAGMENT_SHADER, 'uniform vec2 lamp;\n#define LAMP lamp\n'.replace(/^/, 'precision highp float;\n') + frag.replace('precision highp float;', '')));
  gl.linkProgram(prog);
  if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.bindAttribLocation(prog, 0, 'a');
    gl.vertexAttribPointer(gl.getAttribLocation(prog, 'a'), 2, gl.FLOAT, false, 0, 0);
    const u = n => gl.getUniformLocation(prog, n);
    const U = {size: u('size'), time: u('time'), hour: u('hour'), turn: u('turn'), lamp: u('lamp')};
    const lampEl = document.querySelector('.lamp');
    let scale = Math.min(devicePixelRatio || 1, 1.25), slow = 0;
    const fit = () => {
      const box = hero.getBoundingClientRect(), l = lampEl.getBoundingClientRect();
      sea.width = Math.round(box.width * scale); sea.height = Math.round(box.height * scale);
      gl.viewport(0, 0, sea.width, sea.height);
      gl.uniform2f(U.size, sea.width, sea.height);
      gl.uniform2f(U.lamp, (l.left + l.width / 2 - box.left) / box.width, 1 - (l.top + l.height / 2 - box.top) / box.height);
    };
    draw = t => {
      gl.uniform1f(U.time, t); gl.uniform1f(U.turn, t * .35); gl.uniform1f(U.hour, hour);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    let last = 0;
    const tick = now => {
      wake = 0;
      const dt = now - last; last = now;
      if (hour !== want) { hour += (want - hour) * .14; if (Math.abs(want - hour) < .002) hour = want; paint(); }
      draw(now / 1000);
      /* step the resolution down on slower graphics chips */
      if (dt > 30 && dt < 400) slow++; else if (slow) slow--;
      if (slow > 40 && scale > .5) { scale *= .75; slow = 0; fit(); }
      if (seen && !still.matches) wake = requestAnimationFrame(tick);
    };
    let seen = true;
    const run = () => {
      if (still.matches) { hour = want; paint(); draw(8); }
      else if (!wake && seen) wake = requestAnimationFrame(tick);
    };
    const eye = new IntersectionObserver(e => { seen = e[0].isIntersecting; run(); });
    eye.observe(hero);
    const sizer = new ResizeObserver(() => { fit(); draw(8); run(); });
    sizer.observe(hero);
    still.addEventListener('change', run);
    dial.oninput = () => { want = dial.value / 100; name(); run(); };
  }
}
if (!dial.oninput) dial.oninput = () => { hour = dial.value / 100; name(); paint(); };

/* ---------- Fireflies ---------- */
const jar = $('swarm'), pen = jar.getContext('2d'), home = jar.parentElement;
const bugs = Array.from({length: 26}, (_, i) => ({x: Math.random(), y: Math.random(), a: Math.random() * 6.3, s: .5 + Math.random(), p: i * 1.7}));
const dot = document.createElement('canvas'); dot.width = dot.height = 64;
{
  const d = dot.getContext('2d'), g = d.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fffbe0'); g.addColorStop(.12, '#ffe27a'); g.addColorStop(.3, '#ffc93a55'); g.addColorStop(1, '#ffc93a00');
  d.fillStyle = g; d.fillRect(0, 0, 64, 64);
}
let W = 0, HH = 0, near = false, flying = 0, mouse = null;
const fly = now => {
  flying = 0; pen.clearRect(0, 0, W, HH);
  for (const b of bugs) {
    if (!still.matches) {
      b.a += Math.sin(now / 900 + b.p) * .05;
      if (mouse) {
        const dx = mouse[0] - b.x * W, dy = mouse[1] - b.y * HH;
        if (Math.hypot(dx, dy) < 260) b.a += Math.sin(Math.atan2(dy, dx) - b.a) * .06;
      }
      b.x = (b.x + Math.cos(b.a) * b.s / W + 1) % 1; b.y = (b.y + Math.sin(b.a) * b.s / HH + 1) % 1;
    }
    pen.globalAlpha = .35 + .65 * Math.max(0, Math.sin(now / 700 + b.p));
    const r = 26 + b.s * 26; pen.drawImage(dot, b.x * W - r / 2, b.y * HH - r / 2, r, r);
  }
  if (near && !still.matches) flying = requestAnimationFrame(fly);
};
const room = new ResizeObserver(() => { W = jar.width = home.clientWidth; HH = jar.height = home.clientHeight; if (!flying) fly(900); });
room.observe(home);
const watch = new IntersectionObserver(e => { near = e[0].isIntersecting; if (near && !flying) flying = requestAnimationFrame(fly); });
watch.observe(home);
home.onpointermove = e => { const r = home.getBoundingClientRect(); mouse = [e.clientX - r.left, e.clientY - r.top]; };
home.onpointerleave = () => { mouse = null; };
}

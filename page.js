{
const $ = id => document.getElementById(id);

/* The page moves whatever the system animation setting says, because Armia's own laptop has it
   switched off. The Pause button stops everything, and the choice is remembered. */
const root = document.documentElement, stop = $('pause'), wakers = [];
let paused = false;
try { paused = localStorage.getItem('paused') === '1'; } catch {}
const showPause = () => { root.classList.toggle('paused', paused); stop.textContent = paused ? 'Play' : 'Pause'; stop.setAttribute('aria-label', paused ? 'Play the animations' : 'Pause the animations'); };
showPause();
stop.onclick = () => { paused = !paused; try { localStorage.setItem('paused', paused ? '1' : '0'); } catch {} showPause(); wakers.forEach(f => f()); };

/* Runs step(ctx, w, h, t, dt) on a canvas while it is on screen and the page isn't paused. */
const scene = (canvas, box, step) => {
  const ctx = canvas.getContext('2d'); let w = 0, h = 0, seen = false, id = 0, last = 0, t = 20;
  const go = now => {
    id = 0; const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
    ctx.clearRect(0, 0, w, h); step(ctx, w, h, t, dt);
    if (seen && !paused) id = requestAnimationFrame(go);
  };
  const run = () => { if (!id && seen) id = requestAnimationFrame(go); };
  const size = new ResizeObserver(() => {
    const d = Math.min(devicePixelRatio || 1, 1.5); w = box.clientWidth; h = box.clientHeight;
    canvas.width = w * d; canvas.height = h * d; ctx.setTransform(d, 0, 0, d, 0, 0); run();
  });
  size.observe(box);
  const eye = new IntersectionObserver(e => { seen = e[0].isIntersecting; run(); }); eye.observe(box);
  wakers.push(run);
};
const rand = (a, b) => a + Math.random() * (b - a);
const ease = (a, b, v) => { v = Math.min(1, Math.max(0, (v - a) / (b - a))); return v * v * (3 - 2 * v); };


/* ---------- Low Tide screenshots ---------- */
const shots = [
  ['night', 'Under the moon, with the lanterns lit'],
  ['tyrant', 'Grandmother, a very old tyrant'],
  ['air', "The Queen's Ransom, three masts and a skull"],
  ['tide-queen', 'The Tide Queen in her lagoon'],
  ['outfits', 'Eight of the seventeen outfits'],
  ['stern', 'Windows down both quarters'],
  ['ironhorn', 'Old Ironhorn, mid charge'],
  ['sunset', 'The sun going down behind her'],
  ['king', 'The stone king in the home bay'],
  ['longneck', 'Longnecks in the valley'],
];
const reel = $('reel');
reel.innerHTML = shots.map(([f, t]) =>
  `<figure><img src="img/lt-${f}.jpg" width="960" height="600" loading="lazy" alt=""><figcaption>${t}</figcaption></figure>`).join('');
const slide = n => reel.scrollBy({left: n * (reel.firstElementChild.offsetWidth + 14), behavior: paused ? 'auto' : 'smooth'});
$('back').onclick = () => slide(-1);
$('next').onclick = () => slide(1);
reel.onkeydown = e => {
  const n = {ArrowLeft: -1, ArrowRight: 1}[e.key];
  if (n) { e.preventDefault(); slide(n); }
};
/* it moves along by itself until someone takes over */
let hands = false;
for (const e of ['pointerdown', 'wheel', 'keydown', 'focusin']) for (const el of [reel, $('back').parentElement]) el.addEventListener(e, () => { hands = true; }, {passive: true});
setInterval(() => {
  const r = reel.getBoundingClientRect();
  if (hands || paused || document.hidden || r.top > innerHeight || r.bottom < 0) return;
  if (reel.scrollLeft + reel.clientWidth > reel.scrollWidth - 20) reel.scrollTo({left: 0, behavior: 'smooth'}); else slide(1);
}, 3800);

/* ---------- The sea ---------- */
const frag = `
precision highp float;
uniform vec2 size, lamp; uniform float time, hour, turn; uniform vec3 rip[6];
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
vec2 sunAt(){ return vec2(size.x > size.y ? .80 : .62, H + .43 - .86*hour); }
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
  vec2 sun = sunAt(), moon = vec2(size.x > size.y ? .80 : .74, mix(.3, size.x > size.y ? .80 : .68, smoothstep(.55, 1., hour)));
  vec3 c;
  if(p.y > H){
    c = sky(p, wide);
    if(dark > 0.){
      vec2 g = p*size/ (size.y/210.), id = floor(g);
      float h = hash(id);
      float s = step(.982, h)*smoothstep(.45, .05, length(fract(g) - .5));
      c += dark*s*(.55 + .45*sin(time*2. + h*900.))*smoothstep(H, H + .3, p.y);
      vec2 md = (p - moon)*vec2(wide, 1.); float m = length(md);
      c += dark*vec3(.45,.55,.8)*.5*exp(-m*8.);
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
    for(int i=0;i<6;i++){                                   // rings from the pointer and cannonballs
      float age = rip[i].z; if(age < 0. || age > 3.) continue;
      float zc = .11/(H - rip[i].y + .006);
      vec2 to = w - vec2((rip[i].x - .5)*wide*zc*6.5, zc*6.5); float far = length(to) + .001, off = far - age*1.5;
      n += to/far*sin(off*11.)*exp(-off*off*5.)*exp(-age*1.3)*2.6;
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
  float on = smoothstep(.36, .72, hour);
  if(on > 0.){                                              // the lamp turns: left, towards you, right, away
    vec2 v = (p - lamp)*vec2(wide, 1.); float r = length(v), side = cos(turn), front = max(0., sin(turn));
    float reach = abs(side), way = v.x*sign(side);
    float beam = way > 0. ? exp(-pow((v.y + way*.05)/(.010 + way*.115), 2.)) : 0.;
    float sea = step(H, p.y)*.85 + .15;
    c += on*vec3(1.,.85,.52)*(beam*sea*.62*exp(-r*(.35 + .5/(reach + .15)))*smoothstep(0., .35, reach)
         + (.45 + 1.1*pow(front, 6.))*exp(-r*(20. - 13.*pow(front, 6.))));
    if(p.y < H) c += on*vec3(1.,.8,.45)*exp(-pow((p.x - lamp.x)*wide/(.03 + (H - p.y)*.25), 2.))*(.10 + .30*front)*smoothstep(0., .03, H - p.y);
  }
  c += (hash(gl_FragCoord.xy) - .5)/255.;
  gl_FragColor = vec4(c, 1.);
}`;

const sea = $('sea'), hero = $('top'), dial = $('hour'), when = $('when'), ship = $('ship'), sun = $('sun'), moon = $('moon');
const gl = sea.getContext('webgl', {antialias: false, powerPreference: 'low-power'});
/* it opens in daylight and the sun goes down as the ship sails in */
let kick = 0;
let hour = paused ? .46 : .06, sail = paused ? 1 : 0, touched = paused, clock = 8, draw = () => {};

/* the drawn ship and lighthouse take their colours from the hour */
const tones = {
  sail: ['#fffaf0', '#ffdcb0', '#6f80ad'], hull: ['#8a3b22', '#5a2430', '#10162f'], gold: ['#f6c04d', '#f0a040', '#5a5f86'],
  iron: ['#33231f', '#2c1a2c', '#070b1a'], stripe: ['#d8432f', '#c23a35', '#4a2c4e'], rock: ['#5d6a5e', '#4a3444', '#0b1226'],
  band: ['#1d5f94', '#2f3a74', '#17224a'], wood: ['#5b3420', '#48262a', '#141a35'], foam: ['#ffffff', '#ffe3c8', '#7f97cc'],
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
const lit = () => hero.style.setProperty('--lit', ease(.3, .62, hour));
const name = () => {
  const v = +dial.value;
  when.textContent = v < 18 ? 'Midday' : v < 36 ? 'Afternoon' : v < 53 ? 'Sunset' : v < 70 ? 'Nightfall' : 'Night';
  dial.setAttribute('aria-valuetext', when.textContent);
};
dial.value = hour * 100; paint(); lit(); name();

const rings = Array.from({length: 6}, () => [0, 0, 9]); let ringAt = 0;
const ring = (x, y) => { rings[ringAt] = [x, y, 0]; ringAt = (ringAt + 1) % 6; };   // 0 to 1, from the bottom left

if (gl) {
  const make = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; };
  const prog = gl.createProgram();
  gl.attachShader(prog, make(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }'));
  gl.attachShader(prog, make(gl.FRAGMENT_SHADER, frag));
  gl.linkProgram(prog);
  if (gl.getProgramParameter(prog, gl.LINK_STATUS)) {
    gl.useProgram(prog);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(prog, 'a'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    const U = {}; for (const n of ['size', 'time', 'hour', 'turn', 'lamp', 'rip']) U[n] = gl.getUniformLocation(prog, n);
    const lampEl = document.querySelector('.lamp');
    let scale = Math.min(devicePixelRatio || 1, 2), slow = 0;
    const fit = () => {
      const box = hero.getBoundingClientRect(), l = lampEl.getBoundingClientRect();
      sea.width = Math.round(box.width * scale); sea.height = Math.round(box.height * scale);
      gl.viewport(0, 0, sea.width, sea.height);
      gl.uniform2f(U.size, sea.width, sea.height);
      gl.uniform2f(U.lamp, (l.left + l.width / 2 - box.left) / box.width, 1 - (l.top + l.height / 2 - box.top) / box.height);
    };
    draw = (t, dt) => {
      /* step the resolution down on slower graphics chips */
      if (dt >= .045) slow++; else if (slow) slow--;
      if (slow > 40 && scale > .8) { scale = Math.max(.8, scale * .75); slow = 0; fit(); }
      gl.uniform1f(U.time, t * 1.5); gl.uniform1f(U.turn, t * .75); gl.uniform1f(U.hour, hour);
      gl.uniform3fv(U.rip, rings.flat());
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    const sizer = new ResizeObserver(fit); sizer.observe(hero); fit();
  }
}

/* ---------- Everything drawn over the sea: gulls, smoke, splashes, and whatever comes up at night ---------- */
const LINE = .63;   // the horizon, as a share of the height
const gulls = Array.from({length: 6}, (_, i) => ({x: rand(0, 1), y: rand(.10, .46), s: rand(.6, 1.25), p: i * 2.1}));
let puffs = [], drops = [], balls = [], star = null, nextStar = 0, up = 0, scared = 0;

const tentacle = (c, x, base, tall, lean, t, k) => {
  const N = 26, pts = []; let a = -Math.PI / 2 + lean * .15, px = x, py = base + tall * (1 - up) * 1.15;
  for (let i = 0; i <= N; i++) {
    const f = i / N; pts.push([px, py, a, (1 - f * .9) * tall * .062]);
    a += lean * (.012 + .16 * f * f * f) + Math.sin(t * 1.25 + k * 2 - i * .28) * .042 * (.3 + f);
    px += Math.cos(a) * tall / N; py += Math.sin(a) * tall / N;
  }
  const side = (p, d, r = 1) => [p[0] + Math.cos(p[2] + d * Math.PI / 2) * p[3] * r, p[1] + Math.sin(p[2] + d * Math.PI / 2) * p[3] * r];
  const shape = (l, r) => { c.beginPath(); pts.forEach(p => c.lineTo(...side(p, -1, l))); [...pts].reverse().forEach(p => c.lineTo(...side(p, 1, r))); c.closePath(); c.fill(); };
  c.save(); c.beginPath(); c.rect(0, 0, 1e4, base); c.clip();
  const inner = lean > 0 ? 1 : -1;
  c.fillStyle = '#7a2b4e'; shape(1, 1);
  c.fillStyle = '#a8456a'; shape(inner < 0 ? 1 : -.25, inner < 0 ? -.25 : 1);
  c.fillStyle = '#f0b9b4';
  for (let i = 1; i < N - 1; i++) { const q = side(pts[i], inner, .62); c.beginPath(); c.ellipse(q[0], q[1], pts[i][3] * .26, pts[i][3] * .17, pts[i][2], 0, 7); c.fill(); }
  c.restore();
  c.strokeStyle = `rgba(190,215,255,${.55 * up})`; c.lineWidth = 2;
  for (const q of [1, 1.6]) { c.beginPath(); c.ellipse(x, base, tall * .085 * q + Math.sin(t * 2 + k) * 3, tall * .02 * q, 0, 0, 7); c.stroke(); }
};

scene($('fx'), hero, (c, w, h, t, dt) => {
  clock += dt;
  /* the opening: about seven seconds, and any touch of the slider ends it */
  if (sail < 1) sail = Math.min(1, sail + dt / 7);
  if (!touched) { hour = .06 + .40 * ease(.12, 1, sail); dial.value = hour * 100; name(); paint(); lit(); if (sail === 1) touched = true; }
  else { const want = dial.value / 100; if (Math.abs(want - hour) > .001) { const go = (want - hour) * Math.min(1, dt * 2.6), top = dt * .3; hour += paused ? want - hour : Math.max(-top, Math.min(top, go)); paint(); lit(); } }
  const come = 1 - Math.pow(1 - sail, 3); kick = Math.max(0, kick - dt * .7);
  ship.style.transform = `translate(${(come - 1) * w * .20 + Math.sin(t * .31) * w * .012}px,${Math.sin(t * .95) * 7 - (1 - come) * h * .07}px) rotate(${Math.sin(t * .75) * 1.7 + kick * Math.sin(kick * 9) * 3}deg) scale(${.24 + .76 * come})`;
  /* the sun and moon are real pictures over the sea, so they stay sharp at any size */
  const wide = w > h, S1 = Math.min(h * .15, w * .24), sx = (wide ? .80 : .62) * w, sy = h * (.20 + .86 * hour);
  sun.style.transform = `translate(${sx - S1 / 2}px,${sy - S1 / 2}px) scale(${S1 / 200})`;
  sun.style.setProperty('--warm', ease(.12, .46, hour));
  const M = Math.min(h * .17, w * .27), my = h * (1 - (.3 + ((wide ? .80 : .68) - .3) * ease(.55, 1, hour)));
  moon.style.transform = `translate(${(wide ? .80 : .74) * w - M / 2}px,${my - M / 2}px) scale(${M / 320})`;
  moon.style.opacity = ease(.56, .76, hour);
  for (const r of rings) r[2] += dt;
  draw(clock, dt);

  const dark = ease(.6, .82, hour), day = 1 - ease(.52, .68, hour), B = ship.getBoundingClientRect(), O = hero.getBoundingClientRect();
  const S = {x: B.left - O.left, y: B.top - O.top, w: B.width, h: B.height}, water = S.y + S.h * .905;

  /* wake */
  c.strokeStyle = `rgba(255,245,225,${.5 - .25 * dark})`; c.lineCap = 'round';
  for (let i = 0; i < 7; i++) {
    const f = (t * .22 + i / 7) % 1, len = S.w * (.10 + .10 * f);
    c.globalAlpha = Math.sin(f * Math.PI) * (.5 + .5 * (1 - come)); c.lineWidth = 2.5 - f * 1.5;
    const x = S.x + S.w * (.16 - f * .5), y = water + S.h * (.01 + .022 * (i % 3) + .05 * f);
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x - len / 2, y + 4 * Math.sin(t * 2 + i), x - len, y); c.stroke();
  }
  c.globalAlpha = 1;

  /* gulls */
  if (day > 0) {
    const lit = ease(.1, .42, hour); c.strokeStyle = `rgba(${255 - 205 * lit},${255 - 225 * lit},${255 - 200 * lit},${.9 * day})`;
    for (const g of gulls) {
      g.x += dt * .012 * g.s; if (g.x > 1.08) { g.x = -.08; g.y = rand(.10, .46); }
      const s = g.s * Math.max(9, w * .010), x = g.x * w, y = g.y * h + Math.sin(t * .6 + g.p) * 9, glide = ease(-.2, .5, Math.sin(t * .5 + g.p)), f = Math.sin(t * 7 * g.s + g.p) * glide;
      c.lineWidth = s * .17; c.beginPath(); c.moveTo(x - s, y - s * .35 * f - s * .1); c.quadraticCurveTo(x - s * .45, y - s * (.5 + .25 * f), x, y);
      c.quadraticCurveTo(x + s * .45, y - s * (.5 + .25 * f), x + s, y - s * .35 * f - s * .1); c.stroke();
    }
  }

  /* shooting stars */
  if (dark > .5 && !star && t > nextStar) star = {x: rand(.3, .95) * w, y: rand(.04, .25) * h, l: 0};
  if (star) {
    star.l += dt / .8; const x = star.x - star.l * w * .16, y = star.y + star.l * h * .10, g = c.createLinearGradient(x, y, x + w * .07, y - h * .044);
    g.addColorStop(0, `rgba(255,255,255,${.95 * Math.sin(Math.min(1, star.l) * Math.PI) * dark})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.strokeStyle = g; c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x + w * .07, y - h * .044); c.stroke();
    if (star.l >= 1) { star = null; nextStar = t + rand(1.5, 5); }
  }

  /* the thing in the water */
  scared = Math.max(0, scared - dt); const want = hour > .74 && touched && !scared ? 1 : 0;
  up += (want - up) * Math.min(1, dt * (want ? .8 : 3)); if (up < .002) up = 0;
  if (up) {
    const T = Math.min(h * .40, S.w * .92), mid = S.x + S.w * .5;
    tentacle(c, mid - S.w * .36, water - S.h * .06, T * .92, 1, t, 0);
    tentacle(c, mid + S.w * .12, water - S.h * .08, T * 1.02, -1, t, 1);
    tentacle(c, mid + S.w * .58, water - S.h * .02, T * .9, -1, t, 2);
    if (w > 820) tentacle(c, mid + S.w * .84, water + S.h * .04, T * .55, -1, t, 3);
  }

});

/* cannonballs, splashes and smoke, in front of the ship */
scene($('front'), hero, (c, w, h, t, dt) => {
  const dark = ease(.6, .82, hour);
  balls = balls.filter(b => {
    b.wait -= dt; if (b.wait > 0) return true;
    if (!b.l) { c.fillStyle = '#ffe9a8'; c.beginPath(); c.arc(b.x, b.y, 17, 0, 7); c.fill(); c.fillStyle = '#ff9a3c'; c.beginPath(); c.arc(b.x, b.y, 9, 0, 7); c.fill(); }
    if (!b.l) for (let i = 0; i < 9; i++) puffs.push({x: b.x, y: b.y, u: rand(-26, 26), v: rand(-26, 12), r: rand(5, 11), l: 0});
    b.l += dt / .85; const x = b.x + (b.tx - b.x) * b.l, y = b.y + (b.ty - b.y) * b.l - Math.sin(b.l * Math.PI) * h * .13;
    c.fillStyle = '#15101c'; c.beginPath(); c.arc(x, y, 3 + 7 * b.l, 0, 7); c.fill();
    if (b.l < 1) return true;
    ring(b.tx / w, 1 - b.ty / h); for (let i = 0; i < 26; i++) drops.push({x: b.tx + rand(-6, 6), y: b.ty, u: rand(-70, 70), v: rand(-330, -90), r: rand(1.5, 4.5), end: b.ty});
    return false;
  });
  c.fillStyle = `rgba(${235 - 60 * dark},248,255,.9)`;
  drops = drops.filter(d => { d.v += 620 * dt; d.x += d.u * dt; d.y += d.v * dt; c.beginPath(); c.arc(d.x, d.y, d.r, 0, 7); c.fill(); return d.y < d.end + 4; });
  puffs = puffs.filter(p => {
    p.l += dt / 1.7; p.x += p.u * dt; p.y += p.v * dt - 12 * dt; p.u *= 1 - dt; p.v *= 1 - dt;
    c.fillStyle = `rgba(${250 - 90 * dark},${240 - 80 * dark},${232 - 50 * dark},${.62 * Math.max(0, 1 - p.l)})`; c.beginPath(); c.arc(p.x, p.y, p.r * (1 + p.l * 2.6), 0, 7); c.fill();
    return p.l < 1;
  });
});

ship.onclick = () => {
  const B = ship.getBoundingClientRect(), O = hero.getBoundingClientRect(), x = B.left - O.left, y = B.top - O.top;
  [.30, .43, .55, .67, .79].forEach((f, i) => balls.push({x: x + B.width * f, y: y + B.height * .755, tx: x + B.width * (f + rand(-.35, .25)), ty: O.height * rand(.80, .90), l: 0, wait: .001 + i * .13}));
  kick = 1;
  if (up > .3) scared = 5;
};
let lastRing = 0;
hero.onpointermove = e => {
  const r = hero.getBoundingClientRect(), y = 1 - (e.clientY - r.top) / r.height;
  if (paused || y > .35 || e.timeStamp - lastRing < 190) return;
  lastRing = e.timeStamp; ring((e.clientX - r.left) / r.width, y);
};
dial.oninput = () => { touched = true; name(); if (paused) wakers.forEach(f => f()); };

/* the swell between the sea and Low Tide */
const crest = (y, a, n) => { let d = `M0 90V${y}`; for (let i = 0, s = 2400 / n; i < n; i++) d += `q${s / 4} ${-a} ${s / 2} 0t${s / 2} 0`; return d + 'V90z'; };
$('w1').setAttribute('d', crest(34, 26, 8)); $('w2').setAttribute('d', crest(52, 24, 6));

/* ---------- Live backdrops: each one notices the pointer ---------- */
const pen = {x: -9999, y: -9999};
addEventListener('pointermove', e => { pen.x = e.clientX; pen.y = e.clientY; }, {passive: true});
const point = el => { const r = el.getBoundingClientRect(); return [pen.x - r.left, pen.y - r.top]; };
const some = (w, a, b) => Math.round(Math.min(b, Math.max(a, w / 14)));

{ /* under Low Tide: light shafts, bubbles, a shoal that scatters, and something large going past */
  const el = $('tide-live'), box = el.parentElement, bubbles = [], fish = [];
  const beast = (c, x, y, s, t, col) => {
    c.fillStyle = col; c.beginPath();
    for (let i = 0; i <= 40; i++) { const u = i / 40, k = Math.sin(Math.PI * Math.pow(u, .55)) * s * .11 * (1 - u * .35) + s * .004; c.lineTo(x - u * s, y + Math.sin(t * 1.3 - u * 5) * s * .045 * (.25 + u) - k); }
    for (let i = 40; i >= 0; i--) { const u = i / 40, k = Math.sin(Math.PI * Math.pow(u, .55)) * s * .10 * (1 - u * .35) + s * .004; c.lineTo(x - u * s, y + Math.sin(t * 1.3 - u * 5) * s * .045 * (.25 + u) + k); }
    c.fill();
    const f = Math.sin(t * 1.1) * .35, ty = y + Math.sin(t * 1.3 - 5) * s * .056;
    c.beginPath(); c.moveTo(x - s * .97, ty); c.quadraticCurveTo(x - s * 1.08, ty - s * .05, x - s * 1.14, ty - s * .12); c.quadraticCurveTo(x - s * 1.08, ty, x - s * 1.14, ty + s * .12); c.quadraticCurveTo(x - s * 1.06, ty + s * .04, x - s * .97, ty); c.fill();
    c.beginPath(); c.moveTo(x - s * .26, y + s * .05); c.quadraticCurveTo(x - s * .34, y + s * (.2 + f * .1), x - s * .48, y + s * (.24 + f * .16)); c.quadraticCurveTo(x - s * .42, y + s * .1, x - s * .38, y + s * .05); c.fill();
  };
  scene(el, box, (c, w, h, t, dt) => {
    const top = Math.min(h * .4, w * .5), [mx, my] = point(el);
    while (bubbles.length < some(w, 26, 80)) bubbles.push({x: rand(0, w), y: rand(top, h), r: rand(1.5, 7), v: rand(18, 60), p: rand(0, 6)});
    while (fish.length < some(w, 14, 46)) fish.push({x: rand(0, w), y: rand(top, h), v: rand(28, 70), s: rand(7, 15), p: rand(0, 6), dy: 0});
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 7; i++) {
      const x = w * (i + .5) / 7 + Math.sin(t * .22 + i * 2) * w * .07, a = .05 + .045 * Math.sin(t * .6 + i * 1.7), g = c.createLinearGradient(0, top * .8, 0, h * .85);
      g.addColorStop(0, 'rgba(120,235,240,0)'); g.addColorStop(.25, `rgba(120,235,240,${a})`); g.addColorStop(1, 'rgba(90,150,255,0)');
      c.fillStyle = g; c.beginPath(); c.moveTo(x, top * .8); c.lineTo(x + w * .05, top * .8); c.lineTo(x - w * .10, h * .85); c.lineTo(x - w * .24, h * .85); c.fill();
    }
    c.globalCompositeOperation = 'source-over';
    const S = Math.min(w * .6, 760), trip = (t * 46 + w * .45) % (w + S * 2.6);
    beast(c, trip, top + (h - top) * .32 + Math.sin(t * .3) * 26, S, t, 'rgba(4,20,48,.34)');
    for (const f of fish) {
      const dx = f.x - mx, dy = f.y - my, d = Math.hypot(dx, dy), fear = d < 150 ? (150 - d) / 150 : 0;
      f.dy += (Math.sign(dy) * fear * 170 - f.dy) * Math.min(1, dt * 5); f.y += (f.dy + Math.sin(t + f.p) * 7) * dt; f.x -= f.v * (1 + fear * 5) * dt;
      if (f.x < -30) { f.x = w + 30; f.y = rand(top, h); }
      const q = f.s, k = Math.sin(t * (7 + fear * 14) + f.p) * q * .3; c.fillStyle = 'rgba(160,240,235,.42)';
      c.beginPath(); c.moveTo(f.x - q, f.y); c.quadraticCurveTo(f.x, f.y - q * .6, f.x + q, f.y); c.lineTo(f.x + q * 1.6, f.y - q * .4 + k); c.lineTo(f.x + q * 1.6, f.y + q * .4 + k); c.lineTo(f.x + q, f.y); c.quadraticCurveTo(f.x, f.y + q * .6, f.x - q, f.y); c.fill();
    }
    c.lineWidth = 1.3;
    for (const b of bubbles) {
      b.y -= b.v * dt; if (b.y < top) { b.y = h; b.x = rand(0, w); }
      const x = b.x + Math.sin(t * 1.6 + b.p) * 9; c.strokeStyle = 'rgba(200,250,255,.42)'; c.beginPath(); c.arc(x, b.y, b.r, 0, 7); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.5)'; c.beginPath(); c.arc(x - b.r * .3, b.y - b.r * .35, b.r * .2, 0, 7); c.fill();
    }
  });
}

{ /* Night Shift: a clear sky and shooting stars */
  const el = $('night-live'), stars = []; let shot = null, wait = 1;
  scene(el, el.parentElement, (c, w, h, t, dt) => {
    while (stars.length < some(w, 60, 130)) stars.push([Math.random(), Math.random(), rand(.6, 1.9), rand(0, 6), rand(.6, 2.4)]);
    c.fillStyle = '#dfe9ff';
    for (const [x, y, r, p, v] of stars) { c.globalAlpha = .3 + .5 * Math.pow(.5 + .5 * Math.sin(t * v + p), 2); c.beginPath(); c.arc(((x + t * .0015) % 1) * w, y * h, r, 0, 7); c.fill(); }
    c.globalAlpha = 1; c.globalCompositeOperation = 'lighter';
    if ((wait -= dt) < 0) { wait = rand(1.4, 4); shot = {x: rand(.1, .9) * w, y: rand(.25, .7) * h, a: 1, d: Math.random() < .5 ? -1 : 1}; }
    if (shot) {
      shot.x += shot.d * 620 * dt; shot.y += 250 * dt; shot.a -= dt * 1.1;
      if (shot.a <= 0) shot = null; else { const s = c.createLinearGradient(shot.x, shot.y, shot.x - shot.d * 170, shot.y - 68); s.addColorStop(0, `rgba(255,255,255,${shot.a})`); s.addColorStop(1, 'rgba(140,170,255,0)'); c.strokeStyle = s; c.lineWidth = 2.2; c.beginPath(); c.moveTo(shot.x, shot.y); c.lineTo(shot.x - shot.d * 170, shot.y - 68); c.stroke(); }
    }
    c.globalCompositeOperation = 'source-over';
  });
}

{ /* Cyrus: thoughts running along a loose net that leans towards the pointer */
  const el = $('cyrus-live'), dots = [];
  scene(el, el.parentElement, (c, w, h, t, dt) => {
    const [mx, my] = point(el), R = 150;
    while (dots.length < some(w, 30, 84)) dots.push({x: rand(0, w), y: rand(0, h), u: rand(-16, 16), v: rand(-16, 16)});
    for (const d of dots) {
      const m = Math.hypot(mx - d.x, my - d.y), k = m < 240 && m > 40 ? 26 / m : 0;
      d.x = (d.x + (d.u + (mx - d.x) * k) * dt + w) % w; d.y = (d.y + (d.v + (my - d.y) * k) * dt + h) % h;
    }
    c.lineWidth = 1;
    for (let i = 0; i < dots.length; i++) for (let j = i + 1; j < dots.length; j++) {
      const a = dots[i], b = dots[j], d = Math.hypot(a.x - b.x, a.y - b.y); if (d > R) continue;
      const k = 1 - d / R; c.strokeStyle = `rgba(79,190,255,${k * .34})`; c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.stroke();
      if ((i * 7 + j) % 4 === 0) { const u = (t * .7 + i * .37) % 1; c.fillStyle = `rgba(190,245,255,${k})`; c.beginPath(); c.arc(a.x + (b.x - a.x) * u, a.y + (b.y - a.y) * u, 1.9, 0, 7); c.fill(); }
    }
    waves = waves.filter(q => {
      q.r += (q.big ? 900 : 480) * dt; const far = Math.max(w, h) * (q.big ? .9 : .35), a = 1 - q.r / far; if (a <= 0) return false;
      c.strokeStyle = `rgba(120,225,255,${a * (q.big ? .8 : .5)})`; c.lineWidth = q.big ? 5 * a + 1 : 2; c.beginPath(); c.arc(q.x, q.y, q.r, 0, 7); c.stroke(); c.lineWidth = 1;
      for (const d of dots) { const x = d.x - q.x, y = d.y - q.y, m = Math.hypot(x, y) || 1; if (Math.abs(m - q.r) < 50) { d.x += x / m * 130 * a * dt * 3; d.y += y / m * 130 * a * dt * 3; } }
      return true;
    });
    c.fillStyle = 'rgba(110,215,255,.75)'; for (const d of dots) { c.beginPath(); c.arc(d.x, d.y, 1.8, 0, 7); c.fill(); }
  });
}

{ /* the end: sparks going up */
  const el = $('end-live'), sparks = [];
  scene(el, el.parentElement, (c, w, h, t, dt) => {
    while (sparks.length < some(w, 26, 70)) sparks.push({x: rand(0, w), y: rand(0, h), r: rand(1.2, 4), v: rand(16, 60), p: rand(0, 6)});
    for (const s of sparks) {
      s.y -= s.v * dt; if (s.y < -5) { s.y = h + 5; s.x = rand(0, w); }
      c.fillStyle = `rgba(255,243,205,${.25 + .45 * Math.pow(.5 + .5 * Math.sin(t * 2 + s.p), 2)})`; c.beginPath(); c.arc(s.x + Math.sin(t * .9 + s.p) * 16, s.y, s.r, 0, 7); c.fill();
    }
  });
}

/* ---------- Footage from the games: plays only while it can be seen ---------- */
for (const v of document.querySelectorAll('video')) {
  let seen = false;
  const play = () => { if (seen && !paused) v.play().catch(() => {}); else v.pause(); };
  const watch = new IntersectionObserver(e => { seen = e[0].isIntersecting; play(); }, {rootMargin: '120px'});
  watch.observe(v); wakers.push(play);
}

/* words and pictures settle into place as they scroll in */
const rise = new IntersectionObserver(es => { for (const e of es) if (e.isIntersecting) { e.target.classList.remove('soon'); rise.unobserve(e.target); } }, {rootMargin: '0px 0px -8% 0px'});
if (!paused) for (const p of document.querySelectorAll('.split > *, .pitch > *, .pair > *, .reel, .two section > :not(canvas)')) { p.classList.add('rise', 'soon'); rise.observe(p); }

/* pictures lean towards the pointer */
for (const p of document.querySelectorAll('.lead, .pair img, .two img, .clip')) {
  p.onpointermove = e => {
    if (paused || e.pointerType === 'touch') return;
    const r = p.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
    p.style.rotate = `${-y} ${x} 0 ${Math.hypot(x, y) * 16}deg`; p.style.scale = 1.03;
  };
  p.onpointerleave = () => { p.style.rotate = p.style.scale = ''; };
}

/* ---------- Cyrus's face, loaded when it's nearly on screen ---------- */
const clap = $('clap'); let brainSeen = false, timers = [];
const later = (ms, f) => timers.push(setTimeout(f, ms));
const nap = () => { if (window.CyrusFace) window.CyrusFace.asleep = paused || !brainSeen; };
/* Two claps wake it: tap the button twice, or clap for real with the microphone on. */
const say = $('say'), ears = $('ears'), hint = $('hint'), label = clap.querySelector('span'), room = $('cyrus');
const lines = [
  "Hello. I'm Cyrus, and I'm wide awake. What are we building today?",
  'Two claps, loud and clear. Good to see you again. How can I help?',
  'Awake again. I was having a lovely rest. What do you need?',
];
let audio = null, turn = 0, claps = 0, awake = false, mic = null, waves = [];
const sound = () => { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); return audio; };
const wave = big => { const r = room.getBoundingClientRect(), f = $('brain').getBoundingClientRect(); waves.push({x: f.left - r.left + f.width / 2, y: f.top - r.top + f.height / 2, r: 30, big}); };
const smack = () => { /* a hand clap made from a short burst of noise */
  const a = sound(), n = a.createBuffer(1, a.sampleRate * .12, a.sampleRate), d = n.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.exp(-i / a.sampleRate * 55);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(); s.buffer = n; f.type = 'bandpass'; f.frequency.value = 1500; f.Q.value = .8; g.gain.value = .8;
  s.connect(f).connect(g).connect(a.destination); s.start();
};
const powerUp = () => { /* power coming up */
  const a = sound(), t = a.currentTime;
  for (const [f, w, v] of [[55, 'sawtooth', .10], [110, 'sine', .20], [165, 'triangle', .09], [440, 'sine', .035]]) {
    const o = a.createOscillator(), l = a.createBiquadFilter(), g = a.createGain(); o.type = w; l.type = 'lowpass';
    o.frequency.setValueAtTime(f * .5, t); o.frequency.exponentialRampToValueAtTime(f * 2, t + 1.1); l.frequency.setValueAtTime(180, t); l.frequency.exponentialRampToValueAtTime(3200, t + 1);
    g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .7); g.gain.exponentialRampToValueAtTime(.0001, t + 1.7); o.connect(l).connect(g).connect(a.destination); o.start(t); o.stop(t + 1.8);
  }
};
const rest = () => {
  const b = window.CyrusFace; awake = false; claps = 0; if (b) { b.sound(0); b.set('idle'); }
  room.classList.remove('awake'); clap.dataset.n = 0; say.textContent = 'Asleep'; label.textContent = mic ? 'Listening for two claps' : 'Tap twice to wake it';
};
const speak = async () => {
  const b = window.CyrusFace, i = turn++ % lines.length, a = sound(), words = lines[i].split(' ');
  let buf = null; try { buf = await a.decodeAudioData(await (await fetch(`wake-${i + 1}.mp3`)).arrayBuffer()); } catch { /* no sound file: the words still show */ }
  if (!awake) return;
  const long = buf ? buf.duration : 4; b.set('speaking'); say.textContent = '';
  words.forEach((w, k) => later(long * 920 * k / words.length, () => { const e = document.createElement('b'); e.textContent = w + ' '; say.append(e); }));
  if (buf) {
    const s = a.createBufferSource(), m = a.createAnalyser(), d = new Float32Array(1024); let on = true; s.buffer = buf; m.fftSize = 1024; s.connect(m).connect(a.destination); s.start(); s.onended = () => { on = false; };
    const hear = () => { if (!on || !awake) return b.sound(0); m.getFloatTimeDomainData(d); let q = 0; for (const v of d) q += v * v; b.sound(Math.min(1, Math.sqrt(q / d.length) * 4.5)); requestAnimationFrame(hear); }; hear();
  }
  later(long * 1000 + 500, () => b.set('listening')); later(long * 1000 + 4500, rest);
};
const rouse = () => {
  const b = window.CyrusFace; if (!b || awake) return;
  timers.forEach(clearTimeout); timers = []; awake = true; clap.dataset.n = 2; label.textContent = 'Awake';
  say.textContent = 'Waking up'; room.classList.add('awake'); b.burst(); wave(true); powerUp();
  later(180, () => { b.burst(); wave(true); }); later(420, () => { b.set('listening'); wave(true); }); later(950, speak);
};
const heard = real => {
  if (awake || !window.CyrusFace) return;
  if (!real) smack();
  if (++claps === 1) {
    window.CyrusFace.burst(); wave(false); clap.dataset.n = 1; say.textContent = 'Once more'; timers.push(setTimeout(rest, 2200));
  } else rouse();
};
clap.onclick = () => heard(false);
const deaf = () => { if (!mic) return; mic.stream.getTracks().forEach(t => t.stop()); mic.node.disconnect(); mic = null; ears.setAttribute('aria-pressed', 'false'); ears.textContent = 'Clap for real'; hint.textContent = 'The microphone is off.'; if (!awake) rest(); };
ears.onclick = async () => {
  if (mic) return deaf();
  let stream = null; ears.disabled = true;
  try {
    const a = sound();
    stream = await navigator.mediaDevices.getUserMedia({audio: {echoCancellation: false, noiseSuppression: false, autoGainControl: false}});
    await a.audioWorklet.addModule('clap.js?v=7');
    const node = new AudioWorkletNode(a, 'claps', {numberOfOutputs: 0}); a.createMediaStreamSource(stream).connect(node);
    node.port.onmessage = ({data}) => { if (awake) return; if (data.what === 'one') { claps = 0; timers.forEach(clearTimeout); heard(true); } else if (data.what === 'two') { claps = 1; heard(true); } };
    mic = {stream, node}; ears.setAttribute('aria-pressed', 'true'); ears.textContent = 'Stop listening'; label.textContent = 'Listening for two claps'; hint.textContent = 'It only listens for claps. Nothing is recorded or sent.';
  } catch { if (stream) stream.getTracks().forEach(t => t.stop()); hint.textContent = "I couldn't use the microphone, so tap the button twice instead."; }
  ears.disabled = false;
};
const near = new IntersectionObserver(e => {
  if (!e[0].isIntersecting) return; near.disconnect();
  const s = document.createElement('script'); s.src = 'brain.js?v=7';
  s.onload = () => { window.CyrusFace = Brain; nap(); };
  document.body.append(s);
}, {rootMargin: '900px'});
near.observe($('brain'));
let greeted = false;
const face = new IntersectionObserver(e => {
  brainSeen = e[0].isIntersecting; nap();
  if (!brainSeen) deaf();
  if (brainSeen && e[0].intersectionRatio > .55 && !greeted && !paused) { greeted = true; setTimeout(() => { if (window.CyrusFace && !awake) { window.CyrusFace.burst(); wave(false); } }, 500); }
}, {threshold: [0, .6]});
face.observe($('brain')); wakers.push(nap);

/* ---------- Fireflies ---------- */
const home = $('fireflies');
const bugs = Array.from({length: 30}, (_, i) => ({x: Math.random(), y: Math.random(), a: Math.random() * 6.3, s: rand(.5, 1.5), p: i * 1.7}));
const dot = document.createElement('canvas'); dot.width = dot.height = 64;
{
  const d = dot.getContext('2d'), g = d.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, '#fffbe0'); g.addColorStop(.12, '#ffe27a'); g.addColorStop(.3, '#ffc93a55'); g.addColorStop(1, '#ffc93a00');
  d.fillStyle = g; d.fillRect(0, 0, 64, 64);
}
let mouse = null;
scene($('swarm'), home, (c, w, h, t, dt) => {
  for (const b of bugs) {
    b.a += Math.sin(t * 1.1 + b.p) * 3 * dt;
    if (mouse) { const dx = mouse[0] - b.x * w, dy = mouse[1] - b.y * h; if (Math.hypot(dx, dy) < 260) b.a += Math.sin(Math.atan2(dy, dx) - b.a) * 3.6 * dt; }
    b.x = (b.x + Math.cos(b.a) * b.s * 60 * dt / w + 1) % 1; b.y = (b.y + Math.sin(b.a) * b.s * 60 * dt / h + 1) % 1;
    c.globalAlpha = .35 + .65 * Math.max(0, Math.sin(t * 1.4 + b.p));
    const r = 26 + b.s * 26; c.drawImage(dot, b.x * w - r / 2, b.y * h - r / 2, r, r);
  }
  c.globalAlpha = 1;
});
home.onpointermove = e => { const r = home.getBoundingClientRect(); mouse = [e.clientX - r.left, e.clientY - r.top]; };
home.onpointerleave = () => { mouse = null; };

/* ---------- Tape: made-up candles printing across the background ---------- */
const tape = []; let price = 0, wide = 0;
const print = () => { const o = price; price += rand(-1, 1) - price * .07; return {o, c: price, hi: Math.max(o, price) + rand(.1, .6), lo: Math.min(o, price) - rand(.1, .6)}; };
scene(document.querySelector('.tape .bg'), $('tape'), (c, w, h, t, dt) => {
  const step = 34; wide += dt * 26;
  while (tape.length < w / step + 3) tape.push(print());
  while (wide > step) { wide -= step; tape.shift(); tape.push(print()); }
  const y = v => h * .5 - v * h * .085;
  tape.forEach((k, i) => {
    const x = i * step - wide; c.fillStyle = k.c > k.o ? '#d68f27' : '#f4bd62';
    c.fillRect(x + 9, y(k.hi), 2, y(k.lo) - y(k.hi)); c.fillRect(x, y(Math.max(k.o, k.c)), 20, Math.max(3, Math.abs(y(k.o) - y(k.c))));
  });
});

/* ---------- Shoal: a shoal ---------- */
const fish = Array.from({length: 26}, (_, i) => ({x: Math.random(), y: rand(.03, .97), s: rand(7, 17), v: rand(18, 46), p: i, d: i % 5 ? 1 : -1, c: ['#ff9478', '#3f8f93', '#e9b872', '#2f747d'][i % 4]}));
scene(document.querySelector('.shoal .bg'), $('shoal'), (c, w, h, t, dt) => {
  for (const f of fish) {
    f.x += f.d * f.v * dt / w; if (f.x > 1.06) f.x = -.06; if (f.x < -.06) f.x = 1.06;
    c.globalAlpha = .7; const wag = Math.sin(t * 7 + f.p) * .35; c.save(); c.translate(f.x * w, f.y * h + Math.sin(t * .9 + f.p) * 9); c.scale(f.d * f.s / 10, f.s / 10); c.rotate(Math.cos(t * .9 + f.p) * .12);
    c.fillStyle = f.c; c.beginPath(); c.moveTo(12, 0); c.quadraticCurveTo(2, -8, -9, 0); c.quadraticCurveTo(2, 8, 12, 0); c.moveTo(-7, 0); c.lineTo(-16, -6 + wag * 7); c.lineTo(-13, wag * 5); c.lineTo(-16, 6 + wag * 7); c.fill();
    c.fillStyle = '#0b3b45'; c.beginPath(); c.arc(7, -1.4, 1.1, 0, 7); c.fill(); c.restore();
  }
});

/* ---------- Paper Pit: trade slips fluttering down ---------- */
const slips = Array.from({length: 28}, (_, i) => ({x: Math.random(), y: Math.random(), s: rand(9, 17), v: rand(22, 52), p: i * 1.3, c: ['#f6ecdc', '#ffb45c', '#e8836d'][i % 3]}));
scene(document.querySelector('.pit .bg'), $('paper-pit'), (c, w, h, t, dt) => {
  for (const s of slips) {
    s.y += s.v * dt / h; if (s.y > 1.04) { s.y = -.04; s.x = Math.random(); }
    c.save(); c.translate(s.x * w + Math.sin(t * 1.1 + s.p) * 26, s.y * h); c.rotate(Math.sin(t * 1.1 + s.p) * .8); c.scale(1, .25 + .75 * Math.abs(Math.cos(t * 1.7 + s.p)));
    c.globalAlpha = .5; c.fillStyle = s.c; c.fillRect(-s.s, -s.s * .6, s.s * 2, s.s * 1.2); c.fillStyle = '#4a1710'; c.fillRect(-s.s * .7, -s.s * .25, s.s * 1.1, 1.5); c.fillRect(-s.s * .7, s.s * .1, s.s * .7, 1.5); c.restore();
  }
});
}

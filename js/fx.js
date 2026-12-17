// Ambient particles drawn over the scene: embers, dust, rain, fireflies, petals, snow.
const cv = document.getElementById('fx');
const g = cv.getContext('2d');
let kind = null, parts = [], W = 0, H = 0, raf = 0, last = 0;
let lights = [];
const sprites = {};
function sprite(color) { // pre-rendered soft light, so hundreds of twinkles stay cheap
  if (sprites[color]) return sprites[color];
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const n = parseInt(color.slice(1), 16), rgb = `${n >> 16 & 255},${n >> 8 & 255},${n & 255}`;
  const rg = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  rg.addColorStop(0, `rgba(${rgb},1)`); rg.addColorStop(.35, `rgba(${rgb},.5)`); rg.addColorStop(1, `rgba(${rgb},0)`);
  x.fillStyle = rg; x.fillRect(0, 0, 64, 64);
  return (sprites[color] = c);
}
function drawLights(dt, t) {
  g.globalCompositeOperation = 'lighter';
  for (const l of lights) {
    l.x += l.dx * dt; l.y += l.dy * dt;
    if (l.x < -.05) l.x = 1.05; if (l.x > 1.05) l.x = -.05; if (l.y < -.05) l.y = 1.05; if (l.y > 1.05) l.y = -.05;
    const tw = .55 + .45 * Math.sin(t * l.sp + l.ph) * Math.sin(t * l.sp * .37 + l.ph * 2);
    g.globalAlpha = Math.max(0, Math.min(1, l.a * (l.sp ? tw : 1) * 1.6));
    const R = l.r * 3 * (l.sp ? (.92 + tw * .12) : 1);
    g.drawImage(sprite(l.color), l.x * W - R, l.y * H - R, R * 2, R * 2);
  }
  g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
}
const needLoop = () => !!(TYPES[kind] || lights.length);
function ensureLoop() {
  if (needLoop() && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  if (!needLoop() && raf) { cancelAnimationFrame(raf); raf = 0; g.clearRect(0, 0, W, H); }
}
export function setLights(list) { lights = list || []; size(); ensureLoop(); if (!raf) g.clearRect(0, 0, W, H); }

function size() {
  const dpr = Math.min(1.5, devicePixelRatio || 1);
  W = innerWidth; H = innerHeight; cv.width = W * dpr; cv.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0);
}
const rnd = (a, b) => a + Math.random() * (b - a);

const TYPES = {
  embers: {
    count: a => a / 26000,
    make: (fresh) => ({ x: rnd(0, W), y: fresh ? rnd(0, H) : H + 10, vx: rnd(-.15, .15), vy: rnd(-.25, -.8), r: rnd(.6, 2.2), life: rnd(0, 1), hue: rnd(20, 42), wob: rnd(0, 6.28) }),
    step(p, dt, t) {
      p.wob += dt * 1.6; p.x += (p.vx + Math.sin(p.wob) * .25) * dt * 60; p.y += p.vy * dt * 60; p.life += dt * .08;
      const a = Math.max(0, Math.min(1, (p.y / H) * 1.4)) * (.55 + Math.sin(t * 6 + p.wob * 3) * .35);
      g.fillStyle = `hsla(${p.hue},100%,62%,${a})`; g.shadowColor = `hsla(${p.hue},100%,55%,${a})`; g.shadowBlur = 8;
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.28); g.fill();
      return p.y > -20;
    },
  },
  dust: {
    count: a => a / 30000,
    make: () => ({ x: rnd(0, W), y: rnd(0, H), vx: rnd(-.08, .08), vy: rnd(-.05, .08), r: rnd(.5, 1.6), ph: rnd(0, 6.28) }),
    step(p, dt, t) {
      p.x += p.vx * dt * 60; p.y += p.vy * dt * 60; p.ph += dt;
      if (p.x < 0) p.x = W; if (p.x > W) p.x = 0; if (p.y < 0) p.y = H; if (p.y > H) p.y = 0;
      g.fillStyle = `rgba(255,236,200,${.25 + Math.sin(p.ph) * .2})`; g.shadowBlur = 0;
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.28); g.fill(); return true;
    },
  },
  rain: {
    count: a => a / 5000,
    make: (fresh) => ({ x: rnd(-50, W), y: fresh ? rnd(0, H) : rnd(-H * .3, 0), l: rnd(10, 26), v: rnd(9, 16) }),
    step(p, dt) {
      p.y += p.v * dt * 60; p.x += p.v * .12 * dt * 60;
      g.strokeStyle = 'rgba(170,210,255,.22)'; g.lineWidth = 1; g.shadowBlur = 0;
      g.beginPath(); g.moveTo(p.x, p.y); g.lineTo(p.x - p.l * .12, p.y - p.l); g.stroke();
      return p.y < H + 30;
    },
  },
  fireflies: {
    count: a => a / 45000,
    make: () => ({ x: rnd(0, W), y: rnd(H * .3, H), a: rnd(0, 6.28), s: rnd(.2, .6), ph: rnd(0, 6.28) }),
    step(p, dt, t) {
      p.a += rnd(-.3, .3) * dt * 6; p.x += Math.cos(p.a) * p.s * dt * 60; p.y += Math.sin(p.a) * p.s * dt * 60;
      if (p.x < 0 || p.x > W) p.a = Math.PI - p.a; if (p.y < H * .2 || p.y > H) p.a = -p.a;
      const al = Math.max(0, Math.sin(t * 1.5 + p.ph)) ** 2;
      g.fillStyle = `rgba(222,255,130,${al})`; g.shadowColor = 'rgba(210,255,110,.9)'; g.shadowBlur = 14;
      g.beginPath(); g.arc(p.x, p.y, 1.8, 0, 6.28); g.fill(); return true;
    },
  },
  petals: {
    count: a => a / 40000,
    make: (fresh) => ({ x: rnd(-50, W), y: fresh ? rnd(0, H) : -20, vx: rnd(.3, 1), vy: rnd(.5, 1.2), rot: rnd(0, 6.28), vr: rnd(-.03, .03), s: rnd(4, 8), ph: rnd(0, 6.28) }),
    step(p, dt, t) {
      p.ph += dt * 2; p.x += (p.vx + Math.sin(p.ph) * .6) * dt * 60; p.y += p.vy * dt * 60; p.rot += p.vr * dt * 60;
      g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(1, Math.abs(Math.sin(p.ph)) * .6 + .4);
      g.fillStyle = 'rgba(255,170,200,.75)'; g.shadowBlur = 0;
      g.beginPath(); g.ellipse(0, 0, p.s, p.s * .55, 0, 0, 6.28); g.fill(); g.restore();
      return p.y < H + 20 && p.x < W + 60;
    },
  },
  snow: {
    count: a => a / 9000,
    make: (fresh) => ({ x: rnd(0, W), y: fresh ? rnd(0, H) : -10, r: rnd(.8, 2.8), v: rnd(.4, 1.3), ph: rnd(0, 6.28) }),
    step(p, dt) {
      p.ph += dt; p.y += p.v * dt * 60; p.x += Math.sin(p.ph) * .4 * dt * 60;
      g.fillStyle = `rgba(255,255,255,${.35 + p.r / 6})`; g.shadowBlur = 0;
      g.beginPath(); g.arc(p.x, p.y, p.r, 0, 6.28); g.fill(); return p.y < H + 10;
    },
  },
};

function loop(now) {
  raf = requestAnimationFrame(loop);
  if (document.hidden) { last = now; return; }
  const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
  g.clearRect(0, 0, W, H);
  if (lights.length) drawLights(dt, now / 1000);
  const T = TYPES[kind]; if (!T) return;
  const target = Math.min(260, Math.round(T.count(W * H)));
  parts = parts.filter(p => T.step(p, dt, now / 1000));
  while (parts.length < target) parts.push(T.make(false));
  g.shadowBlur = 0;
}

export function setParticles(k) {
  if (k === kind) return;
  kind = k; size();
  const T = TYPES[k];
  parts = T ? Array.from({ length: Math.min(260, Math.round(T.count(W * H))) }, () => T.make(true)) : [];
  g.clearRect(0, 0, W, H);
  ensureLoop();
}
addEventListener('resize', size);

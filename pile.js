// Hey Hanger: a pile of clothes that sorts itself. Physics by Matter.js (MIT).
(() => {
const { Engine, Bodies, Body, Composite, Constraint } = Matter;
const $ = (q, e = document) => e.querySelector(q), $$ = (q, e = document) => [...e.querySelectorAll(q)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const hero = $('.hero'), pile = $('.pile'), tip = $('.tip'), call = $('.call'), plans = $('.plans');
const MARGIN = 49, TALL = { top: 1, coat: 1.42, bottom: 1.46, dress: 1.56 }, WIDE = { shorts: 0.74, shoe: 0.6, bag: 0.6, small: 0.42 };
const LOOKS = [
  { name: 'Office, raining', note: '46° and rain. Wool coat, and not the suede boots.', hang: ['rust', 'turtle', 'trousers'], floor: ['loafers', 'tote'] },
  { name: 'First date', note: 'The dress made an effort. The jacket says you didn’t.', hang: ['moto', 'slip'], floor: ['heels'] },
  { name: 'Wedding', note: 'Sharp, but nobody’s upstaging the couple.', hang: ['suit', 'blueshirt', 'navychinos'], floor: ['derby'] },
  { name: 'Airport', note: 'Layers for the plane. Slip-ons for security.', hang: ['denim', 'hoodie', 'blackjeans'], floor: ['slipons', 'cap'] },
  { name: 'Sunday', note: 'Technically, this is still an outfit.', hang: ['brown', 'olivechinos'], floor: ['sneakers', 'beanie'] },
];
const EXTRA = ['lilac', 'puffer', 'jeans', 'floraldress', 'breton', 'cable', 'straw', 'pinktrousers', 'olive', 'puff', 'ginghamskirt', 'pinkblazer', 'scarf', 'boots', 'gingham', 'rustdress', 'cream', 'leather', 'floral', 'pinkbag', 'chore', 'shorts', 'flats', 'ivoryblazer', 'wrap', 'satin', 'contrast', 'shades', 'trench', 'silk', 'bluestripe', 'brownloafers'];
const size = (n) => { const [w, h, k] = PIECES[n]; return TALL[k] ? [TALL[k] * w / h, TALL[k]] : [WIDE[k], WIDE[k] * h / w]; };
const hung = (k) => k in TALL || k === 'shorts';

let W, H, uPile, uHang, uMax, small, railY, zone;
const engine = Engine.create({ enableSleeping: true, gravity: { x: 0, y: 1.25 } });
const pieces = new Map();
let floor = null, button = null, look = 0, last = 0, running = false, visible = true, timers = [];

function measure() {
  W = hero.clientWidth; H = hero.clientHeight; small = W <= 820 || W <= H;
  railY = small ? 70 : 88; hero.style.setProperty('--rail', `${railY}px`);
  zone = small ? [W * 0.02, W * 0.98] : [W * 0.46, W * 0.975];
  uPile = small ? Math.min(W * 0.36, 190) : Math.min(W * 0.15, H * 0.27, 260);
  uHang = small ? Math.min(W / 2.35, (H * 0.5 - railY) / 1.72) : Math.min((zone[1] - zone[0]) / 2.6, (H - railY - 40) / 2.15);
}
function make(n) {
  const [w0, h0, kind] = PIECES[n], [a, b] = size(n), el = document.createElement('div'), img = new Image();
  el.className = 'g'; img.src = `img/c/${n}.webp`; img.alt = ''; img.draggable = false; el.append(img);
  const p = { n, el, img, kind, a, b, x: 0, y: 0, r: 0, s: 1, vx: 0, vy: 0, vr: 0, vs: 0, mode: 'off', m: MARGIN / w0 * a };
  if (hung(kind)) { // where this garment's collar or waistband meets the hanger
    [p.cx, p.gt, p.clip] = PIECES[n].slice(3);
    p.hook = document.createElement('span'); p.hook.className = p.clip ? 'hk' : 'hk tuck'; p.hook.innerHTML = '<svg viewBox="0 0 648 456"><use href="#hang"/></svg>'; el.prepend(p.hook);
    p.clips = p.clip > 0 ? [-1, 1].map((d) => { const i = document.createElement('i'); i.style.left = `${p.cx + d * p.clip}em`; i.style.top = '-0.06em'; el.append(i); return i; }) : [];
  }
  fit(p); grab(p); pieces.set(n, p); return p;
}
function fit(p) { // drawn at its largest size, then scaled down, so it stays sharp
  const u = uMax; p.el.style.fontSize = `${u}px`; p.el.style.width = `${p.a * u}px`; p.el.style.height = `${p.b * u}px`;
  Object.assign(p.img.style, { left: `${-p.m * u}px`, top: `${-p.m * u}px`, width: `${(p.a + 2 * p.m) * u}px` });
  if (p.hook) Object.assign(p.hook.style, { left: `${p.cx - 0.6 * 354 / 648}em`, top: `${-p.gt}em` });
}
const draw = (p) => { p.el.style.transform = `translate3d(${(p.x - p.a * uMax / 2).toFixed(1)}px, ${(p.y - p.b * uMax / 2).toFixed(1)}px, 0) rotate(${p.r.toFixed(4)}rad) scale(${p.s.toFixed(4)})`; };
const show = (p) => { if (!p.el.isConnected) pile.append(p.el); };
function toBody(p, x, y, r = 0) {
  if (p.body) Composite.remove(engine.world, p.body);
  const thin = p.kind === 'shoe' || p.kind === 'small' ? 0.9 : 0.76, w = p.a * uPile * thin, h = p.b * uPile * (thin + 0.06);
  p.body = Bodies.rectangle(x, y, w, h, { angle: r, chamfer: { radius: Math.min(w, h) * 0.28 }, friction: 0.5, frictionAir: 0.012, restitution: 0.18, density: 0.001, sleepThreshold: 45 });
  Composite.add(engine.world, p.body); p.mode = 'body'; p.el.classList.remove('up'); p.x = x; p.y = y; p.r = r;
}
function unbody(p) { if (p.body) Composite.remove(engine.world, p.body); p.body = null; }
function ground(on) {
  if (floor) Composite.remove(engine.world, floor); if (button) Composite.remove(engine.world, button); floor = button = null;
  if (!on) { pieces.forEach((p) => p.body && Matter.Sleeping.set(p.body, false)); return; }
  const o = { isStatic: true, friction: 0.8 };
  floor = [Bodies.rectangle(W / 2, H + 88, W * 3, 200, o), Bodies.rectangle(-96, H / 2 - 1000, 200, H + 4000, o), Bodies.rectangle(W + 96, H / 2 - 1000, 200, H + 4000, o)]; Composite.add(engine.world, floor);
}

function mess() {
  timers.forEach(clearTimeout); timers = []; hero.dataset.state = 'mess'; tip.classList.add('off'); ground(true);
  const names = [], need = (small ? 0.38 : 0.27) * W * H; let area = 0;
  const all = [...EXTRA]; LOOKS.flatMap((l) => [...l.hang, ...l.floor]).forEach((n, i) => all.splice(Math.min(i * 2, all.length), 0, n));
  for (const n of [...new Set(all)]) { const [a, b] = size(n); if (area > need && !LOOKS[0].hang.includes(n)) continue; area += a * b * uPile * uPile * 0.62; names.push(n); }
  names.forEach((n, i) => {
    const p = pieces.get(n) || make(n); p.s = uPile / uMax; p.vx = p.vy = p.vr = p.vs = 0;
    const x = W * (0.1 + 0.8 * ((i * 0.382 + 0.2) % 1)), r = ((i * 2.4) % 2.2) - 1.1;
    const drop = () => { toBody(p, x, -uPile * (0.9 + (i % 3) * 0.4), r); Body.setAngularVelocity(p.body, ((i % 5) - 2) * 0.02); Body.setVelocity(p.body, { x: 0, y: 9 }); show(p); draw(p); go(); };
    if (calm) { toBody(p, x, H * 0.9 - i * uPile * 0.35, r); show(p); } else if (p.mode === 'off' || p.y > H) { p.mode = 'off'; timers.push(setTimeout(drop, i * 55)); } else { const keep = [p.x, p.y, p.r]; toBody(p, ...keep); }
  });
  if (calm) { for (let i = 0; i < 500; i++) Engine.update(engine, 1000 / 60); pieces.forEach((p) => p.body && follow(p)); }
  go();
}
function slots(l) { // where each piece of a look hangs
  const u = uHang, out = [], ws = l.hang.map((n) => size(n)[0]), lap = 0.12, total = ws.reduce((a, b) => a + b, 0) - lap * (ws.length - 1);
  const k = Math.min(1, (zone[1] - zone[0]) / u / (total + 0.04)), v = u * k; let x = (zone[0] + zone[1]) / 2 - total * v / 2, tallest = 0;
  l.hang.forEach((n, i) => { const p = pieces.get(n) || make(n); out.push({ p, hx: x + p.cx * v, hy: railY + 2, off: (p.a / 2 - p.cx) * v, len: (p.gt + p.b / 2) * v, s: v / uMax }); tallest = Math.max(tallest, (p.gt + p.b) * v); x += (ws[i] - lap) * v; });
  const base = railY + tallest + u * (small ? 0.1 : 0.3); let fx = (zone[0] + zone[1]) / 2 + total * v * (small ? 0.5 : 0.36);
  [...l.floor].reverse().forEach((n) => { const p = pieces.get(n) || make(n), s = v * (small ? 0.85 : 1); fx -= p.a * s / 2; out.push({ p, fx, fy: base - p.b * s / 2, s: s / uMax }); fx -= p.a * s / 2 + v * 0.08; });
  hero.style.setProperty('--tx', small ? `${W * 0.04}px` : `${W * 0.17}px`); hero.style.setProperty('--ty', `${small ? Math.min(railY + tallest * 0.72, $('.done').offsetTop - 128) : railY + 52}px`);
  return out;
}
function sort(i) {
  timers.forEach(clearTimeout); timers = []; look = i; hero.dataset.state = 'sorted'; tip.classList.add('off');
  $$('button', plans).forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  const goal = slots(LOOKS[i]), chosen = new Set(goal.map((g) => g.p)); ground(false);
  pieces.forEach((p) => {
    if (chosen.has(p)) return;
    if (p.mode === 'fly') { const [x, y, r] = [p.x, p.y, p.r]; toBody(p, x, y, r); Body.setVelocity(p.body, { x: (Math.random() - 0.5) * 6, y: -4 }); Body.setAngularVelocity(p.body, (Math.random() - 0.5) * 0.12); p.s = p.s; }
    else if (p.body && !calm) { Body.setVelocity(p.body, { x: p.body.velocity.x + (Math.random() - 0.5) * 8, y: -7 - Math.random() * 9 }); Body.setAngularVelocity(p.body, (Math.random() - 0.5) * 0.16); }
    if (p.body) p.body.collisionFilter = { group: -1, category: 1, mask: 0 };
  });
  goal.forEach((g, k) => {
    const p = g.p; if (p.mode === 'off' || p.y > H + uPile) { p.x = W * (0.3 + 0.2 * k); p.y = H + uPile * 1.2; p.s = uPile / uMax; p.r = k % 2 ? 0.8 : -0.8; }
    const v = p.body ? p.body.velocity : { x: 0, y: 0 }; unbody(p); p.vx = v.x * 60; p.vy = v.y * 60 - 300; p.r = Math.atan2(Math.sin(p.r), Math.cos(p.r)); p.goal = g; p.t = -0.11 * k - 0.05; p.angle = 0; p.spin = 0; p.home = false; p.mode = 'fly'; p.el.style.zIndex = 50 + k; show(p);
    if (calm) { settle(p); p.home = true; p.el.classList.toggle('up', !!g.hx); draw(p); }
  });
  if (calm) pieces.forEach((p) => { if (!chosen.has(p)) { unbody(p); p.mode = 'off'; p.y = H * 2; p.el.remove(); } });
  timers.push(setTimeout(() => { const b = document.createElement('b'); b.textContent = LOOKS[i].name; tip.replaceChildren(b, LOOKS[i].note); tip.classList.remove('off'); }, calm ? 0 : 950));
  go();
}
function target(p) { const g = p.goal; return g.hx ? [g.hx - Math.sin(p.angle) * g.len + Math.cos(p.angle) * g.off, g.hy + Math.cos(p.angle) * g.len + Math.sin(p.angle) * g.off, p.angle] : [g.fx, g.fy, 0]; }
function settle(p) { [p.x, p.y, p.r] = target(p); p.s = p.goal.s; }
function follow(p) { p.x = p.body.position.x; p.y = p.body.position.y; p.r = p.body.angle; draw(p); }
function fly(p, dt) {
  p.t += dt; if (p.t < 0) return true;
  if (p.home) { // a pendulum on its hook
    p.spin += (-p.angle * 34 - p.spin * 1.5) * dt; p.angle += p.spin * dt; if (Math.abs(p.angle) + Math.abs(p.spin) < 0.002) { p.angle = p.spin = 0; } settle(p); draw(p); return p.spin !== 0;
  }
  const [tx, ty, tr] = target(p), k = 95, c = 15.5; // a springy flight to the rail
  p.vx += ((tx - p.x) * k - p.vx * c) * dt; p.vy += ((ty - p.y) * k - p.vy * c) * dt; p.vr += ((tr - p.r) * k - p.vr * 11) * dt; p.vs += ((p.goal.s - p.s) * k - p.vs * 17) * dt;
  p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; p.s += p.vs * dt;
  const d = Math.hypot(tx - p.x, ty - p.y); if (d < 60 && p.goal.hx) p.el.classList.add('up');
  if (d < 5 && Math.hypot(p.vx, p.vy) < 260) { p.home = true; p.angle = p.goal.hx ? p.r : 0; p.spin = p.goal.hx ? p.vr + (p.vx > 0 ? -0.9 : 0.9) : 0; }
  draw(p); return true;
}
function tick(now) {
  let dt = Math.min(now - last, 34); last = now; let busy = false;
  if (dt > 0) {
    const n = dt > 17 ? 2 : 1; for (let i = 0; i < n; i++) Engine.update(engine, dt / n);
    pieces.forEach((p) => {
      if (p.mode === 'body' && p.body) { if (!p.body.isSleeping) { follow(p); busy = true; } if (p.y > H + uPile * 1.6) { unbody(p); p.mode = 'off'; p.el.remove(); } }
      else if (p.mode === 'fly') for (let i = 0; i < 2; i++) busy = fly(p, dt / 2000) || busy;
    });
  } else busy = true;
  running = busy && visible; if (running) requestAnimationFrame(tick);
}
function go() { if (running || !visible || calm) return; running = true; last = performance.now(); requestAnimationFrame(tick); }

function grab(p) {
  let held = null, from; const at = (e) => { const r = hero.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  p.el.addEventListener('pointerdown', (e) => {
    from = at(e); if (p.mode === 'fly') { p.spin += (from.x < p.x ? -1 : 1) * 3.2; go(); return; } if (!p.body || calm) return;
    pieces.forEach((q) => q.body && Matter.Sleeping.set(q.body, false)); const c = Math.cos(-p.body.angle), s = Math.sin(-p.body.angle), dx = from.x - p.x, dy = from.y - p.y;
    held = Constraint.create({ pointA: from, bodyB: p.body, pointB: { x: dx, y: dy }, length: 0, stiffness: 0.09, damping: 0.08 }); Composite.add(engine.world, held); p.el.setPointerCapture(e.pointerId); go();
  });
  p.el.addEventListener('pointermove', (e) => { if (held) { held.pointA = at(e); go(); } });
  const drop = (e) => { if (!held) return; Composite.remove(engine.world, held); held = null; const t = at(e); if (e.type === 'pointerup' && p.body && Math.hypot(t.x - from.x, t.y - from.y) < 6) { Body.setVelocity(p.body, { x: (Math.random() - 0.5) * 10, y: -17 }); Body.setAngularVelocity(p.body, (Math.random() - 0.5) * 0.3); } go(); };
  p.el.addEventListener('pointerup', drop); p.el.addEventListener('pointercancel', drop);
}

LOOKS.forEach((l, i) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = l.name; b.addEventListener('click', () => i !== look && sort(i)); plans.append(b); });
call.addEventListener('click', () => { sort(0); plans.firstChild.focus({ preventScroll: true }); });
$('.again').addEventListener('click', () => { look = -1; mess(); call.focus({ preventScroll: true }); });
new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) go(); }).observe(hero);
measure(); uMax = Math.max(uPile, uHang);
let w0 = innerWidth; addEventListener('resize', () => { if (innerWidth === w0) return; w0 = innerWidth; measure(); uMax = Math.max(uPile, uHang); pieces.forEach((p) => { fit(p); p.s = p.mode === 'body' ? uPile / uMax : p.s; draw(p); }); hero.dataset.state === 'sorted' ? sort(look) : (engine.world.bodies.length && mess()); });
[...EXTRA, ...LOOKS.flatMap((l) => [...l.hang, ...l.floor])].forEach((n) => pieces.has(n) || make(n));
Promise.race([Promise.allSettled([document.fonts.ready, ...[...pieces.values()].map((p) => p.img.decode())]), new Promise((r) => setTimeout(r, 2500))]).then(() => hero.dataset.state === 'mess' && mess());

// Unpack the pictures further down one at a time, so the first scroll never waits for them.
addEventListener('load', async () => { for (const i of $$('main section:not(.hero) img, .night img')) { await i.decode().catch(() => {}); await new Promise((r) => setTimeout(r, 30)); } });

// The rest of the page follows the scroll.
const tapes = $$('.tape > div'), week = $('.week'), track = $('.track'), racks = $$('.week .h');
let y = scrollY, sway = 0, swing = 0, queued = false;
function scroll() {
  queued = false; const d = scrollY - y; y = scrollY;
  const t = tapes[0].closest('section').getBoundingClientRect(); if (t.top < innerHeight && t.bottom > 0) { const q = (innerHeight - t.top) * 0.42; tapes[0].style.transform = `translate3d(${-q - 40}px,0,0)`; tapes[1].style.transform = `translate3d(${q - innerWidth * 1.1}px,0,0)`; }
  const r = week.getBoundingClientRect(); if (r.top < innerHeight && r.bottom > 0) { const k = Math.min(1, Math.max(0, -r.top / (r.height - innerHeight))); track.style.transform = `translate3d(${-k * (track.scrollWidth - innerWidth)}px,0,0)`; swing += Math.max(-0.5, Math.min(0.5, d * 0.006)); if (!sway) { sway = 1; requestAnimationFrame(rock); } }
}
let a = 0; function rock() { swing = swing * 0.95 - a * 0.02; a += swing * 0.5; racks.forEach((h, i) => { h.style.transform = `rotate(${(a * (2 + (i % 3))).toFixed(2)}deg)`; }); if (Math.abs(a) + Math.abs(swing) > 0.01) requestAnimationFrame(rock); else sway = 0; }
if (!calm) { addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(scroll); } }, { passive: true }); scroll(); }
const seen = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('on'); seen.unobserve(e.target); } }), { threshold: 0.45 }); seen.observe($('.duel'));
const fix = $('.fix'), box = $('.look'); fix.addEventListener('click', () => { const b = box.classList.toggle('better'); fix.textContent = b ? 'Put them back' : 'Fix the jeans'; $('.score span').textContent = b ? 'Better' : 'Good'; $('.score b').textContent = b ? 'Yes.' : '7.5'; $('#fixed').textContent = b ? 'White jeans swapped for your cream wide leg pants.' : 'White jeans are back.'; });
})();

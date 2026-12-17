// The day slider: the old day is wiped away while the next one glides in, with the clothes travelling farther than the word.
(() => {
  const week = document.querySelector('.week'), slides = [...week.querySelectorAll('.slide')];
  const tabs = [...week.querySelectorAll('.tabs button')], line = week.querySelector('.tabs i'), hold = document.getElementById('hold');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const glide = 'cubic-bezier(0.65, 0, 0.2, 1)', time = 950;
  let now = 0, busy = false, held = still, timer;
  week.querySelectorAll('[hidden]').forEach((el) => { el.hidden = false; });
  const mark = () => { const t = tabs[now]; line.style.transform = `translateX(${t.offsetLeft}px) scaleX(${t.offsetWidth})`; };
  const setHeld = (v) => { held = v; week.classList.toggle('held', v); hold.setAttribute('aria-label', v ? 'Play' : 'Pause'); wait(); };
  function wait() { clearTimeout(timer); if (!held) timer = setTimeout(() => { if (document.hidden || scrollY > innerHeight / 2) wait(); else go(now + 1, 1); }, 4200); }
  const layers = (slide) => [...slide.firstElementChild.children];
  const arrive = (slide, dir, options) => layers(slide).map((l) => l.animate(
    [{ transform: `translate3d(${dir * l.dataset.k * innerWidth}px, 0, 0)` }, { transform: 'translate3d(0, 0, 0)' }], { fill: 'backwards', ...options }));
  // pictures are unpacked and the next day is laid out underneath before anything moves
  const ready = (slide) => Promise.allSettled([...slide.querySelectorAll('img')].map((i) => i.decode()));
  const frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  async function go(to, dir) {
    to = (to + slides.length) % slides.length;
    if (busy || to === now) return;
    busy = true;
    const a = slides[now], b = slides[to];
    tabs[now].removeAttribute('aria-current'); tabs[to].setAttribute('aria-current', 'true');
    now = to; mark();
    if (!still) {
      b.classList.add('in');
      await ready(b); await frame();
      // the old day slides off as a window while its contents are held back, so it reads as a wipe; only transforms move
      const run = (el, x) => el.animate([{ transform: 'translate3d(0, 0, 0)' }, { transform: `translate3d(${x}%, 0, 0)` }], { duration: time, easing: glide, fill: 'forwards' });
      const runs = [run(a, -100 * dir), run(a.firstElementChild, 80 * dir), ...arrive(b, dir, { duration: time + 150, easing: 'cubic-bezier(0.3, 0, 0.1, 1)' })];
      await Promise.all(runs.map((r) => r.finished));
      b.classList.add('on'); a.classList.remove('on'); runs.forEach((r) => r.cancel());
    }
    b.classList.add('on'); b.classList.remove('in'); a.classList.remove('on');
    busy = false; wait();
  }
  const pick = (to, dir) => { setHeld(true); go(to, dir); };
  tabs.forEach((t, i) => t.addEventListener('click', () => pick(i, i > now ? 1 : -1)));
  document.getElementById('next').addEventListener('click', () => pick(now + 1, 1));
  document.getElementById('prev').addEventListener('click', () => pick(now - 1, -1));
  hold.addEventListener('click', () => setHeld(!held));
  let x, y;
  week.addEventListener('pointerdown', (e) => { x = e.clientX; y = e.clientY; });
  addEventListener('pointerup', (e) => { if (x === undefined) return; const dx = e.clientX - x; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(e.clientY - y)) pick(now + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1); x = undefined; });
  addEventListener('resize', mark);
  document.fonts.ready.then(() => { mark(); if (!still) arrive(slides[0], 1, { duration: 1100, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }); setHeld(held); });
})();

// The day slider: the old day is wiped away while the next one slides in, with the clothes travelling farther than the word.
(() => {
  const week = document.querySelector('.week'), slides = [...week.querySelectorAll('.slide')];
  const tabs = [...week.querySelectorAll('.tabs button')], line = week.querySelector('.tabs i'), hold = document.getElementById('hold');
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // how much of the old day is covered at each moment: slow start, a rush, a soft landing
  const cover = [[0, 0], [0.2, 0.02], [0.34, 0.07], [0.485, 0.158], [0.546, 0.246], [0.583, 0.55], [0.62, 0.825], [0.69, 0.9], [0.85, 0.956], [1, 1]];
  let now = 0, busy = false, held = still, timer;
  week.querySelectorAll('[hidden]').forEach((el) => { el.hidden = false; });
  const mark = () => { const t = tabs[now]; line.style.transform = `translateX(${t.offsetLeft}px) scaleX(${t.offsetWidth})`; };
  const setHeld = (v) => { held = v; week.classList.toggle('held', v); hold.setAttribute('aria-label', v ? 'Play' : 'Pause'); wait(); };
  function wait() { clearTimeout(timer); if (!held) timer = setTimeout(() => { if (document.hidden || scrollY > innerHeight / 2) wait(); else go(now + 1, 1); }, 4200); }
  const arrive = (slide, dir, delay, duration) => [...slide.children].map((l) => l.animate(
    [{ transform: `translateX(${dir * l.dataset.k * l.offsetWidth}px)` }, { transform: 'none' }],
    { delay, duration, easing: 'cubic-bezier(0.22, 0.8, 0.3, 1)', fill: 'backwards' }));
  async function go(to, dir) {
    to = (to + slides.length) % slides.length;
    if (busy || to === now) return;
    busy = true;
    const a = slides[now], b = slides[to];
    tabs[now].removeAttribute('aria-current'); tabs[to].setAttribute('aria-current', 'true');
    now = to; mark();
    if (!still) {
      b.classList.add('in');
      const side = (c) => (dir > 0 ? `inset(0 ${c * 100}% 0 0)` : `inset(0 0 0 ${c * 100}%)`);
      const runs = [a.animate(cover.map(([offset, c]) => ({ offset, clipPath: side(c), easing: 'ease-in-out' })), 970),
        ...[...a.children].map((l) => l.animate(cover.map(([offset, c]) => ({ offset, transform: `translateX(${-dir * c * 14}%)`, easing: 'ease-in-out' })), 970)),
        ...arrive(b, dir, 440, 620)];
      // the old day leaves at the end of its wipe, before its animation lets go
      runs[0].finished.then(() => { b.classList.add('on'); a.classList.remove('on'); });
      await Promise.all(runs.map((r) => r.finished));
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
  document.fonts.ready.then(() => { mark(); if (!still) arrive(slides[0], 1, 0, 900); setHeld(held); });
})();

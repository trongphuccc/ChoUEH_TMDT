// Homepage: mount the scroll engine, then wire the finder, the latest grid and the "school day" timetable.
ScrollCraft.mount(document.body);

// Navbar search stays hidden until the finder's own search box scrolls out of view: one search box on screen at a time.
(function navSearch() {
  const own = document.querySelector('[data-home-search]');
  if (!own) { document.body.classList.add('nav-search-on'); return; }
  new IntersectionObserver(([e]) => {
    document.body.classList.toggle('nav-search-on', !e.isIntersecting && e.boundingClientRect.top < 0);
  }).observe(own);
})();

// Campus chips filter and the sort buttons reorder the "Mới đăng gần đây" grid in place.
(function latestGrid() {
  const list = document.querySelector('[data-latest]');
  if (!list) return;
  const items = [...list.children];
  const note = document.querySelector('[data-latest-note]');
  const empty = document.querySelector('[data-latest-empty]');
  const chips = [...document.querySelectorAll('[data-campus]')].filter((el) => el.tagName === 'BUTTON');
  const sorts = [...document.querySelectorAll('[data-sort]')];
  const tablet = matchMedia('(min-width: 861px) and (max-width: 1100px)');
  let campus = '';
  let sort = 'new';

  const render = () => {
    const order = {
      new: (a, b) => a.dataset.order - b.dataset.order,
      asc: (a, b) => a.dataset.price - b.dataset.price,
      desc: (a, b) => b.dataset.price - a.dataset.price
    }[sort];
    const limit = tablet.matches ? 6 : 8;
    const matches = items.filter((li) => !campus || li.dataset.campus.split('|').includes(campus)).sort(order);
    items.forEach((li) => { li.hidden = true; });
    matches.forEach((li, i) => { li.hidden = i >= limit; list.appendChild(li); });
    empty.hidden = matches.length > 0;
    note.textContent = campus
      ? `${matches.length} món mới hẹn ở ${campus}.`
      : 'Món mới nhất ở cả ba cơ sở.';
  };

  const press = (group, active) => group.forEach((b) => b.setAttribute('aria-pressed', String(b === active)));
  chips.forEach((b) => b.addEventListener('click', () => { campus = b.dataset.campus; press(chips, b); render(); }));
  sorts.forEach((b) => b.addEventListener('click', () => { sort = b.dataset.sort; press(sorts, b); render(); }));
  tablet.addEventListener('change', render);
  render();
})();

// Scroll moves a hand down the rail beside the timetable; each slot lights up as the hand reaches it,
// and the clock shows the slot being viewed. Clicking a slot scrolls straight to it.
(function dayClock() {
  const act = document.querySelector('[data-day]');
  if (!act) return;
  const box = act.querySelector('[data-day-rows]');
  const hand = act.querySelector('[data-day-hand]');
  const fill = act.querySelector('[data-day-fill]');
  const timeEl = act.querySelector('[data-day-time]');
  const nowEl = act.querySelector('[data-day-now]');
  const rows = [...act.querySelectorAll('.day__row')];
  const anchorOf = (r) => r.offsetTop + r.offsetHeight * 0.35;

  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    rows.forEach((r) => r.classList.add('is-on'));
    act.classList.add('is-static');
    timeEl.textContent = '07:00 → 17:00';
    nowEl.textContent = 'Cả ngày học';
    return;
  }

  // Inverse of the mapping in frame(): the scroll position where row r becomes the active slot.
  rows.forEach((r) => r.querySelector('[data-day-go]').addEventListener('click', () => {
    const t = Math.min((anchorOf(r) + 2) / box.clientHeight, 1);
    const p = t * 0.84 + 0.06;
    const top = act.getBoundingClientRect().top + scrollY;
    scrollTo({ top: top + p * (act.offsetHeight - innerHeight), behavior: 'smooth' });
  }));

  let lastY = -1;
  const frame = () => {
    const p = parseFloat(act.style.getPropertyValue('--sc-p')) || 0;
    // Hold briefly at both ends so the first and last states can be read.
    const t = Math.min(Math.max((p - 0.06) / 0.84, 0), 1);
    const h = box.clientHeight;
    const y = Math.round(t * h);
    if (y !== lastY) {
      lastY = y;
      hand.style.transform = `translate3d(0, ${y}px, 0)`;
      fill.style.transform = `scaleY(${h ? y / h : 0})`;
      let current = null;
      rows.forEach((r) => {
        const on = y >= anchorOf(r);
        r.classList.toggle('is-on', on);
        if (on) current = r;
      });
      if (y >= h - 1) { timeEl.textContent = '17:00'; nowEl.textContent = 'Tan học'; }
      else if (current) { timeEl.textContent = current.dataset.clock; nowEl.textContent = current.dataset.slot; }
      else { timeEl.textContent = '07:00'; nowEl.textContent = 'Đầu giờ sáng'; }
    }
    if (visible) requestAnimationFrame(frame);
  };

  let visible = false;
  new IntersectionObserver(([entry]) => {
    const was = visible;
    visible = entry.isIntersecting;
    if (visible && !was) { lastY = -1; requestAnimationFrame(frame); }
  }).observe(act);
})();

const STILL = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MOUSE = matchMedia('(hover: hover) and (pointer: fine)').matches;
// Runs start() while the element is on screen and the tab is visible, stop() otherwise.
function whileVisible(el, start, stop) {
  let seen = false;
  const sync = () => (seen && !document.hidden ? start() : stop());
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; sync(); }, { threshold: 0.15 }).observe(el);
  document.addEventListener('visibilitychange', sync);
}

// Hero ring: eight campus photos stand in a circle around Zeen. It turns one photo every 4.5 s, can be dragged,
// and stops for hover, keyboard focus, the pause button, hidden tabs and reduced motion.
(function heroRing() {
  const scene = document.querySelector('[data-ring]');
  if (!scene) return;
  const stage = scene.querySelector('[data-ring-stage]');
  const tilt = scene.querySelector('[data-ring-tilt]');
  const spin = scene.querySelector('[data-ring-spin]');
  const cards = [...spin.children];
  const shades = cards.map((c) => c.querySelector('.ring__shade'));
  const author = scene.querySelector('[data-credit-author]');
  const link = scene.querySelector('[data-credit-link]');
  const pauseBtn = scene.querySelector('[data-ring-pause]');
  const STEP = 360 / cards.length;
  let angle = STILL ? 0 : -150; // one entrance turn on load
  let target = 0;
  let raf = 0;
  let last = 0;
  let timer = 0;
  let active = false;
  let paused = STILL;
  let holding = false;
  let front = -1;

  const paint = () => {
    spin.style.setProperty('--a', `${angle.toFixed(2)}deg`);
    shades.forEach((s, i) => { s.style.opacity = ((1 - Math.cos(((i * STEP + angle) * Math.PI) / 180)) * 0.3).toFixed(3); });
  };
  const setFront = () => {
    const i = ((Math.round(-target / STEP) % cards.length) + cards.length) % cards.length;
    if (i === front) return;
    front = i;
    cards.forEach((c, k) => c.setAttribute('aria-hidden', String(k !== i)));
    author.textContent = cards[i].dataset.author;
    link.textContent = cards[i].dataset.license;
    link.href = cards[i].dataset.url;
  };
  const loop = (now) => {
    const dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    angle += (target - angle) * (1 - Math.exp(-dt * 4.5));
    if (Math.abs(target - angle) < 0.05) { angle = target; raf = 0; paint(); return; }
    paint();
    raf = requestAnimationFrame(loop);
  };
  const go = (t) => {
    target = t;
    setFront();
    if (STILL) { angle = target; paint(); return; }
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  };
  const schedule = () => {
    clearTimeout(timer);
    if (active && !paused && !holding) timer = setTimeout(() => { go(target - STEP); schedule(); }, 4500);
  };
  const setPaused = (value) => {
    paused = value;
    pauseBtn.setAttribute('aria-pressed', String(value));
    pauseBtn.setAttribute('aria-label', value ? 'Cho vòng ảnh quay tiếp' : 'Tạm dừng vòng ảnh');
    pauseBtn.firstElementChild.textContent = value ? 'play_arrow' : 'pause';
    schedule();
  };
  scene.querySelector('[data-ring-prev]').addEventListener('click', () => { go(target + STEP); schedule(); });
  scene.querySelector('[data-ring-next]').addEventListener('click', () => { go(target - STEP); schedule(); });
  pauseBtn.addEventListener('click', () => setPaused(!paused));

  let drag = null;
  stage.addEventListener('pointerdown', (e) => { if (e.button === 0) drag = { x: e.clientX, from: target, moved: false }; });
  addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    if (!drag.moved && Math.abs(dx) < 6) return;
    drag.moved = true;
    holding = true;
    stage.classList.add('is-drag');
    go(drag.from + (dx / stage.clientWidth) * 190);
  });
  const drop = () => {
    if (!drag) return;
    const moved = drag.moved;
    drag = null;
    stage.classList.remove('is-drag');
    holding = false;
    if (moved) go(Math.round(target / STEP) * STEP);
    schedule();
  };
  addEventListener('pointerup', drop);
  addEventListener('pointercancel', drop);

  if (MOUSE && !STILL) {
    scene.addEventListener('pointerenter', () => { holding = true; schedule(); });
    scene.addEventListener('pointerleave', () => { if (!drag) holding = false; tilt.style.setProperty('--tx', 0); tilt.style.setProperty('--ty', 0); schedule(); });
    scene.addEventListener('pointermove', (e) => {
      const r = scene.getBoundingClientRect();
      tilt.style.setProperty('--tx', ((e.clientX - r.left) / r.width - 0.5).toFixed(3));
      tilt.style.setProperty('--ty', ((e.clientY - r.top) / r.height - 0.5).toFixed(3));
    });
  }
  scene.addEventListener('focusin', () => { holding = true; schedule(); });
  scene.addEventListener('focusout', () => { holding = false; schedule(); });
  paint();
  if (STILL) setPaused(true);
  whileVisible(scene, () => { active = true; go(target); schedule(); }, () => { active = false; schedule(); });
})();

// Word wheel: rows ride a cylinder; each step turns the photo block and the price-tag block to the same listing.
(function wordWheel() {
  const root = document.querySelector('[data-wheel]');
  if (!root) return;
  const box = root.querySelector('[data-wheel-box]');
  const rows = [...root.querySelectorAll('[data-row]')];
  const links = rows.map((r) => r.firstElementChild);
  const turns = [...root.querySelectorAll('[data-turn]')];
  const n = rows.length;
  let cur = 0;
  let faces = 0; // quarter turns so far
  let timer = 0;
  let active = false;
  let holding = false;

  const offset = (i) => { let d = (((i - cur) % n) + n) % n; if (d > n / 2) d -= n; return d; };
  const layout = () => rows.forEach((row, i) => {
    const d = offset(i);
    const hidden = Math.abs(d) > 3;
    const was = Number(row.style.getPropertyValue('--d') || 9);
    row.classList.toggle('is-jump', Math.abs(d - was) > 3); // wrapping round the back: no visible travel
    row.style.setProperty('--d', d);
    row.style.setProperty('--o', [1, 0.5, 0.24, 0][Math.min(Math.abs(d), 3)]);
    row.toggleAttribute('data-off', hidden);
    links[i].tabIndex = hidden ? -1 : 0;
    if (d === 0) links[i].setAttribute('aria-current', 'true'); else links[i].removeAttribute('aria-current');
  });
  const turnTo = (dir) => {
    const s = links[cur].dataset;
    faces += dir;
    turns.forEach((turn) => {
      const old = turn.lastElementChild;
      const face = old.cloneNode(true);
      face.href = `/product/${s.id}`;
      face.style.setProperty('--fa', `${faces * 90}deg`);
      const img = face.querySelector('img');
      if (img) { img.src = s.photo; img.alt = s.title; }
      else face.querySelectorAll('[data-f]').forEach((el) => { el.textContent = s[el.dataset.f]; });
      turn.append(face);
      turn.style.setProperty('--ta', `${faces * -90}deg`);
      if (STILL) old.remove();
      else setTimeout(() => old.remove(), 900);
    });
    new Image().src = links[(cur + 1) % n].dataset.photo;
  };
  const select = (i) => {
    if (i === cur) return;
    const dir = offset(i) > 0 ? 1 : -1;
    cur = i;
    layout();
    turnTo(dir);
  };
  const schedule = () => {
    clearTimeout(timer);
    if (active && !holding && !STILL) timer = setTimeout(() => { select((cur + 1) % n); schedule(); }, 2800);
  };
  links.forEach((a, i) => {
    a.addEventListener('click', (e) => { if (i !== cur) { e.preventDefault(); select(i); } }); // the lit word opens its search
    a.addEventListener('focus', () => { if (a.matches(':focus-visible')) select(i); });
  });
  box.addEventListener('keydown', (e) => {
    const step = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    select((cur + step + n) % n);
    links[cur].focus();
  });
  root.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') { holding = true; schedule(); } });
  root.addEventListener('pointerleave', () => { holding = root.contains(document.activeElement); schedule(); });
  root.addEventListener('focusin', () => { holding = true; schedule(); });
  root.addEventListener('focusout', () => { holding = false; schedule(); });
  layout();
  whileVisible(root, () => { active = true; schedule(); }, () => { active = false; schedule(); });
})();

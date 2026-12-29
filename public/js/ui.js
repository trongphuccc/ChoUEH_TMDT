// Shared interface behaviour, loaded by the navbar on every page: search suggestions, card tilt,
// recently viewed listings and the phone tab bar.
(function () {
  const U = window.AppUtils;
  if (!U) return;
  const RECENT = 'choueh:recent';
  const SEARCHES = 'choueh:searches';
  const read = (key) => { try { const v = JSON.parse(localStorage.getItem(key)); return Array.isArray(v) ? v : []; } catch (e) { return []; } };
  const write = (key, value) => { try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode: skip */ } };

  U.rememberListing = (id) => write(RECENT, [id, ...read(RECENT).filter((x) => x !== id)].slice(0, 12));

  // Only listings still on sale come back from the server, so sold items drop out by themselves.
  U.renderRecent = async (section, exceptId) => {
    const ids = read(RECENT).filter((id) => id !== exceptId);
    if (!section || !ids.length) return;
    try {
      const { data } = await fetch(`/api/products?ids=${ids.join(',')}&limit=12`).then((r) => r.json());
      const cards = ids.map((id) => data.find((p) => p._id === id)).filter((p) => p && p.listingType !== 'wanted');
      if (cards.length < 2) return;
      section.querySelector('[data-recent-row]').innerHTML = cards.map((p) => U.productCard(p)).join('');
      section.hidden = false;
    } catch (e) { /* optional block */ }
  };
  U.renderRecent(document.querySelector('[data-recent]'), document.body.dataset.product);

  /* ---- search suggestions: every site search box gets a listbox with live results ---- */
  document.querySelectorAll('form[role="search"]').forEach((form, n) => {
    const input = form.querySelector('input[name="search"]');
    if (!input) return;
    const box = document.createElement('ul');
    box.id = `suggest-${n}`;
    box.className = 'suggest';
    box.setAttribute('role', 'listbox');
    box.hidden = true;
    form.classList.add('has-suggest');
    form.append(box);
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', box.id);
    input.setAttribute('aria-expanded', 'false');
    let timer = 0;
    let ticket = 0;
    let at = -1;

    const close = () => { box.hidden = true; at = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
    const open = (rows) => {
      if (!rows.length) { close(); return; }
      box.innerHTML = rows.map((r, i) => `<li role="option" id="${box.id}-${i}" aria-selected="false"><a href="${r.href}" tabindex="-1">${r.html}</a></li>`).join('');
      box.hidden = false;
      at = -1;
      input.setAttribute('aria-expanded', 'true');
    };
    const searchRow = (term, icon) => ({
      href: `/products?search=${encodeURIComponent(term)}`,
      html: `<span class="material-symbols-outlined" aria-hidden="true">${icon}</span><span class="suggest__name">${U.esc(term)}</span>`
    });
    const history = () => open(read(SEARCHES).slice(0, 5).map((t) => searchRow(t, 'history')));
    const lookup = async (term) => {
      const mine = ++ticket;
      try {
        const { data } = await fetch(`/api/products?listingType=sell&limit=5&search=${encodeURIComponent(term)}`).then((r) => r.json());
        if (mine !== ticket || document.activeElement !== input) return;
        open([
          ...data.map((p) => ({
            href: `/product/${p._id}`,
            html: `<img src="${p.images && p.images[0] ? U.esc(U.sizedImage(p.images[0], 96)) : U.placeholderImage}" alt="" width="44" height="44"><span class="suggest__name">${U.esc(p.title)}</span><strong>${U.formatPrice(p.price)}</strong>`
          })),
          searchRow(term, 'search')
        ]);
      } catch (e) { close(); }
    };
    input.addEventListener('input', () => {
      clearTimeout(timer);
      const term = input.value.trim();
      if (term.length < 2) { ticket += 1; if (term) close(); else history(); return; }
      timer = setTimeout(() => lookup(term), 220);
    });
    input.addEventListener('focus', () => { if (input.value.trim().length < 2) history(); else lookup(input.value.trim()); });
    input.addEventListener('blur', () => setTimeout(close, 150));
    input.addEventListener('keydown', (e) => {
      const items = [...box.children];
      if (e.key === 'Escape') { close(); return; }
      if (box.hidden || !items.length) return;
      if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        at = (at + (e.key === 'ArrowDown' ? 1 : -1) + items.length + (at < 0 && e.key === 'ArrowUp' ? 1 : 0)) % items.length;
        items.forEach((li, i) => li.setAttribute('aria-selected', String(i === at)));
        input.setAttribute('aria-activedescendant', items[at].id);
      } else if (e.key === 'Enter' && at >= 0) {
        e.preventDefault();
        items[at].firstElementChild.click();
      }
    });
    box.addEventListener('mousedown', (e) => e.preventDefault()); // keep focus so the click lands
    form.addEventListener('submit', () => {
      const term = input.value.trim();
      if (term.length > 1) write(SEARCHES, [term, ...read(SEARCHES).filter((t) => t.toLowerCase() !== term.toLowerCase())].slice(0, 6));
    });
  });
  // "/" jumps to the search box that is on screen.
  document.addEventListener('keydown', (e) => {
    if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input, textarea, select, [contenteditable]')) return;
    const field = [...document.querySelectorAll('form[role="search"] input[name="search"], #search-input')]
      .find((i) => i.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
    if (field) { e.preventDefault(); field.focus(); }
  });

  /* ---- card tilt: the photo leans toward the pointer. One listener for every card, present or future. ---- */
  if (matchMedia('(hover: hover) and (pointer: fine)').matches && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    let lit = null;
    let raf = 0;
    document.addEventListener('pointermove', (e) => {
      const photo = e.target.closest?.('.pcard')?.querySelector('.pcard__photo') || null;
      if (lit && lit !== photo) { lit.style.removeProperty('--rx'); lit.style.removeProperty('--ry'); }
      lit = photo;
      if (!photo) return;
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const r = photo.parentElement.getBoundingClientRect();
        photo.style.setProperty('--ry', `${(((e.clientX - r.left) / r.width - 0.5) * 16).toFixed(1)}deg`);
        photo.style.setProperty('--rx', `${((0.5 - Math.min((e.clientY - r.top) / r.width, 1)) * 14).toFixed(1)}deg`);
      });
    }, { passive: true });
  }

  /* ---- phone tab bar ---- */
  const here = location.pathname;
  document.querySelectorAll('.tabbar a').forEach((a) => {
    const path = a.getAttribute('href');
    if (path === here || (path === '/products' && here.startsWith('/product/'))) a.setAttribute('aria-current', 'page');
  });
})();

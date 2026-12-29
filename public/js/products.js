// ===== Chợ UEH - Products Listing (AJAX) =====

document.addEventListener('DOMContentLoaded', () => {
  const grid = document.getElementById('product-grid');
  const countEl = document.getElementById('product-count');
  const resultCountEl = document.getElementById('result-count');
  const paginationEl = document.getElementById('pagination');
  const listingHeading = document.getElementById('listing-heading');
  const priceFilterLabel = document.getElementById('price-filter-label');
  const conditionFilterSection = document.getElementById('condition-filter-section');
  if (!grid) return;

  let currentPage = 1;
  let currentFilters = {
    listingType: 'sell'
  };

  const urlParams = new URLSearchParams(window.location.search);
  if (urlParams.get('listingType')) currentFilters.listingType = urlParams.get('listingType');
  if (urlParams.get('category')) {
    currentFilters.category = urlParams.get('category');
    const radio = document.querySelector(`input[name="category"][value="${currentFilters.category}"]`);
    if (radio) radio.checked = true;
  }
  if (urlParams.get('search')) {
    currentFilters.search = urlParams.get('search');
    const searchInput = document.getElementById('search-input');
    if (searchInput) searchInput.value = currentFilters.search;
  }
  if (urlParams.get('sort')) {
    currentFilters.sort = urlParams.get('sort');
    const sortSelectEl = document.getElementById('sort-filter');
    if (sortSelectEl) sortSelectEl.value = currentFilters.sort;
  }
  if (urlParams.get('courseCode')) {
    currentFilters.courseCode = urlParams.get('courseCode');
    const courseCodeInput = document.getElementById('course-code-filter');
    if (courseCodeInput) courseCodeInput.value = currentFilters.courseCode;
  }
  if (urlParams.get('faculty')) {
    currentFilters.faculty = urlParams.get('faculty');
    const facultyFilter = document.getElementById('faculty-filter');
    if (facultyFilter) facultyFilter.value = currentFilters.faculty;
  }

  const placeSelect = document.getElementById('place-filter');
  const slotBoxes = [...document.querySelectorAll('input[name="time-slot-filter"]')];
  currentFilters.place = urlParams.get('place') || '';
  placeSelect.value = currentFilters.place;
  currentFilters.slots = (urlParams.get('slots') || '').split(',').filter(Boolean);
  slotBoxes.forEach((box) => { box.checked = currentFilters.slots.includes(box.value); });
  ['condition', 'minPrice', 'maxPrice'].forEach((key) => { if (urlParams.get(key)) currentFilters[key] = urlParams.get(key); });
  if (currentFilters.minPrice) document.getElementById('min-price').value = currentFilters.minPrice;
  if (currentFilters.maxPrice) document.getElementById('max-price').value = currentFilters.maxPrice;
  currentPage = Math.max(1, Number(urlParams.get('page')) || 1);

  // === Filter chips rendering ===
  function renderFilterChips() {
    const container = document.getElementById('active-filters');
    if (!container) return;
    const esc = window.AppUtils?.escapeHTML || (s => s.replace(/</g, '&lt;'));
    const categoryLabels = {
      'sach': 'Sách & Tài liệu', 'dien-tu': 'Điện tử',
      'do-dung': 'Đồ dùng', 'thoi-trang': 'Thời trang',
      'xe': 'Xe & Phương tiện', 'khac': 'Khác'
    };
    const chips = [];
    if (currentFilters.search)
      chips.push({ label: `“${currentFilters.search}”`, reset: () => { currentFilters.search = ''; const el = document.getElementById('search-input'); if (el) el.value = ''; } });
    if (currentFilters.place)
      chips.push({ label: `Hẹn ở ${currentFilters.place}`, reset: () => { currentFilters.place = ''; placeSelect.value = ''; } });
    currentFilters.slots.forEach((slot) => chips.push({ label: slot, reset: () => { currentFilters.slots = currentFilters.slots.filter((x) => x !== slot); slotBoxes.forEach((b) => { if (b.value === slot) b.checked = false; }); } }));
    if (currentFilters.listingType && currentFilters.listingType !== 'sell')
      chips.push({ label: 'Đang cần', reset: () => { currentFilters.listingType = 'sell'; syncListingTypeUI(); } });
    if (currentFilters.category)
      chips.push({ label: categoryLabels[currentFilters.category] || currentFilters.category, reset: () => { currentFilters.category = ''; document.querySelectorAll('input[name="category"]').forEach(r => r.checked = false); } });
    if (currentFilters.faculty)
      chips.push({ label: currentFilters.faculty, reset: () => { currentFilters.faculty = ''; const el = document.getElementById('faculty-filter'); if (el) el.value = ''; } });
    if (currentFilters.courseCode)
      chips.push({ label: currentFilters.courseCode.toUpperCase(), reset: () => { currentFilters.courseCode = ''; const el = document.getElementById('course-code-filter'); if (el) el.value = ''; } });
    if (currentFilters.minPrice)
      chips.push({ label: `Từ ${Number(currentFilters.minPrice).toLocaleString('vi-VN')}đ`, reset: () => { currentFilters.minPrice = ''; const el = document.getElementById('min-price'); if (el) el.value = ''; } });
    if (currentFilters.maxPrice)
      chips.push({ label: `Đến ${Number(currentFilters.maxPrice).toLocaleString('vi-VN')}đ`, reset: () => { currentFilters.maxPrice = ''; const el = document.getElementById('max-price'); if (el) el.value = ''; } });
    if (currentFilters.condition)
      chips.push({ label: currentFilters.condition === 'new' ? 'Mới' : 'Đã dùng', reset: () => { currentFilters.condition = ''; setActiveConditionButton(''); } });

    if (!chips.length) { container.innerHTML = ''; return; }
    window._filterChips = chips;
    container.innerHTML = chips.map((c, i) => `
      <button onclick="removeFilter(${i})" class="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-[#004e57] text-white text-xs font-semibold hover:bg-[#005f69] transition-colors">
        ${esc(c.label)}
        <span class="material-symbols-outlined" style="font-size:14px;line-height:1">close</span>
      </button>`).join('');
  }

  window.removeFilter = function (index) {
    if (!window._filterChips?.[index]) return;
    window._filterChips[index].reset();
    currentPage = 1;
    renderFilterChips();
    loadProducts();
  };

  function syncListingTypeUI() {
    const isWanted = currentFilters.listingType === 'wanted';
    const tabs = document.querySelectorAll('.listing-type-tab');

    tabs.forEach((tab) => {
      const tabIsActive = tab.dataset.listingType === currentFilters.listingType;
      tab.setAttribute('aria-selected', String(tabIsActive));
    });

    listingHeading.textContent = isWanted ? 'Bảng Đang cần' : 'Đồ đang bán';
    countEl.textContent = 'Đang tải...';
    priceFilterLabel.textContent = isWanted ? 'Ngân sách mong muốn (VND)' : 'Khoảng giá (VND)';
    conditionFilterSection.classList.toggle('hidden', isWanted);
  }

  function setActiveConditionButton(conditionValue = '') {
    document.querySelectorAll('.condition-btn').forEach((button) => {
      const isActive = button.dataset.condition === conditionValue;
      button.classList.toggle('bg-[#d6eae8]', isActive);
      button.classList.toggle('text-[#004e57]', isActive);
    });
  }

  let ticket = 0; // only the latest request may paint the grid
  async function loadProducts() {
    const mine = ++ticket;
    grid.innerHTML = Array(6).fill('<div class="skeleton aspect-square"></div>').join('');

    const params = new URLSearchParams();
    params.set('page', currentPage);
    params.set('limit', 12);
    params.set('listingType', currentFilters.listingType || 'sell');

    if (currentFilters.search) params.set('search', currentFilters.search);
    if (currentFilters.category) params.set('category', currentFilters.category);
    if (currentFilters.condition && currentFilters.listingType !== 'wanted') params.set('condition', currentFilters.condition);
    if (currentFilters.minPrice) params.set('minPrice', currentFilters.minPrice);
    if (currentFilters.maxPrice) params.set('maxPrice', currentFilters.maxPrice);
    if (currentFilters.sort) params.set('sort', currentFilters.sort);
    if (currentFilters.courseCode) params.set('courseCode', currentFilters.courseCode);
    if (currentFilters.faculty) params.set('faculty', currentFilters.faculty);
    if (currentFilters.place) params.set('place', currentFilters.place);
    if (currentFilters.slots.length) params.set('slots', currentFilters.slots.join(','));

    // The address bar mirrors the filters, so the list can be shared and Back returns to the same view.
    const shown = new URLSearchParams(params);
    shown.delete('limit');
    if (currentPage === 1) shown.delete('page');
    if (shown.get('listingType') === 'sell') shown.delete('listingType');
    history.replaceState(null, '', shown.size ? `?${shown}` : location.pathname);

    try {
      const res = await fetch(`/api/products?${params.toString()}`);
      const data = await res.json();
      if (mine !== ticket) return;
      const isWanted = currentFilters.listingType === 'wanted';

      if (data.success && data.data.length > 0) {
        grid.innerHTML = data.data.map((product) => window.AppUtils.productCard(product)).join('');
        countEl.textContent = isWanted
          ? `${data.pagination.total} nhu cầu`
          : `${data.pagination.total} món`;
        if (resultCountEl) resultCountEl.textContent = `${data.pagination.total} bài đăng`;
        renderPagination(data.pagination);
      } else {
        grid.innerHTML = `
          <div class="col-span-full empty">
            <img src="/images/zeen-mascot.png" alt="" width="110" height="116" loading="lazy">
            <h3>${isWanted ? 'Chưa có bài “Đang cần” phù hợp' : 'Chưa có món nào khớp'}</h3>
            <p>${isWanted ? 'Thử đổi khoa, môn học hoặc ngân sách.' : 'Thử bỏ bớt bộ lọc, hoặc đăng bài “Đang cần” để người có món nhắn bạn.'}</p>
          </div>
        `;
        countEl.textContent = isWanted ? '0 nhu cầu' : '0 món';
        if (resultCountEl) resultCountEl.textContent = '0 bài đăng';
        paginationEl.innerHTML = '';
      }
    } catch (error) {
      if (mine !== ticket) return;
      grid.innerHTML = '<p class="col-span-full text-center text-red-500 py-8">Lỗi kết nối server</p>';
    }
  }

  function renderPagination(pagination) {
    if (pagination.pages <= 1) {
      paginationEl.innerHTML = '';
      return;
    }

    let html = '';
    if (pagination.page > 1) {
      html += `<button class="w-10 h-10 flex items-center justify-center rounded-lg bg-[#e8ece6] hover:bg-[#d6ddd6] text-[#4a6164] transition-colors" onclick="goToPage(${pagination.page - 1})"><span class="material-symbols-outlined">chevron_left</span></button>`;
    }

    for (let i = 1; i <= pagination.pages; i += 1) {
      const active = i === pagination.page
        ? 'bg-[#004e57] text-white font-bold'
        : 'bg-[#e8ece6] hover:bg-[#d6ddd6] text-[#4a6164]';
      html += `<button class="w-10 h-10 flex items-center justify-center rounded-lg ${active} transition-colors" onclick="goToPage(${i})">${i}</button>`;
    }

    if (pagination.page < pagination.pages) {
      html += `<button class="w-10 h-10 flex items-center justify-center rounded-lg bg-[#e8ece6] hover:bg-[#d6ddd6] text-[#4a6164] transition-colors" onclick="goToPage(${pagination.page + 1})"><span class="material-symbols-outlined">chevron_right</span></button>`;
    }

    paginationEl.innerHTML = html;
  }

  window.goToPage = function goToPage(page) {
    currentPage = page;
    loadProducts();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  let searchTimeout;
  const searchInput = document.getElementById('search-input');
  if (searchInput) {
    searchInput.addEventListener('input', (event) => {
      clearTimeout(searchTimeout);
      searchTimeout = setTimeout(() => {
        currentFilters.search = event.target.value.trim();
        currentPage = 1;
        loadProducts();
        renderFilterChips();
      }, 400);
    });
  }

  document.querySelectorAll('input[name="category"]').forEach((radio) => {
    radio.addEventListener('change', (event) => {
      currentFilters.category = event.target.value;
      currentPage = 1;
      loadProducts();
      renderFilterChips();
    });
  });

  document.querySelectorAll('.condition-btn').forEach((button) => {
    button.addEventListener('click', () => {
      setActiveConditionButton(button.dataset.condition);
      currentFilters.condition = button.dataset.condition;
      currentPage = 1;
      loadProducts();
      renderFilterChips();
    });
  });

  document.querySelectorAll('.listing-type-tab').forEach((button) => {
    button.addEventListener('click', () => {
      currentFilters.listingType = button.dataset.listingType;
      currentFilters.condition = '';
      setActiveConditionButton('');
      currentPage = 1;
      syncListingTypeUI();
      loadProducts();
      renderFilterChips();
    });
  });

  const sortSelect = document.getElementById('sort-filter');
  if (sortSelect) {
    sortSelect.addEventListener('change', () => {
      currentFilters.sort = sortSelect.value;
      currentPage = 1;
      loadProducts();
    });
  }

  // Every filter applies as soon as it changes; there is no separate "apply" step.
  const refresh = () => { currentPage = 1; loadProducts(); renderFilterChips(); };
  const onChange = (id, apply) => document.getElementById(id)?.addEventListener('change', (e) => { apply(e.target.value.trim()); refresh(); });
  onChange('min-price', (v) => { currentFilters.minPrice = v; });
  onChange('max-price', (v) => { currentFilters.maxPrice = v; });
  onChange('course-code-filter', (v) => { currentFilters.courseCode = v.toUpperCase(); });
  onChange('faculty-filter', (v) => { currentFilters.faculty = v; });
  onChange('place-filter', (v) => { currentFilters.place = v; });
  slotBoxes.forEach((box) => box.addEventListener('change', () => {
    currentFilters.slots = slotBoxes.filter((b) => b.checked).map((b) => b.value);
    refresh();
  }));
  document.getElementById('clear-filters').addEventListener('click', () => {
    currentFilters = { listingType: currentFilters.listingType, slots: [], place: '' };
    document.querySelectorAll('#filters input[type="text"], #filters input[type="number"], #filters select, #search-input').forEach((el) => { el.value = ''; });
    slotBoxes.forEach((b) => { b.checked = false; });
    document.querySelector('input[name="category"][value=""]').checked = true;
    setActiveConditionButton('');
    refresh();
  });

  syncListingTypeUI();
  setActiveConditionButton(currentFilters.condition || '');
  loadProducts();
  renderFilterChips();
});

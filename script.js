const API_URL = 'https://api.thecatapi.com/v1/images/search';
const LIMIT = 15;

const CAT_API_KEY = '';

let currentTab = 'all';
let allCats = [];
let favorites = JSON.parse(localStorage.getItem('favoriteCats') || '[]');
let isLoading = false;

const loadedCatIds = new Set();

const grid     = document.getElementById('catGrid');
const loading  = document.getElementById('loading');
const emptyMsg = document.getElementById('emptyMsg');
const sentinel = document.getElementById('sentinel');

function fetchCats(url) {
  const headers = {};
  if (CAT_API_KEY) headers['x-api-key'] = CAT_API_KEY;
  return fetch(url, Object.keys(headers).length ? { headers } : undefined);
}

function escapeForAttrSelector(id) {
  const s = String(id);
  if (typeof CSS !== 'undefined' && typeof CSS.escape === 'function') {
    return CSS.escape(s);
  }
  return s.replace(/\\/g, '\\\\').replace(/"/g, '\\"');
}

function findHeartButton(catId) {
  return grid.querySelector(`.cat-card[data-id="${escapeForAttrSelector(catId)}"] .heart-btn`);
}

// Favorites helpers

function saveFavorites() {
  localStorage.setItem('favoriteCats', JSON.stringify(favorites));
}

function isFavorite(id) {
  return favorites.some(cat => cat.id === id);
}

function toggleFavorite(cat) {
  if (isFavorite(cat.id)) {
    favorites = favorites.filter(c => c.id !== cat.id);
  } else {
    favorites.push({ id: cat.id, url: cat.url });
  }
  saveFavorites();

  if (currentTab === 'all') {
    const heartBtn = findHeartButton(cat.id);
    if (heartBtn) {
      heartBtn.classList.toggle('active', isFavorite(cat.id));
      heartBtn.setAttribute('aria-label', isFavorite(cat.id) ? 'Убрать из любимых' : 'Добавить в любимые');
    }
  } else {
    renderCurrentTab();
  }
}

// SVG helpers

const HEART_PATH = 'M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z';

function heartSVG() {
  return `
    <svg class="heart-outline" viewBox="0 0 24 24" width="26" height="26" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="${HEART_PATH}"/>
    </svg>
    <svg class="heart-filled" viewBox="0 0 24 24" width="26" height="26" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
      <path d="${HEART_PATH}"/>
    </svg>
  `;
}

// Card factory

function createCard(cat) {
  const card = document.createElement('div');
  card.className = 'cat-card';
  card.dataset.id = cat.id;

  const img = document.createElement('img');
  img.src = cat.url;
  img.alt = `Фото кота (id ${cat.id})`;
  img.className = 'cat-img';
  img.loading = 'lazy';

  const heartBtn = document.createElement('button');
  heartBtn.className = 'heart-btn' + (isFavorite(cat.id) ? ' active' : '');
  heartBtn.setAttribute('aria-label', isFavorite(cat.id) ? 'Убрать из любимых' : 'Добавить в любимые');
  heartBtn.innerHTML = heartSVG();

  heartBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    toggleFavorite(cat);
  });

  card.appendChild(img);
  card.appendChild(heartBtn);

  return card;
}

// API loading

function refreshSentinelObserver() {
  if (currentTab !== 'all') return;
  requestAnimationFrame(() => {
    observer.unobserve(sentinel);
    observer.observe(sentinel);
  });
}

async function loadMoreCats() {
  if (isLoading || currentTab !== 'all') return;
  isLoading = true;
  loading.textContent = '... загружаем еще котиков ...';

  let loadedOk = false;
  try {
    const response = await fetchCats(`${API_URL}?limit=${LIMIT}`);
    if (!response.ok) throw new Error(`HTTP error ${response.status}`);
    const cats = await response.json();

    const newCats = [];
    for (const cat of cats) {
      if (!cat.id || loadedCatIds.has(cat.id)) continue;
      loadedCatIds.add(cat.id);
      newCats.push(cat);
    }

    allCats = allCats.concat(newCats);
    const fragment = document.createDocumentFragment();
    newCats.forEach(cat => fragment.appendChild(createCard(cat)));
    grid.appendChild(fragment);
    loading.textContent = '... загружаем еще котиков ...';
    loadedOk = true;
  } catch (err) {
    console.error('Failed to load cats:', err);
    loading.textContent = '... загружаем еще котиков ...';
  } finally {
    isLoading = false;
  }

  if (loadedOk) {
    refreshSentinelObserver();
  }
}

// Tab rendering

function renderCurrentTab() {
  grid.innerHTML = '';

  if (currentTab === 'all') {
    emptyMsg.style.display = 'none';
    loading.style.display = 'block';
    const fragment = document.createDocumentFragment();
    allCats.forEach(cat => fragment.appendChild(createCard(cat)));
    grid.appendChild(fragment);
  } else {
    loading.style.display = 'none';
    if (favorites.length === 0) {
      emptyMsg.style.display = 'block';
    } else {
      emptyMsg.style.display = 'none';
      const fragment = document.createDocumentFragment();
      favorites.forEach(cat => fragment.appendChild(createCard(cat)));
      grid.appendChild(fragment);
    }
  }
}

function switchTab(tab) {
  if (currentTab === tab) return;
  currentTab = tab;

  document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });

  renderCurrentTab();

  if (tab === 'all') {
    observer.observe(sentinel);
  } else {
    observer.unobserve(sentinel);
  }
}

// Infinite scroll

const observer = new IntersectionObserver(
  (entries) => {
    if (entries[0].isIntersecting && currentTab === 'all' && !isLoading) {
      loadMoreCats();
    }
  },
  { rootMargin: '300px' }
);

// Bootstrap

document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => switchTab(btn.dataset.tab));
});

observer.observe(sentinel);
loadMoreCats();

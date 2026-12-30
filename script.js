/* ==========================================================================
   الشامي للبلايستيشن — منطق الواجهة والتفاعل (script.js)
   يعمل تلقائياً مع ملفات games.json و categories.json ولوحة manager.html
   ========================================================================== */

const CONFIG = {
    whatsappNumber: '963944650364',
    gamesFile: 'games.json',
    categoriesFile: 'categories.json',
    cartStorageKey: 'alshami_ps_cart',
    placeholderCover: 'images/placeholder.webp',
    recentCount: 8,
    platformsMeta: {
        ps5: { label: 'PlayStation 5', short: 'PS5', page: 'ps5.html' },
        ps4: { label: 'PlayStation 4', short: 'PS4', page: 'ps4.html' },
        ps3: { label: 'PlayStation 3', short: 'PS3', page: 'ps3.html' },
        ps2: { label: 'PlayStation 2', short: 'PS2', page: 'ps2.html' },
        pc: { label: 'PC Games', short: 'PC', page: 'pc.html' }
    }
};

let allGames = [];
let allCategories = [];
let cart = loadSavedCart();

// حالة البحث الشامل (search.html)
const searchState = {
    query: '',
    platform: 'all',
    selectedGenres: [],
    sort: 'newest'
};

// حالة تصفية صفحات الأجهزة (ps4.html, pc.html, ...)
const platformFilterState = {
    query: '',
    selectedTag: '',
    sort: 'newest'
};

let currentDetailGame = null;
let lastFocusedElement = null;
let clearConfirmTimer = null;

/* ==========================================
   عناصر الواجهة (DOM Elements)
   ========================================== */
const mainContent = document.getElementById('mainContent');

// عناصر الصفحة الرئيسية
const statTotalGames = document.getElementById('statTotalGames');
const statActivePlatforms = document.getElementById('statActivePlatforms');
const statArabicGames = document.getElementById('statArabicGames');
const platformsActiveGrid = document.getElementById('platformsActiveGrid');
const platformsUpcomingGrid = document.getElementById('platformsUpcomingGrid');
const upcomingSectionLabel = document.getElementById('upcomingSectionLabel');
const recentGamesGrid = document.getElementById('recentGamesGrid');

// عناصر صفحات الأجهزة
const platformGamesGrid = document.getElementById('platformGamesGrid');
const platformToolbar = document.getElementById('platformToolbar');
const platformSearchInput = document.getElementById('platformSearchInput');
const clearPlatformSearchBtn = document.getElementById('clearPlatformSearchBtn');
const platformSortSelect = document.getElementById('platformSortSelect');
const platformQuickTags = document.getElementById('platformQuickTags');
const platformResultsCount = document.getElementById('platformResultsCount');

// عناصر صفحة البحث (search.html)
const globalSearchInput = document.getElementById('globalSearchInput');
const clearSearchBtn = document.getElementById('clearSearchBtn');
const searchPlatformFilters = document.getElementById('searchPlatformFilters');
const searchSortSelect = document.getElementById('searchSortSelect');
const toggleGenresBtn = document.getElementById('toggleGenresBtn');
const activeFiltersCount = document.getElementById('activeFiltersCount');
const resetFiltersBtn = document.getElementById('resetFiltersBtn');
const genresContainer = document.getElementById('genresContainer');
const searchResultsCount = document.getElementById('searchResultsCount');
const searchResults = document.getElementById('searchResults');

// عناصر بطاقة التفاصيل
const gameDetailsOverlay = document.getElementById('gameDetailsOverlay');
const closeDetailsBtn = document.getElementById('closeDetailsBtn');
const detailCover = document.getElementById('detailCover');
const detailTitle = document.getElementById('detailTitle');
const detailPlatform = document.getElementById('detailPlatform');
const detailSize = document.getElementById('detailSize');
const detailDescription = document.getElementById('detailDescription');
const detailTags = document.getElementById('detailTags');
const detailAddToCartBtn = document.getElementById('detailAddToCartBtn');
const shareGameBtn = document.getElementById('shareGameBtn');

// عناصر السلة
const cartFab = document.getElementById('cartFab');
const cartBadge = document.getElementById('cartBadge');
const cartModalOverlay = document.getElementById('cartModalOverlay');
const closeCartBtn = document.getElementById('closeCartBtn');
const cartItemsContainer = document.getElementById('cartItemsContainer');
const cartTotalCountText = document.getElementById('cartTotalCountText');
const cartTotalSize = document.getElementById('cartTotalSize');
const cartNoteInput = document.getElementById('cartNoteInput');
const orderWhatsappBtn = document.getElementById('orderWhatsappBtn');
const copyCartBtn = document.getElementById('copyCartBtn');
const clearCartBtn = document.getElementById('clearCartBtn');

/* ==========================================
   التهيئة عند تحميل الصفحة
   ========================================== */
document.addEventListener('DOMContentLoaded', async () => {
    await loadData();
    syncCartWithCatalog();

    const page = document.body.dataset.page || 'home';

    if (page === 'home') {
        renderHomePage();
    } else if (platformGamesGrid) {
        initPlatformPage();
    } else if (page === 'search') {
        applySearchUrlParams();
        renderGenreFilters();
        executeSearch();
    }

    updateCartUI();
    initEventListeners();
    openGameFromUrlIfPresent();
});

/* ==========================================
   جلب البيانات من ملفات JSON
   ========================================== */
async function loadData() {
    try {
        const [gamesRes, catsRes] = await Promise.all([
            fetch(CONFIG.gamesFile),
            fetch(CONFIG.categoriesFile)
        ]);

        if (gamesRes.ok) {
            const gamesData = await gamesRes.json();
            allGames = Array.isArray(gamesData) ? gamesData : [];
        }

        if (catsRes.ok) {
            const catsData = await catsRes.json();
            allCategories = Array.isArray(catsData) ? catsData : [];
        }
    } catch (error) {
        console.warn('تعذر تحميل ملفات JSON:', error);
    }
}

/* ==========================================
   تهيئة الصفحة الرئيسية (index.html)
   ========================================== */
function renderHomePage() {
    const counts = { ps5: 0, ps4: 0, ps3: 0, ps2: 0, pc: 0 };
    let arabicCount = 0;

    allGames.forEach(g => {
        const plat = String(g.platform || '').toLowerCase();
        if (plat in counts) counts[plat] += 1;
        if (getGameTags(g).includes('معربة')) arabicCount += 1;
    });

    const activePlatformsCount = Object.values(counts).filter(c => c > 0).length;

    if (statTotalGames) statTotalGames.textContent = allGames.length;
    if (statActivePlatforms) statActivePlatforms.textContent = activePlatformsCount;
    if (statArabicGames) statArabicGames.textContent = arabicCount;

    // إعادة ترتيب بطاقات الأجهزة تلقائياً: المتوفرة أولاً ثم القادمة قريباً
    if (platformsActiveGrid && platformsUpcomingGrid) {
        const allCards = [
            ...platformsActiveGrid.querySelectorAll('.platform-card'),
            ...platformsUpcomingGrid.querySelectorAll('.platform-card')
        ];

        const activeCards = [];
        const emptyCards = [];

        allCards.forEach(card => {
            const plat = String(card.dataset.platform || '').toLowerCase();
            const count = counts[plat] || 0;
            const pill = card.querySelector('.platform-count-pill');

            if (count > 0) {
                card.classList.remove('is-empty');
                if (pill) pill.textContent = formatArabicGameCount(count);
                activeCards.push({ card, count, plat });
            } else {
                card.classList.add('is-empty');
                if (pill) pill.textContent = 'قريباً';
                emptyCards.push(card);
            }
        });

        // ترتيب البطاقات النشطة حسب الترتيب المعتاد أو الأكثر ألعاباً
        activeCards.sort((a, b) => b.count - a.count);

        platformsActiveGrid.innerHTML = '';
        activeCards.forEach(({ card }) => platformsActiveGrid.appendChild(card));

        platformsUpcomingGrid.innerHTML = '';
        emptyCards.forEach(card => platformsUpcomingGrid.appendChild(card));

        const hasUpcoming = emptyCards.length > 0;
        platformsUpcomingGrid.hidden = !hasUpcoming;
        if (upcomingSectionLabel) upcomingSectionLabel.hidden = !hasUpcoming;
    }

    // قسم أحدث الإضافات (مرتب حسب الأحدث بالمعرّف الزمني)
    if (recentGamesGrid) {
        const newest = sortGames(allGames, 'newest').slice(0, CONFIG.recentCount);
        recentGamesGrid.innerHTML = '';

        if (newest.length === 0) {
            recentGamesGrid.innerHTML = `
                <div class="empty-state">
                    <i class="fa-solid fa-gamepad"></i>
                    <h3>المكتبة قيد التحديث</h3>
                    <p>سيتم عرض أحدث الألعاب المضافة هنا تلقائياً فور إضافتها.</p>
                </div>
            `;
            return;
        }

        newest.forEach(game => {
            recentGamesGrid.appendChild(createGameCard(game, { showPlatform: true }));
        });
    }
}

/* ==========================================
   توليد بطاقة لعبة متكاملة وقابلة للوصول بلوحة المفاتيح
   ========================================== */
function createGameCard(game, options = {}) {
    const showPlatform = Boolean(options.showPlatform);
    const isAdded = isInCart(game.id);
    const tags = getGameTags(game);
    const isArabic = tags.includes('معربة');
    const platShort = getPlatformShort(game.platform);

    const card = document.createElement('article');
    card.className = 'game-card';
    card.setAttribute('role', 'button');
    card.setAttribute('tabindex', '0');
    card.setAttribute('aria-label', `عرض تفاصيل لعبة ${game.title}`);

    const coverSrc = game.cover || CONFIG.placeholderCover;

    card.innerHTML = `
        <div class="game-card-cover">
            <img src="${escapeHTML(coverSrc)}" alt="غلاف ${escapeHTML(game.title)}" loading="lazy" decoding="async">
            ${isArabic ? '<span class="game-ar-ribbon">معربة</span>' : ''}
            ${showPlatform ? `<span class="game-platform-badge">${escapeHTML(platShort)}</span>` : ''}
            <span class="game-size-badge">${escapeHTML(formatSize(game.size))}</span>
        </div>
        <div class="game-card-info">
            <h3 class="game-card-title">${escapeHTML(game.title)}</h3>
            <button type="button" class="card-add-btn ${isAdded ? 'added' : ''}" data-id="${escapeHTML(String(game.id))}" aria-label="${isAdded ? 'إزالة من السلة' : 'إضافة إلى السلة'}: ${escapeHTML(game.title)}">
                <i class="fa-solid ${isAdded ? 'fa-check' : 'fa-cart-plus'}"></i>
                <span>${isAdded ? 'في السلة' : 'إضافة للسلة'}</span>
            </button>
        </div>
    `;

    const img = card.querySelector('img');
    img?.addEventListener('error', () => {
        if (!img.dataset.fallbackApplied) {
            img.dataset.fallbackApplied = '1';
            img.src = CONFIG.placeholderCover;
        }
    });

    card.addEventListener('click', (e) => {
        if (e.target.closest('.card-add-btn')) return;
        openGameDetails(game, card);
    });

    card.addEventListener('keydown', (e) => {
        if (e.target.closest('.card-add-btn')) return;
        if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openGameDetails(game, card);
        }
    });

    const addBtn = card.querySelector('.card-add-btn');
    addBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleCartItem(game);
    });

    return card;
}

/* ==========================================
   صفحات الأجهزة المنفصلة (ps5, ps4, ps3, ps2, pc)
   ========================================== */
function initPlatformPage() {
    const currentPlatform = String(platformGamesGrid.dataset.platform || '').toLowerCase();
    const platformGames = allGames.filter(g => String(g.platform).toLowerCase() === currentPlatform);

    if (platformGames.length === 0) {
        if (platformToolbar) platformToolbar.hidden = true;
        if (platformResultsCount) platformResultsCount.textContent = 'قريباً';
        renderPlatformEmptyState(currentPlatform);
        return;
    }

    if (platformToolbar) platformToolbar.hidden = false;
    renderPlatformQuickTags(platformGames);
    renderPlatformPageGames();
}

function renderPlatformQuickTags(platformGames) {
    if (!platformQuickTags) return;

    const tagCounts = new Map();
    platformGames.forEach(g => {
        getGameTags(g).forEach(tag => {
            tagCounts.set(tag, (tagCounts.get(tag) || 0) + 1);
        });
    });

    if (tagCounts.size === 0) {
        platformQuickTags.hidden = true;
        return;
    }

    platformQuickTags.hidden = false;
    platformQuickTags.innerHTML = '';

    const allBtn = document.createElement('button');
    allBtn.type = 'button';
    allBtn.className = 'genre-btn active';
    allBtn.textContent = 'الكل';
    allBtn.dataset.tag = '';
    platformQuickTags.appendChild(allBtn);

    const sortedTags = [...tagCounts.entries()].sort((a, b) => b[1] - a[1]);
    sortedTags.forEach(([tag]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'genre-btn';
        btn.textContent = tag;
        btn.dataset.tag = tag;
        platformQuickTags.appendChild(btn);
    });
}

function renderPlatformPageGames() {
    if (!platformGamesGrid) return;

    const currentPlatform = String(platformGamesGrid.dataset.platform || '').toLowerCase();
    const totalForPlatform = allGames.filter(g => String(g.platform).toLowerCase() === currentPlatform);

    if (totalForPlatform.length === 0) {
        renderPlatformEmptyState(currentPlatform);
        return;
    }

    const q = platformFilterState.query.trim().toLowerCase();
    const selectedTag = platformFilterState.selectedTag;

    const filtered = totalForPlatform.filter(game => {
        const matchQuery = !q || String(game.title).toLowerCase().includes(q) ||
            String(game.description || '').toLowerCase().includes(q);
        const matchTag = !selectedTag || getGameTags(game).includes(selectedTag);
        return matchQuery && matchTag;
    });

    const sorted = sortGames(filtered, platformFilterState.sort);

    if (platformResultsCount) {
        platformResultsCount.textContent =
            sorted.length === totalForPlatform.length
                ? formatArabicGameCount(sorted.length)
                : `عرض ${sorted.length} من ${totalForPlatform.length}`;
    }

    platformGamesGrid.innerHTML = '';

    if (sorted.length === 0) {
        platformGamesGrid.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-magnifying-glass"></i>
                <h3>لا توجد ألعاب مطابقة</h3>
                <p>جرّب تغيير كلمة البحث أو اختيار تصنيف آخر.</p>
                <div class="empty-state-actions">
                    <button type="button" class="hero-btn-primary" id="clearPlatformFiltersBtn">
                        <i class="fa-solid fa-rotate-left"></i> عرض جميع الألعاب
                    </button>
                </div>
            </div>
        `;
        document.getElementById('clearPlatformFiltersBtn')?.addEventListener('click', () => {
            platformFilterState.query = '';
            platformFilterState.selectedTag = '';
            if (platformSearchInput) platformSearchInput.value = '';
            if (clearPlatformSearchBtn) clearPlatformSearchBtn.hidden = true;
            platformQuickTags?.querySelectorAll('.genre-btn').forEach(b => {
                b.classList.toggle('active', b.dataset.tag === '');
            });
            renderPlatformPageGames();
        });
        return;
    }

    sorted.forEach(game => {
        platformGamesGrid.appendChild(createGameCard(game, { showPlatform: false }));
    });
}

function renderPlatformEmptyState(platform) {
    if (!platformGamesGrid) return;
    const meta = CONFIG.platformsMeta[platform] || { short: platform.toUpperCase() };
    const requestText = encodeURIComponent(`مرحباً الشامي للبلايستيشن، هل تتوفر ألعاب لجهاز ${meta.short}؟`);

    platformGamesGrid.innerHTML = `
        <div class="empty-state">
            <i class="fa-solid fa-clock"></i>
            <h3>قسم ${escapeHTML(meta.short)} قيد التجهيز</h3>
            <p>لم تُضف ألعاب لهذا الجهاز على الموقع بعد. يمكنك تصفح الألعاب المتوفرة حالياً أو الاستفسار مباشرة عبر واتساب.</p>
            <div class="empty-state-actions">
                <a href="ps4.html" class="hero-btn-primary"><i class="fa-brands fa-playstation"></i> ألعاب PS4</a>
                <a href="pc.html" class="hero-btn-secondary"><i class="fa-solid fa-desktop"></i> ألعاب PC</a>
                <a href="https://wa.me/${CONFIG.whatsappNumber}?text=${requestText}" target="_blank" rel="noopener noreferrer" class="hero-btn-secondary">
                    <i class="fa-brands fa-whatsapp"></i> استفسر عبر واتساب
                </a>
            </div>
        </div>
    `;
}

/* ==========================================
   صفحة البحث الشامل (search.html)
   ========================================== */
function applySearchUrlParams() {
    const params = new URLSearchParams(window.location.search);
    const q = params.get('q');
    const platform = params.get('platform');
    const tag = params.get('tag');
    const sort = params.get('sort');

    if (q) {
        searchState.query = q;
        if (globalSearchInput) globalSearchInput.value = q;
        if (clearSearchBtn) clearSearchBtn.hidden = false;
    }

    if (platform && ['all', 'ps5', 'ps4', 'ps3', 'ps2', 'pc'].includes(platform.toLowerCase())) {
        searchState.platform = platform.toLowerCase();
        searchPlatformFilters?.querySelectorAll('.filter-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.platform === searchState.platform);
        });
    }

    if (tag) {
        searchState.selectedGenres = tag.split(',').map(t => t.trim()).filter(Boolean);
        if (toggleGenresBtn && genresContainer && searchState.selectedGenres.length > 0) {
            toggleGenresBtn.setAttribute('aria-expanded', 'true');
            genresContainer.hidden = false;
        }
    }

    if (sort && ['newest', 'size-asc', 'size-desc', 'title-asc'].includes(sort)) {
        searchState.sort = sort;
        if (searchSortSelect) searchSortSelect.value = sort;
    }
}

function renderGenreFilters() {
    if (!genresContainer) return;
    genresContainer.innerHTML = '';

    allCategories.forEach(cat => {
        const name = typeof cat === 'string' ? cat : cat.name;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'genre-btn';
        if (searchState.selectedGenres.includes(name)) {
            btn.classList.add('active');
        }
        btn.textContent = name;
        btn.dataset.genre = name;

        btn.addEventListener('click', () => {
            btn.classList.toggle('active');
            if (searchState.selectedGenres.includes(name)) {
                searchState.selectedGenres = searchState.selectedGenres.filter(g => g !== name);
            } else {
                searchState.selectedGenres.push(name);
            }
            executeSearch();
        });

        genresContainer.appendChild(btn);
    });
}

function updateSearchFilterBadges() {
    const genreCount = searchState.selectedGenres.length;
    if (activeFiltersCount) {
        activeFiltersCount.textContent = genreCount;
        activeFiltersCount.hidden = genreCount === 0;
    }
    const hasAnyFilter = Boolean(searchState.query.trim()) ||
        searchState.platform !== 'all' ||
        genreCount > 0;
    if (resetFiltersBtn) {
        resetFiltersBtn.hidden = !hasAnyFilter;
    }
}

function resetAllSearchFilters() {
    searchState.query = '';
    searchState.platform = 'all';
    searchState.selectedGenres = [];
    searchState.sort = 'newest';

    if (globalSearchInput) globalSearchInput.value = '';
    if (clearSearchBtn) clearSearchBtn.hidden = true;
    if (searchSortSelect) searchSortSelect.value = 'newest';

    searchPlatformFilters?.querySelectorAll('.filter-btn').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.platform === 'all');
    });
    genresContainer?.querySelectorAll('.genre-btn').forEach(btn => {
        btn.classList.remove('active');
    });

    executeSearch();
}

function executeSearch() {
    if (!searchResults) return;

    updateSearchFilterBadges();

    const query = searchState.query.trim().toLowerCase();
    const results = allGames.filter(game => {
        const matchQuery = !query ||
            String(game.title).toLowerCase().includes(query) ||
            String(game.description || '').toLowerCase().includes(query);

        const matchPlatform = searchState.platform === 'all' ||
            String(game.platform).toLowerCase() === searchState.platform.toLowerCase();

        const gameTags = getGameTags(game);
        const matchGenres = searchState.selectedGenres.length === 0 ||
            searchState.selectedGenres.every(g => gameTags.includes(g));

        return matchQuery && matchPlatform && matchGenres;
    });

    const sorted = sortGames(results, searchState.sort);

    if (searchResultsCount) {
        searchResultsCount.textContent =
            sorted.length === 0
                ? 'لا توجد نتائج'
                : formatArabicGameCount(sorted.length);
    }

    searchResults.innerHTML = '';

    if (sorted.length === 0) {
        searchResults.innerHTML = `
            <div class="empty-state">
                <i class="fa-solid fa-magnifying-glass"></i>
                <h3>لا توجد نتائج مطابقة للبحث</h3>
                <p>جرّب إزالة بعض التصنيفات أو اختيار جهاز آخر أو البحث بكلمة أقصر.</p>
                <div class="empty-state-actions">
                    <button type="button" class="hero-btn-primary" id="emptyResetFiltersBtn">
                        <i class="fa-solid fa-rotate-left"></i> مسح جميع الفلاتر
                    </button>
                </div>
            </div>
        `;
        document.getElementById('emptyResetFiltersBtn')?.addEventListener('click', resetAllSearchFilters);
        return;
    }

    sorted.forEach(game => {
        searchResults.appendChild(createGameCard(game, { showPlatform: true }));
    });
}

/* ==========================================
   بطاقة تفاصيل اللعبة (Bottom Sheet)
   ========================================== */
function openGameDetails(game, triggerEl = null) {
    currentDetailGame = game;
    lastFocusedElement = triggerEl || document.activeElement;

    if (detailCover) {
        detailCover.dataset.fallbackApplied = '';
        detailCover.src = game.cover || CONFIG.placeholderCover;
        detailCover.alt = `غلاف ${game.title}`;
    }
    if (detailTitle) detailTitle.textContent = game.title;
    if (detailPlatform) detailPlatform.textContent = getPlatformShort(game.platform);
    if (detailSize) detailSize.textContent = formatSize(game.size);
    if (detailDescription) {
        detailDescription.textContent = game.description && game.description.trim()
            ? game.description
            : 'لا يتوفر وصف لهذه اللعبة حالياً. تواصل معنا عبر واتساب لأي استفسار.';
    }

    if (detailTags) {
        detailTags.innerHTML = '';
        const tags = getGameTags(game);
        if (tags.length === 0) {
            const span = document.createElement('span');
            span.className = 'tag-badge';
            span.textContent = 'عام';
            detailTags.appendChild(span);
        } else {
            tags.forEach(tag => {
                const link = document.createElement('a');
                link.className = 'tag-badge';
                link.href = `search.html?tag=${encodeURIComponent(tag)}`;
                link.textContent = tag;
                detailTags.appendChild(link);
            });
        }
    }

    updateDetailCartButton();

    gameDetailsOverlay?.classList.add('active');
    gameDetailsOverlay?.setAttribute('aria-hidden', 'false');
    mainContent?.classList.add('blurred');
    document.body.classList.add('no-scroll');
    closeDetailsBtn?.focus();
}

function closeGameDetails() {
    gameDetailsOverlay?.classList.remove('active');
    gameDetailsOverlay?.setAttribute('aria-hidden', 'true');
    if (!cartModalOverlay?.classList.contains('active')) {
        mainContent?.classList.remove('blurred');
        document.body.classList.remove('no-scroll');
    }
    currentDetailGame = null;
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
        lastFocusedElement.focus();
        lastFocusedElement = null;
    }
}

function updateDetailCartButton() {
    if (!currentDetailGame || !detailAddToCartBtn) return;
    const added = isInCart(currentDetailGame.id);
    detailAddToCartBtn.classList.toggle('added', added);
    detailAddToCartBtn.innerHTML = added
        ? '<i class="fa-solid fa-check"></i><span>موجودة في السلة (إزالة)</span>'
        : '<i class="fa-solid fa-cart-plus"></i><span>إضافة إلى السلة</span>';
}

function openGameFromUrlIfPresent() {
    const params = new URLSearchParams(window.location.search);
    const gameId = params.get('game');
    if (!gameId) return;
    const match = allGames.find(g => String(g.id) === String(gameId));
    if (match) {
        openGameDetails(match);
    }
}

/* ==========================================
   نظام سلة الطلبات (Cart System)
   ========================================== */
function loadSavedCart() {
    try {
        const parsed = JSON.parse(localStorage.getItem(CONFIG.cartStorageKey));
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

function syncCartWithCatalog() {
    if (!allGames.length || !cart.length) return;
    let changed = false;
    cart = cart.map(item => {
        const match = allGames.find(g => String(g.id) === String(item.id));
        if (!match) return item;
        if (item.cover !== match.cover || item.title !== match.title || Number(item.size) !== Number(match.size)) {
            changed = true;
            return {
                id: match.id,
                title: match.title,
                platform: match.platform,
                size: parseFloat(match.size) || 0,
                cover: match.cover || CONFIG.placeholderCover
            };
        }
        return item;
    });
    if (changed) saveCart();
}

function isInCart(gameId) {
    return cart.some(item => String(item.id) === String(gameId));
}

function saveCart() {
    try {
        localStorage.setItem(CONFIG.cartStorageKey, JSON.stringify(cart));
    } catch {
        /* تجاهل أخطاء التخزين إن كانت المساحة ممتلئة */
    }
}

function toggleCartItem(game) {
    if (isInCart(game.id)) {
        cart = cart.filter(item => String(item.id) !== String(game.id));
        showToast(`تمت إزالة «${game.title}» من السلة`);
    } else {
        cart.push({
            id: game.id,
            title: game.title,
            platform: game.platform,
            size: parseFloat(game.size) || 0,
            cover: game.cover || CONFIG.placeholderCover
        });
        showToast(`تمت إضافة «${game.title}» إلى السلة`);
    }

    resetClearConfirmation();
    saveCart();
    updateCartUI();
    syncCardButtons(game.id);
    updateDetailCartButton();
}

function removeFromCart(gameId) {
    cart = cart.filter(item => String(item.id) !== String(gameId));
    resetClearConfirmation();
    saveCart();
    updateCartUI();
    syncCardButtons(gameId);
    updateDetailCartButton();
}

function syncCardButtons(gameId) {
    const added = isInCart(gameId);
    const safeId = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(String(gameId)) : String(gameId);
    document.querySelectorAll(`.card-add-btn[data-id="${safeId}"]`).forEach(btn => {
        btn.classList.toggle('added', added);
        btn.innerHTML = added
            ? '<i class="fa-solid fa-check"></i><span>في السلة</span>'
            : '<i class="fa-solid fa-cart-plus"></i><span>إضافة للسلة</span>';
    });
}

function updateCartUI() {
    const totalCount = cart.length;
    const isEmpty = totalCount === 0;
    const totalSize = cart.reduce((sum, item) => sum + (parseFloat(item.size) || 0), 0);

    if (cartBadge) {
        cartBadge.textContent = totalCount;
    }
    if (cartTotalCountText) {
        cartTotalCountText.textContent = formatArabicGameCount(totalCount);
    }
    if (cartTotalSize) {
        cartTotalSize.textContent = formatSize(totalSize);
    }

    // تعطيل أزرار الإجراءات عند فراغ السلة
    if (orderWhatsappBtn) orderWhatsappBtn.disabled = isEmpty;
    if (copyCartBtn) copyCartBtn.disabled = isEmpty;
    if (clearCartBtn) clearCartBtn.disabled = isEmpty;

    if (!cartItemsContainer) return;
    cartItemsContainer.innerHTML = '';

    if (isEmpty) {
        cartItemsContainer.innerHTML = `
            <div class="cart-empty">
                <i class="fa-solid fa-cart-shopping"></i>
                <p>سلة الطلبات فارغة حالياً</p>
            </div>
        `;
        return;
    }

    cart.forEach(item => {
        const matched = allGames.find(g => String(g.id) === String(item.id));
        const thumbSrc = item.cover || matched?.cover || CONFIG.placeholderCover;

        const div = document.createElement('div');
        div.className = 'cart-item';
        div.innerHTML = `
            <img src="${escapeHTML(thumbSrc)}" alt="" class="cart-item-thumb" loading="lazy">
            <div class="cart-item-info">
                <h4>${escapeHTML(item.title)}</h4>
                <div class="cart-item-meta">
                    <span class="ltr-num">${escapeHTML(getPlatformShort(item.platform))}</span>
                    <span>•</span>
                    <span class="ltr-num">${escapeHTML(formatSize(item.size))}</span>
                </div>
            </div>
            <button type="button" class="remove-item-btn" aria-label="حذف ${escapeHTML(item.title)} من السلة">
                <i class="fa-solid fa-trash-can"></i>
            </button>
        `;

        const thumb = div.querySelector('img');
        thumb?.addEventListener('error', () => {
            if (!thumb.dataset.fallbackApplied) {
                thumb.dataset.fallbackApplied = '1';
                thumb.src = CONFIG.placeholderCover;
            }
        });

        div.querySelector('.remove-item-btn')?.addEventListener('click', () => removeFromCart(item.id));
        cartItemsContainer.appendChild(div);
    });
}

function resetClearConfirmation() {
    if (clearConfirmTimer) {
        clearTimeout(clearConfirmTimer);
        clearConfirmTimer = null;
    }
    if (clearCartBtn) {
        clearCartBtn.classList.remove('confirming');
        clearCartBtn.innerHTML = '<i class="fa-regular fa-trash-can"></i> تفريغ';
    }
}

function openCartModal() {
    lastFocusedElement = document.activeElement;
    updateCartUI();
    cartModalOverlay?.classList.add('active');
    cartModalOverlay?.setAttribute('aria-hidden', 'false');
    mainContent?.classList.add('blurred');
    document.body.classList.add('no-scroll');
    closeCartBtn?.focus();
}

function closeCartModal() {
    resetClearConfirmation();
    cartModalOverlay?.classList.remove('active');
    cartModalOverlay?.setAttribute('aria-hidden', 'true');
    if (!gameDetailsOverlay?.classList.contains('active')) {
        mainContent?.classList.remove('blurred');
        document.body.classList.remove('no-scroll');
    }
    if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
        lastFocusedElement.focus();
        lastFocusedElement = null;
    }
}

function buildOrderMessage() {
    const totalSize = cart.reduce((sum, item) => sum + (parseFloat(item.size) || 0), 0);
    const note = cartNoteInput?.value.trim() || '';

    let msg = `مرحباً الشامي للبلايستيشن\nأرغب بطلب الألعاب التالية:\n\n`;
    cart.forEach((item, index) => {
        msg += `${index + 1}. ${item.title} (${getPlatformShort(item.platform)}) - ${formatSize(item.size)}\n`;
    });
    msg += `\nالعدد: ${formatArabicGameCount(cart.length)}`;
    msg += `\nالحجم الإجمالي: ${formatSize(totalSize)}`;
    if (note) {
        msg += `\nملاحظة: ${note}`;
    }
    return msg;
}

/* ==========================================
   الأحداث (Event Listeners)
   ========================================== */
function initEventListeners() {
    // 1. بحث وفرز صفحات الأجهزة
    let platSearchTimeout;
    platformSearchInput?.addEventListener('input', (e) => {
        platformFilterState.query = e.target.value;
        if (clearPlatformSearchBtn) clearPlatformSearchBtn.hidden = !platformFilterState.query;
        clearTimeout(platSearchTimeout);
        platSearchTimeout = setTimeout(renderPlatformPageGames, 180);
    });

    clearPlatformSearchBtn?.addEventListener('click', () => {
        platformFilterState.query = '';
        if (platformSearchInput) {
            platformSearchInput.value = '';
            platformSearchInput.focus();
        }
        clearPlatformSearchBtn.hidden = true;
        renderPlatformPageGames();
    });

    platformSortSelect?.addEventListener('change', (e) => {
        platformFilterState.sort = e.target.value;
        renderPlatformPageGames();
    });

    platformQuickTags?.addEventListener('click', (e) => {
        const btn = e.target.closest('.genre-btn');
        if (!btn) return;
        platformQuickTags.querySelectorAll('.genre-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        platformFilterState.selectedTag = btn.dataset.tag || '';
        renderPlatformPageGames();
    });

    // 2. البحث الشامل (search.html)
    let searchTimeout;
    globalSearchInput?.addEventListener('input', (e) => {
        searchState.query = e.target.value;
        if (clearSearchBtn) clearSearchBtn.hidden = !searchState.query;
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(executeSearch, 180);
    });

    clearSearchBtn?.addEventListener('click', () => {
        searchState.query = '';
        if (globalSearchInput) {
            globalSearchInput.value = '';
            globalSearchInput.focus();
        }
        clearSearchBtn.hidden = true;
        executeSearch();
    });

    searchPlatformFilters?.addEventListener('click', (e) => {
        const btn = e.target.closest('.filter-btn');
        if (!btn) return;
        searchPlatformFilters.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        searchState.platform = btn.dataset.platform || 'all';
        executeSearch();
    });

    searchSortSelect?.addEventListener('change', (e) => {
        searchState.sort = e.target.value;
        executeSearch();
    });

    toggleGenresBtn?.addEventListener('click', () => {
        const isExpanded = toggleGenresBtn.getAttribute('aria-expanded') === 'true';
        toggleGenresBtn.setAttribute('aria-expanded', String(!isExpanded));
        if (genresContainer) genresContainer.hidden = isExpanded;
    });

    resetFiltersBtn?.addEventListener('click', resetAllSearchFilters);

    // 3. بطاقة تفاصيل اللعبة
    detailCover?.addEventListener('error', () => {
        if (!detailCover.dataset.fallbackApplied) {
            detailCover.dataset.fallbackApplied = '1';
            detailCover.src = CONFIG.placeholderCover;
        }
    });
    closeDetailsBtn?.addEventListener('click', closeGameDetails);
    gameDetailsOverlay?.addEventListener('click', (e) => {
        if (e.target === gameDetailsOverlay) closeGameDetails();
    });
    detailAddToCartBtn?.addEventListener('click', () => {
        if (currentDetailGame) toggleCartItem(currentDetailGame);
    });
    shareGameBtn?.addEventListener('click', async () => {
        if (!currentDetailGame) return;
        const page = CONFIG.platformsMeta[String(currentDetailGame.platform).toLowerCase()]?.page || 'search.html';
        const url = new URL(`${page}?game=${encodeURIComponent(currentDetailGame.id)}`, window.location.href).href;
        try {
            if (navigator.share) {
                await navigator.share({
                    title: `${currentDetailGame.title} | الشامي للبلايستيشن`,
                    text: `تعرّف على لعبة ${currentDetailGame.title} (${formatSize(currentDetailGame.size)})`,
                    url
                });
                return;
            }
            await navigator.clipboard.writeText(url);
            showToast('تم نسخ رابط اللعبة لمشاركته');
        } catch {
            try {
                await navigator.clipboard.writeText(url);
                showToast('تم نسخ رابط اللعبة لمشاركته');
            } catch {
                showToast('تعذر نسخ الرابط تلقائياً');
            }
        }
    });

    // 4. السلة
    cartFab?.addEventListener('click', openCartModal);
    closeCartBtn?.addEventListener('click', closeCartModal);
    cartModalOverlay?.addEventListener('click', (e) => {
        if (e.target === cartModalOverlay) closeCartModal();
    });

    orderWhatsappBtn?.addEventListener('click', () => {
        if (cart.length === 0) return showToast('السلة فارغة!');
        const text = encodeURIComponent(buildOrderMessage());
        window.open(`https://wa.me/${CONFIG.whatsappNumber}?text=${text}`, '_blank', 'noopener,noreferrer');
    });

    copyCartBtn?.addEventListener('click', async () => {
        if (cart.length === 0) return showToast('السلة فارغة!');
        try {
            await navigator.clipboard.writeText(buildOrderMessage());
            showToast('تم نسخ قائمة الألعاب بنجاح');
        } catch {
            showToast('تعذر النسخ التلقائي');
        }
    });

    // تأكيد تفريغ السلة بخطوتين أنيقتين بدون نافذة متصفح مزعجة
    clearCartBtn?.addEventListener('click', () => {
        if (cart.length === 0) return;

        if (!clearCartBtn.classList.contains('confirming')) {
            clearCartBtn.classList.add('confirming');
            clearCartBtn.innerHTML = '<i class="fa-solid fa-triangle-exclamation"></i> تأكيد التفريغ؟';
            clearConfirmTimer = setTimeout(resetClearConfirmation, 3500);
            return;
        }

        resetClearConfirmation();
        cart = [];
        saveCart();
        updateCartUI();
        document.querySelectorAll('.card-add-btn.added').forEach(btn => {
            btn.classList.remove('added');
            btn.innerHTML = '<i class="fa-solid fa-cart-plus"></i><span>إضافة للسلة</span>';
        });
        updateDetailCartButton();
        showToast('تم تفريغ السلة');
    });

    // 5. إغلاق النوافذ بزر ESC
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            if (cartModalOverlay?.classList.contains('active')) closeCartModal();
            else if (gameDetailsOverlay?.classList.contains('active')) closeGameDetails();
        }
    });
}

/* ==========================================
   دوال مساعدة (Utilities)
   ========================================== */
function getGameTags(game) {
    if (Array.isArray(game.tags)) return game.tags;
    if (game.category) return [game.category];
    return [];
}

function getPlatformShort(platform) {
    const key = String(platform || '').toLowerCase();
    return CONFIG.platformsMeta[key]?.short || String(platform || '').toUpperCase();
}

function formatSize(size) {
    const num = parseFloat(size);
    if (!Number.isFinite(num) || num <= 0) return '0 GB';
    const rounded = Math.round(num * 10) / 10;
    return `${Number.isInteger(rounded) ? rounded : rounded.toFixed(1)} GB`;
}

function formatArabicGameCount(n) {
    const num = Math.max(0, Math.floor(Number(n) || 0));
    if (num === 0) return 'لا توجد ألعاب';
    if (num === 1) return 'لعبة واحدة';
    if (num === 2) return 'لعبتان';
    if (num >= 3 && num <= 10) return `${num} ألعاب`;
    return `${num} لعبة`;
}

function sortGames(list, mode) {
    const copy = [...list];
    switch (mode) {
        case 'size-asc':
            return copy.sort((a, b) => (parseFloat(a.size) || 0) - (parseFloat(b.size) || 0));
        case 'size-desc':
            return copy.sort((a, b) => (parseFloat(b.size) || 0) - (parseFloat(a.size) || 0));
        case 'title-asc':
            return copy.sort((a, b) => String(a.title).localeCompare(String(b.title), 'ar'));
        case 'newest':
        default:
            return copy.sort((a, b) => (Number(b.id) || 0) - (Number(a.id) || 0));
    }
}

function escapeHTML(str) {
    return String(str ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
}

function showToast(message) {
    let toast = document.querySelector('.toast-notification');
    if (!toast) {
        toast = document.createElement('div');
        toast.className = 'toast-notification';
        toast.setAttribute('role', 'status');
        toast.setAttribute('aria-live', 'polite');
        document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toast.hideTimer);
    toast.hideTimer = setTimeout(() => toast.classList.remove('show'), 2600);
}
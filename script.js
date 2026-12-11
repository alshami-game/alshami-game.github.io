/* ==========================================
   الإعدادات العامة والمتغيرات
   ========================================== */
const CONFIG = {
    whatsappNumber: '+963944650364', 
    gamesFile: 'games.json',
    categoriesFile: 'categories.json',
    cartStorageKey: 'alshami_ps_cart'
};

let allGames = [];
let allCategories = [];
let cart = JSON.parse(localStorage.getItem(CONFIG.cartStorageKey)) || [];

// حالة البحث والفلاتر
let searchState = {
    query: '',
    platform: 'all',
    selectedGenres: []
};

let currentDetailGame = null;

/* ==========================================
   عناصر الواجهة (DOM Elements)
   ========================================== */
const mainContent = document.getElementById('mainContent');

// عناصر صفحة البحث (search.html)
const globalSearchInput = document.getElementById('globalSearchInput');
const clearSearchBtn = document.getElementById('clearSearchBtn');
const searchPlatformFilters = document.getElementById('searchPlatformFilters');
const toggleGenresBtn = document.getElementById('toggleGenresBtn');
const genresContainer = document.getElementById('genresContainer');
const searchResults = document.getElementById('searchResults');

// عناصر بطاقة التفاصيل
const gameDetailsOverlay = document.getElementById('gameDetailsOverlay');
const closeDetailsBtn = document.getElementById('closeDetailsBtn');
const detailCover = document.getElementById('detailCover');
const detailTitle = document.getElementById('detailTitle');
const detailDescription = document.getElementById('detailDescription');
const detailSize = document.getElementById('detailSize');
const detailTags = document.getElementById('detailTags');
const detailAddToCartBtn = document.getElementById('detailAddToCartBtn');

// عناصر السلة
const cartFab = document.getElementById('cartFab');
const cartBadge = document.getElementById('cartBadge');
const cartModalOverlay = document.getElementById('cartModalOverlay');
const closeCartBtn = document.getElementById('closeCartBtn');
const cartItemsContainer = document.getElementById('cartItemsContainer');
const cartTotalCount = document.getElementById('cartTotalCount');
const cartTotalSize = document.getElementById('cartTotalSize');
const orderWhatsappBtn = document.getElementById('orderWhatsappBtn');
const copyCartBtn = document.getElementById('copyCartBtn');
const clearCartBtn = document.getElementById('clearCartBtn');

// حاوية الألعاب في صفحات الأجهزة المنفصلة (ps5.html, ps4.html, ps3.html...)
const platformGamesGrid = document.getElementById('platformGamesGrid');

/* ==========================================
   التهيئة عند تحميل الصفحة
   ========================================== */
document.addEventListener('DOMContentLoaded', async () => {
    await loadData();
    renderGenreFilters();
    renderPlatformPageGames();

    // تشغيل البحث تلقائياً عند فتح صفحة search.html
    if (document.body.dataset.page === 'search') {
        executeSearch();
    }

    updateCartUI();
    initEventListeners();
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
        console.warn('تعذر تحميل ملفات JSON (قد تكون فارغة أو قيد التجهيز):', error);
    }
}

/* ==========================================
   توليد بطاقة لعبة (نظيفة بدون أزرار تصنيفات)
   ========================================== */
function createGameCard(game) {
    const isAdded = isInCart(game.id);
    const card = document.createElement('div');
    card.className = 'game-card';

    card.innerHTML = `
        <div class="game-card-cover">
            <img src="${game.cover || 'images/placeholder.webp'}" alt="${escapeHTML(game.title)}" loading="lazy">
            <span class="game-size-badge">${escapeHTML(String(game.size))} GB</span>
        </div>
        <div class="game-card-info">
            <h3 class="game-card-title">${escapeHTML(game.title)}</h3>
            <button class="card-add-btn ${isAdded ? 'added' : ''}" data-id="${escapeHTML(String(game.id))}">
                <i class="fa-solid ${isAdded ? 'fa-check' : 'fa-cart-plus'}"></i>
                <span>${isAdded ? 'في السلة' : 'إضافة للسلة'}</span>
            </button>
        </div>
    `;

    // فتح بطاقة التفاصيل عند النقر على البطاقة
    card.addEventListener('click', (e) => {
        if (e.target.closest('.card-add-btn')) return;
        openGameDetails(game);
    });

    // إضافة / إزالة من السلة مباشرة
    const addBtn = card.querySelector('.card-add-btn');
    addBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        toggleCartItem(game);
    });

    return card;
}

/* ==========================================
   عرض الألعاب في صفحات الأجهزة المنفصلة
   ========================================== */
function renderPlatformPageGames() {
    if (!platformGamesGrid) return;

    const currentPlatform = platformGamesGrid.dataset.platform;
    const filtered = allGames.filter(g =>
        String(g.platform).toLowerCase() === String(currentPlatform).toLowerCase()
    );

    platformGamesGrid.innerHTML = '';

    if (filtered.length === 0) {
        platformGamesGrid.innerHTML = `
            <div class="cart-empty" style="grid-column: 1 / -1;">
                <i class="fa-solid fa-gamepad"></i>
                <p>لا توجد ألعاب مضافة لهذا الجهاز حالياً</p>
            </div>
        `;
        return;
    }

    filtered.forEach(game => {
        platformGamesGrid.appendChild(createGameCard(game));
    });
}

/* ==========================================
   صفحة البحث والفلاتر (search.html)
   ========================================== */
function renderGenreFilters() {
    if (!genresContainer) return;
    genresContainer.innerHTML = '';

    allCategories.forEach(cat => {
        const name = typeof cat === 'string' ? cat : cat.name;
        const btn = document.createElement('button');
        btn.className = 'genre-btn';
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

function executeSearch() {
    if (!searchResults) return;

    const query = searchState.query.trim().toLowerCase();
    const results = allGames.filter(game => {
        // 1. فلتر الاسم
        const matchQuery = !query || String(game.title).toLowerCase().includes(query);

        // 2. فلتر الجهاز
        const matchPlatform = searchState.platform === 'all' ||
            String(game.platform).toLowerCase() === searchState.platform.toLowerCase();

        // 3. فلتر التصنيفات (يدعم تعدد الوسوم tags)
        const gameTags = Array.isArray(game.tags) ? game.tags : (game.category ? [game.category] : []);
        const matchGenres = searchState.selectedGenres.length === 0 ||
            searchState.selectedGenres.every(g => gameTags.includes(g));

        return matchQuery && matchPlatform && matchGenres;
    });

    searchResults.innerHTML = '';

    if (results.length === 0) {
        searchResults.innerHTML = `
            <div class="cart-empty" style="grid-column: 1 / -1;">
                <i class="fa-solid fa-magnifying-glass"></i>
                <p>لا توجد نتائج مطابقة للبحث</p>
            </div>
        `;
        return;
    }

    results.forEach(game => {
        searchResults.appendChild(createGameCard(game));
    });
}

/* ==========================================
   بطاقة تفاصيل اللعبة (Bottom Sheet)
   ========================================== */
function openGameDetails(game) {
    currentDetailGame = game;

    detailCover.src = game.cover || 'images/placeholder.webp';
    detailCover.alt = game.title;
    detailTitle.textContent = game.title;
    detailDescription.textContent = game.description || 'لا يتوفر وصف لهذه اللعبة حالياً.';
    detailSize.textContent = `${game.size} GB`;

    // عرض الوسوم (التصنيفات)
    detailTags.innerHTML = '';
    const tags = Array.isArray(game.tags) ? game.tags : (game.category ? [game.category] : []);
    tags.forEach(tag => {
        const span = document.createElement('span');
        span.className = 'tag-badge';
        span.textContent = tag;
        detailTags.appendChild(span);
    });

    updateDetailCartButton();

    gameDetailsOverlay.classList.add('active');
    gameDetailsOverlay.setAttribute('aria-hidden', 'false');
    mainContent?.classList.add('blurred');
    document.body.classList.add('no-scroll');
}

function closeGameDetails() {
    gameDetailsOverlay?.classList.remove('active');
    gameDetailsOverlay?.setAttribute('aria-hidden', 'true');
    if (!cartModalOverlay?.classList.contains('active')) {
        mainContent?.classList.remove('blurred');
        document.body.classList.remove('no-scroll');
    }
    currentDetailGame = null;
}

function updateDetailCartButton() {
    if (!currentDetailGame || !detailAddToCartBtn) return;
    const added = isInCart(currentDetailGame.id);
    detailAddToCartBtn.classList.toggle('added', added);
    detailAddToCartBtn.innerHTML = added
        ? '<i class="fa-solid fa-check"></i><span>موجودة في السلة (إزالة)</span>'
        : '<i class="fa-solid fa-cart-plus"></i><span>إضافة إلى السلة</span>';
}

/* ==========================================
   نظام سلة الطلبات (Cart System)
   ========================================== */
function isInCart(gameId) {
    return cart.some(item => String(item.id) === String(gameId));
}

function saveCart() {
    localStorage.setItem(CONFIG.cartStorageKey, JSON.stringify(cart));
}

function toggleCartItem(game) {
    if (isInCart(game.id)) {
        cart = cart.filter(item => String(item.id) !== String(game.id));
        showToast(`تمت إزالة "${game.title}" من السلة`);
    } else {
        cart.push({
            id: game.id,
            title: game.title,
            platform: game.platform,
            size: parseFloat(game.size) || 0
        });
        showToast(`تمت إضافة "${game.title}" إلى السلة`);
    }

    saveCart();
    updateCartUI();
    syncCardButtons(game.id);
    updateDetailCartButton();
}

function removeFromCart(gameId) {
    cart = cart.filter(item => String(item.id) !== String(gameId));
    saveCart();
    updateCartUI();
    syncCardButtons(gameId);
    updateDetailCartButton();
}

function syncCardButtons(gameId) {
    const added = isInCart(gameId);
    document.querySelectorAll(`.card-add-btn[data-id="${gameId}"]`).forEach(btn => {
        btn.classList.toggle('added', added);
        btn.innerHTML = added
            ? '<i class="fa-solid fa-check"></i><span>في السلة</span>'
            : '<i class="fa-solid fa-cart-plus"></i><span>إضافة للسلة</span>';
    });
}

function updateCartUI() {
    const totalCount = cart.length;
    const totalSize = cart.reduce((sum, item) => sum + (parseFloat(item.size) || 0), 0);

    if (cartBadge) cartBadge.textContent = totalCount;
    if (cartTotalCount) cartTotalCount.textContent = totalCount;
    if (cartTotalSize) cartTotalSize.textContent = `${totalSize.toFixed(1)} GB`;

    if (!cartItemsContainer) return;
    cartItemsContainer.innerHTML = '';

    if (cart.length === 0) {
        cartItemsContainer.innerHTML = `
            <div class="cart-empty">
                <i class="fa-solid fa-cart-shopping"></i>
                <p>سلة الطلبات فارغة حالياً</p>
            </div>
        `;
        return;
    }

    cart.forEach(item => {
        const div = document.createElement('div');
        div.className = 'cart-item';
        div.innerHTML = `
            <div class="cart-item-info">
                <h4>${escapeHTML(item.title)}</h4>
                <span>${escapeHTML(String(item.platform).toUpperCase())} • ${item.size} GB</span>
            </div>
            <button class="remove-item-btn" aria-label="حذف من السلة">
                <i class="fa-solid fa-trash-can"></i>
            </button>
        `;
        div.querySelector('.remove-item-btn').addEventListener('click', () => removeFromCart(item.id));
        cartItemsContainer.appendChild(div);
    });
}

function openCartModal() {
    updateCartUI();
    cartModalOverlay?.classList.add('active');
    cartModalOverlay?.setAttribute('aria-hidden', 'false');
    mainContent?.classList.add('blurred');
    document.body.classList.add('no-scroll');
}

function closeCartModal() {
    cartModalOverlay?.classList.remove('active');
    cartModalOverlay?.setAttribute('aria-hidden', 'true');
    if (!gameDetailsOverlay?.classList.contains('active')) {
        mainContent?.classList.remove('blurred');
        document.body.classList.remove('no-scroll');
    }
}

function buildOrderMessage() {
    const totalSize = cart.reduce((sum, item) => sum + (parseFloat(item.size) || 0), 0).toFixed(1);
    let msg = `مرحباً الشامي للبلايستيشن 🎮\nأرغب بطلب الألعاب التالية:\n\n`;
    cart.forEach((item, index) => {
        msg += `${index + 1}. ${item.title} (${String(item.platform).toUpperCase()}) - ${item.size} GB\n`;
    });
    msg += `\n📦 عدد الألعاب: ${cart.length}\n💾 الحجم الإجمالي: ${totalSize} GB`;
    return msg;
}

/* ==========================================
   الأحداث (Event Listeners)
   ========================================== */
function initEventListeners() {
    // حقل البحث النصي مع Debounce
    let searchTimeout;
    globalSearchInput?.addEventListener('input', (e) => {
        searchState.query = e.target.value;
        if (clearSearchBtn) clearSearchBtn.hidden = !searchState.query;
        clearTimeout(searchTimeout);
        searchTimeout = setTimeout(executeSearch, 200);
    });

    clearSearchBtn?.addEventListener('click', () => {
        globalSearchInput.value = '';
        searchState.query = '';
        clearSearchBtn.hidden = true;
        globalSearchInput.focus();
        executeSearch();
    });

    // أزرار تصفية الأجهزة في البحث
    searchPlatformFilters?.addEventListener('click', (e) => {
        const btn = e.target.closest('.filter-btn');
        if (!btn) return;
        searchPlatformFilters.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        searchState.platform = btn.dataset.platform;
        executeSearch();
    });

    // زر إظهار/إخفاء تصنيفات الألعاب
    toggleGenresBtn?.addEventListener('click', () => {
        const isExpanded = toggleGenresBtn.getAttribute('aria-expanded') === 'true';
        toggleGenresBtn.setAttribute('aria-expanded', String(!isExpanded));
        if (genresContainer) genresContainer.hidden = isExpanded;
    });

    // تفاصيل اللعبة
    closeDetailsBtn?.addEventListener('click', closeGameDetails);
    gameDetailsOverlay?.addEventListener('click', (e) => {
        if (e.target === gameDetailsOverlay) closeGameDetails();
    });
    detailAddToCartBtn?.addEventListener('click', () => {
        if (currentDetailGame) toggleCartItem(currentDetailGame);
    });

    // السلة
    cartFab?.addEventListener('click', openCartModal);
    closeCartBtn?.addEventListener('click', closeCartModal);
    cartModalOverlay?.addEventListener('click', (e) => {
        if (e.target === cartModalOverlay) closeCartModal();
    });

    // إرسال الطلب عبر واتساب
    orderWhatsappBtn?.addEventListener('click', () => {
        if (cart.length === 0) return showToast('السلة فارغة!');
        const text = encodeURIComponent(buildOrderMessage());
        window.open(`https://wa.me/${CONFIG.whatsappNumber}?text=${text}`, '_blank');
    });

    // نسخ قائمة السلة
    copyCartBtn?.addEventListener('click', async () => {
        if (cart.length === 0) return showToast('السلة فارغة!');
        try {
            await navigator.clipboard.writeText(buildOrderMessage());
            showToast('تم نسخ قائمة الألعاب بنجاح');
        } catch {
            showToast('تعذر النسخ التلقائي');
        }
    });

    // تفريغ السلة
    clearCartBtn?.addEventListener('click', () => {
        if (cart.length === 0) return;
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

    // إغلاق النوافذ بزر ESC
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
function escapeHTML(str) {
    return String(str)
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
        document.body.appendChild(toast);
    }
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(toast.hideTimer);
    toast.hideTimer = setTimeout(() => toast.classList.remove('show'), 2500);
}
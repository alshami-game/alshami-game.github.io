/* ==========================================
   الإعدادات العامة والمتغيرات
   ========================================== */
const ADMIN_CONFIG = {
    gamesFile: 'games.json',
    categoriesFile: 'categories.json',
    ghStorageKey: 'alshami_gh_settings',
    localGamesKey: 'alshami_admin_games_draft',
    localCatsKey: 'alshami_admin_cats_draft',
    autoSyncKey: 'alshami_auto_sync_mode'
};

let games = [];
let categories = [];
let selectedFormTags = [];
let pendingCoverUploads = {}; // { "images/covers/name.webp": "base64..." }
let currentConvertedWebP = null; // { path, base64, dataUrl }

// متغيرات التحكم بالمزامنة التلقائية واليدوية
let isAutoSyncEnabled = localStorage.getItem(ADMIN_CONFIG.autoSyncKey) === 'true';
let hasUnsyncedChanges = false;
let autoSyncTimer = null;
let isSyncing = false;
let needsResync = false;

/* ==========================================
   عناصر الواجهة (DOM Elements)
   ========================================== */
const statTotalGames = document.getElementById('statTotalGames');
const statTotalCategories = document.getElementById('statTotalCategories');
const statSyncStatus = document.getElementById('statSyncStatus');
const autoSyncToggle = document.getElementById('autoSyncToggle');
const syncModeLabel = document.getElementById('syncModeLabel');

// التبويبات
const tabBtns = document.querySelectorAll('.tab-btn');
const tabContents = document.querySelectorAll('.admin-tab-content');

// نموذج الألعاب
const formTitle = document.getElementById('formTitle');
const cancelEditBtn = document.getElementById('cancelEditBtn');
const gameForm = document.getElementById('gameForm');
const editGameId = document.getElementById('editGameId');
const gameTitle = document.getElementById('gameTitle');
const gamePlatform = document.getElementById('gamePlatform');
const gameSize = document.getElementById('gameSize');
const gameCoverFile = document.getElementById('gameCoverFile');
const gameCoverPath = document.getElementById('gameCoverPath');
const coverPreviewBox = document.getElementById('coverPreviewBox');
const coverPreviewImg = document.getElementById('coverPreviewImg');
const coverPreviewInfo = document.getElementById('coverPreviewInfo');
const gameDescription = document.getElementById('gameDescription');
const formTagsContainer = document.getElementById('formTagsContainer');
const saveGameBtn = document.getElementById('saveGameBtn');

// قائمة الألعاب
const adminSearchInput = document.getElementById('adminSearchInput');
const adminPlatformFilter = document.getElementById('adminPlatformFilter');
const adminGamesList = document.getElementById('adminGamesList');

// التصنيفات
const categoryForm = document.getElementById('categoryForm');
const newCategoryInput = document.getElementById('newCategoryInput');
const adminCategoriesList = document.getElementById('adminCategoriesList');

// التصدير و GitHub
const pushToGithubBtn = document.getElementById('pushToGithubBtn');
const downloadGamesJsonBtn = document.getElementById('downloadGamesJsonBtn');
const downloadCategoriesJsonBtn = document.getElementById('downloadCategoriesJsonBtn');
const openGithubSettingsBtn = document.getElementById('openGithubSettingsBtn');
const githubModalOverlay = document.getElementById('githubModalOverlay');
const closeGithubModalBtn = document.getElementById('closeGithubModalBtn');
const githubSettingsForm = document.getElementById('githubSettingsForm');
const ghOwner = document.getElementById('ghOwner');
const ghRepo = document.getElementById('ghRepo');
const ghBranch = document.getElementById('ghBranch');
const ghToken = document.getElementById('ghToken');

/* ==========================================
   التهيئة عند تحميل الصفحة
   ========================================== */
document.addEventListener('DOMContentLoaded', async () => {
    loadGithubSettings();
    await loadInitialData();
    renderAll();
    initAdminEvents();
});

async function loadInitialData() {
    try {
        const [gamesRes, catsRes] = await Promise.all([
            fetch(ADMIN_CONFIG.gamesFile + '?t=' + Date.now()),
            fetch(ADMIN_CONFIG.categoriesFile + '?t=' + Date.now())
        ]);

        if (gamesRes.ok) {
            const data = await gamesRes.json();
            games = Array.isArray(data) ? data : [];
        }
        if (catsRes.ok) {
            const data = await catsRes.json();
            categories = Array.isArray(data) ? data : [];
        }
        setSyncStatus('synced');
    } catch (err) {
        console.warn('تعذر قراءة ملفات JSON مباشرة، سيتم استخدام النسخة المحلية إن وجدت:', err);
        games = JSON.parse(localStorage.getItem(ADMIN_CONFIG.localGamesKey)) || [];
        categories = JSON.parse(localStorage.getItem(ADMIN_CONFIG.localCatsKey)) || [];
        setSyncStatus('local');
    }
}

function saveAndAutoSync() {
    localStorage.setItem(ADMIN_CONFIG.localGamesKey, JSON.stringify(games));
    localStorage.setItem(ADMIN_CONFIG.localCatsKey, JSON.stringify(categories));
    hasUnsyncedChanges = true;

    const settings = getGithubSettings();
    if (!settings.owner || !settings.repo || !settings.token) {
        setSyncStatus('local');
        return;
    }

    // إذا كان الوضع يدوياً: نحفظ محلياً فقط بدون إرسال أي طلب لـ GitHub
    if (!isAutoSyncEnabled) {
        setSyncStatus('pending');
        return;
    }

    // إذا كان الوضع تلقائياً: نرفع فوراً مع حماية ضد تداخل الطلبات
    clearTimeout(autoSyncTimer);
    setSyncStatus('syncing');
    autoSyncTimer = setTimeout(() => {
        pushAllToGithub(true);
    }, 600);
}

function setSyncStatus(state) {
    if (!statSyncStatus) return;
    if (state === 'synced') {
        hasUnsyncedChanges = false;
        statSyncStatus.textContent = isAutoSyncEnabled ? 'متزامن تلقائياً' : 'متزامن';
        statSyncStatus.className = 'status-synced';
    } else if (state === 'syncing') {
        statSyncStatus.textContent = 'جاري الرفع...';
        statSyncStatus.className = 'status-local';
    } else if (state === 'pending') {
        statSyncStatus.textContent = 'تعديلات بانتظار الرفع';
        statSyncStatus.className = 'status-local';
    } else {
        statSyncStatus.textContent = 'محلي (أضف إعدادات GitHub)';
        statSyncStatus.className = 'status-local';
    }
}

/* ==========================================
   عرض البيانات (Render Functions)
   ========================================== */
function renderAll() {
    updateStats();
    renderFormTags();
    renderAdminGames();
    renderAdminCategories();
}

function updateStats() {
    statTotalGames.textContent = games.length;
    statTotalCategories.textContent = categories.length;
}

function renderFormTags() {
    formTagsContainer.innerHTML = '';
    if (categories.length === 0) {
        formTagsContainer.innerHTML = '<span style="color: var(--text-muted); font-size: 0.85rem;">أضف تصنيفات من تبويب إدارة التصنيفات أولاً</span>';
        return;
    }

    categories.forEach(cat => {
        const name = typeof cat === 'string' ? cat : cat.name;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `tag-option ${selectedFormTags.includes(name) ? 'selected' : ''}`;
        btn.textContent = name;

        btn.addEventListener('click', () => {
            if (selectedFormTags.includes(name)) {
                selectedFormTags = selectedFormTags.filter(t => t !== name);
                btn.classList.remove('selected');
            } else {
                selectedFormTags.push(name);
                btn.classList.add('selected');
            }
        });

        formTagsContainer.appendChild(btn);
    });
}

function renderAdminGames() {
    const query = adminSearchInput.value.trim().toLowerCase();
    const platform = adminPlatformFilter.value;

    const filtered = games.filter(g => {
        const matchQuery = !query || String(g.title).toLowerCase().includes(query);
        const matchPlatform = platform === 'all' || String(g.platform).toLowerCase() === platform;
        return matchQuery && matchPlatform;
    });

    adminGamesList.innerHTML = '';

    if (filtered.length === 0) {
        adminGamesList.innerHTML = `
            <div class="cart-empty">
                <i class="fa-solid fa-gamepad"></i>
                <p>لا توجد ألعاب مطابقة</p>
            </div>
        `;
        return;
    }

    filtered.forEach(game => {
        const item = document.createElement('div');
        item.className = 'admin-game-item';
        const tagsText = Array.isArray(game.tags) && game.tags.length ? ` • ${game.tags.join('، ')}` : '';
        const coverSrc = pendingCoverUploads[game.cover]
            ? `data:image/webp;base64,${pendingCoverUploads[game.cover]}`
            : (game.cover || 'images/placeholder.webp');

        item.innerHTML = `
            <div class="admin-game-info">
                <img src="${coverSrc}" alt="${escapeHTML(game.title)}" class="admin-game-thumb">
                <div class="admin-game-meta">
                    <h4>${escapeHTML(game.title)}</h4>
                    <span>${escapeHTML(String(game.platform).toUpperCase())} • ${game.size} GB${escapeHTML(tagsText)}</span>
                </div>
            </div>
            <div class="admin-game-actions">
                <button class="btn-icon-edit" title="تعديل" aria-label="تعديل">
                    <i class="fa-solid fa-pen"></i>
                </button>
                <button class="btn-icon-delete" title="حذف" aria-label="حذف">
                    <i class="fa-solid fa-trash-can"></i>
                </button>
            </div>
        `;

        item.querySelector('.btn-icon-edit').addEventListener('click', () => startEditGame(game));
        item.querySelector('.btn-icon-delete').addEventListener('click', () => deleteGame(game.id));

        adminGamesList.appendChild(item);
    });
}

function renderAdminCategories() {
    adminCategoriesList.innerHTML = '';
    if (categories.length === 0) {
        adminCategoriesList.innerHTML = '<p style="color: var(--text-muted);">لا توجد تصنيفات مضافة بعد</p>';
        return;
    }

    categories.forEach(cat => {
        const name = typeof cat === 'string' ? cat : cat.name;
        const item = document.createElement('div');
        item.className = 'admin-category-item';
        item.innerHTML = `
            <span>${escapeHTML(name)}</span>
            <button type="button" aria-label="حذف التصنيف">
                <i class="fa-solid fa-xmark"></i>
            </button>
        `;
        item.querySelector('button').addEventListener('click', () => deleteCategory(name));
        adminCategoriesList.appendChild(item);
    });
}

/* ==========================================
   التحويل التلقائي للصور إلى WebP
   ========================================== */
function convertImageToWebP(file, quality = 0.82, maxWidth = 600) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = (e) => {
            const img = new Image();
            img.onload = () => {
                const canvas = document.createElement('canvas');
                let { width, height } = img;

                if (width > maxWidth) {
                    height = Math.round((height * maxWidth) / width);
                    width = maxWidth;
                }

                canvas.width = width;
                canvas.height = height;
                const ctx = canvas.getContext('2d');
                ctx.drawImage(img, 0, 0, width, height);

                const dataUrl = canvas.toDataURL('image/webp', quality);
                const base64 = dataUrl.split(',')[1];
                resolve({ dataUrl, base64 });
            };
            img.onerror = reject;
            img.src = e.target.result;
        };
        reader.onerror = reject;
        reader.readAsDataURL(file);
    });
}

function slugifyFileName(text) {
    const clean = String(text || 'game')
        .toLowerCase()
        .replace(/[^a-z0-9\u0600-\u06FF]+/g, '-')
        .replace(/^-+|-+$/g, '');
    return clean || `game-${Date.now()}`;
}

/* ==========================================
   إضافة / تعديل / حذف الألعاب والتصنيفات
   ========================================== */
function handleGameSubmit(e) {
    e.preventDefault();

    const title = gameTitle.value.trim();
    const platform = gamePlatform.value;
    const size = parseFloat(gameSize.value);
    const description = gameDescription.value.trim();
    let cover = gameCoverPath.value.trim();

    if (!title || isNaN(size)) {
        return showToast('يرجى إدخال اسم اللعبة وحجمها بشكل صحيح');
    }

    if (currentConvertedWebP) {
        cover = cover || currentConvertedWebP.path;
        pendingCoverUploads[cover] = currentConvertedWebP.base64;
    }

    const idToEdit = editGameId.value;

    if (idToEdit) {
        const idx = games.findIndex(g => String(g.id) === String(idToEdit));
        if (idx !== -1) {
            games[idx] = {
                ...games[idx],
                title,
                platform,
                size,
                cover,
                description,
                tags: [...selectedFormTags]
            };
            showToast(isAutoSyncEnabled ? 'تم تحديث اللعبة وجاري المزامنة...' : 'تم تحديث اللعبة محلياً');
        }
    } else {
        games.unshift({
            id: Date.now().toString(),
            title,
            platform,
            size,
            cover,
            description,
            tags: [...selectedFormTags]
        });
        showToast(isAutoSyncEnabled ? 'تمت إضافة اللعبة وجاري المزامنة...' : 'تمت إضافة اللعبة محلياً');
    }

    resetGameForm();
    renderAll();
    saveAndAutoSync();
}

function startEditGame(game) {
    editGameId.value = game.id;
    gameTitle.value = game.title;
    gamePlatform.value = game.platform;
    gameSize.value = game.size;
    gameCoverPath.value = game.cover || '';
    gameDescription.value = game.description || '';
    selectedFormTags = Array.isArray(game.tags) ? [...game.tags] : [];
    currentConvertedWebP = null;
    gameCoverFile.value = '';

    if (game.cover) {
        coverPreviewImg.src = pendingCoverUploads[game.cover]
            ? `data:image/webp;base64,${pendingCoverUploads[game.cover]}`
            : game.cover;
        coverPreviewInfo.textContent = game.cover;
        coverPreviewBox.hidden = false;
    } else {
        coverPreviewBox.hidden = true;
    }

    formTitle.innerHTML = '<i class="fa-solid fa-pen"></i> تعديل اللعبة';
    saveGameBtn.innerHTML = '<i class="fa-solid fa-check"></i><span>حفظ التعديلات</span>';
    cancelEditBtn.hidden = false;

    renderFormTags();
    window.scrollTo({ top: 0, behavior: 'smooth' });
}

function resetGameForm() {
    gameForm.reset();
    editGameId.value = '';
    selectedFormTags = [];
    currentConvertedWebP = null;
    coverPreviewBox.hidden = true;
    formTitle.innerHTML = '<i class="fa-solid fa-gamepad"></i> إضافة لعبة جديدة';
    saveGameBtn.innerHTML = '<i class="fa-solid fa-floppy-disk"></i><span>حفظ اللعبة</span>';
    cancelEditBtn.hidden = true;
    renderFormTags();
}

function deleteGame(id) {
    if (!confirm('هل أنت متأكد من حذف هذه اللعبة؟')) return;
    games = games.filter(g => String(g.id) !== String(id));
    renderAll();
    showToast(isAutoSyncEnabled ? 'تم حذف اللعبة وجاري المزامنة...' : 'تم حذف اللعبة محلياً');
    saveAndAutoSync();
}

function handleCategorySubmit(e) {
    e.preventDefault();
    const name = newCategoryInput.value.trim();
    if (!name) return;

    const exists = categories.some(c => (typeof c === 'string' ? c : c.name) === name);
    if (exists) return showToast('هذا التصنيف موجود مسبقاً');

    categories.push(name);
    newCategoryInput.value = '';
    renderAll();
    showToast(isAutoSyncEnabled ? `تمت إضافة "${name}" وجاري المزامنة...` : `تمت إضافة "${name}" محلياً`);
    saveAndAutoSync();
}

function deleteCategory(name) {
    categories = categories.filter(c => (typeof c === 'string' ? c : c.name) !== name);
    selectedFormTags = selectedFormTags.filter(t => t !== name);
    renderAll();
    showToast(isAutoSyncEnabled ? `تم حذف "${name}" وجاري المزامنة...` : `تم حذف "${name}" محلياً`);
    saveAndAutoSync();
}

/* ==========================================
   التصدير والمزامنة مع GitHub API
   ========================================== */
function downloadJsonFile(filename, data) {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
}

function loadGithubSettings() {
    const saved = JSON.parse(localStorage.getItem(ADMIN_CONFIG.ghStorageKey) || '{}');
    if (saved.owner) ghOwner.value = saved.owner;
    if (saved.repo) ghRepo.value = saved.repo;
    if (saved.branch) ghBranch.value = saved.branch;
    if (saved.token) ghToken.value = saved.token;
}

function getGithubSettings() {
    return JSON.parse(localStorage.getItem(ADMIN_CONFIG.ghStorageKey) || '{}');
}

function utf8ToBase64(str) {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    bytes.forEach(b => binary += String.fromCharCode(b));
    return btoa(binary);
}

async function uploadFileToGithub(settings, filePath, base64Content, commitMessage) {
    const apiUrl = `https://api.github.com/repos/${settings.owner}/${settings.repo}/contents/${filePath}`;
    const headers = {
        Authorization: `Bearer ${settings.token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json'
    };

    let sha = undefined;
    const checkRes = await fetch(`${apiUrl}?ref=${settings.branch}`, { headers });
    if (checkRes.ok) {
        const existing = await checkRes.json();
        sha = existing.sha;
    }

    const body = {
        message: commitMessage,
        content: base64Content,
        branch: settings.branch
    };
    if (sha) body.sha = sha;

    const putRes = await fetch(apiUrl, {
        method: 'PUT',
        headers,
        body: JSON.stringify(body)
    });

    if (!putRes.ok) {
        const errData = await putRes.json().catch(() => ({}));
        throw new Error(errData.message || `فشل رفع الملف: ${filePath}`);
    }
}

async function pushAllToGithub(isAuto = false) {
    const settings = getGithubSettings();
    if (!settings.owner || !settings.repo || !settings.token) {
        if (!isAuto) {
            openGithubModal();
            showToast('يرجى إدخال إعدادات GitHub أولاً');
        }
        return;
    }

    if (isSyncing) {
        needsResync = true;
        return;
    }

    isSyncing = true;
    needsResync = false;
    setSyncStatus('syncing');

    if (pushToGithubBtn) {
        pushToGithubBtn.disabled = true;
        pushToGithubBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> جاري المزامنة...';
    }

    try {
        // 1. رفع الأغلفة الجديدة بصيغة WebP
        const coverPaths = Object.keys(pendingCoverUploads);
        for (const path of coverPaths) {
            await uploadFileToGithub(settings, path, pendingCoverUploads[path], `Upload cover: ${path}`);
            delete pendingCoverUploads[path];
        }

        // 2. رفع games.json
        const gamesB64 = utf8ToBase64(JSON.stringify(games, null, 2));
        await uploadFileToGithub(settings, ADMIN_CONFIG.gamesFile, gamesB64, 'Sync games.json');

        // 3. رفع categories.json
        const catsB64 = utf8ToBase64(JSON.stringify(categories, null, 2));
        await uploadFileToGithub(settings, ADMIN_CONFIG.categoriesFile, catsB64, 'Sync categories.json');

        setSyncStatus('synced');
        showToast('تمت المزامنة والرفع إلى GitHub بنجاح');
    } catch (error) {
        console.error(error);
        setSyncStatus('pending');
        showToast(`خطأ في المزامنة: ${error.message}`);
    } finally {
        isSyncing = false;
        if (pushToGithubBtn) {
            pushToGithubBtn.disabled = false;
            pushToGithubBtn.innerHTML = '<i class="fa-brands fa-github"></i> رفع التعديلات إلى GitHub مباشرة';
        }

        if (needsResync && isAutoSyncEnabled) {
            pushAllToGithub(true);
        }
    }
}

function openGithubModal() {
    githubModalOverlay.classList.add('active');
    githubModalOverlay.setAttribute('aria-hidden', 'false');
}

function closeGithubModal() {
    githubModalOverlay.classList.remove('active');
    githubModalOverlay.setAttribute('aria-hidden', 'true');
}

/* ==========================================
   الأحداث (Event Listeners)
   ========================================== */
function initAdminEvents() {
    // التنقل بين التبويبات
    tabBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            tabBtns.forEach(b => b.classList.remove('active'));
            tabContents.forEach(c => c.classList.remove('active'));
            btn.classList.add('active');
            document.getElementById(btn.dataset.tab)?.classList.add('active');
        });
    });

    // مفتاح تبديل المزامنة التلقائية / اليدوية
    if (autoSyncToggle) {
        autoSyncToggle.checked = isAutoSyncEnabled;
        syncModeLabel.textContent = isAutoSyncEnabled ? 'تلقائي' : 'يدوي';

        autoSyncToggle.addEventListener('change', () => {
            isAutoSyncEnabled = autoSyncToggle.checked;
            localStorage.setItem(ADMIN_CONFIG.autoSyncKey, String(isAutoSyncEnabled));
            syncModeLabel.textContent = isAutoSyncEnabled ? 'تلقائي' : 'يدوي';

            if (isAutoSyncEnabled) {
                showToast('تم تفعيل المزامنة التلقائية');
                if (hasUnsyncedChanges || Object.keys(pendingCoverUploads).length > 0) {
                    pushAllToGithub(true);
                }
            } else {
                showToast('تم التحويل إلى المزامنة اليدوية');
            }
        });
    }

    // نموذج اللعبة
    gameForm.addEventListener('submit', handleGameSubmit);
    cancelEditBtn.addEventListener('click', resetGameForm);

    // تحويل الصورة تلقائياً إلى WebP عند اختيارها
    gameCoverFile.addEventListener('change', async (e) => {
        const file = e.target.files[0];
        if (!file) return;

        try {
            const { dataUrl, base64 } = await convertImageToWebP(file);
            const slug = slugifyFileName(gameTitle.value || file.name.replace(/\.[^.]+$/, ''));
            const suggestedPath = `images/covers/${slug}.webp`;

            currentConvertedWebP = { path: suggestedPath, base64, dataUrl };
            gameCoverPath.value = suggestedPath;
            coverPreviewImg.src = dataUrl;
            coverPreviewInfo.textContent = `تم التحويل إلى WebP (${Math.round((base64.length * 3) / 4 / 1024)} KB)`;
            coverPreviewBox.hidden = false;
        } catch {
            showToast('تعذر تحويل الصورة، تأكد من اختيار ملف صورة صالح');
        }
    });

    // فلترة قائمة الألعاب
    adminSearchInput.addEventListener('input', renderAdminGames);
    adminPlatformFilter.addEventListener('change', renderAdminGames);

    // التصنيفات
    categoryForm.addEventListener('submit', handleCategorySubmit);

    // التصدير و GitHub
    downloadGamesJsonBtn.addEventListener('click', () => downloadJsonFile('games.json', games));
    downloadCategoriesJsonBtn.addEventListener('click', () => downloadJsonFile('categories.json', categories));
    pushToGithubBtn.addEventListener('click', () => pushAllToGithub(false));

    openGithubSettingsBtn.addEventListener('click', openGithubModal);
    closeGithubModalBtn.addEventListener('click', closeGithubModal);
    githubModalOverlay.addEventListener('click', (e) => {
        if (e.target === githubModalOverlay) closeGithubModal();
    });

    githubSettingsForm.addEventListener('submit', (e) => {
        e.preventDefault();
        localStorage.setItem(ADMIN_CONFIG.ghStorageKey, JSON.stringify({
            owner: ghOwner.value.trim(),
            repo: ghRepo.value.trim(),
            branch: ghBranch.value.trim() || 'main',
            token: ghToken.value.trim()
        }));
        closeGithubModal();
        showToast('تم حفظ إعدادات GitHub محلياً');

        if (isAutoSyncEnabled && (hasUnsyncedChanges || Object.keys(pendingCoverUploads).length > 0)) {
            pushAllToGithub(true);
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
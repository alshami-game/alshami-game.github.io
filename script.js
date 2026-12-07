const WHATSAPP_NUMBER = '963944650364';
const CONSOLE_NAMES = {
  ps2: 'PlayStation 2',
  ps3: 'PlayStation 3',
  ps4: 'PlayStation 4',
  ps5: 'PlayStation 5'
};

// السلة مؤقتة في الذاكرة فقط (تُصفّر عند إغلاق الصفحة)
const selectedIds = new Set();
let allGames = [];
let activeFilter = 'الكل';

async function loadGames() {
  try {
    const res = await fetch(`games.json?t=${Date.now()}`);
    if (!res.ok) return [];
    const data = await res.json();
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

document.addEventListener('DOMContentLoaded', async () => {
  const pageType = document.body.dataset.page;
  const games = await loadGames();

  // الصفحة الرئيسية: تحديث عداد الألعاب لكل جهاز
  if (pageType === 'home') {
    ['ps2', 'ps3', 'ps4', 'ps5'].forEach(c => {
      const el = document.getElementById(`count-${c}`);
      if (el) {
        const count = games.filter(g => g.console === c).length;
        el.textContent = `${count} لعبة`;
      }
    });
    return;
  }

  // صفحات الأجهزة (ps2 / ps3 / ps4 / ps5)
  allGames = games.filter(g => g.console === pageType);

  const searchInput = document.getElementById('searchInput');
  const filterButtons = document.querySelectorAll('.filter-btn');
  const grid = document.getElementById('gamesGrid');
  const cartBar = document.getElementById('cartBar');
  const cartCount = document.getElementById('cartCount');
  const cartSize = document.getElementById('cartSize');
  const btnWa = document.getElementById('btnSendWa');
  const btnCopy = document.getElementById('btnCopyList');
  const btnClear = document.getElementById('btnClearCart');

  function render() {
    const query = (searchInput?.value || '').trim().toLowerCase();

    const filtered = allGames.filter(game => {
      const matchText =
        game.name.toLowerCase().includes(query) ||
        (game.category || '').toLowerCase().includes(query);

      const matchFilter =
        activeFilter === 'الكل' ||
        (game.badges || []).includes(activeFilter) ||
        game.category === activeFilter;

      return matchText && matchFilter;
    });

    if (allGames.length === 0) {
      grid.innerHTML = `<div class="empty-state">لا توجد ألعاب مضافة حالياً لهذا الجهاز.</div>`;
      return;
    }

    if (filtered.length === 0) {
      grid.innerHTML = `
        <div class="empty-state">
          <p>لا توجد نتائج مطابقة للبحث.</p>
          <button class="reset-btn" id="resetSearchBtn">إعادة ضبط البحث</button>
        </div>`;
      document.getElementById('resetSearchBtn').addEventListener('click', () => {
        searchInput.value = '';
        activeFilter = 'الكل';
        filterButtons.forEach(b => b.classList.toggle('active', b.dataset.filter === 'الكل'));
        render();
      });
      return;
    }

    grid.innerHTML = filtered.map(game => {
      const isSelected = selectedIds.has(game.id);
      const badgesHtml = (game.badges || [])
        .map(b => `<span class="badge">${b}</span>`)
        .join('');
      const imgSrc = game.image || 'images/logo.webp';

      return `
        <div class="game-card ${isSelected ? 'selected' : ''}" data-id="${game.id}">
          <div class="cover-wrap">
            <img src="${imgSrc}" alt="${game.name}" loading="lazy">
            <div class="select-check">✓</div>
            <div class="game-badges">${badgesHtml}</div>
          </div>
          <div class="game-body">
            <div class="game-title" title="${game.name}">${game.name}</div>
            <div class="game-meta">
              <span>${game.category || 'ألعاب'}</span>
              <span class="game-size">${game.size} GB</span>
            </div>
          </div>
        </div>`;
    }).join('');

    grid.querySelectorAll('.game-card').forEach(card => {
      card.addEventListener('click', () => {
        const id = card.dataset.id;
        if (selectedIds.has(id)) selectedIds.delete(id);
        else selectedIds.add(id);
        card.classList.toggle('selected');
        updateCart();
      });
    });
  }

  function buildOrderText() {
    const chosen = allGames.filter(g => selectedIds.has(g.id));
    const totalGb = chosen.reduce((sum, g) => sum + (parseFloat(g.size) || 0), 0);
    const list = chosen.map((g, i) => `${i + 1}. ${g.name} (${g.size} GB)`).join('\n');
    return `مرحباً الشامي بلايستيشن، أريد تنزيل هذه الألعاب لجهاز ${CONSOLE_NAMES[pageType]}:\n\n${list}\n\nالمجموع: ${chosen.length} ألعاب — ${totalGb.toFixed(1)} GB`;
  }

  function updateCart() {
    const chosen = allGames.filter(g => selectedIds.has(g.id));
    const totalGb = chosen.reduce((sum, g) => sum + (parseFloat(g.size) || 0), 0);
    cartCount.textContent = chosen.length;
    cartSize.textContent = `${totalGb.toFixed(1)} GB`;
    cartBar.classList.toggle('visible', chosen.length > 0);
  }

  searchInput?.addEventListener('input', render);

  filterButtons.forEach(btn => {
    btn.addEventListener('click', () => {
      activeFilter = btn.dataset.filter;
      filterButtons.forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      render();
    });
  });

  btnWa?.addEventListener('click', () => {
    const text = encodeURIComponent(buildOrderText());
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${text}`, '_blank');
  });

  btnCopy?.addEventListener('click', async () => {
    await navigator.clipboard.writeText(buildOrderText());
    const old = btnCopy.textContent;
    btnCopy.textContent = 'تم النسخ ✓';
    setTimeout(() => (btnCopy.textContent = old), 1500);
  });

  btnClear?.addEventListener('click', () => {
    selectedIds.clear();
    updateCart();
    render();
  });

  render();
});
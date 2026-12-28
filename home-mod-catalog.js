// ========【首頁模組收藏】 設定 - 全部模組、分類篩選與成人卡片 ========
(() => {
    const switcher = document.querySelector('.home-mod-view-switch');
    const slider = switcher?.querySelector('.home-mod-view-slider');
    const categoryGrid = document.getElementById('home-category-grid');
    const allSection = document.getElementById('home-mod-catalog');
    const container = document.getElementById('home-mod-container');
    const search = document.getElementById('mod-search');
    const clear = document.getElementById('home-mod-clear');
    const sort = document.getElementById('home-mod-sort');
    const reset = document.getElementById('home-category-reset');
    const status = document.getElementById('home-mod-status');
    if (!switcher || !slider || !categoryGrid || !allSection || !container) return;

    let loaded = false;
    let loading = null;
    let contentLoading = null;
    let cards = [];
    let activeCategory = '';
    let unlocking = null;
    let viewTimer = null;
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const lazyObserver = 'IntersectionObserver' in window
        ? new IntersectionObserver(entries => {
            for (const entry of entries) if (entry.isIntersecting) {
                entry.target.classList.add('is-visible');
                lazyObserver.unobserve(entry.target);
            }
        }, { threshold: 0.05, rootMargin: '120px 0px' })
        : null;

    function applyFilters() {
        if (!loaded) return;
        const query = search.value.trim().toLocaleLowerCase();
        let visible = 0;
        for (const card of cards) {
            const matches = (!activeCategory || card.dataset.category === activeCategory)
                && (!query || card.dataset.searchText.includes(query));
            card.hidden = !matches;
            if (matches) visible++;
            const badge = card.querySelector('.mod-category-label');
            if (badge) badge.setAttribute('aria-pressed', String(card.dataset.category === activeCategory && !!activeCategory));
        }
        clear.hidden = !search.value;
        reset.hidden = !activeCategory;
        status.textContent = '顯示 ' + visible + ' / ' + cards.length + ' 款模組' +
            (activeCategory ? ' · ' + activeCategory : '') +
            (cards.some(card => !card.hidden && card.dataset.locked === 'true') ? ' · 18+ 模組尚未解鎖' : '');
    }
    function bindCards() {
        cards = [...container.querySelectorAll(':scope > .mod-card')];
        if (!cards.length) throw new Error('缺少模組卡片');
        for (const card of cards) {
            card.dataset.searchText = card.dataset.locked === 'true'
                ? (card.querySelector('.mod-header').textContent + ' ' + card.querySelector('.author').textContent + ' 18+ 成人模組 nsfw').toLocaleLowerCase()
                : card.textContent.toLocaleLowerCase();
            if (lazyObserver && !card.classList.contains('is-visible')) lazyObserver.observe(card);
            else card.classList.add('is-visible');
        }
        const sorting = window.L1nGModSort?.bind(sort, container);
        sorting?.sort();
        loaded = true;
        applyFilters();
    }
    async function loadAll() {
        if (loaded) return;
        if (loading) return loading;
        status.textContent = '載入全部模組中…';
        contentLoading = window.L1nGSkeleton.start(container, 'cards', 6);
        loading = (async () => {
            const catalog = window.L1nGModCatalog;
            if (!catalog) throw new Error('共用模組資料載入器不存在');
            const adult = window.L1nGModAge.isAdult();
            const selected = adult ? [...catalog.slugs] : catalog.slugs.filter(slug => slug !== 'nsfw-mods');
            const lockedMetadata = adult ? Promise.resolve([]) : catalog.loadLockedMetadata();
            const data = await catalog.loadMany(selected, (done, total) => {
                status.textContent = '正在讀取模組分類 ' + done + ' / ' + total;
            });
            const metadata = await lockedMetadata;
            const fragment = document.createDocumentFragment();
            const ids = new Set();
            if (data.length !== selected.length || data.some(({ slug }, index) => slug !== selected[index]))
                throw new Error('模組分類載入不完整');
            const bySlug = new Map(data.map(entry => [entry.slug, entry.data]));
            for (const slug of catalog.slugs) {
                const category = bySlug.get(slug);
                if (!category) {
                    if (slug === 'nsfw-mods' && !adult) {
                        const locked = catalog.renderLockedCards(metadata, true);
                        [...locked.children].forEach((card, index) => card.dataset.sortIndex = catalog.slugs.indexOf(slug) * 100000 + index);
                        fragment.appendChild(locked);
                        continue;
                    }
                    throw new Error('模組分類載入不完整：' + slug);
                }
                for (const mod of category.mods) {
                    if (ids.has(mod.id)) throw new Error('模組 ID 重複：' + mod.id);
                    ids.add(mod.id);
                }
                const batch = catalog.renderCategory(category, slug, true);
                [...batch.children].forEach((card, index) => card.dataset.sortIndex = catalog.slugs.indexOf(slug) * 100000 + index);
                fragment.appendChild(batch);
            }
            if (!ids.size) throw new Error('模組資料為空');
            contentLoading.ready(fragment);
            bindCards();
        })();
        try { await loading; }
        catch (error) {
            contentLoading.fail('目前無法載入全部模組，請切回分類模式後重試。');
            status.textContent = '全部模組載入失敗';
            console.error('模組收藏載入失敗', error);
        } finally { loading = null; contentLoading = null; }
    }
    function showView(mode) {
        const all = mode === 'all';
        categoryGrid.hidden = all;
        allSection.hidden = !all;
        if (all) void loadAll();
    }

    function setView(mode) {
        const selected = switcher.querySelector('.home-mod-view-button[aria-pressed="true"]');
        if (selected?.dataset.view === mode) return;
        for (const button of switcher.querySelectorAll('[data-view]'))
            button.setAttribute('aria-pressed', String(button.dataset.view === mode));
        positionSlider();
        // Let the single indicator finish its travel before rebuilding the large card list.
        clearTimeout(viewTimer);
        if (reducedMotion.matches) showView(mode);
        else viewTimer = setTimeout(() => {
            viewTimer = null;
            showView(mode);
        }, 420);
    }

    // ========【成人模組】 設定 - 確認後只替換原本鎖定的卡片 ========
    async function unlockRestricted() {
        if (unlocking) return unlocking;
        unlocking = (async () => {
            const allowed = await window.L1nGModAge.request();
            if (!allowed) return;
            const locked = [...container.querySelectorAll('.mod-card[data-locked="true"]')];
            if (!locked.length) return;
            status.textContent = '正在解鎖 18+ 模組…';
            const catalog = window.L1nGModCatalog;
            const data = await catalog.loadCategory('nsfw-mods');
            const batch = catalog.renderCategory(data, 'nsfw-mods', true);
            [...batch.children].forEach((card, index) => {
                card.dataset.sortIndex = catalog.slugs.indexOf('nsfw-mods') * 100000 + index;
                card.classList.add('is-visible');
            });
            for (const card of locked) lazyObserver?.unobserve(card);
            locked[0].replaceWith(batch);
            for (const card of locked.slice(1)) card.remove();
            bindCards();
        })();
        try { await unlocking; }
        catch (error) {
            status.textContent = '目前無法解鎖 18+ 模組，請稍後再試。';
            console.error('成人模組解鎖失敗', error);
        } finally { unlocking = null; }
    }

    function positionSlider() {
        const active = switcher.querySelector('.home-mod-view-button[aria-pressed="true"]');
        if (!active) return;
        slider.style.width = active.offsetWidth + 'px';
        slider.style.transform = 'translate3d(' + active.offsetLeft + 'px, 0, 0)';
    }
    if ('ResizeObserver' in window) {
        const observer = new ResizeObserver(positionSlider);
        observer.observe(switcher);
        for (const button of switcher.querySelectorAll('.home-mod-view-button')) observer.observe(button);
    } else window.addEventListener('resize', positionSlider);
    positionSlider();
    // Establish the initial position without an entrance animation.
    slider.getBoundingClientRect();
    switcher.classList.add('is-ready');
    switcher.addEventListener('click', event => {
        const button = event.target.closest('button[data-view]');
        if (!button) return;
        setView(button.dataset.view);
    });
    container.addEventListener('click', event => {
        if (event.target.closest('[data-unlock-age]')) {
            void unlockRestricted();
            return;
        }
        const badge = event.target.closest('.mod-category-label');
        if (!badge) return;
        const category = badge.closest('.mod-card')?.dataset.category || '';
        activeCategory = activeCategory === category ? '' : category;
        applyFilters();
    });
    reset.addEventListener('click', () => { activeCategory = ''; applyFilters(); });
    search.addEventListener('input', applyFilters);
    clear.addEventListener('click', () => {
        search.value = '';
        applyFilters();
        search.focus({ preventScroll: true });
    });
})();

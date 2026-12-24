// ========【成人模組】 設定 - 首頁與成人分類共用年齡確認 ========
(() => {
    const container = document.querySelector('.mod-container[data-catalog-category="nsfw-mods"]');
    const age = window.L1nGModAge;
    const catalog = window.L1nGModCatalog;
    if (!container || !age || !catalog) return;

    // ========【鎖定卡片】 未確認年齡前不讀取成人模組資料 ========
    async function initialize() {
        if (age.isAdult()) {
            await catalog.mountCategory(container, 'nsfw-mods');
            return;
        }
        const loading = window.L1nGSkeleton?.start(container, 'cards', 6);
        try {
            const count = await catalog.loadLockedCount().catch(error => {
                console.error('成人模組索引載入失敗', error);
                return 1;
            });
            const fragment = catalog.renderLockedCards(count);
            for (const card of fragment.children) card.classList.add('is-visible');
            if (loading) loading.ready(fragment);
            else container.replaceChildren(fragment);
            window.L1nGSkeleton?.ready();
        } catch (error) {
            if (loading) loading.fail('目前無法載入鎖定卡片，請重新整理後再試。');
            window.L1nGSkeleton?.ready();
        }
    }

    // ========【年齡確認】 點擊後才進入已成年分類 ========
    let unlocking = false;
    container.addEventListener('click', async event => {
        if (!event.target.closest('[data-unlock-age]') || unlocking) return;
        unlocking = true;
        try {
            if (await age.request()) await catalog.mountCategory(container, 'nsfw-mods');
        } finally { unlocking = false; }
    });
    void initialize();
})();

// ========【共用摺疊面板】 設定 - 內容高度與箭頭同步 ========
(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const states = new WeakMap();
    // 使用委派事件，首頁與動態載入的模組卡片共用同一套動畫。
    document.addEventListener('click', event => {
        const summary = event.target.closest('summary');
        const panel = summary?.parentElement;
        if (!panel?.classList.contains('resource-detail')) return;
        const content = panel.querySelector(':scope > .resource-detail-content');
        if (!content?.animate) return;
        const state = states.get(panel) || { animation: null, targetOpen: panel.open };
        states.set(panel, state);
        if (reduceMotion.matches && !state.animation) return;
        event.preventDefault();

        // 紀錄當前內容高度，快速反轉時沿用現有畫面位置。
        const start = panel.open ? content.getBoundingClientRect().height : 0;
        state.targetOpen = state.animation ? !state.targetOpen : !panel.open;
        if (state.animation) {
            state.animation.onfinish = null;
            state.animation.cancel();
            state.animation = null;
        }

        // 先固定內容高度再展開原生 details，避免第一幀直接跳至完整高度。
        content.style.height = start + 'px';
        panel.classList.add('is-animating');
        panel.classList.toggle('is-closing', !state.targetOpen);
        panel.open = true;

        // 寬度不參與動畫，只使用內容的自然高度。
        const end = state.targetOpen ? content.scrollHeight : 0;
        const finish = () => {
            panel.open = state.targetOpen;
            content.style.height = '';
            panel.classList.remove('is-closing', 'is-animating');
            if (state.animation) {
                state.animation.onfinish = null;
                state.animation.cancel();
                state.animation = null;
            }
        };

        if (reduceMotion.matches || Math.abs(start - end) < 1) {
            finish();
            return;
        }

        const style = getComputedStyle(panel);
        const duration = parseFloat(style.getPropertyValue('--resource-motion-duration')) || 400;
        const easing = style.getPropertyValue('--resource-motion-easing').trim() || 'ease-in-out';
        state.animation = content.animate(
            [{ height: start + 'px' }, { height: end + 'px' }],
            { duration, easing, fill: 'both' }
        );
        state.animation.onfinish = finish;
    });
})();

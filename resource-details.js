// ========【首頁摺疊面板】 設定 - 展開、收合與箭頭同步 ========
(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    for (const panel of document.querySelectorAll('.resource-detail')) {
        const summary = panel.querySelector('summary');
        if (!summary || !panel.animate) continue;
        let animation = null;
        let targetOpen = panel.open;

        summary.addEventListener('click', event => {
            if (reduceMotion.matches && !animation) return;
            event.preventDefault();

            // 量測當前高度，快速反覆點擊時從當前動畫位置繼續。
            const start = panel.getBoundingClientRect().height;
            targetOpen = animation ? !targetOpen : !panel.open;
            if (animation) {
                animation.onfinish = null;
                animation.cancel();
                animation = null;
            }
            panel.open = true;
            panel.classList.toggle('is-closing', !targetOpen);
            const end = targetOpen ? panel.getBoundingClientRect().height : summary.getBoundingClientRect().height;

            if (reduceMotion.matches || Math.abs(start - end) < 1) {
                panel.open = targetOpen;
                panel.classList.remove('is-closing', 'is-animating');
                return;
            }

            const style = getComputedStyle(panel);
            const duration = parseFloat(style.getPropertyValue('--resource-motion-duration')) || 320;
            const easing = style.getPropertyValue('--resource-motion-easing').trim() || 'ease';
            panel.classList.add('is-animating');
            animation = panel.animate(
                [{ height: start + 'px' }, { height: end + 'px' }],
                { duration, easing, fill: 'both' }
            );
            animation.onfinish = () => {
                panel.open = targetOpen;
                panel.classList.remove('is-closing', 'is-animating');
                animation.cancel();
                animation = null;
            };
        });
    }
})();

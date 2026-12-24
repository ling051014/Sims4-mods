// ========【首頁摺疊面板】 設定 - 內容高度與箭頭同步 ========
(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    for (const panel of document.querySelectorAll('.resource-detail')) {
        const summary = panel.querySelector('summary');
        const content = panel.querySelector('.resource-detail-content');
        if (!summary || !content || !content.animate) continue;
        let animation = null;
        let targetOpen = panel.open;

        summary.addEventListener('click', event => {
            if (reduceMotion.matches && !animation) return;
            event.preventDefault();

            // 紀錄當前內容高度，快速反轉時沿用現有畫面位置。
            const start = panel.open ? content.getBoundingClientRect().height : 0;
            targetOpen = animation ? !targetOpen : !panel.open;
            if (animation) {
                animation.onfinish = null;
                animation.cancel();
                animation = null;
            }

            // 先固定內容高度再展開原生 details，避免第一幀直接跳至完整高度。
            content.style.height = start + 'px';
            panel.classList.add('is-animating');
            panel.classList.toggle('is-closing', !targetOpen);
            panel.open = true;

            // 寬度不參與動畫，只使用內容的自然高度。
            const end = targetOpen ? content.scrollHeight : 0;
            const finish = () => {
                panel.open = targetOpen;
                content.style.height = '';
                panel.classList.remove('is-closing', 'is-animating');
                if (animation) {
                    animation.onfinish = null;
                    animation.cancel();
                    animation = null;
                }
            };

            if (reduceMotion.matches || Math.abs(start - end) < 1) {
                finish();
                return;
            }

            const style = getComputedStyle(panel);
            const duration = parseFloat(style.getPropertyValue('--resource-motion-duration')) || 400;
            const easing = style.getPropertyValue('--resource-motion-easing').trim() || 'ease-in-out';
            animation = content.animate(
                [{ height: start + 'px' }, { height: end + 'px' }],
                { duration, easing, fill: 'both' }
            );
            animation.onfinish = finish;
        });
    }
})();

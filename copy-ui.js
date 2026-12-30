// ========【共用複製】 設定 - 關鍵字、卡片檔名及成功動畫 ========
(() => {
    const icon = () => `<svg class="l1ng-copy-glyph" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
    <rect class="l1ng-copy-stroke" x="8" y="8" width="12" height="12" rx="2" stroke-dasharray="43.314 90" style="--stroke-hide:45.314"/>
    <path class="l1ng-copy-stroke" d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" stroke-dasharray="29.427 80" style="--stroke-hide:31.427"/>
    <path class="l1ng-check-stroke" d="M5 12.5l4.2 4.2L19 7" stroke-dasharray="19.728 70" style="--stroke-hide:21.728"/>
</svg>`;
    const timers = new WeakMap();
    let feedback = null;
    let feedbackTimer = 0;

    const valueOf = node => node.textContent.trim();
    const setCopy = (node, value) => {
        node.classList.add('copy-btn');
        node.dataset.copy = value;
        node.title = '點擊複製';
        node.setAttribute('aria-label', '複製 ' + value);
    };
    const makeIconButton = value => {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'mod-copy-button';
        setCopy(button, value);
        button.innerHTML = icon();
        return button;
    };

    // 依共用欄位語意設定，而非只辨識「模組主體」。
    const fileLabels = new Set(['模組主體', '檔案名稱', '檔案主體', '插件主體', '程式主體', '其他檔案', '漢化版本', '官方網站']);
    const fieldLabel = row => row.querySelector('strong')?.textContent
        .replace(/[｜|：:]\s*$/, '').trim() || '';
    function prepareCard(card) {
        const copiedLinks = new Set();
        const addLinkCopy = (link, value) => {
            if (!value || copiedLinks.has(link) || link.nextElementSibling?.classList.contains('mod-copy-button')) return;
            copiedLinks.add(link);
            link.after(makeIconButton(value));
        };
        for (const row of card.querySelectorAll('.info-row')) {
            if (!fileLabels.has(fieldLabel(row))) continue;
            for (const link of row.querySelectorAll('a[href]')) addLinkCopy(link, valueOf(link));
        }
        for (const code of card.querySelectorAll('.info-row code, .tips code, .warning-content code')) {
            // 片段檔名或副檔名僅呈現格式，不偽裝成可複製的完整檔名。
            if (code.classList.contains('filename-label')) continue;
            const row = code.closest('.info-row');
            if (row && !fileLabels.has(fieldLabel(row))) continue;
            const value = valueOf(code);
            if (!value) continue;
            const link = code.closest('a[href]');
            if (link) {
                // 保留原說明中可下載的檔名連結，另提供複製。
                addLinkCopy(link, value);
                continue;
            }
            code.classList.add('mod-file-copy');
            code.setAttribute('role', 'button');
            code.tabIndex = 0;
            setCopy(code, value);
        }
    }

    async function writeCopy(value) {
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(value);
                return true;
            }
        } catch (_) {}
        // 舊式相容複製需保留原本焦點。
        const active = document.activeElement;
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.setAttribute('readonly', '');
        textarea.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
        document.body.appendChild(textarea);
        textarea.select();
        let copied = false;
        try { copied = document.execCommand('copy'); } catch (_) {}
        textarea.remove();
        active?.focus?.({ preventScroll: true });
        return copied;
    }

    function clearFeedback() {
        if (feedback) feedback.remove();
        feedback = null;
        clearTimeout(feedbackTimer);
    }
    function showFeedback(button, copied) {
        clearFeedback();
        const bubble = document.createElement('span');
        bubble.className = 'mod-copy-feedback';
        bubble.setAttribute('role', 'status');
        if (copied && button.classList.contains('mod-file-copy')) bubble.innerHTML = icon();
        const label = document.createElement('span');
        label.textContent = copied ? '已複製' : '複製失敗';
        bubble.appendChild(label);
        document.body.appendChild(bubble);
        const rect = button.getBoundingClientRect();
        const left = Math.max(8, Math.min(window.innerWidth - bubble.offsetWidth - 8, rect.left));
        const top = rect.top >= bubble.offsetHeight + 8 ? rect.top - bubble.offsetHeight - 5 : rect.bottom + 5;
        bubble.style.left = left + 'px';
        bubble.style.top = top + 'px';
        bubble.querySelector('.l1ng-copy-glyph')?.classList.add('l1ng-copy-running');
        feedback = bubble;
        feedbackTimer = setTimeout(clearFeedback, copied ? 3900 : 1800);
    }

    document.addEventListener('click', async event => {
        const button = event.target.closest('.copy-btn[data-copy]');
        if (!button) return;
        const value = button.dataset.copy;
        if (!value) return;
        const card = button.closest('.mod-card');
        const copied = await writeCopy(value);
        clearTimeout(timers.get(button));
        // 成功與錯誤都由自訂回饋呈現，不觸發瀏覽器原生提示。
        button.removeAttribute('title');
        if (!copied) {
            button.setAttribute('aria-label', '複製失敗 ' + value);
            showFeedback(button, false);
            timers.set(button, setTimeout(() => {
                button.title = '點擊複製';
                button.setAttribute('aria-label', '複製 ' + value);
            }, 1800));
            return;
        }
        if (navigator.vibrate) navigator.vibrate(80);
        const glyph = button.querySelector('.l1ng-copy-glyph');
        if (glyph) {
            glyph.classList.remove('l1ng-copy-running');
            void glyph.getBoundingClientRect();
            glyph.classList.add('l1ng-copy-running');
        }
        button.setAttribute('aria-label', '已複製 ' + value);
        if (card) showFeedback(button, true);
        timers.set(button, setTimeout(() => {
            glyph?.classList.remove('l1ng-copy-running');
            button.title = '點擊複製';
            button.setAttribute('aria-label', '複製 ' + value);
        }, 3900));
    });
    document.addEventListener('keydown', event => {
        const code = event.target.closest('.mod-file-copy[role="button"]');
        if (!code || !['Enter', ' '].includes(event.key)) return;
        event.preventDefault();
        if (!event.repeat) code.click();
    });
    window.addEventListener('scroll', clearFeedback, true);
    window.addEventListener('resize', clearFeedback);
    window.L1nGCopyUI = Object.freeze({ icon, prepareCard });
})();

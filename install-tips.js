// ========【共用安裝便利貼】 設定 - 滑鼠預覽、點擊固定與觸控操作 ========
function initInstallTips() {
    const note = document.getElementById('install-note');
    if (!note) return;
    const tab = document.getElementById('install-note-tab');
    const paper = document.getElementById('install-note-paper');
    const close = paper.querySelector('.install-note-close');
    const pin = paper.querySelector('.install-note-pin');
    const canHover = window.matchMedia('(hover: hover) and (pointer: fine)');
    let pinned = false;
    let opened = false;
    // ========【便利貼】 設定 - 顯示狀態與鍵盤焦點 ========
    const setOpen = (state) => {
        opened = state;
        note.dataset.open = String(state);
        tab.setAttribute('aria-expanded', String(state));
        tab.setAttribute('aria-label', state ? '收起或固定模組安裝小貼士' : '展開模組安裝小貼士');
        paper.setAttribute('aria-hidden', String(!state));
        paper.inert = !state;
    };
    const setPinned = (state) => {
        pinned = state;
        note.dataset.pinned = String(state);
        tab.setAttribute('aria-pressed', String(state));
        pin.setAttribute('aria-pressed', String(state));
        pin.setAttribute('aria-label', state ? '取消釘選安裝小貼士' : '釘選安裝小貼士');
    };
    const dismiss = (restoreFocus = false) => {
        setPinned(false);
        if (restoreFocus) tab.focus();
        setOpen(false);
    };
    // ========【便利貼】 設定 - 標籤懸停展開、離開整張便利貼收合 ========
    tab.addEventListener('pointerenter', event => {
        if (canHover.matches && event.pointerType === 'mouse') setOpen(true);
    });
    note.addEventListener('pointerleave', event => {
        if (canHover.matches && event.pointerType === 'mouse' && !pinned &&
            !paper.contains(document.activeElement)) setOpen(false);
    });
    // ========【便利貼】 設定 - 點擊固定與收合 ========
    tab.addEventListener('click', () => {
        if (pinned) {
            if (canHover.matches) setPinned(false);
            else dismiss();
        } else { setOpen(true); setPinned(true); }
    });
    const togglePinned = event => {
        setOpen(true);
        setPinned(!pinned);
        // 滑鼠取消固定後，離開紙面才收合；鍵盤操作仍保留焦點。
        if (!pinned && event.detail > 0 && paper.contains(document.activeElement)) {
            document.activeElement.blur();
        }
    };
    pin.addEventListener('click', togglePinned);
    paper.querySelector('.install-note-sheet').addEventListener('click', event => {
        // 桌面也可直接點擊便利貼固定；不攔截內部按鈕、連結或選取文字。
        if (!canHover.matches || !opened || event.defaultPrevented || event.detail !== 1 ||
            event.button !== 0 || (event.pointerType && event.pointerType !== 'mouse')) return;
        if (event.target.closest('a, button, input, textarea, select, label, summary, [role="button"], [contenteditable], [data-copy]')) return;
        const selection = window.getSelection();
        if (selection && !selection.isCollapsed &&
            (paper.contains(selection.anchorNode) || paper.contains(selection.focusNode))) return;
        togglePinned(event);
    });
    close.addEventListener('click', () => dismiss(true));
    note.addEventListener('focusout', event => {
        if (!pinned && !note.contains(event.relatedTarget) && !note.matches(':hover')) setOpen(false);
    });
    // ========【便利貼】 設定 - Esc 與點擊外側收合 ========
    document.addEventListener('keydown', event => {
        if (event.key === 'Escape' && opened && !document.querySelector('dialog[open]')) {
            dismiss(note.contains(document.activeElement));
        }
    });
    document.addEventListener('pointerdown', event => {
        // 桌面釘選後不因點擊其他區域而收合，觸控操作維持原本方式。
        if (opened && !note.contains(event.target) && (!pinned || !canHover.matches)) dismiss();
    });
    setPinned(false);
    setOpen(false);
}

// ========【便利貼】 設定 - 載入共用 HTML ========
function loadInstallTips() {
    const container = document.getElementById('install-tips-placeholder');
    if (!container || container.dataset.loaded === 'true') return;

    fetch('install-tips.html?v=20261229-paper-pin-r3', { cache: 'no-cache' })
        .then(response => {
            if (!response.ok) throw new Error('安裝小貼士載入失敗');
            return response.text();
        })
        .then(html => {
            container.innerHTML = html;
            container.dataset.loaded = 'true';
            initInstallTips();
        })
        .catch(error => console.error('安裝小貼士載入失敗:', error));
}
loadInstallTips();

// ========【年齡確認】 設定 - 同一次瀏覽共用確認狀態 ========
(() => {
    const storageKey = 'l1ng-mod-age';
    let ageState = 'undecided';
    let pending = null;

    try {
        const saved = sessionStorage.getItem(storageKey);
        if (saved === 'adult' || saved === 'minor') ageState = saved;
    } catch (error) { /* 無法使用瀏覽器儲存時，仍保留本頁狀態。 */ }

    function setAge(state) {
        ageState = state;
        try { sessionStorage.setItem(storageKey, state); }
        catch (error) { /* 不影響本頁確認。 */ }
    }

    // ========【年齡確認】 設定 - 僅點擊鎖定卡片時顯示 ========
    function request() {
        if (ageState === 'adult') return Promise.resolve(true);
        if (pending) return pending;

        let dialog = document.getElementById('mod-age-dialog');
        if (!dialog) {
            dialog = document.createElement('dialog');
            dialog.id = 'mod-age-dialog';
            dialog.className = 'mod-age-dialog';
            dialog.setAttribute('aria-labelledby', 'mod-age-title');
            dialog.innerHTML = `
                <div class="age-modal">
                    <h2 id="mod-age-title">您是否已滿 18 歲？</h2>
                    <p>此分類包含成人內容，請確認年齡後再解鎖卡片。</p>
                    <div class="age-btns">
                        <button type="button" class="btn-no" value="minor">我還未滿 18 歲</button>
                        <button type="button" class="btn-yes" value="adult">我已滿 18 歲</button>
                    </div>
                </div>`;
            document.body.appendChild(dialog);
            for (const button of dialog.querySelectorAll('.age-btns button')) {
                button.addEventListener('click', () => {
                    setAge(button.value);
                    dialog.close();
                });
            }
        }
        pending = new Promise(resolve => {
            dialog.addEventListener('close', () => {
                pending = null;
                resolve(ageState === 'adult');
            }, { once: true });
        });
        dialog.showModal();
        return pending;
    }

    window.L1nGModAge = Object.freeze({
        isAdult: () => ageState === 'adult',
        request
    });
})();

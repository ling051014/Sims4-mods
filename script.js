// ========【關鍵字搜尋】 設定 - 搜尋模組卡片 ========
function searchMods() {
    // 取得搜尋輸入框
    const input = document.getElementById('mod-search');
    // 將輸入內容轉大寫（避免大小寫影響搜尋）
    const filter = input.value.toUpperCase();
    // 取得搜尋結果下拉視窗
    const dropdown = document.getElementById('search-results');
    // 取得所有模組卡片
    const cards = document.querySelectorAll('.mod-card');
    // 清空舊的搜尋結果
    dropdown.innerHTML = '';
    // 若沒有輸入內容則隱藏搜尋結果
    if (!filter) {
        dropdown.style.display = 'none';
        return;
    }

    // 判斷是否有找到結果
    let found = false;
    // 逐一檢查每張卡片
    cards.forEach((card, index) => {
        // 取得標題文字
        const title = card.querySelector('.mod-header').innerText;
        // 取得作者文字
        const author = card.querySelector('.author').innerText;
        // 取得整張卡片所有文字
        const fullText = card.innerText.toUpperCase();
        // 若內容包含搜尋關鍵字
        if (fullText.includes(filter)) {
            // 標記找到結果
            found = true;
            // 建立搜尋結果項目
            const item = document.createElement('div');
            // 套用搜尋項目 class
            item.className = 'search-item';
            // 產生兩位數編號
            const displayNum = (index + 1)
                .toString()
                .padStart(2, '0');
            
            // 搜尋結果內容
            item.innerHTML = `
                <strong>#${displayNum} ${title}</strong><br>
                <small>${author}</small>
            `;
            
            // 點擊搜尋結果後
            item.onclick = () => {
                // 平滑滾動至對應卡片
                card.scrollIntoView({
                    behavior: 'smooth',
                    block: 'center'
                });

                // 關閉搜尋結果
                dropdown.style.display = 'none';
                // 清空搜尋框
                input.value = '';
                // 卡片加上藍色外框提示
                card.style.outline = "2px solid #55acee";
                // 2 秒後移除外框
                setTimeout(() => {
                    card.style.outline = "none";
                }, 2000);
            };

            // 將結果加入下拉視窗
            dropdown.appendChild(item);
        }
    });

    // 有結果則顯示下拉視窗
    dropdown.style.display = found ? 'block' : 'none';
}

// ========【搜尋視窗】 設定 - 點擊外部自動關閉 ========
document.addEventListener('click', (e) => {
    // 若點擊的不是搜尋框
    if (e.target.id !== 'mod-search') {
        // 隱藏搜尋結果
        document.getElementById('search-results').style.display = 'none';
    }
});

// ========【彈窗控制】 設定 - 點擊外部自動關閉 ========
const dlcModal = document.querySelector('.dlc-modal');

if (dlcModal) {
    dlcModal.addEventListener('click', (event) => {

        // ========【取得視窗範圍】========
        const rect = dlcModal.getBoundingClientRect();

        // ========【判定是否點擊在 modal 內】========
        const isInModal = (
            rect.top <= event.clientY &&
            event.clientY <= rect.top + rect.height &&
            rect.left <= event.clientX &&
            event.clientX <= rect.left + rect.width
        );

        // ========【點擊外部 → 關閉】========
        if (!isInModal) {

            // 防呆：避免 close 不存在
            if (typeof dlcModal.close === "function") {
                dlcModal.close();
            }
        }
    });
}

// ========【影片預覽】 設定 - 切換靜音狀態 ========
function toggleMute(btn) {
    // 找到該按鈕的父容器 (preview-img)
    const wrapper = btn.parentElement;
    // 找到該容器內的影片元素
    const video = wrapper.querySelector('video');
    
    if (video.muted) {
        // 取消靜音
        video.muted = false;
        // 更換圖示文字
        btn.innerText = "🔊";
    } else {
        // 變回靜音
        video.muted = true;
        // 更換圖示文字
        btn.innerText = "🔇";
    }
}

// ========【懸浮小視窗】 設定 - 模組卡片用 ========
// 使用 DOMContentLoaded 確保網頁結構完全載入後再執行，避免抓不到元素
document.addEventListener('DOMContentLoaded', () => {
    
    // 取得 tooltip 本體
    const tooltip = document.getElementById('mod-tooltip');
    
    // 安全防護：如果當前頁面沒有 #mod-tooltip，直接退出，不影響其他腳本運作
    if (!tooltip) return; 

    // 狀態控制變數
    let hideTimeout = null;        // 隱藏倒數計時器
    const HIDE_DELAY = 150;        // 離開後的隱藏延遲時間 (毫秒)
    let locked = false;            // 是否被點擊鎖定 (固定顯示)
    let currentTrigger = null;     // 紀錄目前滑鼠懸浮的觸發器

    // 顯示 Tooltip 的核心邏輯
    function showTooltip(trigger) {
        currentTrigger = trigger;
        
        // 從 trigger 獲取對應資料的 ID，並找到內容容器
        const noteId = trigger.getAttribute('data-tooltip-id');
        const source = document.getElementById(noteId);
        
        // 防錯：若對應的資料內容不存在則不顯示
        if (!source) return;

        // 將來源 HTML 內容複製到顯示視窗中
        tooltip.innerHTML = source.innerHTML;

        // 視覺化呈現：透過 visibility 與 opacity 處理淡入效果
        tooltip.style.display = 'block';
        tooltip.style.opacity = '1';
        tooltip.style.visibility = 'visible';

        // 定位邏輯：計算觸發元素在頁面中的位置並對齊
        const rect = trigger.getBoundingClientRect();
        tooltip.style.position = 'absolute';
        tooltip.style.left = rect.left + window.scrollX + 'px';
        tooltip.style.top = rect.bottom + window.scrollY + 5 + 'px';

        // 清除延遲隱藏排程：若在淡出期間滑鼠又移回，則取消隱藏
        if (hideTimeout) {
            clearTimeout(hideTimeout);
            hideTimeout = null;
        }
    }

    // 隱藏 Tooltip 的核心邏輯
    function hideTooltip() {
        currentTrigger = null;
        tooltip.style.opacity = '0'; // 觸發 CSS 漸變

        // 延遲後完全移除顯示
        setTimeout(() => {
            if (tooltip.style.opacity === '0') {
                tooltip.style.visibility = 'hidden';
                tooltip.style.display = 'none';
            }
        }, 200);
    }

    // 全域事件代理 (Event Delegation)
    // 滑鼠移入：偵測是否在 .tooltip-trigger 上
    document.body.addEventListener('mouseover', (e) => {
        const trigger = e.target.closest('.tooltip-trigger');
        // 若不是 trigger 或已鎖定則不處理
        if (!trigger || locked) return;
        
        clearTimeout(hideTimeout);
        showTooltip(trigger);
    });

    // 滑鼠移出：觸發延遲隱藏排程
    document.body.addEventListener('mouseout', (e) => {
        const trigger = e.target.closest('.tooltip-trigger');
        if (!trigger || locked) return;
        
        hideTimeout = setTimeout(hideTooltip, HIDE_DELAY);
    });

    // Tooltip 本體移入：保持常駐，取消關閉計時
    tooltip.addEventListener('mouseenter', () => clearTimeout(hideTimeout));
    
    // Tooltip 本體移出：恢復關閉計時
    tooltip.addEventListener('mouseleave', () => hideTimeout = setTimeout(hideTooltip, HIDE_DELAY));

    // 滑鼠點擊：處理「固定」與「外部關閉」邏輯
    document.body.addEventListener('click', (e) => {
        const trigger = e.target.closest('.tooltip-trigger');
        
        // 點擊觸發器：切換鎖定狀態
        if (trigger) {
            e.stopPropagation();
            locked = !locked;
            if (locked) showTooltip(trigger);
            else hideTooltip();
            return;
        }

        // 點擊非 Tooltip 區域：解除鎖定並關閉
        if (locked && !tooltip.contains(e.target)) {
            locked = false;
            hideTooltip();
        }
    });
});

// ========【複製按鈕】 設定 - 關鍵字清單使用統一 SVG 筆劃動畫 ========
const copyAnimationTimers = new WeakMap();
document.addEventListener('click', async (event) => {
    const button = event.target.closest('.copy-btn[data-copy]');
    if (!button) return;
    const value = button.dataset.copy;
    if (!value) return;

    let copied = false;
    try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
            await navigator.clipboard.writeText(value);
            copied = true;
        }
    } catch (_) {
        // 剪貼簿權限不足時改試舊式複製方法。
    }
    if (!copied) {
        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.setAttribute('readonly', '');
        textarea.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
        document.body.appendChild(textarea);
        textarea.select();
        try { copied = document.execCommand('copy'); } catch (_) {}
        textarea.remove();
    }
    if (!copied) {
        button.title = '複製失敗，請手動複製';
        return;
    }

    if (navigator.vibrate) navigator.vibrate(80);
    const glyph = button.querySelector('.l1ng-copy-glyph');
    const previous = copyAnimationTimers.get(button);
    if (previous) clearTimeout(previous);
    if (glyph) {
        glyph.classList.remove('l1ng-copy-running');
        void glyph.getBoundingClientRect();
        glyph.classList.add('l1ng-copy-running');
    }
    button.title = '已複製！';
    button.setAttribute('aria-label', '已複製 ' + value);
    copyAnimationTimers.set(button, setTimeout(() => {
        if (glyph) glyph.classList.remove('l1ng-copy-running');
        button.title = '點擊複製';
        button.setAttribute('aria-label', '複製 ' + value);
    }, 3900));
});

// ========【DLC對照表】 設定 - 載入外部 HTML ========
function loadDLCTable(containerId, callback) {
    // 取得目標容器
    const container = document.getElementById(containerId);
    // 若容器不存在則停止
    if (!container) return;
    // 載入外部 HTML 檔案
    fetch('dlc-table.html')
        // 轉為文字格式
        .then(response => response.text())
        // 將內容插入容器
        .then(data => {
            // 插入 HTML
            container.innerHTML = data;
            // 若有回呼函式則執行
            if (callback) callback();
        })

        // 錯誤訊息
        .catch(err => {
            console.error('無法載入對照表:', err);
        });
}

// ========【DLC對照表】 設定 - 開啟 Dialog ========
async function openDLCDialog() {
    const container = document.getElementById('modal-content-placeholder');
    const dialog = document.getElementById('dlc-dialog');
    if (!container || !dialog) return;
    if (!dialog.open) dialog.showModal();
    if (!container.dataset.loadState || container.dataset.loadState === 'error') {
        await window.L1nGSkeleton.loadHtml(container, 'dlc-table.html?v=20261212-dlc-shared-dropdown-r1', {
            variant: 'dlc-table', count: 6,
            onReady: () => { if (typeof initTable === 'function') initTable(); }
        });
    }
}

// 確保全域點擊表格行會變色（支援首頁與彈窗）
document.addEventListener('click', function(e) {
    // 只要點擊的是 tr (不管是地圖表格還是快捷鍵表格)
    const tr = e.target.closest('tr');
    // 確保這個 tr 是在 tbody 裡面（避開標題列 th）
    if (tr && tr.closest('tbody')) {
        // 移除「該表格」內所有行的選取狀態
        const allRows = tr.closest('tbody').querySelectorAll('tr');
        allRows.forEach(row => row.classList.remove('selected-row'));    
        // 幫目前點擊行加上顏色
        tr.classList.add('selected-row');
    }
});

// ========【搜尋優化】 設定 - 點擊搜尋結果外自動隱藏 ========
document.addEventListener('click', (e) => {
    const searchBox = document.querySelector('.search-box');
    const dropdown = document.getElementById('search-results');
    if (dropdown && !searchBox.contains(e.target)) {
        dropdown.style.display = 'none';
    }
});

// ========【卡片統計】 設定 - 顯示模組總數 ========
function updateModCount() {
    // 取得所有模組卡片數量
    const count =
        document.querySelectorAll('.mod-card').length;
    // 取得顯示數量的元素
    const countElement =
        document.getElementById('mod-count');
    // 若元素存在
    if (countElement) {
        // 顯示卡片數量
        countElement.innerText = count;
    }
}

// ========【動態模組卡片】載入完成後套用舊版檔名換行與入場動畫 ========
const modCardObserver = 'IntersectionObserver' in window
    ? new IntersectionObserver(entries => {
        for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            entry.target.classList.add('is-visible');
            modCardObserver.unobserve(entry.target);
        }
    }, { threshold: 0.1, rootMargin: '100px 0px' })
    : null;
function initializeModCardUI(container) {
    if (!container) return;
    for (const link of container.querySelectorAll('.info-row a, .info-row span, .warning-content span')) {
        // 只處理純文字節點，避免改寫原本的巢狀標籤與連結。
        const textNodes = [...link.childNodes].filter(node => node.nodeType === Node.TEXT_NODE);
        for (const node of textNodes) {
            const original = node.nodeValue;
            if (!original || !/[_\.]/.test(original)) continue;
            const fragment = document.createDocumentFragment();
            const parts = original.split(/(?<=_)|(?<=\.)(?!\d)|(?=\.[a-z0-9]+$)/gi);
            for (let i = 0; i < parts.length; i++) {
                fragment.appendChild(document.createTextNode(parts[i]));
                if (i < parts.length - 1 && parts[i]) fragment.appendChild(document.createElement('wbr'));
            }
            node.replaceWith(fragment);
        }
    }
    for (const card of container.querySelectorAll('.mod-card')) {
        if (modCardObserver) modCardObserver.observe(card);
        else card.classList.add('is-visible');
    }
    updateModCount();
}
window.L1nGModCardUI = { initialize: initializeModCardUI };

// ========【搜尋欄】 設定 - 沿用既有搜尋結果，不更動搜尋演算法 ========
document.addEventListener('DOMContentLoaded', () => {
    const input = document.getElementById('mod-search');
    if (!input || !input.closest('.search-box')) return;
    const host = input.closest('.search-box');
    if (host.querySelector('.l1ng-search-clear')) return;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'l1ng-search-clear';
    button.setAttribute('aria-label', '清除搜尋');
    button.title = '清除搜尋';
    const sync = () => { button.hidden = !input.value; };
    button.addEventListener('click', () => {
        input.value = '';
        input.dispatchEvent(new Event('input', { bubbles:true }));
        searchMods();
        input.focus({ preventScroll:true });
    });
    input.addEventListener('input', sync);
    host.appendChild(button);
    sync();
});

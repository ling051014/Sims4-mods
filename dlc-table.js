// ===================================================
// ========【表格控制】 勾選反應 ========
// ===================================================
function ctrlCol(index) {
    // 取得表格元素
    const table = document.getElementById('map-master-table');
    // 如果表格不存在則跳出
    if (!table) return;

    // 取得表格內所有的行
    const allRows = table.rows;

    for (let i = 0; i < allRows.length; i++) {
        // 取得該行指定索引的儲存格
        const cell = allRows[i].cells[index];
        if (cell) {
            // 切換隱藏類別 (hide-item)
            cell.classList.toggle('hide-item');
        }
    }
}

// ===================================================
// ========【橫排控制】 下拉選單篩選 ========
// ===================================================
function ctrlRow() {
    // 取得下拉選單元素
    const select = document.getElementById('map-select');
    if (!select) return;

    // 取得選單當前的值
    const filter = select.value;
    // 取得所有標記為 .map-row 的行
    const rows = document.querySelectorAll('.map-row');

    rows.forEach(row => {
        // 判定：若值為 all 或 符合該行 data-map 屬性
        if (filter === 'all' || row.getAttribute('data-map') === filter) {
            // 符合則顯示 (移除隱藏類別)
            row.classList.remove('hide-item');
        }
        else {
            // 不符則隱藏 (加入隱藏類別)
            row.classList.add('hide-item');
        }
    });
}

// ===================================================
// ========【分類控制】 切換顯示狀態 ========
// ===================================================
function ctrlType(typeName) {
    // 取得所有該分類類別名稱的元素
    const elements = document.getElementsByClassName(typeName);

    for (let i = 0; i < elements.length; i++) {
        // 切換樣式顯示狀態
        if (elements[i].style.display === "none") {
            // 若隱藏則清除 display 屬性恢復顯示
            elements[i].style.display = "";
        }
        else {
            // 若顯示則設為 none 隱藏
            elements[i].style.display = "none";
        }
    }
}

// ===================================================
// ========【排序控制】 狀態與變數紀錄 ========
// ===================================================
let sortState = 0;              // 紀錄狀態：0=原始, 1=正序, 2=倒序
let currentSortCol = null;       // 紀錄當前點擊的欄位索引
let originalRows = [];          // 用於儲存初始 HTML 順序的備份陣列

// ===================================================
// ========【DLC排序核心解析器】 ========
// ===================================================
// 定義 DLC 類型的優先權順序
const DLC_ORDER = ['EP', 'GP', 'SP', 'FP'];

function parseDLC(text) {
    // 抓取文字中的英文類型 (如 EP, GP 等)
    const type = (text.match(/[A-Z]+/) || [''])[0];
    // 取得該類型在自定義順序陣列中的位置索引
    const typeIndex = DLC_ORDER.indexOf(type);

    // 抓取文字中的數字編號 (如 01, 82) 並轉為整數
    const num = parseInt((text.match(/\d+/) || ['0'])[0]);

    // 回傳解析後的類型、索引與數字
    return { type, typeIndex, num };
}

// ===================================================
// ========【1. 載入 DLC 表格】 ========
// ===================================================
function loadDLCTable(containerId) {
    // 取得外部 HTML 要插入的容器
    const container = document.getElementById(containerId);
    if (!container) return;

    // 抓取外部的 dlc-table.html
    fetch('dlc-table.html?v=20261212-dlc-shared-dropdown-r1', { cache: 'no-cache' })
        .then(res => res.text()) // 轉為文字格式
        .then(html => {
            // 寫入 HTML
            container.innerHTML = html;

            // 等待瀏覽器完成 DOM 渲染
            requestAnimationFrame(() => {
                const table = document.getElementById('map-master-table');
                if (!table) return;
                // 表格確定存在後執行初始化
                initTable();
            });
        })
        .catch(error => {
            console.error('DLC對照表載入失敗:', error);
            skillPlaceholder.innerHTML = '<span style="color:red;">表格載入失敗，請稍後再試。' + error.message + '</span>';
        });
}

// ===================================================
// ========【2. 初始化表格】 ========
// ===================================================
function initTable() {
    // 取得表格與內部的 tbody
    const table = document.getElementById('map-master-table');
    if (!table) return;

    const tbody = table.tBodies[0];
    if (!tbody) return;

    // 將 tbody 內的所有行轉為陣列並存入 originalRows
    originalRows = Array.from(tbody.rows);

    // 幫每一行加上 data-original-index 屬性紀錄原始位置
    originalRows.forEach((row, index) => {
        row.dataset.originalIndex = index;
    });

    initDLCDateMenu();
    initializeTableCopy(table);
    console.log("✔ DLC對照表初始化完成");
}

// ===================================================
// ========【發售日期顯示】 僅切換日期，不改動其他欄位 ========
// ===================================================
function switchDLCDateMode(mode) {
    if (mode !== 'tw' && mode !== 'ea') return;
    const table = document.getElementById('map-master-table');
    if (!table) return;

    for (const row of table.tBodies[0].rows) {
        const cell = row.cells[0];
        if (!cell) continue;
        if (!row.dataset.releaseTw) row.dataset.releaseTw = cell.textContent.trim();
        cell.textContent = mode === 'ea' ? row.dataset.releaseEa : row.dataset.releaseTw;
    }

    // 日期欄已排序時，只重新套用相同方向，不觸發排序狀態循環。
    if (currentSortCol === 0 && sortState !== 0) sortTable(0, true);
}

// ===================================================
// ========【DLC 日期自訂選單】 浮窗附加到 body，避免表格橫向捲動裁切 ========
// ===================================================
let dlcDateMenu = null;
let dlcDateTrigger = null;

function closeDLCDateMenu() {
    if (!dlcDateMenu) return;
    dlcDateMenu.hidden = true;
    if (dlcDateTrigger) dlcDateTrigger.setAttribute('aria-expanded', 'false');
}

function positionDLCDateMenu() {
    if (!dlcDateMenu || dlcDateMenu.hidden || !dlcDateTrigger) return;
    const rect = dlcDateTrigger.getBoundingClientRect();
    // 浮窗與觸發選單等寬，並隨視窗尺寸重新定位。
    const width = rect.width;
    dlcDateMenu.style.width = width + 'px';
    const left = Math.max(8, Math.min(rect.left, window.innerWidth - width - 8));
    const below = window.innerHeight - rect.bottom >= 100 || rect.top < 100;
    dlcDateMenu.style.left = left + 'px';
    dlcDateMenu.style.top = (below ? rect.bottom + 5 : rect.top - dlcDateMenu.offsetHeight - 5) + 'px';
}

function toggleDLCDateMenu(trigger) {
    if (!dlcDateMenu) return;
    if (dlcDateTrigger === trigger && !dlcDateMenu.hidden) {
        closeDLCDateMenu();
        return;
    }
    dlcDateTrigger = trigger;
    dlcDateMenu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    positionDLCDateMenu();
}

function initDLCDateMenu() {
    const table = document.getElementById('map-master-table');
    const trigger = table?.querySelector('.dlc-date-mode-trigger');
    if (!trigger) return;

    if (dlcDateMenu) dlcDateMenu.remove();
    dlcDateTrigger = trigger;
    const panel = document.createElement('div');
    panel.className = 'dlc-date-mode-panel';
    panel.setAttribute('role', 'listbox');
    panel.setAttribute('aria-label', '發售日期顯示基準');
    panel.hidden = true;

    for (const [value, label] of [['tw', '台灣'], ['ea', 'EA']]) {
        const option = document.createElement('button');
        option.type = 'button';
        option.className = 'dlc-date-mode-option';
        option.dataset.value = value;
        option.setAttribute('role', 'option');
        option.setAttribute('aria-selected', String(value === 'tw'));
        option.textContent = label;
        option.addEventListener('click', () => {
            switchDLCDateMode(value);
            trigger.querySelector('.dlc-date-mode-label').textContent = label;
            trigger.setAttribute('aria-label', '發售日期基準：' + label);
            for (const item of panel.querySelectorAll('.dlc-date-mode-option')) {
                item.setAttribute('aria-selected', String(item.dataset.value === value));
            }
            closeDLCDateMenu();
            trigger.focus({preventScroll: true});
        });
        panel.appendChild(option);
    }
    document.body.appendChild(panel);
    dlcDateMenu = panel;
    trigger.addEventListener('keydown', event => {
        if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
            event.preventDefault();
            event.stopPropagation();
            if (panel.hidden) toggleDLCDateMenu(trigger);
            panel.querySelector('[aria-selected="true"]')?.focus();
        }
    });
    panel.addEventListener('keydown', event => {
        const options = Array.from(panel.querySelectorAll('.dlc-date-mode-option'));
        const index = options.indexOf(document.activeElement);
        if (event.key === 'Escape') {
            event.preventDefault();
            closeDLCDateMenu();
            trigger.focus({preventScroll: true});
        } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
            event.preventDefault();
            options[(index + (event.key === 'ArrowDown' ? 1 : options.length - 1)) % options.length]?.focus();
        }
    });
}

document.addEventListener('pointerdown', event => {
    if (dlcDateMenu && !dlcDateMenu.hidden && !dlcDateMenu.contains(event.target) && !dlcDateTrigger?.contains(event.target)) closeDLCDateMenu();
});
document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && dlcDateMenu && !dlcDateMenu.hidden) {
        closeDLCDateMenu();
        dlcDateTrigger?.focus({preventScroll: true});
    }
});
document.addEventListener('scroll', positionDLCDateMenu, {capture: true, passive: true});
window.addEventListener('resize', positionDLCDateMenu);

// ===================================================
// ========【3. 排序核心功能】 ========
// ===================================================
function sortTable(colIndex, preserveState = false) {
    const table = document.getElementById('map-master-table');
    if (!table) return;

    const tbody = table.tBodies[0];
    if (!tbody) return;

    // 取得被點擊的表頭 (th) 元素
    const th = table.querySelectorAll('th')[colIndex];

    // 切換排序狀態邏輯
    if (!preserveState && currentSortCol !== colIndex) {
        // 若點擊新欄位，重置為正序
        currentSortCol = colIndex;
        sortState = 1;
    }
    else if (!preserveState) {
        // 若點擊同欄位，在 0, 1, 2 之間循環
        sortState = (sortState + 1) % 3;
    }

    // 複製原始陣列準備排序
    let rows = [...originalRows];

    // 防禦性判斷
    if (!tbody || !rows || !rows.length) {
        console.warn("表格尚未就緒，取消排序");
        return; 
    }
    
    if (sortState === 0) {
        // 回歸原始順序
        rows = [...originalRows];
    }
    else {
        // 執行排序邏輯
        rows.sort((a, b) => {
            let result = 0;

            // 欄位索引 0：發行日期
            if (colIndex === 0) {
                const parseDate = (text) => {
                    const m = text.trim().match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
                    if (!m) return 0;
                    return new Date(m[1], m[2] - 1, m[3]).getTime();
                };

                const aTime = parseDate(a.cells[0]?.innerText || '');
                const bTime = parseDate(b.cells[0]?.innerText || '');

                // 先依日期排序
                result = (sortState === 1) ? aTime - bTime : bTime - aTime;

                // 若日期相同，依 DLC 序號排序
                if (result === 0) {
                    const aDlc = parseDLC(a.cells[1]?.innerText || '');
                    const bDlc = parseDLC(b.cells[1]?.innerText || '');
                    result = (sortState === 1)
                        ? aDlc.num - bDlc.num
                        : bDlc.num - aDlc.num;
                }
            }

            // 欄位索引 1：DLC 序號
            else if (colIndex === 1) {
                const aText = a.cells[1]?.innerText.trim() || '';
                const bText = b.cells[1]?.innerText.trim() || '';

                const aDlc = parseDLC(aText);
                const bDlc = parseDLC(bText);

                // DLC 類型優先
                if (aDlc.typeIndex !== bDlc.typeIndex) {
                    result = (sortState === 1) ? aDlc.typeIndex - bDlc.typeIndex : bDlc.typeIndex - aDlc.typeIndex;
                }
                else {
                    // DLC 編號排序
                    result = (sortState === 1) ? aDlc.num - bDlc.num : bDlc.num - aDlc.num;
                }
            }

            // 其餘欄位：地圖 / 職業 / 種族 / 一般文字 / ★ / -
            else {
                const aText = a.cells[colIndex].innerText.trim();
                const bText = b.cells[colIndex].innerText.trim();
                const aDlc = parseDLC(a.cells[1]?.innerText || '');
                const bDlc = parseDLC(b.cells[1]?.innerText || '');

                // 1. 定義權重 (數字越小越靠前)
                const getWeight = (text) => {
                    if (text.includes('★')) return 1; // 星星最優先
                    if (text === '-') return 3;       // 減號最後
                    return 2;                        // 一般文字在中間
                };

                const weightA = getWeight(aText);
                const weightB = getWeight(bText);

                // ======== 【第一步：比權重】 ========
                if (weightA !== weightB) {
                    result = (sortState === 1) ? weightA - weightB : weightB - weightA;
                } 
                // ======== 【第二步：權重一樣 (例如兩邊都是星星，或兩邊都是普通文字)】 ========
                else {
                    // 比 DLC 類型
                    if (aDlc.typeIndex !== bDlc.typeIndex) {
                        result = (sortState === 1) ? aDlc.typeIndex - bDlc.typeIndex : bDlc.typeIndex - aDlc.typeIndex;
                    } 
                    // 比 DLC 編號
                    else if (aDlc.num !== bDlc.num) {
                        result = (sortState === 1) ? aDlc.num - bDlc.num : bDlc.num - aDlc.num;
                    }
                    // ======== 【第三步：DLC 也一樣，比文字】 ========
                    else {
                        result = (sortState === 1)
                            ? aText.localeCompare(bText, 'zh-Hant')
                            : bText.localeCompare(aText, 'zh-Hant');
                    }
                }
            }

            // 若排序結果相同，則依原始索引排列確保穩定排序
            return result !== 0
                ? result
                : Number(a.dataset.originalIndex) - Number(b.dataset.originalIndex);
        });
    }
    
    // ===================================================
    // ========【套用排序結果】 不鎖定表格高度，避免重複排序時擠壓版面 ========
    // ===================================================
    // 直接移動既有資料列，不清空 tbody；保留原有儲存格與圖片節點。
    // 表格維持原生列高計算，避免重建全部列時觸發不必要的佈局重算。
    tbody.append(...rows);

    // ===================================================
    // ========【更新排序箭頭樣式】 ========
    // ===================================================

    // 移除所有排序樣式
    table.querySelectorAll('th').forEach(t => {
        t.classList.remove('asc', 'desc');
    });

    // 正序給向下箭頭 ▼
    if (sortState === 1) {
        th.classList.add('desc');
    }
    // 倒序給向上箭頭 ▲
    else if (sortState === 2) {
        th.classList.add('asc');
    }
}

// ===================================================
// ========【點擊行選取】 ========
// ===================================================
document.addEventListener('click', function (e) {
    // 取得點擊目標向上尋找最近的 tr
    const tr = e.target.closest('tr');

    // 確保點擊的是 tbody 內部的行
    if (tr && tr.closest('tbody')) {
        const table = tr.closest('table');
        // 移除同表格內所有行的選取類別
        table.querySelectorAll('tr').forEach(row =>
            row.classList.remove('selected-row')
        );
        // 為當前點擊行加上選取類別
        tr.classList.add('selected-row');
    }
});

// ===================================================
// ========【頁面啟動】 ========
// ===================================================
window.addEventListener('DOMContentLoaded', () => {
    // 呼叫載入 DLC 表格函式
    loadDLCTable('home-table-placeholder');
});

// ===================================================
// ========【表格右鍵複製】 DLC 與密技的共用選單 ========
// ===================================================
(() => {
    const tableSelector = '#map-master-table, .hotkey-table[data-copy-table="cheat"]';
    let menu = null;
    let activeCell = null;
    let closeTimer = null;

    // 地圖欄位的星號與括號只供表格顯示，複製時移除。
    function getOptions(cell) {
        if (!cell || cell.tagName !== 'TD') return [];
        const table = cell.closest(tableSelector);
        if (!table) return [];
        const text = cell.textContent.trim().replace(/\s+/g, ' ');
        if (!text || text === '-') return [];

        if (table.id === 'map-master-table') {
            if (cell.cellIndex === 3) return [['複製DLC英文名字', text]];
            if (cell.cellIndex === 5) {
                const name = text.match(/^\s*★?\s*(.*?)\s*\(([^()]+)\)\s*$/);
                if (name) return [['複製地圖英文', name[2].trim()], ['複製地圖中文', name[1].trim()]];
            }
        } else if (cell.cellIndex === 1) {
            return [['複製密技', text]];
        }
        return [];
    }

    // 初始化可複製欄位的懸停提示，排序及篩選不改變欄位索引。
    window.initializeTableCopy = function (table) {
        for (const cell of table.querySelectorAll('tbody td')) {
            if (getOptions(cell).length) cell.dataset.tableCopy = 'true';
        }
    };

    function closeMenu() {
        if (closeTimer) clearTimeout(closeTimer);
        closeTimer = null;
        menu?.remove();
        menu = null;
        activeCell?.classList.remove('table-copy-active');
        activeCell = null;
    }

    // 使用瀏覽器剪貼簿，權限不足時沿用既有的相容複製方式。
    async function copyValue(value) {
        try {
            if (navigator.clipboard?.writeText) {
                await navigator.clipboard.writeText(value);
                return true;
            }
        } catch (_) {}

        const textarea = document.createElement('textarea');
        textarea.value = value;
        textarea.setAttribute('readonly', '');
        textarea.style.cssText = 'position:fixed;left:-9999px;top:0;opacity:0;';
        (menu?.closest('dialog[open]') || document.body).appendChild(textarea);
        textarea.select();
        let copied = false;
        try { copied = document.execCommand('copy'); } catch (_) {}
        textarea.remove();
        return copied;
    }

    document.addEventListener('contextmenu', event => {
        const table = event.target.closest(tableSelector);
        if (!table) {
            closeMenu();
            return;
        }
        // 表格內禁止瀏覽器原生右鍵選單，只有指定文字欄位提供複製功能。
        event.preventDefault();
        closeMenu();
        const cell = event.target.closest('td');
        const options = getOptions(cell);
        if (!options.length) return;

        closeDLCDateMenu();
        activeCell = cell;
        cell.classList.add('table-copy-active');
        const panel = document.createElement('div');
        panel.className = 'table-copy-menu';
        panel.setAttribute('role', 'menu');
        panel.setAttribute('aria-label', '複製選單');

        for (const [label, value] of options) {
            const button = document.createElement('button');
            button.type = 'button';
            button.className = 'table-copy-option';
            button.setAttribute('role', 'menuitem');
            button.textContent = label;
            button.addEventListener('click', async () => {
                for (const option of panel.querySelectorAll('button')) option.disabled = true;
                const copied = await copyValue(value);
                if (menu !== panel) return;
                button.textContent = copied ? '已複製！' : '複製失敗';
                closeTimer = setTimeout(closeMenu, 650);
            });
            panel.appendChild(button);
        }

        // 放在目前的對話框內或頁面頂層，避免表格及捲軸裁切。
        (table.closest('dialog[open]') || document.body).appendChild(panel);
        menu = panel;
        const rect = cell.getBoundingClientRect();
        const x = event.clientX || rect.left;
        const y = event.clientY || rect.bottom;
        panel.style.left = Math.max(8, Math.min(x, innerWidth - panel.offsetWidth - 8)) + 'px';
        panel.style.top = Math.max(8, Math.min(y, innerHeight - panel.offsetHeight - 8)) + 'px';
        panel.querySelector('button')?.focus({preventScroll: true});
    });
    document.addEventListener('pointerdown', event => {
        if (menu && !menu.contains(event.target)) closeMenu();
    });
    document.addEventListener('keydown', event => {
        if (!menu) return;
        if (event.key === 'Escape') {
            event.preventDefault();
            closeMenu();
        } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
            event.preventDefault();
            const items = [...menu.querySelectorAll('button:not([disabled])')];
            const index = items.indexOf(document.activeElement);
            if (items.length) items[(index + (event.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length].focus();
        }
    });
    document.addEventListener('scroll', closeMenu, {capture: true, passive: true});
    window.addEventListener('resize', closeMenu);
    for (const table of document.querySelectorAll('.hotkey-table[data-copy-table="cheat"]')) {
        window.initializeTableCopy(table);
    }
})();

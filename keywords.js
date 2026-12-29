// ========【關鍵字複製圖示】 SVG 筆劃與提取器頁面一致 ========
const keywordAttr = (value) => String(value ?? '').replace(/[&<>"']/g, char =>
    ({ '&':'&amp;', '<':'&lt;', '>':'&gt;', '"':'&quot;', "'":'&#39;' }[char])
);

// ===================================================
// ========【關鍵字對照表】 載入外部資料模組 ========
// ===================================================
async function loadKeywords(placeholderId, categoryList) {
    // 【獲取容器】取得對應頁面元素
    const placeholder = document.getElementById(placeholderId);
    if (!placeholder) return;

    // 【遠端讀取】開始異步抓取資料
    fetch(`keywords.json?t=${new Date().getTime()}`)
        // 【狀態檢查】檢查回應是否成功
        .then(res => {
            if (!res.ok) throw new Error('讀取資料失敗');
            return res.json();
        })
        // 【資料處理】生成並插入 HTML 結構
        .then(allData => {
            // 【產生架構】定義主包裝容器
            let html = `
            <div class="keyword-side-wrapper">
                <button type="button" class="keyword-side-tab" aria-expanded="false" aria-controls="${placeholderId}-keyword-categories">關鍵字</button>
                <div class="keyword-cat-list" id="${placeholderId}-keyword-categories">
            `;

            // 【迴圈生成】依照類別建立膠囊
            categoryList.forEach((catName, index) => {
                // 【篩選資料】取出當前分類內容
                const list = allData.filter(i => i.cat === catName);
                
                // 【建立膠囊】注入階梯延遲變數
                html += `
                <div class="keyword-cat" style="--delay: ${index * 0.08}s">
                    <button type="button" class="keyword-cat-trigger" aria-expanded="false" aria-controls="${placeholderId}-keyword-cat-${index}">${catName}</button>
                    <div class="keyword-cat-content" id="${placeholderId}-keyword-cat-${index}">
                        <table class="keyword-table">
                            ${list.map(i => `
                                <tr>
                                    <td class="keyword-zh">${i.zh}</td>
                                    <td class="keyword-en">${i.en}</td>
                                    <td class="keyword-copy">
                                        <button type="button" class="copy-btn" data-copy="${keywordAttr(i.en)}" title="點擊複製" aria-label="複製 ${keywordAttr(i.en)}">${window.L1nGCopyUI.icon()}</button>
                                    </td>
                                </tr>
                            `).join('')}
                        </table>
                    </div>
                </div>`;
            });

            // 【封裝結尾】完成所有節點生成
            html += `</div></div>`;
            placeholder.innerHTML = html;

            // 【共用展開狀態】滑鼠懸停、觸控與鍵盤共用同一組分類狀態
            const wrapper = placeholder.querySelector('.keyword-side-wrapper');
            const tab = wrapper.querySelector('.keyword-side-tab');
            const list = wrapper.querySelector('.keyword-cat-list');
            const cats = Array.from(wrapper.querySelectorAll('.keyword-cat'));
            const isMouse = event => event.pointerType === 'mouse';
            const canHover = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');
            let lastPointerType = '';
            const setActive = selected => {
                wrapper.classList.toggle('cat-selected', Boolean(selected));
                cats.forEach(cat => {
                    const active = cat === selected;
                    cat.classList.toggle('active', active);
                    cat.querySelector('.keyword-cat-trigger').setAttribute('aria-expanded', String(active));
                    cat.querySelector('.keyword-cat-content').inert = !active;
                });
            };
            const setOpen = open => {
                wrapper.classList.toggle('is-open', open);
                tab.setAttribute('aria-expanded', String(open));
                list.inert = !open;
                if (!open) setActive(null);
            };

            // 【主標籤】桌機維持懸停，觸控／鍵盤按下切換
            wrapper.addEventListener('pointerdown', event => { lastPointerType = event.pointerType; });
            const clickCanToggle = event => event.detail === 0 ||
                (event.pointerType || lastPointerType) === 'touch' ||
                (!(event.pointerType || lastPointerType) && !canHover.matches);
            tab.addEventListener('click', event => {
                if (clickCanToggle(event)) setOpen(!wrapper.classList.contains('is-open'));
            });
            const openFromMouse = event => {
                if (isMouse(event) && !wrapper.classList.contains('is-open')) setOpen(true);
            };
            tab.addEventListener('pointerenter', openFromMouse);
            tab.addEventListener('pointermove', openFromMouse);
            wrapper.addEventListener('pointerleave', event => {
                if (isMouse(event)) setOpen(false);
            });

            // 【分類膠囊】桌機懸停互斥，手機同分類再次點擊收合
            cats.forEach(cat => {
                const trigger = cat.querySelector('.keyword-cat-trigger');
                cat.addEventListener('pointerenter', event => {
                    if (isMouse(event)) {
                        setOpen(true);
                        setActive(cat);
                    }
                });
                trigger.addEventListener('click', event => {
                    if (clickCanToggle(event)) {
                        setOpen(true);
                        setActive(cat.classList.contains('active') ? null : cat);
                    }
                });
            });

            // 【收合】外部點擊或 Esc 皆關閉，複製按鈕在面板內不觸發關閉
            document.addEventListener('pointerdown', event => {
                if (!wrapper.contains(event.target)) setOpen(false);
            });
            wrapper.addEventListener('keydown', event => {
                if (event.key === 'Escape') {
                    setOpen(false);
                    tab.focus();
                }
            });
            canHover.addEventListener('change', () => setOpen(false));
            setOpen(false);
        })
        
        // 【異常捕獲】處理錯誤提示顯示
        .catch(error => {
            console.error('關鍵字對照表載入失敗:', error);
            placeholder.innerHTML = '<span style="color:red;">關鍵字對照表載入失敗，請稍後再試。' + error.message + '</span>';
        });
}


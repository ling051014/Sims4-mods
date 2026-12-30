// 共用模組收藏庫：由瀏覽器直接載入根目錄 JSON，分類頁與首頁使用同一套卡片結構。
(() => {
    const slugs = Object.freeze([
        'prep-mods', 'cheat-mods', 'ui-mods', 'world-mods',
        'default-mods', 'nsfw-mods', 'social-mods', 'build-buy',
        'cas', 'slider', 'pose-mods', 'other'
    ]);
    const catalog = new Map();
    const allowedTags = new Set([
        'a', 'b', 'br', 'button', 'details', 'div', 'em', 'i', 'del',
        'img', 'input', 'label', 'p', 'small', 'span', 'strong', 'summary',
        'svg', 'path', 'video', 'source', 'wbr', 'hr', 'code', 'kbd', 'ul', 'li', 'ol'
    ]);
    const allowedAttrs = new Set([
        'href', 'target', 'src', 'class', 'autoplay', 'muted', 'loop', 'playsinline',
        'width', 'height', 'style', 'type', 'data-tooltip-id', 'id', 'role',
        'aria-label', 'onclick'
    ]);
    const allowedHandlers = new Set(['toggleMute(this)', 'openDLCDialog()']);
    const escapeAttr = value => String(value).replace(/&/g, '&amp;')
        .replace(/"/g, '&quot;').replace(/</g, '&lt;');
    const keyOf = slug => slug.replace(/-mods$/, '').replace(/-/g, '').toUpperCase();

    function rich(nodes) {
        if (!Array.isArray(nodes)) throw new Error('無效的模組富文字欄位');
        return nodes.map(node => {
            if (typeof node === 'string') return node;
            if (!node || typeof node !== 'object') throw new Error('無效的模組文字節點');
            if (Object.hasOwn(node, 'comment')) return '<!--' + node.comment + '-->';
            if (Object.hasOwn(node, 'close')) return '</' + node.close + '>';
            if (!allowedTags.has(node.tag)) throw new Error('未支援的模組標籤：' + node.tag);
            const attrs = Object.entries(node.attrs || {}).map(([name, value]) => {
                if (!allowedAttrs.has(name)) throw new Error('未支援的模組屬性：' + name);
                if (name === 'onclick' && !allowedHandlers.has(value))
                    throw new Error('未支援的模組操作');
                return value === null ? ' ' + name : ' ' + name + '="' + escapeAttr(String(value).replace(/&amp;/g, '&')) + '"';
            }).join('');
            return '<' + node.tag + attrs + '>' +
                (node.children ? rich(node.children) + '</' + node.tag + '>' : '');
        }).join('');
    }

    function checkData(data, slug) {
        if (data.schemaVersion !== 2 || data.category !== slug ||
            data.sourceFile !== slug + '.html' || !Array.isArray(data.mods))
            throw new Error(slug + '.json 資料結構不正確');
        const ids = new Set(), orders = new Set();
        for (const mod of data.mods) {
            if (!/^[a-z0-9-]+$/.test(mod.id) || ids.has(mod.id) ||
                !Number.isInteger(mod.order) || orders.has(mod.order) ||
                !Array.isArray(mod.preview) || !Array.isArray(mod.title) ||
                !Array.isArray(mod.byline) || !Array.isArray(mod.fields))
                throw new Error(slug + '.json 含不完整或重複卡片');
            ids.add(mod.id); orders.add(mod.order);
        }
        return data;
    }

    async function loadCategory(slug) {
        // 未確認年齡前，不請求成人分類的原始 JSON。
        if (slug === 'nsfw-mods' && !window.L1nGModAge?.isAdult())
            throw new Error('請先確認年齡');
        if (!slugs.includes(slug)) throw new Error('無效的模組分類：' + slug);
        if (!catalog.has(slug)) {
            const task = fetch(slug + '.json?v=20261230-layout-r5').then(response => {
                if (!response.ok) throw new Error(slug + '.json HTTP ' + response.status);
                return response.json();
            }).then(data => checkData(data, slug)).catch(error => {
                catalog.delete(slug); // 網路錯誤可以重新載入
                throw error;
            });
            catalog.set(slug, task);
        }
        return catalog.get(slug);
    }

    // ========【成人模組】 設定 - 只載入公開標題、作者與欄位名稱 ========
    let lockedMetadataTask = null;
    const fallbackLockedMetadata = Object.freeze([{
        id: 'restricted', order: 1, title: '18+ 模組', byline: '',
        sortAuthor: '', fields: [], notes: []
    }]);

    async function loadLockedMetadata() {
        if (!lockedMetadataTask) {
            lockedMetadataTask = fetch('mod-catalog-index.json?v=20261225-catalog-r4')
                .then(response => {
                    if (!response.ok) throw new Error('模組索引載入失敗');
                    return response.json();
                })
                .then(data => {
                    const cards = data.restricted?.['nsfw-mods']?.cards;
                    const validMask = list => Array.isArray(list) && list.every(n => Number.isInteger(n) && n >= 3 && n <= 80);
                    if (data.schemaVersion !== 2 || !Array.isArray(cards) ||
                        cards.some(card => !/^[a-z0-9-]+$/.test(card.id) ||
                            !Number.isInteger(card.order) || typeof card.title !== 'string' ||
                            typeof card.byline !== 'string' || typeof card.sortAuthor !== 'string' ||
                            !Array.isArray(card.fields) || !validMask(card.notes) ||
                            card.fields.some(field => typeof field.label !== 'string' || !validMask(field.mask))))
                        throw new Error('成人模組索引資料不正確');
                    return cards;
                })
                .catch(error => {
                    console.error('成人模組索引載入失敗', error);
                    lockedMetadataTask = null;
                    return fallbackLockedMetadata;
                });
        }
        return lockedMetadataTask;
    }

    // 只輸出安全文字與占位遮罩，不建立原始連結、圖片或模組內容。
    function renderLockedCards(metadata, showCategory = false) {
        const fragment = document.createDocumentFragment();
        const textWithBreaks = value => escapeAttr(value).replace(/\n/g, '<br>');
        const mask = lengths => (lengths.length ? lengths : [12]).map(length =>
            '<span class="mod-lock-value" role="img" aria-label="資訊已鎖定">' +
            '•'.repeat(Math.ceil(length * 0.65)) + '</span>').join('<br>');

        for (const mod of [...metadata].sort((a, b) => a.order - b.order)) {
            const template = document.createElement('template');
            template.innerHTML = `
                <div class="mod-card mod-card--locked" id="mod-${escapeAttr(mod.id)}" data-category="NSFW" data-locked="true" data-sort-author="${escapeAttr(mod.sortAuthor)}">
                    ${showCategory ? '<button type="button" class="mod-category-label" aria-pressed="false" aria-label="篩選 NSFW 分類">NSFW</button>' : ''}
                    <button type="button" class="preview-img mod-lock-preview" data-unlock-age aria-label="確認年齡並解鎖 18+ 模組">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3"/></svg>
                        <span>點擊確認年齡</span>
                    </button>
                    <div class="content">
                        <h2 class="mod-header">${textWithBreaks(mod.title)}</h2>
                        <div class="author">${textWithBreaks(mod.byline)}</div>
                        <div class="details">
                            ${mod.fields.map(field => '<div class="info-row"><strong>' +
                                escapeAttr(field.label) + '</strong>' + mask(field.mask) + '</div>').join('')}
                        </div>
                        ${mod.notes.length ? '<div class="tips">' + mask(mod.notes) + '</div>' : ''}
                    </div>
                </div>`;
            fragment.appendChild(template.content.firstElementChild);
        }
        return fragment;
    }

    // ========【模組卡片】 設定 - 缺少預覽圖時，保留同一預覽區塊 ========
    function preparePreview(preview) {
        if (!preview) return;
        const media = [...preview.querySelectorAll('img, video')];
        const failed = new Set();
        const valid = src => typeof src === 'string' && src.trim() !== '' &&
            !/(?:^|\/)\.[^/?#]+(?:[?#].*)?$/.test(src.trim());
        const showMissing = () => {
            preview.classList.add('preview-img-missing');
            const message = document.createElement('span');
            message.textContent = '預覽圖待補';
            preview.replaceChildren(message);
        };
        const markFailed = item => {
            failed.add(item);
            if (failed.size === media.length) showMissing();
            else item.hidden = true;
        };
        if (!media.length) {
            showMissing();
            return;
        }
        for (const item of media) {
            const sources = item.tagName === 'VIDEO' ? [...item.querySelectorAll('source')] : [];
            const usable = valid(item.getAttribute('src')) || sources.some(node => valid(node.getAttribute('src')));
            if (!usable) {
                markFailed(item);
                continue;
            }
            item.addEventListener('error', () => markFailed(item), { once: true });
            if (sources.length) {
                const failedSources = new Set();
                for (const source of sources) source.addEventListener('error', () => {
                    failedSources.add(source);
                    if (failedSources.size === sources.length && !valid(item.getAttribute('src'))) markFailed(item);
                }, { once: true });
            }
        }
    }

    // 共用既有檔名換行規則：在底線、非版本數字的句點及副檔名前放置 wbr。
    // 卡片欄位、連結和無連結檔名共用；不變更檔名文字或手動換行。
    function prepareFileWrapping(card) {
        const selectors = '.info-row a, .info-row span, .info-row code, .tips code, .tips a, .warning-content span, .tips, .warning-content';
        const targets = new Set(card.querySelectorAll(selectors));
        // 無連結、無 span/code 包裝的實際欄位文字也適用。
        for (const row of card.querySelectorAll('.info-row')) targets.add(row);
        for (const target of targets) {
            const textNodes = [...target.childNodes].filter(node => node.nodeType === Node.TEXT_NODE);
            for (const node of textNodes) {
                const original = node.nodeValue;
                if (!original || !/[_\.]/.test(original) || /^\s*v?\d+(?:\.\d+)+\s*$/i.test(original)) continue;
                // 註解中未以 code 包住的舊檔名，僅處理檔名前綴，不碰說明文字。
                let filename = original, suffix = '';
                if (target.matches('.tips, .warning-content')) {
                    const match = original.match(/^(\s*[!\[\(A-Za-z0-9][^\n]*?)(\s+➜.*|\s*)$/s);
                    if (!match || !/[_\.]|\.(?:package|zip|rar|ts4script)\b/i.test(match[1])) continue;
                    filename = match[1]; suffix = match[2];
                }
                // 最後一個句點跟副檔名是單一排版單位；尾端空白不參與檔名判斷。
                const trailing = filename.match(/\s*$/)[0];
                filename = filename.slice(0, filename.length - trailing.length);
                const extension = filename.match(/\.[a-z0-9]+$/i)?.[0] || '';
                const stem = extension ? filename.slice(0, -extension.length) : filename;
                const parts = stem.split(/(?<=_)|(?<=\.)(?!\d)/gi);
                const fragment = document.createDocumentFragment();
                for (let i = 0; i < parts.length; i++) {
                    fragment.appendChild(document.createTextNode(parts[i]));
                    if (i < parts.length - 1 && parts[i]) fragment.appendChild(document.createElement('wbr'));
                }
                if (extension) {
                    if (stem) fragment.appendChild(document.createElement('wbr'));
                    const ending = document.createElement('span');
                    ending.className = 'file-extension';
                    ending.textContent = extension;
                    fragment.appendChild(ending);
                }
                if (trailing || suffix) fragment.appendChild(document.createTextNode(trailing + suffix));
                node.replaceWith(fragment);
            }
        }
    }

    function createCard(mod, slug, showCategory = false) {
        const layout = mod.layout || {};
        const noteTag = layout.notesTag || 'div';
        if (!['p', 'div'].includes(noteTag)) throw new Error('無效的模組備註位置');
        const notes = mod.notes
            ? '<' + noteTag + ' class="tips">' + rich(mod.notes) + '</' + noteTag + '>'
            : '';
        const category = keyOf(slug);
        const author = escapeAttr(mod.authors?.[0]?.name || '');
        const style = layout.previewStyle ? ' style="' + escapeAttr(layout.previewStyle) + '"' : '';
        const rows = [
            '<div class="mod-card" id="mod-' + mod.id + '" data-sort-author="' + author + '"' +
                (showCategory ? ' data-category="' + category + '"' : '') + '>'
        ];
        if (showCategory) rows.push(
            '<button type="button" class="mod-category-label" aria-pressed="false" ' +
            'aria-label="篩選 ' + category + ' 分類">' + category + '</button>'
        );
        rows.push(
            '<div class="preview-img"' + style + '>' + rich(mod.preview) + '</div>',
            '<div class="content">',
            '<h2 class="mod-header">' + rich(mod.title) + '</h2>',
            '<div class="author">' + rich(mod.byline) + '</div>',
            '<div class="details">'
        );
        for (const field of mod.fields)
            rows.push('<div class="info-row' + (field.label.startsWith('模組主體') ? ' mod-primary-file' : '') + '"><strong>' + field.label + '</strong>' +
                rich(field.value) + '</div>');
        rows.push('</div>');
        if (!layout.notesOutside && notes) rows.push(notes);
        rows.push('</div>');
        if (layout.notesOutside && notes) rows.push(notes);
        rows.push('</div>');
        const template = document.createElement('template');
        template.innerHTML = rows.join('');
        const card = template.content.firstElementChild;
        if (!card || !card.classList.contains('mod-card'))
            throw new Error('模組卡片建立失敗：' + mod.id);
        for (const image of card.querySelectorAll('img')) {
            image.loading = 'lazy';
            image.decoding = 'async';
        }
        for (const video of card.querySelectorAll('video')) video.preload = 'none';
        preparePreview(card.querySelector('.preview-img'));
        prepareFileWrapping(card);
        window.L1nGCopyUI.prepareCard(card);
        return card;
    }

    function renderCategory(data, slug, showCategory = false) {
        const fragment = document.createDocumentFragment();
        for (const mod of [...data.mods].sort((a, b) => a.order - b.order))
            fragment.appendChild(createCard(mod, slug, showCategory));
        return fragment;
    }

    async function loadMany(list, onProgress) {
        const selected = list || slugs;
        let done = 0;
        // 一次請求多個分類，瀏覽器 HTTP 快取與此 Map 都可重複使用結果。
        return Promise.all(selected.map(async slug => {
            const data = await loadCategory(slug);
            done++;
            if (typeof onProgress === 'function') onProgress(done, selected.length);
            return { slug, data };
        }));
    }

    async function mountCategory(container, slug) {
        if (!container || container.dataset.catalogStatus === 'ready') return;
        if (container.dataset.catalogStatus === 'loading') return;
        container.dataset.catalogStatus = 'loading';
        const loading = window.L1nGSkeleton?.start(container, 'cards', 6);
        try {
            const data = await loadCategory(slug);
            if (data.mods.length === 0) {
                if (loading) loading.empty('目前沒有模組');
                else container.textContent = '目前沒有模組';
            } else {
                const cards = renderCategory(data, slug);
                if (loading) loading.ready(cards);
                else container.replaceChildren(cards);
                window.L1nGModCardUI?.initialize(container);
                const sorting = window.L1nGModSort?.bind(document.getElementById('mod-sort'), container);
                sorting?.sort();
                if (document.getElementById('mod-search')?.value && typeof window.searchMods === 'function')
                    window.searchMods();
            }
            container.dataset.catalogStatus = 'ready';
            window.L1nGSkeleton?.ready();
        } catch (error) {
            console.error('分類模組載入失敗', slug, error);
            if (loading) loading.fail('目前無法載入模組，請重新整理後再試。');
            else container.textContent = '目前無法載入模組，請重新整理後再試。';
            container.dataset.catalogStatus = 'error';
            window.L1nGSkeleton?.ready();
        }
    }

    // 首頁不載入分類頁的 script.js，這兩項卡片操作仍須可用。
    if (typeof window.toggleMute !== 'function') {
        window.toggleMute = function (button) {
            const video = button?.closest('.preview-img')?.querySelector('video');
            if (!video) return;
            video.muted = !video.muted;
            button.textContent = video.muted ? '🔇' : '🔊';
        };
    }
    if (typeof window.openDLCDialog !== 'function') {
        let location = null;
        window.openDLCDialog = function () {
            let dialog = document.getElementById('dlc-dialog');
            if (!dialog) {
                dialog = document.createElement('dialog');
                dialog.id = 'dlc-dialog';
                dialog.className = 'dlc-modal';
                dialog.innerHTML = '<div class="modal-header">' +
                    '<span>🔍 地圖中英文對照查詢</span>' +
                    '<button class="close-btn" type="button" aria-label="關閉">×</button>' +
                    '</div><div class="modal-body" id="modal-content-placeholder"></div>';
                dialog.querySelector('.close-btn').addEventListener('click', () => dialog.close());
                dialog.addEventListener('close', () => {
                    const existing = document.getElementById('home-table-placeholder');
                    if (location && existing) location.replaceWith(existing);
                    location = null;
                });
                document.body.appendChild(dialog);
            }
            const existing = document.getElementById('home-table-placeholder');
            const content = dialog.querySelector('#modal-content-placeholder');
            if (existing && content && !location) {
                location = document.createComment('DLC table location');
                existing.replaceWith(location);
                content.appendChild(existing);
            }
            if (!dialog.open) dialog.showModal();
        };
    }

    window.L1nGModCatalog = Object.freeze({
        slugs, keyOf, loadCategory, loadMany, createCard, renderCategory, mountCategory,
        loadLockedMetadata, renderLockedCards
    });
    function initializePage() {
        const container = document.querySelector('.mod-list-page .mod-container[data-catalog-category]');
        if (!container) return;
        // 成人分類須先經原本的 enterPage() 驗證，不可提早取得 JSON。
        if (container.dataset.catalogCategory !== 'nsfw-mods')
            void mountCategory(container, container.dataset.catalogCategory);
    }
    if (document.readyState === 'loading')
        document.addEventListener('DOMContentLoaded', initializePage, { once: true });
    else initializePage();
})();

// ========【全站骨架屏】 設定 - 解析頁面骨架並在 DOM 初始化完成後淡出 ========
(() => {
    "use strict";

    const script = document.currentScript;
    if (!script) return;

    const layout = script.dataset.skeletonLayout || "l1ng-content";
    const autoReady = script.dataset.skeletonAuto !== "manual";

    const block = (className = "") =>
        '<span class="l1ng-sk-block ' + className + '"></span>';

    const header = () =>
        '<div class="l1ng-sk-header">' +
            block("l1ng-sk-line lg brand") +
            '<div class="nav">' +
                block("l1ng-sk-line") +
                block("l1ng-sk-line") +
                block("l1ng-sk-line") +
                block("l1ng-sk-square") +
            '</div>' +
        '</div>';

    // 模組列表與首頁全部模組的同一張佔位卡：排版由 style.css 正式卡片規則共同提供。
    const card = () =>
        '<div class="l1ng-sk-card" aria-hidden="true">' +
            '<div class="l1ng-sk-card-media">' + block("sk-image-fill") + '</div>' +
            '<div class="l1ng-sk-card-body">' +
                '<h2 class="l1ng-sk-card-title">' + block("l1ng-sk-line lg") + '<br>' + block("l1ng-sk-line") + '</h2>' +
                '<div class="l1ng-sk-card-author">' + block("l1ng-sk-line sm") + '</div>' +
                Array.from({length:5}, () => '<div class="l1ng-sk-card-row">' + block("l1ng-sk-line") + '</div>').join("") +
            '</div>' +
        '</div>';

    const panelLines = () =>
        block("l1ng-sk-line lg") +
        block("l1ng-sk-line") +
        block("l1ng-sk-line") +
        block("l1ng-sk-line sm");

    const repeat = (count, factory) =>
        Array.from({ length: count }, (_, index) => factory(index)).join("");


    const bar = (type) => {
        // 品牌名稱、站內導覽、右側工具必須各佔一格；漢化頁沒有語言切換。
        const links = type === "realdate" ? 7 : (type === "home" || type === "translations" ? 3 : 4);
        const language = type === "realdate" || type === "product";
        return '<div class="sk-sitebar sk-sitebar-' + type + '"><div class="sk-sitebar-inner">' +
            '<div class="sk-site-brand">' +
                block("sk-brand") + (type === "home" ? "" : block("sk-brand-section")) +
            '</div>' +
            '<div class="sk-site-links">' + repeat(links, () => block("sk-nav-link")) + '</div>' +
            '<div class="sk-site-controls">' +
                (language ? block("sk-language") : "") + block("sk-mobile-menu") +
            '</div></div></div>';
    };
    const eyebrow = () => block("sk-eyebrow");
    const rowLines = () => panelLines();
    const feature = () => '<div class="sk-feature-card">' + rowLines() + '</div>';
    const twoButtons = () => '<div class="sk-button-row">' + block("sk-button") + block("sk-button") + '</div>';
    const pageHero = (extra = "", small = false) =>
        '<div class="sk-page-hero"><div class="sk-page-hero-inner">' + eyebrow() +
            block("sk-page-title") + (small ? "" : block("sk-wide-copy") + block("sk-medium-copy")) + extra +
        '</div></div>';
    const rd = (extra, small = false) => bar("realdate") + pageHero(extra || "", small);
    const title = () => '<div class="sk-section-heading">' + eyebrow() + block("sk-section-title") + '</div>';
    const docIndex = n => '<div class="sk-doc-index">' + repeat(n, () => block("sk-index-link")) + '</div>';
    // 長頁骨架依主要章節延伸，避免捲動後只剩第一屏佔位。
    const documentSection = (count = 3) =>
        '<section class="sk-document-section">' + title() +
        '<div class="sk-feature-grid">' + repeat(count, feature) + '</div></section>';
    const documentRows = (count = 4) =>
        '<div class="sk-document-rows">' + repeat(count, () =>
            '<div class="sk-document-row">' + rowLines() + '</div>') + '</div>';
    const roadRow = () => '<div class="sk-timeline-row"><span class="sk-timeline-dot"></span><div class="sk-timeline-card">' +
        block("sk-status-pill") + rowLines() + '</div></div>';
    const releaseRow = () => '<div class="sk-release-row"><span class="sk-timeline-dot"></span><div class="sk-release-card">' +
        '<div class="sk-release-heading">' + block("sk-status-pill") + block("sk-medium-copy") + '</div>' +
        block("sk-wide-copy") + block("sk-medium-copy") +
        '<div class="sk-release-sections">' + repeat(2, () =>
            '<div class="sk-release-section">' + block("sk-release-section-label") +
                '<div class="sk-release-section-items">' + repeat(3, () => block("sk-wide-copy")) +
            '</div></div>') + '</div></div></div>';

    // 問題反饋以初始化完成的預設狀態為準：錯誤回報、RealDate 模組、匿名對話。
    // 模組及遊戲版本在此狀態會顯示；Email 選項預設收合。
    const feedbackField = (key, content, extra = "") =>
        '<div class="sk-feedback-field" data-sk-field="' + key + '">' +
            '<div class="sk-feedback-heading">' + block("sk-feedback-label") + extra + '</div>' +
            content + '</div>';
    const feedbackInput = (key, select = false, info = false) => feedbackField(key,
        '<div class="sk-feedback-input">' + block("sk-feedback-input-copy") +
            (select ? block("sk-feedback-chevron") : "") + '</div>',
        info ? block("sk-feedback-info") : "");
    const feedbackChoices = () => '<div class="sk-feedback-types">' +
        repeat(3, () => '<div class="sk-feedback-choice">' + block("sk-feedback-icon") +
            block("sk-feedback-choice-copy") + '</div>') + '</div>';
    const feedbackReplies = () => '<div class="sk-feedback-replies">' +
        repeat(2, () => '<div class="sk-feedback-reply">' + block("sk-feedback-radio") +
            '<div class="sk-feedback-copy">' + block("sk-feedback-choice-copy") +
            block("sk-feedback-copy-line") + block("sk-feedback-copy-line short") +
            '</div></div>') + '</div>';
    const feedbackAside = () => '<aside class="sk-feedback-aside">' +
        '<div class="sk-feedback-aside-title">' + block("sk-feedback-copy-line") +
        block("sk-feedback-copy-line short") + '</div>' +
        '<div class="sk-feedback-copy">' + repeat(3, () => block("sk-feedback-copy-line")) +
        block("sk-feedback-copy-line short") + '</div>' +
        '<div class="sk-feedback-tags">' + repeat(3, () => block("sk-feedback-tag")) + '</div>' +
        '<div class="sk-feedback-aside-link">' + block("sk-feedback-choice-copy") +
        block("sk-feedback-chevron") + '</div>' +
        '<div class="sk-feedback-steps">' + repeat(3, () =>
            '<div class="sk-feedback-step">' + block("sk-feedback-icon") +
            '<div class="sk-feedback-copy">' + block("sk-feedback-choice-copy") +
            block("sk-feedback-copy-line") + '</div></div>') + '</div></aside>';
    const feedbackForm = () => '<div class="sk-feedback-form"><div class="sk-feedback-fields">' +
        feedbackField("type", feedbackChoices()) +
        feedbackInput("target", true) +
        feedbackInput("module-version", true, true) +
        feedbackInput("game-version", false, true) +
        feedbackInput("title") +
        feedbackField("message", '<div class="sk-feedback-textarea">' +
            block("sk-feedback-copy-line") + block("sk-feedback-copy-line short") + '</div>') +
        feedbackField("attachment", '<div class="sk-feedback-upload">' +
            block("sk-feedback-upload-icon") + block("sk-feedback-choice-copy") +
            block("sk-feedback-copy-line short") + '</div>') +
        feedbackField("reply", feedbackReplies()) +
        '<div class="sk-feedback-field" data-sk-field="contact"><div class="sk-feedback-contact">' +
            block("sk-feedback-contact-icon") + '<div class="sk-feedback-copy">' +
            block("sk-feedback-choice-copy") + block("sk-feedback-copy-line") + '</div>' +
            block("sk-feedback-chevron") + '</div></div>' +
        feedbackField("verification", block("sk-feedback-verification")) +
        '</div><div class="sk-feedback-footer">' +
        '<div class="sk-feedback-policy">' + block("sk-feedback-icon") +
        '<div class="sk-feedback-copy">' + block("sk-feedback-copy-line") +
        block("sk-feedback-copy-line short") + '</div></div>' +
        block("sk-feedback-submit") + '</div></div>';

    // 與首頁更新日誌共用的五筆佔位；網路請求尚未完成時持續顯示。
    const homeUpdates = () =>
        '<div class="sk-home-updates" aria-hidden="true">' +
            '<div class="sk-home-updates-heading">' + block("sk-home-update-heading") + '</div>' +
            '<div class="sk-home-updates-list">' + repeat(5, () =>
                '<div class="sk-home-update-row">' +
                    block("sk-home-update-date") +
                    '<div class="sk-home-update-main">' +
                        block("sk-home-update-project") + block("sk-home-update-title") +
                    '</div>' +
                    block("sk-home-update-arrow") +
                '</div>') +
            '</div>' +
        '</div>';

    const modInstallTab = () => '<aside class="mods-sk-install-note"><div class="mods-sk-install-tab">' +
        block("sk-install-icon") + block("sk-install-label") + '</div><div class="mods-sk-install-paper"></div></aside>';

    const templates = {
        "mods-home": () =>
            '<div class="mods-home-head"><h1 class="mods-home-title">' + block("sk-home-title") + '</h1>' +
            '<div class="mods-home-meta">' + block("sk-home-meta-line") + '<br>' + block("sk-home-meta-line short") + '</div></div>' +
            '<div class="mods-home-switch-track">' + block("mods-home-switch-selection") +
                '<div class="mods-home-switch-button">' + block("mods-home-switch-label") + '</div>' +
                '<div class="mods-home-switch-button">' + block("mods-home-switch-label short") + '</div></div>' +
            '<div class="mods-category-grid">' + repeat(12, () =>
                '<div class="mods-category-tile">' + block("sk-category-line") + '<br>' + block("sk-category-line short") + '</div>'
            ) + '</div>' +
            repeat(3, i => '<div class="mods-sk-tips-container"><div class="mods-sk-resource-detail"><div class="mods-sk-resource-summary">' +
                block("sk-resource-arrow") + block("sk-resource-label resource-" + i) + '</div></div></div>') +
            '<footer class="mods-sk-footer"><div class="mods-sk-footer-inner"><div class="mods-sk-footer-main">' +
                '<div><div class="mods-sk-footer-title">' + block("sk-footer-heading") + '</div><div class="mods-sk-footer-links">' +
                repeat(8, () => '<div class="mods-sk-footer-link">' + block("sk-footer-link") + '</div>') +
                '</div></div><div class="mods-sk-footer-info"><div class="mods-sk-footer-title">' + block("sk-footer-heading") + '</div>' +
                '<p class="mods-sk-footer-disclaimer">' + block("sk-footer-copy") + '<br>' + block("sk-footer-copy short") + '</p>' +
                '<p class="mods-sk-footer-terms">' + block("sk-footer-copy short") + '</p></div>' +
                '</div><div class="mods-sk-footer-bottom">' + block("sk-footer-count") + block("sk-footer-return") + '</div></div></footer>' +
            modInstallTab(),

        "mods-list": () =>
            '<div class="mods-list-toolbar"><div class="mods-sk-nav-links">' + block("sk-nav-crumb") + block("sk-nav-slash") + block("sk-nav-section") + '</div>' +
                '<div class="mods-sk-search-box"><div class="mods-sk-search-input">' + block("sk-nav-search") + '</div></div></div>' +
            '<div class="sk-mods-scroll"><div class="mods-sort-placeholder">' + block("mods-sort-label") +
                '<div class="mods-sort-select">' + block("sk-sort-copy") + '</div></div><div class="mods-card-grid">' +
                repeat(Math.max(1, Number(script.dataset.skeletonCount) || 12), card) + '</div></div>' +
            modInstallTab(),

        "mods-table": () =>
            '<div class="mods-list-toolbar">' + block("l1ng-sk-line crumb") + block("l1ng-sk-pill search") + '</div>' +
            '<div class="sk-mods-scroll"><div class="mods-table-shell"><div class="mods-table-head">' +
            repeat(4, () => block("l1ng-sk-line")) + '</div>' + repeat(18, () =>
                '<div class="mods-table-row">' + repeat(4, () => block("l1ng-sk-line sm")) + '</div>'
            ) + '</div></div>',

        "l1ng-home": () =>
            '<div class="l1ng-home-hero"><div class="l1ng-home-hero-inner">' +
                block("l1ng-sk-line hero-kicker") + block("hero-title") +
                block("l1ng-sk-line hero-description") +
                '<div class="sk-home-creator-links">' + repeat(4, () =>
                    '<div class="sk-home-creator-link">' + block("sk-home-creator-icon") +
                    block("sk-home-creator-label") + '</div>') + '</div>' +
                homeUpdates() +
            '</div>' + block("sk-scroll-hint") + '</div>' +
            '<div class="sk-home-projects">' + title() + '<div class="sk-home-project-grid">' +
            repeat(3, feature) + '</div></div>',

        "l1ng-changelog": () =>
            '<div class="sk-changelog-header">' + block("sk-changelog-brand") +
                '<div class="sk-changelog-versions">' + repeat(5, () => block("sk-index-link")) + '</div>' +
                block("sk-language") + '</div>' +
            '<div class="sk-changelog-body">' + eyebrow() + block("sk-changelog-title") +
                block("sk-wide-copy") + block("sk-medium-copy") +
                '<div class="sk-changelog-pills">' + repeat(6, () => block("sk-status-pill")) + '</div>' +
                repeat(5, releaseRow) + '</div>',

        "genealogy-exporter": () =>
            bar("product") +
            '<div class="sk-exporter-hero"><div class="sk-exporter-copy">' +
                eyebrow() + block("sk-exporter-title") + block("sk-wide-copy") +
                block("sk-medium-copy") + block("sk-wide-copy") + twoButtons() +
            '</div><div class="sk-exporter-visual"><div class="sk-exporter-visual-head"></div>' +
                '<div class="sk-exporter-portrait-row">' + repeat(3, () => block("sk-exporter-portrait")) + '</div>' +
                block("sk-medium-copy") + '</div></div>' +
            '<div class="sk-exporter-features">' + repeat(7, feature) + '</div>' +
            '<div class="sk-realdate-body">' + documentSection(4) +
            documentSection(3) + documentRows(4) + '</div>',

        "translations": () =>
            bar("translations") +
            '<div class="sk-translations-hero"><div class="sk-translations-copy">' + eyebrow() +
                '<div class="sk-translations-title-row">' + block("sk-translation-mark") + block("sk-translation-title") + '</div>' +
                block("sk-wide-copy") + block("sk-medium-copy") + block("sk-wide-copy") +
            '</div><div class="sk-translation-stats">' + repeat(2, () =>
                '<div class="sk-translation-stat">' + block("sk-stat-value") + block("sk-medium-copy") + '</div>'
            ) + '<div class="sk-translation-stat sk-translation-stat-wide">' +
                block("sk-stat-value") + block("sk-medium-copy") + '</div>' +
                block("sk-translation-summary-note") + '</div></div>' +
            '<div class="sk-translations-body">' + title() +
                '<div class="sk-translation-toolbar">' + block("sk-search") +
                    repeat(3, () => block("sk-filter")) + '</div>' +
                '<div class="sk-translation-grid">' + repeat(8, () =>
                    '<div class="sk-translation-card">' + rowLines() + block("sk-button") + '</div>'
                ) + '</div>' + documentSection(3) + documentSection(3) + '</div>',

        "realdate-home": () =>
            bar("realdate") +
            '<div class="sk-realdate-home-hero"><div class="sk-realdate-copy">' +
                eyebrow() + block("sk-realdate-title") + block("sk-wide-copy") +
                block("sk-medium-copy") + block("sk-wide-copy") + twoButtons() +
                '<div class="sk-realdate-release">' + repeat(3, () =>
                    '<div class="sk-realdate-release-item">' + block("sk-release-label") +
                    block("sk-release-value") + '</div>') + '</div>' +
            '</div><div class="sk-calendar-scene"><div class="sk-calendar-sheet">' +
                block("sk-medium-copy") + block("sk-section-title") +
                '<div class="sk-calendar-days">' + repeat(28, () => block("sk-calendar-day")) + '</div>' +
            '</div><div class="sk-calendar-floating">' + rowLines() + '</div></div></div>' +
            '<div class="sk-realdate-home-features">' + repeat(6, feature) + '</div>' +
            '<div class="sk-realdate-body">' + title() + '<div class="sk-feature-grid">' +
            repeat(2, feature) + '</div></div>',

        "realdate-download": () =>
            rd() + '<div class="sk-realdate-body">' + title() +
                '<div class="sk-download-card"><div class="sk-download-copy">' +
                    rowLines() + twoButtons() + '</div><div class="sk-download-files">' + rowLines() + '</div></div>' +
                title() + '<div class="sk-step-grid">' + repeat(3, feature) + '</div>' +
            documentSection(3) + documentSection(2) + documentRows(7) + '</div>',

        "realdate-faq": () =>
            rd("", true) + '<div class="sk-realdate-body sk-faq-list">' +
                '<div class="sk-faq-row">' + block("sk-faq-line") + block("sk-faq-icon") + '</div>' +
                '<div class="sk-faq-answer">' + block("sk-wide-copy") + block("sk-medium-copy") + '</div>' +
                repeat(7, () => '<div class="sk-faq-row">' + block("sk-faq-line") +
                    block("sk-faq-icon") + '</div>') + '</div>',

        "realdate-roadmap": () =>
            rd() + '<div class="sk-realdate-body sk-roadmap-list">' + repeat(5, roadRow) + '</div>',

        "realdate-gameplay": () =>
            rd('<div class="sk-doc-note">' + block("sk-medium-copy") + '</div>') +
                '<div class="sk-realdate-body">' + title() +
                    '<div class="sk-doc-copy">' + rowLines() +
                        '<div class="sk-feature-grid">' + repeat(2, feature) + '</div></div>' +
                        repeat(7, () => documentSection(3)) + '</div>',

        "realdate-compatibility": () =>
            rd() + '<div class="sk-realdate-body">' + title() +
                '<div class="sk-environment-grid">' + repeat(3, feature) + '</div>' +
                repeat(9, () => documentSection(2)) + '</div>',

        "realdate-changelog": () =>
            rd('<div class="sk-release-facts">' + block("sk-medium-copy") + block("sk-medium-copy") +
                '</div>' + twoButtons()) +
                '<div class="sk-realdate-body sk-changelog-list">' + repeat(8, releaseRow) + '</div>',

        "realdate-content": () => rd(block("sk-wide-copy"), true) +
            '<div class="sk-feedback-layout">' + feedbackAside() + feedbackForm() + '</div>',
        "l1ng-content": () => bar("home") + '<div class="sk-realdate-body">' + title() + feature() + '</div>',
        "product": () => bar("product") + '<div class="sk-realdate-body">' + title() + feature() + '</div>'
    };

    // 普通文件跟隨 document 捲動；模組索引本身使用獨立 .page-scroll。
    const internalScroll = layout === "mods-list" || layout === "mods-table";
    const skeleton = document.createElement("div");
    skeleton.className = "l1ng-site-skeleton layout-" + layout +
        (internalScroll ? " is-internal-scroll" : " is-document-scroll");
    skeleton.setAttribute("aria-hidden", "true");
    skeleton.innerHTML =
        '<div class="l1ng-sk-shell">' +
            (templates[layout] || templates["l1ng-content"])() +
        '</div>';

    script.insertAdjacentElement("afterend", skeleton);

    let finished = false;
    let layoutObserver = null;
    let heightFrame = 0;

    function sizeToDocument() {
        heightFrame = 0;
        if (finished || internalScroll || !document.body?.getBoundingClientRect || !skeleton.style) return;
        // 使用實際頁面自然高度，不讓骨架自己撐大捲動範圍。
        const height = Math.max(
            document.body.getBoundingClientRect().bottom + window.scrollY,
            document.body.offsetHeight || 0,
            document.documentElement?.clientHeight || 0,
            window.innerHeight || 0
        );
        if (height > 0) skeleton.style.height = Math.ceil(height) + "px";
    }
    function scheduleDocumentHeight() {
        if (!heightFrame && !finished) heightFrame = requestAnimationFrame(sizeToDocument);
    }
    function watchDocument() {
        if (internalScroll || !document.body?.getBoundingClientRect) return;
        sizeToDocument();
        if (typeof window.ResizeObserver === "function") {
            layoutObserver = new window.ResizeObserver(scheduleDocumentHeight);
            layoutObserver.observe(document.body);
        }
        window.addEventListener?.("resize", scheduleDocumentHeight, { passive: true });
    }
    if (!internalScroll) {
        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", watchDocument, { once: true });
        } else watchDocument();
    }

    function ready() {
        if (finished) return;
        finished = true;
        layoutObserver?.disconnect();
        if (heightFrame) cancelAnimationFrame(heightFrame);
        if (!internalScroll) window.removeEventListener?.("resize", scheduleDocumentHeight);
        else {
            // 固定工作區的模組索引：交還骨架捲動進度，避免退場後跳回頂端。
            const placeholder = skeleton.querySelector?.(".sk-mods-scroll");
            const content = document.querySelector?.(".page-scroll");
            if (placeholder && content) content.scrollTop = placeholder.scrollTop;
        }
        skeleton.classList.add("is-hidden");
        let removed = false;
        const remove = () => {
            if (removed) return;
            removed = true;
            skeleton.remove();
        };
        skeleton.addEventListener("transitionend", remove, { once:true });
        if (matchMedia("(prefers-reduced-motion: reduce)").matches) remove();
        else setTimeout(remove, 260); // 被取消的轉場也必須完成退場
    }

    function dlcTableSkeleton(count) {
        const option = () => '<span class="l1ng-dlc-sk-option"><span class="l1ng-dlc-sk-check"></span>' +
            '<span class="l1ng-sk-block l1ng-dlc-sk-option-label"></span></span>';
        const filter = length => '<div class="l1ng-dlc-sk-filter">' +
            '<span class="l1ng-sk-block l1ng-dlc-sk-filter-name"></span>' +
            repeat(length, option) + '</div>';
        const row = header => '<div class="l1ng-dlc-sk-row' + (header ? ' is-header' : '') + '">' +
            repeat(8, column => '<span class="l1ng-dlc-sk-cell"><span class="l1ng-sk-block ' +
                (column === 2 ? 'l1ng-dlc-sk-icon' : 'l1ng-dlc-sk-cell-line') + '"></span></span>') +
            '</div>';
        return '<div class="l1ng-dlc-sk-filters">' + filter(5) + filter(8) + '</div>' +
            '<div class="l1ng-dlc-sk-viewport"><div class="l1ng-dlc-sk-table">' +
            row(true) + repeat(Math.min(8, Math.max(4, count)), () => row(false)) +
            '</div></div>';
    }

    // 全站內容區的共用載入狀態，延用頁面骨架動畫。
    function startLoading(target, variant = "table", count = 4) {
        if (!target) return null;
        const loading = document.createElement("div");
        const modCards = variant === "cards" && target.classList.contains("mod-container");
        loading.className = "l1ng-content-skeleton l1ng-content-skeleton-" + variant + (modCards ? " mod-cards-loading" : "");
        loading.setAttribute("role", "status");
        loading.setAttribute("aria-label", "內容載入中");
        const block = (type = "line") => '<span class="l1ng-sk-block l1ng-content-' + type + '"></span>';
        loading.innerHTML = modCards ? repeat(Math.max(1, count), card) : variant === "dlc-table" ? dlcTableSkeleton(count) : Array.from({ length: Math.min(8, Math.max(1, count)) }, () =>
            variant === "cards"
                ? '<div class="l1ng-content-card">' + block("media") +
                    '<div class="l1ng-content-card-body">' +
                    block("badge") + block() + block("line short") + block() +
                    block("line short") + block("action") + '</div></div>'
                : variant === "keywords"
                    ? '<div class="l1ng-content-keyword">' + block("pill") + block() + block() + '</div>'
                    : '<div class="l1ng-content-row">' + block("line short") + block() + block() + '</div>'
        ).join("");
        target.replaceChildren(loading);
        target.setAttribute("aria-busy", "true");
        target.dataset.loadState = "loading";
        const finish = (state, content) => {
            if (target.firstChild !== loading) return;
            target.removeAttribute("aria-busy");
            target.dataset.loadState = state;
            if (state === "ready") {
                if (typeof content === "string") target.innerHTML = content;
                else if (content instanceof Node) target.replaceChildren(content);
                else target.replaceChildren();
            } else {
                const p = document.createElement("p");
                p.className = "l1ng-content-state-message";
                p.setAttribute("role", state === "error" ? "alert" : "status");
                p.textContent = content;
                target.replaceChildren(p);
            }
        };
        return {
            ready: content => finish("ready", content),
            empty: text => finish("empty", text || "目前沒有資料"),
            fail: text => finish("error", text || "目前無法載入資料，請稍後再試")
        };
    }
    async function loadHtml(target, url, options = {}) {
        const state = startLoading(target, options.variant || "table", options.count || 4);
        if (!state) return false;
        try {
            const response = await fetch(url);
            if (!response.ok) throw new Error("HTTP " + response.status);
            const html = await response.text();
            if (!html.trim()) { state.empty(options.emptyMessage); return false; }
            state.ready(html);
            if (options.onReady) options.onReady(target);
            return true;
        } catch (error) {
            console.error("內容載入失敗", url, error);
            state.fail(options.errorMessage);
            return false;
        }
    }
    window.L1nGSkeleton = Object.assign(window.L1nGSkeleton || {}, { ready, homeUpdates, start: startLoading, loadHtml });

    if (autoReady) {
        const scheduleReady = () =>
            requestAnimationFrame(() =>
                requestAnimationFrame(ready)
            );

        // 等待第一屏的重要圖片，減少骨架先消失而圖片仍留白的跳動。
        // 最多等待 750ms；圖片失敗或網路過慢時仍會解除骨架。
        const waitForFirstScreen = () => {
            const images = [...document.querySelectorAll(
                ".hero img, .page-hero img, .preview-img img, .mod-card img, .translation-card img"
            )].slice(0, 4).filter(image => !image.complete);

            if (!images.length) {
                scheduleReady();
                return;
            }

            let completed = false;
            let limit;
            const finish = () => {
                if (completed) return;
                completed = true;
                clearTimeout(limit);
                scheduleReady();
            };

            limit = setTimeout(finish, 750);
            Promise.all(images.map(image => new Promise(resolve => {
                if (image.complete) {
                    resolve();
                    return;
                }
                image.addEventListener("load", resolve, { once:true });
                image.addEventListener("error", resolve, { once:true });
            }))).then(finish, finish);
        };

        if (document.readyState === "loading") {
            document.addEventListener("DOMContentLoaded", waitForFirstScreen, { once:true });
        } else {
            waitForFirstScreen();
        }
    }
})();

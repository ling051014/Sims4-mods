// 模組收藏庫：12 份 JSON 是唯一卡片資料來源；網頁僅保存頁面框架。
import assert from 'node:assert/strict';
import { readFile, access } from 'node:fs/promises';
import { test } from 'node:test';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const slugs = ['prep-mods','cheat-mods','ui-mods','world-mods','default-mods',
    'nsfw-mods','social-mods','build-buy','cas','slider','pose-mods','other'];

test('12 category HTML pages contain only the frame and dynamic JSON mount', async () => {
    let total = 0;
    let fields = 0;
    const ids = new Set();
    for (const slug of slugs) {
        const html = await readFile(resolve(root, slug + '.html'), 'utf8');
        const json = JSON.parse(await readFile(resolve(root, slug + '.json'), 'utf8'));
        assert.equal(json.schemaVersion, 2);
        assert.equal(json.category, slug);
        assert.equal(json.sourceFile, slug + '.html');
        assert(html.includes('class="mod-container" data-catalog-category="' + slug + '"'), slug);
        assert(!html.includes('mod-card-region'), slug);
        assert(html.includes('mod-catalog.js?v=20261225-catalog-r5'), slug);
        assert(html.includes('id="mod-sort"') && html.includes('mod-sort.js'), slug);
        assert(html.includes('site-skeleton.js'), slug);
        assert(html.includes('data-skeleton-auto="manual"'), slug);
        assert(html.includes('install-tips.css?v=20261225-catalog-r5') && html.includes('id="install-tips-placeholder"') && html.includes('install-tips.js?v=20261225-catalog-r5'), slug);
        assert(html.includes('>預設排序<'), slug);
        assert(!html.includes('class="mod-card"'), slug + ' must not duplicate JSON cards');
        assert(!html.includes('L1NG_MODS_START') && !html.includes('L1NG_MODS_END'));
        for (const mod of json.mods) {
            assert(!ids.has(mod.id), 'Duplicate mod id ' + mod.id);
            ids.add(mod.id);
            assert(Number.isInteger(mod.order) && mod.order > 0);
            assert(mod.title?.length && mod.preview?.length && mod.byline?.length);
            assert(Array.isArray(mod.authors) && mod.authors.length);
            assert(Array.isArray(mod.fields) && mod.fields.length);
            assert(!Object.hasOwn(mod, 'template') && !Object.hasOwn(mod, 'slots'));
            total++;
            fields += mod.fields.length;
        }
    }
    assert(total > 0 && fields >= total);
    assert.equal(ids.size, total);
});

test('home, categories and 18+ confirmation use the same browser-side renderer', async () => {
    const home = await readFile(resolve(root, 'index.html'), 'utf8');
    const client = await readFile(resolve(root, 'home-mod-catalog.js'), 'utf8');
    const renderer = await readFile(resolve(root, 'mod-catalog.js'), 'utf8');
    const sort = await readFile(resolve(root, 'mod-sort.js'), 'utf8');
    const nsfw = await readFile(resolve(root, 'nsfw.js'), 'utf8');
    assert(home.includes('id="home-category-grid"') && home.includes('id="home-mod-catalog"'));
    assert(home.includes('data-view="category"') && home.includes('data-view="all"'));
    assert(home.includes('mod-catalog.js?v=20261225-catalog-r5'));
    assert(home.includes('home-mod-catalog.js?v=20261225-catalog-r3'));
    assert(home.includes('install-tips.css?v=20261225-catalog-r5') && home.includes('id="install-tips-placeholder"') && home.includes('install-tips.js?v=20261225-catalog-r5'));
    assert(home.includes('>預設排序<') && !home.includes('home-mod-age-dialog'));
    assert(client.includes('catalog.loadMany(selected') && client.includes('catalog.renderCategory(category, slug, true)'));
    assert(client.includes("slug !== 'nsfw-mods'") && client.includes("window.L1nGModAge.isAdult()"));
    assert(client.includes("renderLockedCards(metadata, true)") && client.includes("unlockRestricted()"));
    assert(!client.includes("showModal()"));
    assert(client.includes('data.length !== selected.length') && client.includes('ids.has(mod.id)'));
    assert(!/const expected = ageState/.test(client));
    assert(client.includes('L1nGSkeleton.start') && client.includes('positionSlider()'));
    assert(renderer.includes("fetch(slug + '.json?v=20261225-catalog-r5')"));
    assert(renderer.includes('L1nGModSort?.bind'));
    assert(renderer.includes('L1nGModCardUI?.initialize'));
    assert(renderer.includes("container.dataset.catalogCategory !== 'nsfw-mods'"));
    assert(renderer.includes("slug === 'nsfw-mods' && !window.L1nGModAge?.isAdult()"));
    assert(nsfw.includes("mountCategory(container, 'nsfw-mods')"));
    assert(nsfw.includes("renderLockedCards(metadata)") && nsfw.includes("age.request()"));
    assert(nsfw.includes('.mod-container[data-catalog-category="nsfw-mods"]'));
    assert(sort.includes('card.dataset.sortAuthor'));
    await assert.rejects(access(resolve(root, 'build-mod-catalog.mjs')));
    await assert.rejects(access(resolve(root, 'all-mods.fragment.html')));
});

// ========【共用安裝便利貼】 確認單一 HTML 來源及全站引用 ========
test('installation tips and restricted metadata share only safe public structure', async () => {
    const home = await readFile(resolve(root, 'index.html'), 'utf8');
    const tip = await readFile(resolve(root, 'install-tips.html'), 'utf8');
    const tipLoader = await readFile(resolve(root, 'install-tips.js'), 'utf8');
    const age = await readFile(resolve(root, 'mod-age.js'), 'utf8');
    const index = JSON.parse(await readFile(resolve(root, 'mod-catalog-index.json'), 'utf8'));
    const restricted = JSON.parse(await readFile(resolve(root, 'nsfw-mods.json'), 'utf8'));
    assert.equal(index.schemaVersion, 2);
    const locked = index.restricted['nsfw-mods'].cards;
    assert.equal(locked.length, restricted.mods.length);
    assert.deepEqual(locked.map(card => [card.id, card.order, card.sortAuthor, card.fields.map(f => f.label)]),
        restricted.mods.map(card => [card.id, card.order, card.authors[0].name, card.fields.map(f => f.label)]));
    assert(!/https?:\/\//i.test(JSON.stringify(index)));
    assert(locked.every(card => Object.keys(card).sort().join(',') === 'byline,fields,id,notes,order,sortAuthor,title' &&
        card.fields.every(field => Object.keys(field).sort().join(',') === 'label,mask')));
    assert.equal((home.match(/class="resource-detail-content"/g) || []).length, 3);
    assert(tip.includes('id="install-note"') && tip.includes('install-note-sheet'));
    assert(!home.includes('id="install-note"') && home.includes('id="install-tips-placeholder"'));
    assert(tipLoader.includes("fetch('install-tips.html?v=20261225-catalog-r5'") && !age.includes('sessionStorage') && age.includes("let ageState = 'undecided'"));
    assert(home.includes('resource-details.js?v=20261225-catalog-r5'));
    await assert.rejects(access(resolve(root, 'home-install-note.js')));
});

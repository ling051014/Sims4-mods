// 管理中心抽屜：驗證開關狀態、原列表焦點與動畫設定，無需連線至正式回饋資料。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');

test('Admin detail stays right-aligned and slides in both directions',()=>{
  const css=read('admin.css'),html=read('admin.html');
  assert.match(css,/\.admin-only \.detail-layer\{[^}]*display:flex;[^}]*visibility:hidden;[^}]*pointer-events:none;[^}]*visibility 0s linear \.28s/s);
  assert.match(css,/\.admin-only \.detail-layer\.open\{[^}]*visibility:visible;[^}]*pointer-events:auto;[^}]*transition-delay:0s;/s);
  assert.match(css,/\.admin-only \.detail-panel\{[^}]*transform:translateX\(100%\);[^}]*transition:transform/s);
  assert.match(css,/\.admin-only \.detail-layer\.open \.detail-panel\{transform:translateX\(0\)\}/);
  assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\s*\.admin-only \.detail-layer,\.admin-only \.detail-panel\{transition:none\}/);
  assert.match(css,/\.admin-only \.detail-panel\{width:100%;max-width:100vw\}/);
  assert.match(html,/id="detail-layer" inert/);
  assert.match(html,/admin\.css\?v=20261212-admin-info-r3/);
  assert.match(html,/admin\.js\?v=20261212-admin-email-r4/);
});

test('Drawer open, refresh without replay, and close restore list focus and scroll lock',()=>{
  const js=read('admin.js');
  const start=js.indexOf('  function showDetailDrawer('),end=js.indexOf('  let listBusy=',start);
  assert.ok(start>=0&&end>start);
  let focused=null,locks=0,unlocks=0;
  const classes=new Set(),attrs={};
  const layer={inert:true,classList:{contains:key=>classes.has(key),add:key=>classes.add(key),remove:key=>classes.delete(key)},setAttribute:(k,v)=>{attrs[k]=v;}};
  const screen={inert:false};
  const control=name=>({isConnected:true,dataset:{feedbackId:'A'},focus:opts=>{assert.equal(opts.preventScroll,true);focused=name;}});
  const opener=control('original row'),replacement=control('replacement row'),close=control('close'),refresh=control('refresh');
  const ctx={layer,screen,opener,close,refresh,document:{querySelectorAll:()=>[replacement]},$:(id)=>({'detail-layer':layer,'admin-screen':screen,'detail-close':close,'feedback-refresh':refresh}[id]),lockDetailBackgroundScroll:()=>locks++,unlockDetailBackgroundScroll:()=>unlocks++};
  const api=runInNewContext('let detailOpener=null,detailOpenerId=null;\n'+js.slice(start,end)+'\n({showDetailDrawer,hideDetailDrawer})',ctx);
  api.showDetailDrawer('A',opener);
  assert.equal(classes.has('open'),true);assert.equal(layer.inert,false);assert.equal(screen.inert,true);assert.equal(attrs['aria-hidden'],'false');assert.equal(focused,'close');assert.equal(locks,1);
  api.showDetailDrawer('A',null);
  assert.equal(locks,1);
  opener.isConnected=false;api.hideDetailDrawer();
  assert.equal(classes.has('open'),false);assert.equal(layer.inert,true);assert.equal(screen.inert,false);assert.equal(attrs['aria-hidden'],'true');assert.equal(focused,'replacement row');assert.equal(unlocks,1);
  api.showDetailDrawer('A',replacement);api.hideDetailDrawer();
  assert.equal(locks,2);assert.equal(unlocks,2);
});

test('Admin scrollbars use one theme-aware thin-line rule and keep intentional hiding',()=>{
 const css=read('admin.css'),html=read('admin.html'),shared=read('feedback.css');
 assert.match(html,/<html lang="zh-Hant" class="admin-document">/);
 assert.match(css,/:where\(html\.admin-document,html\.admin-document \*\)\{scrollbar-width:thin;scrollbar-color:var\(--line\) transparent\}/);
 assert.match(css,/:where\(html\.admin-document,html\.admin-document \*\)::-webkit-scrollbar\{width:6px;height:6px\}/);
 assert.match(css,/::-webkit-scrollbar-track\{background:transparent\}/);
 assert.match(css,/::-webkit-scrollbar-thumb\{background:var\(--line\);border-radius:999px\}/);
 assert.ok(!css.includes('scrollbar-color:var(--primary-line)'));
 assert.match(shared,/\.mobile-sidefilters::-webkit-scrollbar\{display:none\}/);
 assert.match(shared,/\.feedback-filters\{[^}]*scrollbar-width:none\}/);
});

test('Feedback kind and reply state are plain text in the header, never a chat heading',()=>{
 const js=read('admin.js'),css=read('admin.css'),shared=read('feedback.css');
 assert.ok(!js.includes('detail-thread-title'));
 assert.ok(!shared.includes('.detail-thread-title'));
 assert.match(css,/\.admin-only \.detail-body \.conversation-stack\{margin:0\}/);
 const rule=css.match(/\.admin-only \.detail-head \.detail-feedback-kind\{([^}]+)\}/)?.[1];
 assert.ok(rule&&!/background|border|padding/.test(rule));
 const begin=js.indexOf('  function updateDetailTags('),end=js.indexOf('  function populateDetail(',begin);
 const replyStart=js.indexOf('  const replyState ='),replyEnd=js.indexOf('  const icon =',replyStart);
 assert.ok(begin>=0&&end>begin&&replyStart>=0&&replyEnd>replyStart);
 const children=[];
 const ctx={$:()=>({replaceChildren:()=>{children.length=0;},append:(...nodes)=>children.push(...nodes)}),el:(tag,cls,value)=>({tag,cls,value}),label:v=>v,categoryBadgeClass:v=>v,categoryLabel:v=>v};
 const update=runInNewContext(js.slice(replyStart,replyEnd)+js.slice(begin,end)+'\nupdateDetailTags',ctx);
 for(const [item,expected] of [
   [{followUp:'single',status:'pending'},'單次回饋'],
   [{followUp:'conversation',lastReplyAuthor:'admin',status:'progress'},'匿名對話 · 等待玩家回覆'],
   [{followUp:'conversation',lastReplyAuthor:'player',status:'pending'},'匿名對話 · 等待我回覆'],
   [{followUp:'conversation',status:'done'},'匿名對話 · 已結案'],
   [{followUp:'conversation',status:'progress'},'匿名對話']
 ]){
   update(item);
   assert.equal(children.length,4);
   assert.equal(children[3].cls,'detail-feedback-kind');
   assert.equal(children[3].value,expected);
 }
});

test('Feedback information is moved out of chat to a borderless, positioned popover',()=>{
 const html=read('admin.html'),css=read('admin.css'),js=read('admin.js');
 assert.match(html,/<button[^>]*aria-expanded="false"[^>]*aria-controls="detail-info"[^>]*id="detail-info-toggle"[^>]*disabled>[\s\S]*?<use href="#ico-info">/);
 assert.ok(html.indexOf('id="detail-info-toggle"')<html.indexOf('id="detail-close"'));
 assert.match(html,/<section class="detail-info-popover" id="detail-info"[^>]*hidden>[\s\S]*?<dl id="detail-info-fields"><\/dl>[\s\S]*?<\/section>\s*<div class="detail-body"/);
 const trigger=css.match(/\.admin-only \.detail-info-trigger\{([^}]+)\}/)?.[1];
 const panel=css.match(/\.admin-only \.detail-info-popover\{([^}]+)\}/)?.[1];
 assert.ok(trigger&&panel);
 assert.match(trigger,/border:0/);
 assert.match(trigger,/background:transparent/);
 assert.match(panel,/position:absolute/);
 assert.match(panel,/border:0/);
 assert.match(panel,/overflow:auto/);
 assert.ok(!css.includes('.detail-body .divider'));
 const populate=js.slice(js.indexOf('  function populateDetail('),js.indexOf('  async function openDetail('));
 assert.ok(populate.includes('renderDetailInfo(item)'));
 assert.ok(!populate.includes('body.append(details)')&&!populate.includes("'divider'"));
 assert.match(js,/current=item;updateDetailTags\(item\);renderDetailInfo\(item\)/);
 assert.match(js,/else if \(!\$\('detail-info'\)\.hidden\) setDetailInfoOpen\(false,true\);/);
 assert.match(js,/!panel\.contains\(event\.target\)&&!toggle\.contains\(event\.target\)/);
 const select=readFileSync(new URL('../../../site-user-select.css',import.meta.url),'utf8');
 assert.match(select,/\.admin-only #detail-info-fields dd,/);
});

test('Information toggle and all seven original metadata fields preserve their behavior',()=>{
 const js=read('admin.js');
 const begin=js.indexOf('  function setDetailInfoOpen('),end=js.indexOf('  function updateDetailTags(',begin);
 const fields=[],panel={hidden:true},attrs={};
 let focused=false;
 const toggle={disabled:true,setAttribute:(k,v)=>{attrs[k]=v;},focus:opts=>{focused=opts.preventScroll;}};
 const details={replaceChildren:()=>{fields.length=0;}};
 const ctx={$:id=>({'detail-info':panel,'detail-info-toggle':toggle,'detail-info-fields':details}[id]),addField:(_,name,value)=>{if(value!==null&&value!==undefined&&value!=='')fields.push([name,value]);},dateText:v=>v};
 const api=runInNewContext(js.slice(begin,end)+'\n({setDetailInfoOpen,renderDetailInfo})',ctx);
 api.setDetailInfoOpen(true);
 assert.equal(panel.hidden,true);
 const item={id:'LNG-TEST',source:'RealDate',target:'mod',createdAt:'2026/12/10',version:'v0.7 Beta',gameVersion:'1.130.84.1020',contact:{method:'email',value:'player@example.test'}};
 api.renderDetailInfo(item);
 assert.equal(toggle.disabled,false);
 assert.equal(JSON.stringify(fields.map(f=>f[0])),JSON.stringify(['回饋編號','相關網站','問題分類','提交時間','模組版本','遊戲版本','電子郵件']));
 assert.equal(fields[6][1],'player@example.test');
 api.setDetailInfoOpen(true);
 assert.equal(panel.hidden,false);assert.equal(attrs['aria-expanded'],'true');
 api.setDetailInfoOpen(false,true);
 assert.equal(panel.hidden,true);assert.equal(attrs['aria-expanded'],'false');assert.equal(focused,true);
 api.renderDetailInfo({...item,contact:null,gameVersion:''});
 assert.equal(fields.length,6);assert.equal(JSON.stringify(fields[5]),JSON.stringify(['電子郵件','未提供']));
 api.renderDetailInfo({...item,contact:{method:'discord',value:'legacy-player'}});
 assert.equal(JSON.stringify(fields[6]),JSON.stringify(['Discord','legacy-player']));
});

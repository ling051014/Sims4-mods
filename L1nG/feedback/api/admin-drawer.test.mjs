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
});

test('Admin script and stylesheet use explicit cache-busting versions',()=>{
  const html=read('admin.html');
  assert.match(html,/<link\b[^>]*\bhref=["']admin\.css\?v=[A-Za-z0-9._-]+["'][^>]*>/);
  assert.match(html,/<script\b[^>]*\bsrc=["']admin\.js\?v=[A-Za-z0-9._-]+["'][^>]*>/);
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
  const opener=control('original row'),replacement=control('replacement row'),close=control('dialog'),refresh=control('refresh');
  const ctx={layer,screen,opener,close,refresh,document:{querySelectorAll:()=>[replacement]},$:(id)=>({'detail-layer':layer,'admin-screen':screen,'detail-panel':close,'feedback-refresh':refresh}[id]),lockDetailBackgroundScroll:()=>locks++,unlockDetailBackgroundScroll:()=>unlocks++};
  const api=runInNewContext('let detailOpener=null,detailOpenerId=null;\n'+js.slice(start,end)+'\n({showDetailDrawer,hideDetailDrawer})',ctx);
  api.showDetailDrawer('A',opener);
  assert.equal(classes.has('open'),true);assert.equal(layer.inert,false);assert.equal(screen.inert,true);assert.equal(attrs['aria-hidden'],'false');assert.equal(focused,'dialog');assert.equal(locks,1);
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
 const ctx={$:()=>({replaceChildren:()=>{children.length=0;},append:(...nodes)=>children.push(...nodes)}),el:(tag,cls,value)=>({tag,cls,value}),label:v=>v,categoryBadgeClass:v=>v,categoryLabel:v=>v,statusBadge:v=>({cls:'status-badge',value:v})};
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
 assert.ok(!js.includes('Discord')&&!js.includes('提交方式'));
});

test('Admin overlays focus their containers, preserving control focus indicators and keyboard return',()=>{
 const js=read('admin.js'),html=read('admin.html'),css=read('admin.css');
 for(const id of ['detail-panel','admin-preview-card','confirm-card']){
   assert.match(html,new RegExp('id="'+id+'"[^>]*tabindex="-1"'));
   assert.ok(js.includes("$('"+id+"')"));
 }
 assert.ok(!js.includes("$('detail-close')?.focus"));
 assert.ok(!js.includes("$('admin-preview-close').focus"));
 assert.match(js,/\$\('admin-preview-card'\)\.focus\(\{preventScroll:true\}\)/);
 assert.match(js,/\$\('confirm-card'\)\?\.focus\(\{preventScroll:true\}\)/);
 assert.match(css,/:is\(\.detail-panel,\.admin-preview-card,\.confirm-card\)\[tabindex="-1"\]:focus\{outline:none\}/);
 assert.match(css,/\.detail-file-preview-button:focus-visible\{outline:2px/);
 assert.match(css,/\.detail-info-trigger:focus-visible\{outline:2px/);
 assert.match(read('admin-date-picker.js'),/close\(event\.detail===0\)/);
 assert.match(read('select-ui.js'),/\(!admin\|\|event\.detail===0\)&&!button\.disabled/);
});

test('Unread indicators do not tint rows and the navigation count remains the total',()=>{
 const css=read('admin.css'),js=read('admin.js');
 assert.doesNotMatch(css,/\.feedback-row\.is-unread\s*\{[^}]*background/);
 assert.match(css,/\.feedback-row\.is-unread::before\{visibility:visible\}/);
 assert.ok(js.includes("if ($('nav-count-' + key)) $('nav-count-' + key).textContent = String(n);"));
});

test('Clickable feedback rows use pointer and recent rows have horizontal padding',()=>{
 const css=read('admin.css');
 assert.match(css,/\.admin-only \.feedback-row\{[^}]*width:100%;[^}]*cursor:pointer/s);
 assert.match(css,/\.recent-feedback-row\{[^}]*padding:12px 12px 12px 9px;min-height:0/);
});

test('Feedback table headers and rows share column geometry and unread dots do not shift titles',()=>{
 const css=read('admin.css'),js=read('admin.js');
 assert.match(css,/#panel-feedback :is\(\.table-header,\.feedback-row\)\{[^}]*column-gap:16px;padding-inline:11px 20px/);
 assert.match(css,/#panel-feedback :is\(\.table-header,\.feedback-row\)\{[^}]*grid-template-columns:minmax\(0,1fr\) repeat\(2,minmax\(0,10%\)\) minmax\(82px,10%\) minmax\(0,18%\) 36px/);
 assert.match(css,/\.feedback-row \.row-primary\{[^}]*padding-inline-start:17px/);
 assert.match(css,/\.feedback-row::before\{[^}]*grid-column:1;grid-row:1\/-1;align-self:center;justify-self:start/);
 assert.doesNotMatch(css,/\.feedback-row::before\{[^}]*(?:position:absolute|inset-inline-start)/);
 assert.ok(!css.includes('.row-primary strong::before'));
 assert.match(css,/\.row-meta\{display:flex;align-items:center;flex-wrap:wrap;gap:6px/);
 assert.ok(js.includes("primary.append(meta)"));
});

test('Feedback menu supports independent status changes and spam uses theme red',()=>{
 const js=read('admin.js'),css=read('feedback.css');
 assert.match(js,/Object\.entries\(statuses\)/);
 assert.match(js,/if\(status!==item\.status\)addAction/);
 assert.match(js,/async function updateRowStatus\(item,status\)/);
 assert.ok(!js.includes('more.disabled=!item.readSupported'));
 assert.match(css,/\.stat-card\[data-status="spam"\] \.stat-icon\{background:var\(--red-bg\);color:var\(--red\)\}/);
});

test('Recent inbox uses compact time, shared unread count and expanded hover area',()=>{
 const css=read('admin.css'),js=read('admin.js');
 assert.match(css,/\.overview-recent\{margin-inline:-12px\}/);
 assert.match(css,/\.recent-feedback-row\{\s*grid-template-columns:minmax\(0,1fr\) auto/);
 assert.match(css,/--unread-accent:#006be6/);
 assert.match(css,/--unread-accent:#469bff/);
 assert.match(js,/renderReadState\(row,meta,item,item\.title\+/);
 assert.match(js,/time\.title=dateText\(item\.createdAt\)/);
});

test('Legacy preview grid is isolated from the live administration inbox',()=>{
 const shared=read('feedback.css'),css=read('admin.css');
 for(const match of shared.matchAll(/([^{}]*(?:\.feedback-row|\.table-header|\.row-primary|\.row-text)[^{}]*)\{[^{}]*\}/g)){
   for(const selector of match[1].split(','))assert.match(selector,/:where\(body:not\(\.admin-only\)\)/);
 }
 assert.match(css,/@media\(max-width:800px\)\{[\s\S]*?#panel-feedback \.table-header\{display:none\}/);
 assert.match(css,/--stat-grid-columns:repeat\(5,minmax\(0,1fr\)\)/);
});

test('Taipei timestamps use 24-hour time and greetings change at all five boundaries',()=>{
 const window={};
 runInNewContext(read('admin-time.js'),{window});
 const t=window.L1nGAdminTime;
 const at=(hour,minute)=>'2026-12-14T'+hour+':'+minute+':00+08:00';
 assert.equal(t.timestamp(at('00','00')),'2026年12月14日 00:00（UTC+8）');
 assert.equal(t.timestamp('2026-12-13T15:52:00Z'),'2026年12月13日 23:52（UTC+8）');
 assert.equal(t.recent('2026-12-13T15:52:00Z'),'12/13 23:52');
 assert.equal(t.clock(at('00','00')),'00:00:00（UTC+8）');
 for(const [h,m,expected] of [['00','00','夜深了'],['04','59','夜深了'],['05','00','早安'],['10','59','早安'],['11','00','午安'],['12','59','午安'],['13','00','下午好'],['17','59','下午好'],['18','00','晚安'],['23','59','晚安']]){
   assert.equal(t.greeting(new Date(at(h,m))),expected+'，歡迎回來。');
 }
 assert.equal(t.timestamp(null),'未知');
 assert.equal(t.recent('invalid'),'未知');
 assert.match(read('admin.html'),/id="overview-greeting"/);
 assert.match(read('admin.js'),/L1nGAdminTime\.bindGreeting/);
});

test('Mobile uses the existing full date in the bottom row between source and status',()=>{
 const css=read('admin.css'),js=read('admin.js'),time=read('admin-time.js');
 assert.match(css,/grid-template-columns:auto minmax\(0,1fr\) auto;grid-template-rows:auto auto/);
 assert.match(css,/\.row-source\{\s*grid-column:1;grid-row:2/);
 assert.match(css,/\.row-date\{\s*grid-column:2;grid-row:2;text-align:center/);
 assert.match(css,/\.row-status\{grid-column:3;grid-row:2/);
 assert.match(css,/\.row-primary\{grid-column:1\/3;grid-row:1\}/);
 assert.match(js,/row.append\(el\('span','row-text row-date',dateText\(item.createdAt\)\)\)/);
 assert.doesNotMatch(css+js+time,/row-mobile-date|mobileTime\(|row-title/);
});

test('All six administration selects match their trigger width on desktop and mobile',()=>{
 const html=read('admin.html'),js=read('select-ui.js'),shared=read('feedback.css');
 const ids=Array.from(html.matchAll(/<select\b[^>]*\bid="([^"]+)"/g),m=>m[1]);
 assert.equal(ids.join(','),'site-filter,category-filter,read-filter,analytics-site,settings-theme,detail-status');
 assert.doesNotMatch(js,/#panel-feedback \.feedback-filter-grid/);
 const positionSource=js.slice(js.indexOf('function position(entry)'),js.indexOf('function refresh(entry)'));
 const measure=(width,left,top=80,viewport=390,admin=true)=>{
   const panel={hidden:false,style:{}},entry={panel,button:{getBoundingClientRect:()=>({width,left,top,bottom:top+38})}};
   const document={documentElement:{classList:{contains:()=>admin}}};
   runInNewContext(positionSource+'\nposition(entry)',{entry,document,innerWidth:viewport,innerHeight:800});
   return panel.style;
 };
 for(const [width,left,viewport] of [[118,16,390],[118,142,390],[118,268,390],[158,900,1280],[170,1050,1280],[110,200,390],[132,900,1280],[112,250,390],[358,16,390]]){
   const style=measure(width,left,80,viewport);
   assert.equal(style.width,width+'px');
   assert.equal(style.left,left+'px');
 }
 assert.equal(measure(110,275,730).bottom,'75px');
 assert.equal(measure(118,300).left,'272px');
 assert.equal(measure(500,0).width,'390px');
 assert.equal(measure(110,20,80,390,false).width,'180px');
 assert.match(shared,/\*\{box-sizing:border-box\}/);
 assert.match(shared,/\.l1ng-select-item\{[^}]*width:100%/);
});

test('Admin select and calendar chevrons rotate with their real expanded state',()=>{
 const shared=read('feedback.css'),css=read('admin.css'),html=read('admin.html'),js=read('select-ui.js'),date=read('admin-date-picker.js');
 assert.match(css,/\.l1ng-select-trigger>\.select-chevron\{[^}]*transition:transform \.18s ease/);
 assert.match(css,/\.l1ng-select-trigger\[aria-expanded="true"\]>\.select-chevron\{transform:rotate\(180deg\)/);
 assert.match(css,/\.admin-date-range-trigger \.admin-date-chevron\{[^}]*transition:transform \.18s ease/);
 assert.match(css,/\.admin-date-range-trigger\[aria-expanded="true"\] \.admin-date-chevron\{transform:rotate\(180deg\)/);
 assert.match(html,/<symbol id="ico-chevron-down" viewBox="0 0 16 16">/);
 assert.match(html,/class="i sm admin-date-chevron"[^>]*><use href="#ico-chevron-down"/);
 assert.match(js,/setAttribute\('aria-expanded','true'\)/);
 assert.match(js,/setAttribute\('aria-expanded','false'\)/);
 assert.match(date,/setAttribute\('aria-expanded','true'\)/);
 assert.match(date,/setAttribute\('aria-expanded','false'\)/);
 assert.match(shared,/@media\(prefers-reduced-motion:reduce\)\{\*,\*::before,\*::after\{[^}]*transition-duration:\.01ms/);
 assert.match(css,/\.settings-disclosure\[open\]:not\(\.is-closing\)>summary \.settings-chevron\{transform:rotate\(180deg\)/);
});

test('Both inbox views omit redundant unread text and share the multi-message count',()=>{
 const js=read('admin.js'),css=read('admin.css');
 const source=js.slice(js.indexOf('  function renderReadState('),js.indexOf('  const recentTime='));
 const render=runInNewContext(source+'\nrenderReadState',{el:(tag,className,textContent)=>({tag,className,textContent})});
 const cases=[
   [{readSupported:true,unread:false,unreadCount:3},false,''],
   [{readSupported:true,unread:true,unreadCount:0},true,''],
   [{readSupported:true,unread:true,unreadCount:1},true,''],
   [{readSupported:true,unread:true,unreadCount:2},true,'2 則新訊息'],
   [{readSupported:true,unread:true,unreadCount:3},true,'3 則新訊息'],
   [{readSupported:false,unread:true,unreadCount:3},false,'']
 ];
 for(const [item,unread,count] of cases){
   const attrs={},classes={},children=[];
   render({classList:{toggle:(key,value)=>classes[key]=value},setAttribute:(key,value)=>attrs[key]=value},{append:node=>children.push(node)},item,'查看回饋');
   assert.equal(classes['is-unread'],unread);
   assert.equal(attrs['aria-label'],'查看回饋'+(unread?'，未讀'+(count?'，'+count:''):''));
   assert.equal(children.length,count?1:0);
   if(count){assert.equal(children[0].className,'unread-count');assert.equal(children[0].textContent,count);}
 }
 assert.equal((js.match(/renderReadState\(row,meta,item,/g)||[]).length,3);
 assert.doesNotMatch(js+css,/unread-label/);
 assert.match(css,/\.unread-count\{[^}]*color:var\(--unread-accent\)/);
});


test('Overview text links share the homepage 3px motion without changing jump targets',()=>{
 const html=read('admin.html'),css=read('admin.css');
 const overview=html.slice(html.indexOf('id="panel-overview"'),html.indexOf('id="panel-analytics"'));
 assert.equal((overview.match(/class="link arrow-link-motion"/g)||[]).length,2);
 assert.match(overview,/class="link arrow-link-motion" data-jump="analytics" type="button">完整分析 →/);
 assert.match(overview,/class="link arrow-link-motion" data-jump="feedback" type="button">查看全部 →/);
 assert.match(css,/\.arrow-link-motion\{transition:color 0\.2s ease,transform 0\.2s ease\}/);
 assert.match(css,/\.arrow-link-motion:hover,\.admin-only \.arrow-link-motion:focus-visible\{color:var\(--primary-hover\);transform:translateX\(3px\)\}/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\s*\.admin-only \.arrow-link-motion\{transition:none\}\s*\.admin-only \.arrow-link-motion:hover,\.admin-only \.arrow-link-motion:focus-visible\{transform:none\}/);
});


test('Detail uses one compact compose dock and retains confirmation',()=>{
 const html=read('admin.html'),css=read('admin.css'),js=read('admin.js');
 const dock=html.slice(html.indexOf('id="detail-compose"'),html.indexOf('</aside>',html.indexOf('id="detail-compose"')));
 assert.match(dock,/id="admin-reply-label"[\s\S]*?id="detail-status"[\s\S]*?id="detail-delete"[\s\S]*?id="admin-reply-compose"[\s\S]*?id="admin-reply"[\s\S]*?id="admin-send"/);
 assert.doesNotMatch(html,/id="detail-update"|class="detail-foot"/);
 assert.doesNotMatch(css,/\.detail-foot|\.detail-status-actions|#detail-update/);
 assert.match(html,/id="confirm-delete"/);
 assert.match(js,/\$\('detail-status'\)\?\.addEventListener\('change',saveDetailStatus\)/);
 assert.match(css,/\.detail-compose-head>\.field-label \.optional\{display:none\}/);
});
test('Automatic status update keeps the drawer and draft, rolls back on failure, and locks actions',async()=>{
 const js=read('admin.js'),start=js.indexOf('  let detailMutation=null'),end=js.indexOf('  function populateDetail(',start);
 let release,reject,fail=false,requests=0,renders=0,refreshes=0,tagStatus='',notices=[];
 const item={id:'A',status:'progress',followUp:'conversation'},entry={...item};
 const nodes=Object.fromEntries(['detail-compose','detail-status','detail-delete','admin-send','admin-reply-label','admin-reply-compose','admin-reply'].map(id=>[id,{}]));
 nodes['admin-reply'].value='draft';nodes['detail-status'].value='done';
 const ctx={current:item,entries:[entry],statuses:{pending:'尚未處理',progress:'處理中',done:'已完成',spam:'垃圾訊息'},
   $:id=>nodes[id],window:{},api:(path,method,body)=>{requests++;assert.equal(path,'/feedback/A');assert.equal(method,'PATCH');assert.ok(['done','progress'].includes(body.status));return new Promise((resolve,rej)=>{release=resolve;reject=rej;});},
   updateDetailTags:i=>{tagStatus=i.status;},render:()=>renders++,refresh:async()=>{refreshes++;},notify:v=>notices.push(v)};
 const a=runInNewContext(js.slice(start,end)+'\n({saveDetailStatus,syncDetailStatus})',ctx);
 let pending=a.saveDetailStatus();
 assert.equal(nodes['detail-status'].disabled,true);assert.equal(nodes['detail-delete'].disabled,true);assert.equal(nodes['admin-send'].disabled,true);
 await a.saveDetailStatus();assert.equal(requests,1);
 release({ok:true});await pending;
 assert.equal(item.status,'done');assert.equal(entry.status,'done');assert.equal(tagStatus,'done');
 assert.equal(nodes['admin-reply-compose'].hidden,true);assert.equal(nodes['admin-reply-label'].hidden,true);
 assert.equal(nodes['detail-status'].disabled,false);assert.equal(nodes['detail-delete'].disabled,false);
 assert.equal(nodes['admin-reply'].value,'draft');assert.equal(renders,1);assert.equal(refreshes,1);
 nodes['detail-status'].value='progress';pending=a.saveDetailStatus();reject(Error('失敗'));await pending;
 assert.equal(item.status,'done');assert.equal(nodes['detail-status'].value,'done');assert.equal(nodes['admin-reply'].value,'draft');assert.equal(notices.at(-1),'失敗');
 nodes['detail-status'].value='progress';pending=a.saveDetailStatus();release({ok:true});await pending;
 assert.equal(nodes['admin-reply-compose'].hidden,false);assert.equal(nodes['admin-send'].disabled,false);
 a.syncDetailStatus({...item,followUp:'single'});assert.equal(nodes['admin-reply-compose'].hidden,true);assert.equal(nodes['detail-status'].disabled,false);
});


test('Status SVGs preserve card meanings, share option mapping and retire admin dots',()=>{
 const html=read('admin.html'),js=read('admin.js'),css=read('admin.css'),shared=read('feedback.css'),select=read('select-ui.js'),sk=read('admin-skeleton.js');
 const mapping=[...html.matchAll(/<option value="(pending|progress|done|spam)" data-icon="([^"]+)">/g)].map(m=>[m[1],m[2]]);
 assert.deepEqual(mapping,[['pending','clock'],['progress','refresh'],['done','check'],['spam','trash']]);
 for(const [status,name] of mapping){
   const card=html.match(new RegExp('data-status="'+status+'"[^>]*>[\\s\\S]*?</button>'))[0];
   assert.ok(card.includes('href="#ico-'+name+'"'));
 }
 assert.ok(html.includes("<symbol id=\"ico-refresh\" viewBox=\"0 0 24 24\"><path d=\"M19.794 16.5A9 9 0 1 1 18.364 5.636L21 8\"></path><path d=\"M21 3v5h-5\"></path></symbol>"));
 const src=js.slice(js.indexOf('  function statusBadge('),js.indexOf('  let toastTimer'));
 const options=mapping.map(([value,icon])=>({value,dataset:{icon}}));
 const badge=runInNewContext(src+'\nstatusBadge',{
  $:()=>({options}),el:(tag,cls,value)=>({tag,cls,value,children:[],append(...nodes){this.children.push(...nodes);}}),icon:name=>({name}),label:v=>v
 });
 for(const [status,name] of mapping){const b=badge(status);assert.equal(b.children[0].name,name);assert.equal(b.children[1].value,status);}
 assert.match(js,/status.append\(statusBadge\(item.status\)\)/);
 assert.match(js,/statusBadge\(item.status\),/);
 assert.match(select,/adminOption\(button,selected,text\)/);
 assert.match(select,/adminOption\(item,option,option.textContent.trim\(\)\)/);
 assert.match(select,/adminIcon\('chevron-down','select-chevron'\)/);
 assert.doesNotMatch(css+shared,/\.admin-only \.l1ng-select-trigger::after/);
 assert.match(shared,/:where\(body:not\(\.admin-only\)\) \.status-badge:before/);
 assert.match(css,/\.feedback-row\.is-unread::before\{visibility:visible\}/);
 assert.match(css,/width:132px;flex:0 0 132px/);
 assert.match(sk,/block\('admin-sk-tag','132px'\)/);
});


test('Feedback status filters bind only real statistic cards, never detail dropdowns',()=>{
 const js=read('admin.js'),select=read('select-ui.js'),css=read('admin.css');
 const make=status=>({dataset:{status},chosen:false,click:null,classList:{toggle(){}}});
 const cards=['all','pending','progress','done','spam'].map(make);
 for(const card of cards){card.classList.toggle=(cls,on)=>{assert.equal(cls,'chosen');card.chosen=on;};card.addEventListener=(type,fn)=>{assert.equal(type,'click');card.click=fn;};}
 const other=make('progress');other.addEventListener=()=>{throw Error('detail dropdown was bound as a filter');};
 let pages=[],saved=0,rendered=0;
 const document={querySelectorAll:selector=>selector==='#panel-feedback .stat-card[data-status]'?cards:[...cards,other]};
 const start=js.indexOf('  const statusFilterCards='),end=js.indexOf("  for (const id of ['search-input'",start);
 const ctx={document,filterStatus:'all',idList:['all','pending','progress','done','spam'],saveView:()=>saved++,showPage:p=>pages.push(p),render:()=>rendered++};
 const readState=runInNewContext(js.slice(start,end)+'\nsyncStatusFilterCards();()=>filterStatus',ctx);
 assert.equal(cards[0].chosen,true);assert.equal(other.click,null);
 assert.equal(readState(),'all');assert.equal(rendered,0);
 cards[2].click();assert.equal(readState(),'progress');assert.equal(cards[2].chosen,true);assert.equal(cards[0].chosen,false);assert.equal(saved,1);assert.equal(rendered,1);assert.deepEqual(pages,['feedback']);
 assert.doesNotMatch(js,/querySelectorAll\('\[data-status\]'\)/);
 assert.match(select,/target\.dataset\.feedbackStatus=option\.value/);
 assert.doesNotMatch(select,/target\.dataset\.status\b/);
 for(const status of ['pending','progress','done','spam'])assert.ok(css.includes('[data-feedback-status="'+status+'"]>.select-status-icon'));
});
test('Reply heading is non-interactive but still names the textarea',()=>{
 const html=read('admin.html'),js=read('admin.js'),select=read('select-ui.js');
 assert.match(html,/<span class="field-label" id="admin-reply-label" hidden>回覆匿名玩家/);
 assert.match(html,/<textarea id="admin-reply" aria-labelledby="admin-reply-label"/);
 assert.doesNotMatch(html,/<label\b[^>]*for="admin-reply"|<textarea\b[^>]*\bautofocus\b/);
 assert.doesNotMatch(js,/\$\('admin-reply'\)\??\.\s*focus\s*\(/);
 assert.match(select,/if\(document\.documentElement\.classList\.contains\('admin-document'\)\)select\.tabIndex=-1/);
});
test('Detail select pointer activation closes before mutation, never forces focus; keyboard return stays local',()=>{
 const js=read('select-ui.js');
 const make=()=>({children:[],dataset:{},attrs:{},classList:{add(){}},replaceChildren(){this.children=[];},appendChild(n){this.children.push(n);},setAttribute(k,v){this.attrs[k]=v;},addEventListener(k,f){this[k]=f;}});
 const options=[{value:'pending',textContent:'尚未處理',dataset:{icon:'clock'},selected:true},{value:'progress',textContent:'處理中',dataset:{icon:'refresh'},selected:false}];
 const button=make(),panel=make(),events=[],focus=[];
 button.focus=()=>focus.push('trigger');panel.hidden=false;
 const select={options,selectedIndex:0,disabled:false,value:'pending',getAttribute:()=>null,id:'detail-status',dispatchEvent(e){events.push(e.type);assert.equal(panel.hidden,true);}};
 const entry={select,button,panel};
 const document={documentElement:{classList:{contains:()=>true}},createElement:make,createElementNS:make};
 const start=js.indexOf('function adminIcon('),end=js.indexOf('function position(entry)');
 const refreshStart=js.indexOf('function refresh(entry)'),refreshEnd=js.indexOf('function enhance(select)');
 const ctx={document,opened:entry,close:()=>{panel.hidden=true;events.push('close');},position:()=>{},Event:class{constructor(type){this.type=type;}}};
 const refresh=runInNewContext(js.slice(start,end)+js.slice(refreshStart,refreshEnd)+'\nrefresh',ctx);
 refresh(entry);assert.equal(button.dataset.feedbackStatus,'pending');assert.equal(panel.children[1].dataset.feedbackStatus,'progress');
 panel.children[1].click({detail:1});
 assert.deepEqual(events,['close','input','change']);assert.equal(select.value,'progress');assert.deepEqual(focus,[]);
 events.length=0;panel.hidden=false;panel.children[0].click({detail:0});
 assert.deepEqual(events,['close','input','change']);assert.deepEqual(focus,['trigger']);
 events.length=0;focus.length=0;select.disabled=true;panel.children[1].click({detail:1});assert.deepEqual(events,[]);assert.deepEqual(focus,[]);
});


test('Refresh rotates the existing open-arc SVG until success or failure',async()=>{
 const html=read('admin.html'),css=read('admin.css'),shared=read('feedback.css'),js=read('admin.js');
 assert.match(html,/<symbol id="ico-refresh" viewBox="0 0 24 24"><path d="M19\.794 16\.5A9 9 0 1 1 18\.364 5\.636L21 8"><\/path><path d="M21 3v5h-5"><\/path>/);
 assert.match(html,/id="feedback-refresh" type="button" aria-busy="false"><svg class="i sm"><use href="#ico-refresh"/);
 assert.match(css,/\.feedback-refresh-button\[aria-busy="true"\]>\.i\{transform-origin:center;animation:l1ng-feedback-spin \.7s linear infinite\}/);
 assert.match(css,/@media\(prefers-reduced-motion:reduce\)\{\.admin-only \.feedback-refresh-button\[aria-busy="true"\]>\.i\{animation:none\}\}/);
 assert.match(shared,/@keyframes l1ng-feedback-spin\{to\{transform:rotate\(360deg\)\}\}/);
 const start=js.indexOf('  let listRefreshAgain=false;'),end=js.indexOf('  async function refreshVisibleDetail()',start);
 let resolve,reject,requests=0,rendered=0;
 const button={disabled:false,busy:'false',setAttribute(k,v){assert.equal(k,'aria-busy');this.busy=v;}};
 const status={textContent:''},rows={removeAttribute(){}},area={scrollTop:85};
 const ctx={listBusy:false,listLoaded:true,lastListCheck:0,knownRevisions:new Map(),current:null,feedbackReadFailed:false,entries:[],
  $:id=>({'feedback-refresh':button,'feedback-sync-status':status,'feedback-rows':rows}[id]),
  api:()=>{requests++;return new Promise((a,b)=>{resolve=a;reject=b;});},document:{querySelector:()=>area},
  revisionOf:()=>'',dismissToast(){},render(){rendered++;},notify(){},window:{L1nGAdminTime:{clock:()=> '20:00'}}};
 const refresh=runInNewContext(js.slice(start,end)+'\nrefresh',ctx);
 let pending=refresh({manual:true});
 assert.equal(button.disabled,true);assert.equal(button.busy,'true');assert.equal(status.textContent,'正在更新回饋…');
 await refresh({manual:true});assert.equal(requests,1);
 resolve({items:[]});await pending;assert.equal(button.disabled,false);assert.equal(button.busy,'false');assert.equal(rendered,1);assert.equal(area.scrollTop,85);
 pending=refresh({manual:true});assert.equal(button.busy,'true');reject(Error('network'));await pending;
 assert.equal(button.disabled,false);assert.equal(button.busy,'false');assert.match(status.textContent,/network/);
});

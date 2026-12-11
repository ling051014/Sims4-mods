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
  assert.match(html,/admin\.css\?v=20261212-admin-drawer-r1/);
  assert.match(html,/admin\.js\?v=20261212-admin-drawer-r1/);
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

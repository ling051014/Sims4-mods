// 局部骨架不讀取正式資料；用最小 DOM 驗證結構與獨立載入狀態。
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const read=name=>readFileSync(new URL('../'+name,import.meta.url),'utf8');
function setup(){
  function make(tag){
    const classes=new Set();
    return {tag,className:'',children:[],attributes:{},style:{setProperty(){}},classList:{toggle(k,v){v?classes.add(k):classes.delete(k)},contains:k=>classes.has(k)},
      append(...nodes){this.children.push(...nodes)},replaceChildren(...nodes){this.children=nodes},setAttribute(k,v){this.attributes[k]=v},removeAttribute(k){delete this.attributes[k]}};
  }
  const ids=new Map(),get=id=>{if(!ids.has(id))ids.set(id,make('div'));return ids.get(id)};
  const window={},document={getElementById:get,createElement:make,createElementNS:(ns,tag)=>Object.assign(make(tag),{namespaceURI:ns})};
  runInNewContext(read('admin-skeleton.js'),{window,document});return {s:window.L1nGAdminSkeleton,get};
}
test('Inbox placeholder reuses all six live grid columns and recent rows',()=>{
  const {s,get}=setup();s.inbox();
  const rows=get('feedback-rows').children;
  assert.equal(rows.length,4);assert.equal(rows[0].children.length,6);assert.equal(rows[0].inert,true);
  assert.match(rows[0].className,/feedback-row/);assert.match(rows[0].children[4].className,/row-date/);
  assert.equal(get('overview-recent').children.length,3);
  assert.equal(get('overview-recent').children[0].children.length,2);
  assert.equal(get('feedback-rows').attributes['aria-busy'],'true');
  s.busy('feedback-rows',false);assert.equal(get('feedback-rows').attributes['aria-busy'],undefined);
});
test('Details and GA4 placeholders reuse real shapes, not one rectangular mask',()=>{
  const {s,get}=setup();s.conversation();s.ranks('ga-pages');s.devices();s.chart('overview-chart');
  assert.equal(get('detail-body').children[0].children.length,3);
  assert.match(get('detail-body').children[0].children[1].className,/by-admin/);
  assert.equal(get('ga-pages').children.length,5);
  assert.match(get('ga-device').children[0].className,/donut/);
  assert.equal(get('overview-chart').children[1].children[0].tag,'svg');
});
test('Independent data values and existing shared animation',()=>{
  const {s,get}=setup();s.value('ov-users',true);s.value('ov-pending',true);s.value('ov-users',false);
  assert.equal(get('ov-pending').classList.contains('admin-sk-value'),true);
  assert.equal(get('ov-users').classList.contains('admin-sk-value'),false);
  const ga=read('ga4-dashboard.js'),css=read('admin.css'),html=read('admin.html'),admin=read('admin.js');
  assert.match(ga,/overviewValues=\['ov-users','ov-views','ov-downloads'\]/);
  assert.match(admin,/if\(!listLoaded\)return;/);
  assert.match(html,/site-skeleton\.css\?v=/);
  assert.ok(html.indexOf('admin-skeleton.js')<html.indexOf('admin.js'));
  assert.doesNotMatch(css,/feedback-skeleton-row|ga4-first-loading|l1ng-dashboard-pulse/);
});


test('Detail controls skeleton uses the compact two-control layout and cleans up',()=>{
 const {s,get}=setup();s.detailControls(true);
 assert.equal(get('detail-compose-placeholder').hidden,false);
 assert.equal(get('detail-compose-placeholder').children.length,2);
 assert.equal(get('detail-send-placeholder').hidden,false);
 assert.equal(get('detail-compose').attributes['aria-busy'],'true');
 s.detailControls(false);assert.equal(get('detail-compose-placeholder').hidden,true);
 assert.equal(get('detail-compose-placeholder').children.length,0);
 assert.equal(get('detail-send-placeholder').hidden,true);
 assert.equal(get('detail-compose').attributes['aria-busy'],undefined);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const folder=new URL('../L1nG/feedback/',import.meta.url);
function load(file,host='home.by-l1ng.com',fetcher=()=>{throw Error('unexpected fetch')}) {
  const window={location:{hostname:host,origin:'https://'+host}};
  const context={window,fetch:fetcher,URL,Intl,AbortController,setTimeout,clearTimeout,navigator:{onLine:true}};
  vm.runInNewContext(fs.readFileSync(new URL(file,folder),'utf8'),context,{filename:file});
  return window;
}
const response=(data,status=200)=>({
  status,ok:status>=200&&status<300,redirected:false,
  url:'https://home.by-l1ng.com/feedback/admin-api/feedback',
  headers:{get:()=> 'application/json; charset=utf-8'},
  json:async()=>data
});
test('countries are Traditional Chinese and unknown labels remain intact',()=>{
  const window=load('ga4-country-labels.js');
  for(const [raw,want] of Object.entries({
    Ireland:'愛爾蘭',Taiwan:'臺灣',Japan:'日本',Germany:'德國',
    'South Korea':'南韓','United States':'美國','Czech Republic':'捷克',
    '(not set)':'未設定',Atlantis:'Atlantis'
  }))assert.equal(window.L1nGGa4Countries.label(raw),want,raw);
});
test('read-only GET retries one transient network failure',async()=>{
  let calls=0;
  const window=load('admin-network.js','home.by-l1ng.com',async()=>{
    if(++calls===1)throw new TypeError('Failed to fetch');
    return response({ok:true,items:[]});
  });
  const result=await window.L1nGAdminNetwork.requestJSON('/feedback/admin-api/feedback');
  assert.equal(result.ok,true);
  assert.equal(calls,2);
});
test('mutations are never retried',async()=>{
  let calls=0;
  const window=load('admin-network.js','home.by-l1ng.com',async()=>{calls++;throw new TypeError('offline')});
  await assert.rejects(window.L1nGAdminNetwork.requestJSON('/feedback/admin-api/feedback',{
    method:'POST',body:'{}'}),/連線未完成/);
  assert.equal(calls,1);
});
test('access rejection never retries',async()=>{
  let calls=0;
  const window=load('admin-network.js','home.by-l1ng.com',async()=>{
    calls++;return response({ok:false,error:'FORBIDDEN'},403);
  });
  await assert.rejects(window.L1nGAdminNetwork.requestJSON('/feedback/ga4-api'),/驗證/);
  assert.equal(calls,1);
});
test('preview environment does not contact private production APIs',async()=>{
  let calls=0;
  const window=load('admin-network.js','raw.githack.com',async()=>{calls++;return response({ok:true})});
  await assert.rejects(window.L1nGAdminNetwork.requestJSON('/feedback/admin-api/feedback'),/預覽模式/);
  assert.equal(calls,0);
});

test('Access AJAX request uses same-origin cookies and XMLHttpRequest header',async()=>{
  let options;
  const window=load('admin-network.js','home.by-l1ng.com',async(_url,init)=>{
    options=init;
    return response({ok:true,items:[]});
  });
  await window.L1nGAdminNetwork.requestJSON('/feedback/admin-api/feedback');
  assert.equal(options.credentials,'same-origin');
  assert.equal(options.redirect,'manual');
  assert.equal(options.headers['X-Requested-With'],'XMLHttpRequest');
});
test('Access login redirect is treated as authentication, not as failed network',async()=>{
  let calls=0;
  const window=load('admin-network.js','home.by-l1ng.com',async()=>{
    calls++;
    return {type:'opaqueredirect',status:0,url:'',headers:{get:()=>null}};
  });
  await assert.rejects(window.L1nGAdminNetwork.requestJSON('/feedback/admin-api/feedback'),
    error=>error.kind==='auth');
  assert.equal(calls,1);
});
test('unauthorized Access response does not retry',async()=>{
  let calls=0;
  const window=load('admin-network.js','home.by-l1ng.com',async()=>{
    calls++;
    return response({ok:false,error:'UNAUTHORIZED'},401);
  });
  await assert.rejects(window.L1nGAdminNetwork.requestJSON('/feedback/admin-api/feedback'),
    error=>error.kind==='auth');
  assert.equal(calls,1);
});

test('Access toast links remain clickable without enabling clicks on ordinary toasts',()=>{
  const css=fs.readFileSync(new URL('admin.css',folder),'utf8');
  const js=fs.readFileSync(new URL('admin.js',folder),'utf8');
  assert.match(css,/\.admin-only \.toast\.show\[data-kind="auth"\]\s*\{pointer-events:auto\}/);
  assert.match(js,/retry\.href='\/feedback\/admin\.html'/);
  assert.match(js,/logout\.href='\/cdn-cgi\/access\/logout'/);
  assert.doesNotMatch(css,/\.admin-only \.toast\.show\s*\{pointer-events:auto\}/);
});

test('dashboard time service handles Taipei midnight and calendar boundaries',()=>{
  const time=load('admin-time.js').L1nGAdminTime;
  assert.equal(time.timeZone,'Asia/Taipei');
  assert.equal(time.today(new Date('2026-10-19T15:59:59Z')),'2026-10-19');
  assert.equal(time.today(new Date('2026-10-19T16:00:00Z')),'2026-10-20');
  assert.equal(time.today(new Date('2025-12-31T16:00:00Z')),'2026-01-01');
  assert.equal(time.daysBefore('2026-03-01',1),'2026-02-28');
  assert.equal(time.daysBefore('2024-03-01',1),'2024-02-29');
  assert.equal(time.daysBefore('2026-01-01',29),'2025-12-03');
  assert.throws(()=>time.daysBefore('2026-02-30',1),/無效的日期/);
  assert.match(time.timestamp('2026-10-19T16:00:00.000Z'),/UTC\+8/);
  assert.match(time.clock(new Date('2026-10-19T16:00:00Z')),/UTC\+8/);
});
test('admin and GA4 views use shared Taipei time service',()=>{
  const admin=fs.readFileSync(new URL('admin.js',folder),'utf8');
  const ga4=fs.readFileSync(new URL('ga4-dashboard.js',folder),'utf8');
  const html=fs.readFileSync(new URL('admin.html',folder),'utf8');
  assert.match(admin,/const dateText = window\.L1nGAdminTime\.timestamp/);
  assert.match(admin,/window\.L1nGAdminTime\.clock\(\)/);
  assert.match(ga4,/const \{today,daysBefore\}=window\.L1nGAdminTime/);
  assert.match(ga4,/window\.L1nGAdminTime\.timestamp\(new Date\(\)\)/);
  assert.doesNotMatch(ga4,/getFullYear\(\)|getMonth\(\)|getDate\(\)/);
  assert.ok(html.indexOf('admin-time.js?')<html.indexOf('admin.js?'));
  assert.ok(html.indexOf('admin-time.js?')<html.indexOf('ga4-dashboard.js?'));
});


test('GA4 daily trend retains gaps and distinguishes a reported zero from an absent day',()=>{
  const service=load('admin-time.js').L1nGAdminTime;
  const timeline=service.normalizeDailyTrend(
    {startDate:'2026-10-18',endDate:'2026-10-20'},
    [{date:'20261018',value:5},{date:'20261019',value:0}]
  );
  assert.deepEqual(Array.from(timeline,item=>[item.date,item.value,item.reported]),[
    ['20261018',5,true],['20261019',0,true],['20261020',null,false]
  ]);
  const leap=service.normalizeDailyTrend(
    {startDate:'2024-02-28',endDate:'2024-03-01'},
    [{date:'20240229',value:3}]
  );
  assert.deepEqual(Array.from(leap,item=>item.date),['20240228','20240229','20240301']);
  assert.equal(leap[0].value,null);
  assert.equal(leap[1].value,3);
  assert.throws(()=>service.normalizeDailyTrend({startDate:'2026-11-02',endDate:'2026-11-01'},[]));
});
test('GA4 chart distinguishes missing days and separates line segments',()=>{
  const ga4=fs.readFileSync(new URL('ga4-dashboard.js',folder),'utf8');
  assert.match(ga4,/normalizeDailyTrend\(data\.range,data\.trend\)/);
  assert.match(ga4,/const segments=\[\]/);
  assert.match(ga4,/detailValue\.textContent=missing\?'未取得資料'/);
  assert.doesNotMatch(ga4,/data\.trend\s*\.map\([^)]*\|\|0/);
});

test('GA4 chart selection does not reference missing before initialization',()=>{
  const code=fs.readFileSync(new URL('ga4-dashboard.js',folder),'utf8');
  const show=code.match(/function show\(index,withTooltip=false\) \{([\s\S]*?)\n    \}\n    function hideFloating/);
  assert.ok(show,'Chart selection handler exists');
  const body=show[1];
  assert.ok(body.indexOf('const missing=record.value===null;')>=0);
  assert.ok(body.indexOf('const missing=record.value===null;')<body.indexOf("marker.style.display=missing"));
});

test('download item labels cover changelog and latest translation',()=>{
  const js=fs.readFileSync(new URL('ga4-dashboard.js',folder),'utf8');
  assert.match(js,/r_v05_changelog/);
  assert.match(js,/t_nc4t_lifetime_cht/);
  assert.match(js,/x\.unclassified\?'未分類下載/);
});

test('analytics dashboard layout and card links follow the report hierarchy',()=>{
  const html=fs.readFileSync(new URL('admin.html',folder),'utf8');
  const css=fs.readFileSync(new URL('admin.css',folder),'utf8');
  const script=fs.readFileSync(new URL('ga4-dashboard.js',folder),'utf8');
  const order=['analytics-traffic','analytics-devices','analytics-countries','analytics-pages','analytics-downloads'];
  let previous=-1;
  for(const id of order){
    const position=html.indexOf('id="'+id+'"');
    assert.ok(position>previous,'Report section order: '+id);
    previous=position;
  }
  for(const id of ['analytics-traffic','analytics-pages','analytics-downloads','analytics-countries']){
    assert.ok(html.includes('data-analytics-target="'+id+'"'),id+' has a summary-card link');
  }
  assert.match(html,/class="range-btn active" data-range="7"/);
  assert.doesNotMatch(html,/class="range-btn active" data-range="30"/);
  assert.match(script,/let chosenRange='7',requestId=0/);
  assert.match(script,/querySelectorAll\('\[data-analytics-target\]'\)/);
  assert.match(css,/@media\(max-width:700px\)\{\s*\.admin-only #panel-analytics \.ga-chart-readout\{display:flex\}/);
});

test('GA4 SVG focus has no border and chart readout mounts only on mobile',()=>{
  const css=fs.readFileSync(new URL('admin.css',folder),'utf8');
  const js=fs.readFileSync(new URL('ga4-dashboard.js',folder),'utf8');
  assert.match(css,/\.ga-chart-scroll svg:focus,\.admin-only \.ga-chart-scroll svg:focus-visible\{outline:none\}/);
  assert.match(js,/if\(mobile\.matches\)root\.insertBefore\(readout,scroll\)/);
  assert.match(js,/else readout\.remove\(\)/);
  assert.match(js,/chartMediaCleanups\.get\(root\)\?\.\(\)/);
});

test('Game feedback campaign is fixed, cleaned before consent, and never forwards arbitrary query values',()=>{
 const cookie=fs.readFileSync(new URL('../cookie-consent.js',folder),'utf8');
 const analytics=fs.readFileSync(new URL('../analytics.js',folder),'utf8');
 const start=cookie.indexOf('  let gameFeedbackEntry = false;');
 const end=cookie.indexOf('  const regionUrl',start);
 assert.ok(start>=0&&end>start);
 const detect=(href,production=true,embedded=false)=>{
   const location=new URL(href);let cleaned=null;
   const detected=vm.runInNewContext(cookie.slice(start,end)+'\n gameFeedbackEntry',{URL,location,production,embedded,history:{state:{},replaceState:(state,title,url)=>{cleaned=url;}}});
   return {detected,cleaned};
 };
 const query='utm_source=the_sims_4&utm_medium=in_game&utm_campaign=realdate_feedback';
 const origin='https://realdate.by-l1ng.com';
 assert.deepEqual(detect(origin+'/feedback?'+query+'&other=private#section'),{detected:true,cleaned:'/feedback?other=private#section'});
 assert.equal(detect(origin+'/feedback?'+query+'&utm_source=other').detected,false);
 assert.equal(detect(origin+'/feedback?'+query.replace('in_game','unknown')).detected,false);
 assert.equal(detect(origin+'/download?'+query).detected,false);
 assert.equal(detect(origin+'/feedback?'+query,false).detected,false);
 assert.equal(detect(origin+'/feedback?'+query,true,true).detected,false);
 assert.match(cookie,/if \(!production \|\| analyticsLoaded \|\| !permittedToTrack\(\) \|\| embedded\) return;/);
 assert.match(cookie,/if \(gameFeedbackEntry\) script.dataset.gameFeedbackEntry = 'true'/);
 assert.match(cookie,/gameFeedbackEntry = false;\s+forgetAnalyticsCookies\(\)/);
 const run=(marked)=>{
   const location=new URL(origin+'/feedback?receipt=private');
   const window={location};
   const document={currentScript:{dataset:marked?{gameFeedbackEntry:'true'}:{}},title:'Feedback',createElement:()=>({}),head:{appendChild(){}},addEventListener(){}};
   vm.runInNewContext(analytics,{window,document,URL});
   return window.dataLayer.find(args=>args[0]==='config')[2];
 };
 const config=run(true);
 assert.equal(config.campaign_source,'the_sims_4');assert.equal(config.campaign_medium,'in_game');assert.equal(config.campaign_name,'realdate_feedback');
 assert.equal(config.page_location,origin+'/feedback');
 assert.equal(run(false).campaign_source,undefined);
 const dashboard=fs.readFileSync(new URL('ga4-dashboard.js',folder),'utf8');
 assert.ok(dashboard.includes("if (raw === 'the_sims_4 / in_game') return '模擬市民 4／遊戲內轉跳'"));
});

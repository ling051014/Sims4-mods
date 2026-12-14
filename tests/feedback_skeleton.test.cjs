// 回饋表單骨架依初始化後的預設欄位順序，並沿用全站退場。
const {readFileSync}=require("node:fs");
const {join}=require("node:path");
const {runInNewContext}=require("node:vm");
const assert=require("node:assert/strict");
const test=require("node:test");
const root=join(__dirname,"..");
const read=p=>readFileSync(join(root,p),"utf8");
test("RealDate 回饋骨架對應標題、欄位型態、預設可見狀態及手機斷點",()=>{
  const source=read("site-skeleton.js"),css=read("site-skeleton.css"),html=read("L1nG/RealDate/feedback.html"),live=read("L1nG/feedback/realdate-feedback-live.js");
  let skeleton,removed=false;
  const window={};
  const document={currentScript:{dataset:{skeletonLayout:"realdate-content",skeletonAuto:"manual"},insertAdjacentElement(_,n){skeleton=n}},createElement(){return{innerHTML:"",setAttribute(){},classList:{add(){}},addEventListener(){},remove(){removed=true}}}};
  runInNewContext(source,{document,window,matchMedia:()=>({matches:true}),requestAnimationFrame:fn=>fn()});
  assert.deepEqual(Array.from(skeleton.innerHTML.matchAll(/data-sk-field="([^"]+)"/g),m=>m[1]),["type","target","module-version","game-version","title","message","attachment","reply","contact","verification"]);
  assert.equal((skeleton.innerHTML.match(/class="sk-feedback-choice"/g)||[]).length,3);
  assert.equal((skeleton.innerHTML.match(/class="sk-feedback-reply"/g)||[]).length,2);
  assert.match(skeleton.innerHTML,/data-sk-field="title"[\s\S]*?sk-feedback-input[\s\S]*?data-sk-field="message"[\s\S]*?sk-feedback-textarea/);
  assert.match(html,/id="title-field"[\s\S]*?id="message-field"/);
  assert.match(live,/targetSelect\.value='mod'/);
  assert.match(live,/category='bug'/);
  assert.match(css,/@media\(max-width:900px\)[\s\S]*?sk-feedback-layout[^}]*grid-template-columns:1fr/);
  assert.match(css,/@media\(max-width:600px\)[\s\S]*?sk-feedback-replies[^}]*grid-template-columns:1fr/);
  assert.match(html,/site-skeleton\.js\?v=20261214-feedback-skeleton-r1/);
  window.L1nGSkeleton.ready();assert.equal(removed,true);
});

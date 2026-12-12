// Offline regression for shared feedback placeholders and public release dates.
import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
test('Both feedback forms use matching English placeholders and the same Traditional Chinese reply',()=>{
 const genealogy=read('GenealogyExporter/genealogy.html');
 const realdate=read('RealDate/feedback.html');
 const en=JSON.parse(read('GenealogyExporter/locales/en.json')).messages;
 const window={};
 runInNewContext(read('feedback/feedback-i18n.js'),{window,document:{readyState:'loading',addEventListener(){}}});
 const translate=window.L1nGFeedbackI18n.translateFor;
 const placeholder=(html,id)=>{
   const tag=html.match(new RegExp('<textarea\\b[^>]*\\bid="'+id+'"[^>]*>'))?.[0];
   const value=tag?.match(/placeholder="([^"]+)"/)?.[1];
   assert.ok(value,id+' is missing its placeholder');
   return value;
 };
 for(const [genealogyId,realdateId,expected] of [
   ['genealogyFeedbackMessage','message-field','Describe what happened, the steps to reproduce it, or your suggestion…'],
   ['genealogyFeedbackReply','visitor-reply','Add details, reply, or explain the outcome…'],
   ['genealogyFeedbackReceipt','restore-token','Paste your full private receipt']
 ]){
   const source=placeholder(genealogy,genealogyId);
   const rdSource=placeholder(realdate,realdateId);
   assert.equal(en[source],expected);
   assert.equal(translate(rdSource,'en'),expected);
   assert.equal(translate(rdSource,'zh-Hant'),rdSource);
   if(realdateId!=='restore-token')assert.equal(rdSource,source);
 }
});


test('RealDate translation stabilizes and restores text and placeholders on language changes',()=>{
 const pending=[], observers=[];
 const notify=()=>{for(const observer of observers)if(observer.active)observer.callback();};
 let value='等待管理員回覆';
 const node={parentElement:{closest(){return null;}},get nodeValue(){return value;},set nodeValue(v){value=v;notify();}};
 const attrs={placeholder:'補充問題、回覆或說明結果⋯⋯'};
 const field={hasAttribute:k=>k in attrs,getAttribute:k=>attrs[k],setAttribute(k,v){attrs[k]=v;notify();}};
 const root={querySelectorAll:()=>[field]};
 const document={
   readyState:'complete',documentElement:{dataset:{language:'zh-Hant'}},
   getElementById:id=>id==='realdate-preview'?root:null,
   createTreeWalker(){let seen=false;return{nextNode(){if(seen)return null;seen=true;return node;}};},
   querySelectorAll:()=>[]
 };
 const window={};
 class MutationObserver{
   constructor(callback){this.callback=callback;observers.push(this);}
   observe(){this.active=true;}
   disconnect(){this.active=false;}
 }
 const flush=()=>{let count=0;while(pending.length){assert.ok(++count<=12,'Translation did not stabilize');pending.shift()();}};
 const lang=language=>{document.documentElement.dataset.language=language;notify();flush();};
 runInNewContext(read('feedback/feedback-i18n.js'),{window,document,NodeFilter:{SHOW_TEXT:4},MutationObserver,AbortController,queueMicrotask:f=>pending.push(f)});
 flush();
 assert.equal(value,'等待管理員回覆');
 lang('en');
 assert.equal(value,window.L1nGFeedbackI18n.translateFor('等待管理員回覆','en'));
 assert.equal(attrs.placeholder,'Add details, reply, or explain the outcome…');
 lang('zh-Hant');
 assert.equal(value,'等待管理員回覆');
 assert.equal(attrs.placeholder,'補充問題、回覆或說明結果⋯⋯');
 lang('en');
 node.nodeValue='私人憑證無效或查無資料。';flush();
 assert.equal(value,'Invalid private receipt or feedback not found.');
 lang('zh-Hant');
 assert.equal(value,'私人憑證無效或查無資料。');
 window.L1nGFeedbackI18n.dispose();flush();
});

test('RealDate direct and routed feedback use the same version of every script',()=>{
 const pages=['index','gameplay','download','compatibility','changelog','roadmap','faq','feedback'];
 const getVersion=(html,script)=>html.match(new RegExp(script.replace('.', '\\.').replace('-', '\\-')+'\\?v=([^"]+)'))?.[1];
 const feedback=read('RealDate/feedback.html');
 const version=getVersion(feedback,'realdate-router.js');
 assert.ok(version);
 for(const page of pages)assert.equal(getVersion(read('RealDate/'+page+'.html'),'realdate-router.js'),version,page);
 for(const name of ['realdate-select-ui.js','feedback-core.js','realdate-feedback-live.js','feedback-i18n.js'])assert.equal(getVersion(feedback,name),version,name);
 const router=read('RealDate/realdate-router.js');
 assert.ok(router.includes("url.searchParams.set('v', assetVersion)"));
 assert.ok(router.includes("new URL(script.src).searchParams.get('v')"));
});

test('Homepage release dates use a versioned fragment and US abbreviated dates',()=>{
 const script=read('changelog.js');
 assert.ok(script.includes('fetch(changelogURL'));
 assert.ok(script.includes('changelogURL.searchParams.set("v"'));
 const fmt=new Intl.DateTimeFormat('en-US',{month:'short',day:'numeric',year:'numeric',timeZone:'UTC'});
 const matches=[...read('changelog.html').matchAll(/<time class="home-update-date" datetime="(\d{4}-\d{2}-\d{2})"><span data-lang="zh-Hant">[^<]+<\/span><span data-lang="en">([^<]+)<\/span><\/time>/g)];
 assert.ok(matches.length>0);
 for(const match of matches)assert.equal(match[2],fmt.format(new Date(match[1]+'T00:00:00Z')));
 const version=read('home.html').match(/changelog\.js\?v=([^"]+)/)?.[1];
 assert.ok(version);
 assert.ok(read('home-en.html').includes('changelog.js?v='+version));
 assert.ok(script.includes('englishDate.format(new Date(item.dataset.releaseDate'));
});

test('Feedback titles reuse existing fields, validate before submission, and use the new endpoint',async()=>{
 const rd=read('RealDate/feedback.html'), gen=read('GenealogyExporter/genealogy.html');
 for(const [html,id,bodyId] of [[rd,'title-field','message-field'],[gen,'genealogyFeedbackSubject','genealogyFeedbackMessage']]){
   const input=html.match(new RegExp('<input[^>]*id="'+id+'"[^>]*>'))?.[0];
   assert.ok(input);assert.match(input,/maxlength="80"/);assert.match(input,/\brequired\b/);
   assert.match(input,/placeholder="請簡短描述回饋主題"/);
   assert.ok(html.indexOf('id="'+id+'"')<html.indexOf('id="'+bodyId+'"'));
 }
 const windows={location:{hostname:'realdate.by-l1ng.com'}};
 let request;
 runInNewContext(read('feedback/feedback-core.js'),{window:windows,FormData,fetch:async(url,options)=>{request={url,options};return {ok:true,json:async()=>({ok:true})};}});
 const core=windows.L1nGFeedbackCore;
 assert.equal(core.checkTitle(' ').valid,false);
 assert.equal(core.checkTitle('字'.repeat(81)).valid,false);
 assert.equal(core.checkTitle('字'.repeat(80)).valid,true);
 assert.equal(core.checkTitle('a\nb').valid,false);
 const title='字'.repeat(80);
 await core.submit(core.normalizeFeedback({source:'RealDate',title,message:'Test feedback details'}),'offline-token');
 assert.ok(request.url.endsWith('/v2/feedback'));assert.equal(request.options.body.get('title'),title);
 for(const [locale,titleWord,ph] of [['en','Title','Briefly describe your feedback'],['zh-CN','标题','请简短描述反馈主题'],['zh-TW','標題','請簡短描述回饋主題']]){
   const messages=JSON.parse(read('GenealogyExporter/locales/'+locale+'.json')).messages;
   assert.equal(messages['標題'],titleWord);assert.equal(messages['請簡短描述回饋主題'],ph);assert.ok(messages['請填寫有效的回饋標題。']);
 }
 const window={};runInNewContext(read('feedback/feedback-i18n.js'),{window,document:{readyState:'loading',addEventListener(){}}});
 assert.equal(window.L1nGFeedbackI18n.translateFor('標題','en'),'Title');
 assert.equal(window.L1nGFeedbackI18n.translateFor('請簡短描述回饋主題','en'),'Briefly describe your feedback');
 assert.ok(read('feedback/realdate-feedback-live.js').includes('title:title.text'));
 assert.ok(read('GenealogyExporter/genealogy-feedback.js').includes('title: checkedTitle.text'));
 assert.ok(read('feedback/admin.js').includes('[item.title,item.message,item.id'));
 assert.doesNotMatch(read('feedback/admin.css'),/\.detail-head h2\{[^}]*max-height/);
});

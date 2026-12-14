/* 網站共用自訂下拉選單：保留原生 select 作為資料與鍵盤語義來源。 */
(()=>{'use strict';
const registry=new Map();let opened=null;
function close(){if(!opened)return;opened.panel.hidden=true;opened.button.setAttribute('aria-expanded','false');opened=null;}
function adminIcon(name,cls){
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('class','i sm '+cls);svg.setAttribute('aria-hidden','true');
 const use=document.createElementNS('http://www.w3.org/2000/svg','use');
 use.setAttribute('href','#ico-'+name);svg.appendChild(use);return svg;
}
function adminOption(target,option,text){
 const label=document.createElement('span');label.className='select-label';label.textContent=text;
 if(option?.dataset.icon){
  target.dataset.feedbackStatus=option.value;
  target.appendChild(adminIcon(option.dataset.icon,'select-status-icon'));
 }else delete target.dataset.feedbackStatus;
 target.appendChild(label);
}
function position(entry){
 if(!entry||entry.panel.hidden)return;
 const r=entry.button.getBoundingClientRect();
 // 管理中心的所有選單直接沿用觸發器寬度；舊預覽保留原有最小寬度。
 const admin=document.documentElement.classList.contains('admin-document');
 const width=admin?Math.min(r.width,innerWidth):Math.min(Math.max(180,r.width),Math.max(1,innerWidth-20));
 const gutter=admin?0:10;
 const left=Math.max(gutter,Math.min(r.left,innerWidth-width-gutter));
 const roomBelow=innerHeight-r.bottom,roomAbove=r.top;
 const below=roomBelow>210||roomBelow>=roomAbove;
 const max=Math.min(320,Math.max(110,(below?roomBelow:roomAbove)-14));
 entry.panel.style.width=width+'px';
 entry.panel.style.left=left+'px';
 entry.panel.style.maxHeight=max+'px';
 entry.panel.style.top=below?(r.bottom+5)+'px':'';
 entry.panel.style.bottom=below?'':(innerHeight-r.top+5)+'px';
}
function refresh(entry){
 const {select,button,panel}=entry;
 const selected=select.options[select.selectedIndex],text=selected?selected.textContent.trim():'請選擇';
 const admin=document.documentElement.classList.contains('admin-document');
 if(admin){
  button.replaceChildren();adminOption(button,selected,text);
  button.appendChild(adminIcon('chevron-down','select-chevron'));
 }else button.textContent=text;
 button.disabled=select.disabled;
 if(admin&&button.disabled&&opened===entry)close();
 button.setAttribute('aria-label',(select.getAttribute('aria-label')||select.id||'選擇')+'：'+text);
 panel.replaceChildren();
 for(const option of select.options){
  if(option.disabled||option.hidden)continue;
  const item=document.createElement('button');item.type='button';item.className='l1ng-select-item';item.role='option';if(admin)adminOption(item,option,option.textContent.trim());else item.textContent=option.textContent.trim();item.setAttribute('aria-selected',String(option.selected));
  if(option.selected)item.classList.add('selected');
  item.addEventListener('click',event=>{
   if(select.disabled)return;
   // 先收合管理中心選單，再觸發自動儲存，避免重建仍開啟的選項。
   if(admin)close();
   select.value=option.value;select.dispatchEvent(new Event('input',{bubbles:true}));select.dispatchEvent(new Event('change',{bubbles:true}));
   refresh(entry);if(!admin)close();
   // 指標操作不強制還原焦點；鍵盤操作僅還原自己的觸發器。
   if((!admin||event.detail===0)&&!button.disabled)button.focus({preventScroll:true});
  });panel.appendChild(item);
 }
 position(entry);
}
function enhance(select){
 if(registry.has(select)||select.multiple||select.size>1)return;
 const wrapper=document.createElement('span');wrapper.className='l1ng-select';
 const button=document.createElement('button');button.type='button';button.className='l1ng-select-trigger';button.setAttribute('aria-haspopup','listbox');button.setAttribute('aria-expanded','false');
 const panel=document.createElement('div');panel.className='l1ng-select-panel';panel.role='listbox';panel.hidden=true;
 wrapper.appendChild(button);select.insertAdjacentElement('afterend',wrapper);document.body.appendChild(panel);
 select.classList.add('l1ng-select-native');
 if(document.documentElement.classList.contains('admin-document'))select.tabIndex=-1;
 const entry={select,button,panel};registry.set(select,entry);
 window.L1nGRefreshSelect=window.L1nGRefreshSelect||((node)=>{const e=registry.get(node);if(e)refresh(e);});
 button.addEventListener('click',()=>{if(opened===entry){close();return;}close();refresh(entry);panel.hidden=false;opened=entry;button.setAttribute('aria-expanded','true');position(entry)});
 button.addEventListener('keydown',e=>{if(e.key==='ArrowDown'||e.key==='Enter'||e.key===' '){if(!opened){e.preventDefault();button.click();}else if(e.key==='ArrowDown'){e.preventDefault();panel.querySelector('button')?.focus()}}});
 panel.addEventListener('keydown',e=>{const choices=Array.from(panel.querySelectorAll('button'));const idx=choices.indexOf(document.activeElement);if(e.key==='Escape'){e.preventDefault();close();button.focus()}else if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();choices[Math.max(0,Math.min(choices.length-1,idx+(e.key==='ArrowDown'?1:-1)))]?.focus()}});
 select.addEventListener('change',()=>refresh(entry));
 select.addEventListener('input',()=>refresh(entry));
 new MutationObserver(()=>refresh(entry)).observe(select,{childList:true,subtree:true,attributes:true,attributeFilter:['disabled','selected','hidden']});
 refresh(entry);
}
function init(){document.querySelectorAll('select:not([data-native-select])').forEach(enhance);}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
document.addEventListener('pointerdown',e=>{if(opened&&!opened.panel.contains(e.target)&&!opened.button.contains(e.target))close()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
document.addEventListener('scroll',()=>{if(opened)position(opened)},{capture:true,passive:true});
window.addEventListener('resize',()=>{if(opened)position(opened)});
})();
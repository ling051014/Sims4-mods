/* 管理中心局部骨架：只產生資料佔位，沿用正式元件的版型及全站 shimmer。 */
(() => {
  'use strict';
  const $=id=>document.getElementById(id);
  const node=(tag,cls)=>{const n=document.createElement(tag);if(cls)n.className=cls;return n;};
  function block(cls='',width){
    const n=node('span','l1ng-sk-block admin-sk-block '+cls);
    if(width)n.style.setProperty('--admin-sk-width',width);
    n.setAttribute('aria-hidden','true');return n;
  }
  function busy(id,on){
    const n=typeof id==='string'?$(id):id;if(!n)return;
    if(on)n.setAttribute('aria-busy','true');else n.removeAttribute('aria-busy');
  }
  function value(id,on){
    const n=$(id);if(!n)return;
    n.classList.toggle('l1ng-sk-block',on);
    n.classList.toggle('admin-sk-value',on);busy(n,on);
  }
  function fill(id,children){
    const root=$(id);if(!root)return;
    root.replaceChildren(...children);busy(root,true);
  }
  function placeholderRow(recent=false){
    const row=node('div','feedback-row admin-sk-row'+(recent?' recent-feedback-row':''));
    row.setAttribute('aria-hidden','true');row.inert=true;
    const primary=node('div','row-primary');
    const title=node('strong');title.append(block('admin-sk-title','68%'));primary.append(title);
    if(recent){
      const meta=node('div','recent-meta');meta.append(block('admin-sk-line','62%'),block('admin-sk-tag','72px'));primary.append(meta);
      const time=node('span','row-text');time.append(block('admin-sk-line','58px'));row.append(primary,time);return row;
    }
    const excerpt=node('span','excerpt');excerpt.append(block('admin-sk-line','90%'));primary.append(excerpt);
    const meta=node('div','row-meta');
    for(const [cls,width] of [['row-id','64px'],['','68px'],['','46px']]){
      const part=node('span',cls);part.append(block('admin-sk-tag',width));meta.append(part);
    }
    primary.append(meta);row.append(primary);
    for(const [cls,shape,width] of [
      ['row-text row-source','admin-sk-line','56px'],['row-type','admin-sk-tag','58px'],
      ['row-status','admin-sk-tag','76px'],['row-text row-date','admin-sk-line','112px']
    ]){
      const part=node('span',cls);part.append(block(shape,width));row.append(part);
    }
    const more=node('span','feedback-more');more.append(block('admin-sk-more','18px'));row.append(more);
    return row;
  }
  function inbox(){
    fill('feedback-rows',Array.from({length:4},()=>placeholderRow()));
    fill('overview-recent',Array.from({length:3},()=>placeholderRow(true)));
  }
  function conversation(){
    const stack=node('div','conversation-stack');stack.setAttribute('aria-hidden','true');
    // 佔位形狀而非示範對話：不虛構訊息、附件或寄件者文字。
    for(const [side,width,lines] of [['by-player','78%',3],['by-admin','56%',2],['by-player','65%',2]]){
      const msg=node('div','conversation-message '+side+' admin-sk-message');msg.style.width=width;
      const label=node('span','conversation-label');label.append(block('admin-sk-line','64px'));
      const bubble=node('div','conversation-bubble');for(let i=0;i<lines;i++)bubble.append(block('admin-sk-line',i===lines-1?'64%':'100%'));
      const time=node('span','conversation-time');time.append(block('admin-sk-line','104px'));
      msg.append(label,bubble,time);stack.append(msg);
    }
    fill('detail-body',[stack]);fill('detail-head-tags',[...['52px','58px','76px','84px'].map(w=>block('admin-sk-tag',w))]);
  }
  function detailControls(loading){
    const dock=$('detail-compose'),placeholder=$('detail-compose-placeholder');
    if(!dock||!placeholder)return;
    dock.classList.toggle('is-detail-loading',loading);
    placeholder.hidden=!loading;
    const sendPlaceholder=$('detail-send-placeholder');if(sendPlaceholder)sendPlaceholder.hidden=!loading;
    if(loading)placeholder.replaceChildren(block('admin-sk-tag','132px'),block('admin-sk-more','34px'));
    else placeholder.replaceChildren();
    busy(dock,loading);
  }
  function ranks(id,count=5){
    const rows=Array.from({length:count},(_,i)=>{
      const row=node('div','rank-row'),heading=node('div','rank-top'),index=node('span','rank-index'),title=node('span','rank-title'),amount=node('strong','rank-value'),track=node('div','rank-bar-bg');
      row.setAttribute('aria-hidden','true');
      index.append(block('admin-sk-line','14px'));title.append(block('admin-sk-line',[ '120px','96px','142px','84px','110px'][i%5]));
      heading.append(index,title);amount.append(block('admin-sk-line','30px'));track.append(block('admin-sk-track','100%'));
      row.append(heading,amount,track);return row;
    });fill(id,rows);
  }
  function devices(){
    const ring=node('div','donut l1ng-sk-block admin-sk-donut'),legend=node('div','device-legend');ring.setAttribute('aria-hidden','true');legend.setAttribute('aria-hidden','true');
    for(let i=0;i<3;i++){
      const row=node('div','legend-item'),left=node('span'),right=node('b');
      left.append(block('admin-sk-line','72px'));right.append(block('admin-sk-line','30px'));row.append(left,right);legend.append(row);
    }
    fill('ga-device',[ring,legend]);
  }
  function chart(id){
    const readout=node('div','ga-chart-readout admin-sk-readout'),detail=node('div','ga-chart-readout-detail');
    readout.setAttribute('aria-hidden','true');detail.append(block('admin-sk-line','76px'),block('admin-sk-line','32px'));
    readout.append(detail,block('admin-sk-line','104px'));
    const scroll=node('div','ga-chart-scroll admin-sk-chart');scroll.setAttribute('aria-hidden','true');
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('viewBox','0 0 760 224');
    const rect=(x,y,w,h,opacity='1')=>{
      const r=document.createElementNS(svg.namespaceURI,'rect');for(const [k,v] of Object.entries({x,y,width:w,height:h,rx:Math.min(3,h/2),fill:'var(--sk-block)',opacity}))r.setAttribute(k,v);svg.append(r);
    };
    for(let i=0;i<=4;i++){const y=16+i*42;rect(4,y-4,23,8);rect(35,y,706,1,'.75');}
    for(const x of [35,360,685])rect(x,202,56,9);
    scroll.append(svg);fill(id,[readout,scroll]);
  }
  window.L1nGAdminSkeleton=Object.freeze({busy,value,inbox,conversation,detailControls,ranks,devices,chart});
})();

/* L1nG Dashboard：收件匣由 admin.css 管理，其他共用元件沿用 feedback.css。
 * 僅呈現 Worker/D1 實際回傳的資料，不載入示範回饋。
 */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const el = (tag, className, value) => {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (value !== undefined) node.textContent = String(value);
    return node;
  };
  const skeleton=window.L1nGAdminSkeleton;
  const API = '/feedback/admin-api';
  const statuses = {pending:'尚未處理',progress:'處理中',done:'已完成',spam:'垃圾訊息'};
  const categories = {bug:'錯誤回報',feature:'功能建議',other:'其他意見'};
  const idList = ['all','pending','progress','done','spam'];
  let page = 'overview', entries = [], current = null, filterStatus = 'all';
  let detailRequest = 0, previewUrls = [];
  // 手機開啟單則回饋詳情時，阻止底下的管理頁面滑動；關閉後恢復原位置。
  let detailBackgroundScrollY = null, detailOpener = null, detailOpenerId = null;
  function lockDetailBackgroundScroll(){
    if(detailBackgroundScrollY !== null || !window.matchMedia('(max-width:980px)').matches)return;
    detailBackgroundScrollY = window.scrollY;
    document.body.style.setProperty('--admin-detail-scroll-top', -detailBackgroundScrollY+'px');
    document.body.classList.add('admin-detail-scroll-locked');
  }
  function unlockDetailBackgroundScroll(){
    if(detailBackgroundScrollY === null)return;
    const y = detailBackgroundScrollY;
    detailBackgroundScrollY = null;
    // feedback.css sets smooth scrolling on html; override it only while restoring
    // the pre-dialog scroll position so the page never visibly scrolls from the top.
    const root = document.documentElement;
    const previousBehavior = root.style.scrollBehavior;
    root.style.scrollBehavior = 'auto';
    document.body.classList.remove('admin-detail-scroll-locked');
    document.body.style.removeProperty('--admin-detail-scroll-top');
    window.scrollTo({top:y,left:0,behavior:'instant'});
    root.style.scrollBehavior = previousBehavior;
  }
  // 抽屜動畫只由 open 狀態控制；回覆後重新載入內容時不重播。
  function showDetailDrawer(id, opener){
    const layer=$('detail-layer');
    if(layer.classList.contains('open'))return;
    detailOpener=opener||null;
    detailOpenerId=id;
    lockDetailBackgroundScroll();
    layer.inert=false;
    layer.setAttribute('aria-hidden','false');
    layer.classList.add('open');
    $('detail-panel')?.focus({preventScroll:true});
    $('admin-screen').inert=true;
  }
  function hideDetailDrawer(){
    const layer=$('detail-layer');
    if(!layer.classList.contains('open'))return;
    layer.classList.remove('open');
    $('admin-screen').inert=false;
    unlockDetailBackgroundScroll();
    const row=detailOpener?.isConnected?detailOpener:
      Array.from(document.querySelectorAll('#feedback-rows .feedback-row')).find(node=>node.dataset.feedbackId===detailOpenerId);
    const target=row||$('feedback-refresh');
    target?.focus({preventScroll:true});
    // 收合動畫期間保留視覺內容，但不允許再次操作或取得焦點。
    layer.inert=true;
    layer.setAttribute('aria-hidden','true');
    detailOpener=null;
    detailOpenerId=null;
  }
  let listBusy=false,listLoaded=false,lastListCheck=0,refreshTimer=null,detailBusy=false,knownRevisions=new Map();
  const savedAdminViewKey = 'l1ng-admin-view-v1';
  function readSavedView() {
    try {
      const data = JSON.parse(sessionStorage.getItem(savedAdminViewKey) || 'null');
      return data && typeof data === 'object' ? data : {};
    } catch (_) { return {}; }
  }
  const initialView = readSavedView();
  let activeDetailId = null;
  function saveView() {
    try {
      sessionStorage.setItem(savedAdminViewKey, JSON.stringify({
        page,filterStatus,detailId:activeDetailId
      }));
    } catch (_) {}
  }

  // 預覽只能由管理員手動點附件開啟；不會跟回饋詳情同時自動彈出。
  let fullPreviewUrl = null, fullPreviewRequest = 0, previewOpener = null;
  function closeFullPreview(restoreFocus = true) {
    fullPreviewRequest++;
    $('admin-attachment-preview').hidden = true;
    if (fullPreviewUrl) {
      URL.revokeObjectURL(fullPreviewUrl);
      fullPreviewUrl = null;
    }
    $('admin-preview-content').replaceChildren();
    if (restoreFocus) (previewOpener?.isConnected ? previewOpener : $('detail-panel'))?.focus({preventScroll:true});
    previewOpener = null;
  }
  async function openFullPreview(file, url, trigger) {
    const type = String(file.type || '').toLowerCase();
    if (!/^(image\/(png|jpeg|webp)|text\/plain)$/.test(type)) return;
    closeFullPreview(false);
    previewOpener = trigger;
    const requestId = ++fullPreviewRequest;
    $('admin-preview-title').textContent = file.name;
    $('admin-preview-size').textContent = sizeText(file.size);
    $('admin-preview-download').href = url;
    $('admin-preview-download').setAttribute('download',file.name);
    $('admin-preview-zoom-out').hidden = true;
    $('admin-preview-zoom-in').hidden = true;
    const content = $('admin-preview-content');
    content.replaceChildren(el('p','preview-placeholder','正在讀取附件…'));
    $('admin-attachment-preview').hidden = false;
    $('admin-preview-card').focus({preventScroll:true});
    try {
      const response = await fetch(url,{cache:'no-store',credentials:'include'});
      if (!response.ok) throw new Error('附件無法讀取，請改用下載。');
      const blob = await response.blob();
      if (requestId !== fullPreviewRequest) return;
      content.replaceChildren();
      if (type.startsWith('image/')) {
        fullPreviewUrl = URL.createObjectURL(blob);
        const image = document.createElement('img');
        image.alt = file.name;
        image.src = fullPreviewUrl;
        image.style.width = '100%';
        content.append(image);
        let zoom = 1;
        for (const [id,change] of [['admin-preview-zoom-in',.25],['admin-preview-zoom-out',-.25]]) {
          const button = $(id);
          button.hidden = false;
          button.onclick = () => {
            zoom = Math.max(.5,Math.min(3,Math.round((zoom+change)*100)/100));
            image.style.width = zoom*100+'%';
            image.style.maxWidth = zoom > 1 ? 'none' : '100%';
          };
        }
      } else {
        // TXT/LOG 只能作純文字顯示，禁止把附件當作 HTML 執行。
        const text = document.createElement('pre');
        text.textContent = await blob.text();
        if (requestId !== fullPreviewRequest) return;
        content.append(text);
      }
    } catch (error) {
      if (requestId === fullPreviewRequest) {
        content.replaceChildren(el('p','preview-placeholder',error.message || '預覽失敗，請使用下載。'));
      }
    }
  }
  const label = status => statuses[status] || status || '未知';
  const categoryLabel = category => categories[category] || category || '未分類';
  const categoryBadgeClass = category => ['bug','feature','other'].includes(category) ? category : 'uncategorized';
  const dateText = window.L1nGAdminTime.timestamp;
  const sizeText = n => {
    const size = Number(n) || 0;
    return size < 1024 ? size + ' B' : size < 1048576 ? (size / 1024).toFixed(1) + ' KB'
      : (size / 1048576).toFixed(1) + ' MB';
  };
  const replyState = item => {
    if (item.followUp !== 'conversation') return 'no-reply';
    if (item.lastReplyAuthor === 'admin') return 'player';
    if (item.lastReplyAuthor === 'player' || item.lastReplyAuthor === null) return 'admin';
    // 若回傳資料缺少最後一則訊息作者，顯示未知狀態以避免誤判等待對象。
    return 'unknown';
  };
  const conversationKind = item => item.followUp === 'conversation' ? '匿名對話' : '單次回饋';
  const replyLabel = item => {
    if (item.followUp !== 'conversation') return '單次回饋';
    if (item.status === 'done' || item.status === 'spam') return '已結案';
    const state = replyState(item);
    return state === 'admin' ? '等待我回覆' : state === 'player' ? '等待玩家回覆' : '匿名對話';
  };
  const icon = name => {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class','i sm');
    svg.setAttribute('aria-hidden','true');
    const use = document.createElementNS('http://www.w3.org/2000/svg','use');
    use.setAttribute('href','#ico-' + name);
    svg.appendChild(use);
    return svg;
  };
  function statusBadge(status){
    const badge=el('span','status-badge '+status);
    const option=Array.from($('detail-status').options).find(o=>o.value===status);
    if(option?.dataset.icon)badge.append(icon(option.dataset.icon));
    badge.append(el('span','status-badge-label',label(status)));
    return badge;
  }
  let toastTimer=null,feedbackReadFailed=false;
  function dismissToast(kind) {
    const toast=$('toast');
    if(!toast || kind && toast.dataset.kind!==kind)return;
    if(toastTimer){clearTimeout(toastTimer);toastTimer=null;}
    toast.classList.remove('show');
    toast.textContent='';
    delete toast.dataset.kind;
  }
  function notify(message,{kind='notice'}={}) {
    const toast=$('toast');
    if(!toast)return;
    dismissToast();
    toast.textContent=message;
    toast.dataset.kind=kind;
    if(kind==='auth'){
      const retry=el('a','dashboard-auth-link','重新開啟管理中心');
      retry.href='/feedback/admin.html';
      const logout=el('a','dashboard-auth-link','登出 Access');
      logout.href='/cdn-cgi/access/logout';
      logout.title='結束 Cloudflare Access 工作階段；之後重新開啟管理中心即可再次登入';
      toast.append(' ',retry,' ',logout);
    }
    toast.classList.add('show');
    // 避免一次失敗後通知永久停在畫面；登入提醒可持續顯示至使用者處理。
    if(kind!=='auth')toastTimer=setTimeout(()=>dismissToast(kind),7000);
  }
  window.addEventListener('l1ng-admin-auth-required',()=>
    notify('Cloudflare Access 驗證需要更新。',{kind:'auth'}));
  async function api(path, method = 'GET', payload) {
    return window.L1nGAdminNetwork.requestJSON(API + path, {
      method,
      headers:payload ? {'content-type':'application/json'} : undefined,
      body:payload ? JSON.stringify(payload) : undefined,
      timeoutMs:18000
    });
  }
  function showPage(next) {
    if (!['overview','analytics','feedback','settings'].includes(next)) return;
    page = next;
    saveView();
    for (const name of ['overview','analytics','feedback','settings']) {
      const panel = $('panel-' + name);
      if (panel) panel.hidden = name !== next;
    }
    document.querySelectorAll('[data-adminpage]').forEach(button => {
      const active = button.dataset.adminpage === next;
      button.classList.toggle('active',active);
      button.setAttribute('aria-pressed',String(active));
    });
    const area = document.querySelector('.admin-main');
    if (area) area.scrollTop = 0;
  }
  let readMenu=null,readMenuTrigger=null;
  function closeReadMenu(restore=false){
    const trigger=readMenuTrigger;
    readMenu?.remove();readMenu=null;readMenuTrigger=null;
    if(restore&&trigger?.isConnected)trigger.focus({preventScroll:true});
  }
  function openReadMenu(item,trigger,keyboard=false){
    if(readMenuTrigger===trigger){closeReadMenu(keyboard);return;}
    closeReadMenu();
    const menu=el('div','l1ng-select-panel feedback-read-menu');readMenu=menu;readMenuTrigger=trigger;
    menu.setAttribute('aria-label','回饋操作');
    const addAction=(label,handler)=>{
      const action=el('button','l1ng-select-item',label);action.type='button';
      action.addEventListener('click',()=>{closeReadMenu();void handler();});menu.append(action);
    };
    if(item.readSupported)addAction(item.unread?'標記為已讀':'標記為未讀',()=>updateRead(item,!item.unread));
    for(const [status,label] of Object.entries(statuses)){
      if(status!==item.status)addAction('移至'+label,()=>updateRowStatus(item,status));
    }
    document.body.append(menu);
    const rect=trigger.getBoundingClientRect();
    menu.style.width='180px';menu.style.left=Math.max(8,Math.min(innerWidth-188,rect.right-180))+'px';
    const below=rect.bottom+5;
    menu.style.top=Math.max(8,Math.min(innerHeight-menu.offsetHeight-8,below))+'px';
    if(keyboard)menu.querySelector('button')?.focus({preventScroll:true});
  }
  document.addEventListener('pointerdown',e=>{if(readMenu&&!readMenu.contains(e.target)&&!e.target.closest('.feedback-more'))closeReadMenu();});
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&readMenu){e.preventDefault();closeReadMenu(true);}});
  async function updateRowStatus(item,status){
    if(!Object.hasOwn(statuses,status)||status===item.status)return;
    try{
      await api('/feedback/'+encodeURIComponent(item.id),'PATCH',{status});
      const entry=entries.find(e=>e.id===item.id);
      if(entry)entry.status=status;
      render();
      await refresh();
      notify('已更新處理狀態。');
    }catch(error){notify(error.message);}
  }
  async function updateRead(item,unread){
    if(!item.readSupported)return;
    try{
      const result=await api('/feedback/'+encodeURIComponent(item.id)+'/read','PATCH',{unread,playerCount:item.playerCount});
      const entry=entries.find(e=>e.id===item.id);
      if(entry)Object.assign(entry,result);
      if(current?.id===item.id)Object.assign(current,result);
      render();
    }catch(error){notify(error.message);}
  }
  function renderReadState(row,meta,item,accessibleLabel){
    const unread=Boolean(item.readSupported&&item.unread===true);
    const count=unread&&item.unreadCount>1?item.unreadCount+' 則新訊息':'';
    row.classList.toggle('is-unread',unread);
    row.setAttribute('aria-label',accessibleLabel+(unread?'，未讀'+(count?'，'+count:''):''));
    if(count)meta.append(el('span','unread-count',count));
  }
  const recentTime=window.L1nGAdminTime.recent;
  function renderRecent(){
    const root=$('overview-recent');if(!root)return;
    root.replaceChildren();root.removeAttribute('aria-busy');
    if(!entries.length){root.append(el('p','hint','目前沒有回饋紀錄。'));return;}
    for(const item of entries.slice(0,3)){
      const row=el('button','feedback-row recent-feedback-row');row.type='button';row.dataset.feedbackId=item.id;
      const primary=el('div','row-primary');primary.append(el('strong','',item.title));
      const meta=el('div','recent-meta');
      meta.append(el('span','excerpt',item.site+' · '+categoryLabel(item.category)),statusBadge(item.status));
      primary.append(meta);
      const time=el('span','row-text',recentTime(item.createdAt));time.title=dateText(item.createdAt);
      renderReadState(row,meta,item,item.title+'，'+meta.textContent+'，'+time.textContent);
      row.append(primary,time);
      row.addEventListener('click',()=>openDetail(item.id,row));root.append(row);
    }
  }
  function render() {
    // 篩選或切換頁面不能把尚未取得的回饋誤呈現成零筆。
    if(!listLoaded)return;
    feedbackLoading(false);
    closeReadMenu();
    for (const key of idList) {
      const n = key === 'all' ? entries.length : entries.filter(e => e.status === key).length;
      if ($('count-' + key)) $('count-' + key).textContent = String(n);
      if ($('nav-count-' + key)) $('nav-count-' + key).textContent = String(n);
    }
    if ($('ov-pending')) $('ov-pending').textContent = String(entries.filter(e => e.status === 'pending').length);
    const search = ($('search-input')?.value || '').trim().toLocaleLowerCase('zh-TW');
    const site = $('site-filter')?.value || 'all';
    const category = $('category-filter')?.value || 'all';
    const read = $('read-filter')?.value || 'all';
    const selected = entries.filter(item =>
      (filterStatus === 'all' || item.status === filterStatus) &&
      (site === 'all' || item.site === site) &&
      (category === 'all' || item.category === category) &&
      (read === 'all' || (item.readSupported && item.unread === (read === 'unread'))) &&
      (!search || [item.title,item.message,item.id,item.site,categoryLabel(item.category)]
        .join(' ').toLocaleLowerCase('zh-TW').includes(search))
    );
    renderRecent();
    const root = $('feedback-rows');
    if (!root) return;
    root.replaceChildren();
    if ($('list-count')) $('list-count').textContent = selected.length + ' 則';
    if ($('list-bottom')) $('list-bottom').textContent = '顯示 ' + selected.length + ' 則回饋';
    if (!selected.length) {
      const box = el('div','empty-list');
      box.append(el('h3','',entries.length ? '目前沒有符合條件的回饋' : '目前沒有回饋紀錄'));
      box.append(el('p','',entries.length ? '請試著調整篩選或搜尋條件。' : '玩家提交的回饋會顯示在這裡。'));
      root.appendChild(box);
      return;
    }
    const fragment = document.createDocumentFragment();
    for (const item of selected) {
      const row = el('div','feedback-row');
      row.tabIndex=0;row.setAttribute('role','button');
      row.dataset.feedbackId = item.id;
      const primary = el('div','row-primary');
      primary.append(el('strong','',item.title));
      primary.append(el('span','excerpt',item.latestPlayerMessage??item.message));
      const meta=el('div','row-meta');
      renderReadState(row,meta,item,'查看 '+item.title+' 的詳細內容');
      meta.append(el('span','row-id',item.id));
      const contactTag = el('span','contact-tag ' + (item.contact ? 'has-contact' : 'anonymous'),
        item.contact ? '已留聯絡方式' : '未留聯絡方式');
      meta.append(contactTag);
      const kind = conversationKind(item), state = replyLabel(item);
      meta.append(el('span','reply-badge',kind));
      if(state !== kind)meta.append(el('span','reply-badge neutral',state));
      primary.append(meta);
      row.append(primary);
      row.append(el('span','row-text row-source',item.site));
      const type = el('span','row-type');
      type.append(el('span','type-badge '+categoryBadgeClass(item.category),categoryLabel(item.category)));
      row.append(type);
      const status = el('span','row-status');
      status.append(statusBadge(item.status));
      row.append(status);
      row.append(el('span','row-text row-date',dateText(item.createdAt)));
      const more=el('button','icon-btn feedback-more');more.type='button';more.setAttribute('aria-label','更多操作');more.append(icon('more'));
      more.addEventListener('click',event=>{event.stopPropagation();openReadMenu(item,more,event.detail===0);});
      row.append(more);
      row.addEventListener('click',event=>{if(!event.target.closest('button'))openDetail(item.id,row);});
      row.addEventListener('keydown',event=>{if(event.target===row&&['Enter',' '].includes(event.key)){event.preventDefault();openDetail(item.id,row);}});
      fragment.append(row);
    }
    root.appendChild(fragment);
  }
  const feedbackValueIds=[...idList.map(k=>'count-'+k),...idList.map(k=>'nav-count-'+k),'ov-pending','list-count'];
  function feedbackLoading(on){
    for(const id of feedbackValueIds){
      if(on&&$(id))$(id).textContent='—';
      skeleton.value(id,on);
    }
    if(on){
      $('list-bottom').textContent='';
      skeleton.inbox();
    }else{
      skeleton.busy('feedback-rows',false);
      skeleton.busy('overview-recent',false);
    }
  }
  const revisionOf=item=>[item.updatedAt,item.lastReplyAuthor,item.status].join('|');
  let listRefreshAgain=false;
  async function refresh({manual=false,quiet=false,afterMutation=false}={}){
    if(listBusy){if(afterMutation)listRefreshAgain=true;return;}
    listBusy=true;const button=$('feedback-refresh');
    if(button){button.disabled=true;button.setAttribute('aria-busy','true');}
    try {
      if(!listLoaded)feedbackLoading(true);
      if(manual)$('feedback-sync-status').textContent='正在更新回饋…';
      const data = await api('/feedback');
      const next=(data.items||[]).map(item=>({...item,title:item.title||item.message.slice(0,32),site:item.source||item.site}));
      const additions=next.filter(item=>!knownRevisions.has(item.id)||(knownRevisions.get(item.id)!==revisionOf(item)&&item.lastReplyAuthor==='player'));
      const needsDetail=current&&next.some(item=>item.id===current.id&&revisionOf(current)!==revisionOf(item));
      const shouldNotify=listLoaded&&additions.length&&!quiet;
      const wasDisconnected=feedbackReadFailed;
      feedbackReadFailed=false;
      dismissToast('feedback-read');
      entries=next;knownRevisions=new Map(next.map(item=>[item.id,revisionOf(item)]));listLoaded=true;lastListCheck=Date.now();
      const area=document.querySelector('.admin-main'),scroll=area?.scrollTop||0;render();if(area)area.scrollTop=scroll;
      if(needsDetail)void refreshVisibleDetail();
      if(shouldNotify)$('feedback-sync-status').textContent='收到 '+additions.length+' 則新回饋或更新';
      else if(manual)$('feedback-sync-status').textContent='已更新 · '+window.L1nGAdminTime.clock();
      else if(wasDisconnected)$('feedback-sync-status').textContent='已恢復連線 · '+window.L1nGAdminTime.clock();

    } catch (error) {
      feedbackReadFailed=true;
      $('feedback-sync-status').textContent=
        (listLoaded?'暫時無法檢查新回饋，已保留目前資料。':'回饋載入失敗。')+
        ' '+error.message;
      if((manual||!listLoaded) && error.kind!=='auth')
        notify(error.message,{kind:'feedback-read'});
      // 背景輪詢失敗不彈出全域警告；已載入的列表與對話維持原狀。
      if(!listLoaded){
        feedbackLoading(false);
        const root=$('feedback-rows');root.replaceChildren(el('p','empty-list','回饋載入失敗，請按「立即更新」重試。'));
        const recent=$('overview-recent');
        if(recent){recent.textContent='近期回饋暫時無法載入。';recent.removeAttribute('aria-busy');}
      }
    }finally{
      listBusy=false;
      if(button){button.disabled=false;button.setAttribute('aria-busy','false');}
      $('feedback-rows')?.removeAttribute('aria-busy');
      if(listRefreshAgain){listRefreshAgain=false;void refresh({quiet:true});}
    }
  }
  async function refreshVisibleDetail(){
    if(detailBusy||detailMutation||!current||!$('detail-layer')?.classList.contains('open'))return;
    detailBusy=true;const id=current.id,requestId=detailRequest,epoch=detailMutationEpoch;
    try{
      const response=await api('/feedback/'+encodeURIComponent(id));
      if(!current||current.id!==id||requestId!==detailRequest||epoch!==detailMutationEpoch||detailMutation)return;
      const item=response.feedback,root=$('detail-body'),stack=root?.querySelector('.conversation-stack');
      if(!stack)return;
      const scroll=root.scrollTop;
      releasePreviews();stack.replaceChildren();
      const attachments=item.attachments||[];
      renderMessage(stack,'player',item.message,item.createdAt,attachments.filter(f=>f.replyId==null),detailRequest);
      for(const msg of item.messages||[])renderMessage(stack,msg.author,msg.body,msg.created_at||msg.createdAt,attachments.filter(f=>f.replyId===msg.id),detailRequest);
      root.scrollTop=scroll;current=item;updateDetailTags(item);renderDetailInfo(item);
      if(item.unread&&document.visibilityState==='visible')void updateRead(item,false);
      syncDetailStatus(item);
    }catch(_){/* keep prior conversation and unsent reply */}
    finally{if(requestId===detailRequest)detailBusy=false;}
  }
  function addField(root, name, value) {
    if (value === null || value === undefined || value === '') return;
    const line = el('div','detail-kv');
    line.append(el('dt','',name),el('dd','',value));
    root.appendChild(line);
  }
  function releasePreviews() {
    for (const url of previewUrls) URL.revokeObjectURL(url);
    previewUrls = [];
  }
  async function loadThumbnail(image, url, requestId) {
    try {
      const response = await fetch(url,{cache:'no-store',credentials:'include'});
      if (!response.ok) return;
      const blob = await response.blob();
      if (requestId !== detailRequest) return;
      const objectUrl = URL.createObjectURL(blob);
      previewUrls.push(objectUrl);
      image.src = objectUrl;
    } catch (_) {
      // 失敗時保留 SVG 圖示；附件仍可從已驗證的下載連結存取。
    }
  }
  function renderFile(root, file, requestId) {
    const url = API + '/feedback/' + encodeURIComponent(current.id)
      + '/attachments/' + encodeURIComponent(file.id);
    const entry = el('div','detail-file');
    const thumb = el('div','thumb');
    thumb.appendChild(icon('file'));
    const info = el('div','detail-file-info');
    info.append(el('strong','',file.name),el('small','',sizeText(file.size)));
    const link = el('a','', '下載');
    link.href = url;
    link.rel = 'noopener noreferrer';
    link.setAttribute('aria-label','下載附件：' + file.name);
    const previewable = /^(image\/(png|jpeg|webp)|text\/plain)$/.test(file.type || '');
    if (previewable) {
      const preview = el('button','detail-file-preview-button','預覽');
      preview.type = 'button';
      preview.setAttribute('aria-label','預覽附件：' + file.name);
      preview.addEventListener('click',()=>openFullPreview(file,url,preview));
      entry.classList.add('is-previewable');
      entry.addEventListener('click',event => {
        if (event.target.closest('a,button')) return;
        openFullPreview(file,url,preview);
      });
      entry.append(thumb,info,preview,link);
    } else entry.append(thumb,info,link);
    root.appendChild(entry);
    if (/^image\/(png|jpeg|webp)$/.test(file.type || '')) {
      const image = document.createElement('img');
      image.alt = '附件縮圖';
      // Load detached thumbnails immediately; a lazy detached image may never fire load.
      image.decoding = 'async';
      image.addEventListener('load',() => thumb.replaceChildren(image),{once:true});
      loadThumbnail(image,url,requestId);
    }
  }

  // Message actions are local to the admin drawer. Never put record metadata on the clipboard.
  let messageActions = null;
  function closeMessageActions(restoreFocus = true) {
    const active = messageActions;
    if (!active) return;
    messageActions = null;
    active.controller.abort();
    active.dialog.close();
    active.dialog.remove();
    if (restoreFocus && active.trigger.isConnected) active.trigger.focus({preventScroll:true});
  }
  function openMessageActions(bubble, trigger, body, author, fromTouch = false) {
    if (!bubble.isConnected || !$('detail-layer')?.classList.contains('open')) return;
    closeMessageActions(false);
    const selection = fromTouch ? null : window.getSelection();
    const selected = selection && !selection.isCollapsed && bubble.contains(selection.anchorNode) && bubble.contains(selection.focusNode) ? selection.toString() : '';
    const copyText = selected || body;
    const visible = bubble.getBoundingClientRect();
    const style = getComputedStyle(bubble);
    // Read the layout box, not the temporary scale from press feedback.
    const side = (value) => Number.parseFloat(value) || 0;
    const width = style.boxSizing === 'border-box' ? side(style.width) : side(style.width)
      + side(style.paddingLeft) + side(style.paddingRight) + side(style.borderLeftWidth) + side(style.borderRightWidth);
    const height = bubble.offsetHeight;
    const boxWidth = width || bubble.offsetWidth || visible.width;
    const left = visible.left + (visible.width-boxWidth)/2;
    const top = visible.top + (visible.height-height)/2;
    const original = {left,top,right:left+boxWidth,bottom:top+height,width:boxWidth};
    const dialog = el('dialog','admin-msg-actions');
    dialog.setAttribute('aria-label','訊息操作');
    const panel = el('div','admin-msg-actions-panel '+(author === 'admin' ? 'by-admin' : 'by-player'));
    panel.tabIndex = -1;
    panel.setAttribute('autofocus','');
    const lifted = el('div','conversation-bubble admin-msg-actions-text',body);
    const controls = el('div','admin-msg-actions-controls');
    const makeButton = (title, path) => {
      const btn = el('button','');
      btn.type = 'button';
      const ns = 'http://www.w3.org/2000/svg';
      const glyph = document.createElementNS(ns,'svg');
      glyph.setAttribute('viewBox','0 0 24 24');
      glyph.setAttribute('aria-hidden','true');
      const trace = document.createElementNS(ns,'path');
      trace.setAttribute('d',path);
      glyph.append(trace);
      btn.append(glyph,el('span','',title));
      controls.append(btn);
      return btn;
    };
    const copy = makeButton(fromTouch ? '複製整則' : '複製','M9 8h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V10a2 2 0 0 1 2-2ZM17 8V6a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h1');
    const select = fromTouch ? makeButton('選取文字','M4 8V4h4m8 0h4v4m0 8v4h-4m-8 0H4v-4m4-7h8m-8 5h5') : null;
    const hint = el('p','admin-msg-actions-hint');
    hint.setAttribute('role','status');
    hint.hidden = true;
    const field = el('textarea','admin-msg-selection');
    field.value = body;
    field.readOnly = true;
    field.hidden = true;
    field.setAttribute('aria-label','可選取的訊息正文');
    panel.append(lifted,field,controls,hint);
    dialog.append(panel);
    const controller = new AbortController();
    const opts = {signal:controller.signal};
    document.body.append(dialog);
    try { dialog.showModal(); }
    catch (_error) { dialog.remove(); return; }
    const active = {dialog,trigger,controller};
    messageActions = active;
    function position() {
      const vv = window.visualViewport;
      const w = vv?.width ?? document.documentElement.clientWidth;
      const h = vv?.height ?? window.innerHeight;
      const vx = vv?.offsetLeft ?? 0, vy = vv?.offsetTop ?? 0;
      const gap = 12;
      panel.style.width = Math.min(w-2*gap, Math.max(original.width, Math.min(174,w-2*gap)))+'px';
      lifted.style.width = Math.min(original.width,w-2*gap)+'px';
      panel.classList.toggle('from-admin',author === 'admin');
      lifted.style.maxHeight = Math.max(48,h-controls.offsetHeight-hint.offsetHeight-4*gap)+'px';
      field.style.maxHeight = lifted.style.maxHeight;
      const height = panel.offsetHeight;
      const below = original.top+height <= vy+h-gap || (vy+h-original.bottom >= original.top-vy && original.top-height+lifted.offsetHeight < vy+gap);
      panel.classList.toggle('actions-above',!below);
      const top = below ? original.top : original.bottom-height;
      panel.style.top = Math.max(vy+gap,Math.min(top,vy+h-height-gap))+'px';
      const x = author === 'admin' ? original.right-panel.offsetWidth : original.left;
      panel.style.left = Math.max(vx+gap,Math.min(x,vx+w-panel.offsetWidth-gap))+'px';
    }
    function enableSelection(prompt = '已選取整則文字，可以拖曳選取把手調整範圍。') {
      lifted.hidden = true;
      field.hidden = false;
      copy.lastElementChild.textContent = '複製選取';
      if (select) select.hidden = true;
      hint.textContent = prompt;
      hint.hidden = false;
      position();
      // Keep the focus/selection in the direct gesture call for iOS Safari.
      field.focus({preventScroll:true});
      field.select();
      field.setSelectionRange(0,field.value.length);
    }
    select?.addEventListener('click',()=>enableSelection(),opts);
    copy.addEventListener('click',async()=>{
      const value = field.hidden ? copyText : field.value.slice(field.selectionStart,field.selectionEnd);
      if(!value){
        hint.textContent = '還沒選取文字，請先選取要複製的段落。';
        hint.hidden = false;
        return;
      }
      try {
        await navigator.clipboard.writeText(value);
        if (messageActions !== active) return;
        const partial = selected || !field.hidden;
        closeMessageActions();
        notify(partial ? '已複製選取文字。' : '已複製訊息正文。');
      } catch (_error) {
        if (messageActions !== active) return;
        if (field.hidden) enableSelection('瀏覽器未允許直接複製，可以用系統選單複製。');
        else {hint.textContent='瀏覽器未允許直接複製，可以用系統選單複製。';hint.hidden=false;}
      }
    },opts);
    let backdropPressed = false;
    dialog.addEventListener('pointerdown',e=>{backdropPressed = e.target === dialog;},opts);
    dialog.addEventListener('click',e=>{if(backdropPressed && e.target === dialog)closeMessageActions();backdropPressed = false;},opts);
    dialog.addEventListener('cancel',e=>{e.preventDefault();closeMessageActions();},opts);
    window.addEventListener('resize',position,opts);
    window.visualViewport?.addEventListener('resize',position,opts);
    window.visualViewport?.addEventListener('scroll',position,opts);
    position();
    panel.focus({preventScroll:true});
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches && typeof lifted.animate === 'function') {
      const end = lifted.getBoundingClientRect();
      const dx = Math.max(-24,Math.min(24,original.left-end.left));
      const dy = Math.max(-26,Math.min(26,original.top-end.top));
      lifted.animate([{transform:'translate('+dx+'px,'+dy+'px) scale(.985)',opacity:.91},{transform:'none',opacity:1}],{duration:180,easing:'cubic-bezier(.19,.74,.25,1)'});
    }
  }

  document.addEventListener('keydown', event => {
    if (event.key === 'Tab' || event.key === 'ContextMenu' || (event.key === 'F10' && event.shiftKey)) {
      document.body.classList.remove('admin-message-pointer-input');
    }
  }, true);
  function bindMessageActions(bubble,body,author) {
    bubble.tabIndex = 0;
    bubble.setAttribute('aria-haspopup','dialog');
    const activate = (fromTouch = false) => openMessageActions(bubble,bubble,body,author,fromTouch);
    let timer = null, press = null, origin = null, touchUntil = 0;
    const stop = () => {
      clearTimeout(timer);
      clearTimeout(press);
      timer = press = origin = null;
      bubble.classList.remove('is-message-pressed');
    };
    bubble.addEventListener('pointerdown',e=>{
      document.body.classList.add('admin-message-pointer-input');
      stop();
      if (!e.isPrimary || e.pointerType !== 'touch') return;
      touchUntil = Date.now()+950;
      origin = {id:e.pointerId,x:e.clientX,y:e.clientY};
      bubble.setPointerCapture?.(e.pointerId);
      press = setTimeout(()=>bubble.classList.add('is-message-pressed'),70);
      timer = setTimeout(()=>{stop();activate(true);},425);
    });
    bubble.addEventListener('pointermove',e=>{
      if (origin?.id === e.pointerId && Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>10) stop();
    });
    for (const event of ['pointerup','pointercancel','lostpointercapture']) bubble.addEventListener(event,stop);
    bubble.addEventListener('contextmenu',e=>{
      e.preventDefault();
      if (e.pointerType === 'touch' || Date.now()<touchUntil || messageActions) return;
      activate();
    });
    bubble.addEventListener('keydown',e=>{
      if (e.key==='ContextMenu' || (e.key==='F10' && e.shiftKey)) {
        e.preventDefault();
        activate();
      }
    });
    bubble.classList.add('has-message-actions');
  }
  function renderMessage(root, author, body, date, files=[], requestId=0) {
    const message = el('div','conversation-message ' + (author === 'admin' ? 'by-admin' : 'by-player'));
    message.append(el('span','conversation-label',author === 'admin' ? 'L1nG · 管理員' : '匿名玩家'));
    const text = String(body ?? '');
    const bubble = el('div','conversation-bubble',text);
    message.append(bubble);
    for (const file of files) renderFile(message,file,requestId);
    message.append(el('span','conversation-time',dateText(date)));
    if (text.trim()) bindMessageActions(bubble,text,author);
    root.appendChild(message);
  }
  function setDetailInfoOpen(open, restoreFocus=false){
    const toggle=$('detail-info-toggle'),panel=$('detail-info');
    if(open&&toggle.disabled)return;
    if(panel.hidden===!open)return;
    panel.hidden=!open;
    toggle.setAttribute('aria-expanded',String(open));
    if(!open&&restoreFocus)toggle.focus({preventScroll:true});
  }
  function renderDetailInfo(item){
    const details=$('detail-info-fields');
    details.replaceChildren();
    addField(details,'回饋編號',item.id);
    addField(details,'相關網站',item.source || item.site);
    addField(details,'問題分類',item.target);
    addField(details,'提交時間',dateText(item.createdAt));
    addField(details,'模組版本',item.version);
    addField(details,'遊戲版本',item.gameVersion);
    addField(details,'電子郵件',item.contact?.value || '未提供');
    $('detail-info-toggle').disabled=false;
  }
  function updateDetailTags(item){
    const tags=$('detail-head-tags');if(!tags)return;tags.replaceChildren();
    const typeName = conversationKind(item);
    const stateName = replyLabel(item);
    const kind = stateName === typeName ? typeName : typeName + ' · ' + stateName;
    tags.append(
      statusBadge(item.status),
      el('span','type-badge '+categoryBadgeClass(item.category),categoryLabel(item.category)),
      el('span','contact-tag '+(item.contact?'has-contact':'anonymous'),item.contact?'已留聯絡方式':'未留聯絡方式'),
      el('span','detail-feedback-kind',kind)
    );
  }
  // 狀態、回覆與刪除共用互斥操作；切換狀態不關閉抽屜也不清除草稿。
  let detailMutation=null,detailMutationEpoch=0;
  function canReplyTo(item){
    return item?.followUp==='conversation'&&!['done','spam'].includes(item.status);
  }
  function syncDetailControls(){
    const dock=$('detail-compose'),select=$('detail-status');
    const locked=dock.inert||!current||!!detailMutation;
    select.disabled=locked;
    $('detail-delete').disabled=locked;
    $('admin-send').disabled=locked||!canReplyTo(current);
    window.L1nGRefreshSelect?.(select);
  }
  function syncDetailStatus(item){
    $('detail-status').value=item.status;
    const canReply=canReplyTo(item);
    $('admin-reply-label').hidden=!canReply;
    $('admin-reply-compose').hidden=!canReply;
    syncDetailControls();
  }
  function beginDetailMutation(kind){
    if(!current||detailMutation||$('detail-compose').inert)return null;
    const operation={id:current.id,kind};
    detailMutation=operation;detailMutationEpoch++;
    syncDetailControls();
    return operation;
  }
  function finishDetailMutation(operation){
    if(detailMutation!==operation)return;
    detailMutation=null;syncDetailControls();
  }
  async function saveDetailStatus(){
    const select=$('detail-status'),status=select.value;
    if(!current)return;
    if(detailMutation||$('detail-compose').inert||!Object.hasOwn(statuses,status)||status===current.status){
      syncDetailStatus(current);return;
    }
    const operation=beginDetailMutation('status');
    if(!operation)return;
    const id=operation.id;
    try{
      operation.promise=api('/feedback/'+encodeURIComponent(id),'PATCH',{status});
      await operation.promise;
      const entry=entries.find(e=>e.id===id);
      if(entry)entry.status=status;
      if(current?.id===id){
        current.status=status;
        updateDetailTags(current);
        syncDetailStatus(current);
      }
      render();
      await refresh({afterMutation:true});
      notify('已更新處理狀態。');
    }catch(error){
      if(current?.id===id)syncDetailStatus(current);
      notify(error.message);
    }finally{
      finishDetailMutation(operation);
    }
  }
  function populateDetail(item,requestId) {
    current = item;
    activeDetailId = item.id;
    saveView();
    closeFullPreview(false);
    releasePreviews();
    const body = $('detail-body');
    if (!body) return;
    body.replaceChildren();
    $('detail-title').textContent = item.title || item.message.slice(0,32);
    syncDetailStatus(item);
    updateDetailTags(item);

    const stack = el('div','conversation-stack');
    const files = item.attachments || [];
    renderMessage(stack,'player',item.message,item.createdAt,
      files.filter(file=>file.replyId==null),requestId);
    for (const msg of item.messages || []) {
      renderMessage(stack,msg.author,msg.body,msg.created_at || msg.createdAt,
        files.filter(file=>file.replyId===msg.id),requestId);
    }
    body.append(stack);

    renderDetailInfo(item);

    if ($('admin-reply')) $('admin-reply').value = '';
    if ($('admin-reply-error')) $('admin-reply-error').hidden = true;
  }
  async function openDetail(id, opener=null) {
    const requestId = ++detailRequest;detailBusy=true;
    const root=$('detail-body');
    const opening=!$('detail-layer').classList.contains('open');
    if(opening){
      const cached=entries.find(item=>item.id===id);
      $('admin-reply-label').hidden=!canReplyTo(cached);
      $('admin-reply-compose').hidden=!canReplyTo(cached);
    }
    $('detail-compose').inert=true;syncDetailControls();
    skeleton.detailControls(true);
    if(!$('detail-layer').classList.contains('open')){
      $('detail-title').textContent='回饋詳情';
      $('detail-head-tags').replaceChildren();
      setDetailInfoOpen(false);
      $('detail-info-toggle').disabled=true;
      $('detail-info-fields').replaceChildren();
    }
    skeleton.conversation();
    showDetailDrawer(id,opener);
    try {
      if(detailMutation?.kind==='status'&&detailMutation.id===id){try{await detailMutation.promise;}catch(_){}}
      if(requestId!==detailRequest)return;
      const info = await api('/feedback/' + encodeURIComponent(id));
      if (requestId !== detailRequest) return;
      populateDetail(info.feedback,requestId);
      if(info.feedback.unread&&document.visibilityState==='visible')void updateRead(info.feedback,false);
    } catch (error) {
      if (requestId === detailRequest) {
        activeDetailId = null;
        saveView();
        notify(error.message);closeDetail();
      }
    }finally{
      if(requestId===detailRequest){detailBusy=false;finishDetailLoading();}
    }
  }
  function finishDetailLoading(){
    skeleton.busy('detail-body',false);skeleton.busy('detail-head-tags',false);
    skeleton.detailControls(false);$('detail-compose').inert=false;syncDetailControls();
  }
  function closeDetail() {
    closeMessageActions(false);
    setDetailInfoOpen(false);
    detailRequest++;
    detailBusy=false;finishDetailLoading();
    closeFullPreview(false);
    releasePreviews();
    current = null;
    $('detail-compose').inert=true;syncDetailControls();
    activeDetailId = null;
    saveView();
    hideDetailDrawer();
    $('confirm-layer')?.classList.remove('open');
    $('confirm-layer')?.setAttribute('aria-hidden','true');
  }
  // 管理中心主題為此瀏覽器偏好，不改動訪客網站或 Cloudflare 設定。
  function bindSettingsTheme(select,root,media,storage){
    const key='l1ng-admin-theme-v1',valid=new Set(['light','dark','system']);
    let preference='system';
    try{const saved=storage?.getItem(key);if(valid.has(saved))preference=saved;}catch(_){}
    function apply(){
      root.dataset.theme=preference==='system'?(media.matches?'dark':'light'):preference;
      select.value=preference;
      window.L1nGRefreshSelect?.(select);
    }
    select.addEventListener('change',()=>{
      if(!valid.has(select.value))return;
      preference=select.value;
      try{storage?.setItem(key,preference);}catch(_){}
      apply();
    });
    media.addEventListener?.('change',()=>{if(preference==='system')apply();});
    apply();
  }
  function bindSettings(){
    const select=$('settings-theme');
    if(select){
      let storage;try{storage=window.localStorage;}catch(_){}
      bindSettingsTheme(select,document.documentElement,window.matchMedia('(prefers-color-scheme: dark)'),storage);
    }
    const logout=$('settings-logout');
    if(logout){
      const live=window.location.hostname==='home.by-l1ng.com';
      logout.disabled=!live;
      $('settings-logout-note').hidden=live;
      logout.addEventListener('click',()=>{
        if(live)window.location.assign('/cdn-cgi/access/logout');
      });
    }
  }
  // 沿用 RealDate FAQ 的高度與淡入淡出動畫；維持原生 details 鍵盤操作。
  function bindSettingsDisclosures(){
    const panels = document.querySelectorAll("#panel-settings details.settings-disclosure");
    if (!panels.length) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const duration = 260;

    panels.forEach((details) => {
        const summary = details.querySelector(":scope > summary");
        if (!summary) return;

        const originalOverflow = details.style.overflow;
        let desiredOpen = details.open;
        let running = null;

        summary.addEventListener("click", (event) => {
            // 相容性標題內的外部連結保留原生導覽，不誤觸展開。
            if (event.target.closest?.("a, button")) return;
            // 保留原生 details 的鍵盤操作、無動畫環境與減少動態效果.
            if (reducedMotion.matches || typeof details.animate !== "function") {
                if (running) {
                    running.height.onfinish = null;
                    running.height.cancel();
                    running.fades.forEach((fade) => fade.cancel());
                    running = null;
                    details.style.overflow = originalOverflow;
                }
                details.classList.remove("is-closing");
                desiredOpen = details.open;
                return;
            }

            event.preventDefault();
            const startHeight = details.getBoundingClientRect().height;
            const reversing = !!running;
            const priorOpacity = new Map();
            if (running) {
                Array.from(details.children).forEach((child) => {
                    if (child !== summary) priorOpacity.set(child, parseFloat(getComputedStyle(child).opacity));
                });
                running.height.onfinish = null;
                running.height.cancel();
                running.fades.forEach((fade) => fade.cancel());
                running = null;
            }

            desiredOpen = !desiredOpen;
            // 箭頭立即更新方向，不必等待收合動畫結束。
            details.classList.toggle("is-closing", !desiredOpen);
            // 收合期間保持 open，內容才不會在動畫完成前消失。
            details.open = true;
            const expandedHeight = details.getBoundingClientRect().height;
            const computed = getComputedStyle(details);
            const collapsedHeight = summary.getBoundingClientRect().height
                + parseFloat(computed.borderTopWidth) + parseFloat(computed.borderBottomWidth)
                + parseFloat(computed.paddingTop) + parseFloat(computed.paddingBottom);
            const targetHeight = desiredOpen ? expandedHeight : collapsedHeight;

            if (Math.abs(targetHeight - startHeight) < 1) {
                details.open = desiredOpen;
                details.classList.remove("is-closing");
                details.style.overflow = originalOverflow;
                return;
            }

            details.style.overflow = "hidden";
            const height = details.animate(
                [{ height: startHeight + "px" }, { height: targetHeight + "px" }],
                { duration, easing: "ease-in-out" }
            );
            const fades = Array.from(details.children)
                .filter((child) => child !== summary && getComputedStyle(child).display !== "none")
                .map((child) => child.animate(
                    [
                        { opacity: reversing ? (priorOpacity.get(child) ?? 1) : (desiredOpen ? 0 : 1) },
                        { opacity: desiredOpen ? 1 : 0 }
                    ],
                    { duration: 210, delay: desiredOpen ? 20 : 0, easing: "ease-out", fill: "both" }
                ));

            running = { height, fades };
            height.onfinish = () => {
                if (!running || running.height !== height) return;
                height.onfinish = null;
                height.cancel();
                fades.forEach((fade) => fade.cancel());
                details.open = desiredOpen;
                details.classList.remove("is-closing");
                details.style.overflow = originalOverflow;
                running = null;
            };
        });

        // 其他程式或瀏覽器原生切換仍以 details.open 為準。
        details.addEventListener("toggle", () => {
            if (!running) desiredOpen = details.open;
        });
    });
  }
  document.querySelectorAll('[data-adminpage]').forEach(button =>
    button.addEventListener('click',() => showPage(button.dataset.adminpage)));
  document.querySelectorAll('[data-jump]').forEach(button =>
    button.addEventListener('click',() => showPage(button.dataset.jump)));
  // 只有問題反饋的統計卡片能切換列表分類；詳情選單不參與篩選。
  const statusFilterCards=Array.from(document.querySelectorAll('#panel-feedback .stat-card[data-status]'));
  function syncStatusFilterCards(){
    for(const card of statusFilterCards)card.classList.toggle('chosen',card.dataset.status===filterStatus);
  }
  for(const card of statusFilterCards){
    card.addEventListener('click',()=>{
      const status=card.dataset.status;
      if(!idList.includes(status))return;
      filterStatus=status;
      saveView();
      showPage('feedback');
      syncStatusFilterCards();
      render();
    });
  }
  for (const id of ['search-input','site-filter','category-filter','read-filter']) {
    $(id)?.addEventListener('input',render);
  }
  // GA4 date filters are managed by the dedicated, live report module.
  bindSettings();
  bindSettingsDisclosures();
  $('detail-close')?.addEventListener('click',closeDetail);
  $('detail-info-toggle').addEventListener('click',()=>setDetailInfoOpen($('detail-info').hidden));
  document.addEventListener('click',event=>{
    const panel=$('detail-info'),toggle=$('detail-info-toggle');
    if(!panel.hidden&&!panel.contains(event.target)&&!toggle.contains(event.target))setDetailInfoOpen(false);
  });
  $('admin-preview-close')?.addEventListener('click',()=>closeFullPreview());
  $('admin-attachment-preview')?.addEventListener('click',event=>{
    if (event.target === $('admin-attachment-preview')) closeFullPreview();
  });
  $('detail-layer')?.addEventListener('click',event => {
    if (event.target === $('detail-layer')) closeDetail();
  });
  $('detail-status')?.addEventListener('change',saveDetailStatus);
  $('detail-delete')?.addEventListener('click',() => {
    if(!current||detailMutation||$('detail-compose').inert)return;
    $('confirm-layer')?.classList.add('open');
    $('confirm-layer')?.setAttribute('aria-hidden','false');
    $('confirm-card')?.focus({preventScroll:true});
  });
  $('admin-reply')?.addEventListener('keydown',event=>{
    if (event.key !== 'Enter' || event.shiftKey || event.isComposing || event.keyCode === 229) return;
    event.preventDefault();
    if (!$('admin-send')?.disabled) $('admin-send')?.click();
  });
  $('admin-send')?.addEventListener('click',async () => {
    if (!current||!canReplyTo(current)||detailMutation||$('detail-compose').inert) return;
    const id = current.id, message = $('admin-reply')?.value.trim();
    if (!message) {
      $('admin-reply-error').hidden = false;
      return;
    }
    const button = $('admin-send');
    if (button.disabled) return;
    const operation=beginDetailMutation('reply');if(!operation)return;
    button.classList.add('is-loading');
    try {
      await api('/feedback/' + encodeURIComponent(id) + '/replies','POST',{message});
      await refresh({afterMutation:true});
      if(current?.id===id && $('detail-layer')?.classList.contains('open'))await openDetail(id);
      notify('已送出回覆。');
    } catch (error) { notify(error.message); }
    finally {button.classList.remove('is-loading');finishDetailMutation(operation);}
  });
  $('cancel-delete')?.addEventListener('click',() => {
    $('detail-delete')?.focus({preventScroll:true});
    $('confirm-layer')?.classList.remove('open');
    $('confirm-layer')?.setAttribute('aria-hidden','true');
  });
  $('confirm-delete')?.addEventListener('click',async () => {
    const operation=beginDetailMutation('delete');if(!operation)return;
    const button=$('confirm-delete');button.disabled=true;
    try {
      await api('/feedback/' + encodeURIComponent(operation.id),'DELETE');
      if(current?.id===operation.id)closeDetail();
      await refresh({afterMutation:true});
      notify('已刪除回饋。');
    } catch (error) { notify(error.message); }
    finally{button.disabled=false;finishDetailMutation(operation);}
  });
  $('feedback-refresh')?.addEventListener('click',()=>void refresh({manual:true}));
  const poll=()=>{if(document.visibilityState==='visible'&&Date.now()-lastListCheck>15000)void refresh();};
  refreshTimer=window.setInterval(()=>{if(document.visibilityState==='visible')void refresh();},60000);
  document.addEventListener('visibilitychange',poll);window.addEventListener('focus',poll);window.addEventListener('online',poll);
  // GA4 statistics, charts and loading/error states are rendered by ga4-dashboard.js.
  document.addEventListener('keydown',event => {
    if (event.key !== 'Escape') return;
    if (messageActions) {event.preventDefault();closeMessageActions();return;}
    if ($('confirm-layer')?.classList.contains('open')) $('cancel-delete')?.click();
    else if (!$('admin-attachment-preview')?.hidden) closeFullPreview();
    else if (!$('detail-info').hidden) setDetailInfoOpen(false,true);
    else if ($('detail-layer')?.classList.contains('open')) closeDetail();
  });
  if (idList.includes(initialView.filterStatus)) filterStatus = initialView.filterStatus;
  syncStatusFilterCards();
  showPage(['overview','analytics','feedback','settings'].includes(initialView.page)
    ? initialView.page : 'overview');
  window.L1nGAdminTime.bindGreeting($('overview-greeting'));
  refresh({quiet:true}).then(()=>{
    if (initialView.detailId && page === 'feedback') openDetail(initialView.detailId);
  });
})();

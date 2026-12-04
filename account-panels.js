// Existing lower-panel layout, backed exclusively by the official API worker.
'use strict';
const saveBtn=document.getElementById('saveBtn'),saveBox=document.getElementById('save');
const saveItems=saveBox.querySelector('.save-items'),saveNew=saveBox.querySelector('.save-new');
const saveName=saveBox.querySelector('.save-name'),saveMake=saveBox.querySelector('.save-make');
const listBox=document.getElementById('chview'),listItems=listBox.querySelector('.pl-items');
const listTitleEl=listBox.querySelector('.pl-title'),listCountEl=listBox.querySelector('.pl-count');
const listBackBtn=listBox.querySelector('.pl-back'),listCloseBtn=listBox.querySelector('.pl-close');
const plMine=plBox.querySelector('.pl-mine');
const PRIVACY={PRIVATE:msg('privacyPrivate'),UNLISTED:msg('privacyUnlisted'),PUBLIC:msg('privacyPublic')};
let saving=null,listTab=null,mineCount='',panelEpoch=0;
let listPlaylist='',listGeneration=0,mineGeneration=0;
saveBtn.innerHTML=IC.save;
saveBox.querySelector('.save-close').innerHTML=IC.close;
setLabel(saveBox.querySelector('.save-close'),msg('saveClose'));
listCloseBtn.innerHTML=IC.close;setLabel(listCloseBtn,msg('closeList'));
listBackBtn.innerHTML=IC.back;setLabel(listBackBtn,msg('backToMine'));
function syncSaveBtn(){saveBtn.hidden=!registry.get(focusId)?.refs.videoId;saveBtn.classList.toggle('is-on',!!saving);setLabel(saveBtn,msg(saving?'saveClose':'saveCurrent'));}
saveBtn.onclick=()=>{if(saving)closeSave();else {const refs=registry.get(focusId)?.refs;if(refs?.videoId)openSave(refs);}};
saveBox.querySelector('.save-close').onclick=()=>closeSave();
function moreButton(container,token,load){
  if(!token)return;
  const button=document.createElement('button');button.type='button';button.className='btn-extra load-more';button.textContent=msg('accountMore');
  button.onclick=async()=>{button.disabled=true;const okay=await load(token);if(okay)button.remove();else button.disabled=false;};container.append(button);
}
async function openSave(refs){
  closeSettings();const current=saving={tab:refs.tab,id:refs.videoId,epoch:++panelEpoch};
  saveBox.querySelector('.save-song').textContent=refs.titleEl.textContent;
  saveName.value='';saveName.disabled=false;saveMake.disabled=true;saveNew.hidden=true;
  showMessage(saveItems,msg('loadingList'));syncSaveBtn();
  await swapView(()=>{if(saving===current){closeListView(true);saveBox.hidden=false;syncLower();syncHeaderList();}});
  await loadSavePage(current);
}
async function loadSavePage(current,pageToken){
  const result=await apiRequest('list',{id:current.id,pageToken});
  if(saving!==current)return false;
  if(result.error){if(!pageToken)accountMessage(saveItems,result,()=>loadSavePage(current));else showToast(apiError(result));return false;}
  if(!pageToken)saveItems.replaceChildren();
  saveItems.append(...result.lists.map(list=>saveRow(list,current)));
  if(!result.lists.length && !pageToken)showMessage(saveItems,msg('noPlaylistsYet'),'save-msg');
  moreButton(saveItems,result.cont,token=>loadSavePage(current,token));saveNew.hidden=false;return true;
}
function closeSave(instant=false){
  if(!saving)return;saving=null;
  const hide=()=>{saveBox.hidden=true;saveItems.replaceChildren();syncLower();syncHeaderList();};
  if(instant)hide();else swapView(hide);syncSaveBtn();
}
function saveRow(list,current){
  const row=document.createElement('button');row.type='button';row.className='save-row';
  row.innerHTML=`<span class="save-box">${IC.check}</span><span class="save-meta"><span class="save-name-text"></span><span class="save-sub"></span></span>`;
  row.querySelector('.save-name-text').textContent=list.title;
  const sub=row.querySelector('.save-sub');sub.textContent=PRIVACY[list.privacy]||'';
  const mark=on=>{row.classList.toggle('is-on',on);row.setAttribute('aria-pressed',on);};mark(list.saved);
  row.onclick=async()=>{
    if(saving!==current)return;
    const on=!row.classList.contains('is-on');row.disabled=true;sub.classList.remove('is-error');sub.textContent=msg(on?'adding':'removing');
    const result=await apiMutation(on?'add':'remove',{list:list.id,id:current.id},()=>saving===current);
    if(saving!==current)return;
    row.disabled=false;
    if(result.ok){mark(on);sub.textContent=PRIVACY[list.privacy]||'';return;}
    sub.textContent=apiError(result);sub.classList.add('is-error');
    // Unknown write outcomes require a fresh server read before another mutation.
    if(result.error==='uncertain')accountMessage(saveItems,result,()=>loadSavePage(current));
  };
  return row;
}
saveName.oninput=()=>{saveMake.disabled=!saveName.value.trim();};
saveNew.onsubmit=async event=>{
  event.preventDefault();const current=saving,title=saveName.value.trim();if(!current || !title || saveMake.disabled)return;
  saveMake.disabled=saveName.disabled=true;
  const result=await apiMutation('create',{title,id:current.id},()=>saving===current);
  if(saving!==current)return;
  saveName.disabled=false;
  if(result.ok){saveName.value='';showToast(msg(result.saved?'accountCreated':'accountCreatedEmpty'));await loadSavePage(current);}
  else {showToast(apiError(result));if(result.error==='uncertain'){saveName.value='';await loadSavePage(current);}else saveMake.disabled=false;}
};
async function loadMine(tab,pageToken){
  const generation=pageToken?mineGeneration:++mineGeneration;
  if(!pageToken){mineCount='';showMessage(plMine,msg('loadingList'));}
  const result=await apiRequest('list',{pageToken});
  if(generation!==mineGeneration || plTab!==tab)return false;
  if(result.error){if(!pageToken)accountMessage(plMine,result,()=>loadMine(tab));else showToast(apiError(result));return false;}
  if(!pageToken)plMine.replaceChildren();
  plMine.append(...result.lists.map(list=>mineRow(tab,list)));
  const count=plMine.querySelectorAll('.pl-row').length;mineCount=msg('playlistCount',count);
  if(!count)showMessage(plMine,msg('noPlaylistsYet'));
  moreButton(plMine,result.cont,token=>loadMine(tab,token));if(plPane==='mine')plCount.textContent=mineCount;return true;
}
function mineRow(tab,list){
  const row=document.createElement('button');row.type='button';row.className='pl-row';
  row.innerHTML=`<span class="thumb-wrap"><span class="thumb-fallback">${IC.list}</span></span><span class="pl-meta"><span class="pl-name"><span></span></span><span class="pl-by"></span></span>`;
  row.querySelector('.pl-name span').textContent=list.title;row.querySelector('.pl-by').textContent=PRIVACY[list.privacy]||'';
  setupSlide(row,row.querySelector('.pl-name span'));row.onclick=()=>openListView(tab,list);return row;
}
async function openListView(tab,list){
  const generation=++listGeneration;listTab=tab;listPlaylist=list.id;
  listTitleEl.textContent=list.title;listCountEl.textContent='';listBackBtn.hidden=false;
  showMessage(listItems,msg('loadingList'));closeSettings();
  await swapView(()=>{if(listGeneration!==generation)return;closeSave(true);plTab=null;plBox.hidden=true;rememberPlaylist(false);listBox.hidden=false;syncLower();syncHeaderList();});
  await loadListPage(generation);
}
async function loadListPage(generation,pageToken){
  const result=await apiRequest('browse',{list:listPlaylist,pageToken});
  if(generation!==listGeneration || !listTab)return false;
  if(result.error){if(!pageToken)accountMessage(listItems,result,()=>loadListPage(generation));else showToast(apiError(result));return false;}
  if(!pageToken)listItems.replaceChildren();
  listItems.append(...result.items.map(item=>accountSong(item,generation)));
  const count=listItems.querySelectorAll('.pl-row').length;
  listCountEl.textContent=msg('songCount',`${count}${result.cont?'+':''}`);
  if(!count)showMessage(listItems,msg('playlistEmpty'));
  moreButton(listItems,result.cont,token=>loadListPage(generation,token));syncListView();return true;
}
function accountSong(item,generation){
  const tab=listTab,playlist=listPlaylist;
  const row=songRow(item,item.byline,async()=>{await openInPage(tab.id,item.id,playlist);refreshSoon();});
  row.dataset.itemId=item.itemId;
  row.addEventListener('contextmenu',event=>{
    event.preventDefault();event.stopPropagation();
    openMenu(event.clientX,event.clientY,[{label:msg('playThis'),run:()=>row.click()},'-',{label:msg('removeFromPlaylist'),danger:true,run:async()=>{
      row.disabled=true;
      const result=await apiMutation('remove',{list:playlist,id:item.id,itemId:item.itemId},()=>generation===listGeneration);
      if(generation!==listGeneration)return;
      if(result.error){row.disabled=false;showToast(apiError(result));return;}
      await loadListPage(generation);showToast(msg('removed'));
    }}],row);
  });return row;
}
function closeListView(instant=false){
  if(!listTab)return;listTab=null;listGeneration++;
  const hide=()=>{listBox.hidden=true;listItems.replaceChildren();syncLower();syncHeaderList();};if(instant)hide();else swapView(hide);
}
listCloseBtn.onclick=()=>closeListView();
// Keep the lower panel open until openPlaylist swaps both views in one transition.
listBackBtn.onclick=()=>{if(listTab)openPlaylist(listTab,false,'mine');};
function syncListView(){if(!listTab)return;if(!registry.has(listTab.id)){closeListView(true);return;}markCurrentRow(listItems,registry.get(listTab.id).refs.videoId);}
function clearAccountPanels(){panelEpoch++;mineGeneration++;closeSave(true);closeListView(true);plMine.replaceChildren();mineCount='';if(plPane==='mine' && plTab)accountMessage(plMine,{error:'login'},()=>loadMine(plTab));}
function accountPanelOpen(){return !!((saving && !saveBox.hidden) || (listTab && !listBox.hidden) || (plTab && plPane==='mine' && !plBox.hidden));}
function refreshAccountPanel(){
  if(saving && !saveBox.hidden)void loadSavePage(saving);
  else if(listTab && !listBox.hidden)void loadListPage(listGeneration);
  else if(plTab && plPane==='mine' && !plBox.hidden)void loadMine(plTab);
}
// Channel browsing remains a link; no internal endpoint or undocumented upload-list ID.
async function openChannel(refs){
  try {const url=new URL(refs.channelUrl);if(url.origin==='https://www.youtube.com' && !url.username && !url.password && /^\/(?:@[^/]+|channel\/[^/]+|c\/[^/]+|user\/[^/]+)(?:\/|$)/.test(url.pathname)){url.search='';url.hash='';await chrome.tabs.create({url:url.href});return;}}catch{}
  goToTab(refs.tab);
}

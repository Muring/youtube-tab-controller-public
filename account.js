'use strict';
let accountState = {configured:false,connected:false,revocationPending:false};
let accountStatusReady=false;
const apiRequest = async (op,args={}) => {
  try {return await chrome.runtime.sendMessage({action:'youtubeApi',op,args}) || {error:'failed'};}
  catch {return {error:'failed'};}
};
async function apiMutation(op,args,isCurrent=()=>true) {
  const grant=await apiRequest('authorizeWrite');
  if(grant.error)return grant;
  accountState=grant;syncWriteNotice();
  if(!isCurrent())return {error:'cancelled'};
  return apiRequest(op,args);
}
function syncWriteNotice(){document.querySelectorAll('.account-write-notice').forEach(node=>{node.hidden=!!accountState.writeGranted;});}
const apiError = result => msg({login:'accountRequired',setup:'accountSetup',scope:'accountScope',writeRequired:'accountWriteRequired',quota:'accountQuota',apiDisabled:'accountApiDisabled',forbidden:'accountForbidden',notFound:'accountNotFound',network:'accountNetwork',uncertain:'accountUncertain',unsupported:'accountUnsupported',revoke:'accountRevokeFailed',cancelled:'accountRequired'}[result.error] || 'accountFailed');
async function updateAccountStatus() {
  const result=await apiRequest('status');
  const justConnected=accountStatusReady && !result.error && result.connected && !accountState.connected;
  if (!result.error) {accountState=result;accountStatusReady=true;}
  syncWriteNotice();
  const node=document.getElementById('accountStatus');
  node.textContent=result.error?apiError(result):msg(!accountState.configured?'accountSetup':accountState.revocationPending?'accountRevokeFailed':accountState.connected?'accountConnected':'accountDisconnected');
  document.getElementById('accountConnect').hidden=accountState.connected;
  document.getElementById('accountConnect').disabled=!accountState.configured;
  document.getElementById('accountDisconnect').hidden=!accountState.connected && !accountState.revocationPending;
  if(justConnected)refreshAccountPanel();
}
document.getElementById('accountConnect').addEventListener('click',async()=>{
  const button=document.getElementById('accountConnect');if(button.disabled)return;
  button.disabled=true;
  const result=await apiRequest('connect');
  await updateAccountStatus();
  if(result.error)document.getElementById('accountStatus').textContent=apiError(result);
  else if(accountPanelOpen())closeSettings();
});
document.getElementById('accountDisconnect').addEventListener('click',async()=>{
  const button=document.getElementById('accountDisconnect');button.disabled=true;
  clearAccountPanels();
  const result=await apiRequest('disconnect');
  await updateAccountStatus();button.disabled=false;
  if(result.error)document.getElementById('accountStatus').textContent=apiError(result);
});
chrome.storage.onChanged.addListener((changes,area)=>{
  if(area==='local' && (changes.youtubeConnected || changes.youtubeWriteGranted)){
    if(changes.youtubeConnected && !changes.youtubeConnected.newValue)clearAccountPanels();
    updateAccountStatus();
  }
});
function accountMessage(container,result,retry) {
  const note=showMessage(container,apiError(result),'save-msg');
  const button=document.createElement('button');button.type='button';button.className='btn-extra';
  const auth=['login','setup','scope','revoke'].includes(result.error);
  button.textContent=msg(auth?'accountSettings':'accountRefresh');
  button.onclick=auth?()=>openSettings():retry;
  note.append(button);
}
updateAccountStatus();

// Official Data API only. Tokens stay in Chrome Identity / this worker.
'use strict';
function createYouTubeApi({identity, storage, manifest, fetch: request, now = Date.now}) {
  const readScope = 'https://www.googleapis.com/auth/youtube.readonly';
  const writeScope = 'https://www.googleapis.com/auth/youtube.force-ssl';
  const base = 'https://www.googleapis.com/youtube/v3/';
  let epoch = 0, writes = Promise.resolve();
  let readVersion = 0;
  const recentReads = new Map(), pendingReads = new Map();
  function clearReads() { readVersion++; recentReads.clear(); pendingReads.clear(); }
  async function cachedRead(op,args) {
    if (!(await flags()).youtubeConnected) { clearReads(); fail('login'); }
    const key=JSON.stringify([op,args.list || '',args.id || '',args.pageToken || '']);
    const cached=recentReads.get(key);
    if(cached && now()-cached.at<60000)return structuredClone(cached.value);
    recentReads.delete(key);
    if(pendingReads.has(key))return structuredClone(await pendingReads.get(key));
    const version=readVersion,generation=epoch;
    const job=(async()=>{
      const value=await (op==='list'?list(args):browse(args));
      if(generation!==epoch)fail('cancelled');
      if(version===readVersion){
        if(recentReads.size>=100)recentReads.delete(recentReads.keys().next().value);
        recentReads.set(key,{at:now(),value});
      }
      return value;
    })();
    pendingReads.set(key,job);
    try{return structuredClone(await job);}
    finally{if(pendingReads.get(key)===job)pendingReads.delete(key);}
  }
  const controllers = new Set();
  let clientReady;
  function ensureClient() {
    if(!clientReady)clientReady=(async()=>{
      const clientId=manifest.oauth2?.client_id || '';
      const state=await storage.get(['youtubeOAuthClientId','youtubeConnected','youtubeAuthVersion']);
      if(state.youtubeOAuthClientId===clientId && state.youtubeAuthVersion===2)return;
      // Clear this extension's cached login, without revoking another app's grant.
      if(state.youtubeOAuthClientId || state.youtubeConnected)await identity.clearAllCachedAuthTokens();
      clearReads();
      await storage.set({youtubeOAuthClientId:clientId,youtubeAuthVersion:2,youtubeConnected:false,youtubeWriteGranted:false,youtubeRevokePending:false});
    })().catch(error=>{clientReady=null;throw error;});
    return clientReady;
  }
  const configured = () => /^\d+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/.test(manifest.oauth2?.client_id || '');
  const fail = code => { throw Object.assign(new Error(code), {code}); };
  const valid = value => typeof value === 'string' && /^[\w-]{1,160}$/.test(value);
  const requireId = value => { if (!valid(value)) fail('invalid'); return value; };
  async function flags() { return storage.get(['youtubeConnected','youtubeWriteGranted','youtubeRevokePending']); }
  async function token(interactive = false,write = false) {
    if (!configured()) fail('setup');
    // force-ssl covers both reads and writes; keep readonly for existing read-only accounts.
    const scope=write || (await flags()).youtubeWriteGranted?writeScope:readScope;
    try {
      const result = await identity.getAuthToken({interactive,scopes:[scope],enableGranularPermissions:true});
      const value = typeof result === 'string' ? result : result?.token;
      if (!value) fail('login');
      if (result.grantedScopes && !result.grantedScopes.includes(scope)) fail('scope');
      return value;
    } catch (error) {
      if (!interactive) await storage.set(write?{youtubeWriteGranted:false}:{youtubeConnected:false,youtubeWriteGranted:false});
      fail(write?'writeRequired':error.code || 'login');
    }
  }
  async function status() {
    const state = await flags();
    return {configured:configured(),connected:!!state.youtubeConnected,writeGranted:!!state.youtubeConnected && !!state.youtubeWriteGranted,revocationPending:!!state.youtubeRevokePending};
  }
  async function connect() {
    clearReads();
    const started = epoch;
    try { await token(true,true); }
    catch(error) { fail(error.code==='setup'?'setup':'login'); }
    if (started !== epoch) fail('cancelled');
    await storage.set({youtubeConnected:true,youtubeWriteGranted:true,youtubeRevokePending:false});
    return {ok:true,...await status()};
  }
  async function authorizeWrite() {
    const state=await flags();if(!state.youtubeConnected)fail('login');
    if(state.youtubeWriteGranted)return {ok:true,...await status()};
    const started=epoch;
    await token(true,true);
    if(started!==epoch)fail('cancelled');
    await storage.set({youtubeWriteGranted:true});
    return {ok:true,...await status()};
  }
  async function disconnect() {
    const previous=await flags();
    epoch++;
    clearReads();
    controllers.forEach(controller => controller.abort());
    await storage.set({youtubeConnected:false,youtubeWriteGranted:false,youtubeRevokePending:true});
    let value;
    try { value = await token(false,!!previous.youtubeWriteGranted); } catch {
      // No usable token: local data is cleared, but the user must check Google's permissions page.
      return {error:'revoke',...await status()};
    }
    const controller = new AbortController(), timer = setTimeout(()=>controller.abort(),15000);
    try {
      const result = await request('https://oauth2.googleapis.com/revoke', {
        method:'POST',credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal,
        headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({token:value}).toString(),
      });
      // Google's invalid_token response means that this token is already invalid.
      const body = result.ok ? null : await result.json().catch(()=>null);
      if (!result.ok && !(result.status===400 && body?.error==='invalid_token')) fail('revoke');
      await identity.clearAllCachedAuthTokens();
      await storage.set({youtubeRevokePending:false});
      return {ok:true,...await status()};
    } catch { return {error:'revoke',...await status()}; }
    finally { clearTimeout(timer); }
  }
  async function api(resource, query, method='GET', body, retried=false) {
    const generation = epoch;
    const state=await flags(),write=method!=='GET';
    if (!state.youtubeConnected) fail('login');
    if(write && !state.youtubeWriteGranted)fail('writeRequired');
    const auth = await token(false,write);
    if (generation !== epoch) fail('cancelled');
    const url = new URL(resource,base);
    for (const [key,value] of Object.entries(query)) if (value !== undefined && value !== null && value !== '') url.searchParams.set(key,String(value));
    const controller = new AbortController(); controllers.add(controller);
    const timer = setTimeout(()=>controller.abort(),15000);
    let response;
    try {
      response = await request(url.href, {method,credentials:'omit',cache:'no-store',redirect:'error',signal:controller.signal,
        headers:{Authorization:`Bearer ${auth}`,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})});
    } catch { fail(generation!==epoch?'cancelled':method==='GET'?'network':'uncertain'); }
    finally {clearTimeout(timer);controllers.delete(controller);}
    if (generation !== epoch) fail('cancelled');
    if (response.status===401) {
      await identity.removeCachedAuthToken({token:auth});
      if (method==='GET' && !retried) return api(resource,query,method,body,true);
      await storage.set(write?{youtubeWriteGranted:false}:{youtubeConnected:false,youtubeWriteGranted:false});fail(write?'writeRequired':'login');
    }
    if (response.status===204) return {};
    const data = await response.json().catch(()=>null);
    if (!response.ok) {
      const reason = data?.error?.errors?.[0]?.reason;
      if (['quotaExceeded','dailyLimitExceeded','rateLimitExceeded'].includes(reason) || response.status===429) fail('quota');
      if (reason==='accessNotConfigured' || reason==='serviceDisabled') fail('apiDisabled');
      if (reason==='insufficientPermissions') {
        if(write)await storage.set({youtubeWriteGranted:false});
        fail(write?'writeRequired':'scope');
      }
      if (response.status===404) fail('notFound');
      if (response.status===403) fail('forbidden');
      fail(method!=='GET' && response.status>=500?'uncertain':'failed');
    }
    if (!data) fail(method==='GET'?'failed':'uncertain');
    return data;
  }
  const listInfo = item => ({id:item.id,title:item.snippet?.title || item.id,privacy:(item.status?.privacyStatus || '').toUpperCase()});
  async function matches(list, video) {
    const result=[];let pageToken;
    do {
      const data=await api('playlistItems',{part:'id',playlistId:list,videoId:video,maxResults:50,pageToken});
      result.push(...(data.items || []));pageToken=data.nextPageToken;
    } while(pageToken);
    return result;
  }
  async function list(args) {
    if (args.id) requireId(args.id);
    const data=await api('playlists',{part:'snippet,status',mine:true,maxResults:50,pageToken:args.pageToken});
    const lists=(data.items || []).map(listInfo);
    // Five concurrent reads bound the save-checkbox lookup load. No background polling.
    if (args.id) for(let offset=0;offset<lists.length;offset+=5) await Promise.all(lists.slice(offset,offset+5).map(async entry=>{
      entry.saved=(await matches(entry.id,args.id)).length>0;
    }));
    return {lists,cont:data.nextPageToken || null};
  }
  async function browse(args) {
    const list=requireId(args.list);
    if (['WL','HL'].includes(list)) fail('unsupported');
    const data=await api('playlistItems',{part:'snippet,contentDetails',playlistId:list,maxResults:50,pageToken:args.pageToken});
    return {items:(data.items || []).filter(item=>item.snippet?.resourceId?.videoId).map(item=>({
      id:item.snippet.resourceId.videoId,itemId:item.id,title:item.snippet.title,byline:item.snippet.videoOwnerChannelTitle || '',
    })),cont:data.nextPageToken || null};
  }
  async function owned(list) {
    let pageToken;
    do {const result=await api('playlists',{part:'id',mine:true,maxResults:50,pageToken});if(result.items?.some(item=>item.id===list))return;pageToken=result.nextPageToken;}while(pageToken);
    fail('forbidden');
  }
  async function add(args) {
    const list=requireId(args.list),id=requireId(args.id);
    await owned(list);
    const found=await matches(list,id);if(found.length)return {ok:true,itemId:found[0].id};
    const result=await api('playlistItems',{part:'snippet'},'POST',{snippet:{playlistId:list,resourceId:{kind:'youtube#video',videoId:id}}});
    return {ok:true,itemId:result.id};
  }
  async function remove(args) {
    const list=requireId(args.list),id=requireId(args.id);await owned(list);
    const found=await matches(list,id);
    const targets=args.itemId?found.filter(item=>item.id===requireId(args.itemId)):found;
    for(const item of targets) await api('playlistItems',{id:item.id},'DELETE');
    return {ok:true,removed:targets.length};
  }
  async function create(args) {
    requireId(args.id);
    const title=String(args.title || '').trim();if(!title || title.length>150)fail('invalid');
    const result=await api('playlists',{part:'snippet,status'},'POST',{snippet:{title},status:{privacyStatus:'private'}});
    try {
      await api('playlistItems',{part:'snippet'},'POST',{snippet:{playlistId:result.id,resourceId:{kind:'youtube#video',videoId:args.id}}});
      return {ok:true,id:result.id,saved:true};
    } catch(error) { return {ok:true,id:result.id,saved:false,warning:error.code || 'failed'}; }
  }
  async function dispatch(op,args={}) {
    try {
      await ensureClient();
      if(op==='status')return await status();
      if(op==='connect')return await connect();
      if(op==='authorizeWrite')return await authorizeWrite();
      if(op==='disconnect')return await disconnect();
      if(op==='list' || op==='browse')return await cachedRead(op,args);
      const operation={add,remove,create}[op];if(!operation)fail('invalid');
      const started=epoch;
      const job=writes.catch(()=>{}).then(async()=>{
        if(started!==epoch)fail('cancelled');
        const state=await flags();if(!state.youtubeConnected)fail('login');if(!state.youtubeWriteGranted)fail('writeRequired');
        clearReads();
        try{return await operation(args);}finally{clearReads();}
      });
      writes=job;return await job;
    } catch(error) {return {error:error.code || 'failed'};}
  }
  async function invalidate() {
    epoch++;clearReads();controllers.forEach(controller=>controller.abort());
    await storage.set({youtubeConnected:false,youtubeWriteGranted:false});
  }
  return {dispatch,invalidate};
}
if (typeof module !== 'undefined') module.exports = {createYouTubeApi};

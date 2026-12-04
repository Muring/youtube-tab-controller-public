const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createYouTubeApi}=require('../youtube-api');
const scope='https://www.googleapis.com/auth/youtube.force-ssl';
const readScope='https://www.googleapis.com/auth/youtube.readonly';
function fixture(handler,options={}){
  const stored={youtubeConnected:options.connected??true,youtubeWriteGranted:true,youtubeAuthVersion:2,youtubeOAuthClientId:options.configured===false?'':'123-example.apps.googleusercontent.com',...options.stored},calls=[],auth=[];
  const identity={
    async getAuthToken(details){auth.push(details);if(options.noToken || (options.denyWrite && details.scopes.includes(scope)))throw Error('No token');return {token:'test-access-token',grantedScopes:options.grantedScopes || details.scopes};},
    async removeCachedAuthToken(){calls.push({removedToken:true});},
    async clearAllCachedAuthTokens(){calls.push({clearedTokens:true});},
  };
  const api=createYouTubeApi({manifest:options.configured===false?{}:{oauth2:{client_id:'123-example.apps.googleusercontent.com'}},identity,
    now:options.now,
    storage:{async get(keys){return Object.fromEntries(keys.map(k=>[k,stored[k]]));},async set(value){Object.assign(stored,value);}},
    fetch:async(url,init)=>{const call={url:new URL(url),...init};calls.push(call);return handler(call,calls);},
  });
  return {api,stored,calls,auth};
}
const reply=(body={},status=200)=>({ok:status>=200&&status<300,status,json:async()=>body});
test('initial connection grants reading and editing in one interactive request',async()=>{
 const f=fixture(c=>c.method==='POST'?reply({id:'PLnew'}):reply({items:[]}),{connected:false});
 assert.equal((await f.api.dispatch('connect')).writeGranted,true);
 await f.api.dispatch('list');await f.api.dispatch('browse',{list:'PLone'});
 assert.equal((await f.api.dispatch('authorizeWrite')).writeGranted,true);
 assert.equal((await f.api.dispatch('create',{title:'New',id:'video'})).saved,true);
 assert.ok(f.auth.every(a=>a.scopes.length===1 && a.scopes[0]===scope));
 assert.equal(f.auth.filter(a=>a.interactive).length,1);
});
test('declining initial combined consent leaves the account disconnected',async()=>{
 const f=fixture(()=>reply(),{connected:false,denyWrite:true,stored:{youtubeWriteGranted:false}});
 assert.equal((await f.api.dispatch('connect')).error,'login');
 assert.equal((await f.api.dispatch('status')).connected,false);
 assert.equal((await f.api.dispatch('list')).error,'login');assert.equal(f.calls.length,0);
});
test('declining edit consent keeps read access and cannot perform writes',async()=>{
 const f=fixture(()=>reply({items:[]}),{denyWrite:true,stored:{youtubeWriteGranted:false}});
 assert.equal((await f.api.dispatch('authorizeWrite')).error,'writeRequired');
 assert.equal((await f.api.dispatch('status')).connected,true);assert.equal(f.stored.youtubeWriteGranted,false);
 assert.deepEqual((await f.api.dispatch('list')).lists,[]);
 for(const op of ['add','remove','create'])assert.equal((await f.api.dispatch(op,{list:'PLone',id:'video',title:'New'})).error,'writeRequired');
 assert.ok(f.calls.every(c=>c.method==='GET'));
});
test('an edit token without the edit scope is rejected without dropping read access',async()=>{
 const f=fixture(()=>reply({items:[]}),{grantedScopes:[readScope],stored:{youtubeWriteGranted:false}});
 assert.equal((await f.api.dispatch('authorizeWrite')).error,'writeRequired');
 assert.equal((await f.api.dispatch('status')).connected,true);assert.equal(f.calls.length,0);
});
test('pre-incremental connections reset once and do not silently request editing',async()=>{
 const f=fixture(()=>reply(),{stored:{youtubeAuthVersion:undefined}});
 assert.equal((await f.api.dispatch('status')).connected,false);
 assert.equal(f.auth.length,0);assert.equal(f.stored.youtubeAuthVersion,2);
 await f.api.dispatch('connect');assert.deepEqual(f.auth[0].scopes,[scope]);
});
test('switching OAuth clients clears only local tokens and requires new consent',async()=>{
 const f=fixture(()=>reply(),{stored:{youtubeOAuthClientId:'123-old.apps.googleusercontent.com'}});
 const states=await Promise.all([f.api.dispatch('status'),f.api.dispatch('status')]);
 assert.ok(states.every(s=>s.configured && !s.connected));
 assert.equal(f.calls.filter(c=>c.clearedTokens).length,1);
 assert.equal(f.calls.some(c=>c.url),false);assert.equal(f.auth.length,0);
 assert.equal((await f.api.dispatch('list')).error,'login');
 assert.equal((await f.api.dispatch('connect')).ok,true);
 assert.equal(f.auth[0].interactive,true);
 assert.equal(f.stored.youtubeOAuthClientId,'123-example.apps.googleusercontent.com');
});
test('legacy installations without a client marker reset; unchanged clients stay connected',async()=>{
 const legacy=fixture(()=>reply(),{stored:{youtubeOAuthClientId:undefined}});
 assert.equal((await legacy.api.dispatch('status')).connected,false);
 assert.equal(legacy.calls.filter(c=>c.clearedTokens).length,1);
 const same=fixture(()=>reply());assert.equal((await same.api.dispatch('status')).connected,true);
 assert.equal(same.calls.length,0);
});
test('no API call or interactive login before explicit connect; tokens never persisted',async()=>{
 const f=fixture(()=>reply(),{connected:false});assert.equal((await f.api.dispatch('list')).error,'login');assert.equal(f.auth.length,0);
 assert.equal((await f.api.dispatch('connect')).ok,true);assert.equal(f.auth[0].interactive,true);
 assert.deepEqual(f.stored,{youtubeConnected:true,youtubeWriteGranted:true,youtubeAuthVersion:2,youtubeRevokePending:false,youtubeOAuthClientId:'123-example.apps.googleusercontent.com'});
 const missing=fixture(()=>reply(),{configured:false,connected:false});assert.equal((await missing.api.dispatch('connect')).error,'setup');
});
test('reopening playlists uses memory for one minute, separating pages and playlist contents',async()=>{
 let time=0;const f=fixture(()=>reply({items:[]}),{now:()=>time});
 await f.api.dispatch('list');await f.api.dispatch('list');assert.equal(f.calls.length,1);
 await f.api.dispatch('list',{pageToken:'next'});assert.equal(f.calls.length,2);
 await f.api.dispatch('browse',{list:'PLone'});await f.api.dispatch('browse',{list:'PLone'});assert.equal(f.calls.length,3);
 await f.api.dispatch('browse',{list:'PLtwo'});assert.equal(f.calls.length,4);
 time=60000;await f.api.dispatch('list');assert.equal(f.calls.length,5);
 assert.deepEqual(f.stored,{youtubeConnected:true,youtubeWriteGranted:true,youtubeAuthVersion:2,youtubeOAuthClientId:'123-example.apps.googleusercontent.com'});
});
test('concurrent reopening shares a request, while failed reads can retry',async()=>{
 let release;const f=fixture(()=>new Promise(r=>release=r));
 const a=f.api.dispatch('list'),b=f.api.dispatch('list');
 await new Promise(r=>setImmediate(r));assert.equal(f.calls.length,1);
 release(reply({items:[]}));assert.deepEqual(await a,await b);
 let attempts=0;const g=fixture(()=>++attempts===1?reply({},500):reply({items:[]}));
 assert.equal((await g.api.dispatch('list')).error,'failed');
 assert.ok((await g.api.dispatch('list')).lists);assert.equal(attempts,2);
});
test('writes and account disconnect invalidate cached playlist reads',async()=>{
 const f=fixture(c=>c.method==='POST'?reply({id:'created'}):reply({items:[]}));
 await f.api.dispatch('list');await f.api.dispatch('create',{title:'New',id:'video'});
 const count=f.calls.length;await f.api.dispatch('list');assert.equal(f.calls.length,count+1);
 await f.api.invalidate();assert.equal((await f.api.dispatch('list')).error,'login');
 await f.api.dispatch('connect');const next=f.calls.length;await f.api.dispatch('list');assert.equal(f.calls.length,next+1);
});
test('a read finishing after a write cannot restore obsolete cached data',async()=>{
 let release,reads=0;
 const f=fixture(c=>{
  if(c.method==='POST')return reply({id:'created'});
  reads++;return reads===1?new Promise(r=>release=r):reply({items:[{id:'PLnew'}]});
 });
 const old=f.api.dispatch('list');await new Promise(r=>setImmediate(r));
 await f.api.dispatch('create',{title:'New',id:'video'});
 release(reply({items:[]}));await old;
 assert.equal((await f.api.dispatch('list')).lists[0].id,'PLnew');assert.equal(reads,2);
});
test('list pagination and saved-state lookup use documented endpoints with bearer auth',async()=>{
 const f=fixture(c=>c.url.pathname.endsWith('/playlists')?reply({items:[{id:'PLone',snippet:{title:'One'},status:{privacyStatus:'private'}}],nextPageToken:'next'}):reply({items:[{id:'entry1'}]}));
 const result=await f.api.dispatch('list',{id:'video',pageToken:'page'});assert.equal(result.cont,'next');assert.equal(result.lists[0].saved,true);
 assert.equal(f.calls[0].url.searchParams.get('pageToken'),'page');assert.equal(f.calls[1].url.searchParams.get('videoId'),'video');
 for(const c of f.calls){assert.equal(c.url.origin,'https://www.googleapis.com');assert.equal(c.headers.Authorization,'Bearer test-access-token');assert.equal(c.credentials,'omit');assert.equal(c.redirect,'error');}
 assert.ok(f.auth.every(a=>!a.interactive));assert.equal(JSON.stringify(f.stored).includes('test-access-token'),false);
});
test('duplicate add is idempotent and delete uses playlist-item ID, not video ID',async()=>{
 const f=fixture(c=>c.url.pathname.endsWith('/playlists')?reply({items:[{id:'PLone'}]}):c.method==='DELETE'?reply({},204):reply({items:[{id:'entry1'},{id:'entry2'}]}));
 assert.equal((await f.api.dispatch('add',{list:'PLone',id:'video'})).ok,true);assert.equal(f.calls.some(c=>c.method==='POST'),false);
 assert.equal((await f.api.dispatch('remove',{list:'PLone',id:'video',itemId:'entry2'})).removed,1);
 assert.equal(f.calls.find(c=>c.method==='DELETE').url.searchParams.get('id'),'entry2');
});
test('create reports an existing empty playlist when the second write fails',async()=>{
 const f=fixture(c=>c.url.pathname.endsWith('/playlists')?reply({id:'PLnew'}):reply({error:{errors:[{reason:'quotaExceeded'}]}},403));
 const result=await f.api.dispatch('create',{title:'New',id:'video'});assert.deepEqual(result,{ok:true,id:'PLnew',saved:false,warning:'quota'});
 assert.equal(JSON.parse(f.calls[0].body).status.privacyStatus,'private');
});
test('GET refreshes a rejected token once; uncertain writes are never retried',async()=>{
 let reads=0;const f=fixture(()=>++reads===1?reply({},401):reply({items:[]}));await f.api.dispatch('list');assert.equal(reads,2);assert.ok(f.calls.some(c=>c.removedToken));
 let writes=0;const g=fixture(c=>{if(c.method==='POST'){writes++;throw Error('lost response');}return c.url.pathname.endsWith('/playlists')?reply({items:[{id:'PLone'}]}):reply({items:[]});});
 assert.equal((await g.api.dispatch('add',{list:'PLone',id:'video'})).error,'uncertain');assert.equal(writes,1);
});
test('disconnect revokes at Google, clears cached tokens and blocks later reads',async()=>{
 const f=fixture(()=>reply());assert.equal((await f.api.dispatch('disconnect')).ok,true);
 assert.equal(f.calls[0].url.href,'https://oauth2.googleapis.com/revoke');assert.equal(f.calls[0].method,'POST');assert.ok(f.calls.some(c=>c.clearedTokens));
 assert.equal((await f.api.dispatch('browse',{list:'PLone'})).error,'login');assert.equal(f.stored.youtubeRevokePending,false);
});
test('revocation failure is explicit; only an explicit new connect resumes access',async()=>{
 const f=fixture(()=>{throw Error('offline');});const result=await f.api.dispatch('disconnect');assert.equal(result.error,'revoke');assert.equal(result.connected,false);assert.equal(result.revocationPending,true);
 assert.equal((await f.api.dispatch('list')).error,'login');assert.equal(f.calls.some(c=>c.clearedTokens),false);
 assert.equal((await f.api.dispatch('connect')).ok,true);assert.equal(f.auth.at(-1).interactive,true);
});
test('late responses after disconnect cannot repopulate account data',async()=>{
 let release,started;const running=new Promise(r=>started=r);
 const f=fixture(c=>{if(c.url.pathname==='/revoke')return reply();started();return new Promise(r=>release=r);});
 const pending=f.api.dispatch('list');await running;await f.api.dispatch('disconnect');release(reply({items:[{id:'private-list'}]}));
 assert.equal((await pending).error,'cancelled');
});
test('special playlists and arbitrary proxy operations are rejected',async()=>{
 const f=fixture(()=>reply());assert.equal((await f.api.dispatch('browse',{list:'WL'})).error,'unsupported');assert.equal((await f.api.dispatch('fetch',{url:'https://evil.test'})).error,'invalid');assert.equal(f.calls.length,0);
});
test('cancelled authorization produces no connection flag or API request',async()=>{
 const f=fixture(()=>reply(),{connected:false,noToken:true});assert.equal((await f.api.dispatch('connect')).error,'login');assert.equal(f.stored.youtubeConnected,false);assert.equal(f.calls.length,0);
});
test('concurrent add actions serialize their existence checks to prevent duplicates',async()=>{
 let exists=false,writes=0;
 const f=fixture(c=>{
  if(c.url.pathname.endsWith('/playlists'))return reply({items:[{id:'PLone'}]});
  if(c.method==='POST'){exists=true;writes++;return reply({id:'entry'});}
  return reply({items:exists?[{id:'entry'}]:[]});
 });
 const results=await Promise.all([f.api.dispatch('add',{list:'PLone',id:'video'}),f.api.dispatch('add',{list:'PLone',id:'video'})]);
 assert.ok(results.every(r=>r.ok));assert.equal(writes,1);
});

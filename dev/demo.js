'use strict';
(() => {
  const {lang,messages}=window.DEMO_CONFIG;
  const event=()=>{const listeners=[];return {addListener:fn=>listeners.push(fn),emit:(...args)=>listeners.forEach(fn=>fn(...args))};};
  let data=JSON.parse(localStorage.getItem('pc-demo-settings')||'{}');
  const state=(title,extra={})=>({found:true,ready:true,paused:true,muted:false,volume:70,currentTime:96,duration:240,repeat:'off',shuffle:false,inPlaylist:false,title,channel:'Studio notes',channelUrl:'https://www.youtube.com/@StudioNotes',...extra});
  let tabs=[
    {id:1,windowId:1,url:'https://www.youtube.com/watch?v=demo1&list=PLdemo',state:state('늦은 밤, 조용히 듣는 플레이리스트',{paused:false,inPlaylist:true,duration:3600,currentTime:930})},
    {id:2,windowId:1,url:'https://www.youtube.com/watch?v=demo2',state:state('작은 공간을 바꾸는 데스크 셋업')},
    {id:3,windowId:1,url:'https://www.youtube.com/watch?v=demo3',state:state('비 오는 날의 산책 — 도시의 소리')},
    {id:4,windowId:1,url:'https://www.youtube.com/watch?v=demo4',state:state('주말 아침, 천천히 만드는 커피')}
  ];
  const playlist={title:'늦은 밤의 플레이리스트',current:'demo1',mix:false,items:Array.from({length:12},(_,i)=>({id:`demo${i+1}`,title:i===0?'늦은 밤, 조용히 듣는 플레이리스트':`조용한 밤의 음악 ${i+1}`,byline:'Studio notes'}))};
  const calls=[],changes=event();
  const get=id=>{const tab=tabs.find(t=>t.id===id);if(!tab)throw Error('Missing tab');return tab;};
  let apiConnected=false,writeGranted=false;
  let accountLists=[{id:'PLdemo',title:'늦은 밤의 플레이리스트',privacy:'PRIVATE',saved:true},{id:'PLwork',title:'집중할 때 듣는 음악',privacy:'PUBLIC',saved:false}];
  let accountItems=playlist.items.map((item,index)=>({...item,itemId:'item'+index}));
  window.demo={calls,tabs,playlist,apiError:null,writeDenied:false,apiDelay:0,setTabs(value){tabs=value;this.tabs=tabs;}};
  async function demoApi(op,args={}){
    calls.push(['api',op,args]);
    if(op==='status')return {configured:true,connected:apiConnected,writeGranted,revocationPending:false};
    if(op==='connect'){if(demo.connectError)return {error:demo.connectError};apiConnected=true;writeGranted=!demo.legacyReadOnly;changes.emit({youtubeConnected:{oldValue:false,newValue:true}},'local');return {ok:true,configured:true,connected:true,writeGranted};}
    if(op==='disconnect'){apiConnected=false;writeGranted=false;return {ok:true,connected:false,writeGranted};}
    if(!apiConnected)return {error:'login'};
    if(op==='authorizeWrite'){if(demo.writeDenied)return {error:'writeRequired'};writeGranted=true;return {ok:true,configured:true,connected:true,writeGranted};}
    if(demo.apiError)return {error:demo.apiError};
    if(['add','remove','create'].includes(op) && !writeGranted)return {error:'writeRequired'};
    if(demo.apiDelay && ['list','browse'].includes(op))await new Promise(resolve=>setTimeout(resolve,demo.apiDelay));
    if(op==='list')return {lists:structuredClone(accountLists),cont:null};
    if(op==='browse')return {items:structuredClone(accountItems),cont:null};
    if(op==='add'||op==='remove'){
      const list=accountLists.find(l=>l.id===args.list);if(list)list.saved=op==='add';
      if(args.itemId)accountItems=accountItems.filter(item=>item.itemId!==args.itemId);
      return {ok:true};
    }
    if(op==='create'){const id='PLnew';accountLists.push({id,title:args.title,privacy:'PRIVATE',saved:true});return {ok:true,id,saved:true};}
    return {error:'failed'};
  }
  window.chrome={
    i18n:{getUILanguage:()=>lang,getMessage:(key,subs=[])=>key==='@@ui_locale'?lang:(messages[key]?.message||'').replace(/\$(\d)/g,(_,i)=>subs[i-1]||'')},
    commands:{getAll:async()=>[{name:'toggle-play',description:lang==='ko'?'재생 / 일시정지':'Play / pause',shortcut:'Alt+Shift+K'}]},
    runtime:{getURL:name=>new URL(name,location.href).href,sendMessage:async message=>{if(message.action==='youtubeApi')return demoApi(message.op,message.args);calls.push(['runtime',message]);return {ok:true};}},
    storage:{onChanged:changes,local:{
      async get(keys){return Object.fromEntries((Array.isArray(keys)?keys:[keys]).map(key=>[key,data[key]]));},
      async set(value){const delta=Object.fromEntries(Object.entries(value).map(([k,v])=>[k,{oldValue:data[k],newValue:v}]));Object.assign(data,value);localStorage.setItem('pc-demo-settings',JSON.stringify(data));changes.emit(delta,'local');}
    }},
    windows:{update:async(id,value)=>{calls.push(['window',id,value]);}},
    scripting:{executeScript:async options=>{
      const tab=get(options.target.tabId);
      if(options.files)return [];
      if(options.args?.length===1){const value=options.args[0];if(value!==null){tab.state.volume=value;tab.state.muted=false;}return [{result:{volume:tab.state.volume,muted:tab.state.muted}}];}
      tab.state.pip=!tab.state.pip;calls.push(['pip',tab.id]);return [{result:tab.state.pip?'opened':'closed'}];
    }},
    tabs:{
      query:async()=>tabs.map(({state,...tab})=>({...tab,title:state.title})),
      update:async(id,value)=>{calls.push(['update',id,value]);return get(id);},
      create:async value=>{calls.push(['create',value]);return value;},
      remove:async id=>{calls.push(['remove',id]);tabs=tabs.filter(t=>t.id!==id);},
      sendMessage:async(id,message)=>{
        const tab=get(id),s=tab.state;
        if(message.action==='ping')return {pong:true};
        if(message.action==='getState')return {...s};
        if(message.action==='getTime')return {found:true,currentTime:s.currentTime,duration:s.duration};
        if(message.action==='getPlaylist')return s.inPlaylist?playlist:{items:[]};
        calls.push([message.action,id,message]);
        if(message.action==='play')s.paused=false;
        if(message.action==='pause')s.paused=true;
        if(message.action==='toggleMute')s.muted=!s.muted;
        if(message.action==='skip')s.currentTime=Math.max(0,Math.min(s.duration,s.currentTime+message.seconds));
        if(message.action==='seek')s.currentTime=message.to;
        if(message.action==='cycleRepeat')s.repeat=({off:'all',all:'one',one:'off'})[s.repeat];
        if(message.action==='toggleShuffle')s.shuffle=!s.shuffle;
        if(message.action==='playItem')playlist.current=message.id;
        return {ok:true,...s};
      }
    }
  };
})();

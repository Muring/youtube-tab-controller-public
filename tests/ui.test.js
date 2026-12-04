const {test,before,after}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs/promises');
const {chromium}=require('playwright');
const {createServer}=require('../dev/server');
let browser,server,base;
before(async()=>{server=createServer();await new Promise(r=>server.listen(0,'127.0.0.1',r));base=`http://127.0.0.1:${server.address().port}`;browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});});
after(async()=>{await browser?.close();await new Promise(r=>server.close(r));});
async function setup(t,lang='ko'){
 const context=await browser.newContext({viewport:{width:800,height:650},reducedMotion:'reduce'});t.after(()=>context.close());const page=await context.newPage();const errors=[];page.on('pageerror',e=>errors.push(e.message));t.after(()=>assert.deepEqual(errors,[]));
 await page.route('https://i.ytimg.com/**',route=>route.fulfill({path:require('node:path').resolve(__dirname,'../dev/thumb.svg'),contentType:'image/svg+xml'}));
 await page.goto(base+`/?demo=1&lang=${lang}`);await page.waitForSelector('.is-focus');return page;
}
async function called(page,action){await page.waitForFunction(action=>demo.calls.some(c=>c[0]===action),action);}
test('PC playback, seek, mute, repeat, shuffle and PiP controls survive',async t=>{
 const p=await setup(t);const focus=p.locator('.is-focus');
 await focus.locator('.btn-play').click();await called(p,'pause');
 await focus.locator('.btn-play').click();await called(p,'play');
 await focus.locator('.btn-skip-f').click();await called(p,'skip');
 await focus.locator('.btn-mute').click();await called(p,'toggleMute');
 await focus.locator('.vol-input').evaluate(el=>{el.value='35';el.dispatchEvent(new Event('input',{bubbles:true}));});
 await p.waitForFunction(()=>demo.tabs[0].state.volume===35);
 await focus.locator('.btn-repeat').click();await called(p,'cycleRepeat');
 await focus.locator('.btn-shuffle').click();await called(p,'toggleShuffle');
 await focus.locator('.bar-bg').click({position:{x:90,y:2}});await called(p,'seek');
 await focus.locator('.btn-prev-v').click();await called(p,'prevVideo');
 await focus.locator('.btn-next-v').click();await called(p,'nextVideo');
 await p.locator('#pipBtn').click();await called(p,'pip');
 assert.equal(await focus.locator('.btn-auto').count(),0);
 await fs.mkdir('test-results',{recursive:true});await p.locator('body').screenshot({path:'test-results/pc-large.png'});
});
async function connect(p){await p.locator('#setBtn').click();assert.equal(await p.locator('#accountConsent, #accountDescription').count(),0);assert.equal(await p.locator('#accountDisconnect').isVisible(),false);await p.locator('#accountConnect').click();await p.getByText('Google 연결됨',{exact:true}).waitFor();assert.equal(await p.locator('#accountConnect').isVisible(),false);await p.keyboard.press('Escape');}
test('connecting from my playlists returns to the list and refreshes once',async t=>{
 const p=await setup(t);await p.locator('#listBtn').click();await p.locator('[data-pane="mine"]').click();
 await p.locator('.pl-mine .btn-extra').click();
 await p.evaluate(()=>{demo.calls.length=0;demo.apiDelay=150;demo.connectError='network';});
 await p.locator('#accountConnect').click();await p.waitForFunction(()=>!document.getElementById('accountConnect').disabled);
 assert.equal(await p.locator('#settings').isVisible(),true);
 assert.equal(await p.evaluate(()=>demo.calls.some(c=>c[1]==='list')),false);
 await p.evaluate(()=>{demo.connectError=null;demo.calls.length=0;});
 await p.locator('#accountConnect').click();await p.locator('.pl-mine .pl-row').first().waitFor();
 assert.equal(await p.locator('#settings').isVisible(),false);
 assert.equal(await p.locator('.pl-mine .pl-row').count(),2);
 assert.equal(await p.evaluate(()=>demo.calls.filter(c=>c[1]==='list').length),1);
 assert.equal(await p.evaluate(()=>demo.calls.some(c=>c[1]==='authorizeWrite')),false);
});
test('current and account playlists stay inside widget after explicit consent',async t=>{
 const p=await setup(t);await p.locator('#listBtn').click();await p.locator('.pl-row').first().waitFor();
 assert.equal(await p.locator('.pl-row').count(),12);
 await p.locator('.pl-row').nth(1).click();await called(p,'playItem');
 assert.equal(await p.evaluate(()=>{const e=document.querySelector('.pl-items');return e.scrollHeight>e.clientHeight;}),true);
 await p.locator('[data-pane="mine"]').click();await p.getByText('내 재생목록을 사용하려면 설정에서 Google을 연결해 주세요.').waitFor();
 assert.equal(await p.evaluate(()=>demo.calls.some(c=>c[0]==='api'&&c[1]==='connect')),false);
 await p.keyboard.press('Escape');await connect(p);
 await p.locator('#listBtn').click();await p.locator('[data-pane="mine"]').click();await p.locator('.pl-mine .pl-row').first().waitFor();
 await p.locator('.pl-mine .pl-row').first().click();await p.locator('#chview .pl-row').first().waitFor();
 await p.locator('#chview .pl-row').first().click({button:'right'});await p.getByRole('menuitem',{name:'재생목록에서 빼기'}).click();
 await p.waitForFunction(()=>demo.calls.some(c=>c[0]==='api'&&c[1]==='remove'&&c[2].itemId==='item0'));
 await p.keyboard.press('Escape');
});
test('save checkboxes, private playlist creation, errors and disconnect cleanup',async t=>{
 const p=await setup(t);await connect(p);await p.locator('#saveBtn').click();await p.locator('.save-row').first().waitFor();
 await p.locator('.save-row').nth(1).click();await p.waitForFunction(()=>demo.calls.some(c=>c[0]==='api'&&c[1]==='add'));
 await p.locator('.save-name').fill('새 목록');await p.locator('.save-make').click();await p.waitForFunction(()=>demo.calls.some(c=>c[0]==='api'&&c[1]==='create'));
 await p.locator('.save-row').filter({hasText:'새 목록'}).waitFor();
 await p.evaluate(()=>demo.apiError='quota');await p.locator('.save-row').first().click();await p.getByText('YouTube API 사용량 한도에 도달했습니다. 잠시 후 다시 시도해 주세요.').waitFor();
 await p.locator('#setBtn').click();await p.locator('#accountDisconnect').click();await p.getByText('Google 연결 안 됨',{exact:true}).waitFor();
 assert.equal(await p.locator('.save-row').count(),0);assert.equal(await p.locator('.pl-mine .pl-row').count(),0);
});
test('legacy read-only accounts keep browsing and display full edit errors',async t=>{
 const p=await setup(t);await p.evaluate(()=>demo.legacyReadOnly=true);await connect(p);await p.locator('#saveBtn').click();await p.locator('.save-row').first().waitFor();
 assert.equal(await p.evaluate(()=>demo.calls.some(c=>c[1]==='authorizeWrite')),false);
 await p.evaluate(()=>{demo.writeDenied=true;});await p.locator('.save-row').nth(1).click();
 await p.getByText('편집 권한을 허용하지 않아 변경하지 않았습니다. 조회는 계속 사용할 수 있으며, 다시 누르면 권한을 요청합니다.',{exact:true}).waitFor();
 assert.equal(await p.evaluate(()=>demo.calls.some(c=>['add','remove','create'].includes(c[1]))),false);
 assert.equal((await p.evaluate(()=>apiRequest('status'))).connected,true);
 const error=await p.locator('.save-sub.is-error').evaluate(el=>({height:el.clientHeight,scroll:el.scrollHeight,width:el.clientWidth,scrollWidth:el.scrollWidth,line:parseFloat(getComputedStyle(el).lineHeight)}));assert.ok(error.height>error.line);assert.equal(error.scroll,error.height);assert.ok(error.scrollWidth<=error.width);
 await p.evaluate(()=>{demo.writeDenied=false;});await p.locator('.save-row').nth(1).click();
 await p.waitForFunction(()=>demo.calls.some(c=>c[1]==='add'));assert.equal(await p.locator('.save-sub.is-error').count(),0);
});
test('back from account playlist keeps player size with delayed reads and animations',async t=>{
 const p=await setup(t);await p.emulateMedia({reducedMotion:'no-preference'});await connect(p);
 await p.locator('#listBtn').click();await p.locator('[data-pane="mine"]').click();
 await p.locator('.pl-mine .pl-row').first().click();await p.locator('#chview .pl-row').first().waitFor();
 await p.waitForFunction(()=>!document.documentElement.classList.contains('swapping'));
 const original=await p.locator('.is-focus .thumb-wrap').boundingBox();
 await p.evaluate(()=>{
   demo.apiDelay=350;window.backFrames=[];window.measureBack=true;
   const measure=()=>{const box=document.querySelector('.is-focus .thumb-wrap').getBoundingClientRect();backFrames.push({height:box.height,open:document.body.classList.contains('pl-open')});if(window.measureBack)requestAnimationFrame(measure);};requestAnimationFrame(measure);
 });
 await p.locator('#chview .pl-back').click();await p.locator('#playlist').waitFor({state:'visible'});
 await p.waitForFunction(()=>!document.documentElement.classList.contains('swapping'));
 const frames=await p.evaluate(()=>{window.measureBack=false;return backFrames;});
 assert.ok(frames.length>5);assert.ok(frames.every(f=>f.open));
 assert.ok(frames.every(f=>Math.abs(f.height-original.height)<1),JSON.stringify(frames));
 assert.equal(await p.locator('#chview').isVisible(),false);
 assert.equal(await p.locator('.pl-mine .pl-row').count(),2);
});
test('channel handoff rejects foreign URLs',async t=>{
 const p=await setup(t);await p.locator('.is-focus .channel').click();await called(p,'create');
 assert.deepEqual(await p.evaluate(()=>demo.calls.find(c=>c[0]==='create')),['create',{url:'https://www.youtube.com/@StudioNotes'}]);
 await p.evaluate(async()=>{const refs=registry.get(focusId).refs;refs.channelUrl='https://evil.test/@channel';demo.calls.length=0;await openChannel(refs);});
 assert.equal(await p.evaluate(()=>demo.calls.some(c=>c[0]==='create')),false);
});
test('settings, compact mode and enlarged images retain the original layout',async t=>{
 const p=await setup(t);await p.locator('#setBtn').click();await p.locator('#settings').waitFor({state:'visible'});
 assert.equal(await p.locator('.set-remote').count(),0);
 await p.locator('.set-solo').click();await p.waitForFunction(()=>document.querySelector('.set-solo').getAttribute('aria-checked')==='false');
 await p.locator('.set-appearance [data-id="light"]').click();
 await p.locator('.set-theme[data-id="blue"]').click();
 assert.equal(await p.locator('.set-theme[data-id="blue"]').getAttribute('aria-checked'),'true');
 await p.keyboard.press('Escape');await p.locator('#modeBtn').click();await p.waitForFunction(()=>!document.body.classList.contains('large'));
 await p.locator('body').screenshot({path:'test-results/pc-compact.png'});
 await p.locator('#modeBtn').click();await p.locator('.is-focus .thumb-wrap').click();await p.locator('#zoom').waitFor({state:'visible'});
 assert.equal(await p.locator('.zoom-down').count(),0);assert.equal(await p.locator('[data-frame="-1"]').count(),0);
 await p.keyboard.press('Escape');await p.locator('#zoom').waitFor({state:'hidden'});
});
test('English, untrusted text, empty tabs and preview boundary',async t=>{
 const p=await setup(t,'en');assert.equal(await p.locator('#saveBtn').getAttribute('aria-label'),'Save this video to my playlists');
 await p.evaluate(async()=>{demo.tabs[0].state.title='<img src=x onerror=alert(1)>';await tick();});
 assert.equal(await p.locator('.tab-title img').count(),0);
 await p.evaluate(async()=>{demo.setTabs([]);await tick();});await p.locator('.empty').waitFor();
 assert.equal((await p.request.get(base+'/package.json')).status(),404);
 assert.equal((await p.request.get(base+'/youtube.js')).status(),404);
});
test('public information pages fit mobile, link to legal pages and run no page scripts',async t=>{
 const p=await setup(t);await p.setViewportSize({width:390,height:844});await p.goto(base+'/docs/index.html');
 await p.getByRole('heading',{name:'열린 YouTube 탭을 한곳에서 제어하세요.'}).waitFor();
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 assert.equal(await p.locator('script').count(),0);
 await p.locator('nav').getByRole('link',{name:'개인정보 / Privacy'}).click();
 await p.getByRole('heading',{name:'개인정보 안내 / Privacy',exact:true}).waitFor();
 assert.ok((await p.locator('main').innerText()).includes('youtube.readonly'));
 assert.ok((await p.locator('main').innerText()).includes('youtube.force-ssl'));
 assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
 await p.locator('nav').getByRole('link',{name:'이용약관 / Terms'}).click();
 await p.getByRole('heading',{name:'이용 안내 및 약관 / Terms of Use',exact:true}).waitFor();
 assert.equal(await p.locator('script').count(),0);
});

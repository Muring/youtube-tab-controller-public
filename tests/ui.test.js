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
test('current playlist stays inside widget; account playlists navigate to YouTube',async t=>{
 const p=await setup(t);await p.locator('#listBtn').click();await p.locator('.pl-row').first().waitFor();
 assert.equal(await p.locator('.pl-row').count(),12);
 await p.locator('.pl-row').nth(1).click();await called(p,'playItem');
 assert.equal(await p.evaluate(()=>{const e=document.querySelector('.pl-items');return e.scrollHeight>e.clientHeight;}),true);
 await p.locator('[data-pane="mine"]').click();await p.locator('.public-link').click();await called(p,'create');
 assert.deepEqual(await p.evaluate(()=>demo.calls.find(c=>c[0]==='create')),['create',{url:'https://www.youtube.com/feed/playlists'}]);
 await p.keyboard.press('Escape');await p.locator('#playlist').waitFor({state:'hidden'});
});
test('save and channel actions are explicit YouTube handoffs, with safe URL fallback',async t=>{
 const p=await setup(t);assert.equal(await p.locator('#saveBtn').getAttribute('aria-label'),'YouTube에서 저장');
 await p.locator('#saveBtn').click();await called(p,'update');
 await p.locator('.is-focus .channel').click();await called(p,'create');
 assert.deepEqual(await p.evaluate(()=>demo.calls.find(c=>c[0]==='create')),['create',{url:'https://www.youtube.com/@StudioNotes'}]);
 await p.evaluate(async()=>{const refs=registry.get(focusId).refs;refs.channelUrl='https://evil.test/@channel';demo.calls.length=0;await openChannel(refs);});
 assert.equal(await p.evaluate(()=>demo.calls.some(c=>c[0]==='create')),false);
 assert.equal(await p.evaluate(()=>demo.calls.some(c=>c[0]==='update')),true);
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
 const p=await setup(t,'en');assert.equal(await p.locator('#saveBtn').getAttribute('aria-label'),'Save on YouTube');
 await p.evaluate(async()=>{demo.tabs[0].state.title='<img src=x onerror=alert(1)>';await tick();});
 assert.equal(await p.locator('.tab-title img').count(),0);
 await p.evaluate(async()=>{demo.setTabs([]);await tick();});await p.locator('.empty').waitFor();
 assert.equal((await p.request.get(base+'/package.json')).status(),404);
 assert.equal((await p.request.get(base+'/youtube.js')).status(),404);
});

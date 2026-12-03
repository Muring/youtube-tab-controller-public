const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
test('archive preserves PC controls without removed execution paths or private artifacts',()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));
 assert.deepEqual(manifest.permissions,['scripting','storage']);assert.deepEqual(manifest.host_permissions,['https://www.youtube.com/*']);assert.equal(manifest.commands['save-frame'],undefined);
 for(const name of fs.readdirSync(root).filter(n=>n.endsWith('.js'))){
  assert.doesNotMatch(fs.readFileSync(path.join(root,name),'utf8'),/\b(ytRequest|youtubei|SAPISIDHASH|WebSocket|captureFrame|setAutoResume|autoResumeEnabled)\b|chrome\.downloads|document\.cookie|importScripts\('remote/);
 }
 execFileSync('python3',['scripts/build.py'],{cwd:root});
 const names=JSON.parse(execFileSync('python3',['-c','import zipfile,json;print(json.dumps(zipfile.ZipFile("dist/youtube-tab-controller-public-0.1.0.zip").namelist()))'],{cwd:root,encoding:'utf8'}));
 assert.ok(names.includes('content.js'));assert.ok(names.includes('links.js'));assert.ok(names.includes('privacy.html'));
 for(const name of names)assert.doesNotMatch(name,/^(dev|tests|remote|node_modules|\.git)\/|\.apk$|\.key$|\.keystore$|^(youtube|save|lists|model)\.js$/);
 const html=fs.readFileSync(path.join(root,'popup.html'),'utf8');for(const match of html.matchAll(/<script src="([^"]+)"/g))assert.ok(names.includes(match[1]),match[1]);
 assert.equal(JSON.parse(fs.readFileSync(path.join(root,'package.json'))).version,manifest.version);
});

const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {execFileSync}=require('node:child_process');
const os=require('node:os');
const root=path.resolve(__dirname,'..');
const version=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'))).version;
test('archive preserves PC controls without removed execution paths or private artifacts',()=>{
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json')));
 assert.deepEqual(manifest.permissions,['scripting','storage','identity']);assert.deepEqual(manifest.host_permissions,['https://www.youtube.com/*','https://www.googleapis.com/*','https://oauth2.googleapis.com/*']);assert.equal(manifest.commands['save-frame'],undefined);
 for(const name of fs.readdirSync(root).filter(n=>n.endsWith('.js'))){
  assert.doesNotMatch(fs.readFileSync(path.join(root,name),'utf8'),/\b(ytRequest|youtubei|SAPISIDHASH|WebSocket|captureFrame|setAutoResume|autoResumeEnabled)\b|chrome\.downloads|document\.cookie|importScripts\('remote/);
 }
 execFileSync('python3',['scripts/build.py'],{cwd:root});
 const names=JSON.parse(execFileSync('python3',['-c','import zipfile,json,sys;print(json.dumps(zipfile.ZipFile(sys.argv[1]).namelist()))',`dist/youtube-tab-controller-public-${version}.zip`],{cwd:root,encoding:'utf8'}));
 const packaged=JSON.parse(execFileSync('python3',['-c','import zipfile,sys;print(zipfile.ZipFile(sys.argv[1]).read("manifest.json").decode())',`dist/youtube-tab-controller-public-${version}.zip`],{cwd:root,encoding:'utf8'}));
 assert.equal(packaged.oauth2,undefined);assert.equal(packaged.key,undefined);
 assert.ok(!names.some(name=>/^oauth.*\.json$/.test(name)));
 assert.ok(names.includes('content.js'));assert.ok(names.includes('youtube-api.js'));assert.ok(names.includes('privacy.html'));
 for(const name of names)assert.doesNotMatch(name,/^(dev|tests|remote|node_modules|\.git)\/|\.apk$|\.key$|\.keystore$|^(youtube|save|lists|model)\.js$/);
 const html=fs.readFileSync(path.join(root,'popup.html'),'utf8');for(const match of html.matchAll(/<script src="([^"]+)"/g))assert.ok(names.includes(match[1]),match[1]);
 assert.equal(JSON.parse(fs.readFileSync(path.join(root,'package.json'))).version,manifest.version);
 const lock=JSON.parse(fs.readFileSync(path.join(root,'package-lock.json')));assert.equal(lock.version,manifest.version);assert.equal(lock.packages[''].version,manifest.version);
});
test('empty example config generates a personal public identity and preserves it on rerun',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'public-oauth-example-'));
 try {
  fs.mkdirSync(path.join(temp,'scripts'));
  fs.copyFileSync(path.join(root,'scripts/configure_oauth.py'),path.join(temp,'scripts/configure_oauth.py'));
  const example=JSON.parse(fs.readFileSync(path.join(root,'oauth.example.json')));
  assert.deepEqual(example,{extension_key:'',client_id:'',project_id:''});
  fs.writeFileSync(path.join(temp,'oauth.local.json'),JSON.stringify(example));
  execFileSync('python3',['scripts/configure_oauth.py'],{cwd:temp});
  const generated=JSON.parse(fs.readFileSync(path.join(temp,'oauth.local.json')));
  assert.ok(generated.extension_key);assert.equal(generated.client_id,'');
  execFileSync('openssl',['pkey','-pubin','-inform','DER','-noout'],{input:Buffer.from(generated.extension_key,'base64')});
  execFileSync('python3',['scripts/configure_oauth.py','--client-id','123-example.apps.googleusercontent.com','--project-id','example-project'],{cwd:temp});
  const updated=JSON.parse(fs.readFileSync(path.join(temp,'oauth.local.json')));
  assert.equal(updated.extension_key,generated.extension_key);assert.equal(updated.client_id,'123-example.apps.googleusercontent.com');assert.equal(updated.project_id,'example-project');
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});
test('configured build injects only public OAuth identity and excludes local configuration',()=>{
 const temp=fs.mkdtempSync(path.join(os.tmpdir(),'public-oauth-build-'));
 try {
  const privateKey=execFileSync('openssl',['genpkey','-algorithm','RSA','-pkeyopt','rsa_keygen_bits:2048'],{stdio:['pipe','pipe','pipe']});
  const publicKey=execFileSync('openssl',['pkey','-pubout','-outform','DER'],{input:privateKey}).toString('base64');
  const file=path.join(temp,'oauth.json');fs.writeFileSync(file,JSON.stringify({extension_key:publicKey,client_id:'123-example.apps.googleusercontent.com',project_id:'test-project'}));
  execFileSync('python3',['scripts/build.py','--oauth-config',file,'--output-dir',temp],{cwd:root});
  const script='import json,zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print(json.dumps({"names":z.namelist(),"manifest":json.loads(z.read("manifest.json"))}))';
  const result=JSON.parse(execFileSync('python3',['-c',script,path.join(temp,`youtube-tab-controller-public-${version}-configured.zip`)],{encoding:'utf8'}));
  assert.equal(result.manifest.key,publicKey);assert.equal(result.manifest.oauth2.client_id,'123-example.apps.googleusercontent.com');
  assert.deepEqual(result.manifest.oauth2.scopes,['https://www.googleapis.com/auth/youtube.force-ssl']);
  assert.ok(!result.names.some(name=>/oauth.*json|configure_oauth|\.pem|\.key/.test(name)));
 }finally{fs.rmSync(temp,{recursive:true,force:true});}
});

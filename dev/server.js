'use strict';
const http = require('node:http');
const fs = require('node:fs/promises');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.svg':'image/svg+xml'};
function createServer() {
  return http.createServer(async (req,res) => {
    try {
      const url = new URL(req.url,'http://localhost');
      const name = url.pathname === '/' ? 'popup.html' : url.pathname.slice(1);
      if(name==='dev/config.js') {
        const lang=url.searchParams.get('lang')==='en'?'en':'ko';
        const messages=JSON.parse(await fs.readFile(path.join(root,`_locales/${lang}/messages.json`),'utf8'));
        res.writeHead(200,{'Content-Type':types['.js']});res.end(`window.DEMO_CONFIG=${JSON.stringify({lang,messages})};`);return;
      }
      if (!['popup.html','popup.css','popup.js','common.js','i18n.js','boot.js','playlist.js','account.js','account-panels.js','settings.js','zoom.js','themes.js','icons.js','privacy.html','terms.html','docs/index.html','docs/privacy.html','docs/terms.html','dev/demo.js','dev/art.js','dev/thumb.svg'].includes(name) && !/^icons\/theme-[a-z]+-(16|32|48|128)\.png$/.test(name)) {
        res.writeHead(404);res.end('Not found');return;
      }
      let data = await fs.readFile(path.join(root,name));
      if(name==='popup.html') {
        if(url.searchParams.get('demo')!=='1'){res.writeHead(302,{Location:'/?demo=1'});res.end();return;}
        const lang=url.searchParams.get('lang')==='en'?'en':'ko';
        data = data.toString().replace('<script src="i18n.js">',`<script src="dev/config.js?lang=${lang}"></script><script src="dev/demo.js"></script><script src="i18n.js">`)
          .replace('<script src="boot.js">','<script src="dev/art.js"></script><script src="boot.js">');
      }
      res.writeHead(200,{'Content-Type':types[path.extname(name)] || 'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(data);
    } catch {res.writeHead(404);res.end('Not found');}
  });
}
module.exports = {createServer};
if(require.main===module)createServer().listen(4188,'127.0.0.1',()=>console.log('Demo only: http://127.0.0.1:4188/?demo=1'));

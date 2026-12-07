import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve, extname, sep} from 'node:path';
import {handlePlatform,platformReady,maintenance,demo} from './platform-server.mjs';
const root = fileURLToPath(new URL('.', import.meta.url));
const types = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.png':'image/png','.ico':'image/x-icon','.mp4':'video/mp4','.webm':'video/webm'};
http.createServer(async (req,res) => {
  try {
    const url=new URL(req.url,'http://localhost');
    if(await handlePlatform(req,res,url))return;
    if (req.method !== 'GET' && req.method !== 'HEAD') {res.writeHead(405).end();return;}
    const pathname = decodeURIComponent(url.pathname);
    const file = pathname === '/favicon.ico' ? 'assets/favicon.ico' : /^(\/|\/(shop|viilife|viiconcierge|propiedades|coleccion|cuenta|cliente|socios|equipo|anfitrion|vendedor|checkout|admin|privacidad|pago\/resultado|pago\/cancelado)(\/[^.]+)?)$/.test(pathname) ? 'index.html' : pathname.slice(1);
    const target = resolve(root, file);
    if (!target.startsWith(root.endsWith(sep) ? root : root+sep) || !['index.html','app.js','styles.css','platform.js','platform.css','currency-ui.js','cleaning-ui.js','cleaning.css','viilife-demo-ui.js','email-auth-ui.js','admin-access-ui.js','viilife-actions.js','scroll-navigation.js','viilife-admin-ui.js','brand.css','commerce-ux.js','commerce-ux.css','feed-controls.js','section-motion.js','vii-feed.js','vii-detail.js','vii-final.css','vii-hero-slider.js','vii-hero.js','vii-intent.js','vii-stay.js','vii-tiles.js','vii-ui.js','vii-ux.css','gallery-motion.js','photo-gallery.js','photo-gallery.css','sample-product-gallery.js','language.js','partner-portal.js','launch-ui.js','direct-checkout.js','launch-corrections.css'].includes(file) && !file.startsWith('assets/')) {
      res.writeHead(404).end('Not found');return;
    }
    const body = await readFile(target);
    res.writeHead(200, {'Content-Type':types[extname(target)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin','Cross-Origin-Opener-Policy':'same-origin-allow-popups'});
    res.end(req.method==='HEAD' ? undefined : body);
  } catch {res.writeHead(404).end('Not found');}
}).listen(Number(process.env.PORT||3015),demo?'127.0.0.1':(process.env.HOST||'0.0.0.0'),()=>console.log(`VIIHOUSE: ${process.env.SITE_URL||'http://127.0.0.1:3015'}/viilife`));
platformReady().then(()=>console.log('Platform catalog ready; '+(demo?'isolated local demo':'live mode'))).catch(()=>console.error('Backend unavailable; check Firestore configuration.'));
let working=false;setInterval(async()=>{if(working)return;working=true;try{await maintenance();}catch{/* Retry next cycle. */}finally{working=false;}},30000).unref();

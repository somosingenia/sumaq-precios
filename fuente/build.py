import base64,json,shutil,os
b=lambda p:base64.b64encode(open(p,'rb').read()).decode()
css=''.join(f"@font-face{{font-family:{n};font-weight:{w};font-display:swap;src:url(data:font/woff2;base64,{b(f'node_modules/@fontsource/{n.lower()}/files/{n.lower()}-latin-{w}-normal.woff2')}) format('woff2')}}\n" for n,w in [('Fraunces',700),('Montserrat',400),('Montserrat',600)])
h=open('src.html').read().replace('__APPS_URL__',open('url.txt').read().strip() if os.path.exists('url.txt') else '').replace('__FONTS__',css).replace('__PALABRA_CLARA__','data:image/svg+xml;base64,'+b('palabra_clara.svg')).replace('__SOL__','data:image/svg+xml;base64,'+b('sol.svg')).replace('__PALABRA__','data:image/svg+xml;base64,'+b('palabra.svg')).replace('__ICONO__','data:image/png;base64,'+b('favicon.png'))
os.makedirs('app',exist_ok=True); open('app/index.html','w').write(h)
for s in (180,192,512): shutil.copy(f'icono-{s}.png','app/')
json.dump({"name":"Sumaq · Precios","short_name":"Sumaq","start_url":"./","display":"standalone","background_color":"#24170f","theme_color":"#f3ebe0","icons":[{"src":f"icono-{s}.png","sizes":f"{s}x{s}","type":"image/png"} for s in (192,512)]},open('app/manifest.webmanifest','w'),ensure_ascii=False)
open('app/sw.js','w').write("""const C='sumaq-v1';
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['./','index.html','manifest.webmanifest','icono-192.png'])));self.skipWaiting()});
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(fetch(e.request).then(r=>{const k=r.clone();caches.open(C).then(c=>c.put(e.request,k));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})))});
""")

shutil.copy('compartir.jpg','app/')

# copia sin planilla, solo para las pruebas de pantallas
import re as _re
open('sin.html','w').write(_re.sub(r"const APPS_URL='[^']*';","const APPS_URL='';",open('app/index.html').read()))

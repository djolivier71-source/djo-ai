#!/usr/bin/env python3
"""ORIA Portrait Studio PRO 2.3 / ORIA NOMADE 1.0: local static host, narrowly scoped loopback ComfyUI proxy,
Photo Live folder watcher (live_local) and local gallery.
No dependencies, no cloud services, no modification to ComfyUI.
"""
import http.server, urllib.request, urllib.error, urllib.parse, json, os, re, sys, threading, webbrowser, subprocess, shutil, socket
from pathlib import Path
import gallery_local, ollama_local, live_local
APP_DIR=Path(__file__).resolve().parent
WEB_DIR=APP_DIR/"web"
# Édition : PRO 2.3 (ASUS, port 8765) ou NOMADE 1.0 (Galaxy Book, port 8766, sans ComfyUI ni Ollama obligatoires).
EDITION="nomade" if ("--nomade" in sys.argv or os.environ.get("ORIA_EDITION","").lower()=="nomade") else "pro"
VERSION="1.0" if EDITION=="nomade" else "2.3"
PORT=8766 if EDITION=="nomade" else 8765
SERVER_TAG=("ORIA-NOMADE/" if EDITION=="nomade" else "ORIA/")+VERSION
MAX_BODY=55*1024*1024
STATIC={"portrait-guide.js":"application/javascript; charset=utf-8","gallery.js":"application/javascript; charset=utf-8","krea-workflow.js":"application/javascript; charset=utf-8","simple.js":"application/javascript; charset=utf-8","effects.js":"application/javascript; charset=utf-8","oria-studio-logo.png":"image/png","index.html":"text/html; charset=utf-8","style.css":"text/css; charset=utf-8","presets.js":"application/javascript; charset=utf-8","app.js":"application/javascript; charset=utf-8","demo.jpg":"image/jpeg","demo-data.js":"application/javascript; charset=utf-8","v2.js":"application/javascript; charset=utf-8","v2-prompt.js":"application/javascript; charset=utf-8","restore.js":"application/javascript; charset=utf-8","v2.css":"text/css; charset=utf-8","prompt-engine.js":"application/javascript; charset=utf-8","splash.js":"application/javascript; charset=utf-8","school-core.js":"application/javascript; charset=utf-8","decors.js":"application/javascript; charset=utf-8","school.js":"application/javascript; charset=utf-8","fx-core.js":"application/javascript; charset=utf-8","fx-studio.js":"application/javascript; charset=utf-8","media-core.js":"application/javascript; charset=utf-8","cutout.js":"application/javascript; charset=utf-8","decors-photo.js":"application/javascript; charset=utf-8","live.js":"application/javascript; charset=utf-8","layout.js":"application/javascript; charset=utf-8","nomade.js":"application/javascript; charset=utf-8","v23.css":"text/css; charset=utf-8","oria-nomade-logo.png":"image/png"}
# Fichiers binaires servis par motif strict (décors HD, moteur ONNX Runtime, modèle de détourage).
PATTERNS=[(re.compile(r"decors/(?:vignettes/)?[ps]\d{2}\.jpg"),"image/jpeg"),(re.compile(r"decors/LICENCES\.txt"),"text/plain; charset=utf-8"),(re.compile(r"vendor/ort/ort\.wasm\.min\.js"),"application/javascript; charset=utf-8"),(re.compile(r"vendor/ort/ort-wasm-simd-threaded\.mjs"),"application/javascript; charset=utf-8"),(re.compile(r"vendor/ort/ort-wasm-simd-threaded\.wasm"),"application/wasm"),(re.compile(r"models/modnet_portrait_fp16\.onnx"),"application/octet-stream")]
class Handler(http.server.BaseHTTPRequestHandler):
    server_version=SERVER_TAG
    def _headers(self,code,content_type,length):
        self.send_response(code);self.send_header("Content-Type",content_type);self.send_header("Content-Length",str(length));self.send_header("Cache-Control","no-store");self.send_header("X-Content-Type-Options","nosniff");self.send_header("Cross-Origin-Resource-Policy","same-origin");self.send_header("Referrer-Policy","no-referrer");self.end_headers()
    def _send(self,code,body,ct="application/json; charset=utf-8"):
        if isinstance(body,str):body=body.encode("utf-8")
        self._headers(code,ct,len(body));self.wfile.write(body)
    def _error(self,code,msg):self._send(code,json.dumps({"error":msg},ensure_ascii=False))
    def _valid_host(self):return self.headers.get("Host") in (f"127.0.0.1:{PORT}",f"localhost:{PORT}")
    def allowed_origins(self):return (f"http://127.0.0.1:{PORT}",f"http://localhost:{PORT}")
    def do_GET(self):
        if not self._valid_host():return self._error(403,"Hôte refusé")
        parsed=urllib.parse.urlsplit(self.path);path=parsed.path
        if path.startswith("/api/oria/gallery"):return gallery_local.handle(self,"GET",parsed)
        if path.startswith("/api/oria/live/"):return live_local.handle(self,"GET",parsed)
        if path.startswith("/api/comfy/"):return self.proxy("GET")
        name=path.lstrip("/") or "index.html"
        if name=="edition.js":return self._send(200,"window.ORIA_EDITION="+json.dumps({"id":EDITION,"version":VERSION,"port":PORT})+";","application/javascript; charset=utf-8")
        ctype=STATIC.get(name) or next((ct for rx,ct in PATTERNS if rx.fullmatch(name)),None)
        if not ctype:return self._error(404,"Fichier introuvable")
        f=WEB_DIR/name
        if not f.is_file():return self._error(404,"Fichier absent")
        self._headers(200,ctype,f.stat().st_size)
        with f.open("rb") as stream:shutil.copyfileobj(stream,self.wfile)
    def do_POST(self):
        if not self._valid_host():return self._error(403,"Hôte refusé")
        if self.path.startswith("/api/oria/gallery"):return gallery_local.handle(self,"POST",urllib.parse.urlsplit(self.path))
        if self.path.startswith("/api/oria/live/"):return live_local.handle(self,"POST",urllib.parse.urlsplit(self.path))
        if self.path in ("/api/oria/ollama/models","/api/oria/ollama/translate","/api/oria/ollama/rewrite","/api/oria/ollama/unload"):return ollama_local.handle(self,self.path.rsplit("/",1)[1])
        if not self.path.startswith("/api/comfy/"):return self._error(404,"Route inconnue")
        return self.proxy("POST")
    def proxy(self,method):
        # The custom header and loopback-only origin protect this bridge from remote webpages.
        origin=self.headers.get("Origin")
        if origin and origin not in (f"http://127.0.0.1:{PORT}",f"http://localhost:{PORT}"):return self._error(403,"Origine refusée")
        if self.headers.get("Sec-Fetch-Site") not in (None,"same-origin","none"):return self._error(403,"Contexte refusé")
        target=self.headers.get("X-ORIA-Comfy","")
        try:
            u=urllib.parse.urlsplit(target)
            if u.scheme!="http" or u.hostname not in ("127.0.0.1","localhost") or u.username or u.password or u.path not in ("","/") or u.query or u.fragment or not u.port or u.port==PORT:raise ValueError()
        except ValueError:return self._error(400,"Adresse attendue : http://127.0.0.1:PORT (ComfyUI local)")
        suffix=self.path[len("/api/comfy"):]
        parsed=urllib.parse.urlsplit(suffix)
        # 2.0 : /object_info (lecture des modèles installés), /interrupt et /queue (arrêt d'une série).
        allowed=(method=="GET" and (parsed.path in ("/system_stats","/view","/object_info","/queue") or re.fullmatch(r"/history/[A-Za-z0-9_-]+",parsed.path))) or (method=="POST" and parsed.path in ("/prompt","/upload/image","/interrupt","/queue") and not parsed.query)
        if not allowed:return self._error(403,"Route ComfyUI non autorisée")
        body=None;headers={"Accept":"*/*"}
        if method=="POST":
            try:size=int(self.headers.get("Content-Length","0"))
            except ValueError:return self._error(400,"Taille invalide")
            if size<=0 or size>MAX_BODY:return self._error(413,"Taille maximale 55 Mio")
            ctype=self.headers.get("Content-Type","")
            if parsed.path in ("/prompt","/interrupt","/queue") and not ctype.startswith("application/json"):return self._error(415,"JSON attendu")
            if parsed.path=="/upload/image" and not ctype.startswith("multipart/form-data;"):return self._error(415,"Multipart attendu")
            body=self.rfile.read(size);headers["Content-Type"]=ctype
            if parsed.path in ("/interrupt","/queue"):
                # Seules l'interruption et la suppression d'une génération identifiée sont acceptées (jamais "clear").
                try:
                    data=json.loads(body)
                    ok=isinstance(data,dict) and (set(data)<= {"prompt_id"} if parsed.path=="/interrupt" else (set(data)=={"delete"} and isinstance(data["delete"],list) and 0<len(data["delete"])<=10)) and all(isinstance(v,str) and re.fullmatch(r"[A-Za-z0-9_-]{1,80}",v) for v in ([data["prompt_id"]] if "prompt_id" in data else data.get("delete",[])))
                except ValueError:ok=False
                if not ok:return self._error(400,"Requête d'arrêt invalide")
        try:
            req=urllib.request.Request("http://127.0.0.1:"+str(u.port)+suffix,headers=headers,data=body,method=method)
            class NoRedirect(urllib.request.HTTPRedirectHandler):
                def redirect_request(self,*a,**kw):return None
            opener=urllib.request.build_opener(urllib.request.ProxyHandler({}),NoRedirect())
            try:resp=opener.open(req,timeout=60)
            except urllib.error.HTTPError as ex:resp=ex
            with resp:
                data=resp.read(55*1024*1024+1)
                if len(data)>55*1024*1024:return self._error(413,"Réponse trop volumineuse")
                ct=resp.headers.get("Content-Type","application/octet-stream");self._send(resp.code,data,ct)
        except (OSError,urllib.error.URLError,TimeoutError) as e:self._error(502,"ComfyUI indisponible : "+str(e))
def open_app():
    url=f"http://127.0.0.1:{PORT}/"
    if sys.platform=="win32":
        roots=[os.environ.get("ProgramFiles(x86)",""),os.environ.get("ProgramFiles",""),os.environ.get("LOCALAPPDATA","")]
        for root in roots:
            if not root:continue
            for rel in ("Microsoft/Edge/Application/msedge.exe","Google/Chrome/Application/chrome.exe"):
                exe=Path(root)/rel
                if exe.is_file():
                    try:subprocess.Popen([str(exe),"--app="+url],close_fds=True);return
                    except OSError:pass
    webbrowser.open(url)
if __name__=="__main__":
    try:server=http.server.ThreadingHTTPServer(("127.0.0.1",PORT),Handler)
    except OSError as e:
        print(f"Le port ORIA {PORT} est déjà utilisé. Si ORIA est déjà lancé, ouvre http://127.0.0.1:{PORT}/ .",e)
        if "--no-browser" not in sys.argv:
            try:
                with urllib.request.urlopen(f"http://127.0.0.1:{PORT}/",timeout=1) as r:
                    if r.headers.get("Server","").startswith(SERVER_TAG):open_app()
                    else:print("Une autre version d’ORIA est ouverte sur ce port : ferme sa console (fenêtre noire) puis relance.")
            except OSError:pass
        sys.exit(1)
    print(("ORIA NOMADE 1.0" if EDITION=="nomade" else "ORIA Portrait Studio PRO 2.3")+f" — http://127.0.0.1:{PORT}/ — Fermer cette fenêtre pour arrêter.")
    if "--no-browser" not in sys.argv:threading.Timer(.5,open_app).start()
    try:server.serve_forever()
    except KeyboardInterrupt:pass
    finally:server.server_close()

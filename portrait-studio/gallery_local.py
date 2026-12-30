"""Private, local gallery. Operates only on ORIA-managed files in its own folder."""
import datetime
import json
import os
import re
import sys
import uuid
from pathlib import Path
from urllib.parse import parse_qs

GALLERY_DIR = Path(os.environ.get("ORIA_GALLERY_DIR", str(Path.home() / "Pictures" / "ORIA Portrait Studio"))).expanduser().absolute()
MAX_IMAGE = 55 * 1024 * 1024
NAME = re.compile(r"ORIA_(Generation|Export|Ajout)_\d{8}_\d{6}_[a-f0-9]{12}\.(png|jpg|webp)\Z")
CONTENT_TYPE = {"png":"image/png","jpg":"image/jpeg","webp":"image/webp"}

def root():
    GALLERY_DIR.mkdir(parents=True,exist_ok=True)
    return GALLERY_DIR.resolve()

def get_path(folder,name):
    if not isinstance(name,str) or not NAME.fullmatch(name):
        raise ValueError("Nom de portrait invalide.")
    file=folder/name
    if file.is_symlink() or file.resolve().parent!=folder:
        raise ValueError("Fichier extérieur au dossier ORIA.")
    return file

def metadata(path):
    stat=path.stat()
    return {"name":path.name,"kind":path.name.split("_")[1],
            "size":stat.st_size,"modified":datetime.datetime.fromtimestamp(stat.st_mtime,datetime.timezone.utc).isoformat()}

def detect_type(data):
    if len(data)>24 and data[:8]==b"\x89PNG\r\n\x1a\n" and data[12:16]==b"IHDR":
        return "png"
    if len(data)>12 and data[:3]==b"\xff\xd8\xff" and data[-2:]==b"\xff\xd9":
        return "jpg"
    if len(data)>16 and data[:4]==b"RIFF" and data[8:12]==b"WEBP":
        return "webp"
    raise ValueError("Format non pris en charge : PNG, JPG ou WebP attendu.")

def make_name(kind,extension):
    return "ORIA_"+kind+"_"+datetime.datetime.now().strftime("%Y%m%d_%H%M%S")+"_"+uuid.uuid4().hex[:12]+"."+extension

def authorize(handler,method):
    # No cross-origin writes, no arbitrary local path, no remote access.
    site=handler.headers.get("Sec-Fetch-Site")
    origin=handler.headers.get("Origin")
    allowed=handler.allowed_origins() if hasattr(handler,"allowed_origins") else ("http://127.0.0.1:8765","http://localhost:8765")
    if site not in (None,"same-origin","none") or (origin and origin not in allowed):
        return False
    if method=="POST" and handler.headers.get("X-ORIA-Local")!="1":
        return False
    return True

def respond(handler,status,data):
    handler._send(status,json.dumps(data,ensure_ascii=False))

def read_body(handler,max_length):
    try:n=int(handler.headers.get("Content-Length","0"))
    except ValueError:raise ValueError("Taille de requête invalide.")
    if not 0<n<=max_length:raise ValueError("Taille de fichier non autorisée (maximum 55 Mio).")
    data=handler.rfile.read(n)
    if len(data)!=n:raise ValueError("Fichier incomplet.")
    return data

def handle(handler,method,parsed):
    if not authorize(handler,method):
        return handler._error(403,"Accès à la galerie refusé.")
    query=parse_qs(parsed.query)
    folder=None
    try:
        # Validate/limit the route before touching disk.
        endpoints={("GET","/api/oria/gallery"),("GET","/api/oria/gallery/image"),("POST","/api/oria/gallery/save"),("POST","/api/oria/gallery/delete"),("POST","/api/oria/gallery/open")}
        if (method,parsed.path) not in endpoints:return handler._error(404,"Route galerie inconnue.")
        folder=root()
        if method=="GET" and parsed.path=="/api/oria/gallery":
            try:offset=max(0,int(query.get("offset",["0"])[0]));limit=max(1,min(60,int(query.get("limit",["30"])[0])))
            except ValueError:raise ValueError("Pagination invalide.")
            items=[]
            with os.scandir(folder) as entries:
                for entry in entries:
                    if NAME.fullmatch(entry.name) and entry.is_file(follow_symlinks=False):
                        try:items.append(metadata(Path(entry.path)))
                        except OSError:pass
            items.sort(key=lambda i:(i["modified"],i["name"]),reverse=True)
            return respond(handler,200,{"path":str(folder),"total":len(items),"items":items[offset:offset+limit],"offset":offset})
        if method=="GET" and parsed.path=="/api/oria/gallery/image":
            f=get_path(folder,query.get("name",[""])[0])
            if not f.is_file():return handler._error(404,"Portrait introuvable.")
            with f.open("rb") as stream:
                handler._headers(200,CONTENT_TYPE[f.suffix[1:]],f.stat().st_size)
                while True:
                    data=stream.read(65536)
                    if not data:break
                    handler.wfile.write(data)
            return
        if parsed.path=="/api/oria/gallery/save":
            kind=query.get("kind",[""])[0]
            if kind not in ("Generation","Export","Ajout"):raise ValueError("Type de création inconnu.")
            data=read_body(handler,MAX_IMAGE)
            ext=detect_type(data)
            dest=folder/make_name(kind,ext)
            tmp=folder/(".part-"+uuid.uuid4().hex)
            try:
                with tmp.open("xb") as file:file.write(data)
                os.replace(tmp,dest)
            finally:
                if tmp.exists():tmp.unlink()
            return respond(handler,201,{"item":metadata(dest),"path":str(folder)})
        if parsed.path=="/api/oria/gallery/delete":
            data=json.loads(read_body(handler,4096).decode("utf-8"))
            if not isinstance(data,dict):raise ValueError("Requête inconnue.")
            f=get_path(folder,data.get("name"))
            if not f.is_file():return handler._error(404,"Portrait introuvable.")
            trash=folder/"Corbeille ORIA";trash.mkdir(exist_ok=True)
            if trash.is_symlink() or trash.resolve().parent!=folder:raise ValueError("Dossier Corbeille invalide.")
            dest=trash/f.name
            if dest.exists():dest=trash/(uuid.uuid4().hex+"_"+f.name)
            os.replace(f,dest)
            return respond(handler,200,{"ok":True,"message":"Portrait déplacé dans Corbeille ORIA."})
        if parsed.path=="/api/oria/gallery/open":
            if sys.platform!="win32":
                return respond(handler,200,{"opened":False,"path":str(folder)})
            os.startfile(str(folder))
            return respond(handler,200,{"opened":True,"path":str(folder)})
    except (ValueError,TypeError,json.JSONDecodeError,UnicodeError) as error:
        return handler._error(400,str(error))
    except OSError as error:
        return handler._error(500,"Dossier ORIA inaccessible : "+str(error))

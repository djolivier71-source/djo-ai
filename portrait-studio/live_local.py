"""ORIA Photo Live — surveillance locale du dossier de réception de Canon EOS Utility 3.

Principe (sans pilote, sans connexion simulée) : EOS Utility reçoit les photos du boîtier (USB ou Wi-Fi) et les
enregistre dans un dossier ; ORIA surveille ce dossier, affiche chaque nouvelle photo et COPIE les originaux vers
le dossier de séance. Les fichiers reçus ne sont jamais modifiés, déplacés ni supprimés.
Déclenchement et visée en direct : non proposés (aucune intégration testée avec le boîtier).
"""
import json, os, re, sys, shutil, subprocess, time, urllib.parse
from pathlib import Path

EXTS={".jpg":"image/jpeg",".jpeg":"image/jpeg",".cr2":"image/x-canon-cr2",".png":"image/png"}
STATE={"folder":None,"backup":None}
MAX_FILES=600
SAFE=re.compile(r"[^\w \-.àâäéèêëîïôöùûüçÀÂÄÉÈÊËÎÏÔÖÙÛÜÇ]")

def pictures_dir():
    home=Path.home()
    for name in ("Pictures","Images"):
        p=home/name
        if p.is_dir():return p
    return home

def eos_candidates():
    roots=[os.environ.get("ProgramFiles(x86)",""),os.environ.get("ProgramFiles","")]
    rels=["Canon/EOS Utility/EU3/EOS Utility 3.exe","Canon/EOS Utility/EOS Utility 3/EOS Utility 3.exe","Canon/EOS Utility/EOS Utility.exe","Canon/EOS Utility/EU2/EOS Utility.exe"]
    return [Path(r)/x for r in roots if r for x in rels]

def eos_found():
    return [str(p) for p in eos_candidates() if p.is_file()]

def clean(s,default=""):
    s=SAFE.sub("",str(s or "")).strip().strip(".")
    return s[:60] or default

def inside(root,rel):
    """Chemin rel résolu DANS root, sinon None (empêche ../ et chemins absolus)."""
    try:
        p=(Path(root)/rel).resolve()
        r=Path(root).resolve()
        if p==r or r in p.parents:return p
    except (OSError,ValueError):return None
    return None

def list_files(since=0.0):
    folder=STATE["folder"]
    if not folder:return {"error":"Aucun dossier surveillé."}
    root=Path(folder)
    if not root.is_dir():return {"error":"Dossier introuvable : "+folder}
    now=time.time();out=[];pending=0
    base_depth=len(root.parts)
    backup=Path(STATE["backup"]).resolve() if STATE["backup"] else None
    for dirpath,dirs,files in os.walk(root):
        if len(Path(dirpath).parts)-base_depth>=3:dirs[:]=[]
        # jamais le dossier de sauvegarde ORIA (sinon les copies seraient vues comme de nouvelles photos)
        dirs[:]=[d for d in dirs if not d.startswith(".") and d!="ORIA_Live" and (backup is None or (Path(dirpath)/d).resolve()!=backup)]
        for fn in files:
            ext=os.path.splitext(fn)[1].lower()
            if ext not in EXTS or fn.startswith("."):continue
            p=Path(dirpath)/fn
            try:st=p.stat()
            except OSError:continue
            if st.st_mtime<=since:continue
            if now-st.st_mtime<1.2 or st.st_size==0:pending+=1;continue  # fichier en cours d'écriture
            out.append({"rel":p.relative_to(root).as_posix(),"name":fn,"size":st.st_size,"mtime":st.st_mtime,"ext":ext[1:]})
    out.sort(key=lambda x:x["mtime"])
    return {"files":out[-MAX_FILES:],"pending":pending,"folder":folder,"now":now}

def unique(dest):
    if not dest.exists():return dest
    stem,ext=dest.stem,dest.suffix
    for i in range(2,10000):
        c=dest.with_name(f"{stem}_{i}{ext}")
        if not c.exists():return c
    raise OSError("Trop de fichiers du même nom")

def pick_folder():
    if sys.platform!="win32":return {"error":"Sélecteur de dossier disponible sous Windows uniquement : saisis le chemin."}
    ps=("Add-Type -AssemblyName System.Windows.Forms;"
        "$f=New-Object System.Windows.Forms.Form;$f.TopMost=$true;"
        "$d=New-Object System.Windows.Forms.FolderBrowserDialog;$d.Description='Dossier de réception des photos (EOS Utility)';$d.ShowNewFolderButton=$false;"
        "if($d.ShowDialog($f) -eq [System.Windows.Forms.DialogResult]::OK){[Console]::OutputEncoding=[Text.Encoding]::UTF8;Write-Output $d.SelectedPath}")
    try:
        r=subprocess.run(["powershell.exe","-NoProfile","-STA","-ExecutionPolicy","Bypass","-Command",ps],capture_output=True,timeout=600,creationflags=getattr(subprocess,"CREATE_NO_WINDOW",0))
        path=r.stdout.decode("utf-8","replace").strip().splitlines()
        return {"path":path[-1]} if path else {"cancelled":True}
    except (OSError,subprocess.SubprocessError) as e:return {"error":"Sélecteur indisponible : "+str(e)}

def handle(h,method,parsed):
    """h : gestionnaire HTTP du pont (méthodes _send/_error)."""
    origin=h.headers.get("Origin")
    if origin and origin not in h.allowed_origins():return h._error(403,"Origine refusée")
    if h.headers.get("Sec-Fetch-Site") not in (None,"same-origin","none"):return h._error(403,"Contexte refusé")
    route=parsed.path[len("/api/oria/live/"):]
    q=urllib.parse.parse_qs(parsed.query)
    if method=="GET" and route=="defaults":
        pics=pictures_dir()
        return h._send(200,json.dumps({"pictures":str(pics),"backup":str(pics/"ORIA_Live"),"eos":eos_found(),"platform":sys.platform,"folder":STATE["folder"],"backupRoot":STATE["backup"]},ensure_ascii=False))
    if method=="GET" and route=="list":
        try:since=float(q.get("since",["0"])[0])
        except ValueError:since=0.0
        r=list_files(since)
        return h._send(200 if "error" not in r else 409,json.dumps(r,ensure_ascii=False))
    if method=="GET" and route=="file":
        if not STATE["folder"]:return h._error(409,"Aucun dossier surveillé")
        rel=q.get("rel",[""])[0];p=inside(STATE["folder"],rel)
        if not p or not p.is_file() or p.suffix.lower() not in EXTS:return h._error(404,"Fichier introuvable")
        size=p.stat().st_size
        if size>120*1024*1024:return h._error(413,"Fichier trop volumineux")
        h._headers(200,EXTS[p.suffix.lower()],size)
        with p.open("rb") as s:shutil.copyfileobj(s,h.wfile)
        return
    if method!="POST":return h._error(404,"Route inconnue")
    try:
        size=int(h.headers.get("Content-Length","0"))
        if size<0 or size>65536:return h._error(413,"Requête trop volumineuse")
        data=json.loads(h.rfile.read(size) or b"{}")
        if not isinstance(data,dict):raise ValueError()
    except ValueError:return h._error(400,"JSON attendu")
    if route=="pick":return h._send(200,json.dumps(pick_folder(),ensure_ascii=False))
    if route=="config":
        folder=str(data.get("folder","")).strip().strip('"')
        if not folder or not Path(folder).is_dir():return h._error(404,"Dossier introuvable : "+(folder or "(vide)"))
        backup=str(data.get("backup","")).strip().strip('"') or str(pictures_dir()/"ORIA_Live")
        bp=Path(backup)
        try:bp.mkdir(parents=True,exist_ok=True)
        except OSError as e:return h._error(400,"Dossier de sauvegarde impossible : "+str(e))
        STATE["folder"]=str(Path(folder).resolve());STATE["backup"]=str(bp.resolve())
        return h._send(200,json.dumps({"ok":True,"folder":STATE["folder"],"backup":STATE["backup"]},ensure_ascii=False))
    if route=="copy":
        if not STATE["folder"] or not STATE["backup"]:return h._error(409,"Configure d'abord le dossier surveillé")
        src=inside(STATE["folder"],str(data.get("rel","")))
        if not src or not src.is_file():return h._error(404,"Fichier source introuvable")
        kind=data.get("kind")
        if kind not in ("originaux","valides"):return h._error(400,"Destination inconnue")
        session=clean(data.get("session"),time.strftime("Seance_%Y-%m-%d"))
        if kind=="originaux":dest_dir=Path(STATE["backup"])/session/"originaux";name=src.name
        else:
            classe=clean(data.get("classe"),"Classe");eleve=clean(data.get("eleve"),"")
            try:num=max(0,min(99999,int(data.get("num",0))))
            except (TypeError,ValueError):num=0
            dest_dir=Path(STATE["backup"])/session/classe
            name=f"{num:03d}_"+(eleve.replace(" ","_")+"_" if eleve else "")+src.name
        try:
            dest_dir.mkdir(parents=True,exist_ok=True)
            dest=dest_dir/name
            if kind=="originaux" and dest.exists() and dest.stat().st_size==src.stat().st_size:
                return h._send(200,json.dumps({"ok":True,"path":str(dest),"already":True},ensure_ascii=False))
            dest=unique(dest);shutil.copy2(src,dest)
        except OSError as e:return h._error(500,"Copie impossible : "+str(e))
        return h._send(200,json.dumps({"ok":True,"path":str(dest)},ensure_ascii=False))
    if route=="journal":
        if not STATE["backup"]:return h._error(409,"Configure d'abord le dossier surveillé")
        session=clean(data.get("session"),time.strftime("Seance_%Y-%m-%d"))
        entry=data.get("entry")
        if not isinstance(entry,dict):return h._error(400,"Entrée invalide")
        d=Path(STATE["backup"])/session;d.mkdir(parents=True,exist_ok=True)
        with (d/"journal-oria.jsonl").open("a",encoding="utf-8") as f:f.write(json.dumps({**{k:str(v)[:200] for k,v in entry.items()},"at":time.strftime("%Y-%m-%dT%H:%M:%S")},ensure_ascii=False)+"\n")
        return h._send(200,json.dumps({"ok":True}))
    if route=="eos":
        found=eos_found()
        if not found:return h._error(404,"EOS Utility introuvable dans Program Files. Installe-le depuis le site Canon, ou ouvre-le depuis le menu Démarrer.")
        try:subprocess.Popen([found[0]],close_fds=True);return h._send(200,json.dumps({"ok":True,"path":found[0]},ensure_ascii=False))
        except OSError as e:return h._error(500,"Lancement impossible : "+str(e))
    return h._error(404,"Route inconnue")

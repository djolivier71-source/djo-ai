"""Loopback HTTP integration: mock Ollama endpoints and check API safeguards."""
import json,sys,threading,urllib.request,urllib.error,http.server
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
import bridge,ollama_local
orig=ollama_local.request
calls=[]
def fake(path,data=None,timeout=0):
    calls.append((path,data))
    if path=="/api/tags":return {"models":[{"name":"qwen3:8b"},{"name":"example-cloud"},{"name":"remote:cloud"}]}
    if path=="/api/ps":return {"models":[]}
    assert path=="/api/generate" and data["model"]=="qwen3:8b"
    if data.get("keep_alive")==0 and "prompt" not in data:return {"done":True}
    if data.get("system")=="x":
        assert data.get("think") is False and data["keep_alive"]==0
        return {"response":"<think>raisonnement</think>A portrait of a man with a short red mohawk."}
    return {"response":"English translation"}
ollama_local.request=fake
server=http.server.ThreadingHTTPServer(("127.0.0.1",8765),bridge.Handler)
threading.Thread(target=server.serve_forever,daemon=True).start()
def post(path,body,header=True):
    headers={"Content-Type":"application/json"}
    if header:headers["X-ORIA-Local"]="1"
    req=urllib.request.Request("http://127.0.0.1:8765/api/oria/ollama/"+path,data=json.dumps(body).encode(),headers=headers)
    try:reply=urllib.request.urlopen(req,timeout=3)
    except urllib.error.HTTPError as e:reply=e
    with reply:return reply.status,json.load(reply)
try:
    with urllib.request.urlopen("http://127.0.0.1:8765/portrait-guide.js") as r:assert r.status==200
    assert post("models",{})==(200,{"models":["qwen3:8b"]})
    assert post("models",{},False)[0]==403
    assert post("translate",{"model":"not-installed","subject":"a","extra":""})[0]==400
    assert post("translate",{"model":"qwen3:8b","subject":"un homme","extra":""})==(200,{"subject":"English translation","extra":""})
    assert post("rewrite",{"model":"qwen3:8b","system":"x","prompt":"y"})==(200,{"text":"A portrait of a man with a short red mohawk.","model":"qwen3:8b"})
    assert post("rewrite",{"model":"not-installed","system":"x","prompt":"y"})[0]==400
    assert post("rewrite",{"model":"qwen3:8b","system":"x","prompt":"y"*13000})[0]==400
    assert post("rewrite",{"model":"qwen3:8b","system":"x","prompt":"y"},False)[0]==403
    assert post("unload",{"model":"qwen3:8b"})==(200,{"unloaded":"qwen3:8b","still_loaded":False})
    assert all(x[0] in ("/api/tags","/api/generate","/api/ps") for x in calls)
    with urllib.request.urlopen("http://127.0.0.1:8765/") as r:assert r.headers["Server"].startswith("ORIA/2.2")
    for f in ("school.js","school-core.js","decors.js"):
        with urllib.request.urlopen("http://127.0.0.1:8765/"+f) as r:assert r.status==200 and "javascript" in r.headers["Content-Type"]
    print("PASS (SIMULÉ) : serveur 2.2, fichiers Photo scolaire servis, détection locale, traduction, reformulation (balises <think> retirées, think=false, keep_alive=0), limites de taille, déchargement mémoire, refus modèle non installé et requête sans en-tête.")
finally:
    server.shutdown();server.server_close();ollama_local.request=orig

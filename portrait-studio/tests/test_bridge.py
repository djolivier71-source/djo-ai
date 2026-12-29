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
    assert path=="/api/generate" and data["model"]=="qwen3:8b"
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
    assert all(x[0] in ("/api/tags","/api/generate") for x in calls)
    print("PASS : serveur 1.9, détection locale simulée, traduction simulée, refus modèle non installé et requête sans en-tête.")
finally:
    server.shutdown();server.server_close();ollama_local.request=orig

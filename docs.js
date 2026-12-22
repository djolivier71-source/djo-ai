/* ORIA 3.0 — module Documents (commun PRO et EASY).
   Lecture LOCALE d'abord (rien n'est envoyé pour extraire le texte) :
   - PDF : pdf.js (Mozilla, hébergé avec l'app dans vendor/pdfjs, aucune ressource externe)
   - DOCX / ODT : lecteur ZIP + XML intégré (DecompressionStream du navigateur)
   - TXT, Markdown, CSV, JSON, SRT, VTT, HTML : lecture directe
   PDF scanné ou photo de document : reconnaissance de texte proposée via un modèle IA « vision »,
   seulement après accord (les images partent chez le fournisseur choisi). Aucune lecture n'est simulée. */
'use strict';
const DOC_MAX={pdf:25*1048576,office:15*1048576,text:5*1048576,image:10*1048576};
const DOC_AI_CHARS=24000;
const DOC_ACTS=[['sum','Résumer'],['keys','Points clés'],['qa','Poser une question'],['tr','Traduire'],['reform','Reformuler'],['fix','Corriger'],['simple','Expliquer simplement']];
let docAct='sum',docName='',docText='',docScan=null,docRemoteOk=false;

function docKind(f){
  const n=(f.name||'').toLowerCase(),t=f.type||'';
  if(n.endsWith('.pdf')||t==='application/pdf')return 'pdf';
  if(n.endsWith('.docx')||t.includes('wordprocessingml'))return 'docx';
  if(n.endsWith('.odt')||t.includes('opendocument.text'))return 'odt';
  if(/\.(doc|rtf|pages|xls|xlsx|ppt|pptx|key|epub)$/.test(n))return 'unsupported';
  if(/^image\//.test(t)||/\.(jpe?g|png|webp|heic)$/.test(n))return 'image';
  if(/\.(html?|xhtml)$/.test(n)||t==='text/html')return 'html';
  if(/\.(txt|md|markdown|csv|tsv|json|srt|vtt|xml|log)$/.test(n)||/^text\//.test(t))return 'text';
  return 'unsupported';
}

/* ---------- ZIP minimal (DOCX, ODT) ---------- */
async function unzipEntry(buf,wanted){
  const dv=new DataView(buf),u8=new Uint8Array(buf);
  let eocd=-1;for(let i=u8.length-22;i>=Math.max(0,u8.length-66000);i--){if(dv.getUint32(i,true)===0x06054b50){eocd=i;break}}
  if(eocd<0)throw new Error('Fichier abîmé ou qui n\'est pas un document Office.');
  const n=dv.getUint16(eocd+10,true);let p=dv.getUint32(eocd+16,true);
  for(let k=0;k<n;k++){
    if(dv.getUint32(p,true)!==0x02014b50)break;
    const method=dv.getUint16(p+10,true),csize=dv.getUint32(p+20,true),nl=dv.getUint16(p+28,true),el=dv.getUint16(p+30,true),cl=dv.getUint16(p+32,true),off=dv.getUint32(p+42,true);
    const name=new TextDecoder().decode(u8.subarray(p+46,p+46+nl));
    if(name===wanted){
      const lnl=dv.getUint16(off+26,true),lel=dv.getUint16(off+28,true);const start=off+30+lnl+lel;const data=u8.subarray(start,start+csize);
      if(method===0)return new TextDecoder().decode(data);
      if(method!==8)throw new Error('Compression non prise en charge dans ce document.');
      if(typeof DecompressionStream==='undefined')throw new Error('Ce navigateur est trop ancien pour lire les documents Word. Mets-le à jour, ou copie-colle le texte.');
      const ds=new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
      return await new Response(ds).text();
    }
    p+=46+nl+el+cl;
  }
  throw new Error('Contenu du document introuvable ('+wanted+').');
}
function xmlText(xml,kind){
  const d=new DOMParser().parseFromString(xml,'application/xml');
  if(d.getElementsByTagName('parsererror').length)throw new Error('Document illisible (XML invalide).');
  const out=[];
  const walk=el=>{for(const c of el.childNodes){
    if(c.nodeType===3){if(kind==='odt'&&c.parentNode)out.push(c.nodeValue);continue}
    if(c.nodeType!==1)continue;const ln=c.localName;
    if(kind==='docx'){
      if(ln==='t'){out.push(c.textContent);continue}
      if(ln==='tab'){out.push('\t');continue}
      if(ln==='br'||ln==='cr'){out.push('\n');continue}
      if(ln==='instrText'||ln==='delText')continue;
      walk(c);
      if(ln==='p')out.push('\n');
      if(ln==='tc')out.push(' | ');
    }else{
      if(ln==='tab'){out.push('\t');continue}
      if(ln==='line-break'){out.push('\n');continue}
      if(ln==='s'){out.push(' '.repeat(+(c.getAttribute('text:c')||1)));continue}
      walk(c);
      if(ln==='p'||ln==='h')out.push('\n');
    }
  }};
  const body=kind==='docx'?(d.getElementsByTagNameNS('*','body')[0]||d.documentElement):(d.getElementsByTagNameNS('*','text')[0]||d.documentElement);
  walk(body);
  return out.join('').replace(/[ \t]+\n/g,'\n').replace(/\n{3,}/g,'\n\n').trim();
}

/* ---------- PDF (pdf.js local) ---------- */
let PDFJS=null;
async function pdfLib(){
  if(PDFJS)return PDFJS;
  const base=new URL((EDITION==='easy'?'../':'')+'vendor/pdfjs/',location.href).href;
  PDFJS=await import(base+'pdf.min.js');
  PDFJS.GlobalWorkerOptions.workerSrc=base+'pdf.worker.min.js';
  return PDFJS;
}
async function readPdf(buf,onProg){
  const lib=await pdfLib();
  let pdf;try{pdf=await lib.getDocument({data:new Uint8Array(buf),isEvalSupported:false,disableFontFace:true,useSystemFonts:false,enableXfa:false}).promise}
  catch(e){if(/password/i.test(e.name+e.message))throw new Error('Ce PDF est protégé par un mot de passe : ORIA ne peut pas le lire.');throw new Error('PDF illisible ou abîmé.')}
  const pages=[];const N=pdf.numPages;
  for(let i=1;i<=N;i++){
    const pg=await pdf.getPage(i);const tc=await pg.getTextContent();
    let s='';for(const it of tc.items){s+=it.str||'';if(it.hasEOL)s+='\n';else if(it.str&&!/\s$/.test(it.str))s+=' '}
    pages.push(s.replace(/[ \t]+\n/g,'\n').trim());onProg&&onProg(i,N);
  }
  const text=pages.map((t,i)=>N>1?'--- Page '+(i+1)+' ---\n'+t:t).join('\n\n').trim();
  const chars=pages.join('').replace(/\s/g,'').length;
  return {text:chars>=Math.max(30,N*15)?text:'',pages:N,pdf,scanned:chars<Math.max(30,N*15)};
}
async function pdfPageImage(pdf,i){
  const pg=await pdf.getPage(i);const v0=pg.getViewport({scale:1});const scale=Math.min(2.2,1600/Math.max(v0.width,v0.height));const vp=pg.getViewport({scale});
  const c=document.createElement('canvas');c.width=Math.round(vp.width);c.height=Math.round(vp.height);const ctx=c.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,c.width,c.height);
  await pg.render({canvasContext:ctx,viewport:vp}).promise;return c.toDataURL('image/jpeg',0.85);
}

/* ---------- Lecture d'un fichier ---------- */
async function readDocFile(f,onProg){
  const k=docKind(f);
  if(k==='unsupported')throw new Error('Format non pris en charge ('+(f.name.split('.').pop()||'?').toUpperCase()+'). Formats lus : PDF, DOCX, ODT, TXT, Markdown, CSV, JSON, SRT, HTML. Pour un ancien .doc ou un RTF : enregistre-le en DOCX ou PDF.');
  const lim=k==='pdf'?DOC_MAX.pdf:k==='docx'||k==='odt'?DOC_MAX.office:k==='image'?DOC_MAX.image:DOC_MAX.text;
  if(f.size>lim)throw new Error('Fichier trop lourd : '+fmtBytes(f.size)+' (maximum '+fmtBytes(lim)+' pour ce format).');
  if(k==='pdf')return Object.assign({kind:k},await readPdf(await f.arrayBuffer(),onProg));
  if(k==='docx')return {kind:k,text:xmlText(await unzipEntry(await f.arrayBuffer(),'word/document.xml'),'docx')};
  if(k==='odt')return {kind:k,text:xmlText(await unzipEntry(await f.arrayBuffer(),'content.xml'),'odt')};
  if(k==='image')return {kind:k,text:'',scanned:true,image:await fileToSmallDataURL(f,1600)};
  let t=await f.text();
  if(k==='html'){const d=new DOMParser().parseFromString(t,'text/html');d.querySelectorAll('script,style,noscript').forEach(x=>x.remove());t=(d.body?d.body.innerText||d.body.textContent:'')||''}
  return {kind:k,text:t.replace(/\r\n/g,'\n').trim()};
}

/* ---------- Interface ---------- */
function docSetInfo(html){$('#docInfo').innerHTML=html}
function docDestTxt(){
  const c=candidates('chat')[0];
  $('#docDest').innerHTML=c?`${ic('globe')} Pour cette action, le texte sera envoyé à <b>${esc(routeLabel(c))}</b> (${esc(FREE_TXT[c.st])}), un service distant. L'extraction, elle, reste sur ton appareil.`:`${ic('alert')} Aucun fournisseur de conversation disponible avec le mode actuel : l'extraction locale reste possible.`;
}
chips($('#docAct'),DOC_ACTS.map(a=>[a[0],a[1]]),'sum',v=>{docAct=v||'sum';updDocQ()});
function updDocQ(){const q=$('#docQ');q.hidden=!['tr','qa'].includes(docAct);q.placeholder=docAct==='tr'?'Langue cible (ex : anglais)':'Ta question sur le document'}
updDocQ();
$('#docIn').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;
  docName=f.name;docScan=null;$('#docTxt').textContent=f.name+' ('+fmtBytes(f.size)+')';
  docSetInfo(`<span class="spin" style="width:16px;height:16px;border-width:2px;margin:0 6px 0 0;display:inline-block;vertical-align:middle"></span> Lecture locale de « ${esc(f.name)} »…`);
  try{
    const r=await readDocFile(f,(i,n)=>docSetInfo(`Lecture locale du PDF : page ${i} / ${n}…`));
    if(r.scanned){
      docScan=r;$('#docArea').value='';
      docSetInfo(`${ic('alert')} ${r.kind==='image'?'Image':'PDF sans texte sélectionnable (document scanné, '+r.pages+' page'+(r.pages>1?'s':'')+')'} : le texte ne peut pas être lu localement. <button class="mini" id="docOcr" type="button">${ic('eye')} Lire le texte avec l'IA</button><br><small>Les images ${r.kind==='image'?'':'des pages (5 maximum) '}seront envoyées au fournisseur IA « vision » choisi, après ton accord.</small>`);
      $('#docOcr').onclick=docOcr;return;
    }
    if(!r.text)throw new Error('Aucun texte trouvé dans ce document.');
    $('#docArea').value=r.text;docText=r.text;
    docSetInfo(`${ic('check')} Texte extrait <b>sur ton appareil</b> : ${r.text.length.toLocaleString('fr-FR')} caractères${r.pages?' · '+r.pages+' page'+(r.pages>1?'s':''):''}.${r.text.length>DOC_AI_CHARS?' Pour l\'IA, seuls les '+DOC_AI_CHARS.toLocaleString('fr-FR')+' premiers caractères seront utilisés.':''}`);
  }catch(err){$('#docArea').value='';docSetInfo(`${ic('alert')} ${esc(err.message)}`);toast(err.message,1)}
};
async function docOcr(){
  const r=docScan;if(!r)return;
  const list=candidates('chat',{vision:true}).filter(c=>c.m.vision);
  if(!list.length)return toast('Aucun modèle IA « vision » disponible avec le mode actuel. Ajoute un fournisseur (Gemini, Groq, OpenRouter, Agnès) ou change de mode.',1);
  const c=list[0];const n=r.kind==='image'?1:Math.min(5,r.pages);
  const ok=await confirmBox('Lire le texte avec l\'IA ?',`<p>${n} image${n>1?'s':''} de ton document ${n>1?'seront envoyées':'sera envoyée'} à <b>${esc(routeLabel(c))}</b> (${esc(FREE_TXT[c.st])}).</p><p class="hint">Un envoi par page. Ne le fais pas pour un document confidentiel.${r.pages>5?' Seules les 5 premières pages sont lues.':''}</p>`,{yes:'Envoyer et lire'});
  if(!ok)return;
  const parts=[];
  try{
    for(let i=1;i<=n;i++){
      docSetInfo(`Reconnaissance du texte : page ${i} / ${n}…`);
      const img=r.kind==='image'?r.image:await pdfPageImage(r.pdf,i);
      const res=await smartChat([{role:'system',content:'Tu transcris fidèlement le texte visible sur l\'image, sans rien ajouter ni résumer. Conserve les paragraphes. Si rien n\'est lisible, réponds : (illisible).'},{role:'user',content:[{type:'text',text:'Transcris le texte de cette page.'},{type:'image_url',image_url:{url:img}}]}],{max_tokens:3000,temperature:0,allowFallback:false});
      parts.push((n>1?'--- Page '+i+' ---\n':'')+res.text);
    }
    const t=parts.join('\n\n');$('#docArea').value=t;docText=t;
    docSetInfo(`${ic('check')} Texte reconnu par <b>${esc(routeLabel(c))}</b> : ${t.length.toLocaleString('fr-FR')} caractères. Vérifie-le : la reconnaissance peut contenir des erreurs.`);
  }catch(e){docSetInfo(`${ic('alert')} ${esc(e.message)}`);toast(e.message,1)}
}
$('#docExtract').onclick=()=>{
  const t=$('#docArea').value.trim();if(!t)return toast('Importe d\'abord un document',1);
  const title='Texte extrait'+(docName?' — '+docName:'');
  $('#docOut').innerHTML=`<div class="card"><b>${esc(title)}</b><div class="docview"><pre class="raw">${esc(t)}</pre></div><div class="via">Extraction locale, rien n'a été envoyé</div><div class="acts"><button class="mini" data-a="copy" type="button">${ic('copy')} Copier</button><button class="mini" data-a="txt" type="button">${ic('download')} Enregistrer (.txt)</button></div></div>`;
  $('#docOut').onclick=ev=>{const x=ev.target.closest('button');if(!x)return;if(x.dataset.a==='copy')copyText(t);else saveText(t,'oria-'+fileSafe(docName||'texte')+'.txt','text/plain')};
};
$('#docGo').onclick=e=>busy(e.currentTarget,'Traitement…',async()=>{
  let t=$('#docArea').value.trim();if(!t)throw new Error('Importe un fichier ou colle un texte');
  const cut=t.length>DOC_AI_CHARS;if(cut)t=t.slice(0,DOC_AI_CHARS);
  const q=$('#docQ').value.trim();
  if(['tr','qa'].includes(docAct)&&!q)throw new Error(docAct==='tr'?'Indique la langue cible':'Écris ta question');
  const c=candidates('chat')[0];
  if(c&&!docRemoteOk){
    const ok=await sheet({title:'Envoyer le texte à un service distant ?',yes:'Envoyer',html:`<p>${t.length.toLocaleString('fr-FR')} caractères vont être envoyés à <b>${esc(routeLabel(c))}</b> pour cette action.</p><p class="hint">Ne le fais pas pour un document confidentiel. Le fournisseur traite le texte selon ses propres conditions.</p><label class="radio"><input type="checkbox" id="docRemember"> Ne plus demander pendant cette session</label>`});
    if(!ok)return;if($('#docRemember')&&$('#docRemember').checked)docRemoteOk=true;
  }
  const P={sum:'Résume ce document en français, de façon claire et structurée (titre, 5 à 10 puces, conclusion).',keys:'Liste les points clés de ce document en français, en puces courtes.',tr:'Traduis intégralement ce document en '+q+'. Garde la mise en forme. Réponds uniquement par la traduction.',reform:'Reformule ce texte en français clair et fluide, en gardant exactement le sens. Réponds uniquement par le texte reformulé.',fix:'Corrige l\'orthographe, la grammaire et la ponctuation de ce texte, sans changer le sens ni le style. Réponds uniquement par le texte corrigé.',qa:'Réponds à la question en t\'appuyant uniquement sur le document. Si la réponse n\'y est pas, dis-le. Question : '+q,simple:'Explique ce document simplement, comme à un enfant de 12 ans, en français.'};
  const out=$('#docOut');out.innerHTML='<div class="card"><div class="docview"><div class="typing"><span></span><span></span><span></span></div></div><div class="via"></div></div>';
  let via='';
  const r=await smartChat([{role:'system',content:'Tu es un assistant de traitement de documents, précis et fidèle au texte.'},{role:'user',content:P[docAct]+'\n\n--- DOCUMENT ---\n'+t}],{max_tokens:3000,temperature:.3,onRoute:c=>{via=routeLabel(c)+' · '+FREE_TXT[c.st];out.querySelector('.via').textContent=via},onDelta:full=>{out.querySelector('.docview').innerHTML=md(full)}});
  const title=(DOC_ACTS.find(a=>a[0]===docAct)||[])[1]+(docName?' — '+docName:'');
  out.innerHTML=`<div class="card"><b>${esc(title)}</b>${cut?'<p class="hint" style="color:var(--warn)">Document tronqué à '+DOC_AI_CHARS.toLocaleString('fr-FR')+' caractères pour l\'IA.</p>':''}<div class="docview">${md(r.text)}</div><div class="via">${esc(via)}${r.usd?' · ≈ '+money(r.usd):''}</div><div class="acts"><button class="mini" data-a="copy" type="button">${ic('copy')} Copier</button><button class="mini" data-a="md" type="button">${ic('download')} Enregistrer (.md)</button><button class="mini" data-a="save" type="button">${ic('gallery')} Garder dans mes créations</button><button class="mini" data-a="share" type="button">${ic('share')} Partager</button></div></div>`;
  out.onclick=async ev=>{const x=ev.target.closest('button');if(!x)return;const a=x.dataset.a;const body='# '+title+'\n\n'+r.text;
    if(a==='copy')copyText(r.text);
    if(a==='md')saveText(body,'oria-'+fileSafe(title)+'.md','text/markdown');
    if(a==='share')shareAny(new Blob([body],{type:'text/markdown'}),'oria-'+fileSafe(title)+'.md','text/markdown');
    if(a==='save'){await save('doc',new Blob([body],{type:'text/markdown'}),title,{title,prov:r.route.pid,model:r.route.m.id});toast('Gardé dans tes créations')}};
});
document.addEventListener('click',e=>{if(e.target.closest('[data-v="docs"],[data-mod="docs"]'))setTimeout(docDestTxt,50)});

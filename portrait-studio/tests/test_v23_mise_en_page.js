"use strict";
// Essai de mise en page ORIA 2.3 / NOMADE 1.0 : 9 tailles (1280×720, 1366×768, 1920×1080 à 100/125/150 %), modes rapide et PRO,
// toutes les pages : pas de défilement horizontal, rien qui dépasse d’une carte, pas de colonne vide, pas de « null ».
// Usage : node tests/test_v23_mise_en_page.js 8765   (PRO)   |   node tests/test_v23_mise_en_page.js 8766   (NOMADE)
const {chromium}=require('playwright');
const VPS=[[1280,720,1],[1024,576,1.25],[853,480,1.5],[1366,768,1],[1093,614,1.25],[911,512,1.5],[1920,1080,1],[1536,864,1.25],[1280,720,1.5]];
(async()=>{
 const port=process.argv[2]||8765;const b=await chromium.launch();const fails=[];const reqfail=new Set();
 for(const mode of ['quick','pro'])for(const [w,h,s] of VPS){
  const ctx=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:s});const p=await ctx.newPage();
  p.on('requestfailed',r=>reqfail.add(r.url()));
  await p.addInitScript(m=>{localStorage.setItem('oria.uiMode',JSON.stringify(m))},mode);
  await p.goto('http://127.0.0.1:'+port+'/');await p.waitForTimeout(700);
  const btns=await p.$$eval('nav button[data-page]',bs=>bs.map((b,i)=>({i,vis:!!b.offsetParent&&!b.hidden,txt:b.textContent.trim()})));
  for(const bt of btns.filter(x=>x.vis)){
   await p.evaluate(i=>document.querySelectorAll('nav button[data-page]')[i].click(),bt.i);await p.waitForTimeout(250);
   const r=await p.evaluate(()=>{const out=[];const W=document.documentElement.clientWidth;
    if(document.documentElement.scrollWidth>W+1)out.push('HSCROLL '+document.documentElement.scrollWidth);
    const pg=document.querySelector('.page.active');
    for(const e of pg.querySelectorAll('*')){if(!e.offsetParent||e.closest('.zoom100,.fx-thumbs,.live-strip,.school-thumbs,details:not([open])'))continue;const cs=getComputedStyle(e);if(/auto|scroll/.test(cs.overflowX))continue;const rc=e.getBoundingClientRect();if(rc.width===0)continue;
     if(rc.right>W+1&&cs.position!=='fixed')out.push('OUT '+e.tagName+'#'+e.id+'.'+e.className+' r='+Math.round(rc.right));
     else if(e.closest('.card')&&!/absolute|fixed/.test(cs.position)&&!e.closest('.splitter')){const c=e.closest('.card').getBoundingClientRect();if(rc.right>c.right+1||rc.left<c.left-1)out.push('OVER '+e.tagName+'#'+e.id+'.'+String(e.className).slice(0,30)+' "'+e.textContent.trim().slice(0,25)+'" '+Math.round(rc.right-c.right))}
     if(e.textContent.trim()&&(e.tagName==='BUTTON'||e.tagName==='LABEL'||e.tagName==='SPAN'||e.tagName==='P'||e.tagName==='H2')&&e.scrollWidth>e.clientWidth+2&&cs.overflow!=='visible'&&e.closest('nav')===null)out.push('CLIP '+e.tagName+'#'+e.id+' "'+e.textContent.trim().slice(0,30)+'"');}
    for(const g of pg.querySelectorAll('[class*="-layout"]')){if(!g.offsetParent||getComputedStyle(g).display!=='grid')continue;const cols=getComputedStyle(g).gridTemplateColumns.split(' ').filter(x=>parseFloat(x)>0);const gr=g.getBoundingClientRect();const kids=[...g.children].filter(c=>c.offsetParent&&getComputedStyle(c).position!=='absolute');let x=gr.left;for(const cw of cols){const w=parseFloat(cw);const used=kids.some(c=>{const r=c.getBoundingClientRect();return r.right>x+5&&r.left<x+w-5});if(!used&&w>60)out.push('EMPTYCOL '+g.className+' '+cw);x+=w+parseFloat(getComputedStyle(g).columnGap||0)}}
    const t=pg.innerText.match(/.{0,30}\b(null|undefined|NaN)\b.{0,30}/);if(t)out.push('TEXT '+t[0]);return out.slice(0,6)});
   if(r.length)fails.push(`${mode} ${w}x${h}@${s} [${bt.txt}] `+r.join(' | '));
  }
  // la navigation ne doit pas être tronquée : tous les boutons visibles dans la barre latérale
  const navOk=await p.evaluate(()=>{const s=document.getElementById('sideNav');return [...s.querySelectorAll('button[data-page]')].filter(b=>!b.hidden&&b.offsetParent).every(b=>{const r=b.getBoundingClientRect(),sr=s.getBoundingClientRect();return r.left>=sr.left-1&&r.right<=sr.right+1})});
  if(!navOk)fails.push(`${mode} ${w}x${h}@${s} NAV tronquée`);
  await ctx.close();
 }
 console.log(fails.length?fails.join('\n'):'AUCUN DÉBORDEMENT');console.log('requêtes échouées:',[...reqfail].join(' '));await b.close();
})();

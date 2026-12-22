/* ORIA 3.2 — prototype : moteurs de rendu artistique.
   - Agnès Image : POST https://apihub.agnes-ai.com/v1/images/generations, photo dans extra_body.image (documenté par Agnès).
   - ComfyUI local (ASUS) : FLUX.1 Kontext [dev], nœuds standard de ComfyUI (vérifiés dans son code source).
   Une seule requête par clic, jamais relancée automatiquement. */
'use strict';
window.OriaMoteurs = {
  async agnes({ cle, prompt, imageDataUrl, ratio, taille, modele }) {
    const body = { model: modele || 'agnes-image-2.5-flash', prompt, n: 1, size: taille || '1K', ratio: ratio || '3:4',
      extra_body: { response_format: 'url', image: [imageDataUrl] } };
    const r = await fetch('https://apihub.agnes-ai.com/v1/images/generations', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + cle }, body: JSON.stringify(body) });
    const t = await r.text(); let d = null; try { d = JSON.parse(t); } catch (e) { }
    if (!r.ok) throw new Error('Agnès a répondu ' + r.status + ' : ' + ((d && d.error && d.error.message) || t.slice(0, 200)));
    const it = d && d.data && d.data[0]; const u = it && (it.url || (it.b64_json && 'data:image/png;base64,' + it.b64_json));
    if (!u) throw new Error('Aucune image dans la réponse d\'Agnès.');
    return u;
  },

  async comfy({ url, prompt, imageBlob, etapes, guidance, graine, onEtat }) {
    url = url.replace(/\/$/, '');
    const fd = new FormData(); fd.append('image', imageBlob, 'oria-caricature-entree.png'); fd.append('overwrite', 'true');
    let r = await fetch(url + '/upload/image', { method: 'POST', body: fd });
    if (!r.ok) throw new Error('ComfyUI : envoi de la photo refusé (' + r.status + '). As-tu lancé ComfyUI avec --enable-cors-header ?');
    const up = await r.json(); const nom = (up.subfolder ? up.subfolder + '/' : '') + up.name;
    const G = {
      '1': { class_type: 'UNETLoader', inputs: { unet_name: 'flux1-dev-kontext_fp8_scaled.safetensors', weight_dtype: 'default' } },
      '2': { class_type: 'DualCLIPLoader', inputs: { clip_name1: 'clip_l.safetensors', clip_name2: 't5xxl_fp8_e4m3fn_scaled.safetensors', type: 'flux' } },
      '3': { class_type: 'VAELoader', inputs: { vae_name: 'ae.safetensors' } },
      '4': { class_type: 'LoadImage', inputs: { image: nom } },
      '5': { class_type: 'FluxKontextImageScale', inputs: { image: ['4', 0] } },
      '6': { class_type: 'VAEEncode', inputs: { pixels: ['5', 0], vae: ['3', 0] } },
      '7': { class_type: 'CLIPTextEncode', inputs: { text: prompt, clip: ['2', 0] } },
      '8': { class_type: 'ReferenceLatent', inputs: { conditioning: ['7', 0], latent: ['6', 0] } },
      '9': { class_type: 'FluxGuidance', inputs: { conditioning: ['8', 0], guidance: guidance || 2.5 } },
      '10': { class_type: 'ConditioningZeroOut', inputs: { conditioning: ['7', 0] } },
      '11': { class_type: 'KSampler', inputs: { model: ['1', 0], seed: graine || Math.floor(Math.random() * 1e9), steps: etapes || 24, cfg: 1, sampler_name: 'euler', scheduler: 'simple', positive: ['9', 0], negative: ['10', 0], latent_image: ['6', 0], denoise: 1 } },
      '12': { class_type: 'VAEDecode', inputs: { samples: ['11', 0], vae: ['3', 0] } },
      '13': { class_type: 'SaveImage', inputs: { images: ['12', 0], filename_prefix: 'ORIA-caricature' } }
    };
    r = await fetch(url + '/prompt', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt: G, client_id: 'oria-prototype' }) });
    const pj = await r.json().catch(() => ({}));
    if (!r.ok || !pj.prompt_id) throw new Error('ComfyUI a refusé le flux : ' + JSON.stringify(pj.node_errors || pj.error || pj).slice(0, 400) + ' — vérifie les noms des 4 fichiers de modèles.');
    const t0 = Date.now();
    for (;;) {
      await new Promise(res => setTimeout(res, 2000));
      if (onEtat) onEtat('Calcul sur la carte graphique… ' + Math.round((Date.now() - t0) / 1000) + ' s');
      const h = await (await fetch(url + '/history/' + pj.prompt_id)).json();
      const e = h[pj.prompt_id]; if (!e) continue;
      if (e.status && e.status.status_str === 'error') throw new Error('ComfyUI : erreur pendant le calcul (voir sa fenêtre).');
      const out = e.outputs && e.outputs['13'] && e.outputs['13'].images && e.outputs['13'].images[0];
      if (out) { const v = await fetch(url + '/view?filename=' + encodeURIComponent(out.filename) + '&subfolder=' + encodeURIComponent(out.subfolder || '') + '&type=' + (out.type || 'output'));
        return URL.createObjectURL(await v.blob()); }
      if (Date.now() - t0 > 15 * 60 * 1000) throw new Error('ComfyUI : pas de résultat après 15 minutes.');
    }
  }
};

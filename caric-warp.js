/* ORIA FUN STUDIO — exagération des traits du visage sur l'appareil (reprise du prototype ORIA 3.2,
   même principe que DJ.O Caricature Studio V4 : mesurer le visage, le comparer au visage moyen, exagérer l'écart).
   Principe des caricaturistes : exagérer ce qui distingue CE visage du visage moyen.
   1. MediaPipe Face Landmarker : 478 points 3D du visage (sur l'appareil, sans envoi).
   2. Alignement 3D (Umeyama) du visage moyen MediaPipe sur ces points : même pose, même taille.
   3. Écart de chaque point au visage moyen, multiplié selon l'intensité (+ accent sur nez, bouche, menton, oreilles/joues).
   4. Tête agrandie, cou et épaules resserrés (« grosse tête »), fond et bords de l'image fixes.
   5. Déformation lisse de l'image par spline en plaque mince (TPS), calculée sur une grille puis interpolée. */
'use strict';
(function () {
  const INTENSITES = {
    legere:   { k: 0.6, tete: 1.10, nez: 1.10, bouche: 1.06, menton: 1.05, label: 'Légère' },
    prononcee:{ k: 1.3, tete: 1.24, nez: 1.30, bouche: 1.18, menton: 1.12, label: 'Prononcée' },
    extreme:  { k: 2.2, tete: 1.42, nez: 1.60, bouche: 1.32, menton: 1.22, label: 'Extrême' }
  };
  // Zones MediaPipe (indices des 468 premiers points)
  const NEZ = [1, 2, 4, 5, 19, 45, 48, 64, 94, 97, 98, 115, 129, 131, 134, 220, 275, 278, 294, 326, 327, 344, 358, 360, 363, 440]; // sans la racine du nez (lunettes)
  const BOUCHE = [0, 13, 14, 17, 37, 39, 40, 61, 78, 80, 81, 82, 84, 87, 88, 91, 95, 146, 178, 181, 185, 191, 267, 269, 270, 291, 308, 310, 311, 312, 314, 317, 318, 321, 324, 375, 402, 405, 409, 415];
  const OVALE = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109];

  const TRAITS = [
    { idx: NEZ, accent: 'nez', descend: 0.10 },
    { idx: [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 409, 270, 269, 267, 0, 37, 39, 40, 185], accent: 'bouche', descend: 0.18 },
    { idx: [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246] },
    { idx: [263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466] },
    { idx: [70, 63, 105, 66, 107, 55, 65, 52, 53, 46] },
    { idx: [300, 293, 334, 296, 336, 285, 295, 282, 283, 276] },
    { idx: [175, 199, 200, 18, 83, 313, 201, 421], accent: 'menton' }
  ];
  let landmarker = null;
  async function charger(base) {
    if (landmarker) return landmarker;
    const vision = await import(base + 'vision_bundle.mjs');
    const fileset = await vision.FilesetResolver.forVisionTasks(base.replace(/\/$/, ''));
    const opts = d => ({ baseOptions: { modelAssetPath: base + 'face_landmarker.task', delegate: d }, runningMode: 'IMAGE', numFaces: 1, minFaceDetectionConfidence: .4 });
    try { landmarker = await vision.FaceLandmarker.createFromOptions(fileset, opts('GPU')); }
    catch (e) { landmarker = await vision.FaceLandmarker.createFromOptions(fileset, opts('CPU')); }
    return landmarker;
  }

  // ---- Petite algèbre 3x3 ----
  function jacobiSym3(a) { // valeurs et vecteurs propres d'une matrice symétrique 3x3
    a = a.map(r => r.slice()); const v = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    for (let it = 0; it < 60; it++) {
      let p = 0, q = 1, m = Math.abs(a[0][1]);
      if (Math.abs(a[0][2]) > m) { p = 0; q = 2; m = Math.abs(a[0][2]); }
      if (Math.abs(a[1][2]) > m) { p = 1; q = 2; m = Math.abs(a[1][2]); }
      if (m < 1e-12) break;
      const th = (a[q][q] - a[p][p]) / (2 * a[p][q]); const t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1));
      const c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < 3; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
      for (let k = 0; k < 3; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
      for (let k = 0; k < 3; k++) { const vkp = v[k][p], vkq = v[k][q]; v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq; }
    }
    return { val: [a[0][0], a[1][1], a[2][2]], vec: v };
  }
  const mul3 = (A, B) => A.map((r, i) => [0, 1, 2].map(j => r[0] * B[0][j] + r[1] * B[1][j] + r[2] * B[2][j]));
  const tr3 = A => [0, 1, 2].map(i => [A[0][i], A[1][i], A[2][i]]);
  const det3 = A => A[0][0] * (A[1][1] * A[2][2] - A[1][2] * A[2][1]) - A[0][1] * (A[1][0] * A[2][2] - A[1][2] * A[2][0]) + A[0][2] * (A[1][0] * A[2][1] - A[1][1] * A[2][0]);
  // Umeyama : transformation de similitude qui amène src (visage moyen) sur dst (visage détecté)
  function umeyama(src, dst) {
    const n = src.length, ms = [0, 0, 0], md = [0, 0, 0];
    for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { ms[k] += src[i][k] / n; md[k] += dst[i][k] / n; }
    const S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]]; let vs = 0;
    for (let i = 0; i < n; i++) { const a = src[i].map((x, k) => x - ms[k]), b = dst[i].map((x, k) => x - md[k]); vs += (a[0] ** 2 + a[1] ** 2 + a[2] ** 2) / n;
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) S[r][c] += b[r] * a[c] / n; }
    const e = jacobiSym3(mul3(tr3(S), S)); const order = [0, 1, 2].sort((x, y) => e.val[y] - e.val[x]);
    const V = [0, 1, 2].map(r => order.map(c => e.vec[r][c])); const sig = order.map(c => Math.sqrt(Math.max(e.val[c], 0)));
    const SV = mul3(S, V); const U = [0, 1, 2].map(r => [0, 1, 2].map(c => sig[c] > 1e-9 ? SV[r][c] / sig[c] : 0));
    // 3e colonne de U : produit vectoriel (robuste si rang 2)
    const u0 = [U[0][0], U[1][0], U[2][0]], u1 = [U[0][1], U[1][1], U[2][1]];
    const u2 = [u0[1] * u1[2] - u0[2] * u1[1], u0[2] * u1[0] - u0[0] * u1[2], u0[0] * u1[1] - u0[1] * u1[0]];
    for (let r = 0; r < 3; r++) U[r][2] = u2[r];
    let R = mul3(U, tr3(V)); let d = 1; if (det3(R) < 0) { d = -1; for (let r = 0; r < 3; r++) U[r][2] = -U[r][2]; R = mul3(U, tr3(V)); }
    const scale = (sig[0] + sig[1] + d * sig[2]) / vs;
    const t = [0, 1, 2].map(r => md[r] - scale * (R[r][0] * ms[0] + R[r][1] * ms[1] + R[r][2] * ms[2]));
    return p => [0, 1, 2].map(r => scale * (R[r][0] * p[0] + R[r][1] * p[1] + R[r][2] * p[2]) + t[r]);
  }

  // ---- Spline en plaque mince : f(cible) = source ----
  function tps(cibles, sources, lambda) {
    const n = cibles.length, N = n + 3, A = new Float64Array(N * N), bx = new Float64Array(N), by = new Float64Array(N);
    const U = r2 => r2 < 1e-12 ? 0 : r2 * Math.log(r2);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) { const dx = cibles[i][0] - cibles[j][0], dy = cibles[i][1] - cibles[j][1]; A[i * N + j] = U(dx * dx + dy * dy) + (i === j ? lambda : 0); }
      A[i * N + n] = 1; A[i * N + n + 1] = cibles[i][0]; A[i * N + n + 2] = cibles[i][1];
      A[n * N + i] = 1; A[(n + 1) * N + i] = cibles[i][0]; A[(n + 2) * N + i] = cibles[i][1];
      bx[i] = sources[i][0]; by[i] = sources[i][1];
    }
    // Élimination de Gauss avec pivot partiel (deux seconds membres)
    for (let c = 0; c < N; c++) {
      let p = c, m = Math.abs(A[c * N + c]); for (let r = c + 1; r < N; r++) { const v = Math.abs(A[r * N + c]); if (v > m) { m = v; p = r; } }
      if (m < 1e-14) continue;
      if (p !== c) { for (let k = 0; k < N; k++) { const t = A[c * N + k]; A[c * N + k] = A[p * N + k]; A[p * N + k] = t; } let t = bx[c]; bx[c] = bx[p]; bx[p] = t; t = by[c]; by[c] = by[p]; by[p] = t; }
      for (let r = c + 1; r < N; r++) { const f = A[r * N + c] / A[c * N + c]; if (!f) continue; for (let k = c; k < N; k++) A[r * N + k] -= f * A[c * N + k]; bx[r] -= f * bx[c]; by[r] -= f * by[c]; }
    }
    const wx = new Float64Array(N), wy = new Float64Array(N);
    for (let r = N - 1; r >= 0; r--) { let sx = bx[r], sy = by[r]; for (let k = r + 1; k < N; k++) { sx -= A[r * N + k] * wx[k]; sy -= A[r * N + k] * wy[k]; } const d = A[r * N + r] || 1; wx[r] = sx / d; wy[r] = sy / d; }
    return (x, y) => {
      let sx = wx[n] + wx[n + 1] * x + wx[n + 2] * y, sy = wy[n] + wy[n + 1] * x + wy[n + 2] * y;
      for (let i = 0; i < n; i++) { const dx = x - cibles[i][0], dy = y - cibles[i][1]; const u = U(dx * dx + dy * dy); sx += wx[i] * u; sy += wy[i] * u; }
      return [sx, sy];
    };
  }

  /* Calcule l'image caricaturée. src : canvas ; renvoie {canvas, info} */
  async function caricaturer(src, intensite, base, options = {}) {
    const P = INTENSITES[intensite] || INTENSITES.prononcee;
    const lm = await charger(base);
    const res = lm.detect(src);
    if (!res.faceLandmarks || !res.faceLandmarks.length) throw new Error('Aucun visage détecté : choisis une photo de face ou de trois quarts, bien éclairée.');
    const W = src.width, H = src.height, L = res.faceLandmarks[0];
    const pts = L.slice(0, 468).map(p => [p.x * W, p.y * H, p.z * W]);
    const canon = window.ORIA_CANON.map(p => [p[0], -p[1], -p[2]]);
    const T = umeyama(canon, pts);
    const moyen = canon.map(T);
    // Centre et taille du visage
    const ov = OVALE.map(i => pts[i]); const cx = ov.reduce((s, p) => s + p[0], 0) / ov.length, cy = ov.reduce((s, p) => s + p[1], 0) / ov.length;
    const rayon = Math.max(...ov.map(p => Math.hypot(p[0] - cx, p[1] - cy)));
    const C = [cx, cy - 0.15 * rayon]; // centre de la tête (un peu au-dessus du centre du visage, pour inclure les cheveux)
    let tete = (options.tete || 1) * P.tete;
    // la tête agrandie doit rester dans le cadre (sinon replis sur les bords)
    const rx = 1.35 * rayon, ry = 1.35 * rayon * 1.08, m = 0.02 * Math.max(W, H);
    const cap = Math.min((C[0] - m) / rx, (W - m - C[0]) / rx, (C[1] - m) / ry, (H - m - C[1]) / ry);
    if (cap > 1 && tete > cap) tete = Math.max(1, cap); else if (cap <= 1) tete = 1 + (tete - 1) * 0.3;
    const cibles = [], sources = [];
    const headScale = q => [C[0] + (q[0] - C[0]) * tete, C[1] + (q[1] - C[1]) * tete];
    const ctr = (A, idx) => { let x = 0, y = 0; idx.forEach(i => { x += A[i][0]; y += A[i][1]; }); return [x / idx.length, y / idx.length]; };
    const taille = (A, idx, c) => Math.sqrt(idx.reduce((s, i) => s + (A[i][0] - c[0]) ** 2 + (A[i][1] - c[1]) ** 2, 0) / idx.length);
    // 1) Chaque trait est traité EN BLOC (pas de déchirure) : sa taille et sa position s'écartent davantage du visage moyen
    for (const g of TRAITS) {
      const cp = ctr(pts, g.idx), cm = ctr(moyen, g.idx), sp = taille(pts, g.idx, cp), sm = taille(moyen, g.idx, cm) || sp;
      const rho = sp / sm, rhoX = Math.min(2.2, Math.max(0.6, Math.pow(rho, 1 + P.k)));
      const accent = g.accent ? (P[g.accent] || 1) : 1;
      const zoom = Math.min(2.4, (rhoX / rho) * accent);
      let ox = cp[0] - cm[0], oy = cp[1] - cm[1]; const on = Math.hypot(ox, oy), lim = 0.12 * rayon; if (on > lim) { ox *= lim / on; oy *= lim / on; }
      const c2 = [cp[0] + P.k * 0.6 * ox, cp[1] + P.k * 0.6 * oy + (g.descend || 0) * (accent - 1) * rayon];
      for (const i of g.idx) { const q = pts[i]; cibles.push(headScale([c2[0] + (q[0] - cp[0]) * zoom, c2[1] + (q[1] - cp[1]) * zoom])); sources.push([q[0], q[1]]); }
    }
    // 2) Contour du visage : écart au visage moyen, lissé le long du contour puis exagéré (mâchoire, joues, front)
    const dev = OVALE.map(i => [pts[i][0] - moyen[i][0], pts[i][1] - moyen[i][1]]);
    OVALE.forEach((i, j) => { const n = OVALE.length, a = dev[(j + n - 1) % n], b = dev[j], c = dev[(j + 1) % n];
      let dx = (a[0] + 2 * b[0] + c[0]) / 4, dy = (a[1] + 2 * b[1] + c[1]) / 4; const dn = Math.hypot(dx, dy), lim = 0.12 * rayon; if (dn > lim) { dx *= lim / dn; dy *= lim / dn; }
      cibles.push(headScale([pts[i][0] + P.k * dx, pts[i][1] + P.k * dy])); sources.push([pts[i][0], pts[i][1]]); });
    // 3) Joues et front : suivent seulement l'agrandissement de la tête (stabilisent la déformation)
    for (const i of [6, 168, 197, 195, 9, 151, 108, 337, 50, 280, 117, 346, 205, 425, 187, 411]) { cibles.push(headScale(pts[i])); sources.push([pts[i][0], pts[i][1]]); }
    // 2) Cheveux et contour de la tête : anneau à 1,35 rayon, agrandi avec la tête
    for (let a = 0; a < 24; a++) { const t = a / 24 * 2 * Math.PI; const r = 1.35 * rayon; const sx = C[0] + Math.cos(t) * r, sy = C[1] + Math.sin(t) * r * 1.08;
      cibles.push([C[0] + (sx - C[0]) * tete, C[1] + (sy - C[1]) * tete]); sources.push([sx, sy]); }
    // 3) Cou et épaules resserrés (petit corps) : points sous le menton rapprochés de l'axe
    const menton = pts[152];
    for (let a = -3; a <= 3; a++) { if (!a) continue; const sx = menton[0] + a * rayon * 0.55, sy = menton[1] + rayon * 1.1;
      if (sy < H) { cibles.push([menton[0] + (sx - menton[0]) * (2 - tete) + 0, sy + (tete - 1) * rayon * 0.9]); sources.push([sx, sy]); } }
    // 4) Bords fixes
    for (let a = 0; a <= 8; a++) { const f = a / 8; for (const p of [[f * W, 0], [f * W, H - 1], [0, f * H], [W - 1, f * H]]) { cibles.push(p); sources.push(p); } }
    // Résolution en coordonnées normalisées (stabilité numérique)
    const s = Math.max(W, H), norm = q => [q[0] / s, q[1] / s];
    const f = tps(cibles.map(norm), sources.map(norm), 2e-3);
    // Grille de déplacement puis échantillonnage bilinéaire
    const g = Math.max(4, Math.round(s / 160)), gw = Math.ceil(W / g) + 1, gh = Math.ceil(H / g) + 1;
    const gx = new Float32Array(gw * gh), gy = new Float32Array(gw * gh);
    for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const r = f(i * g / s, j * g / s); gx[j * gw + i] = r[0] * s; gy[j * gw + i] = r[1] * s; }
    const sd = src.getContext('2d').getImageData(0, 0, W, H).data, out = new ImageData(W, H), od = out.data;
    for (let y = 0; y < H; y++) { const j = Math.min(gh - 2, Math.floor(y / g)), fy = y / g - j;
      for (let x = 0; x < W; x++) { const i = Math.min(gw - 2, Math.floor(x / g)), fx = x / g - i, a = j * gw + i;
        const sx = (gx[a] * (1 - fx) + gx[a + 1] * fx) * (1 - fy) + (gx[a + gw] * (1 - fx) + gx[a + gw + 1] * fx) * fy;
        const sy = (gy[a] * (1 - fx) + gy[a + 1] * fx) * (1 - fy) + (gy[a + gw] * (1 - fx) + gy[a + gw + 1] * fx) * fy;
        const x0 = Math.max(0, Math.min(W - 2, Math.floor(sx))), y0 = Math.max(0, Math.min(H - 2, Math.floor(sy))), ax = Math.max(0, Math.min(1, sx - x0)), ay = Math.max(0, Math.min(1, sy - y0));
        const o = (y * W + x) * 4, p00 = (y0 * W + x0) * 4, p10 = p00 + 4, p01 = p00 + W * 4, p11 = p01 + 4;
        for (let c = 0; c < 3; c++) od[o + c] = (sd[p00 + c] * (1 - ax) + sd[p10 + c] * ax) * (1 - ay) + (sd[p01 + c] * (1 - ax) + sd[p11 + c] * ax) * ay;
        od[o + 3] = 255; } }
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; cv.getContext('2d').putImageData(out, 0, 0);
    return { canvas: cv, info: { points: cibles.length, intensite: P.label, tete: tete.toFixed(2), k: P.k } };
  }
  window.OriaWarp = { caricaturer, INTENSITES };
})();

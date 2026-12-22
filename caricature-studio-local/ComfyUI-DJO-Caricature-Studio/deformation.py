# -*- coding: utf-8 -*-
"""DJ.O Caricature Studio — exagération réelle des traits du visage (méthode des caricaturistes).

1. InsightFace (antelopev2, déjà installé pour PuLID) donne 68 points 3D du visage.
2. Un visage moyen (meanshape_68 fourni avec insightface) est aligné sur ce visage (similitude 3D).
3. L'écart « ton visage − visage moyen » est amplifié : seuls TES traits distinctifs sont exagérés.
4. La photo est déformée en douceur (plaque mince / thin-plate spline) ; la tête peut aussi être agrandie.
numpy + OpenCV seulement (déjà présents dans ComfyUI).
"""
import os
import numpy as np
import cv2

_ANALYSE = {}

# Groupes des 68 points (convention iBUG 300-W)
CONTOUR = list(range(0, 17))
SOURCILS = list(range(17, 27))
NEZ = list(range(27, 36))
YEUX = list(range(36, 48))
BOUCHE = list(range(48, 68))


def dossier_insightface():
    try:
        import folder_paths
        if "insightface" in folder_paths.folder_names_and_paths:
            return folder_paths.get_folder_paths("insightface")[0]
        return os.path.join(folder_paths.models_dir, "insightface")
    except Exception:
        return os.path.join(os.path.dirname(__file__), "..", "..", "models", "insightface")


def analyseur(racine=None):
    racine = racine or dossier_insightface()
    if racine not in _ANALYSE:
        from insightface.app import FaceAnalysis
        fa = FaceAnalysis(name="antelopev2", root=racine, providers=["CPUExecutionProvider"],
                          allowed_modules=["detection", "landmark_3d_68"])
        fa.prepare(ctx_id=-1, det_size=(640, 640))
        _ANALYSE[racine] = fa
    return _ANALYSE[racine]


def visage_moyen():
    import insightface
    from insightface.data import get_object
    return np.asarray(get_object("meanshape_68.pkl"), dtype=np.float64)


def points_visage(img_rgb_u8, racine=None):
    """Renvoie les 68 points 3D (x, y en pixels) du plus grand visage, ou None."""
    fa = analyseur(racine)
    bgr = cv2.cvtColor(img_rgb_u8, cv2.COLOR_RGB2BGR)
    faces = fa.get(bgr)
    if not faces:
        # petites photos : on agrandit pour la détection
        h, w = bgr.shape[:2]
        if max(h, w) < 900:
            f = 900.0 / max(h, w)
            faces = fa.get(cv2.resize(bgr, (int(w * f), int(h * f)), interpolation=cv2.INTER_CUBIC))
            for fc in faces:
                fc.landmark_3d_68 = fc.landmark_3d_68 / f
                fc.bbox = fc.bbox / f
    if not faces:
        return None
    fc = max(faces, key=lambda f: (f.bbox[2] - f.bbox[0]) * (f.bbox[3] - f.bbox[1]))
    return np.asarray(fc.landmark_3d_68, dtype=np.float64)


def _umeyama(src, dst):
    """Similitude (s, R, t) qui envoie src sur dst au sens des moindres carrés."""
    mu_s, mu_d = src.mean(0), dst.mean(0)
    a, b = src - mu_s, dst - mu_d
    cov = b.T @ a / len(src)
    U, S, Vt = np.linalg.svd(cov)
    d = np.eye(src.shape[1])
    if np.linalg.det(U) * np.linalg.det(Vt) < 0:
        d[-1, -1] = -1
    R = U @ d @ Vt
    s = np.trace(np.diag(S) @ d) / (a ** 2).sum(1).mean()
    t = mu_d - s * R @ mu_s
    return s, R, t


# points de contrôle utilisés (les points intérieurs de la bouche, trop proches, sont exclus)
CONTROLE = CONTOUR + SOURCILS + NEZ + YEUX + list(range(48, 60))


def cibles_exagerees(L, M, force):
    """L : points du visage (68x3), M : visage moyen. Renvoie (source 2D, cible 2D, centre, taille du visage)."""
    # alignement 3D : insensible à l'orientation de la tête
    # le z d'insightface est de sens opposé à celui du visage moyen : on l'inverse avant l'alignement
    M = M * np.array([1.0, 1.0, -1.0])
    s, R, t = _umeyama(M, L)
    Ma = (s * (R @ M.T)).T + t
    ecart = (L - Ma)[:, :2]
    poids = np.ones((68, 1))
    poids[NEZ] = 1.15
    poids[YEUX] = 0.7       # les yeux supportent mal les grosses déformations
    poids[SOURCILS] = 0.85
    src = L[:, :2].copy()
    taille = float(np.linalg.norm(src.max(0) - src.min(0)))
    dep = force * poids * ecart
    n = np.linalg.norm(dep, axis=1, keepdims=True)
    lim = 0.14 * taille
    dep = dep * np.minimum(1.0, lim / np.maximum(n, 1e-6))
    dst = src + dep
    src, dst = src[CONTROLE], dst[CONTROLE]
    # front (absent des 68 points) : points au-dessus des sourcils, déplacés comme les sourcils
    vers_haut = L[27, :2] - L[8, :2]
    vers_haut = vers_haut / (np.linalg.norm(vers_haut) + 1e-6)
    hauteur_front = 0.55 * np.linalg.norm(L[8, :2] - L[27, :2])
    fs, fd = [], []
    for i in (17, 19, 21, 22, 24, 26):
        p = L[i, :2] + vers_haut * hauteur_front * (0.8 if i in (17, 26) else 1.0)
        fs.append(p)
        fd.append(p + dep[i])
    src = np.vstack([src, fs])
    dst = np.vstack([dst, fd])
    centre = L[:, :2].mean(0) + vers_haut * 0.15 * hauteur_front
    return src, dst, centre, taille


def _tps(ctrl, valeurs, lissage=0.02):
    """Plaque mince lissée : renvoie f(points) -> valeurs interpolées."""
    n = len(ctrl)
    d = np.linalg.norm(ctrl[:, None] - ctrl[None], axis=2)
    K = np.where(d > 0, d ** 2 * np.log(d + 1e-12), 0.0)
    lam = lissage * np.abs(K).mean()
    P = np.hstack([np.ones((n, 1)), ctrl])
    A = np.zeros((n + 3, n + 3))
    A[:n, :n] = K + lam * np.eye(n)
    A[:n, n:] = P
    A[n:, :n] = P.T
    b = np.zeros((n + 3, valeurs.shape[1]))
    b[:n] = valeurs
    coef = np.linalg.solve(A, b)
    w, a = coef[:n], coef[n:]

    def f(pts):
        out = np.empty((len(pts), valeurs.shape[1]))
        for i in range(0, len(pts), 20000):
            q = pts[i:i + 20000]
            r = np.linalg.norm(q[:, None] - ctrl[None], axis=2)
            U = np.where(r > 0, r ** 2 * np.log(r + 1e-12), 0.0)
            out[i:i + 20000] = U @ w + np.hstack([np.ones((len(q), 1)), q]) @ a
        return out
    return f


def _champ(w, h, src, dst, centre, taille, grosse_tete, pas):
    """Grille de lecture (pour chaque pixel de sortie, où lire dans la photo) et jacobien minimal."""
    rayon = 1.3 * taille
    ancres = [centre + rayon * np.array([np.cos(a), np.sin(a)]) for a in np.linspace(0, 2 * np.pi, 24, endpoint=False)]
    ancres = np.array(ancres)
    ctrl = np.vstack([dst, ancres])
    vals = np.vstack([src, ancres])
    f = _tps(ctrl, vals - ctrl)
    gx, gy = np.meshgrid(np.arange(0, w + pas, pas, dtype=np.float64), np.arange(0, h + pas, pas, dtype=np.float64))
    pts = np.stack([gx.ravel(), gy.ravel()], 1)
    # 1) loupe « grosse tête » (sortie -> position intermédiaire), douce et sans repliement
    v = pts - centre
    r = np.linalg.norm(v, axis=1, keepdims=True)
    R = 0.95 * taille
    k = 1.0 / grosse_tete
    u = np.clip(r / R, 0, 1)
    facteur = np.where(r < R, k + (1 - k) * (3 * u ** 2 - 2 * u ** 3), 1.0)
    pts2 = centre + v * facteur
    # 2) exagération des traits (position intermédiaire -> photo)
    dep = f(pts2)
    dist = np.linalg.norm(pts2 - centre, axis=1)
    fondu = np.clip((rayon * 1.1 - dist) / (rayon * 0.3), 0, 1)[:, None]
    lect = pts2 + dep * fondu
    mx = lect[:, 0].reshape(gx.shape)
    my = lect[:, 1].reshape(gx.shape)
    # jacobien de la lecture : < 0 = repliement (tourbillons)
    dxx = np.diff(mx, axis=1)[:-1] / pas
    dxy = np.diff(mx, axis=0)[:, :-1] / pas
    dyx = np.diff(my, axis=1)[:-1] / pas
    dyy = np.diff(my, axis=0)[:, :-1] / pas
    jac = dxx * dyy - dxy * dyx
    return mx, my, float(jac.min()), gx.shape


def deformer(img, src, dst, centre, taille, grosse_tete=1.0, pas=8):
    h, w = img.shape[:2]
    reduction = 1.0
    for essai in range(8):
        d = src + (dst - src) * reduction
        mx, my, jmin, forme = _champ(w, h, src, d, centre, taille, grosse_tete, pas)
        if jmin > 0.35:
            break
        reduction *= 0.8
    mx = cv2.resize(mx.astype(np.float32), (forme[1] * pas, forme[0] * pas), interpolation=cv2.INTER_CUBIC)[:h, :w]
    my = cv2.resize(my.astype(np.float32), (forme[1] * pas, forme[0] * pas), interpolation=cv2.INTER_CUBIC)[:h, :w]
    out = cv2.remap(img, mx, my, interpolation=cv2.INTER_CUBIC, borderMode=cv2.BORDER_REPLICATE)
    return out, reduction


def exagerer(img_rgb_u8, force=0.9, grosse_tete=1.12, racine=None, retour_points=False):
    """Photo RGB uint8 -> (photo exagérée, message). Si aucun visage : photo inchangée."""
    L = points_visage(img_rgb_u8, racine)
    if L is None:
        r = (img_rgb_u8, "aucun visage détecté : photo non déformée")
        return r + (None,) if retour_points else r
    src, dst, centre, taille = cibles_exagerees(L, visage_moyen(), force)
    out, reduction = deformer(img_rgb_u8, src, dst, centre, taille, grosse_tete)
    msg = "visage détecté ({} px) · traits ×{:.2f} · tête ×{:.2f}".format(int(taille), 1 + force * reduction, grosse_tete)
    if reduction < 1.0:
        msg += " (exagération limitée pour éviter les déformations)"
    return (out, msg, (src, dst)) if retour_points else (out, msg)

# Sécurité — ce qui change en 3.1

- **Origines distinctes** : ORIA PRO (`https://oria-pro.pages.dev`) et ORIA EASY (`https://oria-easy.pages.dev`) sont désormais
  deux **origines de sécurité différentes**. Leur stockage (clés, conversations, galerie) est réellement séparé par le navigateur,
  et séparé de tes autres sites. Le problème de l'origine partagée `djolivier71-source.github.io` (voir SECURITE-ORIA.md) ne
  concerne plus que l'ancienne adresse de test.
- **Caricature locale** : la photo est traitée par l'appareil, sans envoi.
- **Caricature IA** : la photo (réduite à 1280 px maximum) est envoyée **uniquement à Agnès AI**, après confirmation,
  en une seule requête, jamais relancée automatiquement, jamais envoyée à un autre fournisseur.
- **Chat** : une simple question contenant les mots « image », « portrait » ou « caricature » ne déclenche plus de génération ;
  une demande ambiguë est confirmée ; une demande négative (« ne crée pas d'image ») est respectée.
- **Pack** : contrôlé automatiquement, il ne contient **aucune clé API ni aucun jeton** (vérification de motifs + SHA256SUMS).
- Rappel : le stockage local reste lisible par une extension malveillante ou un logiciel espion sur l'appareil. Le coffre chiffré
  protège les clés au repos ; le verrouillage par code reste conseillé sur un appareil partagé.

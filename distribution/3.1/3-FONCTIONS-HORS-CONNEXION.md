# Fonctions sans clé et hors connexion

**Condition :** ouvrir l'application **une fois en ligne** (elle se met en cache), de préférence après l'avoir installée.

| Fonction | Sans clé | Hors connexion | Remarque |
|---|---|---|---|
| Caricature et portrait, mode **« Sur mon appareil »** : crayon graphite, aquarelle stylisée, peinture stylisée, crayons de couleur, encre de Chine, pop art, fusain | Oui | Oui | **Filtres artistiques** calculés par l'appareil. Ce ne sont **pas** des caricatures : aucun trait du visage n'est déformé (pas de détection de visage locale fiable dans les navigateurs). La photo ne quitte pas l'appareil. |
| Caricature 3D, caricature Montmartre | Non | Non | Disponibles seulement en mode **Caricature IA** (Agnès Image). Jamais simulées localement. |
| Galerie, export JPG/PNG, partage | Oui | Oui (partage selon l'appareil) | |
| Lecture de documents (PDF, DOCX, ODT, TXT, MD, CSV) | Oui | Oui | La lecture est locale ; résumer ou traduire demande l'IA (en ligne). |
| Lecture à voix haute | Oui | Selon les voix installées sur l'appareil | |
| Chat, images IA, vidéos, caricatures IA | Non | Non | Nécessitent un fournisseur configuré et Internet. |

Temps mesurés lors des tests automatisés (ordinateur de test, photo 900×1200) : 0,2 à 0,8 seconde par filtre.
Sur un téléphone ancien, compter quelques secondes.

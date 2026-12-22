// ORIA — crée un jeton de passerelle pour UNE personne.  Usage : node creer-jeton.mjs prenom
// Affiche : 1) le jeton à donner à cette personne (en main propre, jamais par e-mail public),
//           2) la ligne à ajouter au secret USER_TOKENS de la passerelle (empreinte SHA-256 seulement).
import { randomBytes, createHash } from 'node:crypto';
const user = (process.argv[2] || '').toLowerCase().replace(/[^a-z0-9_-]/g, '');
if (!user) { console.error('Indique un prénom : node creer-jeton.mjs marie'); process.exit(1); }
const token = 'oria_gw_' + randomBytes(32).toString('base64url');
const hash = createHash('sha256').update(token).digest('hex');
console.log('\nJeton de ' + user + ' (à coller dans ORIA > Configuration avancée > passerelle) :\n  ' + token);
console.log('\nLigne pour USER_TOKENS :\n  "' + user + '":"' + hash + '"\n');
console.log('Ce jeton n\'est enregistré nulle part : note-le maintenant. Pour le révoquer, retire la ligne de USER_TOKENS.');

# Stratégie Globale d'Authentification, Sécurité et Récupération — NuxiPro

Ce document formalise l'architecture, la cinématique de sécurité et les procédures de récupération retenues pour l'authentification native sur **NuxiPro**. L'approche repose sur un triptyque strict (**Magic Link + TOTP + Recovery Codes / Passkeys**), guidée par une philosophie **KISS** (Keep It Simple, Stupid), un modèle de **souveraineté totale (Zéro Backdoor)** et une conformité **Zéro-RGPD** stricte sur la récupération.

## 1. Principes Directeurs et Modèle de Menace

- **Passwordless First & Root of Trust :** L'authentification initiale repose entièrement sur le _Magic Link_ par e-mail (sans mot de passe). L'e-mail constitue la racine de confiance (Root of Trust) : si la boîte mail est compromise, le compte NuxiPro l'est également.
- **Le Double Facteur (TOTP / Passkeys) comme Barrière Infranchissable :** L'ajout du TOTP (ou des Passkeys) garantit qu'un attaquant interceptant le lien magique ne pourra pas valider la session s'il ne possède pas le second facteur.
- **Souveraineté et Responsabilité Totale (Zéro Backdoor) :** Pour garantir une sécurité maximale et refuser toute infrastructure superflue (pas de Redis, pas de base de données de transition externe, pas de support SMS), le système ne comporte aucune porte dérobée de réinitialisation automatique. L'utilisateur est souverain et pleinement responsable de la conservation de ses accès et de ses codes de secours.
- **Zéro-RGPD sur la Récupération :** Aucune collecte ni stockage de documents d'identité officiels (passeports, CNI). Seules les métadonnées internes existantes sont exploitées.

## 2. Niveaux de Sécurité & Identifiants Clés

### A. Accès Standard (Quotidien)

- **Vecteur :** Magic Link par e-mail.

- **Sécurité Anti-Bot / Anti-Spam :**
  - Invalidation immédiate du jeton (_token_) dès la première requête HTTP.
  - Durée de vie courte du jeton (5-10 minutes).
  - Redirection sur une page de confirmation intermédiaire pour bloquer la pré-lecture automatisée par les robots d'indexation des boîtes e-mail.

### B. Second Facteur & Clés d'Accès Avancées (Plugin Better Auth)

- **Passkeys :** Optionnels, utilisables en alternative directe au Magic Link pour une connexion rapide et résistante au phishing.
- **TOTP (2FA optionnel / recommandé) :** Compatible avec les applications d'authentification (Aegis, 2FAS, Bitwarden).
- **Codes de Secours (Recovery Codes) :** Générés automatiquement via Better Auth (3 à 10 codes à usage unique). Ils permettent de contourner le TOTP en cas de perte de l'appareil ou de réinitialiser l'e-mail si la boîte mail est inaccessible.
- **Identifiant Unique de Compte (`Account ID`) :** Identifiant unique immuable généré à l'inscription (ex: `usr_nuxi_9f8a2b3c`), servant de clé de vérification ultime pour la procédure de support manuelle en dernier recours.

## 3. Le Flux d'Authentification (Cinématique en 4 étapes)

1. **Demande d'accès :** L'utilisateur saisit son e-mail pour recevoir un lien de connexion magique éphémère, ou s'authentifie directement via ses Passkeys.
2. **Interception et Sas de Transition (JWT sur Hono) :**
   - L'utilisateur clique sur le lien magique, ce qui l'amène sur la route de callback du serveur Hono (`/api/auth/magic-link/verify`).
   - Better Auth valide le lien. Le système intercepte ensuite le flux : si le `twoFactorEnabled` est actif, le serveur génère un **jeton JWT temporaire (valable 3 minutes)** via `hono/jwt`.
   - Ce jeton est stocké dans un cookie `HttpOnly` sécurisé (`nuxipro_2fa_pending`) et l'utilisateur est redirigé vers `/auth/verify-2fa`.

3. **Validation du Second Facteur (TOTP ou Code de Secours) :**
   - Sur la page `/auth/verify-2fa`, l'utilisateur saisit soit son code à 6 chiffres (Aegis/Google Authenticator), soit un code de secours.
   - Si un code de secours est utilisé, il est **haché en base** et **consommé à usage unique** (immédiatement supprimé/invalidé).

4. **Création de la Session Définitive :**
   - Après validation réussie du TOTP ou du code de secours, le cookie de transition JWT est détruit, et la session définitive Better Auth est ouverte avec une redirection vers le dashboard.

## 4. Implémentation Technique (Hono + Bun)

### A. Génération du Jeton de Transition (Route de Callback Magic Link)

```
import { sign } from 'hono/jwt';
import { setCookie } from 'hono/cookie';

if (user.twoFactorEnabled) {
  const payload = {
    userId: user.id,
    pending2fa: true,
    exp: Math.floor(Date.now() / 1000) + 180, // Expiration stricte à 3 minutes
  };

  const tempToken = await sign(payload, process.env.AUTH_SECRET!);

  setCookie(c, 'nuxipro_2fa_pending', tempToken, {
    httpOnly: true,
    secure: true,
    sameSite: 'Lax',
    maxAge: 180,
    path: '/',
  });

  return c.redirect('/auth/verify-2fa');
}
```

### B. Validation et Finalisation (Route `/verify-2fa`)

```
import { verify } from 'hono/jwt';
import { getCookie, deleteCookie } from 'hono/cookie';

const tokenCookie = getCookie(c, 'nuxipro_2fa_pending');
if (!tokenCookie) {
  return c.json({ error: 'Session de vérification expirée.' }, 401);
}

try {
  const decoded = await verify(tokenCookie, process.env.AUTH_SECRET!) as { userId: string; pending2fa: boolean };
  
  // Vérification du TOTP ou du Code de Secours (qui contourne le TOTP mais nécessite impérativement le JWT valide)
  const isValid = await verifyTotpOrRecoveryCode(decoded.userId, submittedCode);
  if (!isValid) {
    return c.json({ error: 'Code invalide.' }, 400);
  }

  deleteCookie(c, 'nuxipro_2fa_pending');
  await createFinalSession(c, decoded.userId);

  return c.json({ success: true, redirectTo: '/dashboard' });
} catch (err) {
  deleteCookie(c, 'nuxipro_2fa_pending');
  return c.json({ error: 'Jeton invalide ou expiré.' }, 401);
}
```

## 5. Gestion des Parcours Spécifiques et Cas Limites

### A. Inscription & Onboarding (Enregistrement de l'Account ID)

1. L'utilisateur saisit son adresse e-mail et valide son premier Magic Link.
2. Le compte est créé dans PostgreSQL.
3. **Modale d'Onboarding Obligatoire :**
   - L'application affiche l'`Account ID` unique (ex: `usr_nuxi_9f8a2b3c`).
   - Consigne : _"Conservez cet identifiant dans votre gestionnaire de mots de passe (ex: Bitwarden). Il s'agit de votre preuve de propriété en cas de perte de votre boîte e-mail."_
   - Case à cocher : `[x] J'ai sauvegardé mon Account ID en lieu sûr`.

### B. Configuration Optionnelle (2FA & Recovery Codes)

1. Dans `/settings/account`, l'utilisateur active le 2FA (Plugin Better Auth).
2. L'application génère les **Recovery Codes**.
3. **Sensibilisation Contextuelle :** L'interface impose l'affichage d'un avertissement clair et l'obligation de sauvegarder (télécharger ou copier) les codes de secours avant de valider le processus.

### C. Modification d'E-mail Sécurisée (Self-Service)

1. Dans `/settings/account`, l'utilisateur saisit sa nouvelle adresse e-mail.
2. Un e-mail de confirmation est envoyé à la **nouvelle adresse** (Double Opt-In).
3. Un e-mail d'alerte immédiat est envoyé à l'**ancienne adresse** avec un lien d'annulation d'urgence sous 24h.
4. L'adresse n'est mise à jour en BDD qu'après validation du lien sur la nouvelle adresse.

### D. Procédure de Récupération Ultime (Support Manuel)

Si l'utilisateur a perdu l'accès à sa boîte e-mail ET à ses codes de secours / 2FA :

1. **Soumission de la demande (Formulaire de Support) :**
   L'utilisateur fournit 3 éléments d'identification :
   - Son **Account ID** (`usr_nuxi_9f8a2b3c`).
   - Son **ancienne adresse e-mail**.
   - Le **nom exact d'au moins 1 ou 2 projets / espaces de travail** créés sur son compte.

2. **Vérification Backend / Admin :**
   Exécution d'une requête de contrôle croisé dans PostgreSQL :

   ```
   SELECT u.id, u.email, p.name
   FROM "user" u
   JOIN "project" p ON p.owner_id = u.id
   WHERE u.id = 'usr_nuxi_9f8a2b3c'
     AND u.email = 'ancien@email.com';
   ```

3. **Validation & Migration :**
   - Si les 3 métadonnées concordent, l'administrateur met à jour le champ `email` vers la nouvelle adresse demandée.
   - Un Magic Link de première connexion est émis vers la nouvelle adresse.

4. **Perte Totale :** Si l'utilisateur perd l'accès à sa boîte mail, à son `Account ID` et à son application d'authentification sans avoir sauvegardé ses codes de secours, **le compte est définitivement perdu**. Conformément aux standards de sécurité stricts (NIST/FIDO), aucun mécanisme de récupération par e-mail secondaire ou SMS n'est implémenté.

## 6. Matrice de Responsabilité

| Scénario                                           | Moyen de Résolution                                      | Responsabilité                          |
| -------------------------------------------------- | -------------------------------------------------------- | --------------------------------------- |
| **Connexion quotidienne**                          | Magic Link par e-mail ou Passkeys                        | **Application**                         |
| **Piratage e-mail / Session compromise**           | 2FA TOTP + Alerte d'annulation 24h sur changement e-mail | **Application & Utilisateur**           |
| **Perte de l'appareil 2FA**                        | Recovery Codes (Plugin Better Auth)                      | **Utilisateur** (sauvegarde initiale)   |
| **Perte d'accès à la boîte e-mail**                | Recovery Codes OU Support (Account ID + Projet)          | **Utilisateur** (sauvegarde Account ID) |
| **Perte d'accès e-mail + ID perdu + Pas de codes** | _Compte irrécupérable_                                   | **Utilisateur** (perte définitive)      |

## 7. Avantages de la Stratégie

1. **Sécurité maximale :** Protection contre le piratage d'e-mail, l'interception de lien et les attaques d'ingénierie sociale.
2. **Conformité RGPD stricte :** Aucun document d'identité stocké ou manipulé.
3. **Simplicité technique (KISS) :** Repose entièrement sur le stack Hono + Bun + Better Auth + PostgreSQL sans infrastructure tierce superflue.

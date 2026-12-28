# Project memory

## Product intent & audience

- Application de gestion pour un commerce de détail tunisien (« Mon Commerce »), destinée à un gérant de boutique (caisse, stocks, personnel, rentabilité). Interface multilingue (libellés de devise adaptés à chaque langue).
- Fonctionnalités clés :
  - **« Contrôle Express (t0) »** : 6 boîtes de saisie — Stock sortie en œuvre + Stock en vitrine (regroupées avec sous-totaux), Feuille de caisse, Note de dépense, Ventes pas encore payées, Offerts/gratuit, Argent en caisse. Sous les boîtes, un **« Rapport de contrôle »** : liste ce qui manque, compare argent attendu calculé vs noté, affiche la différence, message de rentabilité avec voyant VERT/ROUGE + conseil. Ne bloque jamais si une info manque ; lignes modifiables/supprimables.
  - **« Démarrage Express »** : tableau équipe (Nom, Matin/Soir, Jour de repos) + salaire par ligne ; total des salaires automatique.
  - **« Charges fixes »** : tableau automatique des salaires ; mention « (sans F. STEG et sans SONEDE) » sur le bénéfice mensuel tant que les factures trimestrielles ne sont pas saisies.
  - **Analyse photo** : scan/analyse d'images via API Google Gemini, clé configurable dans les Paramètres.
  - **Mise à jour en cours (non terminée)** : écran de bienvenue avec verrou « 1 seul local », contrôle Vitrine & Stock T0/T1/Final, gain net journalier et bilan, sauvegarde/restauration. Fondations posées dans les données/traductions ; nouveaux écrans pas encore tous branchés à l'UI.
- Devises gérées : DT, €, $, MAD, DZD (fichier central de formatage des montants).
- Contexte métier : rentabilité journalière/mensuelle, charges F. STEG et SONEDE trimestrielles gérées à part.

## Brand personality & voice

- Ton pratique, direct et rassurant, orienté aide à la décision pour le gérant.
- Vocabulaire métier français : caisse, vitrine, sortie en œuvre, offerts/gratuit, feuille de caisse.

## Visual design & UX direction

- Icône **lunettes blanches sur fond bleu nuit** : dans l'en-tête (à côté du titre) et comme favicon/icône d'application.
- Badge « Made in Bolt » masqué.
- Boîtes de saisie numérotées/groupées, tableaux éditables, sous-totaux et totaux calculés automatiquement.
- Rapports tolérants aux données manquantes : afficher ce qui manque plutôt que bloquer.
- Voyants d'état : VERT (rentable) / ROUGE (non rentable) avec message et conseil.

## Decisions, constraints & rationale

- Framework : Vite + React ; TypeScript strict (compilation et typage doivent passer).
- Salaires centralisés : le total des charges fixes découle du tableau par employé (une seule source de vérité).
- Factures trimestrielles (F. STEG, SONEDE) exclues du bénéfice mensuel tant que non saisies — mention explicite affichée.
- Formatage des montants centralisé dans un module dédié (5 devises avec libellés par langue). ⚠️ Ce fichier a déjà été corrompu une fois (chaîne coupée sur le symbole `$` interprété) — attention aux caractères `$` et échappements dans les chaînes ; il a été réécrit proprement.
- Clé API Gemini embarquée comme valeur par défaut dans le code, clé personnalisée des Paramètres prioritaire si saisie. ⚠️ Caveat : clé visible côté client ; une passerelle serveur serait plus sûre pour un déploiement multi-clients (proposé, pas demandé).
- Cohérence des exports entre fichiers à surveiller (bug historique : fonction renommée cassant un import ; aussi, complétion d'un fichier consommateur de nouveaux champs — local, modules vitrine/stock, prix fournisseurs, gains — pour cohérence).

## Open questions & assumptions

- Hypothèse : « argent attendu calculé vs noté » compare le calcul théorique (caisse attendue) au montant saisi « Argent en caisse ».
- Non confirmé : gestion multi-jours/historique des contrôles t0 (semble ponctuel pour l'instant) ; la mise à jour T0/T1/Final pourrait changer cela.
- Non confirmé : persistance des données (localStorage vs backend) — à clarifier ; le mécanisme de sauvegarde/restauration prévu dans la mise à jour pourrait y répondre.
- Non tranché : migration de la clé Gemini vers un proxy serveur (recommandé pour la sécurité).
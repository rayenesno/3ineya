# Project memory

## Product intent & audience

- Application de gestion pour un commerce de détail tunisien (« Mon Commerce »), destinée à un gérant de boutique (suivi de caisse, stocks, personnel, rentabilité).
- Fonctionnalités clés :
  - **« Contrôle Express (t0) »** : 6 boîtes de saisie — Stock sortie en œuvre + Stock en vitrine (regroupées avec sous-totaux), Feuille de caisse, Note de dépense, Ventes pas encore payées, Offerts/gratuit, Argent en caisse. Sous les boîtes, un **« Rapport de contrôle »** : liste ce qui manque, compare argent attendu calculé vs noté, affiche la différence, et un message de rentabilité avec voyant VERT/ROUGE + conseil. Ne doit jamais bloquer si une info manque ; lignes modifiables/supprimables.
  - **« Démarrage Express »** : tableau équipe (Nom, Matin/Soir, Jour de repos) + salaire par ligne ; total des salaires calculé automatiquement.
  - **« Charges fixes »** : tableau automatique des salaires par employé, et mention « (sans F. STEG et sans SONEDE) » sur le bénéfice mensuel tant que les factures trimestrielles ne sont pas saisies.
  - **Analyse photo** : service de scan/analyse d'images propulsé par l'API Google Gemini, avec clé configurable dans les Paramètres.
- Contexte métier : calculs de rentabilité journalière/mensuelle, gestion des charges (F. STEG, SONEDE trimestrielles gérées à part).

## Brand personality & voice

- Ton pratique, direct et rassurant, orienté aide à la décision pour le gérant.
- Vocabulaire métier français : caisse, vitrine, sortie en œuvre, offerts/gratuit, feuille de caisse.

## Visual design & UX direction

- Identité visuelle : icône **lunettes blanches sur fond bleu nuit** — dans l'en-tête (à côté du titre) et comme favicon/icône d'application.
- Badge « Made in Bolt » masqué.
- Boîtes de saisie numérotées/groupées, tableaux éditables (lignes modifiables/supprimables), sous-totaux et totaux calculés automatiquement.
- Rapports tolérants aux données manquantes : afficher ce qui manque plutôt que bloquer.
- Voyants d'état : VERT (rentable) / ROUGE (non rentable) avec message et conseil.

## Decisions, constraints & rationale

- Framework : Vite + React ; TypeScript strict (compilation et typage doivent passer).
- Calcul des salaires centralisé : le total des charges fixes découle du tableau par employé (une seule source de vérité).
- Factures trimestrielles (F. STEG, SONEDE) exclues du bénéfice mensuel tant que non saisies — mention explicite affichée.
- Clé API Gemini embarquée comme valeur par défaut dans le code (état initial des Paramètres + service d'analyse photo), pour un fonctionnement prêt à l'emploi dès la première installation ; la clé personnalisée d'un client, si saisie dans les Paramètres, prend le dessus. ⚠️ Caveat connu : clé visible côté client dans le code publié ; une passerelle serveur serait plus sûre pour un déploiement multi-clients (proposé, pas encore demandé).
- Cohérence des exports entre fichiers à surveiller (bug historique : fonction de calcul renommée cassant un import dans l'écran de contrôle).

## Open questions & assumptions

- Hypothèse : « argent attendu calculé vs noté » compare le calcul théorique (caisse attendue) au montant saisi « Argent en caisse ».
- Non confirmé : gestion multi-jours/historique des contrôles t0 (semble ponctuel pour l'instant).
- Non confirmé : persistance des données (localStorage vs backend) — à clarifier.
- Non tranché : migration de la clé Gemini vers un proxy serveur (recommandé pour la sécurité).
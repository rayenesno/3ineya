# Project memory

## Product intent & audience

- Application de gestion pour un commerce de détail tunisien (« Mon Commerce »), destinée à un gérant de boutique (suivi de caisse, stocks, personnel, rentabilité).
- Fonctionnalités clés :
  - Écran **« Contrôle Express (t0) »** : 6 boîtes de saisie — Stock sortie en œuvre + Stock en vitrine (regroupées avec sous-totaux), Feuille de caisse, Note de dépense, Ventes pas encore payées, Offerts/gratuit, Argent en caisse. Sous les boîtes, un **« Rapport de contrôle »** : liste ce qui manque, compare argent attendu calculé vs noté, affiche la différence, et un message de rentabilité avec voyant VERT/ROUGE + conseil. Doit jamais bloquer si une info manque ; lignes modifiables/supprimables.
  - Écran **« Démarrage Express »** : tableau équipe à 3 colonnes (Nom, Matin/Soir, Jour de repos) + salaire par ligne ; total des salaires calculé automatiquement.
  - Écran **« Charges fixes »** : tableau automatique des salaires par employé (somme calculée), et mention « (sans F. STEG et sans SONEDE) » sur le bénéfice mensuel tant que les factures trimestrielles ne sont pas saisies.
- Contexte métier : calculs de rentabilité journalière/mensuelle, gestion des charges (F. STEG, SONEDE trimestrielles gérées à part).

## Brand personality & voice

- Ton pratique, direct et rassurant, orienté aide à la décision pour le gérant (ex. conseils après le voyant de rentabilité).
- Vocabulaire métier français : caisse, vitrine, sortie en œuvre, offerts/gratuit, feuille de caisse.

## Visual design & UX direction

- Identité visuelle : icône **lunettes blanches sur fond bleu nuit** — utilisée dans l'en-tête (à côté du titre) et comme favicon/icône d'application.
- Le badge « Made in Bolt » doit rester masqué.
- Composants : boîtes de saisie numérotées/groupées, tableaux éditables (lignes modifiables et supprimables), sous-totaux et totaux calculés automatiquement.
- Rapports tolérants aux données manquantes : afficher ce qui manque plutôt que bloquer.
- Voyants d'état couleur : VERT (rentable) / ROUGE (non rentable) avec message et conseil.

## Decisions, constraints & rationale

- Framework : Vite + React ; TypeScript strict (la compilation et le typage doivent passer).
- Le calcul des salaires est centralisé : le total des charges fixes découle du tableau par employé (une seule source de vérité).
- Un bug historique : une fonction de calcul avait été renommée/supprimée, cassant l'import dans l'écran de contrôle — attention à la cohérence des exports entre fichiers.
- Les factures trimestrielles (F. STEG, SONEDE) sont exclues du bénéfice mensuel tant que non saisies — mention explicite affichée.

## Open questions & assumptions

- Hypothèse : « argent attendu calculé vs noté » compare le calcul théorique (caisse attendue) au montant saisi « Argent en caisse ».
- Non confirmé : gestion multi-jours/historique des contrôles t0 (pour l'instant semble être un contrôle ponctuel).
- Non confirmé : persistance des données (localStorage vs backend) — à clarifier.
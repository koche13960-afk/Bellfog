# Bellfog

*When it rings, hide.* Jeu de survie horreur à la première personne, dans le navigateur (téléphone ou ordinateur).
Un jeu Danni IA PRODUCTION GAMING.

## Jouer à plusieurs
1. Un joueur touche **Jouer à plusieurs**, puis **Créer une partie**.
2. Il envoie le lien ou le code de 5 caractères (jusqu'à 4 joueurs).
3. Les autres ouvrent le lien et touchent **Rejoindre**. Celui qui a créé la partie doit rester en jeu.

## Jouer sur son ordinateur sans le site
Télécharger le dossier, ouvrir un terminal dedans, lancer `python -m http.server 8000`, puis ouvrir http://localhost:8000.
Double-cliquer sur index.html ne suffit pas : le navigateur bloque le chargement de la map. Il faut Internet au premier lancement.

## Crédits
Plan IGN et BD ORTHO : IGN, Licence Ouverte 2.0. Relief : Terrain Tiles (Mapzen, AWS). Sons : ElevenLabs (elevenlabs.io).
Moteur 3D : three.js (MIT). Liaison entre joueurs : PeerJS (MIT).

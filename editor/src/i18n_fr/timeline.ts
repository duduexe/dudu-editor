// French words for TimelinePanel.tsx and Preview.tsx (French language choice, round 2, 26 Nov 2026).
// Key: the English text exactly as shown on the page (whitespace collapsed). Value: the French.
export const words: Record<string, string> = {
  // Delete choice (a piece of video in the middle)
  'Delete this piece of video?': 'Supprimer ce morceau de vidéo ?',
  'Something comes after it, so deleting it alone leaves an empty gap.': 'Quelque chose vient après, donc le supprimer seul laisse un trou vide.',
  '⇤ Delete and move everything up': '⇤ Supprimer et tout rapprocher',
  '🗑 Delete only (keep the gap)': '🗑 Supprimer seulement (garder le trou)',

  // Timeline toolbar
  'Undo (Cmd+Z)': 'Annuler (Cmd+Z)',
  'Redo (Shift+Cmd+Z)': 'Rétablir (Maj+Cmd+Z)',
  '✂ Split': '✂ Couper',
  'Split at the white line (Cmd+B or S). Splits the selected item, or the video under the white line.': 'Couper à la ligne blanche (Cmd+B ou S). Coupe l’élément sélectionné, ou la vidéo sous la ligne blanche.',
  '🗑 Delete': '🗑 Supprimer',
  'Delete (Backspace)': 'Supprimer (Retour arrière)',
  '⇤ Delete + close': '⇤ Supprimer + fermer',
  'Delete and close the gap: everything after moves back (Shift+Backspace)': 'Supprimer et fermer le trou : tout ce qui suit recule (Maj+Retour arrière)',
  '⇤ Close this gap': '⇤ Fermer ce trou',
  'The white line is on an empty stretch of video: move everything after it back to close the hole': 'La ligne blanche est sur un passage vide de la vidéo : reculer tout ce qui suit pour fermer le trou',
  '⧉ Duplicate': '⧉ Dupliquer',
  'Duplicate (Cmd+D)': 'Dupliquer (Cmd+D)',
  '⬆ Front': '⬆ Devant',
  'Bring to front: the selected text, graphic or picture goes above everything (Cmd+])': 'Mettre devant : le texte, graphique ou image sélectionné passe au-dessus de tout (Cmd+])',
  '⬇ Back': '⬇ Derrière',
  'Send to back: the selected text, graphic or picture goes just above your video, under the other graphics (Cmd+[)': 'Mettre derrière : le texte, graphique ou image sélectionné passe juste au-dessus de votre vidéo, sous les autres graphiques (Cmd+[)',
  '⎘ Copy': '⎘ Copier',
  'Copy the selected item(s) (Cmd+C)': 'Copier le ou les éléments sélectionnés (Cmd+C)',
  '📋 Paste': '📋 Coller',
  'Paste at the white line (Cmd+V)': 'Coller à la ligne blanche (Cmd+V)',
  '☐ Select': '☐ Sélection',
  'On: each click on the timeline adds an item to the selection (or removes it). Then style or drag them together. (Shortcut: Cmd-click or Shift-click)': 'Activé : chaque clic sur la timeline ajoute un élément à la sélection (ou le retire). Ensuite, mettez-les en forme ou faites-les glisser ensemble. (Raccourci : Cmd-clic ou Maj-clic)',
  '✨ Ask Claude': '✨ Demander à Claude',
  'Ask Claude for a new or changed animation at the white line (or for the selected one)': 'Demander à Claude une animation nouvelle ou modifiée à la ligne blanche (ou pour celle sélectionnée)',
  'Requests': 'Demandes',
  'Your requests to Claude': 'Vos demandes à Claude',
  'Claude is working on these': 'Claude y travaille',
  'Waiting for your Claude Project chat or Claude Code Desktop': 'En attente de votre chat de Projet Claude ou de Claude Code Desktop',
  'Waiting for the Code tab of the Claude desktop app': 'En attente de l’onglet Code de l’app Claude pour ordinateur',
  'In your list, not sent yet': 'Dans votre liste, pas encore envoyé',
  'Save the finished video (and its cover) for Instagram or TikTok': 'Enregistrer la vidéo finie (et sa couverture) pour Instagram ou TikTok',

  // Ask Claude window tabs
  '✨ Change this video': '✨ Modifier cette vidéo',
  '💡 Share a learning': '💡 Partager un apprentissage',
  '🛠 Ask for an editor change': '🛠 Demander à l’ingénieur du studio',

  // Snap and zoom
  'Snap': 'Aimant',
  'Items snap to the white line and to other items’ edges. Hold Alt to drag freely.': 'Les éléments s’aimantent à la ligne blanche et aux bords des autres éléments. Maintenez Alt pour glisser librement.',
  "Items snap to the white line and to other items' edges. Hold Alt to drag freely.": 'Les éléments s’aimantent à la ligne blanche et aux bords des autres éléments. Maintenez Alt pour glisser librement.',
  'Show the whole video': 'Afficher toute la vidéo',
  'Fit': 'Ajuster',

  // Timeline rows and requests on it
  'Drag items from the left panel onto a layer below': 'Faites glisser des éléments du panneau de gauche sur un calque ci-dessous',
  '✨ Claude is working…': '✨ Claude travaille…',
  '✨ next': '✨ suivante',
  '✎ in your list': '✎ dans votre liste',
  '✨ for the chat': '✨ pour le chat',
  'Show this layer': 'Afficher ce calque',
  'Hide this layer': 'Masquer ce calque',
  'Unmute': 'Réactiver le son',
  'Mute': 'Couper le son',
  'Remove this empty layer': 'Retirer ce calque vide',

  // Layer names (Video, Captions, Text, Lights, Filters, Zooms, Voice effects, Effects, Sound FX, Music, Graphics are in other lists)
  'Over my video': 'Sur ma vidéo',
  'Clip sound': 'Son du clip',
  'AI animations': 'Animations IA',
  'Screen transitions': 'Transitions d’écran',

  // Messages
  'Pick two or more items first (Cmd-click them on the timeline), then press Cmd+G to group them.': 'Choisissez d’abord au moins deux éléments (Cmd-clic sur la timeline), puis appuyez sur Cmd+G pour les grouper.',
  'Adding the pasted video…': 'Ajout de la vidéo collée…',
  'Adding the pasted picture…': 'Ajout de l’image collée…',
  'Nothing to paste here: copy a picture (or an item on the timeline) first.': 'Rien à coller ici : copiez d’abord une image (ou un élément de la timeline).',

  // Preview
  'This change is not valid yet, the preview shows the last good version.': 'Ce changement n’est pas encore valide, l’aperçu montre la dernière bonne version.',
  'Back 1 second': 'Reculer d’une seconde',
  'Play / pause (space)': 'Lecture / pause (espace)',
  'Forward 1 second': 'Avancer d’une seconde',
  'Zoom on the video': 'Zoom sur la vidéo',
  'Zoom in on the video to see it from closer. You can also pinch on the trackpad, or hold Cmd and scroll, over the video. Nothing changes in the export.': 'Zoomez sur la vidéo pour la voir de plus près. Vous pouvez aussi pincer sur le trackpad, ou maintenir Cmd et faire défiler, au-dessus de la vidéo. Rien ne change dans l’export.',
  'Back to the whole video': 'Revenir à toute la vidéo',
  'Whole video': 'Toute la vidéo',
  'Safe zones': 'Zones sûres',
  'A guide only (never exported): shows where the app’s buttons and texts cover the video': 'Un simple guide (jamais exporté) : montre où les boutons et textes de l’app couvrent la vidéo',
  "A guide only (never exported): shows where the app's buttons and texts cover the video": 'Un simple guide (jamais exporté) : montre où les boutons et textes de l’app couvrent la vidéo',
  'Which app’s safe zones to show (captions you have not moved by hand stay above this app’s bottom zone)': 'Les zones sûres de quelle app afficher (les sous-titres que vous n’avez pas déplacés à la main restent au-dessus de la zone du bas de cette app)',
  "Which app's safe zones to show (captions you have not moved by hand stay above this app's bottom zone)": 'Les zones sûres de quelle app afficher (les sous-titres que vous n’avez pas déplacés à la main restent au-dessus de la zone du bas de cette app)',

  // On the video (menu, handles, hints)
  'Copy (then Paste at the white line)': 'Copier (puis Coller à la ligne blanche)',
  'Bring to front': 'Mettre devant',
  'Send to back': 'Mettre derrière',
  'Drag to move:': 'Glisser pour déplacer :',
  'All captions': 'Tous les sous-titres',
  'This caption only': 'Ce sous-titre seulement',
  'Rotate': 'Tourner',
  'Drag to move this light': 'Glisser pour déplacer cette lumière',
  'Drag onto your face: the zoom goes towards this point': 'Glissez sur votre visage : le zoom va vers ce point',
  'Drag to change the size of the mask': 'Glisser pour changer la taille du masque',
  'Drag to turn the mask': 'Glisser pour tourner le masque',
  'Drag to move the mask': 'Glisser pour déplacer le masque',
  'Draw around what you want to keep: press, drag all the way round, release. Draw again to add another area.': 'Dessinez autour de ce que vous voulez garder : appuyez, faites tout le tour, relâchez. Dessinez à nouveau pour ajouter une autre zone.',
  'Move the white line over this item to drag it on the video.': 'Placez la ligne blanche sur cet élément pour le faire glisser sur la vidéo.',
  // Beats of the music (montage on the beat, 30 Nov 2026)
  'Find the beats of this music: marks show under it (bigger at the start of each bar, pink on drops) and items snap to them': 'Trouver les temps de cette musique : des repères s’affichent dessous (plus grands au début de chaque mesure, roses aux montées) et les éléments s’y aimantent',
  'The beat finder could not read the music:': 'Le détecteur de rythme n’a pas pu lire la musique :',
  'No music found on the timeline.': 'Aucune musique trouvée sur la timeline.',
};

export const patterns: [RegExp, string][] = [
  // Toolbar and layers with a number
  [/^☑ Selecting \((\d+)\)$/, '☑ Sélection ($1)'],
  [/^Over my video (\d+)$/, 'Sur ma vidéo $1'],
  [/^Video (\d+)$/, 'Vidéo $1'],
  [/^Captions (\d+)$/, 'Sous-titres $1'],
  [/^Text (\d+)$/, 'Texte $1'],
  [/^Lights (\d+)$/, 'Lumières $1'],
  [/^Filters (\d+)$/, 'Filtres $1'],
  [/^Zooms (\d+)$/, 'Zooms $1'],
  [/^Voice effects (\d+)$/, 'Effets de voix $1'],
  [/^Effects (\d+)$/, 'Effets $1'],
  [/^Sound FX (\d+)$/, 'Effets sonores $1'],
  [/^Music (\d+)$/, 'Musique $1'],
  [/^Clip sound (\d+)$/, 'Son du clip $1'],
  [/^AI animations (\d+)$/, 'Animations IA $1'],
  [/^Screen transitions (\d+)$/, 'Transitions d’écran $1'],
  [/^Graphics (\d+)$/, 'Graphiques $1'],
  [/^Selected captions \((\d+)\)$/, 'Sous-titres sélectionnés ($1)'],

  // Messages
  [/^Ungrouped (\d+) items\.$/, '$1 éléments dégroupés.'],
  [/^Grouped (\d+) items\. Click one and they all move together\. Cmd\+G again to ungroup\.$/, '$1 éléments groupés. Cliquez sur l’un d’eux et ils bougent tous ensemble. Cmd+G à nouveau pour dégrouper.'],
  [/^Copied 1 item\. Move the white line and press Paste \(Cmd\+V\)\.$/, '1 élément copié. Déplacez la ligne blanche et appuyez sur Coller (Cmd+V).'],
  [/^Copied (\d+) items\. Move the white line and press Paste \(Cmd\+V\)\.$/, '$1 éléments copiés. Déplacez la ligne blanche et appuyez sur Coller (Cmd+V).'],
  [/^Pasted (.+) over the video at the white line\. Drag it or its corners to place it\. It is also in My media\.$/, '$1 collé sur la vidéo à la ligne blanche. Faites-le glisser, ou tirez ses coins, pour le placer. Il est aussi dans Mes médias.'],
  [/^Could not paste the picture: (.*)$/, 'Impossible de coller l’image : $1'],
  [/^Could not add it: (.*)$/, 'Impossible de l’ajouter : $1'],
];

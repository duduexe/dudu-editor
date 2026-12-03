// French words for the cover block (Cover tab, Ask Claude's three choices, Make my cover with AI), added to the
// public copy by make_public_editor.mjs (1 Dec 2026). Words in the other lists win over these ones.
// Key: the English text exactly as shown on the page (whitespace collapsed). Value: the French.

export const words: Record<string, string> = {
  // Cover tab, before the block is added
  'The cover goes in a block in front of 0:00 on your timeline. It is not part of the video: when you export, it is saved as your cover picture. You edit it right there, like any moment of your video.':
    'La couverture se place dans un bloc avant 0:00 sur votre timeline. Elle ne fait pas partie de la vidéo : à l’export, elle est enregistrée comme image de couverture. Vous la modifiez directement là, comme n’importe quel moment de votre vidéo.',
  'Add the cover to my timeline': 'Ajouter la couverture à ma timeline',
  'It starts from': 'Elle part de',
  'your current cover picture': 'votre image de couverture actuelle',
  ', with your title and subtitle copied from the video.': ', avec votre titre et votre sous-titre copiés depuis la vidéo.',
  'Moment of the video': 'Moment de la vidéo',

  // Cover tab, with the block
  'The cover is the block in front of 0:00 on your timeline. Click its layers to move, resize or change them, like in the video.':
    'La couverture est le bloc avant 0:00 sur votre timeline. Cliquez sur ses calques pour les déplacer, les redimensionner ou les modifier, comme dans la vidéo.',
  'Show the cover': 'Afficher la couverture',
  'Download the cover': 'Télécharger la couverture',
  '1. Title and subtitle': '1. Titre et sous-titre',
  'Copied from the first seconds of your video. Change the words in the right panel.': 'Copiés depuis les premières secondes de votre vidéo. Modifiez les mots dans le panneau de droite.',
  'Your video has no title in its first seconds: add text from the Text tab, in the cover block.': 'Votre vidéo n’a pas de titre dans ses premières secondes : ajoutez un texte depuis l’onglet Texte, dans le bloc de couverture.',
  'Copy the title from the video again': 'Recopier le titre depuis la vidéo',
  '2. Main picture': '2. Image principale',
  'Now:': 'Actuellement :',
  'your picture': 'votre image',
  'Use this moment (': 'Utiliser ce moment (',
  'Upload a picture': 'Importer une image',
  'Use my old cover picture': 'Utiliser mon ancienne image de couverture',
  'Or click here and paste a picture (Cmd+V)': 'Ou cliquez ici et collez une image (Cmd+V)',
  '3. Background': '3. Arrière-plan',
  'Remove my background': 'Retirer mon arrière-plan',
  'Your own background is behind you.': 'Votre propre arrière-plan est derrière vous.',
  'Your usual cover background (from your preferences) is behind you. Upload or paste another one to change it.':
    'Votre arrière-plan de couverture habituel (selon vos préférences) est derrière vous. Importez-en ou collez-en un autre pour le changer.',
  'Upload a background': 'Importer un arrière-plan',
  'Use my usual background': 'Utiliser mon arrière-plan habituel',
  'Or click here and paste a background (Cmd+V)': 'Ou cliquez ici et collez un arrière-plan (Cmd+V)',
  'The background of the main picture stays. Tick to cut yourself out (the Mac’s own AI, free).': 'L’arrière-plan de l’image principale reste. Cochez pour vous détourer (l’IA du Mac, gratuite).',
  "The background of the main picture stays. Tick to cut yourself out (the Mac's own AI, free).": 'L’arrière-plan de l’image principale reste. Cochez pour vous détourer (l’IA du Mac, gratuite).',
  '4. Line around you': '4. Contour autour de vous',
  'Draw a line around my silhouette': 'Tracer un contour autour de ma silhouette',
  '5. Anything else': '5. Autre chose',
  'Put the white line on the cover block, press Ask Claude and write what to change.': 'Placez la ligne blanche sur le bloc de couverture, appuyez sur Demander à Claude et écrivez ce qu’il faut changer.',
  'Take the cover block off the timeline': 'Retirer le bloc de couverture de la timeline',
  '(Undo brings it back).': '(Annuler le remet).',

  // Cover tab, working and errors
  'Adding the cover to your timeline…': 'Ajout de la couverture à votre timeline…',
  'Making the cover picture…': 'Création de l’image de couverture…',
  'Taking that moment of the video…': 'Capture de ce moment de la vidéo…',
  'Adding your picture…': 'Ajout de votre image…',
  'Adding your old cover picture…': 'Ajout de votre ancienne image de couverture…',
  'Adding the background…': 'Ajout de l’arrière-plan…',
  'Cutting you out of the picture (about 15 seconds the first time)…': 'Détourage de votre silhouette (environ 15 secondes la première fois)…',
  'No background yet: upload or paste one.': 'Pas encore d’arrière-plan : importez-en ou collez-en un.',
  'Add your video first, or upload a picture below.': 'Ajoutez d’abord votre vidéo, ou importez une image ci-dessous.',
  'This video has no footage yet. Upload a picture instead.': 'Cette vidéo n’a pas encore d’images filmées. Importez plutôt une image.',
  'No person found in this picture.': 'Aucune personne trouvée sur cette image.',
  'The picture is no longer in the editor.': 'L’image n’est plus dans l’éditeur.',
  'There is no cover block yet.': 'Il n’y a pas encore de bloc de couverture.',

  // Timeline and right panel
  'The cover: not part of the video. Saved as your cover picture when you export.': 'La couverture : elle ne fait pas partie de la vidéo. Enregistrée comme image de couverture à l’export.',
  'Line around it': 'Contour',

  // Ask Claude: three choices
  'Selected element': 'Sélection',
  '(s)': '',
  'Cover picture': 'Image de couverture',
  'Change what is selected on the timeline (all of it when several are selected)': 'Modifier ce qui est sélectionné sur la timeline (tout, si plusieurs éléments sont sélectionnés)',
  'Select one or more things on the timeline first': 'Sélectionnez d’abord un ou plusieurs éléments sur la timeline',
  'Anything else: cuts, captions, sounds, zooms, timing, a new animation...': 'Tout le reste : coupes, sous-titres, sons, zooms, timing, une nouvelle animation...',
  'The cover block in front of 0:00 (not part of the video)': 'Le bloc de couverture avant 0:00 (il ne fait pas partie de la vidéo)',
  'Claude changes the cover block in front of 0:00 (title, picture, background, line around you), never the video.':
    'Claude modifie le bloc de couverture avant 0:00 (titre, image, arrière-plan, contour autour de vous), jamais la vidéo.',

  // Plan: Make my cover with AI
  'Subtitle (optional)': 'Sous-titre (facultatif)',
  'Little icon (optional)': 'Petite icône (facultatif)',
  'Other requests (optional). You can paste pictures here too (Cmd+V).': 'Autres demandes (facultatif). Vous pouvez aussi coller des images ici (Cmd+V).',
  'Or click here and paste pictures (Cmd+V)': 'Ou cliquez ici et collez des images (Cmd+V)',

  // Settings: the two main tabs as big cards (2026-12-01 17:40)
  'Your style, tools and language': 'Votre style, vos outils et votre langue',
  'How the editor works for everyone': 'Comment l’éditeur fonctionne pour tout le monde',
};

export const patterns: [RegExp, string][] = [
  // "the video at 0:01.5" (Cover tab)
  [/^the video at (\d+:\d\d(?:\.\d)?)$/, 'la vidéo à $1'],
  // Ask Claude, several selected: "Selected element" + "s (3)"
  [/^s \((\d+)\)$/, ' ($1)'],
];

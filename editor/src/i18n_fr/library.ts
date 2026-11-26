// French words for LibraryFull.tsx (French language choice, round 2, 26 Nov 2026).
// Key: the English text exactly as shown on the page (whitespace collapsed). Value: the French.
// Already in build.ts (not repeated here): 'Stop', 'Listen', '📚 Library', 'Search: phone, glitch, whoosh, paper…',
// and the patterns “…” added to your text, “…” copied: click in a box and paste it, Source: ….
// The names, descriptions and section titles of the items come from ANIMATION_LIBRARY.md and stay as they are.
export const words: Record<string, string> = {
  // Cards
  'Preview coming': 'Aperçu bientôt disponible',

  // Top bar
  'items': 'éléments',
  'Search: phone, glitch, zoom, paper…': 'Rechercher : téléphone, glitch, zoom, papier…',
  'Press + on a card to add it to your request (as many as you like), or click a card to see it first.': 'Appuyez sur + sur une carte pour l’ajouter à votre demande (autant que vous voulez), ou cliquez sur une carte pour la voir d’abord.',
  'Click a card to see when to use it, its prompt and its source.': 'Cliquez sur une carte pour voir quand l’utiliser, son prompt et sa source.',
  'Back to the small library panel': 'Revenir au petit panneau de la bibliothèque',
  '⤡ Smaller': '⤡ Réduire',
  'Close the library': 'Fermer la bibliothèque',

  // Sections (phones on the shared site)
  'Choose a section to see its elements.': 'Choisissez une section pour voir ses éléments.',
  '← All sections': '← Toutes les sections',
  'Next:': 'Suivant :',

  // Details panel
  'Close the details (Esc)': 'Fermer les détails (Échap)',
  'What it does': 'Ce que ça fait',
  'Best used when…': 'Idéal quand…',
  'Prompt to make it from scratch': 'Prompt pour le refaire de zéro',
  '✓ Copied': '✓ Copié',
  'Copy': 'Copier',
  'Source': 'Source',
  'Type:': 'Type :',
  'Put the name in the box you typed in last': 'Mettre le nom dans la dernière zone où vous avez écrit',
};
export const patterns: [RegExp, string][] = [
  [/^“(.+)” added to your request$/, '« $1 » ajouté à votre demande'],
  [/^“(.+)” is added$/, '« $1 » est ajouté'],
  [/^Add “(.+)” to your request$/, 'Ajouter « $1 » à votre demande'],
  [/^Add “(.+)” to the box you typed in last$/, 'Ajouter « $1 » à la dernière zone où vous avez écrit'],
  [/^Add “(.+)” to my request$/, 'Ajouter « $1 » à ma demande'],
  [/^Use “(.+)” in my text$/, 'Utiliser « $1 » dans mon texte'],
  [/^Details of (.+)$/, 'Détails de $1'],
  [/^Next: (.+)$/, 'Suivant : $1'],
];

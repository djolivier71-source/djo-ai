/* ORIA 3.2 — prototype : consignes artistiques intégrées (aucun prompt manuel).
   Chaque style a ses propres instructions ; chaque intensité donne des proportions CHIFFRÉES. */
'use strict';
window.ORIA_STYLES = {
  montmartre: {
    nom: 'Montmartre au crayon',
    local: 'graphite',
    style: 'Redraw this photo as a hand-drawn caricature by a Montmartre street caricaturist (Place du Tertre, Paris): graphite pencil on white drawing paper, confident expressive contour lines, fine cross-hatching, soft smudged shading, visible pencil strokes, loose sketchy unfinished edges, monochrome grey pencil only.',
    fin: 'Plain white paper background, no text, no signature, no frame. It must look like a real pencil drawing made by an artist, not a photo, not a 3D render and not a photo filter.'
  },
  aquarelle: {
    nom: 'Aquarelle humoristique',
    local: 'aquarelle',
    style: 'Turn this photo into a humorous caricature illustration: expressive black ink and charcoal linework over loose vibrant watercolor washes (warm orange and peach skin tones, splashes of blue, violet and teal), pigment bleeding, small paint splatters, textured cold-press watercolor paper with white margins.',
    fin: 'Comic, joyful, mischievous expression with a big grin. No text, no signature, no frame. It must look like a hand-painted illustration made by an artist, not a photo and not a photo filter.'
  }
};
window.ORIA_INTENSITES = {
  legere: 'LIGHT caricature: head about 1.3 times normal size, the most distinctive features (nose, chin, ears, smile, eyebrows, hairline) enlarged by about 20 percent, body slightly smaller than normal.',
  prononcee: 'STRONG caricature: big head about twice the normal size on a small body, the most distinctive features enlarged by about 50 percent, broad humorous expression.',
  extreme: 'EXTREME caricature: enormous head about three times normal size on a tiny body, wildly exaggerated distinctive features (huge nose, giant grin, big ears, oversized chin), rubbery comic proportions.'
};
window.oriaPrompt = function (styleId, intensite, preDeforme) {
  const s = window.ORIA_STYLES[styleId];
  const geo = preDeforme
    ? 'The face in the input image has ALREADY been exaggerated by a caricaturist: keep these caricature proportions and push them further, never normalize or correct the face back to realistic proportions.'
    : 'Exaggerate the distinctive features of this specific person exactly as a professional caricaturist would.';
  return [s.style, window.ORIA_INTENSITES[intensite], geo,
    'Keep the person instantly recognizable: same hairstyle and hair color, same glasses if any, same facial hair, same eye shape, same skin tone, same clothing.',
    s.fin].join(' ');
};

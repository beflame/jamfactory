/**
 * Hats catalog for Jemchik
 *
 * anchorY — where on the hat image the "contact point" is (fraction from top, 0..1)
 *           e.g. 0.65 means the brim/band is 65% down the hat image
 *
 * Per-stage data (keys 1, 2, 3):
 *   scale  — hat width as fraction of sprite width
 *   headY  — where on the sprite the hat should sit (fraction from top, 0..1)
 *            for hats: crown of the head; for glasses: eye level
 *
 * Formula: hatTop = spriteH * headY - hatH * anchorY
 */
var HATS_CATALOG = [
  { id: 'hat_chef', name: 'Chef Hat', price: 10, file: 'hat_chef.png',
    anchorY: 0.68,
    1: { scale: 0.42, headY: 0.22 },
    2: { scale: 0.38, headY: 0.16 },
    3: { scale: 0.40, headY: 0.13 } },

  { id: 'hat_cowboy', name: 'Cowboy Hat', price: 15, file: 'hat_cowboy.png',
    anchorY: 0.60,
    1: { scale: 0.52, headY: 0.22 },
    2: { scale: 0.48, headY: 0.16 },
    3: { scale: 0.50, headY: 0.13 } },

  { id: 'hat_glasses', name: 'Funny Glasses', price: 8, file: 'hat_glasses.png',
    anchorY: 0.42,
    1: { scale: 0.44, headY: 0.50 },
    2: { scale: 0.40, headY: 0.46 },
    3: { scale: 0.42, headY: 0.43 } },

  { id: 'hat_pirate', name: 'Pirate Hat', price: 20, file: 'hat_pirate.png',
    anchorY: 0.64,
    1: { scale: 0.52, headY: 0.22 },
    2: { scale: 0.48, headY: 0.16 },
    3: { scale: 0.50, headY: 0.13 } },

  { id: 'hat_santa', name: 'Santa Hat', price: 25, file: 'hat_santa.png',
    anchorY: 0.72,
    1: { scale: 0.50, headY: 0.22 },
    2: { scale: 0.46, headY: 0.16 },
    3: { scale: 0.48, headY: 0.13 } },

  { id: 'hat_tophat', name: 'Top Hat', price: 20, file: 'hat_tophat.png',
    anchorY: 0.76,
    1: { scale: 0.38, headY: 0.22 },
    2: { scale: 0.34, headY: 0.16 },
    3: { scale: 0.36, headY: 0.13 } }
];

window.HATS_CATALOG = HATS_CATALOG;

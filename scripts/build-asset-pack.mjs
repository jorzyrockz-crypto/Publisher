#!/usr/bin/env node
/**
 * Builds the asset packs this repo authors: the DepEd Classroom Corners & Charts pack and the
 * Storybook & Reading Corner kit (shipped unpacked as built-in packs), plus the Eco-Campaign & Fiesta
 * Awards kit (shipped as a `.zip` you import).
 *
 * Source art lives in `.pack-src/<id>.png` (generated, not committed). This turns each piece into
 * the two sizes anyone needs — a 400px gallery thumb and a full-size WebP — and writes the pack's
 * `manifest.json` from the table below, so the manifest cannot drift from the files:
 *
 *   public/asset-packs/storybook-reading-v1/
 *     manifest.json
 *     thumbs/<id>.webp     400px long edge, for the gallery grid
 *     full/<id>.webp       full size, cut out and trimmed for frames and stickers
 *
 * Cutouts: frames and stickers are drawn on white, so the white is flood-filled from every corner
 * (connected only — an owl's glasses or a book's pages stay white) and the result is trimmed to its
 * ink. Backdrops are kept as painted, edge to edge.
 *
 * Requires ImageMagick (`convert`) on PATH.
 *
 *   npm run pack:deped-classroom # school posters → public/asset-packs/deped-classroom-v1/
 *   npm run pack:school-welcome-pta # back-to-school, PTA and enrollment → public/asset-packs/school-welcome-pta-v1/
 *   npm run pack:eco-earth-day # clean & green school kit → public/asset-packs/eco-earth-day-v1/
 *   npm run pack:filipino-heritage # civic and heritage kit → public/asset-packs/school-filipino-heritage-v1/
 *   npm run pack:nutrition-month # healthy habits kit → public/asset-packs/school-nutrition-v1/
 *   npm run pack:early-grades # kindergarten and moving up → public/asset-packs/school-early-grades-v1/
 *   npm run pack:school-clubs-digital # journalism, clubs and ICT → public/asset-packs/school-clubs-digital-v1/
 *   npm run pack:classroom-human-actions # student and teacher actions → public/asset-packs/classroom-human-actions-v1/
 *   npm run pack:sports-actions # school sports and intramurals → public/asset-packs/school-sports-actions-v1/
 *   npm run pack:arts-actions # MAPEH, performance and visual arts → public/asset-packs/school-arts-actions-v1/
 *   npm run pack:community-actions # school service and safety → public/asset-packs/school-community-actions-v1/
 *   npm run pack:campus-actions # campus routines and student participation → public/asset-packs/school-campus-actions-v1/
 *   npm run pack:teacher-life-actions # educator, office and event service → public/asset-packs/school-teacher-life-actions-v1/
 *   npm run pack:school-stem-additions # science and robotics additions → public/asset-packs/school-stem-v1/
 *   npm run pack:drrm-clinic-additions # safety and health additions → public/asset-packs/drrm-clinic-v1/
 *   npm run pack:reading-corner # reading corner additions → public/asset-packs/reading-corner-v2/
 *   npm run pack:valentines-additions # romantic badges → public/asset-packs/school-valentines-v1/
 *   npm run pack:storybook      # built-in kit → public/asset-packs/storybook-reading-v1/
 *   npm run pack:underwater     # reef kit → public/asset-packs/champs-underwater-v1/
 *   npm run pack:cultural       # cultural kit → public/asset-packs/champs-cultural-v1/
 *   npm run pack:christmas      # christmas kit → public/asset-packs/champs-christmas-v1/
 *   npm run pack:eco            # eco kit → .pack-dist/ + public/asset-packs/eco-fiesta-v1.zip
 *   npm run pack:all            # all authored packs
 */
import { execFileSync } from 'node:child_process';
import zlib from 'node:zlib';
import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();

/** `slot` is an addition to the published schema: a hint for where a frame wants to land. */
const STORYBOOK_ASSETS = [
  {
    id: 'bg-enchanted-forest',
    label: 'Enchanted Forest Clearing',
    layer: 'backdrop',
    tags: ['forest', 'storybook', 'nature', 'cover'],
    cutout: false,
  },
  {
    id: 'bg-cozy-reading-nook',
    label: 'Cozy Reading Nook',
    layer: 'backdrop',
    tags: ['classroom', 'reading', 'nook', 'interior'],
    cutout: false,
  },
  {
    id: 'bg-starlit-night',
    label: 'Starlit Storybook Night',
    layer: 'backdrop',
    tags: ['night', 'moon', 'stars', 'bedtime'],
    cutout: false,
  },
  {
    id: 'bg-underwater',
    label: 'Under the Sea',
    layer: 'backdrop',
    tags: ['sea', 'ocean', 'water', 'fish', 'coral'],
    cutout: false,
  },
  {
    id: 'bg-snowy-village',
    label: 'Snowy Village',
    layer: 'backdrop',
    tags: ['winter', 'snow', 'holiday', 'december'],
    cutout: false,
  },
  {
    id: 'bg-sunny-hilltop',
    label: 'Sunny Hilltop Meadow',
    layer: 'backdrop',
    tags: ['meadow', 'hills', 'sky', 'spring'],
    cutout: false,
  },
  {
    id: 'bg-treehouse-library-wide',
    label: 'Treehouse Library Panorama',
    layer: 'backdrop',
    tags: ['treehouse', 'library', 'classroom', 'reading', 'nook', 'landscape', 'wide'],
    cutout: false,
  },
  {
    id: 'bg-storybook-valley-wide',
    label: 'Golden Storybook Valley (Wide)',
    layer: 'backdrop',
    tags: ['valley', 'meadow', 'hills', 'sunset', 'storybook', 'landscape', 'wide'],
    cutout: false,
  },
  {
    id: 'frame-top-canopy',
    label: 'Hanging Canopy Leaves',
    layer: 'frame',
    tags: ['leaves', 'border', 'top', 'frame'],
    cutout: true,
    slot: 'top',
    // Dense foliage: hundreds of slivers of paper between overlapping leaves, too many to seed and
    // too small to scan cleanly, and nothing in the art is white. A soft knock-out is the finish.
    knockout: 8,
  },
  {
    id: 'frame-bottom-grass',
    label: 'Grass & Wildflower Strip',
    layer: 'frame',
    tags: ['grass', 'flowers', 'border', 'bottom'],
    cutout: true,
    slot: 'bottom',
  },
  {
    id: 'frame-corner-vines',
    label: 'Corner Vines & Blossoms',
    layer: 'frame',
    tags: ['vines', 'corner', 'border', 'frame'],
    cutout: true,
    slot: 'corner',
  },
  {
    id: 'frame-side-ivy',
    label: 'Side Ivy Border',
    layer: 'frame',
    tags: ['ivy', 'side', 'border', 'frame'],
    cutout: true,
    slot: 'left',
    // The vine spirals close around long paper channels the corners cannot reach, and they move
    // whenever the art is redrawn — so this piece is scanned rather than hand-seeded.
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'frame-bunting-stars',
    label: 'Bunting & Star Garland',
    layer: 'frame',
    tags: ['bunting', 'flags', 'stars', 'top', 'party'],
    cutout: true,
    slot: 'top',
    // The swag between the string and the flags is a hole the corner flood cannot reach.
    clearSeeds: [
      [0.5, 0.14],
      [0.35, 0.2],
      [0.65, 0.2],
      [0.5, 0.3],
      [0.24, 0.3],
      [0.76, 0.3],
    ],
  },
  {
    id: 'frame-corner-oak-acorns',
    label: 'Oak Leaf & Lantern Corners',
    layer: 'frame',
    tags: ['oak', 'acorns', 'lantern', 'leaves', 'corner', 'border', 'frame', 'storybook', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // Explicit seeds clear vine curl pockets while keeping glowing brass lantern panes solid.
    fuzz: 5,
    clearSeeds: [
      [0.5, 0.5],
      [0.268, 0.042],
      [0.966, 0.267],
      [0.963, 0.378],
      [0.035, 0.38],
      [0.035, 0.62],
      [0.965, 0.62],
    ],
  },
  {
    id: 'frame-corner-wildflower-scroll',
    label: 'Wildflower & Gold Scroll Corners',
    layer: 'frame',
    tags: ['wildflowers', 'daisy', 'lavender', 'scroll', 'gold', 'corner', 'border', 'frame', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // Seed only the center and outer scroll loops so every white daisy petal stays crisp and opaque!
    fuzz: 4,
    clearSeeds: [
      [0.5, 0.5],
      [0.671, 0.022],
      [0.33, 0.023],
      [0.294, 0.025],
      [0.705, 0.025],
      [0.671, 0.978],
      [0.33, 0.977],
      [0.294, 0.975],
      [0.705, 0.975],
    ],
  },
  {
    id: 'frame-wide-storybook-ivy',
    label: 'Storybook Wood & Ivy Frame (Wide)',
    layer: 'frame',
    tags: ['storybook', 'wood', 'ivy', 'books', 'stars', 'border', 'frame', 'landscape', 'wide', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // Protect cream book pages at top corners; clear center + every ivy vine curl pocket!
    fuzz: 4,
    clearSeeds: [
      [0.5, 0.5],
      [0.335, 0.11],
      [0.163, 0.048],
      [0.255, 0.057],
      [0.74, 0.056],
      [0.031, 0.308],
      [0.023, 0.505],
      [0.032, 0.533],
      [0.07, 0.667],
      [0.977, 0.208],
      [0.968, 0.403],
      [0.964, 0.408],
      [0.931, 0.767],
      [0.189, 0.901],
      [0.143, 0.905],
      [0.887, 0.897],
      [0.338, 0.908],
      [0.312, 0.953],
      [0.601, 0.96],
    ],
  },
  {
    id: 'frame-wide-meadow-garland',
    label: 'Bluebird & Meadow Ribbon Frame (Wide)',
    layer: 'frame',
    tags: ['meadow', 'wildflowers', 'bluebird', 'ribbon', 'border', 'frame', 'landscape', 'wide', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // Tight fuzz=3 protects pale pink ribbons, white daisies/clovers, and bluebird bellies!
    fuzz: 3,
    clearSeeds: [
      [0.5, 0.5],
      [0.386, 0.071],
      [0.65, 0.075],
      [0.681, 0.119],
      [0.946, 0.282],
      [0.952, 0.336],
      [0.95, 0.638],
      [0.233, 0.862],
      [0.301, 0.889],
      [0.648, 0.944],
      [0.905, 0.939],
    ],
  },
  {
    id: 'sticker-reading-kids',
    label: 'Kids Reading Together',
    layer: 'sticker',
    tags: ['kids', 'reading', 'books', 'mascot'],
    cutout: true,
  },
  {
    // Flat-cartoon mascots, drawn in the vivid sticker style the banner redesign asked for.
    id: 'sticker-cartoon-boy-reading',
    label: 'Boy Reading on a Book Stack',
    layer: 'sticker',
    tags: ['kids', 'reading', 'books', 'cartoon', 'mascot'],
    cutout: true,
  },
  {
    id: 'sticker-cartoon-girl-reading',
    label: 'Girl Reading on a Book Stack',
    layer: 'sticker',
    tags: ['kids', 'reading', 'books', 'cartoon', 'mascot'],
    cutout: true,
  },
  {
    id: 'sticker-reading-owl',
    label: 'Reading Owl on Books',
    layer: 'sticker',
    tags: ['owl', 'books', 'clever', 'mascot'],
    cutout: true,
  },
  {
    id: 'sticker-playful-monkey',
    label: 'Playful Monkey',
    layer: 'sticker',
    tags: ['monkey', 'animal', 'leaf', 'mascot'],
    cutout: true,
  },
  {
    id: 'sticker-magic-book',
    label: 'Open Magic Book',
    layer: 'sticker',
    tags: ['book', 'magic', 'sparkles', 'story'],
    cutout: true,
  },
  {
    id: 'sticker-sun-cloud',
    label: 'Smiling Sun & Cloud',
    layer: 'sticker',
    tags: ['sun', 'cloud', 'weather', 'happy'],
    cutout: true,
  },
  {
    id: 'sticker-wooden-sign',
    label: 'Reading Corner Sign',
    layer: 'sticker',
    tags: ['sign', 'wood', 'label', 'blank'],
    cutout: true,
    // The gap between the board and the crossbar is paper in a rectangle; seeded rather than
    // scanned so the white blossoms at the base of the post stay white.
    clearSeeds: [
      [0.3, 0.33],
      [0.45, 0.35],
      [0.55, 0.37],
      [0.39, 0.3],
    ],
  },
  {
    id: 'sticker-fox-lantern',
    label: 'Storyteller Fox with Lantern',
    layer: 'sticker',
    tags: ['fox', 'lantern', 'books', 'forest', 'mascot'],
    cutout: true,
    // Clear lantern handle/wire loops and gap behind lantern while keeping cream chest/tail/flame opaque!
    fuzz: 4,
    clearSeeds: [
      [0.418, 0.429],
      [0.507, 0.405],
      [0.57, 0.608],
      [0.533, 0.69],
    ],
  },
  {
    id: 'sticker-bunny-bookworm',
    label: 'Cozy Reading Bunny',
    layer: 'sticker',
    tags: ['rabbit', 'bunny', 'glasses', 'book', 'cushion', 'mascot'],
    cutout: true,
    // Clear the gap between left ear and vest while protecting open book pages!
    fuzz: 4,
    clearSeeds: [[0.287, 0.401]],
  },
  {
    id: 'sticker-bear-storytime',
    label: 'Teddy Bear on Quilted Cushion',
    layer: 'sticker',
    tags: ['bear', 'storybook', 'cushion', 'cozy', 'mascot'],
    cutout: true,
    fuzz: 4,
  },
  {
    id: 'sticker-hedgehog-teacup',
    label: 'Hedgehog & Acorn Book Stack',
    layer: 'sticker',
    tags: ['hedgehog', 'acorn', 'teacup', 'books', 'mascot'],
    cutout: true,
    // Clear teacup handle loop while protecting cream porcelain interior!
    fuzz: 4,
    clearSeeds: [[0.949, 0.779]],
  },
  {
    id: 'sticker-castle-cloud',
    label: 'Fairytale Cloud Castle',
    layer: 'sticker',
    tags: ['castle', 'cloud', 'rainbow', 'stars', 'fantasy'],
    cutout: true,
    // Tight fuzz protects pale cloud puffs and castle stone towers!
    fuzz: 3,
  },
  {
    id: 'sticker-feather-quill-ink',
    label: 'Golden Quill & Starry Inkwell',
    layer: 'sticker',
    tags: ['quill', 'inkwell', 'scroll', 'writing', 'author'],
    cutout: true,
    fuzz: 4,
  },
  {
    id: 'sticker-mushroom-bookshop',
    label: 'Toadstool Little Library',
    layer: 'sticker',
    tags: ['mushroom', 'toadstool', 'library', 'books', 'fairy'],
    cutout: true,
    // Protect white toadstool spots and daisy petals while clearing flower stem gaps!
    fuzz: 4,
    clearSeeds: [
      [0.911, 0.755],
      [0.892, 0.787],
    ],
  },
  {
    id: 'sticker-hot-air-book-balloon',
    label: 'Storybook Hot-Air Balloon',
    layer: 'sticker',
    tags: ['balloon', 'sky', 'adventure', 'basket', 'reading'],
    cutout: true,
    // Clear all rigging rope gaps while protecting painted white stars on the balloon!
    fuzz: 4,
    clearSeeds: [
      [0.539, 0.617],
      [0.703, 0.575],
      [0.349, 0.574],
      [0.258, 0.492],
      [0.796, 0.495],
      [0.382, 0.626],
      [0.299, 0.585],
      [0.655, 0.607],
      [0.745, 0.587],
      [0.735, 0.621],
      [0.678, 0.646],
      [0.759, 0.569],
      [0.322, 0.511],
      [0.339, 0.669],
      [0.396, 0.584],
    ],
  },
  {
    id: 'sticker-treasure-chest-tales',
    label: 'Story Treasure Chest',
    layer: 'sticker',
    tags: ['treasure', 'chest', 'gems', 'scrolls', 'magic'],
    cutout: true,
    // Clear gap between scrolls while protecting glowing magic sparkles and sapphire highlights!
    fuzz: 4,
    clearSeeds: [[0.84, 0.46]],
  },
  {
    id: 'sticker-friendly-dragon-reader',
    label: 'Little Green Dragon Reading',
    layer: 'sticker',
    tags: ['dragon', 'wings', 'storybook', 'fantasy', 'mascot'],
    cutout: true,
    // Clear the enclosed gap inside the curled tail while protecting eye whites and book pages!
    fuzz: 4,
    clearSeeds: [
      [0.716, 0.875],
      [0.819, 0.866],
    ],
  },
  {
    id: 'badge-rosette',
    label: 'Rosette Award',
    layer: 'badge',
    tags: ['award', 'rosette', 'ribbon', 'prize', 'blank'],
    cutout: true,
  },
  {
    id: 'badge-star-medal',
    label: 'Star Medal',
    layer: 'badge',
    tags: ['medal', 'star', 'ribbon', 'award'],
    cutout: true,
    // The inside of the neck ribbon is open sky, not paper.
    clearSeeds: [
      [0.5, 0.18],
      [0.42, 0.26],
      [0.58, 0.26],
    ],
  },
];

/** The reading-corner forms need their own furniture: a passport, display and listening pieces. */
const CHAMPS_ASSETS = [
  {
    id: 'sticker-reading-passport',
    label: 'Reading Passport',
    layer: 'sticker',
    tags: ['passport', 'book', 'reading', 'award', 'blank'],
    cutout: true,
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'sticker-big-book-easel',
    label: 'Big Book on an Easel',
    layer: 'sticker',
    tags: ['big book', 'easel', 'display', 'story'],
    cutout: true,
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'sticker-audio-station',
    label: 'Listening Station',
    layer: 'sticker',
    tags: ['audio', 'listening', 'headphones', 'station'],
    cutout: true,
    // The cassette label is cream, not paper, so a scan that only takes near-white is safe.
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'sticker-abc-blocks',
    label: 'Alphabet Blocks',
    layer: 'sticker',
    tags: ['abc', 'blocks', 'alphabet', 'decodable'],
    cutout: true,
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'sticker-story-puppet',
    label: 'Story Puppet',
    layer: 'sticker',
    tags: ['puppet', 'props', 'drama', 'story'],
    cutout: true,
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'sticker-return-bin',
    label: 'Book Return Bin',
    layer: 'sticker',
    tags: ['return', 'bin', 'box', 'library'],
    cutout: true,
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'sticker-popup-book',
    label: 'Pop-Up Book',
    layer: 'sticker',
    tags: ['pop-up', 'tactile', 'book', 'castle', 'genre'],
    cutout: true,
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'frame-storybook-border',
    label: 'Storybook Page Border',
    layer: 'frame',
    tags: ['border', 'frame', 'storybook', 'passport', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // The centre is deliberately cream — it is the writing panel — so nothing is scanned there.
    clearSeeds: [],
  },
];

/** The eco kit: campaign backdrops on the one hand, fiesta and award pieces on the other. */
const ECO_ASSETS = [
  {
    id: 'bg-eco-hills',
    label: 'Tropical Hills & Valley',
    layer: 'backdrop',
    tags: ['eco', 'hills', 'valley', 'nature', 'campaign'],
    cutout: false,
  },
  {
    id: 'bg-fiesta-stage',
    label: 'Fiesta Night Lights',
    layer: 'backdrop',
    tags: ['fiesta', 'night', 'bokeh', 'award', 'celebration'],
    cutout: false,
  },
  {
    id: 'bg-mangrove-river',
    label: 'Mangrove River',
    layer: 'backdrop',
    tags: ['mangrove', 'river', 'water', 'eco', 'nature'],
    cutout: false,
    // The art came back with a paper margin; on a page it reads as a white frame.
    trimBorder: true,
  },
  {
    id: 'bg-fiesta-plaza-wide',
    label: 'Town Fiesta Plaza (Wide)',
    layer: 'backdrop',
    tags: ['fiesta', 'plaza', 'banderitas', 'twilight', 'filipino', 'landscape', 'wide'],
    cutout: false,
  },
  {
    id: 'bg-eco-garden-wide',
    label: 'School Eco-Garden Panorama',
    layer: 'backdrop',
    tags: ['eco', 'garden', 'school', 'plants', 'valley', 'campaign', 'landscape', 'wide'],
    cutout: false,
  },
  {
    id: 'frame-tropical-leaves',
    label: 'Tropical Leaf Corners',
    layer: 'frame',
    tags: ['tropical', 'leaves', 'corner', 'frame', 'blossom'],
    cutout: true,
    slot: 'corner',
    // Drawn as a page, so it stretches to the paper instead of sitting as a top band.
    fit: 'page',
    // The leaves cover the corners themselves, so there is no corner to flood from.
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'frame-fiesta-bunting',
    label: 'Fiesta Banderitas',
    layer: 'frame',
    tags: ['bunting', 'banderitas', 'fiesta', 'garland', 'top'],
    cutout: true,
    slot: 'top',
  },
  {
    id: 'frame-soil-sprouts',
    label: 'Soil & Seedlings Strip',
    layer: 'frame',
    tags: ['soil', 'sprouts', 'seedling', 'bottom', 'eco'],
    cutout: true,
    slot: 'bottom',
    scanPockets: { cell: 16, min: 60 },
  },
  {
    id: 'frame-corner-hibiscus-bamboo',
    label: 'Bamboo & Gumamela Corners',
    layer: 'frame',
    tags: ['bamboo', 'hibiscus', 'gumamela', 'tropical', 'eco', 'corner', 'border', 'frame', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    fuzz: 6,
    clearSeeds: [[0.5, 0.5], [0.006, 0.227]],
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'frame-corner-fiesta-kiping',
    label: 'Fiesta Kiping & Rattan Corners',
    layer: 'frame',
    tags: ['fiesta', 'kiping', 'pahiyas', 'rattan', 'filipino', 'corner', 'border', 'frame', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    fuzz: 6,
    clearSeeds: [[0.5, 0.5]],
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'frame-wide-bamboo-vines',
    label: 'Bamboo & Hibiscus Frame (Wide)',
    layer: 'frame',
    tags: ['bamboo', 'hibiscus', 'gumamela', 'tropical', 'eco', 'border', 'frame', 'landscape', 'wide', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    fuzz: 6,
    clearSeeds: [
      [0.5, 0.5],
      [0.289, 0.107],
      [0.069, 0.673],
      [0.288, 0.892],
      [0.69, 0.95],
      [0.249, 0.951],
      [0.195, 0.952],
    ],
    scanPockets: { cell: 16, min: 70 },
  },
  {
    id: 'frame-wide-fiesta-laurel',
    label: 'Fiesta Banderitas & Laurel Frame (Wide)',
    layer: 'frame',
    tags: ['fiesta', 'banderitas', 'laurel', 'award', 'rosette', 'border', 'frame', 'landscape', 'wide', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // Protect papel-picado white cutouts inside banderitas while clearing center & every laurel stem gap!
    fuzz: 4,
    clearSeeds: [
      [0.5, 0.5],
      [0.075, 0.238],
      [0.027, 0.409],
      [0.023, 0.517],
      [0.034, 0.586],
      [0.029, 0.665],
      [0.948, 0.227],
      [0.965, 0.593],
      [0.97, 0.668],
      [0.968, 0.726],
      [0.229, 0.934],
      [0.313, 0.926],
      [0.754, 0.945],
      [0.853, 0.899],
      [0.081, 0.955],
      [0.918, 0.954],
    ],
  },
  {
    id: 'sticker-planting-kids',
    label: 'Planting Together',
    layer: 'sticker',
    tags: ['kids', 'students', 'planting', 'eco', 'tree'],
    cutout: true,
    // Paper trapped between the two children, behind the seedling. Their white uniform shirts are
    // separate blobs, so seeding the middle clears the background and leaves the polo shirts alone.
    clearSeeds: [
      [0.426, 0.669],
      [0.42, 0.5],
      [0.44, 0.8],
      [0.45, 0.3],
      [0.5, 0.38],
      [0.48, 0.4],
      [0.52, 0.36],
    ],
  },
  {
    id: 'sticker-nipa-hut',
    label: 'Bahay Kubo',
    layer: 'sticker',
    tags: ['hut', 'bahay kubo', 'bamboo', 'fiesta', 'village'],
    cutout: true,
    scanPockets: { cell: 16, min: 70 },
  },
  {
    id: 'sticker-wood-plank',
    label: 'Wooden Signboard',
    layer: 'sticker',
    tags: ['plank', 'wood', 'sign', 'blank', 'label'],
    cutout: true,
  },
  {
    id: 'sticker-watering-can-sprouts',
    label: 'Painted Watering Can & Sprouts',
    layer: 'sticker',
    tags: ['watering can', 'sprouts', 'flowers', 'garden', 'eco'],
    cutout: true,
    // Clear top/side handle loops, spout brace, and pot gaps while protecting white daisy petals!
    fuzz: 4,
    clearSeeds: [
      [0.436, 0.234],
      [0.277, 0.467],
      [0.267, 0.723],
      [0.835, 0.356],
      [0.817, 0.318],
      [0.862, 0.407],
      [0.64, 0.223],
      [0.93, 0.649],
    ],
  },
  {
    id: 'sticker-earth-hands-seedling',
    label: 'Caring Hands & Green Globe',
    layer: 'sticker',
    tags: ['earth', 'globe', 'seedling', 'hands', 'eco', 'campaign'],
    cutout: true,
    // Clear stem gaps while protecting white plumeria blossoms and ocean cloud swirls!
    fuzz: 4,
    clearSeeds: [
      [0.548, 0.354],
      [0.583, 0.378],
      [0.632, 0.406],
    ],
  },
  {
    id: 'sticker-solar-windmill-hill',
    label: 'Green Energy Windmill & Solar Hill',
    layer: 'sticker',
    tags: ['windmill', 'solar', 'sun', 'clean energy', 'eco'],
    cutout: true,
    fuzz: 4,
    clearSeeds: [[0.13, 0.776]],
  },
  {
    id: 'sticker-woven-recycle-basket',
    label: 'Rattan Garden Harvest Basket',
    layer: 'sticker',
    tags: ['basket', 'rattan', 'vegetables', 'harvest', 'eco'],
    cutout: true,
    // Clear arch under rattan handle while protecting white bok choy stems & eggplant sheen!
    fuzz: 4,
    clearSeeds: [
      [0.492, 0.093],
      [0.28, 0.174],
    ],
  },
  {
    id: 'sticker-butterfly-gumamela',
    label: 'Butterflies & Red Gumamela',
    layer: 'sticker',
    tags: ['butterfly', 'gumamela', 'hibiscus', 'pollinator', 'nature'],
    cutout: true,
    // No white petals in red/coral gumamela or yellow swallowtails — scanPockets clears every vine gap!
    fuzz: 5,
    scanPockets: { cell: 16, min: 65 },
  },
  {
    id: 'sticker-fiesta-drum-lyre',
    label: 'Festive Snare Drum & Tassels',
    layer: 'sticker',
    tags: ['drum', 'music', 'parade', 'fiesta', 'celebration'],
    cutout: true,
    // Clear treble clef loops and tassel ring gaps while protecting cream drumhead!
    fuzz: 5,
    clearSeeds: [
      [0.275, 0.145],
      [0.282, 0.148],
      [0.284, 0.054],
      [0.309, 0.141],
      [0.168, 0.468],
      [0.16, 0.552],
      [0.189, 0.546],
      [0.191, 0.609],
      [0.841, 0.482],
      [0.847, 0.572],
      [0.823, 0.621],
    ],
  },
  {
    id: 'sticker-lechon-fruit-bilao',
    label: 'Tropical Fruit Bilao Platter',
    layer: 'sticker',
    tags: ['bilao', 'mango', 'banana', 'pineapple', 'fiesta', 'harvest'],
    cutout: true,
    // Protect white peeled rambutan and lansones flesh!
    fuzz: 4,
    clearSeeds: [[0.729, 0.204]],
  },
  {
    id: 'sticker-pahiyas-kiping-chandelier',
    label: 'Colorful Kiping Leaf Chandelier',
    layer: 'sticker',
    tags: ['kiping', 'pahiyas', 'chandelier', 'fiesta', 'filipino'],
    cutout: true,
    // Rainbow kiping wafers have zero white — scanPockets clears all hanging cords and leaf gaps!
    fuzz: 5,
    scanPockets: { cell: 16, min: 60 },
  },
  {
    id: 'sticker-bamboo-trophy-cup',
    label: 'Golden Bamboo & Laurel Trophy',
    layer: 'sticker',
    tags: ['trophy', 'cup', 'bamboo', 'laurel', 'award', 'fiesta'],
    cutout: true,
    // Clear trophy handles and laurel gaps while keeping golden specular highlights solid!
    fuzz: 4,
    clearSeeds: [
      [0.253, 0.257],
      [0.747, 0.257],
      [0.886, 0.205],
      [0.817, 0.339],
      [0.868, 0.269],
      [0.427, 0.655],
      [0.13, 0.27],
      [0.178, 0.337],
      [0.113, 0.205],
      [0.873, 0.139],
    ],
  },
  {
    id: 'sticker-jeepney-festive',
    label: 'Colorful Fiesta Mini-Jeepney',
    layer: 'sticker',
    tags: ['jeepney', 'transport', 'colorful', 'fiesta', 'filipino'],
    cutout: true,
    // Clear roof banderitas rigging, side-mirror arms, and open windows while protecting chrome headlights!
    fuzz: 4,
    clearSeeds: [
      [0.591, 0.098],
      [0.369, 0.105],
      [0.238, 0.174],
      [0.305, 0.144],
      [0.347, 0.144],
      [0.222, 0.371],
      [0.727, 0.126],
      [0.7, 0.167],
      [0.771, 0.193],
      [0.835, 0.217],
      [0.946, 0.238],
      [0.362, 0.368],
      [0.447, 0.374],
      [0.291, 0.364],
      [0.859, 0.394],
      [0.479, 0.109],
      [0.906, 0.398],
      [0.719, 0.411],
      [0.812, 0.394],
      [0.528, 0.367],
      [0.825, 0.173],
      [0.873, 0.192],
      [0.596, 0.383],
      [0.269, 0.139],
      [0.915, 0.2],
      [0.774, 0.394],
      [0.544, 0.396],
    ],
  },
  {
    id: 'sticker-gold-laurel',
    label: 'Gold Laurel Frame',
    layer: 'badge',
    tags: ['laurel', 'gold', 'award', 'wreath', 'badge'],
    cutout: true,
    // The wreath is a ring: the circle inside it is background, and it is enclosed.
    clearSeeds: [
      [0.5, 0.5],
      [0.5, 0.42],
      [0.5, 0.58],
    ],
  },
];

/**
 * The built-in kit and the zip it also ships as.
 *
 * The built-in pack is one kit with two registers in it — storybook reading corners and the eco /
 * fiesta campaign pieces — because a teacher picking pieces should not have to know which drawing
 * session a backdrop came from. The same eco pieces are *also* built as a standalone `.zip`, which
 * is what you hand someone who wants a pack to copy, and what proves the import route is not a
 * second-class citizen. Both come out of one table, so the two can never disagree.
 */
/**
 * Underwater Reading Reef (`champs-underwater-v1`) — the second kit we author as a built-in pack.
 *
 * Same rule as the storybook table: the pack's manifest is generated from this list, so a piece that
 * was asked for and never drawn shows up as a missing row rather than as a dead tile in picker.
 */
const CHAMPS_UNDERWATER_ASSETS = [
  {
    id: 'bg-underwater-cove',
    label: 'Sunlit Coral Cove',
    layer: 'backdrop',
    tags: ['underwater', 'ocean', 'coral', 'sunbeam', 'cover'],
    cutout: false,
  },
  {
    id: 'bg-coral-word-wall',
    label: 'Coral Word Wall',
    layer: 'backdrop',
    tags: ['coral', 'word wall', 'vocabulary', 'ocean'],
    cutout: false,
  },
  {
    id: 'bg-sunlit-lagoon-wide',
    label: 'Sunlit Coral Lagoon (Wide)',
    layer: 'backdrop',
    tags: ['underwater', 'lagoon', 'coral', 'reef', 'ocean', 'landscape', 'wide'],
    cutout: false,
  },
  {
    id: 'bg-seabed-reading-arch-wide',
    label: 'Pearl & Seabed Cove (Wide)',
    layer: 'backdrop',
    tags: ['underwater', 'seabed', 'pearl', 'shell', 'kelp', 'cove', 'landscape', 'wide'],
    cutout: false,
  },
  {
    id: 'frame-ocean-top',
    label: 'Bubbles & Kelp Arch',
    layer: 'frame',
    tags: ['bubbles', 'kelp', 'arch', 'top', 'frame', 'ocean'],
    cutout: true,
    slot: 'top',
  },
  {
    id: 'frame-coral-bottom',
    label: 'Sandy Reef Strip',
    layer: 'frame',
    tags: ['sand', 'coral', 'shell', 'bottom', 'frame', 'reef'],
    cutout: true,
    slot: 'bottom',
  },
  {
    id: 'frame-corner-coral-shells',
    label: 'Coral & Starfish Reef Corners',
    layer: 'frame',
    tags: ['coral', 'starfish', 'shell', 'kelp', 'ocean', 'corner', 'border', 'frame', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // Seed center and every kelp ribbon twist while keeping cream conch shell highlights solid.
    fuzz: 5,
    clearSeeds: [
      [0.5, 0.5],
      [0.622, 0.041],
      [0.326, 0.055],
      [0.458, 0.047],
      [0.622, 0.959],
      [0.326, 0.945],
      [0.458, 0.953],
      [0.233, 0.106],
      [0.053, 0.294],
      [0.034, 0.304],
      [0.061, 0.342],
      [0.065, 0.355],
      [0.035, 0.376],
      [0.955, 0.427],
      [0.054, 0.438],
      [0.058, 0.516],
      [0.944, 0.587],
      [0.058, 0.6],
      [0.063, 0.679],
      [0.691, 0.959],
      [0.601, 0.969],
    ],
  },
  {
    id: 'frame-corner-pearl-kelp',
    label: 'Pearl Clamshell & Kelp Corners',
    layer: 'frame',
    tags: ['pearl', 'clamshell', 'kelp', 'sea glass', 'ocean', 'corner', 'border', 'frame', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // Seed center and outer kelp loops so iridescent pearl highlights and shells remain completely opaque!
    fuzz: 4,
    clearSeeds: [
      [0.5, 0.5],
      [0.342, 0.046],
      [0.278, 0.072],
      [0.66, 0.046],
      [0.72, 0.072],
      [0.342, 0.954],
      [0.66, 0.954],
    ],
  },
  {
    id: 'frame-wide-coral-kelp',
    label: 'Kelp & Coral Reef Frame (Wide)',
    layer: 'frame',
    tags: ['kelp', 'coral', 'starfish', 'reef', 'ocean', 'border', 'frame', 'landscape', 'wide', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // Lower fuzz protects pale sandy bottom edge while scanPockets clears every green kelp loop!
    fuzz: 4,
    clearSeeds: [[0.5, 0.5]],
    scanPockets: { cell: 16, min: 65 },
  },
  {
    id: 'frame-wide-nautical-shells',
    label: 'Nautical Rope & Seashell Frame (Wide)',
    layer: 'frame',
    tags: ['nautical', 'rope', 'seashell', 'anchor', 'ocean', 'border', 'frame', 'landscape', 'wide', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // Protect pale pastel seashell highlights while clearing rope/anchor loops and center!
    fuzz: 4,
    clearSeeds: [
      [0.5, 0.5],
      [0.965, 0.241],
      [0.035, 0.241],
    ],
  },
  {
    id: 'sticker-reading-turtle',
    label: 'Reading Sea Turtle',
    layer: 'sticker',
    tags: ['turtle', 'book', 'reading', 'ocean'],
    cutout: true,
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'sticker-book-whale',
    label: 'Book-Balancing Baby Whale',
    layer: 'sticker',
    tags: ['whale', 'books', 'sea', 'sparkle'],
    cutout: true,
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'sticker-octopus-audio',
    label: 'Underwater Audio Station',
    layer: 'sticker',
    tags: ['octopus', 'audio', 'headphones', 'listening'],
    cutout: true,
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'sticker-kids-sub',
    label: 'Reading Submarine',
    layer: 'sticker',
    tags: ['children', 'submarine', 'filipino', 'reading'],
    cutout: true,
    scanPockets: { cell: 16, min: 80 },
  },
  {
    // Id says frame, layer says sticker: it is a set of cards to write on, not an edge to hang.
    // Its white centres are left alone for exactly that reason.
    id: 'frame-bubble-cards',
    label: 'Bubble & Shell Word Cards',
    layer: 'sticker',
    tags: ['word card', 'bubble', 'shell', 'vocabulary', 'blank'],
    cutout: true,
  },
  {
    id: 'sticker-clownfish-anemone-books',
    label: 'Clownfish & Anemone Book Nook',
    layer: 'sticker',
    tags: ['clownfish', 'anemone', 'coral', 'books', 'ocean'],
    cutout: true,
    // Protect white clownfish stripes and book pages; clear coral/kelp stem gaps!
    fuzz: 4,
    clearSeeds: [
      [0.138, 0.7],
      [0.163, 0.685],
      [0.872, 0.612],
    ],
  },
  {
    id: 'sticker-seahorse-lantern',
    label: 'Glowing Pearl Seahorse',
    layer: 'sticker',
    tags: ['seahorse', 'pearl', 'lantern', 'kelp', 'ocean'],
    cutout: true,
    // Clear lantern ring & curled tail/kelp pockets while keeping glowing pearl solid!
    fuzz: 4,
    clearSeeds: [
      [0.216, 0.392],
      [0.279, 0.421],
      [0.431, 0.747],
      [0.48, 0.716],
    ],
  },
  {
    id: 'sticker-dolphin-star-splash',
    label: 'Leaping Dolphin & Bubbles',
    layer: 'sticker',
    tags: ['dolphin', 'splash', 'bubbles', 'ocean', 'mascot'],
    cutout: true,
    // Clear the open eye of the curling wave while keeping white wave foam and dolphin belly opaque!
    fuzz: 3,
    clearSeeds: [[0.516, 0.686]],
  },
  {
    id: 'sticker-crab-treasure-books',
    label: 'Hermit Crab & Sunken Book Chest',
    layer: 'sticker',
    tags: ['crab', 'treasure', 'books', 'shells', 'ocean'],
    cutout: true,
    // Clear gaps between crab legs while protecting pearls and shells!
    fuzz: 4,
    clearSeeds: [
      [0.18, 0.63],
      [0.24, 0.63],
    ],
  },
  {
    id: 'sticker-jellyfish-lamps',
    label: 'Pastel Ribbon Jellyfish Trio',
    layer: 'sticker',
    tags: ['jellyfish', 'glow', 'bubbles', 'pastel', 'ocean'],
    cutout: true,
    // Clear trapped pockets between flowing tentacles while protecting white bell highlights!
    fuzz: 3,
    clearSeeds: [
      [0.278, 0.77],
      [0.606, 0.517],
      [0.719, 0.586],
      [0.441, 0.374],
      [0.74, 0.863],
      [0.41, 0.627],
      [0.41, 0.699],
      [0.632, 0.346],
      [0.323, 0.725],
      [0.316, 0.691],
      [0.349, 0.629],
      [0.335, 0.486],
      [0.333, 0.556],
      [0.421, 0.535],
      [0.746, 0.528],
      [0.703, 0.498],
      [0.101, 0.568],
      [0.605, 0.329],
      [0.583, 0.369],
      [0.606, 0.441],
      [0.318, 0.605],
      [0.304, 0.757],
      [0.593, 0.402],
      [0.415, 0.332],
      [0.504, 0.697],
      [0.551, 0.397],
      [0.421, 0.429],
    ],
  },
  {
    id: 'sticker-manta-ray-magic',
    label: 'Starry Reef Manta Ray',
    layer: 'sticker',
    tags: ['manta ray', 'ray', 'gliding', 'coral', 'ocean'],
    cutout: true,
    fuzz: 4,
  },
  {
    id: 'sticker-pearl-clam-cushion',
    label: 'Giant Iridescent Pearl Clamshell',
    layer: 'sticker',
    tags: ['clamshell', 'pearl', 'cushion', 'treasure', 'ocean'],
    cutout: true,
    // Tight fuzz protects the luminous iridescent pearl and pale lavender shell interior!
    fuzz: 3,
  },
  {
    id: 'sticker-scuba-kid-reader',
    label: 'Snorkeling Kid with Waterproof Book',
    layer: 'sticker',
    tags: ['kid', 'snorkel', 'diver', 'reading', 'filipino', 'ocean'],
    cutout: true,
    // Clear gap inside snorkel tube/strap while protecting mask glass and eyes!
    fuzz: 4,
    clearSeeds: [[0.54, 0.34]],
  },
  {
    id: 'sticker-coral-castle-tower',
    label: 'Sand & Coral Sandcastle',
    layer: 'sticker',
    tags: ['sandcastle', 'coral', 'shells', 'starfish', 'reef'],
    cutout: true,
    // Clear coral branch gaps while protecting pale striped conch shell spires!
    fuzz: 3,
    clearSeeds: [
      [0.38, 0.25],
      [0.63, 0.25],
      [0.35, 0.42],
      [0.65, 0.42],
    ],
  },
  {
    id: 'sticker-pufferfish-magnifying',
    label: 'Curious Pufferfish Explorer',
    layer: 'sticker',
    tags: ['pufferfish', 'magnifying glass', 'explorer', 'ocean', 'mascot'],
    cutout: true,
    // Clear gap between pufferfish, magnifying glass handle, and snail while protecting lens & eye whites!
    fuzz: 4,
    clearSeeds: [
      [0.54, 0.68],
      [0.648, 0.644],
      [0.727, 0.535],
      [0.698, 0.576],
    ],
  },
  {
    id: 'badge-seashell-pearl-award',
    label: 'Pearl & Coral Seashell Award Seal',
    layer: 'badge',
    tags: ['underwater', 'ocean', 'seashell', 'pearls', 'coral', 'award', 'badge', 'blank'],
    cutout: true,
    fuzz: 5,
  },
  {
    id: 'badge-sailor-compass',
    label: 'Sailor’s Compass Rose Medallion',
    layer: 'badge',
    tags: ['underwater', 'ocean', 'compass', 'starfish', 'waves', 'reading-level', 'badge', 'blank'],
    cutout: true,
    fuzz: 5,
  },
];

/**
 * Local Cultural Motifs (`champs-cultural-v1`) — the third kit. Western Visayas materials (hablon,
 * piña, abaca, banig, salakot) rather than generic tropical clip art, because a reading corner in
 * Region VI should look like Region VI.
 */
const CHAMPS_CULTURAL_ASSETS = [
  {
    id: 'bg-cultural-nook',
    label: 'Sunlit Bahay Kubo Nook',
    layer: 'backdrop',
    tags: ['bahay kubo', 'veranda', 'banig', 'filipino', 'cover'],
    cutout: false,
  },
  {
    id: 'bg-heritage-tree',
    label: 'Heritage Tree of Knowledge',
    layer: 'backdrop',
    tags: ['narra', 'tree', 'barrio', 'word wall', 'outdoor'],
    cutout: false,
  },
  {
    id: 'bg-capiz-veranda-wide',
    label: 'Capiz & Hablon Veranda (Wide)',
    layer: 'backdrop',
    tags: ['capiz', 'hablon', 'bahay kubo', 'veranda', 'sampaguita', 'filipino', 'landscape', 'wide'],
    cutout: false,
  },
  {
    id: 'bg-acacia-plaza-wide',
    label: 'Acacia School Courtyard (Wide)',
    layer: 'backdrop',
    tags: ['acacia', 'narra', 'school', 'courtyard', 'rice terraces', 'filipino', 'landscape', 'wide'],
    cutout: false,
  },
  {
    id: 'frame-hablon-border',
    label: 'Woven Hablon Border',
    layer: 'frame',
    tags: ['hablon', 'piña', 'weave', 'border', 'frame', 'cultural'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // The weave closes a ring around the centre, so the perimeter flood cannot reach it: one seed in
    // the middle clears the writing panel and the page shows through instead of being painted white.
    clearSeeds: [[0.5, 0.5]],
  },
  {
    id: 'frame-bamboo-top',
    label: 'Bamboo & Sampaguita Arch',
    layer: 'frame',
    tags: ['bamboo', 'sampaguita', 'arch', 'top', 'frame'],
    cutout: true,
    slot: 'top',
  },
  {
    id: 'frame-corner-capiz-sampaguita',
    label: 'Capiz & Sampaguita Lattice Corners',
    layer: 'frame',
    tags: ['capiz', 'sampaguita', 'wood', 'heritage', 'filipino', 'corner', 'border', 'frame', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // Seed center and carved wood scrollwork openings while keeping every cream sampaguita petal & capiz pane opaque!
    fuzz: 4,
    clearSeeds: [
      [0.5, 0.5],
      [0.033, 0.31],
      [0.035, 0.706],
      [0.965, 0.31],
      [0.965, 0.706],
      [0.098, 0.184],
      [0.903, 0.182],
      [0.098, 0.816],
      [0.903, 0.818],
      [0.047, 0.229],
      [0.944, 0.729],
      [0.264, 0.924],
      [0.77, 0.946],
    ],
  },
  {
    id: 'frame-corner-banig-anahaaw',
    label: 'Banig & Anahaw Harvest Corners',
    layer: 'frame',
    tags: ['banig', 'anahaw', 'palay', 'hablon', 'filipino', 'corner', 'border', 'frame', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    fuzz: 6,
    clearSeeds: [[0.5, 0.5]],
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'frame-wide-hablon-weave',
    label: 'Woven Hablon & Bamboo Frame (Wide)',
    layer: 'frame',
    tags: ['hablon', 'bamboo', 'weave', 'visayas', 'filipino', 'border', 'frame', 'landscape', 'wide', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // Solid woven band: center seed clears the interior window while keeping cream diamond threads intact!
    fuzz: 5,
    clearSeeds: [[0.5, 0.5]],
  },
  {
    id: 'frame-wide-narra-sampaguita',
    label: 'Narra & Sampaguita Heritage Frame (Wide)',
    layer: 'frame',
    tags: ['narra', 'capiz', 'sampaguita', 'heritage', 'filipino', 'border', 'frame', 'landscape', 'wide', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // fuzz=3 clears outer perimeter cleanly while protecting cream sampaguita petals and capiz inlays!
    fuzz: 3,
    clearSeeds: [
      [0.5, 0.5],
      [0.006, 0.182],
      [0.01, 0.182],
      [0.004, 0.188],
      [0.012, 0.22],
      [0.988, 0.22],
      [0.012, 0.72],
      [0.988, 0.72],
    ],
  },
  {
    id: 'sticker-banig-readers',
    label: 'Kids Reading on a Banig',
    layer: 'sticker',
    tags: ['children', 'banig', 'big book', 'filipino', 'reading'],
    cutout: true,
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'sticker-reading-carabao',
    label: 'Storytelling Carabao',
    layer: 'sticker',
    tags: ['carabao', 'salakot', 'books', 'filipino'],
    cutout: true,
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'sticker-cultural-audio',
    label: 'Cultural Audio Station',
    layer: 'sticker',
    tags: ['audio', 'headphones', 'filipino', 'listening'],
    cutout: true,
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'sticker-kubo-shelf',
    label: 'Bahay Kubo Mini-Library',
    layer: 'sticker',
    tags: ['bahay kubo', 'shelf', 'books', 'library', 'filipino'],
    cutout: true,
    scanPockets: { cell: 16, min: 80 },
  },
  {
    id: 'sticker-jeepney-bookmobile',
    label: 'Heritage Bookmobile Jeepney',
    layer: 'sticker',
    tags: ['jeepney', 'bookmobile', 'books', 'library', 'filipino'],
    cutout: true,
    // Clear open cab windows, roof bamboo rack, side-mirror arms, and bamboo bumper gaps while keeping headlights solid!
    fuzz: 4,
    clearSeeds: [
      [0.624, 0.345],
      [0.697, 0.325],
      [0.95, 0.726],
      [0.09, 0.286],
      [0.423, 0.05],
      [0.307, 0.092],
      [0.364, 0.071],
      [0.254, 0.112],
    ],
  },
  {
    id: 'sticker-barong-filipiniana-readers',
    label: 'Barong & Filipiniana Young Readers',
    layer: 'sticker',
    tags: ['children', 'barong', 'filipiniana', 'reading', 'filipino'],
    cutout: true,
    // Clear the gap between the two readers above the book while protecting cream piña barong!
    fuzz: 3,
    clearSeeds: [[0.496, 0.626]],
  },
  {
    id: 'sticker-sungka-wooden-board',
    label: 'Carved Narra Sungka & Cowrie Shells',
    layer: 'sticker',
    tags: ['sungka', 'shells', 'game', 'narra', 'heritage', 'filipino'],
    cutout: true,
    fuzz: 4,
  },
  {
    id: 'sticker-banduria-guitar-duo',
    label: 'Rondalla Banduria & Ukulele',
    layer: 'sticker',
    tags: ['banduria', 'guitar', 'rondalla', 'music', 'filipino'],
    cutout: true,
    // Clear gaps between necks, ribbon tails/fringe, and treble clef loop!
    fuzz: 4,
    clearSeeds: [
      [0.407, 0.479],
      [0.585, 0.471],
      [0.454, 0.605],
      [0.084, 0.415],
      [0.09, 0.497],
      [0.081, 0.467],
      [0.11, 0.488],
      [0.089, 0.77],
    ],
  },
  {
    id: 'sticker-anahaw-fan-sampaguita',
    label: 'Woven Anahaw Fan & Sampaguita Garland',
    layer: 'sticker',
    tags: ['anahaw', 'sampaguita', 'fan', 'flowers', 'filipino'],
    cutout: true,
    // Tight fuzz=3 protects every cream-white sampaguita petal completely!
    fuzz: 3,
  },
  {
    id: 'sticker-clay-palayok-harvest',
    label: 'Terracotta Palayok & Golden Palay',
    layer: 'sticker',
    tags: ['palayok', 'palay', 'rice', 'harvest', 'filipino'],
    cutout: true,
    // Clear gap between wooden ladle and rattan ring plus palay stalk pockets!
    fuzz: 4,
    clearSeeds: [
      [0.496, 0.795],
      [0.529, 0.676],
      [0.728, 0.492],
      [0.758, 0.498],
      [0.702, 0.753],
      [0.671, 0.725],
      [0.126, 0.67],
      [0.736, 0.573],
    ],
  },
  {
    id: 'sticker-paraw-sailboat',
    label: 'Visayan Painted Paraw Sailboat',
    layer: 'sticker',
    tags: ['paraw', 'sailboat', 'hablon', 'waves', 'visayas', 'filipino'],
    cutout: true,
    // Clear rigging & bamboo outrigger triangles while protecting white ocean wave foam!
    fuzz: 3,
    clearSeeds: [
      [0.619, 0.476],
      [0.679, 0.643],
      [0.258, 0.707],
      [0.252, 0.642],
      [0.228, 0.69],
      [0.758, 0.607],
      [0.623, 0.336],
      [0.345, 0.702],
      [0.382, 0.716],
      [0.78, 0.635],
      [0.707, 0.675],
      [0.43, 0.702],
      [0.885, 0.752],
      [0.601, 0.621],
      [0.61, 0.67],
      [0.564, 0.699],
      [0.503, 0.7],
      [0.65, 0.691],
      [0.869, 0.774],
      [0.594, 0.538],
    ],
  },
  {
    id: 'sticker-tarsier-reader',
    label: 'Spectacled Tarsier on Bamboo Branch',
    layer: 'sticker',
    tags: ['tarsier', 'bamboo', 'book', 'glasses', 'visayas', 'mascot'],
    cutout: true,
    // Clear enclosed gap between right arm, bamboo branch, and leaf stem while protecting eye catchlights!
    fuzz: 4,
    clearSeeds: [[0.715, 0.697]],
  },
  {
    id: 'sticker-capiz-window-lamp',
    label: 'Narra & Capiz Heritage Lantern',
    layer: 'sticker',
    tags: ['capiz', 'narra', 'lantern', 'lamp', 'heritage', 'filipino'],
    cutout: true,
    // Clear gap under carved wooden stand legs while protecting cream sampaguita & capiz panels!
    fuzz: 3,
    clearSeeds: [
      [0.745, 0.865],
      [0.704, 0.897],
    ],
  },
  {
    id: 'sticker-sorbetes-cart',
    label: 'Colorful Dirty-Ice-Cream Cart',
    layer: 'sticker',
    tags: ['sorbetes', 'cart', 'umbrella', 'bell', 'fiesta', 'filipino'],
    cutout: true,
    // Clear bell arch, handle rails, and wooden wheel spokes while protecting cream umbrella stripes!
    fuzz: 4,
    clearSeeds: [
      [0.837, 0.383],
      [0.246, 0.448],
      [0.688, 0.432],
      [0.886, 0.856],
      [0.912, 0.822],
      [0.839, 0.863],
      [0.758, 0.437],
      [0.795, 0.842],
      [0.333, 0.445],
      [0.415, 0.926],
      [0.433, 0.886],
      [0.38, 0.943],
      [0.316, 0.895],
      [0.344, 0.928],
      [0.298, 0.857],
      [0.397, 0.442],
      [0.303, 0.437],
    ],
  },
  {
    // Word cards again: cream centres are the writing area, so no pockets are cleared.
    id: 'frame-cultural-cards',
    label: 'Abaca Fan & Leaf Word Cards',
    layer: 'sticker',
    tags: ['word card', 'abaca', 'banana leaf', 'vocabulary', 'blank'],
    cutout: true,
  },
  {
    id: 'badge-hablon-sampaguita-medallion',
    label: 'Hablon & Sampaguita Heritage Medallion',
    layer: 'badge',
    tags: ['cultural', 'hablon', 'woven', 'sampaguita', 'heritage', 'medallion', 'badge', 'blank'],
    cutout: true,
    fuzz: 36,
  },
  {
    id: 'badge-heritage-ribbon-rosette',
    label: 'Philippine Heritage Ribbon Rosette',
    layer: 'badge',
    tags: ['cultural', 'heritage', 'ribbon', 'rosette', 'red', 'blue', 'gold', 'badge', 'blank'],
    cutout: true,
    fuzz: 5,
  },
  {
    id: 'sticker-parol-capiz-miniature',
    label: 'Capiz & Crimson Parol Lantern',
    layer: 'sticker',
    tags: ['cultural', 'parol', 'capiz', 'lantern', 'filipino', 'christmas', 'heritage'],
    cutout: true,
    fuzz: 4,
  },
];

/**
 * Christmas Motifs (`champs-christmas-v1`) — the fourth built-in kit. Philippine school holiday
 * warmth (parol star lanterns, capiz glow, pine & poinsettia garlands, caroling kids, book-stack
 * Christmas tree, gift tags, and holiday wreath badge) for December classroom posters, programs,
 * certificates, and party invitations.
 */
const CHAMPS_CHRISTMAS_ASSETS = [
  {
    id: 'bg-christmas-classroom',
    label: 'Festive Parol Reading Nook',
    layer: 'backdrop',
    tags: ['christmas', 'holiday', 'parol', 'classroom', 'tree', 'reading', 'december', 'cover'],
    cutout: false,
  },
  {
    id: 'bg-starlit-parol-courtyard',
    label: 'Starlit Parol School Plaza',
    layer: 'backdrop',
    tags: ['christmas', 'parol', 'lantern', 'plaza', 'school', 'night', 'filipino', 'december'],
    cutout: false,
  },
  {
    id: 'bg-parol-classroom-wide',
    label: 'Festive Parol Stage & Classroom (Wide)',
    layer: 'backdrop',
    tags: ['christmas', 'parol', 'classroom', 'stage', 'poinsettia', 'tree', 'landscape', 'wide'],
    cutout: false,
  },
  {
    id: 'bg-pasko-courtyard-wide',
    label: 'Twilight Pasko Courtyard (Wide)',
    layer: 'backdrop',
    tags: ['christmas', 'pasko', 'parol', 'courtyard', 'capiz', 'night', 'filipino', 'landscape', 'wide'],
    cutout: false,
  },
  {
    id: 'frame-pine-poinsettia-border',
    label: 'Pine & Poinsettia Page Border',
    layer: 'frame',
    tags: ['christmas', 'poinsettia', 'pine', 'holly', 'border', 'frame', 'holiday', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // Closed ring around a white writing panel: seed the centre + scan needle pockets.
    clearSeeds: [[0.5, 0.5]],
    scanPockets: { cell: 16, min: 70 },
  },
  {
    id: 'frame-parol-garland-top',
    label: 'Parol & Pine Garland Arch',
    layer: 'frame',
    tags: ['christmas', 'parol', 'garland', 'pine', 'bows', 'arch', 'top', 'frame', 'filipino'],
    cutout: true,
    slot: 'top',
    fuzz: 6,
    // Exact seeds inside the open bamboo-ring wedges of all three parols, keeping every glowing fairy bulb solid.
    clearSeeds: [
      [0.524, 0.303],
      [0.47, 0.307],
      [0.548, 0.443],
      [0.447, 0.445],
      [0.188, 0.439],
      [0.132, 0.494],
      [0.798, 0.542],
      [0.22, 0.56],
      [0.476, 0.553],
      [0.519, 0.555],
      [0.897, 0.607],
      [0.122, 0.621],
      [0.815, 0.671],
      [0.199, 0.689],
      [0.86, 0.697],
      [0.156, 0.715],
    ],
  },
  {
    id: 'frame-snowy-gifts-bottom',
    label: 'Holiday Gifts & Pine Strip',
    layer: 'frame',
    tags: ['christmas', 'gifts', 'presents', 'candy cane', 'snow', 'bottom', 'frame', 'holiday'],
    cutout: true,
    slot: 'bottom',
    // Flood only from the top sky so the white snowbank along the bottom edge stays fluffy & solid!
    fuzz: 6,
    topOnly: true,
    clearSeeds: [
      [0.29, 0.35],
      [0.72, 0.35],
      [0.95, 0.35],
    ],
  },
  {
    id: 'frame-corner-candy-holly',
    label: 'Candy Cane & Jingle Bell Corners',
    layer: 'frame',
    tags: ['christmas', 'candy cane', 'holly', 'bells', 'corner', 'border', 'frame', 'holiday', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // Tight fuzz clears only pure #FFFFFF outside/inside the candy cane loops, keeping cream stripes opaque!
    fuzz: 3,
    clearSeeds: [
      [0.5, 0.5],
      [0.031, 0.018],
      [0.965, 0.018],
      [0.073, 0.015],
      [0.925, 0.016],
      [0.031, 0.982],
      [0.965, 0.982],
      [0.073, 0.985],
      [0.925, 0.985],
    ],
  },
  {
    id: 'frame-corner-parol-spruce',
    label: 'Parol Star & Poinsettia Corners',
    layer: 'frame',
    tags: ['christmas', 'parol', 'poinsettia', 'pine', 'filipino', 'corner', 'border', 'frame', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // Explicit seeds clear the center and ribbon loops while protecting glowing white star centers!
    fuzz: 5,
    clearSeeds: [
      [0.5, 0.5],
      [0.376, 0.038],
      [0.909, 0.337],
      [0.054, 0.556],
      [0.099, 0.646],
      [0.347, 0.963],
      [0.627, 0.967],
    ],
  },
  {
    id: 'frame-wide-evergreen-ribbon',
    label: 'Poinsettia & Gold Ribbon Frame (Wide)',
    layer: 'frame',
    tags: ['christmas', 'poinsettia', 'pine', 'holly', 'ribbon', 'border', 'frame', 'landscape', 'wide', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // Protect bright gold ribbon specular highlights completely!
    fuzz: 4,
    clearSeeds: [[0.5, 0.5]],
  },
  {
    id: 'frame-wide-parol-festoon',
    label: 'Parol & Red Ribbon Festoon Frame (Wide)',
    layer: 'frame',
    tags: ['christmas', 'parol', 'pasko', 'bells', 'ribbon', 'filipino', 'border', 'frame', 'landscape', 'wide', 'page'],
    cutout: true,
    slot: 'corner',
    fit: 'page',
    // Protect cream/white stained capiz segments inside the corner parols while clearing center & pine gaps!
    fuzz: 4,
    clearSeeds: [
      [0.5, 0.5],
      [0.07, 0.447],
    ],
  },
  {
    id: 'sticker-parol-lantern',
    label: 'Capiz Parol Star Lantern',
    layer: 'sticker',
    tags: ['christmas', 'parol', 'star', 'lantern', 'capiz', 'filipino', 'pasko'],
    cutout: true,
    fuzz: 5,
    // Exact seeds in the hanging ring, five open bamboo crescents, and every outer scallop gap,
    // leaving all cream/gold capiz panels completely opaque.
    clearSeeds: [
      [0.499, 0.023],
      [0.674, 0.234],
      [0.309, 0.239],
      [0.904, 0.252],
      [0.096, 0.251],
      [0.06, 0.312],
      [0.937, 0.315],
      [0.209, 0.421],
      [0.779, 0.427],
      [0.486, 0.561],
      [0.539, 0.099],
      [0.462, 0.099],
      [0.632, 0.111],
      [0.368, 0.11],
      [0.759, 0.149],
      [0.238, 0.148],
      [0.839, 0.194],
      [0.161, 0.194],
      [0.951, 0.396],
      [0.047, 0.396],
      [0.067, 0.462],
      [0.931, 0.462],
      [0.1, 0.516],
      [0.893, 0.519],
      [0.172, 0.574],
      [0.821, 0.577],
      [0.267, 0.62],
      [0.723, 0.623],
      [0.362, 0.646],
      [0.631, 0.648],
      [0.442, 0.659],
      [0.554, 0.659],
    ],
  },
  {
    id: 'sticker-caroling-kids',
    label: 'Caroling Students',
    layer: 'sticker',
    tags: ['christmas', 'caroling', 'children', 'students', 'singing', 'tambourine', 'filipino'],
    cutout: true,
    fuzz: 6,
    // Clear the gap between the two singers without eating into cream barong/blouse sleeves.
    clearSeeds: [
      [0.49, 0.42],
      [0.49, 0.9],
    ],
  },
  {
    id: 'sticker-christmas-tree-books',
    label: 'Storybook Christmas Tree',
    layer: 'sticker',
    tags: ['christmas', 'tree', 'books', 'star', 'gifts', 'reading', 'classroom'],
    cutout: true,
    // No interior pockets exist inside a solid book stack; skipping scanPockets preserves every
    // bright fairy light bulb and golden star highlight!
    fuzz: 6,
  },
  {
    // Blank cream centres are the writing surface, so we flood the white gaps between the three tags
    // with explicit seeds and skip pocket scanning inside the cream cards.
    id: 'sticker-holiday-gift-tags',
    label: 'Holly & Candy Cane Gift Tags',
    layer: 'sticker',
    tags: ['christmas', 'word card', 'gift tag', 'label', 'holly', 'candy cane', 'blank'],
    cutout: true,
    clearSeeds: [
      [0.34, 0.5],
      [0.66, 0.5],
      [0.34, 0.2],
      [0.66, 0.2],
      [0.34, 0.8],
      [0.66, 0.8],
    ],
  },
  {
    id: 'sticker-bibingka-puto-bumbong',
    label: 'Warm Bibingka & Puto Bumbong Platter',
    layer: 'sticker',
    tags: ['christmas', 'bibingka', 'puto bumbong', 'food', 'kakanin', 'filipino', 'pasko'],
    cutout: true,
    // Closed rattan platter border protects salted egg whites & shredded coconut completely!
    fuzz: 3,
  },
  {
    id: 'sticker-belen-nativity-lantern',
    label: 'Bamboo Belen Star Shelter',
    layer: 'sticker',
    tags: ['christmas', 'belen', 'nativity', 'parol', 'bamboo', 'filipino', 'pasko'],
    cutout: true,
    // Clear open bamboo railing & side lantern gaps while protecting cream garments and parol glow!
    fuzz: 4,
    clearSeeds: [
      [0.836, 0.532],
      [0.737, 0.593],
      [0.271, 0.598],
      [0.254, 0.581],
      [0.276, 0.631],
      [0.929, 0.73],
      [0.73, 0.632],
      [0.916, 0.72],
    ],
  },
  {
    id: 'sticker-tansan-tambourine-maracas',
    label: 'Caroling Tansan Tambourine & Maracas',
    layer: 'sticker',
    tags: ['christmas', 'tansan', 'tambourine', 'maracas', 'caroling', 'music', 'filipino'],
    cutout: true,
    // Clear tambourine ring interior & gaps between ribbons/maracas while protecting bottle caps & star folder!
    fuzz: 4,
    clearSeeds: [
      [0.289, 0.387],
      [0.541, 0.538],
      [0.406, 0.631],
      [0.098, 0.316],
      [0.201, 0.55],
      [0.358, 0.249],
    ],
  },
  {
    id: 'sticker-snowman-reader',
    label: 'Cozy Scarf Snowman Reading a Book',
    layer: 'sticker',
    tags: ['christmas', 'snowman', 'reading', 'book', 'scarf', 'winter', 'mascot'],
    cutout: true,
    // Tight fuzz=3 protects white snowman body & pages; seed clears tiny enclosed gap under right arm!
    fuzz: 3,
    clearSeeds: [[0.807, 0.728]],
  },
  {
    id: 'sticker-reindeer-book-sled',
    label: 'Cheerful Reindeer & Book Sled',
    layer: 'sticker',
    tags: ['christmas', 'reindeer', 'sled', 'sleigh', 'books', 'star', 'reading'],
    cutout: true,
    // Clear open gaps beneath wooden sleigh runners and harness!
    fuzz: 4,
    clearSeeds: [
      [0.6, 0.862],
      [0.736, 0.851],
      [0.481, 0.823],
      [0.439, 0.671],
    ],
  },
  {
    id: 'sticker-gingerbread-bahay-kubo',
    label: 'Frosted Gingerbread Bahay Kubo',
    layer: 'sticker',
    tags: ['christmas', 'gingerbread', 'bahay kubo', 'cottage', 'candy cane', 'filipino', 'pasko'],
    cutout: true,
    // Clear gaps between candy-cane stilts, porch balusters, and stair rails while protecting piped royal icing!
    fuzz: 3,
    clearSeeds: [
      [0.155, 0.48],
      [0.541, 0.725],
      [0.667, 0.709],
      [0.208, 0.773],
      [0.187, 0.702],
      [0.464, 0.722],
      [0.834, 0.685],
      [0.172, 0.832],
      [0.247, 0.701],
    ],
  },
  {
    id: 'sticker-christmas-stocking-books',
    label: 'Knit Holiday Stocking of Storybooks',
    layer: 'sticker',
    tags: ['christmas', 'stocking', 'books', 'candy cane', 'holly', 'reading', 'gift'],
    cutout: true,
    // Clear holly leaf gap while protecting candy-cane cream stripes & knit wool cuff!
    fuzz: 3,
    clearSeeds: [[0.174, 0.333]],
  },
  {
    id: 'sticker-poinsettia-candle-glow',
    label: 'Red Poinsettia & Warm Candle',
    layer: 'sticker',
    tags: ['christmas', 'poinsettia', 'candle', 'holly', 'centerpiece', 'glow', 'holiday'],
    cutout: true,
    // Clear tiny pine-needle pocket while protecting bright candle flame core!
    fuzz: 4,
    clearSeeds: [[0.132, 0.64]],
  },
  {
    id: 'sticker-festive-gift-stack',
    label: 'Ribbon-Wrapped Holiday Gift Stack',
    layer: 'sticker',
    tags: ['christmas', 'gifts', 'presents', 'ribbon', 'bells', 'boxes', 'holiday'],
    cutout: true,
    fuzz: 4,
  },
  {
    id: 'sticker-peace-dove-parol-ribbon',
    label: 'Holiday Peace Dove & Star Parol',
    layer: 'sticker',
    tags: ['christmas', 'dove', 'peace', 'parol', 'ribbon', 'star', 'filipino', 'pasko'],
    cutout: true,
    // Clear open bamboo parol ring segments and ribbon loops while protecting white dove plumage!
    fuzz: 3,
    clearSeeds: [
      [0.909, 0.675],
      [0.751, 0.546],
      [0.706, 0.674],
      [0.868, 0.547],
      [0.775, 0.769],
      [0.94, 0.573],
      [0.835, 0.772],
      [0.754, 0.422],
      [0.712, 0.366],
      [0.797, 0.479],
      [0.819, 0.479],
      [0.883, 0.296],
    ],
  },
  {
    // Cream centre disc stays opaque so award text sits cleanly over any backdrop.
    id: 'badge-christmas-wreath',
    label: 'Holiday Pine & Bell Wreath',
    layer: 'badge',
    tags: ['christmas', 'wreath', 'award', 'bells', 'holly', 'bow', 'badge', 'blank'],
    cutout: true,
  },
];

const DEPED_CLASSROOM_ASSETS = [
  { id: 'backdrop-classroom-board', label: 'Cream Classroom Bulletin Board', layer: 'backdrop', tags: ['classroom', 'bulletin-board', 'cream', 'sage', 'poster', 'chart'], cutout: false },
  { id: 'frame-desk-nameplate', label: 'Pencil & Star Nameplate Frame', layer: 'frame', tags: ['nameplate', 'desk', 'pencil', 'stars', 'border', 'frame', 'classroom'], slot: 'top', cutout: true, clearSeeds: [[0.5, 0.5]], fuzz: 5 },
  { id: 'sticker-birthday-cake', label: 'Pastel Birthday Cake & Candles', layer: 'sticker', tags: ['birthday', 'cake', 'candles', 'celebration', 'classroom'], cutout: true, fuzz: 6 },
  { id: 'sticker-party-balloons', label: 'Pastel Party Balloons', layer: 'sticker', tags: ['birthday', 'balloons', 'party', 'celebration'], cutout: true, fuzz: 6 },
  { id: 'sticker-classroom-values', label: 'Classroom Values Icons', layer: 'sticker', tags: ['classroom', 'values', 'respect', 'kindness', 'safety', 'rules'], cutout: true, fuzz: 6 },
  { id: 'sticker-child-protection', label: 'Helping Hands & Safety Shield', layer: 'sticker', tags: ['child-protection', 'safety', 'care', 'shield', 'hands', 'school'], cutout: true, fuzz: 6 },
  { id: 'sticker-vegetable-crate', label: 'Gulayan Harvest Crate', layer: 'sticker', tags: ['gulayan', 'garden', 'vegetables', 'nutrition', 'harvest', 'school'], cutout: true, fuzz: 6 },
  { id: 'sticker-emergency-go-bag', label: 'Emergency Go-Bag', layer: 'sticker', tags: ['drrm', 'safety', 'emergency', 'go-bag', 'preparedness', 'school'], cutout: true, fuzz: 6 },
  { id: 'sticker-stem-tools', label: 'STEM Discovery Tools', layer: 'sticker', tags: ['stem', 'science', 'math', 'microscope', 'gear', 'learning'], cutout: true, fuzz: 6 },
  { id: 'badge-merit-seal', label: 'Navy & Gold Merit Seal', layer: 'badge', tags: ['merit', 'award', 'laurel', 'badge', 'classroom', 'blank'], cutout: true, fuzz: 4 },
];

const SCHOOL_WELCOME_PTA_ASSETS = [
  {
    id: 'welcome-bg-classroom-portrait', label: 'Sunlit Classroom Welcome', layer: 'backdrop',
    tags: ['school-welcome-pta-v1', 'back-to-school', 'classroom', 'welcome', 'enrollment', 'portrait', 'backdrop'],
  },
  {
    id: 'welcome-bg-pta-banner-landscape', label: 'Chalkboard & Wood-Rail PTA Banner', layer: 'backdrop',
    tags: ['school-welcome-pta-v1', 'pta', 'family-engagement', 'meeting', 'chalkboard', 'landscape', 'backdrop'],
  },
  {
    id: 'welcome-frame-supplies-border', label: 'Crayons, Rulers & Notebook Border', layer: 'frame',
    tags: ['school-welcome-pta-v1', 'back-to-school', 'school-supplies', 'crayons', 'notebook', 'border', 'frame'],
    fit: 'page', cutout: true, fuzz: 6, clearSeeds: [[0.5, 0.5]],
  },
  {
    id: 'welcome-sticker-backpack', label: 'Packed Canvas School Backpack', layer: 'sticker',
    tags: ['school-welcome-pta-v1', 'back-to-school', 'backpack', 'notebooks', 'water-bottle', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'welcome-sticker-books-apple', label: 'Text-Free Textbooks, Apple & Bell', layer: 'sticker',
    tags: ['school-welcome-pta-v1', 'school-books', 'apple', 'bell', 'ruler', 'supplies', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'welcome-sticker-study-notebook', label: 'Open Study Notebook & Supplies', layer: 'sticker',
    tags: ['school-welcome-pta-v1', 'notebook', 'pencil', 'scissors', 'study', 'school-supplies', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'welcome-sticker-school-bus', label: 'Friendly Yellow School Bus', layer: 'sticker',
    tags: ['school-welcome-pta-v1', 'school-bus', 'transportation', 'back-to-school', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'welcome-sticker-schoolhouse-arch', label: 'Welcoming Schoolhouse & Pennants', layer: 'sticker',
    tags: ['school-welcome-pta-v1', 'schoolhouse', 'welcome', 'potted-plants', 'bunting', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'welcome-sticker-family-partnership', label: 'Family & Teacher Partnership', layer: 'sticker',
    tags: ['school-welcome-pta-v1', 'pta', 'family', 'teacher', 'partnership', 'open-book', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'welcome-badge-enrollment-seal', label: 'Blank Enrollment Ribbon Seal', layer: 'badge',
    tags: ['school-welcome-pta-v1', 'enrollment', 'laurel', 'ribbon', 'school', 'badge', 'blank'],
    cutout: true, fuzz: 6,
  },
];

const ECO_EARTH_DAY_ASSETS = [
  {
    id: 'eco-green-bg-sage-botanical-portrait', label: 'Sage Botanical Earth Day Backdrop', layer: 'backdrop',
    tags: ['eco-earth-day-v1', 'earth-day', 'botanical', 'eucalyptus', 'monstera', 'portrait', 'backdrop'],
  },
  {
    id: 'eco-green-bg-sunny-meadow-wide', label: 'Sunny Green Hillside Meadow', layer: 'backdrop',
    tags: ['eco-earth-day-v1', 'earth-day', 'meadow', 'hillside', 'trees', 'landscape', 'backdrop'],
  },
  {
    id: 'eco-green-frame-botanical-border', label: 'Vines, Ferns & Wildflowers Page Border', layer: 'frame',
    tags: ['eco-earth-day-v1', 'earth-day', 'botanical', 'vines', 'ferns', 'wildflowers', 'border', 'frame'],
    fit: 'page', cutout: true, fuzz: 6, clearSeeds: [[0.5, 0.5]],
  },
  {
    id: 'eco-green-sticker-earth-hands', label: 'Earth in Caring Hands', layer: 'sticker',
    tags: ['eco-earth-day-v1', 'earth-day', 'globe', 'hands', 'sprout', 'leaves', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'eco-green-sticker-recycling-bins', label: 'Three-Color Recycling Bins', layer: 'sticker',
    tags: ['eco-earth-day-v1', 'earth-day', 'recycling', 'bins', 'reuse', 'clean-and-green', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'eco-green-sticker-seedling-garden-kit', label: 'Seedling, Trowel & Watering Can', layer: 'sticker',
    tags: ['eco-earth-day-v1', 'earth-day', 'seedling', 'gardening', 'trowel', 'watering-can', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'eco-green-sticker-zero-waste-tote', label: 'Reusable Produce Tote & Bamboo Utensils', layer: 'sticker',
    tags: ['eco-earth-day-v1', 'earth-day', 'zero-waste', 'reusable', 'produce', 'tumbler', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'eco-green-sticker-renewable-energy', label: 'Wind Turbine & Solar Power', layer: 'sticker',
    tags: ['eco-earth-day-v1', 'earth-day', 'renewable-energy', 'wind', 'solar', 'sun', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'eco-green-sticker-birdhouse', label: 'Garden Birdhouse & Wildflowers', layer: 'sticker',
    tags: ['eco-earth-day-v1', 'earth-day', 'birdhouse', 'wildflowers', 'butterfly', 'habitat', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'eco-green-badge-champion-leaf-wreath', label: 'Blank Eco-Champion Leaf Wreath', layer: 'badge',
    tags: ['eco-earth-day-v1', 'earth-day', 'eco-champion', 'leaf-wreath', 'seedling', 'badge', 'blank'],
    cutout: true, fuzz: 6,
  },
];

const FILIPINO_HERITAGE_ASSETS = [
  {
    id: 'heritage-bg-ivory-weave-portrait', label: 'Ivory Banig & Hablon Parchment', layer: 'backdrop',
    tags: ['school-filipino-heritage-v1', 'buwan-ng-wika', 'heritage', 'banig', 'hablon', 'ivory', 'portrait', 'backdrop'],
  },
  {
    id: 'heritage-bg-navy-sunray-wide', label: 'Navy Heritage Stage & Golden Sun Rays', layer: 'backdrop',
    tags: ['school-filipino-heritage-v1', 'independence-day', 'heritage', 'navy', 'golden-sun', 'sampaguita', 'landscape', 'backdrop'],
  },
  {
    id: 'heritage-frame-gold-sampaguita-landscape', label: 'Gold Braided Rope & Sampaguita Certificate Frame', layer: 'frame',
    tags: ['school-filipino-heritage-v1', 'heritage', 'certificate', 'gold-rope', 'sampaguita', 'landscape', 'frame'],
    fit: 'page', cutout: true, fuzz: 5, clearSeeds: [[0.5, 0.5]],
  },
  {
    id: 'heritage-sticker-philippine-sun', label: 'Eight-Ray Sun, Three Stars & Laurel', layer: 'sticker',
    tags: ['school-filipino-heritage-v1', 'philippine-sun', 'eight-rays', 'three-stars', 'laurel', 'civic', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'heritage-sticker-flag-ribbon', label: 'Philippine Flag-Color Satin Ribbon', layer: 'sticker',
    tags: ['school-filipino-heritage-v1', 'flag-colors', 'navy', 'crimson', 'ivory', 'gold', 'ribbon', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'heritage-sticker-sampaguita-garland', label: 'Sampaguita & Glossy Leaf Garland', layer: 'sticker',
    tags: ['school-filipino-heritage-v1', 'sampaguita', 'garland', 'flowers', 'heritage', 'sticker'],
    cutout: true, fuzz: 5,
  },
  {
    id: 'heritage-sticker-bahay-kubo', label: 'Bahay Kubo & Tropical Palms', layer: 'sticker',
    tags: ['school-filipino-heritage-v1', 'bahay-kubo', 'nipa', 'bamboo', 'palms', 'heritage', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'heritage-sticker-bamboo-abaca-fan', label: 'Bamboo Stalks & Woven Abaca Fan', layer: 'sticker',
    tags: ['school-filipino-heritage-v1', 'bamboo', 'abaca', 'woven-fan', 'heritage', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'heritage-sticker-book-quill-scroll', label: 'Blank Book, Brass Quill & Parchment Scroll', layer: 'sticker',
    tags: ['school-filipino-heritage-v1', 'literature', 'national-heroes', 'book', 'quill', 'scroll', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'heritage-badge-civic-medallion', label: 'Blank Filipino Civic Heritage Medallion', layer: 'badge',
    tags: ['school-filipino-heritage-v1', 'buwan-ng-wika', 'independence-day', 'heritage', 'badge', 'blank'],
    cutout: true, fuzz: 6,
  },
];

const NUTRITION_MONTH_ASSETS = [
  {
    id: 'nutrition-bg-harvest-garden-portrait', label: 'School Harvest Garden (Portrait)', layer: 'backdrop',
    tags: ['school-nutrition-v1', 'nutrition-month', 'school-garden', 'harvest', 'vegetables', 'portrait', 'backdrop'],
  },
  {
    id: 'nutrition-bg-healthy-plate-wide', label: 'Healthy Filipino Meal Garden (Wide)', layer: 'backdrop',
    tags: ['school-nutrition-v1', 'nutrition-month', 'healthy-meal', 'filipino-food', 'vegetables', 'wide', 'backdrop'],
  },
  {
    id: 'nutrition-frame-leaf-vine-landscape', label: 'Fresh Leaf & Calamansi Blossom Frame', layer: 'frame',
    tags: ['school-nutrition-v1', 'nutrition-month', 'healthy-habits', 'leafy-vine', 'landscape', 'frame'],
    fit: 'page', cutout: true, fuzz: 5, clearSeeds: [[0.5, 0.5]],
  },
  {
    id: 'nutrition-sticker-fruit-basket', label: 'Bayong of Filipino Fruits', layer: 'sticker',
    tags: ['school-nutrition-v1', 'nutrition-month', 'fruit', 'mango', 'banana', 'papaya', 'bayong', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'nutrition-sticker-vegetable-bunch', label: 'Fresh Pechay, Kangkong & Malunggay', layer: 'sticker',
    tags: ['school-nutrition-v1', 'nutrition-month', 'vegetables', 'pechay', 'kangkong', 'malunggay', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'nutrition-sticker-healthy-plate', label: 'Balanced Filipino Meal', layer: 'sticker',
    tags: ['school-nutrition-v1', 'nutrition-month', 'balanced-meal', 'rice', 'fish', 'vegetables', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'nutrition-sticker-water-glass', label: 'Calamansi Water & Mint', layer: 'sticker',
    tags: ['school-nutrition-v1', 'nutrition-month', 'water', 'hydration', 'calamansi', 'healthy-habits', 'sticker'],
    cutout: true, fuzz: 5,
  },
  {
    id: 'nutrition-sticker-school-garden', label: 'School Vegetable Garden Bed', layer: 'sticker',
    tags: ['school-nutrition-v1', 'nutrition-month', 'school-garden', 'vegetables', 'gardening', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'nutrition-sticker-family-cooking', label: 'Wholesome Home Cooking', layer: 'sticker',
    tags: ['school-nutrition-v1', 'nutrition-month', 'home-cooking', 'vegetables', 'healthy-food', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'nutrition-badge-healthy-hero', label: 'Blank Healthy Habits Champion Medallion', layer: 'badge',
    tags: ['school-nutrition-v1', 'nutrition-month', 'healthy-habits', 'champion', 'badge', 'blank'],
    cutout: true, fuzz: 6,
  },
];

const EARLY_GRADES_ASSETS = [
  {
    id: 'early-bg-sunny-sky-portrait', label: 'Sunny Sky & Storybook Clouds (Portrait)', layer: 'backdrop',
    tags: ['school-early-grades-v1', 'kindergarten', 'early-grades', 'sunny-sky', 'clouds', 'portrait', 'backdrop'],
  },
  {
    id: 'early-bg-moving-up-meadow-wide', label: 'Moving Up Meadow Stage (Wide)', layer: 'backdrop',
    tags: ['school-early-grades-v1', 'kindergarten', 'moving-up', 'meadow', 'daisies', 'wide', 'backdrop'],
  },
  {
    id: 'early-frame-toy-block-scallop', label: 'Scalloped Toy Blocks & Balloons Frame', layer: 'frame',
    tags: ['school-early-grades-v1', 'kindergarten', 'early-grades', 'toy-blocks', 'balloons', 'portrait', 'frame'],
    fit: 'page', cutout: true, fuzz: 5, clearSeeds: [[0.5, 0.5]],
  },
  {
    id: 'early-sticker-toy-blocks', label: 'Blank Pastel Blocks & Golden Star', layer: 'sticker',
    tags: ['school-early-grades-v1', 'kindergarten', 'toy-blocks', 'blank', 'star', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'early-sticker-teddy-graduate', label: 'Teddy Bear Moving Up with Diploma', layer: 'sticker',
    tags: ['school-early-grades-v1', 'kindergarten', 'moving-up', 'graduation', 'teddy-bear', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'early-sticker-toy-train', label: 'Pastel Toy Train with Star Carriages', layer: 'sticker',
    tags: ['school-early-grades-v1', 'kindergarten', 'toy-train', 'early-learning', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'early-sticker-wax-crayons', label: 'Rainbow Wax Crayons & Cream Bow', layer: 'sticker',
    tags: ['school-early-grades-v1', 'kindergarten', 'crayons', 'art', 'early-grades', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'early-sticker-owl-books', label: 'Friendly Owl with Storybooks', layer: 'sticker',
    tags: ['school-early-grades-v1', 'kindergarten', 'owl', 'books', 'reading', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'early-sticker-puzzle-pinwheel', label: 'Puzzle Pieces & Paper Pinwheel', layer: 'sticker',
    tags: ['school-early-grades-v1', 'kindergarten', 'puzzle', 'pinwheel', 'curiosity', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'early-badge-kindergarten-rosette', label: 'Blank Kindergarten Celebration Rosette', layer: 'badge',
    tags: ['school-early-grades-v1', 'kindergarten', 'moving-up', 'rosette', 'award', 'blank', 'badge'],
    cutout: true, fuzz: 6,
  },
];

const SCHOOL_CLUBS_DIGITAL_ASSETS = [
  {
    id: 'clubs-bg-indigo-grid-portrait', label: 'Indigo Isometric Tech Grid (Portrait)', layer: 'backdrop',
    tags: ['school-clubs-digital-v1', 'technology', 'ict', 'journalism', 'clubs', 'indigo', 'portrait', 'backdrop'],
  },
  {
    id: 'clubs-bg-editorial-glass-wide', label: 'Editorial Glass Ribbons (Wide)', layer: 'backdrop',
    tags: ['school-clubs-digital-v1', 'technology', 'editorial', 'clubs', 'glass-ribbons', 'wide', 'backdrop'],
  },
  {
    id: 'clubs-frame-tech-editorial', label: 'Cyan Corner-Bracket Tech Frame', layer: 'frame',
    tags: ['school-clubs-digital-v1', 'technology', 'ict', 'editorial', 'telemetry', 'portrait', 'frame'],
    fit: 'page', cutout: true, fuzz: 5, clearSeeds: [[0.5, 0.5]],
  },
  {
    id: 'clubs-sticker-press-camera', label: 'Campus Press Camera & Blank Lanyard', layer: 'sticker',
    tags: ['school-clubs-digital-v1', 'journalism', 'campus-press', 'camera', 'press-pass', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'clubs-sticker-microphone', label: 'Studio Microphone & Sound Waves', layer: 'sticker',
    tags: ['school-clubs-digital-v1', 'debate', 'broadcasting', 'podcast', 'microphone', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'clubs-sticker-robot-mascot', label: 'Friendly ICT Club Robot', layer: 'sticker',
    tags: ['school-clubs-digital-v1', 'ict', 'robotics', 'digital-citizenship', 'robot', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'clubs-sticker-laptop-creation', label: 'Laptop, Abstract Code & Lightbulb', layer: 'sticker',
    tags: ['school-clubs-digital-v1', 'ict', 'digital-creation', 'laptop', 'technology', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'clubs-sticker-press-pen-broadsheet', label: 'Fountain Pen & Blank Campus Broadsheet', layer: 'sticker',
    tags: ['school-clubs-digital-v1', 'journalism', 'campus-paper', 'fountain-pen', 'broadsheet', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'clubs-sticker-esports-controller', label: 'Esports Controller & Neon Sparks', layer: 'sticker',
    tags: ['school-clubs-digital-v1', 'esports', 'gaming', 'technology-fair', 'controller', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'clubs-badge-tech-crest', label: 'Blank Hexagonal Tech Club Crest', layer: 'badge',
    tags: ['school-clubs-digital-v1', 'technology', 'ict', 'club-crest', 'hexagonal', 'badge', 'blank'],
    cutout: true, fuzz: 6,
  },
];

const CLASSROOM_HUMAN_ACTIONS = [
  {
    id: 'human-classroom-students-reading-together', label: 'Students Reading a Picture Book Together', layer: 'sticker',
    tags: ['classroom-human-actions-v1', 'students', 'reading', 'picture-book', 'collaboration', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'human-classroom-student-presenting', label: 'Student Presenting a Blank Cue Card', layer: 'sticker',
    tags: ['classroom-human-actions-v1', 'student', 'presentation', 'leadership', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'human-classroom-teacher-mentoring', label: 'Teacher Mentoring a Student at Their Desk', layer: 'sticker',
    tags: ['classroom-human-actions-v1', 'teacher', 'mentoring', 'writing', 'student', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'human-classroom-student-science-experiment', label: 'Student Conducting a Safe Beaker Experiment', layer: 'sticker',
    tags: ['classroom-human-actions-v1', 'student', 'science', 'experiment', 'safety-goggles', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'human-classroom-students-project-team', label: 'Students Collaborating on a Classroom Project', layer: 'sticker',
    tags: ['classroom-human-actions-v1', 'students', 'collaboration', 'project', 'teamwork', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'human-classroom-student-painting', label: 'Student Painting at a Tabletop Easel', layer: 'sticker',
    tags: ['classroom-human-actions-v1', 'student', 'painting', 'art', 'creative', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'human-classroom-graduate-celebrating', label: 'Graduate Celebrating with Cap & Diploma', layer: 'sticker',
    tags: ['classroom-human-actions-v1', 'student', 'graduation', 'moving-up', 'celebration', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'human-classroom-student-raising-hand', label: 'Student Raising a Hand to Participate', layer: 'sticker',
    tags: ['classroom-human-actions-v1', 'student', 'participation', 'classroom', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'human-classroom-inclusive-friends', label: 'Inclusive Friends Moving Forward Together', layer: 'sticker',
    tags: ['classroom-human-actions-v1', 'inclusive-education', 'wheelchair', 'friendship', 'student', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'human-classroom-teacher-high-five', label: 'Teacher & Student High-Five', layer: 'sticker',
    tags: ['classroom-human-actions-v1', 'teacher', 'student', 'encouragement', 'celebration', 'sticker'],
    cutout: true, fuzz: 6,
  },
];

const SCHOOL_SPORTS_ACTIONS = [
  {
    id: 'sport-action-relay-baton', label: 'Students Passing a Relay Baton', layer: 'sticker',
    tags: ['school-sports-actions-v1', 'sports', 'intramurals', 'track-and-field', 'relay', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'sport-action-volleyball-spike', label: 'Student Volleyball Spike', layer: 'sticker',
    tags: ['school-sports-actions-v1', 'sports', 'intramurals', 'volleyball', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'sport-action-basketball-dribble', label: 'Student Basketball Dribble', layer: 'sticker',
    tags: ['school-sports-actions-v1', 'sports', 'intramurals', 'basketball', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'sport-action-soccer-kick', label: 'Student Soccer Kick', layer: 'sticker',
    tags: ['school-sports-actions-v1', 'sports', 'intramurals', 'soccer', 'football', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'sport-action-badminton-smash', label: 'Student Badminton Overhead Smash', layer: 'sticker',
    tags: ['school-sports-actions-v1', 'sports', 'intramurals', 'badminton', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'sport-action-sepak-takraw', label: 'Student Sepak Takraw Kick', layer: 'sticker',
    tags: ['school-sports-actions-v1', 'sports', 'intramurals', 'sepak-takraw', 'filipino-sports', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'sport-action-table-tennis-serve', label: 'Student Table Tennis Serve', layer: 'sticker',
    tags: ['school-sports-actions-v1', 'sports', 'intramurals', 'table-tennis', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'sport-action-arnis-practice', label: 'Students Practicing Arnis Safely', layer: 'sticker',
    tags: ['school-sports-actions-v1', 'sports', 'intramurals', 'arnis', 'filipino-sports', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'sport-action-hurdle-jump', label: 'Student Hurdle Jump', layer: 'sticker',
    tags: ['school-sports-actions-v1', 'sports', 'intramurals', 'track-and-field', 'hurdles', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'sport-action-swim-finish', label: 'Student Swimmer Finishing a Race', layer: 'sticker',
    tags: ['school-sports-actions-v1', 'sports', 'intramurals', 'swimming', 'sticker'], cutout: true, fuzz: 6,
  },
];

const SCHOOL_ARTS_ACTIONS = [
  {
    id: 'arts-action-painting-canvas', label: 'Student Painting an Abstract Canvas', layer: 'sticker',
    tags: ['school-arts-actions-v1', 'arts', 'painting', 'visual-arts', 'canvas', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'arts-action-clay-sculpture', label: 'Student Shaping a Clay Sculpture', layer: 'sticker',
    tags: ['school-arts-actions-v1', 'arts', 'sculpture', 'clay', 'visual-arts', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'arts-action-guitar-performance', label: 'Student Guitar Performance', layer: 'sticker',
    tags: ['school-arts-actions-v1', 'arts', 'mapeh', 'music', 'guitar', 'performance', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'arts-action-hand-drum', label: 'Student Hand-Drum Performance', layer: 'sticker',
    tags: ['school-arts-actions-v1', 'arts', 'mapeh', 'music', 'hand-drum', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'arts-action-student-choir', label: 'Students Singing in Choir', layer: 'sticker',
    tags: ['school-arts-actions-v1', 'arts', 'music', 'choir', 'students', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'arts-action-theater-curtain-call', label: 'Student Performers Taking a Curtain Call', layer: 'sticker',
    tags: ['school-arts-actions-v1', 'arts', 'theater', 'performance', 'drama', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'arts-action-folk-dance-pair', label: 'Filipino Student Folk Dancers', layer: 'sticker',
    tags: ['school-arts-actions-v1', 'arts', 'mapeh', 'folk-dance', 'filipino-culture', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'arts-action-student-photography', label: 'Student Photographer at an Arts Event', layer: 'sticker',
    tags: ['school-arts-actions-v1', 'arts', 'photography', 'creative', 'student', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'arts-action-paper-craft', label: 'Student Making Paper Crafts & Origami', layer: 'sticker',
    tags: ['school-arts-actions-v1', 'arts', 'crafts', 'origami', 'creative', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'arts-action-dance-movement', label: 'Student Contemporary Dance Movement', layer: 'sticker',
    tags: ['school-arts-actions-v1', 'arts', 'mapeh', 'dance', 'performance', 'sticker'], cutout: true, fuzz: 6,
  },
];

const SCHOOL_COMMUNITY_ACTIONS = [
  {
    id: 'community-action-school-garden-planting', label: 'Students Planting Together in the School Garden', layer: 'sticker',
    tags: ['school-community-actions-v1', 'community', 'gulayan', 'gardening', 'seedling', 'students', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'community-action-brigada-painting', label: 'Parent & Student Painting a School Fence', layer: 'sticker',
    tags: ['school-community-actions-v1', 'community', 'brigada-eskwela', 'volunteer', 'school-repair', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'community-action-brigada-sweeping', label: 'Student Sweeping the School Courtyard', layer: 'sticker',
    tags: ['school-community-actions-v1', 'community', 'brigada-eskwela', 'clean-up', 'native-broom', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'community-action-recycling-cleanup', label: 'Student Volunteer Collecting Recyclables', layer: 'sticker',
    tags: ['school-community-actions-v1', 'community', 'recycling', 'clean-up', 'eco-volunteer', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'community-action-duck-cover-hold', label: 'Student Demonstrating Duck, Cover & Hold', layer: 'sticker',
    tags: ['school-community-actions-v1', 'community', 'drrm', 'earthquake-drill', 'safety', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'community-action-emergency-go-bag', label: 'Students Preparing an Emergency Go-Bag', layer: 'sticker',
    tags: ['school-community-actions-v1', 'community', 'drrm', 'preparedness', 'go-bag', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'community-action-school-supply-donation', label: 'Student Sharing School Supplies', layer: 'sticker',
    tags: ['school-community-actions-v1', 'community', 'outreach', 'school-supplies', 'kindness', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'community-action-first-aid-support', label: 'Student Peer Support with First Aid', layer: 'sticker',
    tags: ['school-community-actions-v1', 'community', 'first-aid', 'peer-support', 'wellness', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'community-action-water-station', label: 'Students Helping at a School Water Station', layer: 'sticker',
    tags: ['school-community-actions-v1', 'community', 'hydration', 'service', 'school-water-station', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'community-action-accessibility-help', label: 'Inclusive Student Support on an Accessible Path', layer: 'sticker',
    tags: ['school-community-actions-v1', 'community', 'inclusive-education', 'accessibility', 'wheelchair', 'sticker'], cutout: true, fuzz: 6,
  },
];

const SCHOOL_CAMPUS_ACTIONS = [
  {
    id: 'campus-action-school-gate-welcome', label: 'Student Welcomed at the School Gate', layer: 'sticker',
    tags: ['school-campus-actions-v1', 'campus', 'arrival', 'school-gate', 'welcome', 'sticker'], cutout: true, fuzz: 14,
  },
  {
    id: 'campus-action-flag-ceremony', label: 'Students Raising the Philippine Flag', layer: 'sticker',
    tags: ['school-campus-actions-v1', 'campus', 'flag-ceremony', 'citizenship', 'school-pride', 'sticker'], cutout: true, fuzz: 16,
  },
  {
    id: 'campus-action-campus-tour', label: 'Student Ambassador Giving a Campus Tour', layer: 'sticker',
    tags: ['school-campus-actions-v1', 'campus', 'orientation', 'student-ambassador', 'sticker'], cutout: true, fuzz: 14,
  },
  {
    id: 'campus-action-library-checkout', label: 'Student Borrowing a Book from the School Librarian', layer: 'sticker',
    tags: ['school-campus-actions-v1', 'campus', 'library', 'book-checkout', 'librarian', 'sticker'], cutout: true, fuzz: 16,
  },
  {
    id: 'campus-action-assembly-setup', label: 'Students Setting Up Chairs for a School Assembly', layer: 'sticker',
    tags: ['school-campus-actions-v1', 'campus', 'assembly', 'event-setup', 'teamwork', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'campus-action-student-forum', label: 'Student Speaking at a Campus Forum', layer: 'sticker',
    tags: ['school-campus-actions-v1', 'campus', 'student-voice', 'forum', 'leadership', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'campus-action-office-volunteer', label: 'Student Volunteer Helping in the School Office', layer: 'sticker',
    tags: ['school-campus-actions-v1', 'campus', 'school-office', 'volunteer', 'service', 'sticker'], cutout: true, fuzz: 16,
  },
  {
    id: 'campus-action-cafeteria-service', label: 'Student Serving a Meal at the School Canteen', layer: 'sticker',
    tags: ['school-campus-actions-v1', 'campus', 'canteen', 'school-meals', 'service', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'campus-action-noticeboard-helper', label: 'Student Updating a Campus Bulletin Board', layer: 'sticker',
    tags: ['school-campus-actions-v1', 'campus', 'bulletin-board', 'announcements', 'student-service', 'sticker'], cutout: true, fuzz: 16,
  },
  {
    id: 'campus-action-school-arrival', label: 'Students Walking to School Together', layer: 'sticker',
    tags: ['school-campus-actions-v1', 'campus', 'arrival', 'students', 'school-routine', 'sticker'], cutout: true, fuzz: 16,
  },
];

const SCHOOL_TEACHER_LIFE_ACTIONS = [
  {
    id: 'teacher-life-action-workshop-presenter', label: 'Teacher Presenting at a Workshop', layer: 'sticker',
    tags: ['school-teacher-life-actions-v1', 'teacher', 'workshop', 'presenter', 'professional-learning', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'teacher-life-action-lac-collaboration', label: 'Educators Collaborating in a LAC Session', layer: 'sticker',
    tags: ['school-teacher-life-actions-v1', 'teacher', 'lac-session', 'collaboration', 'professional-learning', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'teacher-life-action-educator-folders', label: 'Teacher Carrying Lesson Folders and Planner', layer: 'sticker',
    tags: ['school-teacher-life-actions-v1', 'teacher', 'lesson-planning', 'folders', 'daily-work', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'teacher-life-action-school-office-laptop', label: 'School Administrator Working at a Laptop', layer: 'sticker',
    tags: ['school-teacher-life-actions-v1', 'school-office', 'administrator', 'laptop', 'paperwork', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'teacher-life-action-pta-partnership', label: 'Teacher Partnering with Parents', layer: 'sticker',
    tags: ['school-teacher-life-actions-v1', 'teacher', 'pta', 'parent-partnership', 'family-engagement', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'teacher-life-action-recognition', label: 'Educator Receiving Recognition and Flowers', layer: 'sticker',
    tags: ['school-teacher-life-actions-v1', 'teacher', 'recognition', 'certificate', 'appreciation', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'teacher-life-action-school-event-welcome', label: 'Teacher Welcoming Families to a School Event', layer: 'sticker',
    tags: ['school-teacher-life-actions-v1', 'teacher', 'school-event', 'welcome', 'megaphone', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'teacher-life-action-clinic-temperature', label: 'School Nurse Checking a Student’s Temperature', layer: 'sticker',
    tags: ['school-teacher-life-actions-v1', 'school-health', 'nurse', 'temperature-check', 'student-care', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'teacher-life-action-ribbon-opening', label: 'School Leaders Opening a Ribbon Archway', layer: 'sticker',
    tags: ['school-teacher-life-actions-v1', 'school-event', 'ribbon-cutting', 'school-leaders', 'opening-ceremony', 'sticker'], cutout: true, fuzz: 6,
  },
  {
    id: 'teacher-life-action-teachers-day-gift', label: 'Teacher Holding a Gift, Flower and Coffee', layer: 'sticker',
    tags: ['school-teacher-life-actions-v1', 'teacher', 'teachers-day', 'gift', 'appreciation', 'sticker'], cutout: true, fuzz: 6,
  },
];

const ELEMENTARY_BOY_CHARACTERS = [
  { id: 'character-boy-backpack-wave', label: 'Elementary Boy Greeting with Backpack', layer: 'sticker', tags: ['school-elementary-boys-v1', 'elementary', 'boy', 'backpack', 'school-welcome', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-boy-reading', label: 'Elementary Boy Reading a Storybook', layer: 'sticker', tags: ['school-elementary-boys-v1', 'elementary', 'boy', 'reading', 'storybook', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-boy-star-sticker', label: 'Elementary Boy Celebrating with Star Stickers', layer: 'sticker', tags: ['school-elementary-boys-v1', 'elementary', 'boy', 'achievement', 'stars', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-boy-celebration-jump', label: 'Elementary Boy Jumping in Celebration', layer: 'sticker', tags: ['school-elementary-boys-v1', 'elementary', 'boy', 'celebration', 'movement', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-boy-writing', label: 'Elementary Boy Writing in a Notebook', layer: 'sticker', tags: ['school-elementary-boys-v1', 'elementary', 'boy', 'writing', 'notebook', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-boy-nature-explorer', label: 'Elementary Boy Exploring a Potted Plant', layer: 'sticker', tags: ['school-elementary-boys-v1', 'elementary', 'boy', 'nature', 'magnifying-glass', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-boy-raises-hand', label: 'Elementary Boy Raising His Hand', layer: 'sticker', tags: ['school-elementary-boys-v1', 'elementary', 'boy', 'classroom', 'participation', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-boy-basketball', label: 'Elementary Boy Holding a Basketball', layer: 'sticker', tags: ['school-elementary-boys-v1', 'elementary', 'boy', 'basketball', 'sports', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-boy-library-books', label: 'Elementary Boy Carrying Library Books', layer: 'sticker', tags: ['school-elementary-boys-v1', 'elementary', 'boy', 'library', 'books', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-boy-barong', label: 'Elementary Boy in a Barong-Inspired Outfit', layer: 'sticker', tags: ['school-elementary-boys-v1', 'elementary', 'boy', 'barong', 'buwan-ng-wika', 'sticker'], cutout: true, fuzz: 6 },
];

const ELEMENTARY_GIRL_CHARACTERS = [
  { id: 'character-girl-backpack-wave', label: 'Elementary Girl Greeting with Backpack', layer: 'sticker', tags: ['school-elementary-girls-v1', 'elementary', 'girl', 'backpack', 'school-welcome', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-girl-reading', label: 'Elementary Girl Reading a Picture Book', layer: 'sticker', tags: ['school-elementary-girls-v1', 'elementary', 'girl', 'reading', 'picture-book', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-girl-certificate', label: 'Elementary Girl Holding a Certificate', layer: 'sticker', tags: ['school-elementary-girls-v1', 'elementary', 'girl', 'achievement', 'certificate', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-girl-painter', label: 'Elementary Girl Painting with a Palette', layer: 'sticker', tags: ['school-elementary-girls-v1', 'elementary', 'girl', 'painting', 'creative-arts', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-girl-hijab-notebooks', label: 'Elementary Girl in a Hijab Carrying Notebooks', layer: 'sticker', tags: ['school-elementary-girls-v1', 'elementary', 'girl', 'hijab', 'notebooks', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-girl-jump-rope', label: 'Elementary Girl Skipping Rope', layer: 'sticker', tags: ['school-elementary-girls-v1', 'elementary', 'girl', 'jump-rope', 'physical-education', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-girl-globe', label: 'Elementary Girl Exploring a Globe', layer: 'sticker', tags: ['school-elementary-girls-v1', 'elementary', 'girl', 'globe', 'geography', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-girl-watering-plant', label: 'Elementary Girl Watering a Potted Plant', layer: 'sticker', tags: ['school-elementary-girls-v1', 'elementary', 'girl', 'gardening', 'plant-care', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-girl-mic-program', label: 'Elementary Girl Speaking at a Class Program', layer: 'sticker', tags: ['school-elementary-girls-v1', 'elementary', 'girl', 'microphone', 'class-program', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-girl-filipiniana', label: 'Elementary Girl in a Modern Filipiniana Outfit', layer: 'sticker', tags: ['school-elementary-girls-v1', 'elementary', 'girl', 'filipiniana', 'buwan-ng-wika', 'sticker'], cutout: true, fuzz: 6 },
];

const SCHOOL_TEACHER_CHARACTERS = [
  { id: 'character-teacher-male-welcome-textbook', label: 'Male Teacher Welcoming Students with a Textbook', layer: 'sticker', tags: ['school-teacher-characters-v1', 'teacher', 'male-teacher', 'textbook', 'welcome', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-teacher-male-laptop-mug', label: 'Male Teacher Carrying a Laptop and Coffee Mug', layer: 'sticker', tags: ['school-teacher-characters-v1', 'teacher', 'male-teacher', 'laptop', 'faculty', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-teacher-male-barong', label: 'Male Teacher in a Barong Tagalog', layer: 'sticker', tags: ['school-teacher-characters-v1', 'teacher', 'male-teacher', 'barong', 'ceremony', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-teacher-male-pointer', label: 'Male Teacher with Pointer and Blank Idea Bubble', layer: 'sticker', tags: ['school-teacher-characters-v1', 'teacher', 'male-teacher', 'pointer', 'blank-bubble', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-teacher-male-coach', label: 'Male PE Teacher with Clipboard and Whistle', layer: 'sticker', tags: ['school-teacher-characters-v1', 'teacher', 'male-teacher', 'coach', 'physical-education', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-teacher-female-welcome', label: 'Female Teacher Welcoming Students with Notebooks', layer: 'sticker', tags: ['school-teacher-characters-v1', 'teacher', 'female-teacher', 'notebooks', 'welcome', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-teacher-female-storybook', label: 'Female Teacher Reading a Storybook', layer: 'sticker', tags: ['school-teacher-characters-v1', 'teacher', 'female-teacher', 'storybook', 'reading', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-teacher-female-presenter', label: 'Female Teacher Presenting Beside a Blank Easel', layer: 'sticker', tags: ['school-teacher-characters-v1', 'teacher', 'female-teacher', 'presenter', 'classroom', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-teacher-female-award', label: 'Female Teacher Praising a Student with a Blank Star Ribbon', layer: 'sticker', tags: ['school-teacher-characters-v1', 'teacher', 'female-teacher', 'award', 'encouragement', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-teacher-female-hijab-tablet', label: 'Female Teacher in a Hijab Carrying a Tablet', layer: 'sticker', tags: ['school-teacher-characters-v1', 'teacher', 'female-teacher', 'hijab', 'tablet', 'sticker'], cutout: true, fuzz: 6 },
];

const COMMUNITY_MEMBER_CHARACTERS = [
  { id: 'character-community-mother-tote', label: 'Mother Carrying a Woven Tote for School', layer: 'sticker', tags: ['school-community-characters-v1', 'parent', 'mother', 'family-engagement', 'school-community', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-community-father-child', label: 'Father Helping a Child with a Backpack', layer: 'sticker', tags: ['school-community-characters-v1', 'parent', 'father', 'family-engagement', 'school-welcome', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-community-parents-couple', label: 'Parents Welcoming Families Together', layer: 'sticker', tags: ['school-community-characters-v1', 'parent', 'family', 'pta', 'family-day', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-community-grandmother-fruit', label: 'Grandmother Sharing a Basket of Fresh Fruit', layer: 'sticker', tags: ['school-community-characters-v1', 'grandparent', 'grandmother', 'nutrition', 'family', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-community-grandfather-storybook', label: 'Grandfather Reading a Storybook', layer: 'sticker', tags: ['school-community-characters-v1', 'grandparent', 'grandfather', 'reading', 'family', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-community-brigada-volunteer', label: 'Community Volunteer Ready for a School Paint Day', layer: 'sticker', tags: ['school-community-characters-v1', 'community', 'volunteer', 'brigada-eskwela', 'school-service', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-community-farmer-vegetables', label: 'Local Farmer Sharing Fresh Vegetables', layer: 'sticker', tags: ['school-community-characters-v1', 'community', 'farmer', 'gulayan', 'nutrition-month', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-community-health-worker', label: 'Community Health Worker with a First-Aid Kit', layer: 'sticker', tags: ['school-community-characters-v1', 'community', 'health-worker', 'first-aid', 'student-care', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-community-safety-officer', label: 'Community Safety Officer Giving a Thumbs-Up', layer: 'sticker', tags: ['school-community-characters-v1', 'community', 'safety-officer', 'drrm', 'preparedness', 'sticker'], cutout: true, fuzz: 6 },
  { id: 'character-community-stakeholders-group', label: 'School and Community Stakeholders Standing Together', layer: 'sticker', tags: ['school-community-characters-v1', 'community', 'stakeholders', 'partnership', 'family-engagement', 'sticker'], cutout: true, fuzz: 6 },
];

const DRRM_CLINIC_ADDITIONS = [
  {
    id: 'drrm-bg-wellness-response-portrait', label: 'School Wellness & Emergency Response Room', layer: 'backdrop',
    tags: ['drrm-clinic-v1', 'drrm', 'school-health', 'clinic', 'wellness', 'preparedness', 'portrait', 'backdrop'],
  },
  {
    id: 'drrm-frame-clinic-cross-border', label: 'Medical Cross & Sampaguita Clinic Border', layer: 'frame',
    tags: ['drrm-clinic-v1', 'drrm', 'school-health', 'medical-cross', 'sampaguita', 'clinic', 'border', 'frame'],
    fit: 'page', cutout: true, fuzz: 6, clearSeeds: [[0.5, 0.5]],
  },
  {
    id: 'drrm-frame-evacuation-header', label: 'Lifebuoy & Directional Safety Header', layer: 'frame',
    tags: ['drrm-clinic-v1', 'drrm', 'preparedness', 'evacuation', 'lifebuoy', 'safety', 'header', 'frame'],
    slot: 'top', cutout: true, fuzz: 6, clearSeeds: [[0.5, 0.5]],
  },
  {
    id: 'drrm-sticker-response-volunteers', label: 'Student Emergency Response Volunteers', layer: 'sticker',
    tags: ['drrm-clinic-v1', 'drrm', 'preparedness', 'student-volunteers', 'safety-vest', 'emergency', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'drrm-sticker-flood-ready-kit', label: 'Flood-Ready Emergency Supplies', layer: 'sticker',
    tags: ['drrm-clinic-v1', 'drrm', 'flood', 'preparedness', 'solar-radio', 'water', 'emergency-kit', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'drrm-sticker-school-triage', label: 'Caring School Nurse Health Check', layer: 'sticker',
    tags: ['drrm-clinic-v1', 'drrm', 'school-nurse', 'health-check', 'temperature', 'student', 'clinic', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'drrm-sticker-dental-health', label: 'Bright Smile Dental Health Set', layer: 'sticker',
    tags: ['drrm-clinic-v1', 'drrm', 'dental-health', 'toothbrush', 'oral-care', 'wellness', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'drrm-sticker-calm-breathing', label: 'Calm Breathing & Student Wellness', layer: 'sticker',
    tags: ['drrm-clinic-v1', 'drrm', 'mental-wellness', 'calm', 'breathing', 'student-health', 'sticker'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'drrm-badge-preparedness-shield', label: 'Preparedness Shield Award', layer: 'badge',
    tags: ['drrm-clinic-v1', 'drrm', 'preparedness', 'school-safety', 'shield', 'award', 'badge', 'blank'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'drrm-badge-wellness-heart', label: 'School Wellness Heart Rosette', layer: 'badge',
    tags: ['drrm-clinic-v1', 'drrm', 'school-health', 'wellness', 'heart', 'award', 'badge', 'blank'],
    cutout: true, fuzz: 6,
  },
];

const SCHOOL_STEM_ADDITIONS = [
  {
    id: 'stem-bg-discovery-classroom-portrait', label: 'School Science Discovery Classroom', layer: 'backdrop',
    tags: ['school-stem-v1', 'stem', 'science', 'laboratory', 'classroom', 'school', 'backdrop', 'portrait'],
  },
  {
    id: 'stem-frame-blueprint-portrait', label: 'Blueprint Atom & Circuit Page Border', layer: 'frame',
    tags: ['school-stem-v1', 'stem', 'science', 'math', 'robotics', 'blueprint', 'atom', 'circuit', 'border', 'frame'],
    fit: 'page', cutout: true, fuzz: 6, clearSeeds: [[0.5, 0.5]],
  },
  {
    id: 'stem-frame-circuit-header', label: 'Copper Circuit & Atom Header', layer: 'frame',
    tags: ['school-stem-v1', 'stem', 'science', 'robotics', 'circuit', 'atom', 'header', 'frame'],
    slot: 'top', cutout: true, fuzz: 6, clearSeeds: [[0.5, 0.5]],
  },
  {
    id: 'stem-sticker-engineering-bridge', label: 'Student Bridge-Building Challenge', layer: 'sticker',
    tags: ['school-stem-v1', 'stem', 'engineering', 'bridge', 'students', 'science-fair', 'school'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'stem-sticker-weather-station', label: 'Schoolyard Weather Station', layer: 'sticker',
    tags: ['school-stem-v1', 'stem', 'science', 'weather', 'anemometer', 'rain-gauge', 'solar', 'school'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'stem-sticker-water-filter', label: 'Water Filtration Experiment', layer: 'sticker',
    tags: ['school-stem-v1', 'stem', 'science', 'water', 'filtration', 'experiment', 'school'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'stem-sticker-pulley-lab', label: 'Lever & Pulley Physics Model', layer: 'sticker',
    tags: ['school-stem-v1', 'stem', 'science', 'physics', 'lever', 'pulley', 'simple-machines'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'stem-sticker-codebot', label: 'Classroom Coding Robot', layer: 'sticker',
    tags: ['school-stem-v1', 'stem', 'robotics', 'coding', 'robot', 'engineering', 'school'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'stem-badge-science-explorer', label: 'Science Explorer Award Medallion', layer: 'badge',
    tags: ['school-stem-v1', 'stem', 'science', 'explorer', 'award', 'badge', 'blank'],
    cutout: true, fuzz: 6,
  },
  {
    id: 'stem-badge-math-innovator', label: 'Math Innovator Rosette', layer: 'badge',
    tags: ['school-stem-v1', 'stem', 'math', 'geometry', 'innovator', 'award', 'badge', 'blank'],
    cutout: true, fuzz: 6,
  },
];

const READING_CORNER_ADDITIONS = [
  {
    id: 'rc-frame-wooden-nook-portrait', label: 'Storybooks & Pothos Reading Border', layer: 'frame',
    tags: ['reading-corner', 'champs-reading', 'literacy', 'nrp', 'books', 'pothos', 'fairy lights', 'portrait', 'border', 'frame'],
    slot: 'corner', fit: 'page', cutout: true, fuzz: 5, clearSeeds: [[0.5, 0.5]],
  },
  {
    id: 'rc-frame-storybook-moon-banner', label: 'Moonlit Storybook Banner Frame', layer: 'frame',
    tags: ['reading-corner', 'champs-reading', 'literacy', 'nrp', 'books', 'moon', 'stars', 'banner', 'frame'],
    slot: 'top', cutout: true, fuzz: 5, clearSeeds: [[0.5, 0.5]],
  },
  {
    id: 'rc-sticker-open-storybook-cushion', label: 'Open Storybook on a Knitted Cushion', layer: 'sticker',
    tags: ['reading-corner', 'champs-reading', 'literacy', 'nrp', 'storybook', 'cushion', 'sparkles', 'reading'],
    cutout: true, fuzz: 6,
  },
];

const VALENTINES_ADDITIONS = [
  {
    id: 'val-badge-wax-seal-heart', label: 'Rose & Gold Heart Wax Seal', layer: 'badge',
    tags: ['valentines', 'valentine', 'love', 'heart', 'wax seal', 'rose', 'gold', 'badge', 'blank'],
    cutout: true, fuzz: 5,
  },
  {
    id: 'val-badge-satin-rosette', label: 'Blush Satin Heart Rosette', layer: 'badge',
    tags: ['valentines', 'valentine', 'love', 'heart', 'ribbon', 'rosette', 'satin', 'badge', 'blank'],
    cutout: true, fuzz: 5,
  },
];

const PACKS = [
  {
    packId: 'school-welcome-pta-v1',
    name: 'Back-to-School, PTA & Enrollment',
    version: '1.0.0',
    src: '.pack-src',
    out: 'public/asset-packs/school-welcome-pta-v1',
    zip: null,
    assets: SCHOOL_WELCOME_PTA_ASSETS,
  },
  {
    packId: 'eco-earth-day-v1',
    name: 'Earth Day, Clean & Green & Zero-Waste',
    version: '1.0.0',
    src: '.pack-src',
    out: 'public/asset-packs/eco-earth-day-v1',
    zip: null,
    assets: ECO_EARTH_DAY_ASSETS,
  },
  {
    packId: 'school-filipino-heritage-v1',
    name: 'Buwan ng Wika, Independence Day & Heritage',
    version: '1.0.0',
    src: '.pack-src',
    out: 'public/asset-packs/school-filipino-heritage-v1',
    zip: null,
    assets: FILIPINO_HERITAGE_ASSETS,
  },
  {
    packId: 'school-nutrition-v1',
    name: 'Nutrition Month & Healthy Habits',
    version: '1.0.0',
    src: '.pack-src',
    out: 'public/asset-packs/school-nutrition-v1',
    zip: null,
    assets: NUTRITION_MONTH_ASSETS,
  },
  {
    packId: 'school-early-grades-v1',
    name: 'Kindergarten, Early Grades & Moving Up',
    version: '1.0.0',
    src: '.pack-src',
    out: 'public/asset-packs/school-early-grades-v1',
    zip: null,
    assets: EARLY_GRADES_ASSETS,
  },
  {
    packId: 'school-clubs-digital-v1',
    name: 'School Clubs, Journalism, Tech & Digital Citizenship',
    version: '1.0.0',
    src: '.pack-src',
    out: 'public/asset-packs/school-clubs-digital-v1',
    zip: null,
    assets: SCHOOL_CLUBS_DIGITAL_ASSETS,
  },
  {
    packId: 'classroom-human-actions-v1',
    name: 'Student & Teacher Classroom Actions',
    version: '1.0.0',
    src: '.pack-src',
    out: 'public/asset-packs/classroom-human-actions-v1',
    zip: null,
    assets: CLASSROOM_HUMAN_ACTIONS,
  },
  {
    packId: 'school-sports-actions-v1',
    name: 'School Sports & Intramurals Actions',
    version: '1.0.0',
    src: '.pack-src',
    out: 'public/asset-packs/school-sports-actions-v1',
    zip: null,
    assets: SCHOOL_SPORTS_ACTIONS,
  },
  {
    packId: 'school-arts-actions-v1',
    name: 'School Arts & MAPEH Actions',
    version: '1.0.0',
    src: '.pack-src',
    out: 'public/asset-packs/school-arts-actions-v1',
    zip: null,
    assets: SCHOOL_ARTS_ACTIONS,
  },
  {
    packId: 'school-community-actions-v1',
    name: 'School Community & Service Actions',
    version: '1.0.0',
    src: '.pack-src',
    out: 'public/asset-packs/school-community-actions-v1',
    zip: null,
    assets: SCHOOL_COMMUNITY_ACTIONS,
  },
  {
    packId: 'school-campus-actions-v1',
    name: 'School Campus Actions',
    version: '1.0.0',
    src: '.pack-src',
    out: 'public/asset-packs/school-campus-actions-v1',
    zip: null,
    assets: SCHOOL_CAMPUS_ACTIONS,
  },
  {
    packId: 'school-teacher-life-actions-v1',
    name: 'Teacher Life & School Events Actions',
    version: '1.0.0',
    src: '.pack-src',
    out: 'public/asset-packs/school-teacher-life-actions-v1',
    zip: null,
    assets: SCHOOL_TEACHER_LIFE_ACTIONS,
  },
  {
    packId: 'school-elementary-boys-v1',
    name: 'Elementary Pupils — Boys',
    version: '1.0.0',
    src: '.pack-src',
    out: 'public/asset-packs/school-elementary-boys-v1',
    zip: null,
    assets: ELEMENTARY_BOY_CHARACTERS,
  },
  {
    packId: 'school-elementary-girls-v1',
    name: 'Elementary Pupils — Girls',
    version: '1.0.0',
    src: '.pack-src',
    out: 'public/asset-packs/school-elementary-girls-v1',
    zip: null,
    assets: ELEMENTARY_GIRL_CHARACTERS,
  },
  {
    packId: 'school-teacher-characters-v1',
    name: 'Teacher Characters — Male & Female',
    version: '1.0.0',
    src: '.pack-src',
    out: 'public/asset-packs/school-teacher-characters-v1',
    zip: null,
    assets: SCHOOL_TEACHER_CHARACTERS,
  },
  {
    packId: 'school-community-characters-v1',
    name: 'Parents & Community Characters',
    version: '1.0.0',
    src: '.pack-src',
    out: 'public/asset-packs/school-community-characters-v1',
    zip: null,
    assets: COMMUNITY_MEMBER_CHARACTERS,
  },
  {
    packId: 'deped-classroom-v1',
    name: 'DepEd Classroom Corners & Charts',
    version: '1.0.0',
    src: '.pack-src-deped-classroom',
    out: 'public/asset-packs/deped-classroom-v1',
    zip: null,
    assets: DEPED_CLASSROOM_ASSETS,
  },
  {
    packId: 'drrm-clinic-v1',
    name: 'DRRM & School Health',
    version: '1.1.0',
    src: '.pack-src',
    out: 'public/asset-packs/drrm-clinic-v1',
    zip: null,
    mergeManifest: true,
    assets: DRRM_CLINIC_ADDITIONS,
  },
  {
    packId: 'school-stem-v1',
    name: 'Science, Math & Robotics',
    version: '1.1.0',
    src: '.pack-src',
    out: 'public/asset-packs/school-stem-v1',
    zip: null,
    mergeManifest: true,
    assets: SCHOOL_STEM_ADDITIONS,
  },
  {
    packId: 'reading-corner-v2',
    name: 'Champs Reading Corner — Story, Space & Printables',
    version: '1.1.0',
    src: '.pack-src',
    out: 'public/asset-packs/reading-corner-v2',
    zip: null,
    mergeManifest: true,
    assets: READING_CORNER_ADDITIONS,
  },
  {
    packId: 'school-valentines-v1',
    name: "Valentine's Day & Love",
    version: '1.1.0',
    src: '.pack-src',
    out: 'public/asset-packs/school-valentines-v1',
    zip: null,
    mergeManifest: true,
    assets: VALENTINES_ADDITIONS,
  },
  {
    packId: 'storybook-reading-v1',
    name: 'Story Kit',
    version: '1.8.0',
    src: '.pack-src',
    out: 'public/asset-packs/storybook-reading-v1',
    zip: null,
    // The eco pieces live in their own source folder; `src` on the entry overrides the pack's.
    assets: [
      ...STORYBOOK_ASSETS,
      ...ECO_ASSETS.map((asset) => ({ ...asset, src: '.pack-src-eco' })),
      ...CHAMPS_ASSETS,
    ],
  },
  {
    packId: 'champs-underwater-v1',
    name: 'Underwater Reading Reef',
    version: '1.5.0',
    src: '.pack-src',
    out: 'public/asset-packs/champs-underwater-v1',
    zip: null,
    assets: CHAMPS_UNDERWATER_ASSETS,
  },
  {
    packId: 'champs-cultural-v1',
    name: 'Local Cultural Motifs',
    version: '1.5.0',
    src: '.pack-src',
    out: 'public/asset-packs/champs-cultural-v1',
    zip: null,
    assets: CHAMPS_CULTURAL_ASSETS,
  },
  {
    packId: 'champs-christmas-v1',
    name: 'Christmas Motifs',
    version: '1.4.0',
    src: '.pack-src',
    out: 'public/asset-packs/champs-christmas-v1',
    zip: null,
    assets: CHAMPS_CHRISTMAS_ASSETS,
  },
  {
    packId: 'eco-fiesta-v1',
    name: 'Eco-Campaign & Fiesta Awards',
    version: '1.4.0',
    src: '.pack-src-eco',
    out: '.pack-dist/eco-fiesta-v1',
    zip: 'public/asset-packs/eco-fiesta-v1.zip',
    assets: ECO_ASSETS,
  },
];


const run = (args) => execFileSync('convert', args, { stdio: ['ignore', 'pipe', 'pipe'] });
const size = (file) => {
  const [w, h] = execFileSync('identify', ['-format', '%w %h', file]).toString().trim().split(' ').map(Number);
  return { width: w, height: h };
};

/**
 * Measures the opaque white that survived the corner and perimeter floods and returns seeds at the
 * centre of the big blocks.
 *
 * A hand-written seed list rots the moment the art is redrawn, so a piece can ask for this instead:
 * the cutout is scanned on a 40px grid and only cells that are mostly white become seeds. A cream
 * flower is not mostly white at that scale, so it survives; a paper channel between two vines is.
 */
function measureWhiteSeeds(imgFile, { cell = 40, min = 600 } = {}) {
  const text = execFileSync('convert', [imgFile, '-depth', '8', 'txt:-'], {
    maxBuffer: 1 << 28,
  }).toString();
  const [width, height] = execFileSync('identify', ['-format', '%w %h', imgFile]).toString().trim().split(' ').map(Number);
  const counts = new Map();
  // A seed has to land *on* white to do anything, and the centre of a grid cell in a narrow
  // channel is usually a leaf — so each cell remembers one of its own white pixels instead.
  const sample = new Map();
  for (const line of text.split('\n')) {
    const match = /^(\d+),(\d+): \((\d+),(\d+),(\d+),(\d+)\)/.exec(line);
    if (!match) continue;
    const [, xs, ys, r, g, b, a] = match;
    // "White" here means paper-white, not #ffffff: the channel left behind after a flood is often
    // one or two points off warm. A loose neutral test catches that without catching cream.
    if (Number(a) < 200) continue;
    if (Math.min(Number(r), Number(g), Number(b)) < 224) continue;
    if (Math.max(Number(r), Number(g), Number(b)) - Math.min(Number(r), Number(g), Number(b)) > 22) continue;
    const key = `${Math.floor(Number(xs) / cell)}:${Math.floor(Number(ys) / cell)}`;
    counts.set(key, (counts.get(key) ?? 0) + 1);
    if (!sample.has(key)) sample.set(key, [Number(xs), Number(ys)]);
  }
  const seeds = [];
  for (const [key, count] of counts) {
    if (count < min) continue;
    const [x, y] = sample.get(key);
    seeds.push([(x + 0.5) / width, (y + 0.5) / height]);
  }
  return seeds;
}

/**
 * Cut the white out of a drawing: flood-fill every corner, then trim to what is left. Doing it
 * connected-only is the whole point — a global `-transparent white` punches holes in exactly the
 * details a children's illustration is made of.
 */
function cutout(srcFile, dstFile, clearSeeds = [], scanPockets = null, knockout = 0, fuzz = 12, topOnly = false) {
  const flood = (point) => ['-fill', 'none', '-floodfill', point, 'white'];
  const work = path.join(path.dirname(dstFile), `.cutout-${path.basename(dstFile, '.webp')}.png`);

  // Pass 1 — the background: flood the corner, trim what is left.
  run([srcFile, '-alpha', 'set', '-fuzz', `${fuzz}%`, ...flood('+0+0'), ...flood('+0+0'), '-trim', '+repage', work]);

  const dims = () => size(work);
  const at = (fx, fy, { width, height }) =>
    `+${Math.min(width - 1, Math.max(0, Math.round(fx * width)))}+${Math.min(height - 1, Math.max(0, Math.round(fy * height)))}`;

  // Pass 2 — corners, then the whole perimeter (unless `topOnly`, where a snowbank sits flush on
  // the bottom edge and only the sky above the subjects is background).
  const first = dims();
  const perimeter = topOnly
    ? [0.125, 0.375, 0.625, 0.875].map((f) => at(f, 0, first))
    : [0.125, 0.375, 0.625, 0.875].flatMap((f) => [
        at(f, 0, first),
        at(f, 1, first),
        at(0, f, first),
        at(1, f, first),
      ]);
  const s1 = `${work}.1.png`;
  run([
    work,
    '-alpha', 'set',
    '-fuzz', `${fuzz}%`,
    ...flood('+0+0'),
    ...flood(`+${first.width - 1}+0`),
    ...(topOnly
      ? []
      : [
          ...flood(`+0+${first.height - 1}`),
          ...flood(`+${first.width - 1}+${first.height - 1}`),
        ]),
    ...perimeter.flatMap(flood),
    ...clearSeeds.map(([fx, fy]) => at(fx, fy, first)).flatMap(flood),
    '-trim', '+repage',
    s1,
  ]);
  fs.rmSync(work, { force: true });
  fs.renameSync(s1, work);

  // Pass 3 — pockets no seed list anticipated: scanned, flooded, and re-scanned, because clearing
  // one channel can merge two others into a block that is finally big enough to be worth opening.
  if (scanPockets) {
    for (let round = 0; round < 3; round += 1) {
      const seeds = measureWhiteSeeds(work, scanPockets);
      if (seeds.length === 0) break;
      const d = dims();
      const next = `${work}.${round}.png`;
      run([work, '-alpha', 'set', '-fuzz', `${fuzz}%`, ...seeds.map(([fx, fy]) => at(fx, fy, d)).flatMap(flood), next]);
      fs.rmSync(work, { force: true });
      fs.renameSync(next, work);
    }
  }

  // Final: an opt-in paper knock-out (safe only where the art has no white in it — foliage and
  // trellis frames, never a sticker with a white cloud or a badge with a cream centre), then a
  // hairline of padding so the ink is never flush with the canvas, and the shipped sizes.
  run([
    work,
    ...(knockout ? ['-alpha', 'set', '-fuzz', `${knockout}%`, '-transparent', 'white'] : []),
    '-trim', '+repage',
    '-bordercolor', 'none', '-border', '4',
    '-resize', '1024x1024>',
    '-strip',
    '-quality', '86',
    dstFile,
  ]);
  fs.rmSync(work, { force: true });
}

/**
 * A backdrop keeps its paint edge to edge. `trimBorder` is for the one case where the generator put a
 * flat paper margin around the picture: left alone it becomes a white frame on the poster.
 */
function paint(srcFile, dstFile, trimBorder = false) {
  run([
    srcFile,
    ...(trimBorder ? ['-fuzz', '8%', '-trim', '+repage'] : []),
    '-resize', '1400x1400>',
    '-strip',
    '-quality', '86',
    dstFile,
  ]);
}

/**
 * The gallery rendition: 400 px on the long edge, in a `thumbs/` folder beside the full cut.
 *
 * `-resize 400x400>` only ever shrinks — the `>` guard stops a small source being blown up into a big, soft file.
 * Lanczos because these are illustrations with hard ink lines and a cheaper filter turns a cross-hatched border into
 * grey mush; 82 because the whole shelf at that size is ~1.2 MB, which is inside the budget, and the difference
 * between 78 and 82 is where the watercolour gradients stop banding.
 */
const THUMB_LONG_EDGE = 400;
function thumb(srcFile, dstFile) {
  run([
    srcFile,
    '-resize',
    `${THUMB_LONG_EDGE}x${THUMB_LONG_EDGE}>`,
    '-filter',
    'Lanczos',
    '-strip',
    '-quality',
    '82',
    dstFile,
  ]);
}

/**
 * Writes a DEFLATE zip with no dependency — the mirror image of the reader in
 * `src/utils/assetStore.ts`, which walks exactly this structure back out.
 */
function writeZip(zipFile, packDir, entries) {
  const crcTable = (() => {
    const table = new Int32Array(256);
    for (let i = 0; i < 256; i += 1) {
      let c = i;
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      table[i] = c;
    }
    return table;
  })();
  const crc32 = (buf) => {
    let c = -1;
    for (const byte of buf) c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
    return (c ^ -1) >>> 0;
  };

  const locals = [];
  const central = [];
  let offset = 0;
  for (const name of entries) {
    const raw = fs.readFileSync(path.join(packDir, name));
    const deflated = zlib.deflateRawSync(raw, { level: 9 });
    const useDeflate = deflated.length < raw.length;
    const body = useDeflate ? deflated : raw;
    const nameBytes = Buffer.from(name, 'utf8');
    const crc = crc32(raw);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6);
    local.writeUInt16LE(useDeflate ? 8 : 0, 8);
    local.writeUInt16LE(0, 10);
    local.writeUInt16LE(0x21, 12);
    local.writeUInt32LE(crc, 14);
    local.writeUInt32LE(body.length, 18);
    local.writeUInt32LE(raw.length, 22);
    local.writeUInt16LE(nameBytes.length, 26);
    local.writeUInt16LE(0, 28);
    locals.push(local, nameBytes, body);

    const entry = Buffer.alloc(46);
    entry.writeUInt32LE(0x02014b50, 0);
    entry.writeUInt16LE(20, 4);
    entry.writeUInt16LE(20, 6);
    entry.writeUInt16LE(0x0800, 8);
    entry.writeUInt16LE(useDeflate ? 8 : 0, 10);
    entry.writeUInt16LE(0, 12);
    entry.writeUInt16LE(0x21, 14);
    entry.writeUInt32LE(crc, 16);
    entry.writeUInt32LE(body.length, 20);
    entry.writeUInt32LE(raw.length, 24);
    entry.writeUInt16LE(nameBytes.length, 28);
    entry.writeUInt16LE(0, 30);
    entry.writeUInt16LE(0, 32);
    entry.writeUInt16LE(0, 34);
    entry.writeUInt16LE(0, 36);
    entry.writeUInt32LE(0, 38);
    entry.writeUInt32LE(offset, 42);
    central.push(entry, nameBytes);

    offset += local.length + nameBytes.length + body.length;
  }

  const centralBytes = Buffer.concat(central);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(0, 4);
  end.writeUInt16LE(0, 6);
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(centralBytes.length, 12);
  end.writeUInt32LE(offset, 16);
  end.writeUInt16LE(0, 20);

  fs.mkdirSync(path.dirname(zipFile), { recursive: true });
  fs.writeFileSync(zipFile, Buffer.concat([...locals, centralBytes, end]));
  return fs.statSync(zipFile).size;
}

function buildPack(pack, only) {
  const src = path.join(ROOT, pack.src);
  const out = path.join(ROOT, pack.out);
  if (!fs.existsSync(src)) {
    console.log(`${pack.packId}: no source art in ${pack.src}/ — skipped`);
    return;
  }
  fs.mkdirSync(path.join(out, 'thumbs'), { recursive: true });
  fs.mkdirSync(path.join(out, 'full'), { recursive: true });

  const assets = [];
  const missing = [];

  for (const asset of pack.assets) {
    const srcFile = path.join(ROOT, asset.src ?? pack.src, `${asset.id}.png`);
    const fullAbs = path.join(out, 'full', `${asset.id}.webp`);
    const thumbAbs = path.join(out, 'thumbs', `${asset.id}.webp`);
    const rebuild = only.length === 0 || only.includes(asset.id);
    if (rebuild) {
      if (!fs.existsSync(srcFile)) {
        missing.push(asset.id);
        continue;
      }
      if (asset.cutout) cutout(srcFile, fullAbs, asset.clearSeeds, asset.scanPockets, asset.knockout, asset.fuzz ?? 12, Boolean(asset.topOnly));
      else paint(srcFile, fullAbs, asset.trimBorder);
      thumb(fullAbs, thumbAbs);
    } else if (!fs.existsSync(fullAbs) || !fs.existsSync(thumbAbs)) {
      missing.push(asset.id);
      continue;
    }
    const { width, height } = size(fullAbs);

    assets.push({
      id: asset.id,
      label: asset.label,
      layer: asset.layer,
      tags: asset.tags,
      ...(asset.slot ? { slot: asset.slot } : {}),
      ...(asset.fit ? { fit: asset.fit } : {}),
      thumb: `thumbs/${asset.id}.webp`,
      full: `full/${asset.id}.webp`,
      width,
      height,
    });
    console.log(
      `${asset.id.padEnd(26)} ${asset.layer.padEnd(8)} ${String(width).padStart(4)}x${String(height).padEnd(4)}`,
      `${(fs.statSync(fullAbs).size / 1024).toFixed(0)} kB`
    );
  }

  // Grouped by layer in manifest order, so the picker's "All" reads backdrops, frames, stickers,
  // badges even when the pieces were authored in three separate sittings.
  const LAYER_RANK = { backdrop: 0, frame: 1, sticker: 2, badge: 3 };
  assets.sort((a, b) => LAYER_RANK[a.layer] - LAYER_RANK[b.layer]);

  const manifestPath = path.join(out, 'manifest.json');
  const existingManifest = pack.mergeManifest && fs.existsSync(manifestPath)
    ? JSON.parse(fs.readFileSync(manifestPath, 'utf8'))
    : {};
  const existingAssets = Array.isArray(existingManifest.assets) ? existingManifest.assets : [];
  const newIds = new Set(assets.map((asset) => asset.id));
  const manifestAssets = [...existingAssets.filter((asset) => !newIds.has(asset.id)), ...assets]
    .sort((a, b) => LAYER_RANK[a.layer] - LAYER_RANK[b.layer]);
  const manifest = { ...existingManifest, packId: pack.packId, name: pack.name, version: pack.version, assets: manifestAssets };
  const manifestText = `${JSON.stringify(manifest, null, 2)}\n`;
  fs.writeFileSync(manifestPath, manifestText);

  const bytes = manifestAssets.reduce(
    (sum, a) => sum + fs.statSync(path.join(out, a.full)).size + fs.statSync(path.join(out, a.thumb)).size,
    0
  );
  console.log(`\n${pack.packId} ${pack.version}: ${manifestAssets.length} assets, ${(bytes / 1024 / 1024).toFixed(2)} MB`);

  if (pack.zip) {
    const entries = ['manifest.json'];
    for (const asset of manifestAssets) entries.push(asset.thumb, asset.full);
    const zipBytes = writeZip(path.join(ROOT, pack.zip), out, entries);
    console.log(`packed ${pack.zip} — ${(zipBytes / 1024 / 1024).toFixed(2)} MB`);
  }
  if (missing.length) console.log(`still to generate: ${missing.join(', ')}`);
}

function main() {
  // PACK_ONLY=frame-side-ivy,sticker-wooden-sign re-cuts just those pieces and rewrites the whole
  // manifest from whatever is already on disk — the full run is minutes once the scanners kick in.
  const only = (process.env.PACK_ONLY ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  const wanted = process.argv.slice(2).filter((arg) => !arg.startsWith('-'));
  const packs = wanted.length ? PACKS.filter((pack) => wanted.includes(pack.packId)) : PACKS;
  if (!packs.length) {
    console.error(`Unknown pack. Try: ${PACKS.map((p) => p.packId).join(', ')}`);
    process.exit(1);
  }
  for (const pack of packs) {
    buildPack(pack, only);
  }
}

main();

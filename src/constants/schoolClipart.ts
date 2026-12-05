import type { ImageElement } from '../types/publisher';

/**
 * The School & Classroom Clipart Kit: 72 transparent PNGs a teacher can mix, match and flip into
 * any sheet.
 *
 * Each piece is filed by what it does on a page, not by what it looks like:
 *
 *   · **corners** are drawn for the top-left and rely on `flipH`/`flipV` for the other three — the
 *     art is anchored to the canvas's top-left corner precisely so that mirroring lands it on
 *     top-right, bottom-left and bottom-right without re-authoring;
 *   · **side borders** are tall and centred in their canvas, so a horizontal flip turns a left
 *     margin into a right one;
 *   · **ribbons** are wide, **blank** centre stage — the teacher's own text goes on top;
 *   · **dividers** are hairlines; **seals** are round marks;
 *   · **props** are the cartoon objects, the only pieces with a die-cut rim baked into the pixels.
 *
 * None of them contain a word, a letter or a number: type is the user's job, always.
 *
 * Insertion is the other half of the promise. **Every piece arrives `isSticker: false`** — ornaments
 * because a sticker outline would draw the cut-out nobody asked for, and props because *their rim is
 * already in the pixels*. That flag is not cosmetic: `ElementRenderer` builds an 8–16 layer
 * `drop-shadow` contour stack for a sticker, and there is nothing for it to do here. `rimmed` stays
 * as a description of the artwork, not as a rendering instruction.
 */
export type SchoolClipartGroup = 'corners' | 'side' | 'ribbons' | 'dividers' | 'seals' | 'props';

export interface SchoolClipart {
  /** Sticker-catalogue id; the file is the same name with `.png` under `public/assets/cliparts/school/`. */
  id: string;
  name: string;
  group: SchoolClipartGroup;
  /** Natural size of the PNG, so an insert can be proportional without waiting for the image. */
  width: number;
  height: number;
  /** Default on-page width in px; the height follows the art, never the canvas. */
  insertWidth: number;
  /** True for the cartoon props: a white die-cut rim is baked into their pixels. */
  rimmed?: boolean;
  /** What the piece is for, shown as the tile's tooltip. */
  hint: string;
}

export const SCHOOL_CLIPART: SchoolClipart[] = [
  // A. corner ornaments — authored for the top-left, mirrored for the rest
  {
    id: 'clip-corner-navy-gold',
    name: 'Navy & Gold Ribbon Corner',
    group: 'corners',
    width: 768,
    height: 768,
    insertWidth: 220,
    hint: 'Formal navy and gold silk swoosh. Reads top-left; flip for the other three corners.',
  },
  {
    id: 'clip-corner-gold-dots',
    name: 'Gold Halftone Corner',
    group: 'corners',
    width: 768,
    height: 768,
    insertWidth: 220,
    hint: 'Metallic halftone fading inward — a modern corner that stays out of the type.',
  },
  {
    id: 'clip-corner-leaf-gold',
    name: 'Emerald & Gold Laurel Corner',
    group: 'corners',
    width: 768,
    height: 768,
    insertWidth: 220,
    hint: 'Botanical laurel flourish for certificates and recognition sheets.',
  },
  {
    id: 'clip-corner-star-stitch',
    name: 'Stitched Star Corner',
    group: 'corners',
    width: 768,
    height: 768,
    insertWidth: 220,
    hint: 'Playful blue stitched wave with gold stars — for Kinder to Grade 3.',
  },
  {
    id: 'clip-corner-maroon-heritage',
    name: 'Maroon Heritage Ribbon Corner',
    group: 'corners',
    width: 768,
    height: 768,
    insertWidth: 220,
    hint: 'Formal maroon silk ribbon with gold trim for heritage and recognition sheets.',
  },
  {
    id: 'clip-corner-emerald-geometric',
    name: 'Emerald Geometric Corner',
    group: 'corners',
    width: 768,
    height: 768,
    insertWidth: 220,
    hint: 'Modern emerald and gold angular ribbons for a clean academic look.',
  },
  {
    id: 'clip-corner-pastel-rainbow',
    name: 'Pastel Rainbow Corner',
    group: 'corners',
    width: 768,
    height: 768,
    insertWidth: 220,
    hint: 'Soft rainbow arches with stars and dots for younger classes.',
  },
  {
    id: 'clip-corner-minimal-black-gold',
    name: 'Minimal Black & Gold Corner',
    group: 'corners',
    width: 768,
    height: 768,
    insertWidth: 220,
    hint: 'Fine black and gold lines with a single diamond for formal awards.',
  },
  {
    id: 'clip-corner-bamboo-cultural',
    name: 'Bamboo Cultural Corner',
    group: 'corners',
    width: 768,
    height: 768,
    insertWidth: 220,
    hint: 'Bamboo leaves and woven-inspired accents for locally rooted school materials.',
  },
  {
    id: 'clip-corner-confetti-celebration',
    name: 'Confetti Celebration Corner',
    group: 'corners',
    width: 768,
    height: 768,
    insertWidth: 220,
    hint: 'Bright confetti, stars and curls for achievements and celebrations.',
  },

  {
    id: 'clip-corner-maroon-gold',
    name: 'Maroon & Gold Ribbon Corner',
    group: 'corners',
    width: 768,
    height: 768,
    insertWidth: 220,
    hint: 'Formal DepEd-maroon and gold silk swoosh. Reads top-left; flip for the other three corners.',
  },

  // B. side borders — tall, centred, flipped for the opposite margin
  {
    id: 'clip-side-silver-laurel',
    name: 'Silver Laurel Side Border',
    group: 'side',
    width: 400,
    height: 1000,
    insertWidth: 130,
    hint: 'Delicate silver and pale gold laurel. Flip H to run it down the other margin.',
  },
  {
    id: 'clip-side-green-leaves',
    name: 'Green Leaves Side Border',
    group: 'side',
    width: 400,
    height: 1000,
    insertWidth: 130,
    hint: 'Fresh green leaf cluster for a school-certificate side margin.',
  },
  {
    id: 'clip-side-gold-filigree',
    name: 'Gold Filigree Side Border',
    group: 'side',
    width: 400,
    height: 1000,
    insertWidth: 120,
    hint: 'Classical gold scrollwork column — formal, symmetrical, mirrorable.',
  },
  {
    id: 'clip-side-crayon-dots',
    name: 'Crayon Confetti Side Border',
    group: 'side',
    width: 400,
    height: 1000,
    insertWidth: 130,
    hint: 'Pastel dots and stars in a vertical strip. Playful without shouting.',
  },
  {
    id: 'clip-side-bamboo-leaves',
    name: 'Bamboo Leaves Side Border',
    group: 'side',
    width: 400,
    height: 1000,
    insertWidth: 120,
    hint: 'Slender bamboo stems and leaves with a gold tie for a fresh cultural margin.',
  },
  {
    id: 'clip-side-navy-dots',
    name: 'Navy Dots Side Border',
    group: 'side',
    width: 400,
    height: 1000,
    insertWidth: 110,
    hint: 'Twin navy lines with gold and blue dots for a crisp certificate margin.',
  },
  {
    id: 'clip-side-maroon-scroll',
    name: 'Maroon Scroll Side Border',
    group: 'side',
    width: 400,
    height: 1000,
    insertWidth: 120,
    hint: 'Maroon and gold scrollwork with laurel accents for formal school awards.',
  },
  {
    id: 'clip-side-rainbow-stars',
    name: 'Rainbow Stars Side Border',
    group: 'side',
    width: 400,
    height: 1000,
    insertWidth: 120,
    hint: 'A playful vertical chain of pastel stars and dots for younger learners.',
  },
  {
    id: 'clip-side-emerald-geometric',
    name: 'Emerald Geometric Side Border',
    group: 'side',
    width: 400,
    height: 1000,
    insertWidth: 120,
    hint: 'Emerald chevrons and fine gold lines for a modern academic margin.',
  },
  {
    id: 'clip-side-pastel-wave',
    name: 'Pastel Wave Side Border',
    group: 'side',
    width: 400,
    height: 1000,
    insertWidth: 120,
    hint: 'Soft pastel waves with tiny stars for younger classrooms.',
  },

  // C. blank ribbon banners — the centre is empty on purpose
  {
    id: 'clip-ribbon-navy-stitched',
    name: 'Navy Stitched Ribbon',
    group: 'ribbons',
    width: 1200,
    height: 300,
    insertWidth: 460,
    hint: 'Blank navy banner with gold swallowtails. Layer your own heading over it.',
  },
  {
    id: 'clip-ribbon-split-gold',
    name: 'Navy & Gold Split Ribbon',
    group: 'ribbons',
    width: 1200,
    height: 300,
    insertWidth: 460,
    hint: 'Two-tone certificate banner — navy into gold, blank in the middle.',
  },
  {
    id: 'clip-ribbon-split-red',
    name: 'Navy & Red Split Ribbon',
    group: 'ribbons',
    width: 1200,
    height: 300,
    insertWidth: 460,
    hint: 'Stitched classroom banner in navy and crimson, ready for a name.',
  },
  {
    id: 'clip-ribbon-pastel-wave',
    name: 'Pastel Wave Ribbon',
    group: 'ribbons',
    width: 1200,
    height: 300,
    insertWidth: 460,
    hint: 'Softly arched sky-blue and sun-yellow banner for younger classes.',
  },
  {
    id: 'clip-ribbon-maroon-heritage',
    name: 'Maroon Heritage Ribbon',
    group: 'ribbons',
    width: 1200,
    height: 300,
    insertWidth: 460,
    hint: 'Formal maroon banner with gold trim for heritage and recognition sheets.',
  },
  {
    id: 'clip-ribbon-emerald-academic',
    name: 'Emerald Academic Ribbon',
    group: 'ribbons',
    width: 1200,
    height: 300,
    insertWidth: 460,
    hint: 'Emerald banner with a fine gold border for academic awards.',
  },
  {
    id: 'clip-ribbon-royal-blue',
    name: 'Royal Blue Award Ribbon',
    group: 'ribbons',
    width: 1200,
    height: 300,
    insertWidth: 460,
    hint: 'Royal blue satin banner with silver and pale gold trim.',
  },
  {
    id: 'clip-ribbon-kindergarten-rainbow',
    name: 'Kindergarten Rainbow Ribbon',
    group: 'ribbons',
    width: 1200,
    height: 300,
    insertWidth: 460,
    hint: 'Pastel rainbow ends and a broad blank center for young learners.',
  },
  {
    id: 'clip-ribbon-minimal-black',
    name: 'Minimal Black & Gold Ribbon',
    group: 'ribbons',
    width: 1200,
    height: 300,
    insertWidth: 460,
    hint: 'Matte black banner with a thin gold outline for formal awards.',
  },
  {
    id: 'clip-ribbon-cultural-weave',
    name: 'Cultural Weave Ribbon',
    group: 'ribbons',
    width: 1200,
    height: 300,
    insertWidth: 460,
    hint: 'Cream blank center with hablon-inspired woven ends in school colors.',
  },

  {
    id: 'clip-ribbon-maroon-gold',
    name: 'Maroon & Gold Stitched Ribbon',
    group: 'ribbons',
    width: 1200,
    height: 300,
    insertWidth: 460,
    hint: 'Blank DepEd-maroon banner with gold piping and swallowtails — ready for your heading.',
  },

  // D. dividers and seals
  {
    id: 'clip-div-gold-scroll',
    name: 'Gold Scroll Divider',
    group: 'dividers',
    width: 1200,
    height: 120,
    insertWidth: 420,
    hint: 'Filigree flourish with tapered hairlines that meet the margins.',
  },
  {
    id: 'clip-div-gold-diamond',
    name: 'Gold Dot Divider',
    group: 'dividers',
    width: 1200,
    height: 120,
    insertWidth: 420,
    hint: 'Minimal tapered rule with two gold dots framing an open centre.',
  },
  {
    id: 'clip-div-emerald-leaf',
    name: 'Emerald Leaf Divider',
    group: 'dividers',
    width: 1200,
    height: 120,
    insertWidth: 420,
    hint: 'Fine emerald rule with a small leaf flourish and gold accents.',
  },
  {
    id: 'clip-div-silver-dotted',
    name: 'Silver Dotted Divider',
    group: 'dividers',
    width: 1200,
    height: 120,
    insertWidth: 420,
    hint: 'Restrained silver and gold dotted rule for names and headings.',
  },
  {
    id: 'clip-div-navy-dashed',
    name: 'Navy Dashed Divider',
    group: 'dividers',
    width: 1200,
    height: 120,
    insertWidth: 420,
    hint: 'Fine navy dashed rule with a small gold diamond for crisp headings.',
  },
  {
    id: 'clip-div-maroon-flourish',
    name: 'Maroon Flourish Divider',
    group: 'dividers',
    width: 1200,
    height: 120,
    insertWidth: 420,
    hint: 'Ornate maroon and gold flourish for formal recognition sheets.',
  },
  {
    id: 'clip-div-rainbow-stars',
    name: 'Rainbow Stars Divider',
    group: 'dividers',
    width: 1200,
    height: 120,
    insertWidth: 420,
    hint: 'Playful pastel stars and dots for younger classrooms.',
  },
  {
    id: 'clip-div-cultural-weave',
    name: 'Cultural Weave Divider',
    group: 'dividers',
    width: 1200,
    height: 120,
    insertWidth: 420,
    hint: 'Hablon-inspired woven diamond on a fine gold rule.',
  },
  {
    id: 'clip-div-laurel-green',
    name: 'Green Laurel Divider',
    group: 'dividers',
    width: 1200,
    height: 120,
    insertWidth: 420,
    hint: 'Small green laurel branches and a gold berry on a fine rule.',
  },
  {
    id: 'clip-div-minimal-black',
    name: 'Minimal Black & Gold Divider',
    group: 'dividers',
    width: 1200,
    height: 120,
    insertWidth: 420,
    hint: 'Fine black rule with one gold diamond for modern formal sheets.',
  },
  {
    id: 'clip-seal-navy-rosette',
    name: 'Navy Rosette Seal',
    group: 'seals',
    width: 512,
    height: 512,
    insertWidth: 150,
    hint: 'Gold scalloped medallion with a navy ring and hanging ribbons.',
  },
  {
    id: 'clip-seal-blank-wreath',
    name: 'Blank Wreath Seal',
    group: 'seals',
    width: 512,
    height: 512,
    insertWidth: 150,
    hint: 'Empty white centre — drop your own text or a school logo inside it.',
  },
  {
    id: 'clip-seal-blue-ribbon',
    name: 'Blue Rosette Award',
    group: 'seals',
    width: 512,
    height: 512,
    insertWidth: 150,
    hint: 'Glossy blue pleated rosette with a gold star, for class awards.',
  },
  {
    id: 'clip-seal-gold-star',
    name: 'Gold Star Award Seal',
    group: 'seals',
    width: 512,
    height: 512,
    insertWidth: 150,
    hint: 'Gold scalloped medal with a navy star center for achievement awards.',
  },
  {
    id: 'clip-seal-maroon-heritage',
    name: 'Maroon Heritage Seal',
    group: 'seals',
    width: 512,
    height: 512,
    insertWidth: 150,
    hint: 'Maroon and gold circular seal with an academic shield center.',
  },
  {
    id: 'clip-seal-emerald-wreath',
    name: 'Emerald Wreath Seal',
    group: 'seals',
    width: 512,
    height: 512,
    insertWidth: 150,
    hint: 'Emerald laurel wreath with a gold star for academic recognition.',
  },
  {
    id: 'clip-seal-rainbow-sun',
    name: 'Rainbow Sun Seal',
    group: 'seals',
    width: 512,
    height: 512,
    insertWidth: 150,
    hint: 'Cheerful pastel sun medal for kindergarten and class celebrations.',
  },
  {
    id: 'clip-seal-royal-blue',
    name: 'Royal Blue Star Seal',
    group: 'seals',
    width: 512,
    height: 512,
    insertWidth: 150,
    hint: 'Royal blue and gold scalloped medal for academic honors.',
  },
  {
    id: 'clip-seal-blank-shield',
    name: 'Blank Shield Seal',
    group: 'seals',
    width: 512,
    height: 512,
    insertWidth: 150,
    hint: 'Gold and navy shield with a punched center for a school logo or text.',
  },
  {
    id: 'clip-seal-cultural-sun',
    name: 'Cultural Sun Seal',
    group: 'seals',
    width: 512,
    height: 512,
    insertWidth: 150,
    hint: 'Golden sun and woven diamond inspired by Philippine motifs.',
  },

  {
    id: 'clip-seal-maroon-gold',
    name: 'Maroon & Gold Blank Seal',
    group: 'seals',
    width: 512,
    height: 512,
    insertWidth: 150,
    hint: 'Scalloped DepEd-maroon laurel frame with a punched centre — drop text or a school logo inside.',
  },

  {
    id: 'clip-seal-emerald-star',
    name: 'Emerald & Gold Star Seal',
    group: 'seals',
    width: 512,
    height: 512,
    insertWidth: 150,
    hint: 'Emerald rosette medallion with an embossed gold star and laurel ring.',
  },

  // E. cartoon props — the only die-cut pieces
  {
    id: 'clip-prop-books-apple',
    name: 'Books & Apple',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 180,
    rimmed: true,
    hint: 'Stacked school books, a red apple and a pencil cup.',
  },
  {
    id: 'clip-prop-schoolhouse-ph',
    name: 'Schoolhouse',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 190,
    rimmed: true,
    hint: 'Red-roofed schoolhouse with a Philippine flag — for Brigada and enrolment sheets.',
  },
  {
    id: 'clip-prop-trophy',
    name: 'Gold Trophy',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 160,
    rimmed: true,
    hint: 'Gold cup on a wooden base, for contests and recognition.',
  },
  {
    id: 'clip-prop-grad-books',
    name: 'Graduation Cap & Books',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 180,
    rimmed: true,
    hint: 'Navy mortarboard with a gold tassel over a stack of books.',
  },
  {
    id: 'clip-prop-fountain-pen',
    name: 'Fountain Pen',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 170,
    rimmed: true,
    hint: 'Navy and gold pen with a detailed nib, for signing ceremonies.',
  },
  {
    id: 'clip-prop-academic-shield',
    name: 'Academic Shield',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 160,
    rimmed: true,
    hint: 'Navy and gold heraldic shield with an open book and torch.',
  },
  {
    id: 'clip-prop-smiling-star',
    name: 'Smiling Star',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 140,
    rimmed: true,
    hint: 'A happy gold star with sparkle rays — the reward for a good week.',
  },
  {
    id: 'clip-prop-globe-books',
    name: 'Globe & Books',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 180,
    rimmed: true,
    hint: 'A small globe on colorful books for geography and reading themes.',
  },
  {
    id: 'clip-prop-pencil-ruler',
    name: 'Pencil & Ruler',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 170,
    rimmed: true,
    hint: 'A cheerful pencil, ruler and eraser for math and writing activities.',
  },
  {
    id: 'clip-prop-backpack',
    name: 'School Backpack',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 180,
    rimmed: true,
    hint: 'A red and navy backpack for enrolment and back-to-school sheets.',
  },
  {
    id: 'clip-prop-academic-medal',
    name: 'Gold Honor Medal',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 165,
    rimmed: true,
    hint: 'Gold star medallion on a maroon-and-gold neck ribbon, for academic honors.',
  },

  {
    id: 'clip-prop-classroom-globe',
    name: 'Classroom Globe',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 175,
    rimmed: true,
    hint: 'Desktop world globe on a brass arm and wooden stand, turned toward Southeast Asia.',
  },

  {
    id: 'clip-prop-science-microscope',
    name: 'Science Microscope',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 170,
    rimmed: true,
    hint: 'Friendly navy and brass classroom microscope for STEM and science fairs.',
  },

  {
    id: 'clip-prop-art-palette',
    name: 'Art Palette & Brushes',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 180,
    rimmed: true,
    hint: 'Wooden paint palette with bright paint blobs and two brushes for art contests.',
  },

  {
    id: 'clip-prop-chalkboard-easel',
    name: 'Blank Green Chalkboard',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 220,
    rimmed: true,
    hint: 'Classroom easel with a clean blank green board — type your own welcome or announcement over it.',
  },

  {
    id: 'clip-prop-school-backpack',
    name: 'School Backpack',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 175,
    rimmed: true,
    hint: 'Blue and sun-yellow student backpack with notebook, pencil and ruler for Brigada and enrolment.',
  },

  {
    id: 'clip-prop-open-storybook',
    name: 'Open Book & Stars',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 195,
    rimmed: true,
    hint: 'Open crimson storybook with three golden stars rising from the pages, for reading awards.',
  },

  {
    id: 'clip-prop-honor-torch',
    name: 'Torch of Knowledge',
    group: 'props',
    width: 640,
    height: 640,
    insertWidth: 160,
    rimmed: true,
    hint: 'Ceremonial gold torch with flame and laurel sprigs for graduation and leadership.',
  },
];

export const SCHOOL_CLIPART_GROUPS: { id: SchoolClipartGroup; label: string }[] = [
  { id: 'corners', label: 'Corners' },
  { id: 'side', label: 'Side Borders' },
  { id: 'ribbons', label: 'Ribbons' },
  { id: 'dividers', label: 'Dividers' },
  { id: 'seals', label: 'Seals' },
  { id: 'props', label: 'School Props' },
];

/** `./assets/...` — the form every other catalogue stores, so both resolvers work unchanged. */
export const schoolClipartSrc = (item: SchoolClipart): string =>
  `./assets/cliparts/school/${item.id}.png`;

/**
 * How a piece lands on the page.
 *
 * Ornaments: clean alpha, `contain`, no sticker outline — the whole point of drawing them without a
 * rim. Props: sticker identity on (crop, effects, flip), outline width 0 because the white die-cut
 * is already in the PNG; adding the filter outline would trace a second rim around the first.
 */
export function schoolClipartInsertOptions(item: SchoolClipart): Partial<ImageElement> {
  const width = item.insertWidth;
  const height = Math.round((item.insertWidth * item.height) / item.width);
  return {
    name: item.name,
    width,
    height,
    objectFit: 'contain',
    aspectRatioLocked: true,
    borderWidth: 0,
    // Pre-cut art, pre-outlined art: nothing left for the renderer to contour.
    isSticker: false,
  };
}

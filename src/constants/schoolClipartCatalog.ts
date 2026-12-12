import type { StickerDef } from './stickerLibrary';
import type { SchoolClipart } from './schoolClipart';
import { SCHOOL_CLIPART, SCHOOL_CLIPART_HEARTS, schoolClipartSrc, schoolClipartThumbSrc } from './schoolClipart';

/**
 * The kit's words, in a chunk of their own.
 *
 * Every piece needs a name, a group and three numbers to be placed on a page — that is `SCHOOL_CLIPART_HEARTS`, and it
 * is small enough to travel with the sheet. What a piece *means* is only needed once somebody opens the Tools drawer or
 * searches the sticker library: the hint that becomes a tile's tooltip, the search synonyms, and the file that stands
 * behind the id. Fourteen kilobytes of gzip for a panel nobody has opened yet is a bad trade on a phone opening a
 * certificate template, so the words load with the panel instead.
 *
 * `src` and `thumb` stay written out here even though most of them follow the id. They are not derivable — the SVG half
 * of the kit keeps `.svg` where the older WebP pieces keep `.webp` — and a path this module computes wrong is a broken
 * tile with no compile error to catch it. Explicit paths, verified against the files on disk by `check:clipart`.
 *
 * The two halves join into one object rather than being passed around separately, because a caller that has the words
 * has the whole clipart. Nothing here is fetched over the network: both modules ship in the same build, so the
 * `await import` is a chunk boundary, not a round trip.
 */

/** The fields that are not geometry. */
export type ClipartWords = Pick<SchoolClipart, 'hint' | 'rimmed' | 'src' | 'thumb' | 'keywords'>;

const WORDS: Record<string, ClipartWords> = {
  'clip-corner-navy-gold': {
    hint: 'Formal navy and gold silk swoosh. Reads top-left; flip for the other three corners.',
  },
  'clip-corner-gold-dots': {
    hint: 'Metallic halftone fading inward — a modern corner that stays out of the type.',
  },
  'clip-corner-leaf-gold': {
    hint: 'Botanical laurel flourish for certificates and recognition sheets.',
  },
  'clip-corner-star-stitch': {
    hint: 'Playful blue stitched wave with gold stars — for Kinder to Grade 3.',
  },
  'clip-corner-maroon-heritage': {
    hint: 'Formal maroon silk ribbon with gold trim for heritage and recognition sheets.',
  },
  'clip-corner-emerald-geometric': {
    hint: 'Modern emerald and gold angular ribbons for a clean academic look.',
  },
  'clip-corner-pastel-rainbow': {
    hint: 'Soft rainbow arches with stars and dots for younger classes.',
  },
  'clip-corner-minimal-black-gold': {
    hint: 'Fine black and gold lines with a single diamond for formal awards.',
  },
  'clip-corner-bamboo-cultural': {
    hint: 'Bamboo leaves and woven-inspired accents for locally rooted school materials.',
  },
  'clip-corner-confetti-celebration': {
    hint: 'Bright confetti, stars and curls for achievements and celebrations.',
  },
  'clip-corner-maroon-gold': {
    hint: 'Formal DepEd-maroon and gold silk swoosh. Reads top-left; flip for the other three corners.',
  },
  'clip-side-silver-laurel': {
    hint: 'Delicate silver and pale gold laurel. Flip H to run it down the other margin.',
  },
  'clip-side-green-leaves': {
    hint: 'Fresh green leaf cluster for a school-certificate side margin.',
  },
  'clip-side-gold-filigree': {
    hint: 'Classical gold scrollwork column — formal, symmetrical, mirrorable.',
  },
  'clip-side-crayon-dots': {
    hint: 'Pastel dots and stars in a vertical strip. Playful without shouting.',
  },
  'clip-side-bamboo-leaves': {
    hint: 'Slender bamboo stems and leaves with a gold tie for a fresh cultural margin.',
  },
  'clip-side-navy-dots': {
    hint: 'Twin navy lines with gold and blue dots for a crisp certificate margin.',
  },
  'clip-side-maroon-scroll': {
    hint: 'Maroon and gold scrollwork with laurel accents for formal school awards.',
  },
  'clip-side-rainbow-stars': {
    hint: 'A playful vertical chain of pastel stars and dots for younger learners.',
  },
  'clip-side-emerald-geometric': {
    hint: 'Emerald chevrons and fine gold lines for a modern academic margin.',
  },
  'clip-side-pastel-wave': {
    hint: 'Soft pastel waves with tiny stars for younger classrooms.',
  },
  'clip-ribbon-navy-stitched': {
    hint: 'Blank navy banner with gold swallowtails. Layer your own heading over it.',
  },
  'clip-ribbon-split-gold': {
    hint: 'Two-tone certificate banner — navy into gold, blank in the middle.',
  },
  'clip-ribbon-split-red': {
    hint: 'Stitched classroom banner in navy and crimson, ready for a name.',
  },
  'clip-ribbon-pastel-wave': {
    hint: 'Softly arched sky-blue and sun-yellow banner for younger classes.',
  },
  'clip-ribbon-maroon-heritage': {
    hint: 'Formal maroon banner with gold trim for heritage and recognition sheets.',
  },
  'clip-ribbon-emerald-academic': {
    hint: 'Emerald banner with a fine gold border for academic awards.',
  },
  'clip-ribbon-royal-blue': {
    hint: 'Royal blue satin banner with silver and pale gold trim.',
  },
  'clip-ribbon-kindergarten-rainbow': {
    hint: 'Pastel rainbow ends and a broad blank center for young learners.',
  },
  'clip-ribbon-minimal-black': {
    hint: 'Matte black banner with a thin gold outline for formal awards.',
  },
  'clip-ribbon-cultural-weave': {
    hint: 'Cream blank center with hablon-inspired woven ends in school colors.',
  },
  'clip-ribbon-maroon-gold': {
    hint: 'Blank DepEd-maroon banner with gold piping and swallowtails — ready for your heading.',
  },
  'clip-div-gold-scroll': {
    hint: 'Filigree flourish with tapered hairlines that meet the margins.',
  },
  'clip-div-gold-diamond': {
    hint: 'Minimal tapered rule with two gold dots framing an open centre.',
  },
  'clip-div-emerald-leaf': {
    hint: 'Fine emerald rule with a small leaf flourish and gold accents.',
  },
  'clip-div-silver-dotted': {
    hint: 'Restrained silver and gold dotted rule for names and headings.',
  },
  'clip-div-navy-dashed': {
    hint: 'Fine navy dashed rule with a small gold diamond for crisp headings.',
  },
  'clip-div-maroon-flourish': {
    hint: 'Ornate maroon and gold flourish for formal recognition sheets.',
  },
  'clip-div-rainbow-stars': {
    hint: 'Playful pastel stars and dots for younger classrooms.',
  },
  'clip-div-cultural-weave': {
    hint: 'Hablon-inspired woven diamond on a fine gold rule.',
  },
  'clip-div-laurel-green': {
    hint: 'Small green laurel branches and a gold berry on a fine rule.',
  },
  'clip-div-minimal-black': {
    hint: 'Fine black rule with one gold diamond for modern formal sheets.',
  },
  'clip-seal-navy-rosette': {
    hint: 'Gold scalloped medallion with a navy ring and hanging ribbons.',
  },
  'clip-seal-blank-wreath': {
    hint: 'Empty white centre — drop your own text or a school logo inside it.',
  },
  'clip-seal-blue-ribbon': {
    hint: 'Glossy blue pleated rosette with a gold star, for class awards.',
  },
  'clip-seal-gold-star': {
    hint: 'Gold scalloped medal with a navy star center for achievement awards.',
  },
  'clip-seal-maroon-heritage': {
    hint: 'Maroon and gold circular seal with an academic shield center.',
  },
  'clip-seal-emerald-wreath': {
    hint: 'Emerald laurel wreath with a gold star for academic recognition.',
  },
  'clip-seal-rainbow-sun': {
    hint: 'Cheerful pastel sun medal for kindergarten and class celebrations.',
  },
  'clip-seal-royal-blue': {
    hint: 'Royal blue and gold scalloped medal for academic honors.',
  },
  'clip-seal-blank-shield': {
    hint: 'Gold and navy shield with a punched center for a school logo or text.',
  },
  'clip-seal-cultural-sun': {
    hint: 'Golden sun and woven diamond inspired by Philippine motifs.',
  },
  'clip-seal-maroon-gold': {
    hint: 'Scalloped DepEd-maroon laurel frame with a punched centre — drop text or a school logo inside.',
  },
  'clip-seal-emerald-star': {
    hint: 'Emerald rosette medallion with an embossed gold star and laurel ring.',
  },
  'clip-prop-books-apple': {
    hint: 'Stacked school books, a red apple and a pencil cup.',
    rimmed: true,
  },
  'clip-prop-schoolhouse-ph': {
    hint: 'Red-roofed schoolhouse with a Philippine flag — for Brigada and enrolment sheets.',
    rimmed: true,
  },
  'clip-prop-trophy': {
    hint: 'Gold cup on a wooden base, for contests and recognition.',
    rimmed: true,
  },
  'clip-prop-grad-books': {
    hint: 'Navy mortarboard with a gold tassel over a stack of books.',
    rimmed: true,
  },
  'clip-prop-fountain-pen': {
    hint: 'Navy and gold pen with a detailed nib, for signing ceremonies.',
    rimmed: true,
  },
  'clip-prop-academic-shield': {
    hint: 'Navy and gold heraldic shield with an open book and torch.',
    rimmed: true,
  },
  'clip-prop-smiling-star': {
    hint: 'A happy gold star with sparkle rays — the reward for a good week.',
    rimmed: true,
  },
  'clip-prop-globe-books': {
    hint: 'A small globe on colorful books for geography and reading themes.',
    rimmed: true,
  },
  'clip-prop-pencil-ruler': {
    hint: 'A cheerful pencil, ruler and eraser for math and writing activities.',
    rimmed: true,
  },
  'clip-prop-backpack': {
    hint: 'A red and navy backpack for enrolment and back-to-school sheets.',
    rimmed: true,
  },
  'clip-prop-academic-medal': {
    hint: 'Gold star medallion on a maroon-and-gold neck ribbon, for academic honors.',
    rimmed: true,
  },
  'clip-prop-classroom-globe': {
    hint: 'Desktop world globe on a brass arm and wooden stand, turned toward Southeast Asia.',
    rimmed: true,
  },
  'clip-prop-science-microscope': {
    hint: 'Friendly navy and brass classroom microscope for STEM and science fairs.',
    rimmed: true,
  },
  'clip-prop-art-palette': {
    hint: 'Wooden paint palette with bright paint blobs and two brushes for art contests.',
    rimmed: true,
  },
  'clip-prop-chalkboard-easel': {
    hint: 'Classroom easel with a clean blank green board — type your own welcome or announcement over it.',
    rimmed: true,
  },
  'clip-prop-school-backpack': {
    hint: 'Blue and sun-yellow student backpack with notebook, pencil and ruler for Brigada and enrolment.',
    rimmed: true,
  },
  'clip-prop-open-storybook': {
    hint: 'Open crimson storybook with three golden stars rising from the pages, for reading awards.',
    rimmed: true,
  },
  'clip-prop-honor-torch': {
    hint: 'Ceremonial gold torch with flame and laurel sprigs for graduation and leadership.',
    rimmed: true,
  },
  "sc-academic-apple-v1": {
    hint: "A clear, high-contrast apple icon for classroom, reading and back-to-school pages.",
    src: "./assets/cliparts/school/sc-academic-apple-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-academic-apple-v1.webp",
    keywords: ["apple", "fruit", "teacher", "school", "red", "leaf"],
  },
  "sc-academic-pencil-v1": {
    hint: "Crossed pencils for writing, drawing and school-supply visuals.",
    src: "./assets/cliparts/school/sc-academic-pencil-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-academic-pencil-v1.webp",
    keywords: ["pencil", "pencils", "writing", "school supplies", "stationery"],
  },
  "sc-academic-open-book-v1": {
    hint: "Open reading book with blank pages and a bright cover.",
    src: "./assets/cliparts/school/sc-academic-open-book-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-academic-open-book-v1.webp",
    keywords: ["book", "open book", "reading", "literacy", "story"],
  },
  "sc-academic-lightbulb-idea-v1": {
    hint: "A lightbulb with rays for ideas, thinking and creativity.",
    src: "./assets/cliparts/school/sc-academic-lightbulb-idea-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-academic-lightbulb-idea-v1.webp",
    keywords: ["lightbulb", "idea", "thinking", "creativity", "invention"],
  },
  "sc-academic-magnifying-glass-v1": {
    hint: "Inquiry icon for investigating, observing and asking questions.",
    src: "./assets/cliparts/school/sc-academic-magnifying-glass-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-academic-magnifying-glass-v1.webp",
    keywords: ["magnifying glass", "inquiry", "investigate", "observe", "science"],
  },
  "sc-academic-globe-v1": {
    hint: "Colorful globe for geography, earth science and world learning.",
    src: "./assets/cliparts/school/sc-academic-globe-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-academic-globe-v1.webp",
    keywords: ["globe", "earth", "geography", "world", "learning"],
  },
  "sc-academic-graduation-cap-v1": {
    hint: "Graduation cap and tassel for learning and achievement.",
    src: "./assets/cliparts/school/sc-academic-graduation-cap-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-academic-graduation-cap-v1.webp",
    keywords: ["graduation", "cap", "achievement", "school", "learning"],
  },
  "sc-academic-ruler-v1": {
    hint: "Bright ruler for measurement and school-supply designs.",
    src: "./assets/cliparts/school/sc-academic-ruler-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-academic-ruler-v1.webp",
    keywords: ["ruler", "measure", "measurement", "length", "math"],
  },
  "sc-academic-scissors-v1": {
    hint: "Rounded-tip scissors for classroom crafts and supply lists.",
    src: "./assets/cliparts/school/sc-academic-scissors-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-academic-scissors-v1.webp",
    keywords: ["scissors", "safe", "cutting", "craft", "supplies"],
  },
  "sc-academic-paperclip-v1": {
    hint: "Paperclip and star for organizing school papers.",
    src: "./assets/cliparts/school/sc-academic-paperclip-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-academic-paperclip-v1.webp",
    keywords: ["paperclip", "stationery", "organization", "school supplies"],
  },
  "sc-routine-raise-hand-v1": {
    hint: "Student raises a hand to ask a question or take a turn.",
    src: "./assets/cliparts/school/sc-routine-raise-hand-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-routine-raise-hand-v1.webp",
    keywords: ["raise hand", "participate", "speak", "question", "student"],
  },
  "sc-routine-listening-ears-v1": {
    hint: "Simple listening cue for attention and classroom directions.",
    src: "./assets/cliparts/school/sc-routine-listening-ears-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-routine-listening-ears-v1.webp",
    keywords: ["listening", "ears", "attention", "hear", "directions"],
  },
  "sc-routine-line-up-v1": {
    hint: "Three students wait calmly in line for a transition.",
    src: "./assets/cliparts/school/sc-routine-line-up-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-routine-line-up-v1.webp",
    keywords: ["line up", "queue", "wait", "transition", "students"],
  },
  "sc-routine-wash-hands-v1": {
    hint: "Soap and running water show a clear handwashing routine.",
    src: "./assets/cliparts/school/sc-routine-wash-hands-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-routine-wash-hands-v1.webp",
    keywords: ["wash hands", "handwashing", "soap", "hygiene", "health"],
  },
  "sc-routine-quiet-work-v1": {
    hint: "Focused student writing quietly at a desk.",
    src: "./assets/cliparts/school/sc-routine-quiet-work-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-routine-quiet-work-v1.webp",
    keywords: ["quiet", "work", "focus", "writing", "student"],
  },
  "sc-routine-daily-schedule-v1": {
    hint: "Picture-only sequence for morning, reading and lunch.",
    src: "./assets/cliparts/school/sc-routine-daily-schedule-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-routine-daily-schedule-v1.webp",
    keywords: ["daily schedule", "visual schedule", "sequence", "morning", "reading", "lunch"],
  },
  "sc-routine-clean-up-v1": {
    hint: "Student puts blocks away in a toy basket.",
    src: "./assets/cliparts/school/sc-routine-clean-up-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-routine-clean-up-v1.webp",
    keywords: ["clean up", "tidy", "blocks", "toys", "transition"],
  },
  "sc-routine-take-turns-v1": {
    hint: "Two students pass a toy with arrows showing turn-taking.",
    src: "./assets/cliparts/school/sc-routine-take-turns-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-routine-take-turns-v1.webp",
    keywords: ["take turns", "sharing", "cooperation", "play", "students"],
  },
  "sc-routine-walking-feet-v1": {
    hint: "Footsteps and walking shoes cue safe indoor movement.",
    src: "./assets/cliparts/school/sc-routine-walking-feet-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-routine-walking-feet-v1.webp",
    keywords: ["walking feet", "walk", "hallway", "safety", "transition"],
  },
  "sc-routine-ready-backpack-v1": {
    hint: "Student wears a backpack and carries a lunch bag.",
    src: "./assets/cliparts/school/sc-routine-ready-backpack-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-routine-ready-backpack-v1.webp",
    keywords: ["backpack", "ready", "transition", "lunch bag", "student"],
  },
  "sc-math-number-line-v1": {
    hint: "Number line from zero to four with clear ticks and labels.",
    src: "./assets/cliparts/school/sc-math-number-line-v1.svg",
    thumb: "./assets/cliparts/school/sc-math-number-line-v1.svg",
    keywords: ["number line", "numbers", "counting", "sequence", "worksheet"],
  },
  "sc-math-base-ten-blocks-v1": {
    hint: "Place-value visuals showing a hundred flat, tens rods and unit cubes.",
    src: "./assets/cliparts/school/sc-math-base-ten-blocks-v1.svg",
    thumb: "./assets/cliparts/school/sc-math-base-ten-blocks-v1.svg",
    keywords: ["base ten", "place value", "hundreds", "tens", "ones", "blocks"],
  },
  "sc-math-fraction-pie-v1": {
    hint: "A divided circle with three of four sections colored.",
    src: "./assets/cliparts/school/sc-math-fraction-pie-v1.svg",
    thumb: "./assets/cliparts/school/sc-math-fraction-pie-v1.svg",
    keywords: ["fraction", "pie", "three quarters", "quarter", "parts"],
  },
  "sc-math-analog-clock-v1": {
    hint: "Analog clock face showing three o’clock.",
    src: "./assets/cliparts/school/sc-math-analog-clock-v1.svg",
    thumb: "./assets/cliparts/school/sc-math-analog-clock-v1.svg",
    keywords: ["clock", "time", "analog", "three oclock", "schedule"],
  },
  "sc-math-2d-shapes-v1": {
    hint: "A colorful set of flat geometric shapes for shape recognition.",
    src: "./assets/cliparts/school/sc-math-2d-shapes-v1.svg",
    thumb: "./assets/cliparts/school/sc-math-2d-shapes-v1.svg",
    keywords: ["2d shapes", "circle", "square", "triangle", "rectangle", "geometry"],
  },
  "sc-math-3d-shapes-v1": {
    hint: "Illustrations of a cube, sphere, cone and cylinder.",
    src: "./assets/cliparts/school/sc-math-3d-shapes-v1.svg",
    thumb: "./assets/cliparts/school/sc-math-3d-shapes-v1.svg",
    keywords: ["3d shapes", "cube", "sphere", "cone", "cylinder", "geometry"],
  },
  "sc-math-bar-graph-v1": {
    hint: "Four-color bar graph for introducing data and comparisons.",
    src: "./assets/cliparts/school/sc-math-bar-graph-v1.svg",
    thumb: "./assets/cliparts/school/sc-math-bar-graph-v1.svg",
    keywords: ["bar graph", "chart", "data", "graph", "compare"],
  },
  "sc-math-ruler-v1": {
    hint: "Marked ruler with numbered units for measuring length.",
    src: "./assets/cliparts/school/sc-math-ruler-v1.svg",
    thumb: "./assets/cliparts/school/sc-math-ruler-v1.svg",
    keywords: ["ruler", "measure", "length", "units", "measurement"],
  },
  "sc-math-counting-counters-v1": {
    hint: "Red and blue counters arranged in countable groups.",
    src: "./assets/cliparts/school/sc-math-counting-counters-v1.svg",
    thumb: "./assets/cliparts/school/sc-math-counting-counters-v1.svg",
    keywords: ["counters", "count", "addition", "groups", "number sense"],
  },
  "sc-math-pattern-blocks-v1": {
    hint: "Colored pattern blocks for composing geometric designs.",
    src: "./assets/cliparts/school/sc-math-pattern-blocks-v1.svg",
    thumb: "./assets/cliparts/school/sc-math-pattern-blocks-v1.svg",
    keywords: ["pattern blocks", "geometry", "hexagon", "triangle", "rhombus"],
  },
  "sc-science-beaker-v1": {
    hint: "A laboratory beaker with liquid, measurement marks and bubbles.",
    src: "./assets/cliparts/school/sc-science-beaker-v1.svg",
    thumb: "./assets/cliparts/school/sc-science-beaker-v1.svg",
    keywords: ["beaker", "lab", "experiment", "chemistry", "liquid"],
  },
  "sc-science-microscope-v1": {
    hint: "Classroom microscope for observing small specimens.",
    src: "./assets/cliparts/school/sc-science-microscope-v1.svg",
    thumb: "./assets/cliparts/school/sc-science-microscope-v1.svg",
    keywords: ["microscope", "observe", "lab", "science", "inquiry"],
  },
  "sc-science-plant-life-cycle-v1": {
    hint: "A visual sequence from seed to sprout to flower and back to seed.",
    src: "./assets/cliparts/school/sc-science-plant-life-cycle-v1.svg",
    thumb: "./assets/cliparts/school/sc-science-plant-life-cycle-v1.svg",
    keywords: ["plant", "life cycle", "seed", "sprout", "flower", "growth"],
  },
  "sc-science-butterfly-cycle-v1": {
    hint: "Egg, caterpillar, chrysalis and butterfly arranged in a cycle.",
    src: "./assets/cliparts/school/sc-science-butterfly-cycle-v1.svg",
    thumb: "./assets/cliparts/school/sc-science-butterfly-cycle-v1.svg",
    keywords: ["butterfly", "life cycle", "egg", "caterpillar", "chrysalis", "metamorphosis"],
  },
  "sc-science-water-cycle-v1": {
    hint: "Clouds, rain, sun, mountains and arrows illustrate the water cycle.",
    src: "./assets/cliparts/school/sc-science-water-cycle-v1.svg",
    thumb: "./assets/cliparts/school/sc-science-water-cycle-v1.svg",
    keywords: ["water cycle", "evaporation", "cloud", "rain", "weather", "water"],
  },
  "sc-science-solar-system-v1": {
    hint: "Bright sun and orbiting planets for space and astronomy lessons.",
    src: "./assets/cliparts/school/sc-science-solar-system-v1.svg",
    thumb: "./assets/cliparts/school/sc-science-solar-system-v1.svg",
    keywords: ["solar system", "planets", "sun", "space", "astronomy"],
  },
  "sc-science-weather-symbols-v1": {
    hint: "Sun, rain cloud, snowflake and wind symbols for weather charts.",
    src: "./assets/cliparts/school/sc-science-weather-symbols-v1.svg",
    thumb: "./assets/cliparts/school/sc-science-weather-symbols-v1.svg",
    keywords: ["weather", "sun", "cloud", "rain", "snow", "wind", "forecast"],
  },
  "sc-science-magnet-v1": {
    hint: "A horseshoe magnet attracting small metal paper clips.",
    src: "./assets/cliparts/school/sc-science-magnet-v1.svg",
    thumb: "./assets/cliparts/school/sc-science-magnet-v1.svg",
    keywords: ["magnet", "magnetism", "paper clips", "force", "science"],
  },
  "sc-science-plant-parts-v1": {
    hint: "Flowering plant with visible roots, stem, leaves and flower.",
    src: "./assets/cliparts/school/sc-science-plant-parts-v1.svg",
    thumb: "./assets/cliparts/school/sc-science-plant-parts-v1.svg",
    keywords: ["plant parts", "roots", "stem", "leaves", "flower", "botany"],
  },
  "sc-science-cell-v1": {
    hint: "High-contrast cross-section of a simple animal cell and organelles.",
    src: "./assets/cliparts/school/sc-science-cell-v1.svg",
    thumb: "./assets/cliparts/school/sc-science-cell-v1.svg",
    keywords: ["cell", "animal cell", "nucleus", "biology", "organelles"],
  },
  "sc-language-speech-bubbles-v1": {
    hint: "Blank speech bubbles for dialogue and discussion visuals.",
    src: "./assets/cliparts/school/sc-language-speech-bubbles-v1.svg",
    thumb: "./assets/cliparts/school/sc-language-speech-bubbles-v1.svg",
    keywords: ["speech bubbles", "dialogue", "speaking", "conversation", "discussion"],
  },
  "sc-language-alphabet-blocks-v1": {
    hint: "Three bright blocks with clear A, B and C letterforms.",
    src: "./assets/cliparts/school/sc-language-alphabet-blocks-v1.svg",
    thumb: "./assets/cliparts/school/sc-language-alphabet-blocks-v1.svg",
    keywords: ["alphabet", "letters", "blocks", "abc", "phonics"],
  },
  "sc-language-punctuation-v1": {
    hint: "High-contrast exclamation, question, period and comma marks.",
    src: "./assets/cliparts/school/sc-language-punctuation-v1.svg",
    thumb: "./assets/cliparts/school/sc-language-punctuation-v1.svg",
    keywords: ["punctuation", "exclamation", "question", "period", "comma", "grammar"],
  },
  "sc-language-story-mountain-v1": {
    hint: "Blank story arc organizer showing a beginning, rising action, peak and ending.",
    src: "./assets/cliparts/school/sc-language-story-mountain-v1.svg",
    thumb: "./assets/cliparts/school/sc-language-story-mountain-v1.svg",
    keywords: ["story mountain", "story arc", "plot", "organizer", "beginning", "climax"],
  },
  "sc-language-word-tiles-v1": {
    hint: "Letter tiles spelling CAT with clear letter-sound cues.",
    src: "./assets/cliparts/school/sc-language-word-tiles-v1.svg",
    thumb: "./assets/cliparts/school/sc-language-word-tiles-v1.svg",
    keywords: ["word tiles", "phonics", "letters", "spelling", "cat", "word building"],
  },
  "sc-language-sentence-strip-v1": {
    hint: "A lined writing strip with a pencil and plenty of blank space.",
    src: "./assets/cliparts/school/sc-language-sentence-strip-v1.svg",
    thumb: "./assets/cliparts/school/sc-language-sentence-strip-v1.svg",
    keywords: ["sentence", "writing", "lines", "worksheet", "composition"],
  },
  "sc-language-bookmark-v1": {
    hint: "Bright bookmark with a simple star and ribbon shape.",
    src: "./assets/cliparts/school/sc-language-bookmark-v1.svg",
    thumb: "./assets/cliparts/school/sc-language-bookmark-v1.svg",
    keywords: ["bookmark", "reading", "literacy", "book"],
  },
  "sc-language-dictionary-v1": {
    hint: "Open reference book with blank lines and alphabet tabs.",
    src: "./assets/cliparts/school/sc-language-dictionary-v1.svg",
    thumb: "./assets/cliparts/school/sc-language-dictionary-v1.svg",
    keywords: ["dictionary", "reference", "vocabulary", "alphabet", "book"],
  },
  "sc-language-quotation-marks-v1": {
    hint: "Large quotation marks for dialogue and direct-speech lessons.",
    src: "./assets/cliparts/school/sc-language-quotation-marks-v1.svg",
    thumb: "./assets/cliparts/school/sc-language-quotation-marks-v1.svg",
    keywords: ["quotation marks", "quotes", "speech", "direct speech", "dialogue"],
  },
  "sc-language-rhyming-pairs-v1": {
    hint: "Cat and hat picture cards with matching ending sounds.",
    src: "./assets/cliparts/school/sc-language-rhyming-pairs-v1.svg",
    thumb: "./assets/cliparts/school/sc-language-rhyming-pairs-v1.svg",
    keywords: ["rhyming", "rhyme", "phonics", "cat", "hat", "word families"],
  },
  "sc-reward-gold-star-v1": {
    hint: "Gold star reward for effort, progress and achievement.",
    src: "./assets/cliparts/school/sc-reward-gold-star-v1.svg",
    thumb: "./assets/cliparts/school/sc-reward-gold-star-v1.svg",
    keywords: ["gold star", "award", "achievement", "success", "feedback"],
  },
  "sc-reward-smiley-v1": {
    hint: "Friendly smiling face for positive feedback and encouragement.",
    src: "./assets/cliparts/school/sc-reward-smiley-v1.svg",
    thumb: "./assets/cliparts/school/sc-reward-smiley-v1.svg",
    keywords: ["smiley", "smile", "face", "feedback", "encouragement"],
  },
  "sc-reward-thumbs-up-v1": {
    hint: "Clear thumbs-up symbol for approval and positive feedback.",
    src: "./assets/cliparts/school/sc-reward-thumbs-up-v1.svg",
    thumb: "./assets/cliparts/school/sc-reward-thumbs-up-v1.svg",
    keywords: ["thumbs up", "good job", "approval", "positive feedback"],
  },
  "sc-reward-trophy-v1": {
    hint: "Bright trophy for celebrating progress and accomplishment.",
    src: "./assets/cliparts/school/sc-reward-trophy-v1.svg",
    thumb: "./assets/cliparts/school/sc-reward-trophy-v1.svg",
    keywords: ["trophy", "award", "winner", "achievement", "reward"],
  },
  "sc-reward-award-ribbon-v1": {
    hint: "Rosette and ribbon for a classroom award or recognition.",
    src: "./assets/cliparts/school/sc-reward-award-ribbon-v1.svg",
    thumb: "./assets/cliparts/school/sc-reward-award-ribbon-v1.svg",
    keywords: ["ribbon", "rosette", "award", "recognition", "medal"],
  },
  "sc-reward-great-job-stamp-v1": {
    hint: "Precisely typeset Great Job stamp for worksheets and feedback.",
    src: "./assets/cliparts/school/sc-reward-great-job-stamp-v1.svg",
    thumb: "./assets/cliparts/school/sc-reward-great-job-stamp-v1.svg",
    keywords: ["great job", "stamp", "praise", "feedback", "worksheet"],
  },
  "sc-reward-check-work-stamp-v1": {
    hint: "A clear check-your-work stamp paired with a checkmark.",
    src: "./assets/cliparts/school/sc-reward-check-work-stamp-v1.svg",
    thumb: "./assets/cliparts/school/sc-reward-check-work-stamp-v1.svg",
    keywords: ["check your work", "stamp", "review", "checklist", "feedback"],
  },
  "sc-reward-heart-praise-v1": {
    hint: "Heart with a checkmark for kind, encouraging feedback.",
    src: "./assets/cliparts/school/sc-reward-heart-praise-v1.svg",
    thumb: "./assets/cliparts/school/sc-reward-heart-praise-v1.svg",
    keywords: ["heart", "praise", "kindness", "encouragement", "checkmark"],
  },
  "sc-reward-progress-stars-v1": {
    hint: "Two filled stars and one open star above a progress bar.",
    src: "./assets/cliparts/school/sc-reward-progress-stars-v1.svg",
    thumb: "./assets/cliparts/school/sc-reward-progress-stars-v1.svg",
    keywords: ["progress", "stars", "effort", "goal", "feedback"],
  },
  "sc-reward-goal-target-v1": {
    hint: "Bullseye target with arrow for setting and reaching goals.",
    src: "./assets/cliparts/school/sc-reward-goal-target-v1.svg",
    thumb: "./assets/cliparts/school/sc-reward-goal-target-v1.svg",
    keywords: ["target", "goal", "focus", "achievement", "feedback"],
  },
  "sc-organizer-venn-v1": {
    hint: "Two overlapping blank circles for compare-and-contrast work.",
    src: "./assets/cliparts/school/sc-organizer-venn-v1.svg",
    thumb: "./assets/cliparts/school/sc-organizer-venn-v1.svg",
    keywords: ["venn", "compare", "contrast", "organizer", "worksheet"],
  },
  "sc-organizer-mind-map-v1": {
    hint: "A central topic node with five empty branches.",
    src: "./assets/cliparts/school/sc-organizer-mind-map-v1.svg",
    thumb: "./assets/cliparts/school/sc-organizer-mind-map-v1.svg",
    keywords: ["mind map", "web", "brainstorm", "organizer", "ideas"],
  },
  "sc-organizer-kwl-chart-v1": {
    hint: "Know, Want to Know and Learned columns with writing space.",
    src: "./assets/cliparts/school/sc-organizer-kwl-chart-v1.svg",
    thumb: "./assets/cliparts/school/sc-organizer-kwl-chart-v1.svg",
    keywords: ["kwl", "know", "want", "learned", "chart", "reading"],
  },
  "sc-organizer-timeline-v1": {
    hint: "Four event points with alternating blank note cards.",
    src: "./assets/cliparts/school/sc-organizer-timeline-v1.svg",
    thumb: "./assets/cliparts/school/sc-organizer-timeline-v1.svg",
    keywords: ["timeline", "events", "sequence", "history", "organizer"],
  },
  "sc-organizer-flowchart-v1": {
    hint: "Start, process, decision and end shapes with connecting arrows.",
    src: "./assets/cliparts/school/sc-organizer-flowchart-v1.svg",
    thumb: "./assets/cliparts/school/sc-organizer-flowchart-v1.svg",
    keywords: ["flowchart", "sequence", "process", "decision", "organizer"],
  },
  "sc-organizer-cause-effect-v1": {
    hint: "Three blank cause boxes connect to one effect box.",
    src: "./assets/cliparts/school/sc-organizer-cause-effect-v1.svg",
    thumb: "./assets/cliparts/school/sc-organizer-cause-effect-v1.svg",
    keywords: ["cause", "effect", "reason", "result", "organizer"],
  },
  "sc-organizer-t-chart-v1": {
    hint: "Two-column organizer for sorting and comparing ideas.",
    src: "./assets/cliparts/school/sc-organizer-t-chart-v1.svg",
    thumb: "./assets/cliparts/school/sc-organizer-t-chart-v1.svg",
    keywords: ["t chart", "compare", "sort", "organizer", "worksheet"],
  },
  "sc-organizer-five-ws-v1": {
    hint: "Prompted boxes for who, what, when, where, why and how.",
    src: "./assets/cliparts/school/sc-organizer-five-ws-v1.svg",
    thumb: "./assets/cliparts/school/sc-organizer-five-ws-v1.svg",
    keywords: ["5w", "who", "what", "when", "where", "why", "how", "questions"],
  },
  "sc-border-notebook-paper-v1": {
    hint: "Full-page lined paper with a red margin and binder holes.",
    src: "./assets/cliparts/school/sc-border-notebook-paper-v1.svg",
    thumb: "./assets/cliparts/school/sc-border-notebook-paper-v1.svg",
    keywords: ["notebook", "paper", "lined", "writing", "worksheet", "background"],
  },
  "sc-border-chalkboard-v1": {
    hint: "Green chalkboard with a wood frame and blank writing area.",
    src: "./assets/cliparts/school/sc-border-chalkboard-v1.svg",
    thumb: "./assets/cliparts/school/sc-border-chalkboard-v1.svg",
    keywords: ["chalkboard", "blackboard", "frame", "background", "classroom"],
  },
  "sc-border-whiteboard-v1": {
    hint: "Clean whiteboard with tray and markers.",
    src: "./assets/cliparts/school/sc-border-whiteboard-v1.svg",
    thumb: "./assets/cliparts/school/sc-border-whiteboard-v1.svg",
    keywords: ["whiteboard", "board", "frame", "background", "classroom"],
  },
  "sc-border-ink-doodle-v1": {
    hint: "Black-and-white doodle frame with an open center for worksheet content.",
    src: "./assets/cliparts/school/sc-border-ink-doodle-v1.svg",
    thumb: "./assets/cliparts/school/sc-border-ink-doodle-v1.svg",
    keywords: ["doodle", "border", "black and white", "ink saving", "worksheet", "frame"],
  },
  "sc-border-autumn-leaves-v1": {
    hint: "Transparent border decorated with warm fall leaves.",
    src: "./assets/cliparts/school/sc-border-autumn-leaves-v1.svg",
    thumb: "./assets/cliparts/school/sc-border-autumn-leaves-v1.svg",
    keywords: ["autumn", "fall", "leaves", "border", "seasonal", "frame"],
  },
  "sc-border-snowflakes-v1": {
    hint: "Cool blue snowflake frame with an open center.",
    src: "./assets/cliparts/school/sc-border-snowflakes-v1.svg",
    thumb: "./assets/cliparts/school/sc-border-snowflakes-v1.svg",
    keywords: ["snowflake", "winter", "border", "seasonal", "frame"],
  },
  "sc-border-flower-vine-v1": {
    hint: "Green vine and bright flowers form a light seasonal frame.",
    src: "./assets/cliparts/school/sc-border-flower-vine-v1.svg",
    thumb: "./assets/cliparts/school/sc-border-flower-vine-v1.svg",
    keywords: ["flowers", "vine", "spring", "border", "seasonal", "frame"],
  },
  "sc-border-confetti-v1": {
    hint: "Bright confetti and stars around a transparent center.",
    src: "./assets/cliparts/school/sc-border-confetti-v1.svg",
    thumb: "./assets/cliparts/school/sc-border-confetti-v1.svg",
    keywords: ["confetti", "stars", "celebration", "border", "frame"],
  },
  "sc-character-woman-teacher-v1": {
    hint: "Adult teacher holding an open picture book and welcoming students.",
    src: "./assets/cliparts/school/sc-character-woman-teacher-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-character-woman-teacher-v1.webp",
    keywords: ["teacher", "woman", "adult", "reading", "book", "educator", "people"],
  },
  "sc-character-man-teacher-v1": {
    hint: "Adult teacher with a lesson book and pencil.",
    src: "./assets/cliparts/school/sc-character-man-teacher-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-character-man-teacher-v1.webp",
    keywords: ["teacher", "man", "adult", "male", "educator", "school", "people"],
  },
  "sc-character-wheelchair-student-v1": {
    hint: "A student reading in a blue wheelchair, shown actively and respectfully.",
    src: "./assets/cliparts/school/sc-character-wheelchair-student-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-character-wheelchair-student-v1.webp",
    keywords: ["student", "wheelchair", "accessibility", "inclusion", "reading", "book", "people"],
  },
  "sc-character-raised-hand-student-v1": {
    hint: "Young student raises a hand to join a class discussion.",
    src: "./assets/cliparts/school/sc-character-raised-hand-student-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-character-raised-hand-student-v1.webp",
    keywords: ["student", "child", "raise hand", "participation", "classroom", "people"],
  },
  "sc-character-classmates-collaborate-v1": {
    hint: "Three students share a book and work together.",
    src: "./assets/cliparts/school/sc-character-classmates-collaborate-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-character-classmates-collaborate-v1.webp",
    keywords: ["students", "classmates", "collaboration", "group", "book", "reading", "people"],
  },
  "sc-character-reading-circle-v1": {
    hint: "Teacher reads aloud to two children.",
    src: "./assets/cliparts/school/sc-character-reading-circle-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-character-reading-circle-v1.webp",
    keywords: ["teacher", "students", "reading circle", "read aloud", "children", "people"],
  },
  "sc-character-hijab-reader-v1": {
    hint: "Student in a bright blue hijab holds two colorful books.",
    src: "./assets/cliparts/school/sc-character-hijab-reader-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-character-hijab-reader-v1.webp",
    keywords: ["student", "girl", "hijab", "reader", "books", "inclusion", "people"],
  },
  "sc-character-hearing-aid-student-v1": {
    hint: "Student with a visible hearing aid reads a bright green book.",
    src: "./assets/cliparts/school/sc-character-hearing-aid-student-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-character-hearing-aid-student-v1.webp",
    keywords: ["student", "boy", "hearing aid", "accessibility", "inclusion", "reading", "people"],
  },
  "sc-character-aac-learner-v1": {
    hint: "Student uses a tablet with simple picture symbols to communicate.",
    src: "./assets/cliparts/school/sc-character-aac-learner-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-character-aac-learner-v1.webp",
    keywords: ["student", "aac", "communication tablet", "inclusion", "accessibility", "people"],
  },
  "sc-character-student-artist-v1": {
    hint: "Student holds a paintbrush and palette for an art activity.",
    src: "./assets/cliparts/school/sc-character-student-artist-v1.webp",
    thumb: "./assets/cliparts/school/thumbs/sc-character-student-artist-v1.webp",
    keywords: ["student", "boy", "artist", "paintbrush", "palette", "creative", "people"],
  },
  "sc-arts-acoustic-guitar-v1": {
    hint: "A warm, colorful acoustic guitar illustration for music lessons and performance pages.",
    src: "./assets/cliparts/school/sc-arts-acoustic-guitar-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-arts-acoustic-guitar-v1.webp",
    keywords: ["guitar", "instrument", "music", "strings", "performing arts", "acoustic"],
  },
  "sc-arts-hand-drum-v1": {
    hint: "A cheerful hand drum with a bright rim and bold drumhead.",
    src: "./assets/cliparts/school/sc-arts-hand-drum-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-arts-hand-drum-v1.webp",
    keywords: ["drum", "percussion", "instrument", "music", "rhythm", "performing arts"],
  },
  "sc-arts-xylophone-v1": {
    hint: "Rainbow tone bars on a small classroom xylophone with two mallets.",
    src: "./assets/cliparts/school/sc-arts-xylophone-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-arts-xylophone-v1.webp",
    keywords: ["xylophone", "bars", "percussion", "instrument", "music", "rhythm"],
  },
  "sc-arts-keyboard-v1": {
    hint: "A compact keyboard with clean white and black keys for music worksheets.",
    src: "./assets/cliparts/school/sc-arts-keyboard-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-arts-keyboard-v1.webp",
    keywords: ["keyboard", "piano", "keys", "instrument", "music", "melody"],
  },
  "sc-arts-microphone-v1": {
    hint: "A classic microphone on a stand, ready for singing or student presentations.",
    src: "./assets/cliparts/school/sc-arts-microphone-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-arts-microphone-v1.webp",
    keywords: ["microphone", "singing", "voice", "stage", "performance", "music"],
  },
  "sc-arts-theater-masks-v1": {
    hint: "Two expressive comedy and tragedy masks for drama, theater, and school plays.",
    src: "./assets/cliparts/school/sc-arts-theater-masks-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-arts-theater-masks-v1.webp",
    keywords: ["theater", "drama", "masks", "comedy", "tragedy", "performing arts", "stage"],
  },
  "sc-arts-music-notes-v1": {
    hint: "A playful cluster of colorful music notes for classroom displays and worksheets.",
    src: "./assets/cliparts/school/sc-arts-music-notes-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-arts-music-notes-v1.webp",
    keywords: ["music notes", "notes", "melody", "song", "rhythm", "music"],
  },
  "sc-arts-tambourine-v1": {
    hint: "A colorful tambourine with visible jingles for rhythm and music activities.",
    src: "./assets/cliparts/school/sc-arts-tambourine-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-arts-tambourine-v1.webp",
    keywords: ["tambourine", "jingles", "percussion", "instrument", "music", "rhythm"],
  },
  "sc-arts-maracas-v1": {
    hint: "Two bright maracas with simple patterns for classroom rhythm practice.",
    src: "./assets/cliparts/school/sc-arts-maracas-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-arts-maracas-v1.webp",
    keywords: ["maracas", "shakers", "percussion", "instrument", "music", "rhythm"],
  },
  "sc-arts-recorder-v1": {
    hint: "A bright recorder flute with clear finger holes for beginner music lessons.",
    src: "./assets/cliparts/school/sc-arts-recorder-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-arts-recorder-v1.webp",
    keywords: ["recorder", "flute", "woodwind", "instrument", "music", "beginner"],
  },
  "sc-geo-compass-rose-v1": {
    hint: "A colorful compass rose for lessons about directions and map reading.",
    src: "./assets/cliparts/school/sc-geo-compass-rose-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-geo-compass-rose-v1.webp",
    keywords: ["compass", "compass rose", "directions", "north south east west", "map reading", "geography"],
  },
  "sc-geo-folded-map-v1": {
    hint: "A folded map with a winding route, water, and landmark trees.",
    src: "./assets/cliparts/school/sc-geo-folded-map-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-geo-folded-map-v1.webp",
    keywords: ["folded map", "map", "route", "navigation", "geography", "travel"],
  },
  "sc-geo-map-pin-v1": {
    hint: "A bold map pin marking a small house on a map.",
    src: "./assets/cliparts/school/sc-geo-map-pin-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-geo-map-pin-v1.webp",
    keywords: ["map pin", "location", "place", "marker", "geography", "community"],
  },
  "sc-geo-mountain-range-v1": {
    hint: "Layered mountains with snowy peaks and rolling foothills.",
    src: "./assets/cliparts/school/sc-geo-mountain-range-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-geo-mountain-range-v1.webp",
    keywords: ["mountains", "landform", "snow", "geography", "landscape", "relief"],
  },
  "sc-geo-volcano-v1": {
    hint: "A classroom-friendly erupting volcano with a bright lava flow.",
    src: "./assets/cliparts/school/sc-geo-volcano-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-geo-volcano-v1.webp",
    keywords: ["volcano", "lava", "landform", "geography", "earth science", "mountain"],
  },
  "sc-geo-island-v1": {
    hint: "A small tropical island surrounded by blue water.",
    src: "./assets/cliparts/school/sc-geo-island-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-geo-island-v1.webp",
    keywords: ["island", "ocean", "coast", "geography", "landscape", "palm"],
  },
  "sc-geo-desert-landscape-v1": {
    hint: "Warm dunes and cacti illustrate a dry desert environment.",
    src: "./assets/cliparts/school/sc-geo-desert-landscape-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-geo-desert-landscape-v1.webp",
    keywords: ["desert", "dunes", "cactus", "landscape", "biome", "geography"],
  },
  "sc-geo-forest-v1": {
    hint: "A group of evergreen trees with a winding forest path.",
    src: "./assets/cliparts/school/sc-geo-forest-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-geo-forest-v1.webp",
    keywords: ["forest", "trees", "evergreen", "landscape", "biome", "geography"],
  },
  "sc-geo-river-bridge-v1": {
    hint: "A sturdy arched bridge crosses a winding blue river.",
    src: "./assets/cliparts/school/sc-geo-river-bridge-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-geo-river-bridge-v1.webp",
    keywords: ["bridge", "river", "waterway", "community", "geography", "landscape"],
  },
  "sc-geo-city-skyline-v1": {
    hint: "Colorful buildings show a busy urban community.",
    src: "./assets/cliparts/school/sc-geo-city-skyline-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-geo-city-skyline-v1.webp",
    keywords: ["city", "skyline", "urban", "buildings", "community", "geography"],
  },
  "sc-wellbeing-breathing-flower-v1": {
    hint: "A colorful flower with a heart center as a calm breathing prompt.",
    src: "./assets/cliparts/school/sc-wellbeing-breathing-flower-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-wellbeing-breathing-flower-v1.webp",
    keywords: ["breathing", "calm", "flower", "mindfulness", "self regulation", "wellbeing"],
  },
  "sc-wellbeing-calm-jar-v1": {
    hint: "A sensory jar with a floating star for a quiet reset moment.",
    src: "./assets/cliparts/school/sc-wellbeing-calm-jar-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-wellbeing-calm-jar-v1.webp",
    keywords: ["calm jar", "calm down jar", "sensory", "self regulation", "quiet time", "wellbeing"],
  },
  "sc-wellbeing-feelings-meter-v1": {
    hint: "A color-banded meter with a friendly face to help check in with feelings.",
    src: "./assets/cliparts/school/sc-wellbeing-feelings-meter-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-wellbeing-feelings-meter-v1.webp",
    keywords: ["feelings meter", "emotion scale", "check in", "emotions", "self awareness", "wellbeing"],
  },
  "sc-wellbeing-emotion-cards-v1": {
    hint: "Two simple expression cards for naming and discussing feelings.",
    src: "./assets/cliparts/school/sc-wellbeing-emotion-cards-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-wellbeing-emotion-cards-v1.webp",
    keywords: ["emotion cards", "feelings cards", "happy", "sad", "emotions", "social emotional learning"],
  },
  "sc-wellbeing-heart-hands-v1": {
    hint: "Open hands hold a heart as a symbol of care and support.",
    src: "./assets/cliparts/school/sc-wellbeing-heart-hands-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-wellbeing-heart-hands-v1.webp",
    keywords: ["care", "support", "heart", "helping hands", "kindness", "empathy"],
  },
  "sc-wellbeing-friendship-v1": {
    hint: "Two classmates share a heart-shaped symbol of friendship.",
    src: "./assets/cliparts/school/sc-wellbeing-friendship-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-wellbeing-friendship-v1.webp",
    keywords: ["friendship", "connection", "kindness", "classmates", "belonging", "empathy"],
  },
  "sc-wellbeing-listening-ear-v1": {
    hint: "An ear and small heart represent attentive, caring listening.",
    src: "./assets/cliparts/school/sc-wellbeing-listening-ear-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-wellbeing-listening-ear-v1.webp",
    keywords: ["listening", "ear", "empathy", "communication", "social skills", "wellbeing"],
  },
  "sc-wellbeing-gratitude-sprout-v1": {
    hint: "A heart-leaf sprout grows in a pot as a gratitude reflection cue.",
    src: "./assets/cliparts/school/sc-wellbeing-gratitude-sprout-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-wellbeing-gratitude-sprout-v1.webp",
    keywords: ["gratitude", "growth", "sprout", "reflection", "positive mindset", "wellbeing"],
  },
  "sc-wellbeing-pause-hourglass-v1": {
    hint: "An hourglass is a visual reminder to pause and take a moment.",
    src: "./assets/cliparts/school/sc-wellbeing-pause-hourglass-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-wellbeing-pause-hourglass-v1.webp",
    keywords: ["pause", "reset", "hourglass", "mindfulness", "self regulation", "wellbeing"],
  },
  "sc-wellbeing-calm-corner-v1": {
    hint: "A cozy shelf with a comfort item for a classroom calm corner.",
    src: "./assets/cliparts/school/sc-wellbeing-calm-corner-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-wellbeing-calm-corner-v1.webp",
    keywords: ["calm corner", "quiet space", "classroom", "comfort", "self regulation", "wellbeing"],
  },
  "sc-sports-soccer-ball-v1": {
    hint: "A classic black-and-white soccer ball for sports and movement worksheets.",
    src: "./assets/cliparts/school/sc-sports-soccer-ball-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-sports-soccer-ball-v1.webp",
    keywords: ["soccer", "football", "ball", "sports", "teamwork", "movement"],
  },
  "sc-sports-basketball-v1": {
    hint: "An orange basketball with familiar curved channel lines.",
    src: "./assets/cliparts/school/sc-sports-basketball-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-sports-basketball-v1.webp",
    keywords: ["basketball", "ball", "sports", "teamwork", "movement", "gym"],
  },
  "sc-sports-volleyball-v1": {
    hint: "A colorful volleyball for school sports and team activities.",
    src: "./assets/cliparts/school/sc-sports-volleyball-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-sports-volleyball-v1.webp",
    keywords: ["volleyball", "ball", "sports", "teamwork", "movement", "gym"],
  },
  "sc-sports-baseball-glove-v1": {
    hint: "A baseball mitt and ball for a classic schoolyard sport.",
    src: "./assets/cliparts/school/sc-sports-baseball-glove-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-sports-baseball-glove-v1.webp",
    keywords: ["baseball", "glove", "mitt", "ball", "sports", "teamwork"],
  },
  "sc-sports-tennis-racket-v1": {
    hint: "A bright tennis racket with a clean string pattern.",
    src: "./assets/cliparts/school/sc-sports-tennis-racket-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-sports-tennis-racket-v1.webp",
    keywords: ["tennis", "racket", "racquet", "sports", "movement", "court"],
  },
  "sc-sports-jump-rope-v1": {
    hint: "A jump rope with colorful handles for active play.",
    src: "./assets/cliparts/school/sc-sports-jump-rope-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-sports-jump-rope-v1.webp",
    keywords: ["jump rope", "skipping rope", "exercise", "sports", "movement", "play"],
  },
  "sc-sports-running-shoe-v1": {
    hint: "A colorful running shoe for track, fitness, and movement lessons.",
    src: "./assets/cliparts/school/sc-sports-running-shoe-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-sports-running-shoe-v1.webp",
    keywords: ["running shoe", "sneaker", "track", "fitness", "sports", "movement"],
  },
  "sc-sports-swim-goggles-v1": {
    hint: "A pair of swim goggles for water safety and swimming activities.",
    src: "./assets/cliparts/school/sc-sports-swim-goggles-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-sports-swim-goggles-v1.webp",
    keywords: ["swimming", "swim goggles", "water safety", "sports", "movement", "pool"],
  },
  "sc-sports-training-cones-v1": {
    hint: "Two bright cones for movement circuits and physical education games.",
    src: "./assets/cliparts/school/sc-sports-training-cones-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-sports-training-cones-v1.webp",
    keywords: ["cones", "training", "physical education", "sports", "movement", "gym"],
  },
  "sc-sports-relay-baton-v1": {
    hint: "A bright relay baton with motion accents for track-and-field activities.",
    src: "./assets/cliparts/school/sc-sports-relay-baton-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-sports-relay-baton-v1.webp",
    keywords: ["relay", "baton", "track", "running", "sports", "teamwork"],
  },
  "sc-engineering-robot-v1": {
    hint: "A cheerful classroom robot for coding, design, and technology lessons.",
    src: "./assets/cliparts/school/sc-engineering-robot-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-engineering-robot-v1.webp",
    keywords: ["robot", "coding", "technology", "stem", "engineering", "computer science"],
  },
  "sc-engineering-gears-v1": {
    hint: "Two colorful gears demonstrate how simple machines transfer motion.",
    src: "./assets/cliparts/school/sc-engineering-gears-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-engineering-gears-v1.webp",
    keywords: ["gears", "gear", "mechanical", "engineering", "machines", "stem"],
  },
  "sc-engineering-circuit-board-v1": {
    hint: "A simple circuit board with a central chip and clear connection paths.",
    src: "./assets/cliparts/school/sc-engineering-circuit-board-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-engineering-circuit-board-v1.webp",
    keywords: ["circuit", "circuit board", "electronics", "technology", "engineering", "stem"],
  },
  "sc-engineering-coding-blocks-v1": {
    hint: "Three colorful blocks represent sequencing and computational thinking.",
    src: "./assets/cliparts/school/sc-engineering-coding-blocks-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-engineering-coding-blocks-v1.webp",
    keywords: ["coding", "blocks", "sequencing", "programming", "computer science", "stem"],
  },
  "sc-engineering-bridge-design-v1": {
    hint: "A bridge sketch on a pale grid suggests planning and structural design.",
    src: "./assets/cliparts/school/sc-engineering-bridge-design-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-engineering-bridge-design-v1.webp",
    keywords: ["bridge", "blueprint", "design", "engineering", "structures", "stem"],
  },
  "sc-engineering-pulley-v1": {
    hint: "A pulley lifts a small load to introduce simple machines.",
    src: "./assets/cliparts/school/sc-engineering-pulley-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-engineering-pulley-v1.webp",
    keywords: ["pulley", "simple machine", "load", "physics", "engineering", "stem"],
  },
  "sc-engineering-lever-v1": {
    hint: "A balanced lever and fulcrum illustrate force and simple machines.",
    src: "./assets/cliparts/school/sc-engineering-lever-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-engineering-lever-v1.webp",
    keywords: ["lever", "fulcrum", "simple machine", "physics", "engineering", "stem"],
  },
  "sc-engineering-solar-panel-v1": {
    hint: "A sun and photovoltaic panel represent renewable solar energy.",
    src: "./assets/cliparts/school/sc-engineering-solar-panel-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-engineering-solar-panel-v1.webp",
    keywords: ["solar panel", "solar energy", "renewable", "energy", "engineering", "stem"],
  },
  "sc-engineering-wind-turbine-v1": {
    hint: "A three-blade wind turbine represents renewable energy generation.",
    src: "./assets/cliparts/school/sc-engineering-wind-turbine-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-engineering-wind-turbine-v1.webp",
    keywords: ["wind turbine", "wind energy", "renewable", "energy", "engineering", "stem"],
  },
  "sc-engineering-3d-printer-v1": {
    hint: "A desktop 3D printer making a simple block-shaped model.",
    src: "./assets/cliparts/school/sc-engineering-3d-printer-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-engineering-3d-printer-v1.webp",
    keywords: ["3d printer", "printing", "prototyping", "design", "technology", "engineering"],
  },
  "sc-community-firefighter-v1": {
    hint: "A protective helmet and hydrant represent fire and rescue services.",
    src: "./assets/cliparts/school/sc-community-firefighter-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-community-firefighter-v1.webp",
    keywords: ["firefighter", "fire rescue", "helmet", "hydrant", "community helper", "careers"],
  },
  "sc-community-doctor-kit-v1": {
    hint: "A medical bag with a cross and stethoscope for health-care lessons.",
    src: "./assets/cliparts/school/sc-community-doctor-kit-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-community-doctor-kit-v1.webp",
    keywords: ["doctor", "medical kit", "stethoscope", "healthcare", "community helper", "careers"],
  },
  "sc-community-mail-carrier-v1": {
    hint: "A bright delivery bag and envelope represent postal workers.",
    src: "./assets/cliparts/school/sc-community-mail-carrier-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-community-mail-carrier-v1.webp",
    keywords: ["mail carrier", "postal worker", "letter", "delivery bag", "community helper", "careers"],
  },
  "sc-community-builder-v1": {
    hint: "A hard hat and hammer represent construction and building careers.",
    src: "./assets/cliparts/school/sc-community-builder-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-community-builder-v1.webp",
    keywords: ["builder", "construction", "hard hat", "hammer", "community helper", "careers"],
  },
  "sc-community-chef-v1": {
    hint: "A chef toque, apron, and spoon represent food-service careers.",
    src: "./assets/cliparts/school/sc-community-chef-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-community-chef-v1.webp",
    keywords: ["chef", "cook", "food service", "spoon", "community helper", "careers"],
  },
  "sc-community-farmer-v1": {
    hint: "A small barn and growing crops represent farming and agriculture.",
    src: "./assets/cliparts/school/sc-community-farmer-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-community-farmer-v1.webp",
    keywords: ["farmer", "farm", "crops", "agriculture", "community helper", "careers"],
  },
  "sc-community-librarian-v1": {
    hint: "A stack of books and lamp represent library and literacy work.",
    src: "./assets/cliparts/school/sc-community-librarian-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-community-librarian-v1.webp",
    keywords: ["librarian", "library", "books", "reading lamp", "community helper", "careers"],
  },
  "sc-community-school-bus-v1": {
    hint: "A cheerful school bus for transportation and community lessons.",
    src: "./assets/cliparts/school/sc-community-school-bus-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-community-school-bus-v1.webp",
    keywords: ["school bus", "bus", "transportation", "driver", "community helper", "careers"],
  },
  "sc-community-veterinarian-v1": {
    hint: "A medical bag and paw-heart mark represent care for animals.",
    src: "./assets/cliparts/school/sc-community-veterinarian-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-community-veterinarian-v1.webp",
    keywords: ["veterinarian", "vet", "animal care", "pet health", "community helper", "careers"],
  },
  "sc-community-recycling-helper-v1": {
    hint: "A recycling bin for lessons about community services and caring for the environment.",
    src: "./assets/cliparts/school/sc-community-recycling-helper-v1.svg",
    thumb: "./assets/cliparts/school/thumbs/sc-community-recycling-helper-v1.webp",
    keywords: ["recycling", "recycling bin", "waste collection", "environment", "community helper", "careers"],
  },
};

/**
 * The whole kit, in catalogue order. Built once and cached for the life of the module, so opening the drawer twice does
 * not rebuild it — and so two tiles taken from the same catalogue compare equal.
 */
let catalogue: SchoolClipart[] | null = null;

export function schoolClipartCatalog(): SchoolClipart[] {
  if (catalogue) return catalogue;
  catalogue = SCHOOL_CLIPART.map((piece) => ({
    ...SCHOOL_CLIPART_HEARTS[piece.id],
    ...WORDS[piece.id],
    id: piece.id,
  }));
  return catalogue;
}

/**
 * How the sticker grid files a kit piece.
 *
 * `stickerLibrary.ts` used to splice the kit into `STICKER_CATALOG` itself, which meant the template bundle carried
 * every hint and keyword in the kit. The adapter lives here instead — beside the words it needs — so the drawer and the
 * gate that checks registration agree by construction rather than by both remembering the same six fields.
 *
 * `svg` is empty on purpose: these are raster cut-outs, and `dataUri` points at the file.
 */
export function stickerEntryFor(item: SchoolClipart): StickerDef {
  return {
    id: item.id,
    name: item.name,
    category: 'school-kit',
    subcategory: item.group,
    hint: item.hint,
    svg: '',
    dataUri: schoolClipartSrc(item),
    thumbSrc: schoolClipartThumbSrc(item),
  };
}

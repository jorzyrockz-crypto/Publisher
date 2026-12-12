import type { ImageElement } from '../types/publisher';
import { thumbSrc } from '../utils/assetThumb';

/**
 * The School & Classroom Clipart Kit: a searchable library of school decorations, visual cues,
 * academic icons and classroom graphics a teacher can mix, match and flip into any sheet.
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
 * Decorative ornaments and character cues stay text-free; instructional diagrams may include
 * essential numerals. Inserted artwork remains `isSticker: false`, so page placement does not add a
 * second cut-out contour. `rimmed` describes only the legacy props with an existing white rim.
 */
export type SchoolClipartGroup =
  | 'corners'
  | 'side'
  | 'ribbons'
  | 'dividers'
  | 'seals'
  | 'props'
  | 'academic'
  | 'routines'
  | 'math'
  | 'science'
  | 'language-arts'
  | 'rewards'
  | 'organizers'
  | 'borders'
  | 'characters'
  | 'arts'
  | 'geography'
  | 'wellbeing'
  | 'sports'
  | 'engineering'
  | 'community';

/**
 * A piece with its id: everything the sheet and the path resolvers need, and nothing that has to be written down twice.
 * The panel renders these before the words arrive, which is what keeps the drawer from opening empty.
 */
export type ClipartRef = ClipartHeart & {
  /** Stable catalogue id; legacy artwork defaults to PNG under `public/assets/cliparts/school/`. */
  id: string;
};

export type SchoolClipart = ClipartRef & {
  /** True for the cartoon props: a white die-cut rim is baked into their pixels. */
  rimmed?: boolean;
  /** What the piece is for, shown as the tile's tooltip. */
  hint: string;
  /** Optional explicit project-relative paths for WebP/SVG additions; legacy items default to PNG. */
  src?: string;
  thumb?: string;
  /** Search synonyms and instructional vocabulary. */
  keywords?: string[];
};

/**
 * What the sheet needs before the drawer is opened.
 *
 * The catalogue is 218 pieces and its prose — hints, keywords, paths — is 14.8 kB of gzip that Home pays for before the
 * Tools drawer is ever touched, because `stickerLibrary` registers the kit so the two panels share one list. That is the
 * wrong trade for a drawer nobody has opened: a searchable library is only needed by the person searching it.
 *
 * So the geometry stays here and the words move to `schoolClipartCatalog.ts`, which the panel and the sticker tiles
 * `await import` on first use. `SchoolClipart` extends `ClipartHeart`; a piece with only a heart is still a complete
 * clipart as far as inserting it goes — `schoolClipartSrc` and `schoolClipartInsertOptions` need nothing more.
 */
export interface ClipartHeart {
  name: string;
  group: SchoolClipartGroup;
  /** Natural size of the source art, so an insert can be proportional without waiting for the image. */
  width: number;
  height: number;
  /** Default on-page width in px; the height follows the art, never the canvas. */
  insertWidth: number;
  /** A cartoon prop's own die-cut rim. Absent means an ornament, which is most of the kit. */
  rimmed?: boolean;
  /** The tile tooltip. Absent until the words chunk loads — the title falls back to the name. */
  hint?: string;
}

/**
 * The kit's membership, in catalogue order.
 *
 * A list of ids rather than a second copy of every name and size: the heart map already holds those, and two copies of
 * a piece's geometry is one copy too many to keep honest.
 */


/** The kit's heart: id → name, group and the three numbers. Keyed, not a list, so a reference costs a lookup. */
/**
 * The kit's geometry, and nothing else — `[name, group, width, height, insertWidth, rimmed?]`.
 *
 * A tuple rather than an object because this is the half that rides in the entry bundle: `name:`, `group:`, `width:`,
 * `height:` and `insertWidth:` repeated 218 times is a kilobyte of keys that mean the same thing every time. The
 * fields are positional and documented once, here, instead of spelled out per piece.
 */
type HeartTuple = [string, SchoolClipartGroup, number, number, number, true?];

const HEARTS: Record<string, HeartTuple> = {
  "clip-corner-navy-gold": ['Navy & Gold Ribbon Corner', 'corners', 768, 768, 220],
  "clip-corner-gold-dots": ['Gold Halftone Corner', 'corners', 768, 768, 220],
  "clip-corner-leaf-gold": ['Emerald & Gold Laurel Corner', 'corners', 768, 768, 220],
  "clip-corner-star-stitch": ['Stitched Star Corner', 'corners', 768, 768, 220],
  "clip-corner-maroon-heritage": ['Maroon Heritage Ribbon Corner', 'corners', 768, 768, 220],
  "clip-corner-emerald-geometric": ['Emerald Geometric Corner', 'corners', 768, 768, 220],
  "clip-corner-pastel-rainbow": ['Pastel Rainbow Corner', 'corners', 768, 768, 220],
  "clip-corner-minimal-black-gold": ['Minimal Black & Gold Corner', 'corners', 768, 768, 220],
  "clip-corner-bamboo-cultural": ['Bamboo Cultural Corner', 'corners', 768, 768, 220],
  "clip-corner-confetti-celebration": ['Confetti Celebration Corner', 'corners', 768, 768, 220],
  "clip-corner-maroon-gold": ['Maroon & Gold Ribbon Corner', 'corners', 768, 768, 220],
  "clip-side-silver-laurel": ['Silver Laurel Side Border', 'side', 400, 1000, 130],
  "clip-side-green-leaves": ['Green Leaves Side Border', 'side', 400, 1000, 130],
  "clip-side-gold-filigree": ['Gold Filigree Side Border', 'side', 400, 1000, 120],
  "clip-side-crayon-dots": ['Crayon Confetti Side Border', 'side', 400, 1000, 130],
  "clip-side-bamboo-leaves": ['Bamboo Leaves Side Border', 'side', 400, 1000, 120],
  "clip-side-navy-dots": ['Navy Dots Side Border', 'side', 400, 1000, 110],
  "clip-side-maroon-scroll": ['Maroon Scroll Side Border', 'side', 400, 1000, 120],
  "clip-side-rainbow-stars": ['Rainbow Stars Side Border', 'side', 400, 1000, 120],
  "clip-side-emerald-geometric": ['Emerald Geometric Side Border', 'side', 400, 1000, 120],
  "clip-side-pastel-wave": ['Pastel Wave Side Border', 'side', 400, 1000, 120],
  "clip-ribbon-navy-stitched": ['Navy Stitched Ribbon', 'ribbons', 1200, 300, 460],
  "clip-ribbon-split-gold": ['Navy & Gold Split Ribbon', 'ribbons', 1200, 300, 460],
  "clip-ribbon-split-red": ['Navy & Red Split Ribbon', 'ribbons', 1200, 300, 460],
  "clip-ribbon-pastel-wave": ['Pastel Wave Ribbon', 'ribbons', 1200, 300, 460],
  "clip-ribbon-maroon-heritage": ['Maroon Heritage Ribbon', 'ribbons', 1200, 300, 460],
  "clip-ribbon-emerald-academic": ['Emerald Academic Ribbon', 'ribbons', 1200, 300, 460],
  "clip-ribbon-royal-blue": ['Royal Blue Award Ribbon', 'ribbons', 1200, 300, 460],
  "clip-ribbon-kindergarten-rainbow": ['Kindergarten Rainbow Ribbon', 'ribbons', 1200, 300, 460],
  "clip-ribbon-minimal-black": ['Minimal Black & Gold Ribbon', 'ribbons', 1200, 300, 460],
  "clip-ribbon-cultural-weave": ['Cultural Weave Ribbon', 'ribbons', 1200, 300, 460],
  "clip-ribbon-maroon-gold": ['Maroon & Gold Stitched Ribbon', 'ribbons', 1200, 300, 460],
  "clip-div-gold-scroll": ['Gold Scroll Divider', 'dividers', 1200, 120, 420],
  "clip-div-gold-diamond": ['Gold Dot Divider', 'dividers', 1200, 120, 420],
  "clip-div-emerald-leaf": ['Emerald Leaf Divider', 'dividers', 1200, 120, 420],
  "clip-div-silver-dotted": ['Silver Dotted Divider', 'dividers', 1200, 120, 420],
  "clip-div-navy-dashed": ['Navy Dashed Divider', 'dividers', 1200, 120, 420],
  "clip-div-maroon-flourish": ['Maroon Flourish Divider', 'dividers', 1200, 120, 420],
  "clip-div-rainbow-stars": ['Rainbow Stars Divider', 'dividers', 1200, 120, 420],
  "clip-div-cultural-weave": ['Cultural Weave Divider', 'dividers', 1200, 120, 420],
  "clip-div-laurel-green": ['Green Laurel Divider', 'dividers', 1200, 120, 420],
  "clip-div-minimal-black": ['Minimal Black & Gold Divider', 'dividers', 1200, 120, 420],
  "clip-seal-navy-rosette": ['Navy Rosette Seal', 'seals', 512, 512, 150],
  "clip-seal-blank-wreath": ['Blank Wreath Seal', 'seals', 512, 512, 150],
  "clip-seal-blue-ribbon": ['Blue Rosette Award', 'seals', 512, 512, 150],
  "clip-seal-gold-star": ['Gold Star Award Seal', 'seals', 512, 512, 150],
  "clip-seal-maroon-heritage": ['Maroon Heritage Seal', 'seals', 512, 512, 150],
  "clip-seal-emerald-wreath": ['Emerald Wreath Seal', 'seals', 512, 512, 150],
  "clip-seal-rainbow-sun": ['Rainbow Sun Seal', 'seals', 512, 512, 150],
  "clip-seal-royal-blue": ['Royal Blue Star Seal', 'seals', 512, 512, 150],
  "clip-seal-blank-shield": ['Blank Shield Seal', 'seals', 512, 512, 150],
  "clip-seal-cultural-sun": ['Cultural Sun Seal', 'seals', 512, 512, 150],
  "clip-seal-maroon-gold": ['Maroon & Gold Blank Seal', 'seals', 512, 512, 150],
  "clip-seal-emerald-star": ['Emerald & Gold Star Seal', 'seals', 512, 512, 150],
  "clip-prop-books-apple": ['Books & Apple', 'props', 640, 640, 180, true],
  "clip-prop-schoolhouse-ph": ['Schoolhouse', 'props', 640, 640, 190, true],
  "clip-prop-trophy": ['Gold Trophy', 'props', 640, 640, 160, true],
  "clip-prop-grad-books": ['Graduation Cap & Books', 'props', 640, 640, 180, true],
  "clip-prop-fountain-pen": ['Fountain Pen', 'props', 640, 640, 170, true],
  "clip-prop-academic-shield": ['Academic Shield', 'props', 640, 640, 160, true],
  "clip-prop-smiling-star": ['Smiling Star', 'props', 640, 640, 140, true],
  "clip-prop-globe-books": ['Globe & Books', 'props', 640, 640, 180, true],
  "clip-prop-pencil-ruler": ['Pencil & Ruler', 'props', 640, 640, 170, true],
  "clip-prop-backpack": ['School Backpack', 'props', 640, 640, 180, true],
  "clip-prop-academic-medal": ['Gold Honor Medal', 'props', 640, 640, 165, true],
  "clip-prop-classroom-globe": ['Classroom Globe', 'props', 640, 640, 175, true],
  "clip-prop-science-microscope": ['Science Microscope', 'props', 640, 640, 170, true],
  "clip-prop-art-palette": ['Art Palette & Brushes', 'props', 640, 640, 180, true],
  "clip-prop-chalkboard-easel": ['Blank Green Chalkboard', 'props', 640, 640, 220, true],
  "clip-prop-school-backpack": ['School Backpack', 'props', 640, 640, 175, true],
  "clip-prop-open-storybook": ['Open Book & Stars', 'props', 640, 640, 195, true],
  "clip-prop-honor-torch": ['Torch of Knowledge', 'props', 640, 640, 160, true],
  "sc-academic-apple-v1": ["Apple", "academic", 564, 633, 160],
  "sc-academic-pencil-v1": ["Pencils", "academic", 578, 635, 160],
  "sc-academic-open-book-v1": ["Open Book", "academic", 744, 552, 160],
  "sc-academic-lightbulb-idea-v1": ["Idea Lightbulb", "academic", 450, 652, 160],
  "sc-academic-magnifying-glass-v1": ["Magnifying Glass", "academic", 650, 632, 160],
  "sc-academic-globe-v1": ["Classroom Globe", "academic", 505, 658, 160],
  "sc-academic-graduation-cap-v1": ["Graduation Cap", "academic", 570, 522, 160],
  "sc-academic-ruler-v1": ["Ruler", "academic", 1330, 732, 160],
  "sc-academic-scissors-v1": ["Child-Safe Scissors", "academic", 1220, 717, 160],
  "sc-academic-paperclip-v1": ["Paperclip", "academic", 462, 554, 160],
  "sc-routine-raise-hand-v1": ["Raise Hand", "routines", 342, 712, 160],
  "sc-routine-listening-ears-v1": ["Listening Ears", "routines", 1154, 653, 160],
  "sc-routine-line-up-v1": ["Line Up", "routines", 952, 684, 160],
  "sc-routine-wash-hands-v1": ["Wash Hands", "routines", 589, 633, 160],
  "sc-routine-quiet-work-v1": ["Quiet Work", "routines", 562, 598, 160],
  "sc-routine-daily-schedule-v1": ["Daily Schedule", "routines", 518, 768, 160],
  "sc-routine-clean-up-v1": ["Clean Up", "routines", 778, 768, 160],
  "sc-routine-take-turns-v1": ["Take Turns", "routines", 1379, 759, 160],
  "sc-routine-walking-feet-v1": ["Walking Feet", "routines", 743, 662, 160],
  "sc-routine-ready-backpack-v1": ["Ready to Go", "routines", 810, 768, 160],
  "sc-math-number-line-v1": ["Number Line", "math", 512, 512, 190],
  "sc-math-base-ten-blocks-v1": ["Base-Ten Blocks", "math", 512, 512, 190],
  "sc-math-fraction-pie-v1": ["Fraction Pie: Three Quarters", "math", 512, 512, 190],
  "sc-math-analog-clock-v1": ["Analog Clock", "math", 512, 512, 190],
  "sc-math-2d-shapes-v1": ["2D Shapes", "math", 512, 512, 190],
  "sc-math-3d-shapes-v1": ["3D Shapes", "math", 512, 512, 190],
  "sc-math-bar-graph-v1": ["Bar Graph", "math", 512, 512, 190],
  "sc-math-ruler-v1": ["Measurement Ruler", "math", 512, 512, 190],
  "sc-math-counting-counters-v1": ["Counting Counters", "math", 512, 512, 190],
  "sc-math-pattern-blocks-v1": ["Geometry Pattern Blocks", "math", 512, 512, 190],
  "sc-science-beaker-v1": ["Laboratory Beaker", "science", 512, 512, 190],
  "sc-science-microscope-v1": ["Microscope", "science", 512, 512, 190],
  "sc-science-plant-life-cycle-v1": ["Plant Life Cycle", "science", 512, 512, 190],
  "sc-science-butterfly-cycle-v1": ["Butterfly Life Cycle", "science", 512, 512, 190],
  "sc-science-water-cycle-v1": ["Water Cycle", "science", 512, 512, 190],
  "sc-science-solar-system-v1": ["Solar System", "science", 512, 512, 190],
  "sc-science-weather-symbols-v1": ["Weather Symbols", "science", 512, 512, 190],
  "sc-science-magnet-v1": ["Magnet and Paper Clips", "science", 512, 512, 190],
  "sc-science-plant-parts-v1": ["Plant Parts", "science", 512, 512, 190],
  "sc-science-cell-v1": ["Animal Cell", "science", 512, 512, 190],
  "sc-language-speech-bubbles-v1": ["Speech Bubbles", "language-arts", 512, 512, 190],
  "sc-language-alphabet-blocks-v1": ["Alphabet Blocks ABC", "language-arts", 512, 512, 190],
  "sc-language-punctuation-v1": ["Punctuation Marks", "language-arts", 512, 512, 190],
  "sc-language-story-mountain-v1": ["Story Mountain", "language-arts", 512, 512, 190],
  "sc-language-word-tiles-v1": ["Word-Building Tiles", "language-arts", 512, 512, 190],
  "sc-language-sentence-strip-v1": ["Blank Sentence Strip", "language-arts", 512, 512, 190],
  "sc-language-bookmark-v1": ["Reading Bookmark", "language-arts", 512, 512, 190],
  "sc-language-dictionary-v1": ["Dictionary", "language-arts", 512, 512, 190],
  "sc-language-quotation-marks-v1": ["Quotation Marks", "language-arts", 512, 512, 190],
  "sc-language-rhyming-pairs-v1": ["Rhyming Pair: Cat and Hat", "language-arts", 512, 512, 190],
  "sc-reward-gold-star-v1": ["Gold Star", "rewards", 512, 512, 185],
  "sc-reward-smiley-v1": ["Smiley Face", "rewards", 512, 512, 185],
  "sc-reward-thumbs-up-v1": ["Thumbs Up", "rewards", 512, 512, 185],
  "sc-reward-trophy-v1": ["Trophy", "rewards", 512, 512, 185],
  "sc-reward-award-ribbon-v1": ["Award Ribbon", "rewards", 512, 512, 185],
  "sc-reward-great-job-stamp-v1": ["Great Job Stamp", "rewards", 512, 512, 185],
  "sc-reward-check-work-stamp-v1": ["Check Your Work Stamp", "rewards", 512, 512, 185],
  "sc-reward-heart-praise-v1": ["Praise Heart", "rewards", 512, 512, 185],
  "sc-reward-progress-stars-v1": ["Progress Stars", "rewards", 512, 512, 185],
  "sc-reward-goal-target-v1": ["Goal Target", "rewards", 512, 512, 185],
  "sc-organizer-venn-v1": ["Blank Venn Diagram", "organizers", 512, 512, 205],
  "sc-organizer-mind-map-v1": ["Blank Mind Map", "organizers", 512, 512, 205],
  "sc-organizer-kwl-chart-v1": ["KWL Chart", "organizers", 512, 512, 205],
  "sc-organizer-timeline-v1": ["Blank Timeline", "organizers", 512, 512, 205],
  "sc-organizer-flowchart-v1": ["Blank Flowchart", "organizers", 512, 512, 205],
  "sc-organizer-cause-effect-v1": ["Cause and Effect", "organizers", 512, 512, 205],
  "sc-organizer-t-chart-v1": ["T-Chart", "organizers", 512, 512, 205],
  "sc-organizer-five-ws-v1": ["Question Organizer: 5W and How", "organizers", 512, 512, 205],
  "sc-border-notebook-paper-v1": ["Lined Notebook Paper", "borders", 512, 640, 250],
  "sc-border-chalkboard-v1": ["Chalkboard Frame", "borders", 512, 640, 250],
  "sc-border-whiteboard-v1": ["Whiteboard Frame", "borders", 512, 640, 250],
  "sc-border-ink-doodle-v1": ["Ink-Saving Doodle Border", "borders", 512, 640, 250],
  "sc-border-autumn-leaves-v1": ["Autumn Leaf Border", "borders", 512, 640, 250],
  "sc-border-snowflakes-v1": ["Snowflake Border", "borders", 512, 640, 250],
  "sc-border-flower-vine-v1": ["Spring Flower Vine Border", "borders", 512, 640, 250],
  "sc-border-confetti-v1": ["Confetti Border", "borders", 512, 640, 250],
  "sc-character-woman-teacher-v1": ["Teacher: Woman", "characters", 619, 856, 175],
  "sc-character-man-teacher-v1": ["Teacher: Man", "characters", 369, 930, 175],
  "sc-character-wheelchair-student-v1": ["Student Using a Wheelchair", "characters", 663, 926, 210],
  "sc-character-raised-hand-student-v1": ["Student Raising a Hand", "characters", 372, 910, 175],
  "sc-character-classmates-collaborate-v1": ["Classmates Collaborating", "characters", 667, 960, 245],
  "sc-character-reading-circle-v1": ["Teacher Reading with Students", "characters", 972, 761, 250],
  "sc-character-hijab-reader-v1": ["Student Reader with Hijab", "characters", 312, 912, 175],
  "sc-character-hearing-aid-student-v1": ["Student with Hearing Aid", "characters", 357, 943, 175],
  "sc-character-aac-learner-v1": ["Student Using a Communication Tablet", "characters", 413, 854, 175],
  "sc-character-student-artist-v1": ["Student Artist", "characters", 425, 943, 175],
  "sc-arts-acoustic-guitar-v1": ["Acoustic Guitar", "arts", 400, 400, 190],
  "sc-arts-hand-drum-v1": ["Hand Drum", "arts", 400, 400, 180],
  "sc-arts-xylophone-v1": ["Colorful Xylophone", "arts", 400, 400, 190],
  "sc-arts-keyboard-v1": ["Music Keyboard", "arts", 400, 400, 195],
  "sc-arts-microphone-v1": ["Stage Microphone", "arts", 400, 400, 170],
  "sc-arts-theater-masks-v1": ["Theater Masks", "arts", 400, 400, 190],
  "sc-arts-music-notes-v1": ["Music Notes", "arts", 400, 400, 180],
  "sc-arts-tambourine-v1": ["Tambourine", "arts", 400, 400, 175],
  "sc-arts-maracas-v1": ["Pair of Maracas", "arts", 400, 400, 175],
  "sc-arts-recorder-v1": ["Classroom Recorder", "arts", 400, 400, 165],
  "sc-geo-compass-rose-v1": ["Compass Rose", "geography", 400, 400, 180],
  "sc-geo-folded-map-v1": ["Folded Map", "geography", 400, 400, 190],
  "sc-geo-map-pin-v1": ["Map Location Pin", "geography", 400, 400, 165],
  "sc-geo-mountain-range-v1": ["Mountain Range", "geography", 400, 400, 195],
  "sc-geo-volcano-v1": ["Volcano", "geography", 400, 400, 190],
  "sc-geo-island-v1": ["Island Landscape", "geography", 400, 400, 190],
  "sc-geo-desert-landscape-v1": ["Desert Landscape", "geography", 400, 400, 190],
  "sc-geo-forest-v1": ["Forest Landscape", "geography", 400, 400, 190],
  "sc-geo-river-bridge-v1": ["Bridge over a River", "geography", 400, 400, 200],
  "sc-geo-city-skyline-v1": ["City Skyline", "geography", 400, 400, 200],
  "sc-wellbeing-breathing-flower-v1": ["Breathing Flower", "wellbeing", 400, 400, 180],
  "sc-wellbeing-calm-jar-v1": ["Calm-Down Jar", "wellbeing", 400, 400, 175],
  "sc-wellbeing-feelings-meter-v1": ["Feelings Meter", "wellbeing", 400, 400, 175],
  "sc-wellbeing-emotion-cards-v1": ["Emotion Cards", "wellbeing", 400, 400, 190],
  "sc-wellbeing-heart-hands-v1": ["Caring Hands and Heart", "wellbeing", 400, 400, 180],
  "sc-wellbeing-friendship-v1": ["Friendship and Connection", "wellbeing", 400, 400, 190],
  "sc-wellbeing-listening-ear-v1": ["Listening with Care", "wellbeing", 400, 400, 165],
  "sc-wellbeing-gratitude-sprout-v1": ["Gratitude Sprout", "wellbeing", 400, 400, 180],
  "sc-wellbeing-pause-hourglass-v1": ["Pause and Reset", "wellbeing", 400, 400, 160],
  "sc-wellbeing-calm-corner-v1": ["Calm Corner Shelf", "wellbeing", 400, 400, 210],
  "sc-sports-soccer-ball-v1": ["Soccer Ball", "sports", 400, 400, 180],
  "sc-sports-basketball-v1": ["Basketball", "sports", 400, 400, 180],
  "sc-sports-volleyball-v1": ["Volleyball", "sports", 400, 400, 180],
  "sc-sports-baseball-glove-v1": ["Baseball Glove and Ball", "sports", 400, 400, 190],
  "sc-sports-tennis-racket-v1": ["Tennis Racket", "sports", 400, 400, 175],
  "sc-sports-jump-rope-v1": ["Jump Rope", "sports", 400, 400, 185],
  "sc-sports-running-shoe-v1": ["Running Shoe", "sports", 400, 400, 190],
  "sc-sports-swim-goggles-v1": ["Swim Goggles", "sports", 400, 400, 180],
  "sc-sports-training-cones-v1": ["Training Cones", "sports", 400, 400, 185],
  "sc-sports-relay-baton-v1": ["Relay Baton", "sports", 400, 400, 175],
  "sc-engineering-robot-v1": ["Friendly Robot", "engineering", 400, 400, 175],
  "sc-engineering-gears-v1": ["Interlocking Gears", "engineering", 400, 400, 175],
  "sc-engineering-circuit-board-v1": ["Circuit Board", "engineering", 400, 400, 180],
  "sc-engineering-coding-blocks-v1": ["Coding Blocks", "engineering", 400, 400, 180],
  "sc-engineering-bridge-design-v1": ["Bridge Design Blueprint", "engineering", 400, 400, 210],
  "sc-engineering-pulley-v1": ["Pulley and Load", "engineering", 400, 400, 175],
  "sc-engineering-lever-v1": ["Lever and Fulcrum", "engineering", 400, 400, 180],
  "sc-engineering-solar-panel-v1": ["Solar Panel", "engineering", 400, 400, 185],
  "sc-engineering-wind-turbine-v1": ["Wind Turbine", "engineering", 400, 400, 175],
  "sc-engineering-3d-printer-v1": ["3D Printer", "engineering", 400, 400, 185],
  "sc-community-firefighter-v1": ["Firefighter Helmet and Hydrant", "community", 400, 400, 190],
  "sc-community-doctor-kit-v1": ["Doctor’s Medical Kit", "community", 400, 400, 190],
  "sc-community-mail-carrier-v1": ["Mail Carrier Bag and Letter", "community", 400, 400, 190],
  "sc-community-builder-v1": ["Builder’s Hard Hat and Tools", "community", 400, 400, 190],
  "sc-community-chef-v1": ["Chef’s Hat and Spoon", "community", 400, 400, 180],
  "sc-community-farmer-v1": ["Farm and Crops", "community", 400, 400, 205],
  "sc-community-librarian-v1": ["Library Books and Reading Lamp", "community", 400, 400, 205],
  "sc-community-school-bus-v1": ["School Bus", "community", 400, 400, 210],
  "sc-community-veterinarian-v1": ["Veterinary Care Kit", "community", 400, 400, 185],
  "sc-community-recycling-helper-v1": ["Recycling Collection Bin", "community", 400, 400, 190],
};

const heart = ([name, group, width, height, insertWidth, rimmed]: HeartTuple): ClipartHeart => ({
  name,
  group,
  width,
  height,
  insertWidth,
  ...(rimmed ? { rimmed: true } : {}),
});

/** The kit's hearts, keyed by id, in catalogue order. */
export const SCHOOL_CLIPART_HEARTS: Record<string, ClipartHeart> = Object.fromEntries(
  Object.entries(HEARTS).map(([id, tuple]) => [id, heart(tuple)]),
);

/**
 * The kit's membership, in catalogue order. `SchoolClipart` items are the same pieces with their words attached; the
 * sheet's contract only needs the ids.
 */
/*
 * Membership is the heart map's own order — records keep insertion order, and the map is generated in catalogue order,
 * so a second list of 218 ids would only be a second thing to keep honest.
 */
export const SCHOOL_CLIPART: ClipartRef[] = Object.keys(SCHOOL_CLIPART_HEARTS).map((id) => ({
  id,
  ...SCHOOL_CLIPART_HEARTS[id],
}));



export const SCHOOL_CLIPART_GROUPS: { id: SchoolClipartGroup; label: string }[] = [
  { id: 'corners', label: 'Corners' },
  { id: 'side', label: 'Side Borders' },
  { id: 'ribbons', label: 'Ribbons' },
  { id: 'dividers', label: 'Dividers' },
  { id: 'seals', label: 'Seals' },
  { id: 'props', label: 'School Props' },
  { id: 'academic', label: 'Academic Icons' },
  { id: 'routines', label: 'Classroom Routines' },
  { id: 'math', label: 'Math' },
  { id: 'science', label: 'Science' },
  { id: 'language-arts', label: 'Language Arts' },
  { id: 'rewards', label: 'Rewards' },
  { id: 'organizers', label: 'Organizers' },
  { id: 'borders', label: 'Borders & Backgrounds' },
  { id: 'characters', label: 'People' },
  { id: 'arts', label: 'Music & Arts' },
  { id: 'geography', label: 'Geography & Community' },
  { id: 'wellbeing', label: 'Social-Emotional Learning' },
  { id: 'sports', label: 'Sports & Movement' },
  { id: 'engineering', label: 'STEM & Engineering' },
  { id: 'community', label: 'Community Helpers' },
];

/** `./assets/...` — the form every other catalogue stores, so both resolvers work unchanged. */
/*
 * Both resolvers take the narrow shape rather than the whole `SchoolClipart`: a path and a size are geometry, and the
 * sheet that has only a heart should not have to wait for the drawer's words to place a piece.
 */
type PathFields = { id: string; src?: string; thumb?: string };

export const schoolClipartSrc = (item: PathFields): string =>
  item.src ?? `./assets/cliparts/school/${item.id}.png`;

export const schoolClipartThumbSrc = (item: PathFields): string =>
  item.thumb ?? thumbSrc(schoolClipartSrc(item));

/**
 * How a piece lands on the page.
 *
 * Ornaments: clean alpha, `contain`, no sticker outline — the whole point of drawing them without a
 * rim. Props: sticker identity on (crop, effects, flip), outline width 0 because the white die-cut
 * is already in the PNG; adding the filter outline would trace a second rim around the first.
 */
export function schoolClipartInsertOptions(item: ClipartHeart): Partial<ImageElement> {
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

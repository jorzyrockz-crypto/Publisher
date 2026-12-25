/**
 * The release notes, held to their shape.
 *
 * A changelog is data, and data rots quietly: an item with an empty detail, two releases sharing an id, a
 * "current" release that is not at the head of history. None of that breaks the build, and all of it shows up
 * as a broken panel in front of the one person who just wanted to know what changed.
 *
 * The other half is the *unseen* logic — the dot on the chip. It has to be true on a machine that has never
 * stored a release, false the moment the panel is opened, and true again when a newer release lands. That is
 * three `localStorage` reads, so the check stubs a store and drives it.
 *
 *   npm run check:whatsnew
 */
import { existsSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { CURRENT_RELEASE, RELEASE_HISTORY } from '../src/constants/whatsNewRelease.ts';
import { CURRENT_RELEASE_ID, CURRENT_RELEASE_LABEL } from '../src/constants/currentRelease.ts';
import { readFileSync } from 'node:fs';
import {
  hasUnseenRelease,
  markReleaseSeen,
  readSeenRelease,
  releaseIds,
  WHATS_NEW_KEY,
} from '../src/utils/whatsNew.ts';

let failures = 0;
let total = 0;
const check = (name, condition, detail = '') => {
  total += 1;
  if (condition) return;
  failures += 1;
  console.log('FAIL', name, detail);
};

/* ── the release ─────────────────────────────────────────────────────────────────────────── */

check(
  'the release has a monthly id, with an optional same-month patch suffix',
  /^\d{4}\.\d{2}(?:\.\d+)?$/.test(CURRENT_RELEASE.id),
  CURRENT_RELEASE.id
);
check('and a label somebody can read', CURRENT_RELEASE.label.trim().length > 3, CURRENT_RELEASE.label);
// Seven is the ceiling: a panel longer than a screen stops being a summary and becomes a changelog.
check(
  'it lists a handful of things',
  CURRENT_RELEASE.items.length >= 3 && CURRENT_RELEASE.items.length <= 7,
  `${CURRENT_RELEASE.items.length} items`
);
check(
  'every item has a title and a detail',
  CURRENT_RELEASE.items.every((item) => item.title.trim().length > 8 && item.detail.trim().length > 30),
  CURRENT_RELEASE.items.filter((item) => item.title.trim().length <= 8 || item.detail.trim().length <= 30).map((item) => item.title).join(', ')
);
check(
  'no item repeats a title',
  new Set(CURRENT_RELEASE.items.map((item) => item.title)).size === CURRENT_RELEASE.items.length
);
check(
  'titles do not end in a full stop',
  CURRENT_RELEASE.items.every((item) => !item.title.trim().endsWith('.')),
  CURRENT_RELEASE.items.map((item) => item.title).find((title) => title.trim().endsWith('.')) ?? ''
);

/* ── the slices ─────────────────────────────────────────────────────────────────────────── */
// The panel shows one group at a time, so a lost item is a note nobody ever reads.

const groups = CURRENT_RELEASE.groups;
const PUBLIC_DIR = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');

check('the release is sliced into groups', groups.length >= 1, `${groups.length} groups`);
check(
  'every group has a title and at least one thing in it',
  groups.every((group) => group.title.trim().length > 2 && group.items.length > 0),
  groups.filter((group) => group.title.trim().length <= 2 || group.items.length === 0).map((g) => g.id).join(', ')
);
check(
  'group ids are unique and url-safe',
  new Set(groups.map((group) => group.id)).size === groups.length &&
    groups.every((group) => /^[a-z0-9-]+$/.test(group.id)),
  groups.map((group) => group.id).join(', ')
);
check(
  'no group repeats a title',
  new Set(groups.map((group) => group.title)).size === groups.length,
  groups.map((group) => group.title).join(', ')
);
check(
  'the slices hold every item, once',
  groups.reduce((sum, group) => sum + group.items.length, 0) === CURRENT_RELEASE.items.length &&
    groups.flatMap((group) => group.items).every((item) => CURRENT_RELEASE.items.includes(item))
);
check(
  'the flat list is the slices, in order',
  groups.flatMap((group) => group.items).every((item, i) => item === CURRENT_RELEASE.items[i])
);
// Every group can carry a picture now, and the picture is a judgement: it must exist, say what it is, sit in
// the panel's 320 px card without being upscaled past its bones, and actually fit the 16:9-shaped frame.
const imageSize = (file) => {
  // WebP/PNG headers only — enough for width and height, and no new dependency for the check.
  const buffer = readFileSync(join(PUBLIC_DIR, file.replace(/^\//, '')));
  if (buffer.slice(0, 4).toString('ascii') === 'RIFF' && buffer.slice(8, 12).toString('ascii') === 'WEBP') {
    const kind = buffer.slice(12, 16).toString('ascii');
    if (kind === 'VP8 ') {
      return { width: buffer.readUInt16LE(26) & 0x3fff, height: buffer.readUInt16LE(28) & 0x3fff };
    }
    if (kind === 'VP8L') {
      const bits = buffer.readUInt32LE(21);
      return { width: (bits & 0x3fff) + 1, height: ((bits >> 14) & 0x3fff) + 1 };
    }
    if (kind === 'VP8X') {
      const width = 1 + buffer.readUIntLE(24, 3);
      const height = 1 + buffer.readUIntLE(27, 3);
      return { width, height };
    }
  }
  return { width: 0, height: 0 };
};

// The image is optional — but a declared one must exist, or the slide renders an empty banner.
const imaged = groups.filter((group) => group.image);
check(
  'a declared image is a file that is actually shipped',
  imaged.every((group) => existsSync(join(PUBLIC_DIR, group.image.replace(/^\//, '')))),
  imaged.filter((group) => !existsSync(join(PUBLIC_DIR, group.image.replace(/^\//, '')))).map((g) => g.image).join(', ')
);
check(
  'a declared image says what it is',
  imaged.every((group) => (group.imageAlt ?? '').trim().length > 4),
  imaged.filter((group) => (group.imageAlt ?? '').trim().length <= 4).map((g) => g.id).join(', ')
);
check(
  'an image is a choice, not a quota',
  imaged.length >= 1 && imaged.length <= groups.length,
  `${imaged.length} of ${groups.length} groups have one`
);
// 320 px card, 16 px padding, ~128 px banner: ~2.4:1. Anything wider is cropped by `cover`; anything much
// narrower is cropped hard, so the picture has to survive that framing.
const BANNER_ASPECT = 2.4;
check(
  'a banner is wide enough for the frame it sits in',
  imaged.every((group) => {
    const { width, height } = imageSize(group.image);
    return Math.abs(width / height - BANNER_ASPECT) <= 1;
  }),
  imaged
    .map((group) => ({ group, size: imageSize(group.image) }))
    .filter(({ size }) => !size.width || Math.abs(size.width / size.height - BANNER_ASPECT) > 1)
    .map(({ group, size }) => `${group.id} ${size.width}x${size.height}`)
    .join(', ')
);
check(
  'a banner is big enough to not look like a thumbnail',
  imaged.every((group) => imageSize(group.image).width >= 640),
  imaged.filter((group) => imageSize(group.image).width < 640).map((g) => `${g.id} ${imageSize(g.image).width}px`).join(', ')
);

/* ── the history ────────────────────────────────────────────────────────────────────────── */

check('history starts with the current release', RELEASE_HISTORY[0].id === CURRENT_RELEASE.id, RELEASE_HISTORY[0].id);
check('history is at most three deep', RELEASE_HISTORY.length <= 3, `${RELEASE_HISTORY.length}`);
const historyIds = await releaseIds();
check('history ids are unique', new Set(historyIds).size === RELEASE_HISTORY.length, historyIds.join(', '));
const compareReleaseIds = (left, right) => {
  const a = left.split('.').map(Number);
  const b = right.split('.').map(Number);
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    const difference = (a[index] ?? 0) - (b[index] ?? 0);
    if (difference) return difference;
  }
  return 0;
};
check(
  'history runs newest first',
  RELEASE_HISTORY.every((release, i) => i === 0 || compareReleaseIds(release.id, RELEASE_HISTORY[i - 1].id) < 0),
  historyIds.join(' > ')
);


/* ── the split ──────────────────────────────────────────────────────────────────────────── */
// The chip draws at startup and the copy does not, so the id and label live in a light module. Two sources of
// truth for one string is a rot hazard; the boundary itself is a startup-cost hazard.

check(
  'the light module names the same release as the copy',
  CURRENT_RELEASE_ID === CURRENT_RELEASE.id && CURRENT_RELEASE_LABEL === CURRENT_RELEASE.label,
  `${CURRENT_RELEASE_ID} / ${CURRENT_RELEASE_LABEL} vs ${CURRENT_RELEASE.id} / ${CURRENT_RELEASE.label}`
);

/* ── the notes are actually *about* this release ────────────────────────────────────────── */
// Everything above holds the notes to a good *shape*, and a well-shaped note about a different release passes
// all of it. That is exactly how six PRs of ruler, grid, tarpapel and template work shipped with notes that
// still only mentioned Layers and zoom: the shape was fine. So the vocabulary of the work is checked against the
// copy — not commit subjects (those read like plumbing), but the words a reader would be told.

// The vocabulary is pinned per release, not to whatever happens to be current. A topic list that only ever
// described the newest release would fail the moment the next one shipped — and the notes for a past release
// were already written, so failing them afterwards would be demanding an edit to history rather than catching
// a missing sentence. Each entry is the release it describes, and the checks below run it against that release
// wherever it sits in the history.
const RELEASE_TOPICS = [
  {
    release: '2026.12.27',
    topics: [
      {
        topic: 'autosave and gesture performance',
        pattern: /\bFaster autosave and smoother canvas gestures\b[\s\S]{0,260}\bphoto-pan drags commit as a single undo step\b/i,
        why: 'the performance pass stopped redundant autosave serialization and undo flooding',
      },
      {
        topic: 'gradient print previews and contrast checks',
        pattern: /\bAccurate gradient print previews and contrast checks\b[\s\S]{0,260}\bpage gradient instead of assuming white\b/i,
        why: 'print previews and Design Ideas now respect page gradients',
      },
      {
        topic: '4:5 social portrait size and readable page names',
        pattern: /\bInstagram & Facebook 4:5 portrait size\b[\s\S]{0,220}\b1080 × 1350 px\b/i,
        why: 'social posters need the 4:5 portrait preset and human-readable page size names',
      },
    ],
  },
  {
    release: '2026.12.26',
    topics: [
      {
        topic: 'ten parents and community character stickers',
        pattern: /\bTen Parents & Community character stickers\b[\s\S]{0,280}\bThe text-free set includes a mother with a tote, a father helping a child, a welcoming parent couple, lola with fruit, lolo reading, a Brigada volunteer, a local farmer, a health worker, a safety officer and four partners standing together\b/i,
        why: 'the ten parent, elder and community-helper scenes should be described in What’s New',
      },
      {
        topic: 'text-free community art with editable local details',
        pattern: /\bEvery community figure is a separate transparent cut-out without baked-in captions\b[\s\S]{0,170}\bschool names, event dates, partner credits and local calls to action ready to add as editable text\b/i,
        why: 'community artwork must leave local school and event wording editable',
      },
    ],
  },
  {
    release: '2026.12.25',
    topics: [
      {
        topic: 'ten male and female teacher character stickers',
        pattern: /\bTen Teacher Characters action stickers\b[\s\S]{0,240}\bfive male and five female educators: textbook welcome, laptop and mug, Barong, pointer with blank idea bubble, PE coach, female welcome, storybook reading, presenter at a blank easel, star award ribbon, and a hijab-wearing teacher with tablet and folder\b/i,
        why: 'the educator set balances five male and five female teacher poses',
      },
      {
        topic: 'text-free educator art with editable school wording',
        pattern: /\bEvery educator is a separate transparent cut-out without baked-in lettering\b[\s\S]{0,180}\bblank bubbles, notebooks, book pages, easel, ribbon and clipboard leave school-specific wording ready to edit\b/i,
        why: 'school typography must remain editable rather than baked into teacher illustrations',
      },
    ],
  },
  {
    release: '2026.12.24',
    topics: [
      {
        topic: 'ten elementary girls character stickers',
        pattern: /\bTen Elementary Girls character stickers\b[\s\S]{0,260}\bbackpack greeting, picture-book reading, blank certificate, painting, hijab and notebooks, jump rope, globe exploration, plant care, class-program speaking and modern Filipiniana outfit\b/i,
        why: 'the ten elementary girl poses should be described in What’s New',
      },
      {
        topic: 'editable, text-free girl characters',
        pattern: /\bEvery girl is a separate transparent cut-out without baked-in captions\b[\s\S]{0,180}\bcrisp editable names, labels and school messages\b/i,
        why: 'school wording should remain editable and the character art text-free',
      },
    ],
  },
  {
    release: '2026.12.23',
    topics: [
      {
        topic: 'ten elementary boys character stickers',
        pattern: /\bTen Elementary Boys character stickers\b[\s\S]{0,260}\bbackpack greeting, storybook reading, star-sticker celebration, joyful jump, notebook writing, nature exploration, raised hand, basketball, library books and Barong-inspired cultural outfit\b/i,
        why: 'the ten elementary boy poses should be described in What’s New',
      },
      {
        topic: 'editable text-free pupil art',
        pattern: /\bEvery boy is a separate transparent cut-out without baked-in captions\b[\s\S]{0,180}\badd crisp editable names, labels and school messages\b/i,
        why: 'school-specific pupil labels must stay editable instead of being baked into art',
      },
    ],
  },
  {
    release: '2026.12.22',
    topics: [
      {
        topic: 'ten Teacher Life and School Events action stickers',
        pattern: /\bTen Teacher Life & School Events action stickers\b[\s\S]{0,180}\bworkshop presenting, LAC collaboration, lesson planning, school-office work, PTA partnership, recognition, event welcome, student care, ribbon openings and Teachers’ Day appreciation\b/i,
        why: 'the ten separate educator and school-event actions should be reflected in What’s New',
      },
      {
        topic: 'editable text-free educator and event art',
        pattern: /\bEvery action remains a text-free cut-out sticker\b[\s\S]{0,180}\bseminar titles, meeting details, school names and appreciation messages crisp and editable\b/i,
        why: 'teacher and school event wording must remain editable rather than baked into art',
      },
    ],
  },
  {
    release: '2026.12.21',
    topics: [
      {
        topic: 'ten School Arts and MAPEH sticker actions',
        pattern: /\bTen School Arts & MAPEH action stickers\b[\s\S]{0,130}\bpainting, clay sculpture, guitar, hand drum, choir, theater, Filipino folk dance, photography, paper crafts and contemporary dance\b/i,
        why: 'the creative set covers visual arts, music, performance, dance, craft and photography actions',
      },
      {
        topic: 'text-free editable arts-event typography',
        pattern: /\bText-free art\b[\s\S]{0,140}\bseparate cut-out sticker\b[\s\S]{0,120}\bexhibit titles\b[\s\S]{0,110}\bschool details as editable text\b/i,
        why: 'school-specific exhibit and performance details should remain editable above the art',
      },
    ],
  },
  {
    release: '2026.12.20',
    topics: [
      {
        topic: 'ten text-free sports and intramurals actions',
        pattern: /\bTen School Sports & Intramurals action stickers\b[\s\S]{0,120}\bstudent actions for relay, volleyball, basketball, soccer, badminton, sepak takraw, table tennis, safe arnis practice, hurdles and swimming\b/i,
        why: 'the pack offers a broad range of recognizable student sports actions, including Filipino sports',
      },
      {
        topic: 'editable sports-day typography',
        pattern: /\bText-free action art\b[\s\S]{0,140}\bseparate cut-out sticker\b[\s\S]{0,120}\bteam names\b[\s\S]{0,100}\bschool identifiers as editable text\b/i,
        why: 'team identities and event details should remain customizable above the sports art',
      },
    ],
  },
  {
    release: '2026.12.19',
    topics: [
      {
        topic: 'ten human-action stickers and their classroom scenes',
        pattern: /\bTen reusable Student & Teacher action stickers\b[\s\S]{0,180}\bstudents reading, presenting, experimenting, painting, collaborating\b[\s\S]{0,150}\bteacher mentoring and encouragement scenes\b/i,
        why: 'the new built-in pack fills the identified gap in reusable student and teacher activity art',
      },
      {
        topic: 'separate text-free cut-out character illustrations',
        pattern: /\bText-free illustrations\b[\s\S]{0,140}\bseparate cut-out sticker\b[\s\S]{0,140}\beditable lesson titles\b/i,
        why: 'reusable human illustrations stay separate from school-specific editable copy',
      },
    ],
  },
  {
    release: '2026.12.18',
    topics: [
      {
        topic: 'built-in School Clubs & Digital kit and layers',
        pattern: /\bten-piece School Clubs & Digital kit\b[\s\S]{0,180}\btwo modern editorial backdrops\b[\s\S]{0,180}\bsix campus-press, broadcasting, robotics, ICT and esports stickers\b[\s\S]{0,120}\bblank hexagonal club crest\b/i,
        why: 'the built-in pack covers student organizations, campus journalism and modern digital events',
      },
      {
        topic: 'editable club and event typography',
        pattern: /\bText-free assets\b[\s\S]{0,160}\bclub names\b[\s\S]{0,140}\bdigital-citizenship messages as editable text\b/i,
        why: 'club identity and school-specific event copy should remain editable above the artwork',
      },
    ],
  },
  {
    release: '2026.12.17',
    topics: [
      {
        topic: 'built-in early-grades and Moving Up kit',
        pattern: /\bten-piece Kindergarten & Moving Up kit\b[\s\S]{0,180}\btwo sunny storybook backdrops\b[\s\S]{0,180}\bblank kindergarten rosette\b[\s\S]{0,180}\bready in the picker\b/i,
        why: 'the new early-grades set should be discoverable as a built-in kit for learning and ceremony designs',
      },
      {
        topic: 'editable early-grades ceremony wording',
        pattern: /\bText-free art\b[\s\S]{0,160}\bclass names\b[\s\S]{0,120}\bMoving Up headlines as editable typography\b/i,
        why: 'school identity and ceremony headlines should not be flattened into the illustrations',
      },
    ],
  },
  {
    release: '2026.12.16',
    topics: [
      {
        topic: 'built-in Nutrition Month pack and its layers',
        pattern: /\bten-piece Nutrition Month kit, built in\b[\s\S]{0,180}\btwo school-garden and healthy-meal backdrops\b[\s\S]{0,150}\bsix Filipino food and wellness stickers\b[\s\S]{0,120}\bavailable directly in the picker\b/i,
        why: 'the complete Nutrition Month set should be discoverable in the built-in picker',
      },
      {
        topic: 'editable Nutrition Month campaign details',
        pattern: /\bText-free artwork\b[\s\S]{0,160}\bNutrition Month theme\b[\s\S]{0,130}\baward text\b/i,
        why: 'school-specific themes, schedules, pledges and award lettering remain editable',
      },
    ],
  },
  {
    release: '2026.12.15',
    topics: [
      {
        topic: 'distinct Filipino civic and heritage pack',
        pattern: /\bten-piece Buwan ng Wika & Heritage pack\b[\s\S]{0,220}\btwo civic backdrops\b[\s\S]{0,150}\bsix Filipino heritage stickers\b[\s\S]{0,120}\bseparate from the Champs Cultural Motifs pack\b/i,
        why: 'the new civic pack has its own built-in identity and does not replace the existing cultural kit',
      },
      {
        topic: 'editable civic and language celebration wording',
        pattern: /\bText-free art\b[\s\S]{0,150}\bBuwan ng Wika theme\b[\s\S]{0,120}\baward wording\b/i,
        why: 'the artwork should leave local program and certificate typography editable',
      },
    ],
  },
  {
    release: '2026.12.14',
    topics: [
      {
        topic: 'built-in Earth Day pack and its layer mix',
        pattern: /\bten-piece Earth Day pack, built in\b[\s\S]{0,180}\btwo backdrops\b[\s\S]{0,130}\bsix earth-care stickers\b[\s\S]{0,120}\bZIP import\b/i,
        why: 'the new eco-themed set must be immediately available in the built-in pack picker',
      },
      {
        topic: 'earth-care sticker range',
        pattern: /\bEarth in caring hands\b[\s\S]{0,200}\breusable produce tote\b[\s\S]{0,100}\bbirdhouse garden\b/i,
        why: 'the six movable sticker concepts cover multiple clean-and-green actions',
      },
      {
        topic: 'editable campaign wording',
        pattern: /\bText-free art\b[\s\S]{0,140}\bschool names\b[\s\S]{0,100}\bzero-waste pledges remain editable\b/i,
        why: 'Earth Day artwork should not flatten school-specific campaign typography',
      },
    ],
  },
  {
    release: '2026.12.13',
    topics: [
      {
        topic: 'ten-piece Back-to-School, PTA & Enrollment kit',
        pattern: /\bten-piece Back-to-School, PTA & Enrollment kit\b[\s\S]{0,220}\btwo welcome and PTA backdrops\b[\s\S]{0,120}\bsix school and family stickers\b/i,
        why: 'the pack layout and school/community scope must be clear in the release notes',
      },
      {
        topic: 'editable school names and enrollment details',
        pattern: /\bText-free artwork\b[\s\S]{0,170}\bschool names\b[\s\S]{0,120}\benrollment instructions\b/i,
        why: 'all generated art leaves typography editable for school-specific use',
      },
    ],
  },
  {
    release: '2026.12.12',
    topics: [
      {
        topic: 'ten new DRRM and school-health pieces',
        pattern: /\bTen new pieces expand DRRM & School Health to twenty\b[\s\S]{0,210}\bwellness-and-response room backdrop\b[\s\S]{0,150}\bfive health and preparedness stickers\b/i,
        why: 'Batch 4 adds assets without replacing the existing DRRM & School Health pack',
      },
      {
        topic: 'flood preparedness and student response volunteers',
        pattern: /\bflood-ready supply bundle\b[\s\S]{0,160}\bstudent emergency volunteers\b[\s\S]{0,100}\bsolar radio\b/i,
        why: 'the new DRRM stickers make concrete safety concepts available as movable art',
      },
      {
        topic: 'editable wellbeing instructions and badge centers',
        pattern: /\bText-free health art\b[\s\S]{0,160}\bBlank badge centers\b[\s\S]{0,100}\beditable\b/i,
        why: 'the health illustrations and badges must not flatten school-specific writing',
      },
    ],
  },
  {
    release: '2026.12.11',
    topics: [
      {
        topic: 'ten assets expand Science, Math & Robotics',
        pattern: /\bTen new pieces\b[\s\S]{0,160}\bdiscovery-classroom backdrop\b[\s\S]{0,150}\bfive science-and-engineering stickers\b/i,
        why: 'the next batch expands the existing built-in STEM kit to twenty pieces with clear layer types',
      },
      {
        topic: 'blank editable badges and frames',
        pattern: /\btext-free\b[\s\S]{0,140}\bopen centers\b[\s\S]{0,100}\bAdd them separately\b/i,
        why: 'the STEM art must leave editable award wording and titles open',
      },
    ],
  },
  {
    release: '2026.12.10',
    topics: [
      {
        topic: 'Reading Corner frames with transparent centers',
        pattern: /\bportrait page border\b[\s\S]{0,180}\bbanner frame\b[\s\S]{0,80}\btransparent centers\b/i,
        why: 'the two requested frame formats must be discoverable and usable over editable text',
      },
      {
        topic: 'the open-book reading sticker',
        pattern: /\bopen book\b[\s\S]{0,180}\bReading Corner sticker\b/i,
        why: 'the cozy storybook illustration is a separate movable pack asset',
      },
      {
        topic: 'six blank badges across three themed kits',
        pattern: /\bSix blank badges\b[\s\S]{0,260}\bseashell\b[\s\S]{0,140}\brosette\b/i,
        why: 'two badges were added to each of the cultural, underwater and Valentine kits',
      },
      {
        topic: 'the capiz parol sticker',
        pattern: /\bparol\b[\s\S]{0,180}\bCultural Motifs\b/i,
        why: 'the cultural pack also gets its requested Filipino lantern sticker',
      },
    ],
  },
  {
    release: '2026.12.9',
    topics: [
      {
        topic: 'seven DepEd pages receiving subject-matched artwork',
        pattern: /\bSeven DepEd\b[\s\S]{0,140}\bartwork\b/i,
        why: 'the seven poster and corner templates are the user-visible scope of the pack',
      },
      {
        topic: 'the pack layers and piece count',
        pattern: /\bten-piece\b[\s\S]{0,180}\bbackdrop\b[\s\S]{0,180}\bframe\b[\s\S]{0,180}\bstickers\b[\s\S]{0,120}\bbadge\b/i,
        why: 'the new built-in pack has four layer types, not one flattened illustration',
      },
      {
        topic: 'editable text and the transparent frame center',
        pattern: /\beditable text\b[\s\S]{0,160}\btransparent\b/i,
        why: 'the artwork must not compromise editable words or the nameplate frame opening',
      },
    ],
  },
  {
    release: '2026.12.8',
    topics: [
      {
        topic: 'the four-page programs and new occasions',
        pattern: /\bfour-page\b[\s\S]{0,180}\bprograms?\b[\s\S]{0,220}\b(?:concert|wedding|cultural)\b/i,
        why: 'the release adds event-specific programs, not just a general layout refresh',
      },
      {
        topic: 'conference agenda and editable QR',
        pattern: /\bconference\b[\s\S]{0,180}\bagenda\b[\s\S]{0,240}\bQR\b/i,
        why: 'the QR and agenda are tangible details in the new conference booklet',
      },
      {
        topic: 'honors roster categories',
        pattern: /\broster\b[\s\S]{0,220}\bHighest Honors\b/i,
        why: 'the Recognition & Honors program includes an editable award roster',
      },
      {
        topic: 'theme-linked handout and contrast',
        pattern: /\bworkshop handout\b[\s\S]{0,220}\btheme-linked\b[\s\S]{0,180}\bcontrast\b/i,
        why: 'the workshop handout preserves theme links and palette contrast',
      },
    ],
  },
  {
    release: '2026.11',
    topics: [
      {
        topic: 'rulers and guides',
        pattern: /\bruler|\bguides?\b/i,
        why: 'the ruler work is the most visible change in that release',
      },
      {
        topic: 'the grid snapping',
        pattern: /\bgrid\b[\s\S]{0,80}\bsnap|\bsnap[\s\S]{0,80}\bgrid/i,
        why: 'a switch that was drawn and wired to nothing is exactly the kind of thing notes exist for',
      },
      {
        topic: 'tarpapel sheets',
        pattern: /\btarpapel\b/i,
        why: 'the tarpapel measures differently now',
      },
      {
        topic: 'Merge & Print',
        pattern: /\bmerge\b[\s\S]{0,40}\bprint\b|\bprint[\s\S]{0,40}\bmerge\b/i,
        why: 'a new way to print a class set, and the only place cut lines are explained',
      },
      {
        topic: 'templates that fit',
        pattern: /\btemplates?\b/i,
        why: 'twenty-seven boxes moving is visible on every template page',
      },
    ],
  },
  {
    release: '2026.12.7',
    topics: [
      {
        topic: 'the format itself',
        pattern: /\bpub\b|\bpublisher\b/i,
        why: 'the notes have to name the file they are about',
      },
      {
        topic: 'arriving as pages, not onto one page',
        pattern: /\bpages?\b/i,
        why: 'where a .pub lands is the first thing a reader will look for',
      },
      {
        topic: 'the text that stays editable',
        pattern: /\beditable text\b|\btext box/i,
        why: 'editable text is what separates this from inserting a picture of a page',
      },
      {
        topic: 'the paper it was designed on',
        pattern: /\bpaper\b|\bPublishers? laid it out\b|\bsize\b/i,
        why: 'a page that arrives at the wrong size is the failure the unit conversion exists to prevent',
      },
      {
        topic: 'one undo for the whole import',
        pattern: /\bone undo\b|\bundo\b/i,
        why: 'the import must be one history step, and it is easy to regress',
      },
      {
        topic: 'what happens with no converter',
        pattern: /\bconverter\b/i,
        why: 'the absence of the service is the feature’s other half, and users will hit it',
      },
      {
        topic: 'export as PDF via LibreOffice Draw as the way out',
        pattern: /LibreOffice Draw.*\bexport as PDF\b|\bsave (?:it )?as PDF\b/i,
        why: 'the fallback has to end in something the reader can actually do',
      },
    ],
  },
  {
    release: '2026.12.6',
    topics: [
      {
        topic: 'the six templates',
        pattern: /\bsix\b[\s\S]{0,60}\btemplates?\b|\btemplates?\b[\s\S]{0,60}\bsix\b/i,
        why: 'six named layouts are the whole release, and "templates" alone does not say how many',
      },
      {
        topic: 'the colour scheme doing the work',
        pattern: /\bcolou?r scheme\b|\bpalettes?\b/i,
        why: 'the notes have to name the control the reader is being sent to',
      },
      {
        topic: 'the whole page changing at once',
        pattern: /\bwhole page\b|\bpage changes? colou?r\b|\brecolou?r/i,
        why: 'a band changing is not the feature; the page changing is',
      },
      {
        topic: 'the single undo step',
        pattern: /\bone undo\b|\bundoin/i,
        why: 'a scheme switch that cost forty undos would be worse than not switching',
      },
      {
        topic: 'the ink that works on the bright accents',
        pattern: /\bblack\b|\bink\b|\breadable\b/i,
        why: 'the accent is the one scheme role with no obvious ink, so the notes say which one it takes',
      },
      {
        topic: 'your own colours left alone',
        pattern: /\b(?:own|your|hand)\b[\s\S]{0,60}\bcolou?rs?\b|\bbespoke\b/i,
        why: 'the fear a themed document raises is that a hand-picked colour will be hijacked',
      },
    ],
  },
  {
    release: '2026.12.5',
    topics: [
      {
        topic: 'equal spacing between neighbours',
        pattern: /\bequal\b[\s\S]{0,40}\bgaps?\b|\bgaps?\b[\s\S]{0,40}\bequal\b/i,
        why: 'matching a neighbouring gap is the headline of this release',
      },
      {
        topic: 'the measured distance',
        pattern: /\bmeasured\b|\bpixels?\b|\bdistances?\b/i,
        why: 'the pill is the visible proof that the gap is right',
      },
      {
        topic: 'the guide naming its owner',
        pattern: /\bbadge\b|\bwhich of your edges\b|\bbelongs to\b/i,
        why: 'a line that does not say what it joined is the thing this release fixed',
      },
      {
        topic: 'zoom-independent pull',
        pattern: /\b25\s?%\b|\b200\s?%\b|\bzoomed?\b/i,
        why: 'the six screen pixels promise is stated as a comparison across zoom',
      },
      {
        topic: 'the multi-select that snapped to itself',
        pattern: /\bgroup\b[\s\S]{0,80}\b(?:itself|own)\b|\bselection\b[\s\S]{0,60}\bself\b/i,
        why: 'the self-snapping group is the bug people reported without knowing it',
      },
      {
        topic: 'resize snapping',
        pattern: /\bresiz/i,
        why: 'edges snapping during a resize is the second half of the feature',
      },
      {
        topic: 'hidden versus locked targets',
        pattern: /\blocked\b|\bhidden\b/i,
        why: 'locking a frame to align to it is a deliberate decision, not an accident',
      },
    ],
  },
  {
    release: '2026.12.4',
    topics: [
      {
        topic: 'the file formats it takes',
        pattern: /\bsvg\b|\bpdf\b/i,
        why: 'a new import that does not name its formats is a note nobody can act on',
      },
      {
        topic: 'a drawing arriving as editable layers',
        pattern: /\btext box\b|\bshapes?\b[\s\S]{0,60}\b(?:fill|radius|layers?)\b/i,
        why: 'editable-versus-a-picture is the whole difference from inserting an image',
      },
      {
        topic: 'the page fits around the drawing',
        pattern: /\bfits?\b[\s\S]{0,60}\b(?:page|sheet|paper)\b|\bproportion\b/i,
        why: 'scaling to the sheet is the thing that was broken in every early attempt',
      },
      {
        topic: 'points becoming paper-relative pixels',
        pattern: /\bpoints?\b|\bpaper size\b|\btoo small\b/i,
        why: 'a PDF imported 25% small is the failure the unit conversion exists to prevent',
      },
      {
        topic: 'PDF text as editable text',
        pattern: /\beditable text\b|\btext box\b/i,
        why: 'the editable-text toggle is the feature; the picture alone is not',
      },
      {
        topic: 'one undo for the whole import',
        pattern: /\bone undo\b|\bundo\b/i,
        why: 'a forty-step import would be worse than no import, and it is easy to regress',
      },
      {
        topic: 'multi-page files becoming pages',
        pattern: /\bpages?\b[\s\S]{0,60}\b(?:beside|laid out|many pages|ten pages|its own)\b|\bmulti-?page\b/i,
        why: 'a ten-page PDF arriving as one page is the other half of the journey',
      },
    ],
  },
  {
    release: '2026.12.3',
    topics: [
      {
        topic: 'the curated palettes',
        pattern: /\bpastel\b|\bneon\b[\s\S]{0,60}\bcertificate\b|\bcollections?\b/i,
        why: 'six fixed moods are the feature; naming one is the fastest way to say so',
      },
      {
        topic: 'gradients, and where they are offered',
        pattern: /\bgradients?\b/i,
        why: 'the pill appearing only on gradient-capable roles is the part people will ask about',
      },
      {
        topic: 'the contrast rule',
        pattern: /\b4\.5\b|\bcontrast\b|\breadab/i,
        why: 'a curated swatch that silently changes on text is the thing that would look like a bug',
      },
      {
        topic: 'the six corner styles',
        pattern: /\bsquircle\b|\bticket\b|\bleaf\b|\bcorner\b/i,
        why: 'a radius becoming six styles is visible on every card in the app',
      },
      {
        topic: 'the colour wheel',
        pattern: /\bwheel\b/i,
        why: 'the wheel replaced the one control in that row that changed nothing',
      },
    ],
  },
  {
    release: '2026.12.2',
    topics: [
      {
        topic: 'the story spread',
        pattern: /\bstory\b[\s\S]{0,60}\b(?:spread|page)\b|\bRead-Aloud\b/i,
        why: 'a new sheet in Reading Corner is the whole point of this patch',
      },
      {
        topic: 'the picture set into the page',
        pattern: /\b(?:oval|mask)\b/i,
        why: 'the vignette is what makes it read as a book rather than a poster',
      },
      {
        topic: 'lighter gallery cards',
        pattern: /\b(?:card|gallery)\b[\s\S]{0,120}\b(?:kB|MB|small|light|quick)\b/i,
        why: 'the pack-thumbnail fix is a speed users feel on Home, not a refactor',
      },
      {
        topic: 'locked tarpapel artwork',
        pattern: /\block(?:ed)?\b/i,
        why: 'art that stayed put is the visible half of the locking fix',
      },
    ],
  },
  {
    release: '2026.12.1',
    topics: [
      {
        topic: 'WordArt movement after editing',
        pattern:
          /\b(?:move|drag|resize|rotate)\b[\s\S]{0,100}\bWordArt\b|\bWordArt\b[\s\S]{0,100}\b(?:move|drag|resize|rotate)\b/i,
        why: 'selection controls must work immediately after the text editor has been used',
      },
      {
        topic: 'photo-safe Backspace and Delete',
        pattern: /\bBackspace\b[\s\S]{0,100}\bDelete\b[\s\S]{0,140}\b(?:photo|photograph|picture)/i,
        why: 'editing text must not delete the photograph or other selected objects behind it',
      },
      {
        topic: 'all 72 School Clipart pictures',
        pattern: /\b72\b[\s\S]{0,60}\bSchool Clipart\b/i,
        why: 'the repaired panel and shared School Kit grid show the complete catalogue',
      },
      {
        topic: 'clipart thumbnail recovery',
        pattern: /\bthumbnail/i,
        why: 'project-relative thumbnails and original-image fallback are the visible repair',
      },
    ],
  },
  {
    release: '2026.12',
    topics: [
      {
        topic: 'the template redesign',
        pattern: /\btemplates?\b/i,
        why: 'the redesign is the thing a teacher opens the app to see',
      },
      {
        topic: 'semantic headline selection',
        pattern: /\bheadline\b/i,
        why: 'a name or a quotation being treated as the title is the bug this fixes',
      },
      {
        topic: 'Design Ideas',
        pattern: /\bdesign ideas\b|\bideas\b[\s\S]{0,40}\brank/i,
        why: 'ranking alternatives for the page is a new way to reach the redesigned layouts',
      },
      {
        topic: 'the legible body floor',
        pattern: /\b9 point\b|\blegible\b|\breadable\b/i,
        why: 'copy set at 9 point to clear the footer is the thing that stops happening',
      },
    ],
  },
];

/*
 * A release that has fallen out of the three-deep window is still in `whatsNewRelease.ts` as a written
 * record, but demanding its sentences would be demanding an edit to history. So the vocabulary check runs
 * over the window: every release *in* the history must be described, and a topic list for an id that is no
 * longer shipped is skipped rather than failed.
 */
check(
  'every release in the window has a vocabulary to be held to',
  RELEASE_HISTORY.every((entry) => RELEASE_TOPICS.some((row) => row.release === entry.id)),
  RELEASE_HISTORY.filter((entry) => !RELEASE_TOPICS.some((row) => row.release === entry.id)).map((e) => e.id).join(', ')
);

for (const { release: releaseId, topics } of RELEASE_TOPICS) {
  const release = RELEASE_HISTORY.find((entry) => entry.id === releaseId);
  if (!release) continue;
  check(
    `release ${releaseId} is in the history, so its notes can be held to their topics`,
    release !== undefined,
    RELEASE_HISTORY.map((entry) => entry.id).join(', ')
  );
  const copy = release.items.map((item) => `${item.title} ${item.detail}`).join(' ');
  for (const { topic, pattern, why } of topics) {
    check(`${releaseId} mentions ${topic}`, pattern.test(copy), why);
  }
}

// An item that names no noun a person can act on is a placeholder that passed the shape check.
check(
  'no item is a placeholder',
  CURRENT_RELEASE.items.every((item) => item.title.trim().length >= 12 && item.detail.trim().length >= 60),
  CURRENT_RELEASE.items
    .filter((item) => item.title.trim().length < 12 || item.detail.trim().length < 60)
    .map((item) => item.title)
    .join(', ')
);

// The details are the authored voice; a detail that is a commit subject ("fix: ...", "feat(scope): ...") is the
// generated changelog this release deliberately is not.
check(
  'the details read as prose, not as commit subjects',
  CURRENT_RELEASE.items.every((item) => !/^(fix|feat|chore|refactor|docs|test|build|perf|ci)(\(|:)/i.test(item.title)),
  CURRENT_RELEASE.items.map((item) => item.title).join(' | ')
);

const CHIP = readFileSync(new URL('../src/components/statusbar/WhatsNewChip.tsx', import.meta.url), 'utf8');
const PANEL = readFileSync(new URL('../src/components/statusbar/WhatsNewPanel.tsx', import.meta.url), 'utf8');
const UTIL = readFileSync(new URL('../src/utils/whatsNew.ts', import.meta.url), 'utf8');

check(
  'the chip does not import the copy',
  !/from '.*constants\/whatsNewRelease'/.test(CHIP) && !/from '.*constants\/whatsNew'/.test(CHIP),
  'the notes must arrive with the panel chunk, not the entry bundle'
);
check('the panel is lazy, not a static import', CHIP.includes('lazy(') && CHIP.includes("import('./WhatsNewPanel')"), '');
check('the panel is where the copy is imported', PANEL.includes("constants/whatsNewRelease'"), '');
check(
  'the unseen logic needs no copy to answer',
  !/from '.*constants\/(whatsNewRelease|whatsNew)'/.test(UTIL),
  'hasUnseenRelease() runs on mount; it must not pull the panel chunk in'
);

/* ── the dot ────────────────────────────────────────────────────────────────────────────── */

let store = new Map();
globalThis.localStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
};

check('a machine that has never read one shows the dot', hasUnseenRelease() === true);
check('nothing is stored before it is read', readSeenRelease() === null);

markReleaseSeen();
check('reading stores the release id', readSeenRelease() === CURRENT_RELEASE.id, String(readSeenRelease()));
check('and the dot goes', hasUnseenRelease() === false);
check('under one key', store.has(WHATS_NEW_KEY), WHATS_NEW_KEY);

markReleaseSeen();
check('reading twice is still just read', hasUnseenRelease() === false);

markReleaseSeen('2026.10');
check('a newer release brings the dot back', hasUnseenRelease() === true);

globalThis.localStorage = {
  getItem: () => {
    throw new Error('private mode');
  },
  setItem: () => {
    throw new Error('quota');
  },
};
check('a throwing store reads as unseen', hasUnseenRelease() === true);
check('and marking it seen does not throw', (() => {
  try {
    markReleaseSeen();
    return true;
  } catch {
    return false;
  }
})());

/* ── the paging chevrons ─────────────────────────────────────────────────────────────────── */

/*
 * The reported bug: the Next chevron in the release card did nothing.
 *
 * The card is portalled to `document.body`, so it is not inside the chip's DOM — and the chip closed the panel on
 * any `mousedown` outside its own subtree, which is every click *in* the card. The chevron was live all along; the
 * panel closed on the way to being paged.
 *
 * Rendered rather than grepped, because this is a wiring fault and only a click can see it: a source assertion
 * can confirm a handler exists while the panel shuts on the pointerdown that precedes it.
 */
{
  const { JSDOM } = createRequire(import.meta.url)('jsdom');
  const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', {
    url: 'http://localhost/',
  });
  const { window: win } = dom;
  const saved = { window: globalThis.window, document: globalThis.document, raf: win.requestAnimationFrame };
  globalThis.window = win;
  globalThis.document = win.document;
  Object.defineProperty(globalThis, 'navigator', { value: win.navigator, configurable: true });
  globalThis.HTMLElement = win.HTMLElement;
  globalThis.IS_REACT_ACT_ENVIRONMENT = true;
  globalThis.localStorage = win.localStorage;
  win.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 0);
  win.cancelAnimationFrame = (id) => clearTimeout(id);
  globalThis.requestAnimationFrame = win.requestAnimationFrame;
  globalThis.cancelAnimationFrame = win.cancelAnimationFrame;

  const React = (await import('react')).default;
  const { createRoot } = await import('react-dom/client');
  const { act } = await import('react');
  const { build } = await import('vite');
  const outDir = join(process.cwd(), 'node_modules', '.cache', 'whats-new');
  await build({
    configFile: false,
    logLevel: 'error',
    build: {
      lib: { entry: 'src/components/statusbar/WhatsNewChip.tsx', formats: ['es'], fileName: 'chip' },
      outDir,
      emptyOutDir: true,
      rollupOptions: { external: ['react', 'react-dom', 'react/jsx-runtime', 'lucide-react'] },
    },
  });
  const { WhatsNewChip } = await import(`file://${join(outDir, 'chip.js')}`);

  const root = createRoot(win.document.getElementById('root'));
  const settle = async (ms = 60) => {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, ms));
    });
  };
  const panel = () => win.document.body.querySelector('.sp-whatsnew-panel');
  const title = () => panel()?.querySelector('[aria-live="polite"]')?.textContent?.trim();
  const chip = () =>
    [...win.document.querySelectorAll('#root button')].find((b) => /What.s new/.test(b.textContent));
  // A real press: mousedown, mouseup, click — the order that exposed the bug.
  const tap = async (el) => {
    await act(async () => {
      for (const type of ['mousedown', 'mouseup', 'click']) {
        el.dispatchEvent(new win.MouseEvent(type, { bubbles: true }));
      }
    });
    await settle();
  };
  const chevron = (label) => win.document.querySelector(`[aria-label="${label}"]`);
  const groups = CURRENT_RELEASE.groups;

  try {
    await act(async () => {
      root.render(React.createElement(WhatsNewChip));
    });
    await settle();
    await tap(chip());
    check('the card opens', Boolean(panel()));
    check('and lands on the first group', title() === groups[0].title, String(title()));

    await tap(chevron('Next group'));
    check('the Next chevron pages the card', title() === groups[1]?.title, String(title()));
    check('and leaves it open to be paged again', Boolean(panel()));

    await tap(chevron('Previous group'));
    check('the Previous chevron pages back', title() === groups[0].title, String(title()));

    // Wrapping: the last group's Next is the first, and the first group's Previous is the last.
    await tap(chevron('Previous group'));
    check('Previous wraps to the last group', title() === groups[groups.length - 1].title, String(title()));
    await tap(chevron('Next group'));
    check('Next wraps to the first group', title() === groups[0].title, String(title()));

    // The dots are the same fault waiting to happen, so they are held to the same click.
    const dots = [...win.document.querySelectorAll('[aria-label^="Go to "]')];
    check('there is a dot per group', dots.length === groups.length, String(dots.length));
    await tap(dots[1]);
    check('a dot jumps to its group', title() === groups[1]?.title, String(title()));

    await tap([...win.document.querySelectorAll('button')].find((b) => /Got it/.test(b.textContent)));
    check('"Got it" still closes the card', !panel());

    // The fix must not make the panel un-closable from outside.
    await tap(chip());
    await act(async () => {
      win.document.body.dispatchEvent(new win.MouseEvent('mousedown', { bubbles: true }));
    });
    await settle();
    check('a click outside still closes it', !panel());
  } catch (error) {
    check('the card renders and pages without throwing', false, String(error?.message ?? error));
  } finally {
    await act(async () => {
      root.unmount();
    });
    rmSync(outDir, { recursive: true, force: true });
    globalThis.window = saved.window;
    globalThis.document = saved.document;
    win.requestAnimationFrame = saved.raf;
  }
}

/* ── the card does not resize or drift under the pointer ───────────────────────────────────── */

/*
 * Two faults the reader reported as one: "the whats new floats as we go to next".
 *
 *   a) A group with no banner dropped 108 px of card height on the frame that paged to it.
 *   b) The list was `max-h`, so a group with one item made the card shorter than one with five.
 *
 * Either way the panel resized between slides, everything below re-flowed, and an upward card that is positioned
 * by its own measured height moved. Both are asserted as source shape because they are layout facts, and the
 * paging itself is proven by the rendered checks above.
 */
{
  const panel = readFileSync('src/components/statusbar/WhatsNewPanel.tsx', 'utf8');

  // Every group carries a banner, so paging never adds or removes one.
  const groupsWithoutImage = CURRENT_RELEASE.groups.filter((group) => !group.image);
  check(
    'every group in the release carries a banner',
    groupsWithoutImage.length === 0,
    groupsWithoutImage.map((g) => g.title).join(', ')
  );
  const missingFiles = CURRENT_RELEASE.groups
    .filter((group) => group.image)
    .filter((group) => !existsSync(join('public', group.image.replace('./', ''))));
  check(
    'every banner it names is actually shipped',
    missingFiles.length === 0,
    missingFiles.map((g) => g.image).join(', ')
  );

  // The list is a fixed height, not a max — otherwise the card is a different size per group.
  check(
    'the notes list holds one height across slides',
    /h-\[216px\][^"]*overflow-y-auto/.test(panel) && !/max-h-\[216px\][^"]*overflow-y-auto/.test(panel),
    'a `max-h` list resizes the card per group'
  );

  /*
   * The listener stays in the capture phase — the Home banner's anchor is inside a scrolling container, and
   * `check:home` requires it. What stops the creep is the guard inside `place()`: it returns without setting state
   * when the anchor has not moved, so a scroll of the notes leaves the card exactly where it was.
   */
  check(
    'scrolling the notes does not move the card',
    /lastKey/.test(panel) && /if \(key === lastKey\) return;/.test(panel),
    'place() re-renders on every scroll event, so the card creeps a pixel at a time'
  );
  check(
    'and the anchor is still tracked through capture, for the Home banner',
    /addEventListener\('scroll', place, \{ capture: true/.test(panel),
    'the Home banner sits in an inner scroller; without capture the card would not follow it'
  );
}

console.log(failures === 0 ? `All ${total} what's-new checks passed.` : `${failures} of ${total} what's-new checks failed.`);
process.exitCode = failures === 0 ? 0 : 1;

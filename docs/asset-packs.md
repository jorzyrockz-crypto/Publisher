# Asset packs

A pack is a kit of pieces drawn to be used together — a backdrop, the frames that sit on it, the
stickers that go over both — plus one `manifest.json` that lists them. The app ships a broad **Story Kit**
and dedicated school and theme packs; readers can also import their own.

The Story Kit holds both of the registers we drew — storybook reading corners and the eco / fiesta
campaign pieces — because a teacher choosing a frame should not have to know which drawing session it
came from. The eco twenty-six are *also* built as a standalone `.zip` (`sample pack`, one small link
in the picker), which is what you hand someone who wants a pack to copy, and what the import route is
tested against. Both come out of one table in the builder, so the built-in kit and the sample can
never disagree.

## The manifest

```json
{
  "packId": "storybook-reading-v1",
  "name": "Storybook & Reading Corner",
  "version": "1.0.0",
  "assets": [
    {
      "id": "frame-top-canopy",
      "label": "Hanging Canopy Leaves",
      "layer": "frame",
      "tags": ["leaves", "border", "top", "frame"],
      "slot": "top",
      "thumb": "thumbs/frame-top-canopy.webp",
      "full": "full/frame-top-canopy.webp",
      "width": 1024,
      "height": 408
    }
  ]
}
```

- **`thumb` and `full` are separate files.** A picker that decodes twelve 1200px images to draw a
  grid of chips is why a tablet feels slow; the thumb is 400px on its long edge and the full size is
  only read when a piece is placed.
- **`layer`** is the organising idea: `backdrop` fills a page and goes to the back, `frame` spans the
  width at an edge, `sticker` and `badge` arrive as small objects in the middle.
- **`slot`** (`top` | `bottom` | `left` | `right` | `corner`) is an addition to the published schema: a
  hint for where a frame piece wants to land. Unknown `slot` values are dropped rather than fatal.
  The vertical pair is real, not decoration: a `left`/`right` frame scales to the page *height* and
  pins to that edge, so a side border stays a border on a portrait poster.
- **`fit: 'page'`**, alongside `slot`, means the piece was drawn *as* a page: corner clusters that
  have to land on the page's own corners. It is placed stretched to the paper rather than fitted to
  the page width. A 4-corner frame fitted to the width of a portrait page puts its lower clusters
  halfway down the page, floating; stretched, the same leaves sit on the corners where they were
  drawn, and a bit of horizontal give in foliage is invisible. Also optional, also dropped if
  unknown.
- Paths are relative to the pack root and may not leave it — `../x.webp` is refused by name.

`parseManifest` is the only way in, and its errors name the offending asset: a pack author gets
*"assets[0].thumb must stay inside the pack ("../t.webp")"*, not *"invalid manifest"*. It refuses an
empty asset list, an unknown layer, a duplicate id, and a missing or non-positive width.

## The store (`src/utils/assetStore.ts`)

No dependency at all: IndexedDB is the store, `DecompressionStream` unpacks zips, and the only cache
is a `Map` of object URLs.

| function | what it does |
|---|---|
| `installAssetPack(manifest, files)` | writes the manifest and every `{ path → Blob }` in one transaction; checks first that every `thumb` and `full` is present |
| `listInstalledPacks()` | everything imported, newest first, as `PackSummary` with `source: 'installed'` |
| `listAssetPacks()` | the built-in kit first, then the imported ones — what the picker shows |
| `getAssetUrl(pack, entry, size)` | a display URL: a file URL for the built-in kit, a cached blob URL for an import |
| `getAssetDataUrl(pack, entry, size)` | the insert-time form — see below |
| `uninstallAssetPack(packId)` | removes the manifest, the blobs (by key range) and the cached URLs |
| `importAssetPackZip(file)` | unzip → validate → install, in one call |
| `filterAssets(assets, {layer, query})` | layer filter plus a match on label and tags |

### Why insert converts to a data URL

A blob URL is perfect for a picker and poison for a document: it dies with the tab, and a page that
references one exports blank. So `getAssetDataUrl` reads the blob, base64-encodes it in 32kB chunks
(one `String.fromCharCode` per byte overflows the argument limit on a 300kB image) and stamps the
right MIME type from the file name. What lands on the page is a normal `src`, indistinguishable from
an uploaded photo — it saves, duplicating works, and the PDF export sees bytes.

### Reading a zip

`readAssetPackZip` walks the central directory from the end-of-central-directory record, and inflates
with `new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))`. Stored (0) and
deflate (8) cover every zip of images; anything else, and zip64, is refused with a message that says
which. The manifest is inflated *before* it is parsed — the first version decoded the compressed
bytes and reported "manifest.json is not valid JSON", which is true and useless.

## In the app

Two doors, one panel, because both apps own the same space:

- **Designer** → rail item **Story kit** (`DesignerToolRail`, tab `packs`).
- **Publisher** → Insert ribbon → **Story Kit** (`InsertTab`), which opens the panel in the right-hand
  column. It and Stock Art are mutually exclusive, since they compete for that column.

The panel groups by layer with counts, searches label and tags, and shows transparent art on a
checkerboard so a cutout reads as a cutout. Placing obeys the layer: a backdrop is inserted page-sized
at `zIndex: 0` and locked; a frame spans the page width at its slot edge (or the page height, at a
side slot, or the whole page, when it is a `fit: 'page'` frame); a sticker arrives at 260px centred. Import is a `.zip` picker; the footer says what a pack is, because a file input with no
explanation is a puzzle.

### Placing a piece

A piece is *downloaded before it is inserted*, and that is on purpose: the document embeds the
full-size artwork as a data URL, so the tab closing or the pack being uninstalled cannot take the
picture with it. Two consequences:

- **There is a wait, so the tile says so.** The clicked tile dims, shows a spinner and *Placing*, and
  a four-segment pulse runs along its bottom edge. The whole grid ignores a second click while one
  is in flight, so a slow fetch cannot become two copies of the same sticker.
- **The wait is usually already over.** Pointing at a tile prefetches and encodes that piece, and the
  store keeps the last eight encoded pieces (`getAssetDataUrl`'s cache), so hover-then-click lands
  instantly and placing the same piece twice costs nothing. The largest backdrop in the kit is a
  378 kB fetch that becomes a 504 kB data URL — ~70 ms on localhost, and the thing that would
  otherwise look like a dead click on a phone.

A placed piece arrives **as itself**: `objectFit` from its layer, `imageScale` 1, no pan, no rotation,
no rounded plate, no border, and `isPlaceholder: false`. That last field is what the inspector asks
before offering **Detach** — it used to ask "does this have a `src`?", which is true of every
photograph ever inserted, so a sticker that had never been near a placeholder was offered a button to
detach it from one. Only an element that *started* as an empty picture placeholder can be detached,
and the detached copy comes out clean: no inherited radius, no inherited crop, `isPlaceholder: false`.

## The shipped kit

`public/asset-packs/deped-classroom-v1/` — **DepEd Classroom Corners & Charts, v1.0.0, 10 pieces**, built by
**`npm run pack:deped-classroom`** from generated source art in `.pack-src-deped-classroom/` (gitignored). The pack contains a cream classroom-board backdrop, a transparent nameplate frame, seven classroom stickers, and a navy-and-gold merit badge. Its artwork is used by the birthday chart, student nameplates, classroom-rules poster, and four DepEd classroom-corner posters.

`public/asset-packs/school-welcome-pta-v1/` — **Back-to-School, PTA & Enrollment, v1.0.0, 10 pieces, about 0.83 MB**, built by **`npm run pack:school-welcome-pta`**. The pack includes two backdrops, a transparent school-supplies frame, six school/family stickers, and a blank enrollment seal badge. The classroom, PTA, family-partnership and school-supply artwork is text-free for editable enrollment and meeting details.

`public/asset-packs/eco-earth-day-v1/` — **Earth Day, Clean & Green & Zero-Waste, v1.0.0, 10 pieces, about 1.00 MB**, built by **`npm run pack:eco-earth-day`**. This new built-in pack brings the eco art directly into the picker: two backdrops, a transparent botanical frame, six earth-care stickers, and a blank champion badge. Its text-free artwork is the built-in counterpart to the legacy eco-fiesta ZIP sample, which remains available for download.

`public/asset-packs/school-filipino-heritage-v1/` — **Buwan ng Wika, Independence Day & Heritage, v1.0.0, 10 pieces, about 1.39 MB**, built by **`npm run pack:filipino-heritage`**. This dedicated civic/heritage pack is distinct from `champs-cultural-v1`: it contains two civic backdrops, a transparent landscape certificate frame, six Filipino heritage stickers, and a blank medallion badge. All wording stays editable.

`public/asset-packs/school-nutrition-v1/` — **Nutrition Month & Healthy Habits, v1.0.0, 10 pieces, about 1.69 MB**, built by **`npm run pack:nutrition-month`**. The built-in kit contains two school-garden and healthy-meal backdrops, a transparent leafy frame, six Filipino food and healthy-habit stickers, and a blank champion medallion. Text-free artwork keeps school-specific themes, schedules and award details editable.

`public/asset-packs/school-early-grades-v1/` — **Kindergarten, Early Grades & Moving Up, v1.0.0, 10 pieces, about 0.62 MB**, built by **`npm run pack:early-grades`**. The pack includes two sunny storybook backdrops, a scalloped toy-block frame, six playful learning and celebration stickers, and a blank kindergarten rosette badge. Its text-free designs leave ceremony headings, school names and moving-up details editable.

`public/asset-packs/school-clubs-digital-v1/` — **School Clubs, Journalism, Tech & Digital Citizenship, v1.0.0, 10 pieces, about 0.66 MB**, built by **`npm run pack:school-clubs-digital`**. The kit includes two modern editorial backdrops, a transparent telemetry-accented frame, six campus-press, broadcasting, robotics, ICT and esports stickers, and a blank hexagonal club crest. Abstract screens and blank pages keep editable club titles and event copy clear.

`public/asset-packs/classroom-human-actions-v1/` — **Student & Teacher Classroom Actions, v1.0.0, 10 stickers, about 0.96 MB**, built by **`npm run pack:classroom-human-actions`**. This text-free character set adds reusable classroom moments for reading together, presenting, mentoring, science, project collaboration, painting, graduation, participation, inclusive friendship and teacher encouragement.

`public/asset-packs/school-sports-actions-v1/` — **School Sports & Intramurals Actions, v1.0.0, 10 stickers, about 0.96 MB**, built by **`npm run pack:sports-actions`**. Dynamic text-free artwork spans relay, volleyball, basketball, soccer, badminton, sepak takraw, table tennis, safe arnis practice, hurdles and swimming.

`public/asset-packs/school-arts-actions-v1/` — **School Arts & MAPEH Actions, v1.0.0, 10 stickers, about 1.10 MB**, built by **`npm run pack:arts-actions`**. The die-cut illustrations cover painting, sculpture, guitar, hand drum, choir, theater, folk dance, photography, paper crafts and contemporary dance.

`public/asset-packs/school-community-actions-v1/` — **School Community & Service Actions, v1.0.0, 10 stickers, about 1.10 MB**, built by **`npm run pack:community-actions`**. Text-free community art covers Gulayan planting, Brigada Eskwela painting and clean-up, recycling, DRRM preparedness, school-supply sharing, peer first aid, water service and inclusive access.

`public/asset-packs/school-campus-actions-v1/` — **School Campus Actions, v1.0.0, 10 stickers, about 1.23 MB**, built by **`npm run pack:campus-actions`**. Text-free student cut-outs show school-gate welcome, flag ceremony, campus tours, library checkout, assembly setup, student forums, office and canteen service, bulletin-board help and school arrival.

`public/asset-packs/school-teacher-life-actions-v1/` — **Teacher Life & School Events Actions, v1.0.0, 10 stickers, about 0.82 MB**, built by **`npm run pack:teacher-life-actions`**. Text-free educator art covers workshop and LAC sessions, planning, office work, PTA partnership, recognition, family welcome, clinic care, ribbon openings and Teachers’ Day appreciation.

`public/asset-packs/school-elementary-boys-v1/` — **Elementary Pupils — Boys, v1.0.0, 10 stickers, about 0.51 MB**, built by **`npm run pack:elementary-boys`**. Text-free boy character cut-outs cover greeting, reading, star-sticker celebration, jumping, writing, nature exploration, class participation, basketball, library books and Barong-inspired culture.

`public/asset-packs/school-elementary-girls-v1/` — **Elementary Pupils — Girls, v1.0.0, 10 stickers, about 0.52 MB**, built by **`npm run pack:elementary-girls`**. Text-free girl character cut-outs cover greeting, reading, achievement, painting, hijab and notebooks, jump rope, globe exploration, plant care, speaking and Filipiniana culture.

`public/asset-packs/school-teacher-characters-v1/` — **Teacher Characters — Male & Female, v1.0.0, 10 stickers, about 0.42 MB**, built by **`npm run pack:teacher-characters`**. Text-free educator cut-outs feature five male and five female teacher poses for classroom welcome, books, faculty work, PE, awards, an idea bubble and ceremonies.

`public/asset-packs/school-community-characters-v1/` — **Parents & Community Characters, v1.0.0, 10 stickers, about 0.48 MB**, built by **`npm run pack:community-characters`**. Text-free cut-outs cover parents, grandparents, school volunteers, a local farmer, a health worker, a safety officer and a four-person community partnership group.

`public/asset-packs/school-stem-v1/` — **Science, Math & Robotics, v1.1.0, 20 pieces, about 2.94 MB**, built by
**`npm run pack:school-stem-additions`**. Ten new pieces merge into the existing pack: one science-classroom backdrop, two transparent blueprint/circuit frames, five science and engineering stickers, and two blank award badges. The pack now has **3 backdrops, 3 frames, 11 stickers and 3 badges**; existing pieces and metadata are preserved.

`public/asset-packs/drrm-clinic-v1/` — **DRRM & School Health, v1.1.0, 20 pieces, about 2.70 MB**, built by
**`npm run pack:drrm-clinic-additions`**. Ten new pieces add a wellness-and-response backdrop, two transparent clinic/safety frames, five health and preparedness stickers, and two blank award badges. The expanded pack now has **3 backdrops, 3 frames, 11 stickers and 3 badges**; existing emergency-drill and clinic pieces remain intact.

`public/asset-packs/storybook-reading-v1/` — **Story Kit, v1.8.0, 71 pieces, 13.94 MB**, built by
**`npm run pack:storybook`** from art in `.pack-src/` and `.pack-src-eco/` (generated, gitignored):

| piece | layer | slot | size |
|---|---|---|---|
| Enchanted Forest Clearing | backdrop | — | 896×1200 |
| Cozy Reading Nook | backdrop | — | 896×1200 |
| Starlit Night Sky | backdrop | — | 896×1200 |
| Underwater Light | backdrop | — | 896×1200 |
| Snowy Village Evening | backdrop | — | 896×1200 |
| Sunny Hilltop Meadow | backdrop | — | 896×1200 |
| Treehouse Library Panorama | backdrop | — | 1400×788 |
| Golden Storybook Valley (Wide) | backdrop | — | 1400×788 |
| Hanging Canopy Leaves | frame | top | 1024×408 |
| Grass & Wildflower Strip | frame | bottom | 1024×306 |
| Corner Vines & Blossoms | frame | corner | 1024×561 |
| Ivy Side Border | frame | left | 244×1024 |
| Bunting & Star Garland | frame | top | 1024×252 |
| Oak Leaf & Lantern Corners | frame | corner, page | 765×1024 |
| Wildflower & Gold Scroll Corners | frame | corner, page | 774×1024 |
| Storybook Wood & Ivy Frame (Wide) | frame | corner, page | 1024×570 |
| Bluebird & Meadow Ribbon Frame (Wide) | frame | corner, page | 1024×574 |
| Kids Reading Together | sticker | — | 904×643 |
| Boy Reading on a Book Stack | sticker | — | 447×737 |
| Girl Reading on a Book Stack | sticker | — | 427×702 |
| Reading Owl on Books | sticker | — | 614×667 |
| Playful Monkey | sticker | — | 712×573 |
| Open Magic Book | sticker | — | 1024×514 |
| Smiling Sun & Cloud | sticker | — | 894×596 |
| Reading Corner Sign | sticker | — | 559×696 |
| Storyteller Fox with Lantern | sticker | — | 926×1024 |
| Cozy Reading Bunny | sticker | — | 881×1024 |
| Teddy Bear on Quilted Cushion | sticker | — | 925×1024 |
| Hedgehog & Acorn Book Stack | sticker | — | 1024×948 |
| Fairytale Cloud Castle | sticker | — | 942×1024 |
| Golden Quill & Starry Inkwell | sticker | — | 723×1024 |
| Toadstool Little Library | sticker | — | 1024×1023 |
| Storybook Hot-Air Balloon | sticker | — | 646×1024 |
| Story Treasure Chest | sticker | — | 967×1024 |
| Little Green Dragon Reading | sticker | — | 969×1024 |
| Rosette Award | badge | — | 520×697 |
| Star Medal | badge | — | 313×632 |
| Reading Passport | sticker | — | 651×653 |
| Big Book on an Easel | sticker | — | 1024×721 |
| Listening Station | sticker | — | 895×724 |
| ABC Blocks | sticker | — | 737×623 |
| Story Puppet & Stage | sticker | — | 791×693 |
| Pop-Up Book | sticker | — | 1024×533 |
| Book Return Bin | sticker | — | 917×697 |
| Storybook Page Border | frame | corner, page | 584×1024 |

and the eco / fiesta twenty-six, in the same kit:

| piece | layer | slot | size |
|---|---|---|---|
| Tropical Hills & Valley | backdrop | — | 768×1376 |
| Fiesta Night Lights | backdrop | — | 768×1376 |
| Mangrove River | backdrop | — | 827×1239 |
| Town Fiesta Plaza (Wide) | backdrop | — | 1400×788 |
| School Eco-Garden Panorama | backdrop | — | 1400×788 |
| Tropical Leaf Corners | frame | corner, page | 561×1024 |
| Fiesta Banderitas | frame | top | 1024×387 |
| Soil & Seedlings Strip | frame | bottom | 1024×363 |
| Bamboo & Gumamela Corners | frame | corner, page | 776×1024 |
| Fiesta Kiping & Rattan Corners | frame | corner, page | 795×1024 |
| Bamboo & Hibiscus Frame (Wide) | frame | corner, page | 1024×573 |
| Fiesta Banderitas & Laurel Frame (Wide) | frame | corner, page | 1024×575 |
| Planting Together | sticker | — | 1024×612 |
| Bahay Kubo | sticker | — | 947×701 |
| Wooden Signboard | sticker | — | 1024×380 |
| Painted Watering Can & Sprouts | sticker | — | 981×1024 |
| Caring Hands & Green Globe | sticker | — | 746×1024 |
| Green Energy Windmill & Solar Hill | sticker | — | 893×1024 |
| Rattan Garden Harvest Basket | sticker | — | 1024×870 |
| Butterflies & Red Gumamela | sticker | — | 793×1024 |
| Festive Snare Drum & Tassels | sticker | — | 1024×945 |
| Tropical Fruit Bilao Platter | sticker | — | 1024×793 |
| Colorful Kiping Leaf Chandelier | sticker | — | 842×1024 |
| Golden Bamboo & Laurel Trophy | sticker | — | 641×1024 |
| Colorful Fiesta Mini-Jeepney | sticker | — | 1024×737 |
| Gold Laurel Frame | badge | — | 782×713 |

The pack also dresses a template end to end: **Read-Aloud Story Spread** (`champs-story-spread`) composes
`bg-enchanted-forest` and the toadstool bookshop straight from here by id — the backdrop vignetted
through the editor's own `maskShape: 'circle'` — so a gallery card for it draws pack renditions — which is why `thumbSrc` now maps
`./asset-packs/<pack>/full/x.webp` to `thumbs/x.webp`, and `npm run check:perf` prices every pack piece a
template points at. `npm run check:templates` proves each of those pieces exists, has its rendition,
and is named and locked.

The last seven of those were cut for the **Champs Reading Corner** forms (`champsReadingTemplates.ts`):
the passport stamp, the big-book easel, the listening station, the ABC blocks, the pop-up book, the
puppet stage and the return bin are the icons on the genre bin cards, and the page border frames the
passport cover. That is the rule working as intended — a form needed art, so the art went into the kit
rather than into a one-off file beside it.

The manifest is written in layer order — thirteen backdrops, seventeen frames, thirty-eight stickers,
three badges —
rather than in the order the pieces were authored, because the picker's "All" list is what a reader
actually scrolls. An entry may name its own `src` folder, which is how one kit can be built from two
source trees.

Every piece in the builder's table is generated, so the run ends with a count and no "still to
generate" line. The script prints anything missing rather than writing a manifest that lies.

`PACK_ONLY=frame-side-ivy,sticker-wooden-sign npm run pack:storybook` re-cuts just those pieces and
rewrites the whole manifest from what is already on disk — worth knowing, because a scanned piece
takes a few seconds and a full rebuild of every cutout is closer to half a minute.

### Reading Corner frames and Valentine badges

The existing `reading-corner-v2` kit now has two transparent frames — a portrait storybook-and-pothos border and a moonlit banner frame — plus an open storybook sticker on a knitted cushion (**15 pieces total, v1.1.0**). The existing `school-valentines-v1` kit now includes a heart-shaped wax seal and a blush satin rosette (**52 pieces total, v1.1.0**). Both are merged into their existing manifests by `npm run pack:reading-corner` and `npm run pack:valentines-additions`, so existing pack pieces and metadata stay intact.

### The second built-in kit: Underwater Reading Reef

`public/asset-packs/champs-underwater-v1/` — **Underwater Reading Reef, v1.5.0, 27 pieces, about 5.25 MB**,
built by **`npm run pack:underwater`** from the `CHAMPS_UNDERWATER_ASSETS` table:

| piece | layer | slot | size |
|---|---|---|---|
| Sunlit Coral Cove | backdrop | — | 896×1200 |
| Coral Word Wall | backdrop | — | 896×1200 |
| Sunlit Coral Lagoon (Wide) | backdrop | — | 1400×788 |
| Pearl & Seabed Cove (Wide) | backdrop | — | 1400×788 |
| Bubbles & Kelp Arch | frame | top | 1024×316 |
| Sandy Reef Strip | frame | bottom | 1024×226 |
| Coral & Starfish Reef Corners | frame | corner, page | 774×1024 |
| Pearl Clamshell & Kelp Corners | frame | corner, page | 774×1024 |
| Kelp & Coral Reef Frame (Wide) | frame | corner, page | 1024×575 |
| Nautical Rope & Seashell Frame (Wide) | frame | corner, page | 1024×568 |
| Reading Sea Turtle | sticker | — | 556×631 |
| Book-Balancing Baby Whale | sticker | — | 546×675 |
| Underwater Audio Station | sticker | — | 693×645 |
| Reading Submarine | sticker | — | 951×694 |
| Clownfish & Anemone Book Nook | sticker | — | 1024×858 |
| Glowing Pearl Seahorse | sticker | — | 565×1024 |
| Leaping Dolphin & Bubbles | sticker | — | 920×1024 |
| Hermit Crab & Sunken Book Chest | sticker | — | 1024×740 |
| Pastel Ribbon Jellyfish Trio | sticker | — | 910×1024 |
| Starry Reef Manta Ray | sticker | — | 1024×769 |
| Giant Iridescent Pearl Clamshell | sticker | — | 1024×1004 |
| Snorkeling Kid with Waterproof Book | sticker | — | 1024×875 |
| Sand & Coral Sandcastle | sticker | — | 959×1024 |
| Curious Pufferfish Explorer | sticker | — | 1024×846 |
| Bubble & Shell Word Cards | sticker | — | 1024×348 |
| Pearl & Coral Seashell Award Seal | badge | — | 721×724 |
| Sailor’s Compass Rose Medallion | badge | — | 690×687 |

It is a **second built-in pack, not a bigger first one** — `BUILTIN_PACKS` in `assetStore.ts` is a
table of folders, and the picker lists them as chips, so each kit's manifest and thumbnails are only
touched when it is selected. That is what keeps adding art cheap: each pack costs the picker only
its own manifest, rather than making every "All" tab decode every image from every kit.

Two deliberate cuts in that table:

- **The word cards keep their white centres** (`frame-bubble-cards` has no `scanPockets`). They are
  pieces of paper to write on; clearing the white would put the writing area on the page colour.
  The id says `frame-` because the card set was drawn with the frames, but its layer is `sticker`.
- **The kelp arch is a frame with `slot: 'top'`**, so "apply to page" hangs it across the header
  instead of stretching it edge to edge like a backdrop.

### The third built-in kit: Local Cultural Motifs

`public/asset-packs/champs-cultural-v1/` — **Local Cultural Motifs, v1.5.0, 28 pieces, about 5.75 MB**, built by
**`npm run pack:cultural`**:

| piece | layer | slot | size |
|---|---|---|---|
| Sunlit Bahay Kubo Nook | backdrop | — | 896×1200 |
| Heritage Tree of Knowledge | backdrop | — | 896×1200 |
| Capiz & Hablon Veranda (Wide) | backdrop | — | 1400×788 |
| Acacia School Courtyard (Wide) | backdrop | — | 1400×788 |
| Woven Hablon Border | frame | corner, page | 751×1024 |
| Bamboo & Sampaguita Arch | frame | top | 1024×518 |
| Capiz & Sampaguita Lattice Corners | frame | corner, page | 765×1024 |
| Banig & Anahaw Harvest Corners | frame | corner, page | 770×1024 |
| Woven Hablon & Bamboo Frame (Wide) | frame | corner, page | 1024×574 |
| Narra & Sampaguita Heritage Frame (Wide) | frame | corner, page | 1024×569 |
| Kids Reading on a Banig | sticker | — | 1024×508 |
| Storytelling Carabao | sticker | — | 1024×435 |
| Cultural Audio Station | sticker | — | 652×717 |
| Bahay Kubo Mini-Library | sticker | — | 714×681 |
| Heritage Bookmobile Jeepney | sticker | — | 1024×648 |
| Barong & Filipiniana Young Readers | sticker | — | 1024×907 |
| Carved Narra Sungka & Cowrie Shells | sticker | — | 1024×430 |
| Rondalla Banduria & Ukulele | sticker | — | 1020×1024 |
| Woven Anahaw Fan & Sampaguita Garland | sticker | — | 1024×1021 |
| Terracotta Palayok & Golden Palay | sticker | — | 1024×836 |
| Visayan Painted Paraw Sailboat | sticker | — | 1024×880 |
| Spectacled Tarsier on Bamboo Branch | sticker | — | 1024×883 |
| Narra & Capiz Heritage Lantern | sticker | — | 654×1024 |
| Colorful Dirty-Ice-Cream Cart | sticker | — | 799×1024 |
| Abaca Fan & Leaf Word Cards | sticker | — | 1024×394 |
| Hablon & Sampaguita Heritage Medallion | badge | — | 724×737 |
| Philippine Heritage Ribbon Rosette | badge | — | 1024×513 |
| Capiz & Crimson Parol Lantern | sticker | — | 580×718 |

The materials are the point: hablon and piña weave, abaca and banana leaf, banig, salakot, narra —
Western Visayas rather than generic tropical clip art, because a reading corner in Region VI should
look like Region VI.

**One cutout lesson, encoded in the table.** The hablon border closes a ring of weave around its
centre, so the perimeter flood — the one that clears the paper outside a frame — never reaches the
white panel inside it. `clearSeeds: [[0.5, 0.5]]` drops a single seed in the middle. Without it the
frame ships with an opaque white centre, and applying it to a page would paint over the backdrop
instead of framing it. The storybook border did not need the seed because its panel was cream and the
12% fuzz walked through the gap; a pure white panel needs the seed, and the difference is invisible
until you composite it over a dark page.

### The fourth built-in kit: Christmas Motifs

`public/asset-packs/champs-christmas-v1/` — **Christmas Motifs, v1.4.0, 26 pieces, 6.46 MB**, built by
**`npm run pack:christmas`** from `CHAMPS_CHRISTMAS_ASSETS`:

| piece | layer | slot | size |
|---|---|---|---|
| Festive Parol Reading Nook | backdrop | — | 1050×1400 |
| Starlit Parol School Plaza | backdrop | — | 1050×1400 |
| Festive Parol Stage & Classroom (Wide) | backdrop | — | 1400×788 |
| Twilight Pasko Courtyard (Wide) | backdrop | — | 1400×788 |
| Pine & Poinsettia Page Border | frame | corner, page | 760×1024 |
| Parol & Pine Garland Arch | frame | top | 1024×371 |
| Holiday Gifts & Pine Strip | frame | bottom | 1024×203 |
| Candy Cane & Jingle Bell Corners | frame | corner, page | 771×1024 |
| Parol Star & Poinsettia Corners | frame | corner, page | 772×1024 |
| Poinsettia & Gold Ribbon Frame (Wide) | frame | corner, page | 1024×573 |
| Parol & Red Ribbon Festoon Frame (Wide) | frame | corner, page | 1024×575 |
| Capiz Parol Star Lantern | sticker | — | 654×1024 |
| Caroling Students | sticker | — | 1001×1024 |
| Storybook Christmas Tree | sticker | — | 551×1024 |
| Holly & Candy Cane Gift Tags | sticker | — | 1024×443 |
| Warm Bibingka & Puto Bumbong Platter | sticker | — | 1024×725 |
| Bamboo Belen Star Shelter | sticker | — | 1024×818 |
| Caroling Tansan Tambourine & Maracas | sticker | — | 1020×1024 |
| Cozy Scarf Snowman Reading a Book | sticker | — | 783×1024 |
| Cheerful Reindeer & Book Sled | sticker | — | 1024×723 |
| Frosted Gingerbread Bahay Kubo | sticker | — | 952×1024 |
| Knit Holiday Stocking of Storybooks | sticker | — | 596×1024 |
| Red Poinsettia & Warm Candle | sticker | — | 1024×1021 |
| Ribbon-Wrapped Holiday Gift Stack | sticker | — | 575×1024 |
| Holiday Peace Dove & Star Parol | sticker | — | 1024×870 |
| Holiday Pine & Bell Wreath | badge | — | 1017×1024 |

It pairs Filipino *Pasko* classroom traditions (glowing capiz *parol* star lanterns, barong/filipiniana
caroling students with a *tansan* bottle-cap tambourine, school courtyard arches) with storybook
holiday print staples (poinsettia page borders, gift-tag word cards, a stacked-book Christmas tree, and
a blank-centre wreath badge for honor seals or gift labels).

Two cutout extensions introduced for holiday lighting and snow:

- **Per-asset `fuzz`** (`asset.fuzz ?? 12`): glowing warm-white fairy bulbs and cream capiz shell
  segments sit within 12% RGB distance of pure `#FFFFFF`. Tightening those pieces to `fuzz: 5–6` with
  explicit `clearSeeds` clears every open bamboo-ring wedge and scallop gap while keeping every bulb
  and capiz panel opaque.
- **`topOnly: true`** (`frame-snowy-gifts-bottom`): a snowy footer strip has soft white snowdrifts
  resting flush along the bottom edge, so Pass 2 floods only from the top sky edge rather than eating
  upward into the snowbank from `y = height - 1`.

### The sample pack, and the zip it ships in

`public/asset-packs/eco-fiesta-v1.zip` — **Eco-Campaign & Fiesta Awards, v1.4.0, 26 pieces,
5.74 MB** — built by **`npm run pack:eco`** from the same table that puts those pieces in the built-in
kit. The unpacked build lands in `.pack-dist/eco-fiesta-v1/`, which is ignored: only the zip is
committed, because the zip is the deliverable.

It is not an "add this kit" button. All twenty-six pieces are already in the Story Kit — verified id by id —
so asking a reader to import what they can already see would be busywork. The picker offers the file
as *Sample pack to copy from (.zip)*, one faint underlined line beside *Import a .zip pack*, which is
where someone who wants to author a pack is already looking. Following that link downloads the zip;
installing it is the same door a user's own pack comes through, and the result is a fourth chip.

Two things this kit needed that the first did not:

- **The zip writer.** `writeZip` is thirty lines of `zlib.deflateRawSync` and hand-written local
  headers, because the reader in `assetStore.ts` is hand-written too and a pack we author should not
  need a dependency the app does not have.
- **`trimBorder`.** One backdrop came back from the generator with a flat paper margin, which on a
  page reads as a white frame around the picture. Backdrops are otherwise left edge to edge; this
  trims the margin before the resize and nothing else.

An earlier revision shipped the eco pieces only as a zip, with an **Add the Eco & Fiesta kit** button
that fetched it and installed it in place. That was the right fix for a bad button — as a plain
`download` link it dropped a file in Downloads, changed nothing on screen, and left the reader to
find the import control and locate the file. It was the wrong shape for the product: a kit we drew
should simply be in the kit. Those pieces are now part of the built-in Story Kit, the button is
gone, and the zip survives as the sample to copy from. Nothing is hotlinked and nothing is fetched
from a third party.

### Cutting the white out

Frames and stickers are drawn on white and must become transparent. The recipe has grown in three
steps, each one answering a way the previous step failed:

1. **Corner flood**, 12% fuzz, then trim to the ink.
2. **Corners again, plus the whole perimeter** (0.125/0.375/0.625/0.875 along each edge). A leaf that
   crosses an edge cuts the background into pockets and *none of them contains a corner* — which is
   why the canopy first shipped with white slivers between its leaves.
3. **Pockets no seed list anticipated**, by `clearSeeds` (fractions of the trimmed image) or
   `scanPockets: { cell, min }`, which bins paper-white pixels into a grid and floods one seed per
   occupied cell, then re-scans — clearing a channel can merge two others into a block that is
   finally worth opening. Seeds land on a white pixel the cell actually contains, not on its centre,
   because the centre of a cell in a narrow channel is usually a leaf.

Connected-only is still the whole point. `-transparent white` at the end would punch holes in exactly
the details a children's illustration is made of — the owl's glasses, the pages of the open book, the
whites of two children's eyes — so it appears only as an opt-in `knockout: <fuzz>` on pieces with no
white in the art at all: the jungle canopy, where hundreds of slivers are each too small to scan and a
soft 8% knock-out is the only finish that does not look ragged.

Sizes are capped at 1024px on the long edge, the ink gets a 4px transparent border so it never sits
flush against the page edge, and each piece is encoded to WebP at quality 86 with a 400px thumb beside
it — thumb and full are separate files so the picker never decodes a 1024px image to draw a chip.

## Verification

Store, zip and picker logic are exercised in Node with `fake-indexeddb`:

- every included kit is fetched and parsed through `listAssetPacks` as the app does it: **Story Kit 71
  pieces, layers 13 / 17 / 38 / 3**, Underwater Reading Reef 27, Local Cultural Motifs 28, Reading
  Corner 15, Valentine's Day & Love 52, Christmas Motifs 26 — and each kit's `baseUrl` and `manifest.json` must exist on disk, which is the check that
  catches a manifest which has outrun the files;
- every piece is then found by a word from its own art (`sea`, `parol`, `corner`, `border`), so a
  sticker's label and tags are really indexed rather than only written down;
- one piece from each register resolves to a `data:image/webp;base64,…` with real bytes — a storybook
  backdrop and an eco sticker through the same call, because to the store they are the same thing;
- `npm run packs:thumbs -- --check` holds every shipped thumb to at least 400px on its long edge,
  because a chip that small cannot be judged;
- the sample zip (DEFLATE, 5.74 MB) is the same twenty-six pieces as the eco table, built by
  `npm run pack:eco` from that one source of truth;
- `filterAssets` over the merged list: `fiesta` → twelve pieces, layer `frame` → thirty-six;
- four authoring mistakes are refused by name in the remote-pack parser.

And a composed page — starlit sky, bunting at `top`, the ivy border at `left` (scaled to the page
height rather than its width), a rosette badge, a sticker or two — is inserted through
`getAssetDataUrl` and rendered by the app's own canvas renderer, which is what proves the framing
slots and the cut-outs work together and not just in a table.

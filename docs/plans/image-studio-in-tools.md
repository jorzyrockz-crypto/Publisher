# Promote the image studio into Tools

The Create an image dialog is the most capable thing in this app and the hardest to find. It is reached today from a
3-up tile strip inside **Visuals → Generate your own → Images**, or from the My media drawer's "open AI" button — a
button for an image generator, filed under the drawer for *uploading your own photographs*. Neither is where a teacher
looks for "make me a picture". **Tools** is, and Tools does not mention it at all.

This is the plan for putting it there, and for fixing the three things that promotion exposes. Written against
`133ac57`. No code changed yet.

---

## What "promoted" means here, in one sentence

> Opening **Tools** lists the image studio beside Collage, Tarpapel and Merge & Print; the card *is* the tool in the
> Tools list, the studio opens as a modal like those three do, and the door it used to hide behind stops being the
> only way in.

---

## What is true today

### The Tools drawer has five entries, and none of them is the studio

`SidebarTools.tsx:127` — the list is Collage Maker, Tarpapel Printer, Story Kit, Merge & Print, School Clipart. The
studio's only sidebar route is `DesignerVisualsPanel.tsx:170`, a purple gradient tile labelled **Images**, in a row of
three under the heading "Generate your own".

Two problems with that, and only one of them is discoverability:

1. **It is in the wrong drawer.** Visuals is for *things to put on the page* — shapes, icons, stickers. A tool that
   composes a picture from a sentence is a job, not a sticker. Every other job is in Tools.
2. **Its label collides.** That drawer already has a tinted square reading **Images** for the generator and, twelve
   lines down, another reading **Stickers**; the rail's own **My media** tab is a third image-ish word in reach. A
   reader hunting for the generator has no way to tell "Images" from the Stock and Media entries around it.

### The five existing cards are three shapes, not one

Worth saying plainly, because "add a card" is not the change. The list contains:

| card | opens | how |
|---|---|---|
| Collage Maker | `CollageModal` | modal, first-run guide |
| Tarpapel Printer | `TarpapelModal` | modal, first-run guide |
| Story Kit | `AssetPackPanel` | **in place**, inside the drawer |
| Merge & Print | `BulkCertificateModal` | modal, by window event |
| School Clipart | `SchoolClipartPanel` | **in place**, inside the drawer |

The studio is the first kind — a modal job with a first-run guide, exactly like the three at the top. So it is the
cheapest possible insertion into the Tools list, and the only reason it is not there is that nobody put it there.

### Every card is a clay render, and the studio has none

`TOOL_ART` is `public/tool-art/` — collage, tarpapel, storykit, each in a daylight and a night cut. The AI card would
fall back to a violet border on a cream ground with no picture, which in a list of five illustrated cards reads as a
missing asset rather than a different tool. A new render is needed, or an honest reuse (see *Open questions*).

---

## The three things promotion breaks, and the fixes

Each of these is currently invisible because the studio is not reached from a place that has the problem.

### 1. Two Escape handlers, one key

`AIImageModal.tsx:288` adds a **bubble-phase** `keydown` listener on `window` and closes the studio on Escape. The
guide in `ToolGuide.tsx:123` adds a **capture-phase** one that closes itself and calls
`stopImmediatePropagation()`.

Capture runs before bubble, so the guide eats the key and the studio stays open — which is right. But the correctness
is accidental: it works because the guide claims a *phase*, and the studio is the only one of the four modals that
listens in the bubble phase. Tarpapel listens in capture (`TarpapelModal.tsx:223`) and had to be taught to stand down
explicitly with `isAGuideOpen()`. A future refactor that moves the studio's listener into capture — the obvious
"tidy-up", since three of its siblings do it — would make one Escape close both, which is precisely the bug the
`isAGuideOpen` machinery already exists to prevent.

**Fix:** put the studio on the same footing as Tarpapel before it gains a guide:
`if (event.key === 'Escape' && !event.defaultPrevented && !isAGuideOpen())`.
Two lines, and it stops depending on which phase a listener happens to be in.

### 2. The guide card is keyed to three ids, and asserted as exactly three

`check-modals.mjs:378` asserts `TOOL_GUIDES.length === 3`, and `:380` asserts the ids are
`['collage', 'tarpapel', 'merge-print']`. Adding a fourth guide is a deliberate edit to that gate, not a discovery —
which is the correct shape for this check, and means the change must be made knowingly: the comment at `:367` argues
the claim is only worth making three times. Promoting a tool to the same shelf as those three is a reason to make it
four, and the comment should say so rather than being quietly weakened.

The guide's own constraints already fit: three bullets of one line each (`:388`, `:394`), a picture that ships
(`:412`), an id that does not collide (`:408`).

### 3. The banner field, and the dark-mode gap underneath it

`ToolBanner` reads `theme` from context and swaps `-clay.webp` for `-clay-dark.webp`. That is the right call — the
renders carry their own lighting, so filtering them would look like a photograph of a ghost, and `index.css:2067`
takes the card to the night ground the night renders were lit against.

The gap: `TONES` has a palette for `violet`, `amber`, `teal` and `rose`, but `index.css` only has `html.dark` rules for
the first three. **`rose` has no dark-mode border, hover or title colour at all** — the one tone used by the card that
was added last. It passes `check:dark` because that gate scans `text-[#hex]` utilities in `.tsx`, not `text-[#hex]`
values reaching a class string through a data table (`TONES[tone].title`). So the fifth card's title is `#9f2948` on
`#1c1d24` in dark mode — **2.26:1**, under AA, and nothing measures it.

If the new card is also `rose`, promotion ships two broken titles instead of one. If it takes a new tone, the same gap
would hide a second.

**Fix:** either give the AI card a fifth tone with its four dark rules, or fix `rose` and reuse it. The second is
smaller and leaves the list with one fewer colour than the palette already supports.

---

## What the change looks like

### The card

| | |
|---|---|
| title | **Image Studio** — not "AI Image", which names the mechanism rather than the job |
| hint | `Posters, stickers, handouts` (compact: `Picture maker`) |
| art | `ai-studio-clay.webp` + `-dark`, 320 × 320, same warm ground as its neighbours |
| tone | `rose` (after the fix above) — violet is already used twice |
| opens | `setIsAIImageModalOpen(true)`, from context, exactly as Collage does |
| position | **first**, above Collage Maker |

First, because it is the only job in the list that begins with nothing — Collage, Tarpapel and Merge & Print all begin
with material the teacher has already made. It is also the entry the drawer is missing most, and a list whose newest
and broadest job is at the bottom is a list ordered by the order it was written in.

### The guide

Fourth entry in `TOOL_GUIDES`, id `ai-studio`, title **Image Studio**, purpose *"Describe a picture and put it on the
page."* Three bullets, each one line:

1. `Type what you want, then pick a Look — the previews show the result.`
2. `Five takes at a time offline; three from a cloud engine.`
3. `Insert one, or send the whole batch to the page as stickers.`

A "?" button in the studio's header, next to Options and About, bumps a `guideRequest` counter — the same pattern as
`TarpapelModal.tsx:401`, because a checkbox that can never be undone is a one-way door.

### What does *not* change

- **The Visuals tile stays.** Removing the purple Images tile is a separate decision and would strand anyone who
  learned that route. Two doors is fine; the problem was that there was no front door.
- **The modal itself does not move.** `AIImageModal.tsx` stays where it is and keeps its `React.lazy` boundary in
  `App.tsx:33`; only its entry point and its header gain anything.
- **The card does not open in place.** Three of the five Tools cards do, and the studio arguably could — but it owns
  a live batch, a dock and an options sheet, and it is already a modal with a `z-50` overlay and its own Escape
  handling. Making it a drawer panel is a rewrite of its sizing for no gain.

---

## Gates

The promotion should be asserted, not just built, because the cheapest way to break it later is to add a sixth card
and quietly leave the studio out of the list again.

| gate | what it gains |
|---|---|
| `check:ai-studio` (87 checks) | the Tools list contains a card whose `onClick` opens the studio; the studio's Escape handler stands down while a guide is up; the guide's id, bullets and image resolve |
| `check:modals` (98) | the guide count 3 → 4, and the expected-id list gains `ai-studio` |
| `check:dark` (21) | the tone the new card uses has a resting `html.dark` rule with a legible title — closing the `TONES`-vs-`index.css` gap |
| `check:pages` (8) | the new banner is relative (`./tool-art/…`) like its neighbours |
| `check:perf` (123) | the two new renders stay inside the art budget, which has ~2.8 MB of headroom |

The first is the one that matters. A card in a list is trivial to add and trivial to lose, and `check:bulk-fit.mjs:507`
already sets the precedent of asserting a Tools card by its title and artwork rather than trusting the file.

---

## Order of work

1. **Fix `rose`'s dark rules.** Nothing else should land on a tone whose title is unreadable in night mode.
2. **Bring the studio's Escape handler onto the `isAGuideOpen` footing.** It must be safe *before* the guide exists,
   not after someone reports one key closing two things.
3. **Draw the two renders** (daylight and night), same warm ground as their neighbours.
4. **Add the card**, first in `SidebarTools`, opening from context.
5. **Add the guide** and the "?" in the studio header.
6. **Update the three gates**, and run the full sweep: `tsc --noEmit`, `build`, `check:dark`, `check:ai-studio`,
   `check:modals`, probe, `check:pages`, `check:perf`.

Steps 1–2 are worth doing even if the rest is dropped: they are the two latent faults that promotion exposes, and one
of them is already shipping in the fifth card.

---

## Open questions

1. **The render.** Four clay objects exist (collage, tarpapel, storykit, bulk-certificates) and none of them is a
   picture being made. Options: a new clay render of a framed picture with a small wand/sparkle; a reuse of
   `storykit-clay` (already doing double duty as School Clipart's art, which weakens both); or a drawn SVG like
   `tool-bulk-certificates.svg`. My preference is the new render — the four cards are the only illustrated row in the
   app, and a duplicate reads as a mistake.
2. **The name.** "Image Studio" matches the modal's own label and the docs (`docs/ai-studio.md`), but the rail's drawer
   is called Tools and the feature has been called "AI" everywhere a teacher has seen it. Renaming to something that
   omits the word "AI" is honest — the offline engine is not AI in any sense a teacher would recognise — but it will
   read as a rename, so it should be one deliberate decision, not a side effect.
3. **Does the Visuals tile get a subtitle?** If both doors stay, the tile could say "or open it from Tools", which is
   the kind of cross-reference this app does nowhere and might not want to start.
4. **Should Story Kit and School Clipart move too?** They are the two in-place cards, and if every Tools entry opened a
   modal the list would be one shape instead of three. That is a bigger change and probably a separate plan — it is
   named here only so the inconsistency is recorded rather than discovered again.

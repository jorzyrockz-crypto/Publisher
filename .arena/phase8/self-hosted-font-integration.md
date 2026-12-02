# Publisher Studio — Self-Hosted Fonts Integration Report

**Date:** 2026-12-02  
**Repository:** `jorzyrockz-crypto/Publisher`  
**New Branch:** `feature/self-hosted-fonts`  
**Base Commit:** `f43ac18` (`origin/master` — `Merge pull request #76 from jorzyrockz-crypto/arena/905b03ad-publisher`)  
**Preserved Branch:** `fix/grayscale-rendered-artwork` (`dc4cba5`, untouched and unmerged)

---

## 1. Files Changed

| File | Change |
|---|---|
| `index.html` | Added `<link rel="stylesheet" href="./fonts/fonts.css" />` and removed the 8 self-hosted families from the external `fonts.googleapis.com` stylesheet, leaving only the 6 remaining non-self-hosted WordArt families (`Bangers`, `Bungee`, `Chewy`, `Lilita One`, `Pacifico`, `Patrick Hand`). |
| `src/constants/fonts.ts` | Added `SELF_HOSTED_FONTS` set for all 9 families; updated `hasFontStylesheet()`, `loadGoogleFontStylesheet()`, and `getDownloadedGoogleFonts()` to resolve self-hosted families locally with zero external network requests. |
| `scripts/check-pages-paths.mjs` | Added `'fonts'` to `SHIPPED` so GitHub Pages relative-path checks cover `public/fonts/`. |
| `public/fonts/fonts.css` | Generated 85 `@font-face` rules with `font-display: swap`, `unicode-range` (`latin` / `latin-ext`), and relative `./<slug>/<file>.woff2` URLs. |
| `public/fonts/<slug>/*.woff2` & `OFL.txt` | Placed 85 WOFF2 font files and 9 `OFL.txt` license files across 9 family directories. |

---

## 2. License Verification

All nine font families carry an intact `OFL.txt` (SIL Open Font License, Version 1.1):
- `public/fonts/baloo-2/OFL.txt` — Copyright 2019 The Baloo 2 Project Authors (SIL OFL 1.1)
- `public/fonts/fredoka/OFL.txt` — Copyright 2016 The Fredoka Project Authors (SIL OFL 1.1)
- `public/fonts/inter/OFL.txt` — Copyright 2020 The Inter Project Authors (SIL OFL 1.1)
- `public/fonts/kaushan-script/OFL.txt` — Copyright (c) 2011 Pablo Impallari, Igino Marini (SIL OFL 1.1)
- `public/fonts/montserrat/OFL.txt` — Copyright 2024 The Montserrat.Git Project Authors (SIL OFL 1.1)
- `public/fonts/nunito/OFL.txt` — Copyright 2014 The Nunito Project Authors (SIL OFL 1.1)
- `public/fonts/playfair-display/OFL.txt` — Copyright 2017 The Playfair Display Project Authors (SIL OFL 1.1)
- `public/fonts/plus-jakarta-sans/OFL.txt` — Copyright 2020 The Plus Jakarta Sans Project Authors (SIL OFL 1.1)
- `public/fonts/unifrakturmaguntia/OFL.txt` — Copyright (c) 2010 j. 'mach' wust / 2009 Peter Wiegel (SIL OFL 1.1)

---

## 3. Font Loading Evidence (Local WOFF2, Zero External Requests)

Verified live in browser at `http://localhost:5173/` with **0 console errors** and **0 page errors**:
- `http://localhost:5173/fonts/fonts.css` returned **HTTP 200**.
- External `fonts.googleapis.com` stylesheet in `<head>` only includes `Bangers`, `Bungee`, `Chewy`, `Lilita One`, `Pacifico`, `Patrick Hand`.
- All 9 self-hosted families showed **`Downloaded`** immediately in the Font Picker (`FontSelector`), and **0** `fonts.googleapis.com` requests were triggered for any of them:
  - **Baloo 2:** `baloo-2-latin-400-normal.woff2` (200), `700` (200), `800` (200)
  - **Fredoka:** `fredoka-latin-400-normal.woff2` (200), `700` (200)
  - **Inter:** `inter-latin-400-normal.woff2` (200), `600` (200), `700` (200), `800` (200)
  - **Kaushan Script:** `kaushan-script-latin-400-normal.woff2` (200)
  - **Montserrat:** `montserrat-latin-400-normal.woff2` (200), `700` (200), `900` (200)
  - **Nunito:** `nunito-latin-400-normal.woff2` (200), `700` (200), `900` (200)
  - **Playfair Display:** `playfair-display-latin-400-normal.woff2` (200), `700` (200), `800` (200), `900` (200)
  - **Plus Jakarta Sans:** `plus-jakarta-sans-latin-400-normal.woff2` (200), `400-italic` (200), `600` (200), `700` (200), `800` (200)
  - **UnifrakturMaguntia:** `unifrakturmaguntia-latin-400-normal.woff2` (200)

---

## 4. Offline Verification

- `index.html` loads `./fonts/fonts.css` using a relative path compatible with both root dev serving and GitHub Pages sub-path hosting (`base: './'`).
- `hasFontStylesheet(family)` returns `true` and `loadGoogleFontStylesheet(family)` resolves immediately without network calls for every family in `SELF_HOSTED_FONTS`.
- `getDownloadedGoogleFonts()` includes `SELF_HOSTED_FONTS` even without prior `localStorage` state, ensuring `useFontPreview` and `FontSelector` mark all 9 families ready even when `navigator.onLine === false`.
- Browser `unicode-range` lazy-loads only the `latin` weight/style `.woff2` files actually used on screen.

---

## 5. Six-Template Regression Retest Results

Screenshots archived under `.arena/phase8/font-verification/self-hosted/`:

| Template | Result | Screenshot | Notes |
|---|---|---|---|
| **DepEd Academic Excellence Award (DO 015, s. 2026)** | **PASS** | `step_54.png` | All text, logos, seal, and ornate border align cleanly inside margins; zero clipping. |
| **DepEd K–3 Certificate of Merit** | **PASS** | `step_56.png` | Title, ribbon, recipient name, body citation, logos, and signatures render cleanly with zero clipping. |
| **Learner Reading Passport (Half-Fold)** | **PASS** *(minor note)* | `step_64.png`, `step_70.png` | Sheet 1 and Sheet 2 render cleanly with no `LEVEL` / `G B O` overlap; shared header spans center fold line. |
| **Executive Business Card** | **FAIL** *(pre-existing)* | `step_42.png` | Unchanged template geometry: vertical green bar overlaps left-aligned text and protrudes below card edge. |
| **Tech Summit Flyer** | **FAIL** *(pre-existing)* | `step_11.png`, `step_21.png`, `step_31.png` | Unchanged template geometry: semicircular image overlaps `'IT'` of `GLOBAL AI & TECH SUMMIT` by 67.05 px; table right edge extends 0.05 px past paper edge. |
| **Modern Editorial Magazine** | **FAIL** *(pre-existing)* | `step_46.png`, `step_50.png` | Unchanged template geometry: `Block (pull-quote)` quote body area is blank; headline/body overlap exposed left photo. |
| *(Bonus)* **DepEd Recognition Award (Maroon & Gold)** | **PASS** | `step_60.png` | `UnifrakturMaguntia`, `Playfair Display`, `Kaushan Script`, and `Plus Jakarta Sans` render cleanly with zero clipping. |

---

## 6. Automated Checks & Performance Headroom

- `npm run lint`: **PASS** (`EXIT=0`, 0 errors, 86 warnings across 347 files).
- `npx tsc --noEmit`: **PASS** (`EXIT=0`).
- `npm run build`: **PASS** (`EXIT=0`, built in 5.36s).
- `npm run check:perf`: **PASS** (`EXIT=0`, **123/123 checks passed**):
  - `js 412.6 kB gz to open (+388.3 kB on first export)` · `entry 132.7 kB` · `catalogue 170.4 kB` (within `origin/master` budgets without any budget increase).
- `git diff --check`: **PASS** (`EXIT=0`).
- `npm run check`: All suites up through `check:ai-studio` passed (including `check:fonts` 71/71, `check:margins`, `check:certs`), plus `check:pages` (8/8), `check:modals` (98/98), `check:modals-live` (140/140), and `check:floor` (11/11). One pre-existing `origin/master` failure occurred in `check:backdrop-studio` (`FAIL there are eight curated palettes — 0 found`), unrelated to font integration.

---

## 7. Remaining Limitations

1. Six secondary WordArt families (`Bangers`, `Bungee`, `Chewy`, `Lilita One`, `Pacifico`, `Patrick Hand`) still reference `fonts.googleapis.com` when online, as only the nine requested families were self-hosted.
2. Three pre-existing template geometry issues (`Executive Business Card`, `Tech Summit Flyer`, `Modern Editorial Magazine`) remain because template layouts were intentionally preserved.
3. `page.evaluate()` is disabled in the browser automation sandbox, so direct JS `document.fonts.check()` calls remain unexecuted; loading was verified via HTTP 200 local `.woff2` network responses, Font Picker `Downloaded` state, and rendered screenshots.

---

## 8. Font Manifest & SHA-256 Checksums (94 Files)

| File | Bytes | SHA-256 |
|---|---:|---|
| `public/fonts/baloo-2/baloo-2-latin-400-normal.woff2` | 33188 | `26fb4610d4bc976d2584ca15e66c11465dbc1f267a10dca668fcb3080dfe59c1` |
| `public/fonts/baloo-2/baloo-2-latin-600-normal.woff2` | 33188 | `26fb4610d4bc976d2584ca15e66c11465dbc1f267a10dca668fcb3080dfe59c1` |
| `public/fonts/baloo-2/baloo-2-latin-700-normal.woff2` | 33188 | `26fb4610d4bc976d2584ca15e66c11465dbc1f267a10dca668fcb3080dfe59c1` |
| `public/fonts/baloo-2/baloo-2-latin-800-normal.woff2` | 33188 | `26fb4610d4bc976d2584ca15e66c11465dbc1f267a10dca668fcb3080dfe59c1` |
| `public/fonts/baloo-2/baloo-2-latin-ext-400-normal.woff2` | 27384 | `dfd52ee2e67ff597c9a47238d59adcee2b27d8adf9245e2d53a46dd73db99dde` |
| `public/fonts/baloo-2/baloo-2-latin-ext-600-normal.woff2` | 27384 | `dfd52ee2e67ff597c9a47238d59adcee2b27d8adf9245e2d53a46dd73db99dde` |
| `public/fonts/baloo-2/baloo-2-latin-ext-700-normal.woff2` | 27384 | `dfd52ee2e67ff597c9a47238d59adcee2b27d8adf9245e2d53a46dd73db99dde` |
| `public/fonts/baloo-2/baloo-2-latin-ext-800-normal.woff2` | 27384 | `dfd52ee2e67ff597c9a47238d59adcee2b27d8adf9245e2d53a46dd73db99dde` |
| `public/fonts/baloo-2/OFL.txt` | 4381 | `0ed46c05a619f53d97153694e67260f0159268985d00b629b36edd5b7e4fafe4` |
| `public/fonts/fredoka/fredoka-latin-400-normal.woff2` | 29732 | `99d6c78e043710d4f83ed90716779798b7b04eb690f73e0ad0e8f32d1f0e98c2` |
| `public/fonts/fredoka/fredoka-latin-600-normal.woff2` | 29732 | `99d6c78e043710d4f83ed90716779798b7b04eb690f73e0ad0e8f32d1f0e98c2` |
| `public/fonts/fredoka/fredoka-latin-700-normal.woff2` | 29732 | `99d6c78e043710d4f83ed90716779798b7b04eb690f73e0ad0e8f32d1f0e98c2` |
| `public/fonts/fredoka/fredoka-latin-ext-400-normal.woff2` | 4576 | `18a1723c878c0d8acc2e45a108fd62fbb976e408337804afa2908982fac13e2a` |
| `public/fonts/fredoka/fredoka-latin-ext-600-normal.woff2` | 4576 | `18a1723c878c0d8acc2e45a108fd62fbb976e408337804afa2908982fac13e2a` |
| `public/fonts/fredoka/fredoka-latin-ext-700-normal.woff2` | 4576 | `18a1723c878c0d8acc2e45a108fd62fbb976e408337804afa2908982fac13e2a` |
| `public/fonts/fredoka/OFL.txt` | 4388 | `5c9e7eee5c6b25f4b05b8d53b2e470ea4962f9ced742d044a98f7d95d1375bab` |
| `public/fonts/inter/inter-latin-400-italic.woff2` | 51832 | `7291b5970da2237441273c03b424a504b70b18f09791473fab99687dcc314720` |
| `public/fonts/inter/inter-latin-400-normal.woff2` | 48256 | `3100e775e8616cd2611beecfa23a4263d7037586789b43f035236a2e6fbd4c62` |
| `public/fonts/inter/inter-latin-600-normal.woff2` | 48256 | `3100e775e8616cd2611beecfa23a4263d7037586789b43f035236a2e6fbd4c62` |
| `public/fonts/inter/inter-latin-700-italic.woff2` | 51832 | `7291b5970da2237441273c03b424a504b70b18f09791473fab99687dcc314720` |
| `public/fonts/inter/inter-latin-700-normal.woff2` | 48256 | `3100e775e8616cd2611beecfa23a4263d7037586789b43f035236a2e6fbd4c62` |
| `public/fonts/inter/inter-latin-800-normal.woff2` | 48256 | `3100e775e8616cd2611beecfa23a4263d7037586789b43f035236a2e6fbd4c62` |
| `public/fonts/inter/inter-latin-ext-400-italic.woff2` | 91900 | `71254244ccb1ec21e14db3480fef6f6826d1136dc4aca1c7d3ca7ce31294fcce` |
| `public/fonts/inter/inter-latin-ext-400-normal.woff2` | 85068 | `34b9c504cab7a73e37b746343a449132e56cf7b5481af2cb81dc74dcff25c956` |
| `public/fonts/inter/inter-latin-ext-600-normal.woff2` | 85068 | `34b9c504cab7a73e37b746343a449132e56cf7b5481af2cb81dc74dcff25c956` |
| `public/fonts/inter/inter-latin-ext-700-italic.woff2` | 91900 | `71254244ccb1ec21e14db3480fef6f6826d1136dc4aca1c7d3ca7ce31294fcce` |
| `public/fonts/inter/inter-latin-ext-700-normal.woff2` | 85068 | `34b9c504cab7a73e37b746343a449132e56cf7b5481af2cb81dc74dcff25c956` |
| `public/fonts/inter/inter-latin-ext-800-normal.woff2` | 85068 | `34b9c504cab7a73e37b746343a449132e56cf7b5481af2cb81dc74dcff25c956` |
| `public/fonts/inter/OFL.txt` | 4377 | `5b9321a4298cfeb6b34354164a1c3afc3db114569984c502b9b35d988fd58c57` |
| `public/fonts/kaushan-script/kaushan-script-latin-400-normal.woff2` | 34748 | `addcc80ddcc170ff8c97140ab37ac380ac4e6d0b8fd14e5d107b4cb87ffd778f` |
| `public/fonts/kaushan-script/kaushan-script-latin-ext-400-normal.woff2` | 21828 | `342d7c72ac64631f8df9687721b63473a77b8bc66481844fb95b67c7153f3613` |
| `public/fonts/kaushan-script/OFL.txt` | 4492 | `3336bf5d4e7eedba48ecb831f37bf676e901c39f2e6a422cceadd9d2ffa55be8` |
| `public/fonts/montserrat/montserrat-latin-400-italic.woff2` | 39632 | `0eb22e3d769a66a92dbd82e3aefa5740e5bc21afa4485f62f92b22656d49182a` |
| `public/fonts/montserrat/montserrat-latin-400-normal.woff2` | 37956 | `06b16db7a969135d48d38c49183be7fb88d4452e2a3011957c7851941f4e4879` |
| `public/fonts/montserrat/montserrat-latin-600-normal.woff2` | 37956 | `06b16db7a969135d48d38c49183be7fb88d4452e2a3011957c7851941f4e4879` |
| `public/fonts/montserrat/montserrat-latin-700-italic.woff2` | 39632 | `0eb22e3d769a66a92dbd82e3aefa5740e5bc21afa4485f62f92b22656d49182a` |
| `public/fonts/montserrat/montserrat-latin-700-normal.woff2` | 37956 | `06b16db7a969135d48d38c49183be7fb88d4452e2a3011957c7851941f4e4879` |
| `public/fonts/montserrat/montserrat-latin-800-normal.woff2` | 37956 | `06b16db7a969135d48d38c49183be7fb88d4452e2a3011957c7851941f4e4879` |
| `public/fonts/montserrat/montserrat-latin-900-italic.woff2` | 39632 | `0eb22e3d769a66a92dbd82e3aefa5740e5bc21afa4485f62f92b22656d49182a` |
| `public/fonts/montserrat/montserrat-latin-900-normal.woff2` | 37956 | `06b16db7a969135d48d38c49183be7fb88d4452e2a3011957c7851941f4e4879` |
| `public/fonts/montserrat/montserrat-latin-ext-400-italic.woff2` | 74892 | `9f7c3dc0c1fdbc8b09d53d1beb4aca048a5aff376ac5423878e03e83e89a7fe8` |
| `public/fonts/montserrat/montserrat-latin-ext-400-normal.woff2` | 70688 | `54d9a78b7ff60b689ad9f3017ffac8547b5d871afec733f6c1c3ae36577ee504` |
| `public/fonts/montserrat/montserrat-latin-ext-600-normal.woff2` | 70688 | `54d9a78b7ff60b689ad9f3017ffac8547b5d871afec733f6c1c3ae36577ee504` |
| `public/fonts/montserrat/montserrat-latin-ext-700-italic.woff2` | 74892 | `9f7c3dc0c1fdbc8b09d53d1beb4aca048a5aff376ac5423878e03e83e89a7fe8` |
| `public/fonts/montserrat/montserrat-latin-ext-700-normal.woff2` | 70688 | `54d9a78b7ff60b689ad9f3017ffac8547b5d871afec733f6c1c3ae36577ee504` |
| `public/fonts/montserrat/montserrat-latin-ext-800-normal.woff2` | 70688 | `54d9a78b7ff60b689ad9f3017ffac8547b5d871afec733f6c1c3ae36577ee504` |
| `public/fonts/montserrat/montserrat-latin-ext-900-italic.woff2` | 74892 | `9f7c3dc0c1fdbc8b09d53d1beb4aca048a5aff376ac5423878e03e83e89a7fe8` |
| `public/fonts/montserrat/montserrat-latin-ext-900-normal.woff2` | 70688 | `54d9a78b7ff60b689ad9f3017ffac8547b5d871afec733f6c1c3ae36577ee504` |
| `public/fonts/montserrat/OFL.txt` | 4400 | `8b7141c03fa4f8d44e6345d5d4931709290f0f67875e452e95ac1fd3a027802e` |
| `public/fonts/nunito/nunito-latin-400-italic.woff2` | 41760 | `6cfcc3786d5ba3b5c3a41797f95272e57f4290ccbd283a4bfd0033a3d857e64c` |
| `public/fonts/nunito/nunito-latin-400-normal.woff2` | 39128 | `ba344451eab25b217a165363b1982048a5e5830a0daf36577973955a04cac793` |
| `public/fonts/nunito/nunito-latin-600-normal.woff2` | 39128 | `ba344451eab25b217a165363b1982048a5e5830a0daf36577973955a04cac793` |
| `public/fonts/nunito/nunito-latin-700-italic.woff2` | 41760 | `6cfcc3786d5ba3b5c3a41797f95272e57f4290ccbd283a4bfd0033a3d857e64c` |
| `public/fonts/nunito/nunito-latin-700-normal.woff2` | 39128 | `ba344451eab25b217a165363b1982048a5e5830a0daf36577973955a04cac793` |
| `public/fonts/nunito/nunito-latin-800-normal.woff2` | 39128 | `ba344451eab25b217a165363b1982048a5e5830a0daf36577973955a04cac793` |
| `public/fonts/nunito/nunito-latin-900-normal.woff2` | 39128 | `ba344451eab25b217a165363b1982048a5e5830a0daf36577973955a04cac793` |
| `public/fonts/nunito/nunito-latin-ext-400-italic.woff2` | 39072 | `1bb48a49c837d76a727223515b78eb2a14eaab783563be84b0718f338c56c846` |
| `public/fonts/nunito/nunito-latin-ext-400-normal.woff2` | 35588 | `2c8d792869818ecb253a46bc3c63c7013df7aac2f69291c3c85e5cdc94160960` |
| `public/fonts/nunito/nunito-latin-ext-600-normal.woff2` | 35588 | `2c8d792869818ecb253a46bc3c63c7013df7aac2f69291c3c85e5cdc94160960` |
| `public/fonts/nunito/nunito-latin-ext-700-italic.woff2` | 39072 | `1bb48a49c837d76a727223515b78eb2a14eaab783563be84b0718f338c56c846` |
| `public/fonts/nunito/nunito-latin-ext-700-normal.woff2` | 35588 | `2c8d792869818ecb253a46bc3c63c7013df7aac2f69291c3c85e5cdc94160960` |
| `public/fonts/nunito/nunito-latin-ext-800-normal.woff2` | 35588 | `2c8d792869818ecb253a46bc3c63c7013df7aac2f69291c3c85e5cdc94160960` |
| `public/fonts/nunito/nunito-latin-ext-900-normal.woff2` | 35588 | `2c8d792869818ecb253a46bc3c63c7013df7aac2f69291c3c85e5cdc94160960` |
| `public/fonts/nunito/OFL.txt` | 4385 | `580df76c95a1ec5ab878ceb25bb3d85c6a076804e9c970c8c6972aea775fdf65` |
| `public/fonts/playfair-display/OFL.txt` | 4449 | `566be814f8e96e93dfa16101331557eb6b5467e9e03f627c0910fe93ca12300e` |
| `public/fonts/playfair-display/playfair-display-latin-400-italic.woff2` | 38804 | `54af24bd0f911f0fd7399d5445ea2023ff501d6a69f2d728f1213072f977ab14` |
| `public/fonts/playfair-display/playfair-display-latin-400-normal.woff2` | 38404 | `e0c764a8e9e1cce92163c55bac4b2ad6cd4cf8c696ce2289ab5c41565e65b7e2` |
| `public/fonts/playfair-display/playfair-display-latin-600-normal.woff2` | 38404 | `e0c764a8e9e1cce92163c55bac4b2ad6cd4cf8c696ce2289ab5c41565e65b7e2` |
| `public/fonts/playfair-display/playfair-display-latin-700-italic.woff2` | 38804 | `54af24bd0f911f0fd7399d5445ea2023ff501d6a69f2d728f1213072f977ab14` |
| `public/fonts/playfair-display/playfair-display-latin-700-normal.woff2` | 38404 | `e0c764a8e9e1cce92163c55bac4b2ad6cd4cf8c696ce2289ab5c41565e65b7e2` |
| `public/fonts/playfair-display/playfair-display-latin-800-normal.woff2` | 38404 | `e0c764a8e9e1cce92163c55bac4b2ad6cd4cf8c696ce2289ab5c41565e65b7e2` |
| `public/fonts/playfair-display/playfair-display-latin-900-normal.woff2` | 38404 | `e0c764a8e9e1cce92163c55bac4b2ad6cd4cf8c696ce2289ab5c41565e65b7e2` |
| `public/fonts/playfair-display/playfair-display-latin-ext-400-italic.woff2` | 23380 | `b9dff4aec6d8ef27af595330c808c455fcc3ff46881642aa6028ed4e27a96f89` |
| `public/fonts/playfair-display/playfair-display-latin-ext-400-normal.woff2` | 21140 | `42898ad49a6b23f32b109243e1df596edf831015ed685f429e4dafbb181d599d` |
| `public/fonts/playfair-display/playfair-display-latin-ext-600-normal.woff2` | 21140 | `42898ad49a6b23f32b109243e1df596edf831015ed685f429e4dafbb181d599d` |
| `public/fonts/playfair-display/playfair-display-latin-ext-700-italic.woff2` | 23380 | `b9dff4aec6d8ef27af595330c808c455fcc3ff46881642aa6028ed4e27a96f89` |
| `public/fonts/playfair-display/playfair-display-latin-ext-700-normal.woff2` | 21140 | `42898ad49a6b23f32b109243e1df596edf831015ed685f429e4dafbb181d599d` |
| `public/fonts/playfair-display/playfair-display-latin-ext-800-normal.woff2` | 21140 | `42898ad49a6b23f32b109243e1df596edf831015ed685f429e4dafbb181d599d` |
| `public/fonts/playfair-display/playfair-display-latin-ext-900-normal.woff2` | 21140 | `42898ad49a6b23f32b109243e1df596edf831015ed685f429e4dafbb181d599d` |
| `public/fonts/plus-jakarta-sans/OFL.txt` | 4402 | `995c7199cab65954f545996326755daee7b63cc6b42b06c13da1f9502ab08a99` |
| `public/fonts/plus-jakarta-sans/plus-jakarta-sans-latin-400-italic.woff2` | 29600 | `bb113d8f5be89636a9a31ffa0966762126546b98be171d6fa81115abb2cd5352` |
| `public/fonts/plus-jakarta-sans/plus-jakarta-sans-latin-400-normal.woff2` | 27348 | `153fc85b70298beeb1d61a5f723331649e7f23bb77302a66e61cb3e2fbdb5e79` |
| `public/fonts/plus-jakarta-sans/plus-jakarta-sans-latin-600-normal.woff2` | 27348 | `153fc85b70298beeb1d61a5f723331649e7f23bb77302a66e61cb3e2fbdb5e79` |
| `public/fonts/plus-jakarta-sans/plus-jakarta-sans-latin-700-italic.woff2` | 29600 | `bb113d8f5be89636a9a31ffa0966762126546b98be171d6fa81115abb2cd5352` |
| `public/fonts/plus-jakarta-sans/plus-jakarta-sans-latin-700-normal.woff2` | 27348 | `153fc85b70298beeb1d61a5f723331649e7f23bb77302a66e61cb3e2fbdb5e79` |
| `public/fonts/plus-jakarta-sans/plus-jakarta-sans-latin-800-normal.woff2` | 27348 | `153fc85b70298beeb1d61a5f723331649e7f23bb77302a66e61cb3e2fbdb5e79` |
| `public/fonts/plus-jakarta-sans/plus-jakarta-sans-latin-ext-400-italic.woff2` | 23224 | `7524d4b5f829201192882f775b90d78dbd9f9b3014ea729cfb7a47f5261ec7cb` |
| `public/fonts/plus-jakarta-sans/plus-jakarta-sans-latin-ext-400-normal.woff2` | 21728 | `38e3b8fd8045048eb311d90170a4429ed2c8f405852dc3d91b5af8452758703f` |
| `public/fonts/plus-jakarta-sans/plus-jakarta-sans-latin-ext-600-normal.woff2` | 21728 | `38e3b8fd8045048eb311d90170a4429ed2c8f405852dc3d91b5af8452758703f` |
| `public/fonts/plus-jakarta-sans/plus-jakarta-sans-latin-ext-700-italic.woff2` | 23224 | `7524d4b5f829201192882f775b90d78dbd9f9b3014ea729cfb7a47f5261ec7cb` |
| `public/fonts/plus-jakarta-sans/plus-jakarta-sans-latin-ext-700-normal.woff2` | 21728 | `38e3b8fd8045048eb311d90170a4429ed2c8f405852dc3d91b5af8452758703f` |
| `public/fonts/plus-jakarta-sans/plus-jakarta-sans-latin-ext-800-normal.woff2` | 21728 | `38e3b8fd8045048eb311d90170a4429ed2c8f405852dc3d91b5af8452758703f` |
| `public/fonts/unifrakturmaguntia/OFL.txt` | 4511 | `96199bf9ff12dd471a66911dee95440737b437e7f5a6fd30e9e950c16d66e8df` |
| `public/fonts/unifrakturmaguntia/unifrakturmaguntia-latin-400-normal.woff2` | 26512 | `a467466874b50cd9ffbe10e5caccd9b261f2bc2252bcfa7d160c744ed9da6f15` |

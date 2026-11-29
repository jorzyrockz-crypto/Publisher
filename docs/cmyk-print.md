# CMYK for print

**Status:** implementation in progress · feature branch only · rev 2 · 2026-11-29
**Code:** `src/utils/cmyk.ts` (conversion + ink limiting), `src/utils/pdfCmyk.ts` (PDF writer), `src/utils/cmykExport.ts` (render → convert → download), `Backstage ▸ Export ▸ Commercial PDF ▸ Colour`
**Gate:** `npm run check:cmyk` (64 checks)

---

## Why this exists

A tarp shop receives an sRGB file whose colour intent is "whatever the design app put in it" — which, from a
canvas, is usually untagged browser RGB. Its RIP normally converts that input using the shop's selected profile.

This export instead writes DeviceCMYK plate values directly. That avoids asking the RIP to perform an RGB-to-CMYK
conversion, but DeviceCMYK is device-dependent: without an embedded output intent or ICCBased colour space, the
same numbers can print differently on different RIPs, inks, and materials. Confirm the receiving shop accepts
untagged DeviceCMYK before using it for a production run.

## What the conversion does

`rgbToCmyk(r, g, b, tacLimit)` — black generation with a total-ink ceiling:

1. **Greys go to the black plate alone.** A neutral (max − min ≤ 1/255) is built from K only. Four-plate greys
   fringe on small type and drink ink for no gain — the classic first CMYK mistake.
2. **Colours keep their own plates**, with black coming in only in the last third of the density range
   (`BLACK_START = 0.3`), so mid-tones stay chromatic instead of turning into flat shadows.
3. **Total ink is clamped** to configurable software defaults: **280 %** for banner exports and **300 %** for paper exports. These numeric ceilings are not validated press or material specifications. Black survives the clamp where possible; chromatic plates give way.
4. **The stored 8-bit plates are checked again after rounding**, so independent byte quantization cannot push the PDF samples above the configured TAC ceiling.

Worked examples (banner limit):

| sRGB | CMYK | total ink |
| --- | --- | --- |
| `#000000` | C0 M0 Y0 K100 | 100 % |
| `#808080` | C0 M0 Y0 K50 | 50 % |
| `#E4002B` | C11 M100 Y83 K0 | 194 % |
| `#0B1F5C` | C65 M57 Y33 K31 | 185 % |
| `#00AEEF` | C100 M32 Y6 K0 | 138 % |

## What it is not

**Not an ICC transform.** There is no CMYK profile in a browser to transform into, so no honest ΔE can be quoted
and none is. The file contains CMYK plate values and applies a software total-ink ceiling, but those facts do not
guarantee a particular printed appearance. The receiving RIP, press, ink set, substrate, and shop settings still
determine the result. Ask the shop how it handles untagged DeviceCMYK and request a proof or test print.

The export is also flattened — text becomes pixels, at the page's print target (capped by a 16 M-pixel canvas
budget). Alpha is composited onto white, so transparent artwork is not preserved. `cmykExportDpi(page, bleedIn)` reports the
figure, and the card shows it before the click. The resolution estimate includes the selected bleed amount.

## The file

jsPDF cannot emit a DeviceCMYK image, so the PDF is written by hand in `pdfCmyk.ts` — a catalogue, a page tree,
and per sheet: a page object, a content stream, and an image XObject with `/ColorSpace /DeviceCMYK`,
`/BitsPerComponent 8`, Flate-compressed via the browser's `CompressionStream`. Export stops with a clear error if that API is
unavailable or compression fails; it does not silently fall back to a potentially huge uncompressed PDF. Pixels are
converted and compressed in 128-row batches to avoid a second full-page uncompressed CMYK buffer. Crop marks are
vector segments in the black plate, not pixels in the artwork.

Structure is deliberately small, and every byte offset is computed rather than assumed, because the failure mode
of a hand-written PDF is a file that opens in some viewers and not others:

```
%PDF-1.4
1 0 obj  << /Type /Catalog /Pages 2 0 R >>
2 0 obj  << /Type /Pages /Kids [3 0 R …] /Count n >>
3 0 obj  << /Type /Page /MediaBox [0 0 w h] /Resources << /XObject << /Im0 5 0 R >> >> /Contents 4 0 R >>
4 0 obj  << /Length n >> stream q w 0 0 h 0 0 cm /Im0 Do Q endstream
5 0 obj  << /Type /XObject /Subtype /Image /ColorSpace /DeviceCMYK … /Filter /FlateDecode >>
xref … trailer … startxref … %%EOF
```

## Verification

`npm run check:cmyk` — 64 checks, and the last group parses the produced file back:

| Claim | Check |
| --- | --- |
| White is no ink, black is the black plate alone | `white is no ink`, `black is the black plate alone` |
| Greys never become four-plate builds | `mid grey builds on K only`, `a dark neutral is still K only` |
| No colour anywhere exceeds the configured 280 % / 300 % software ceilings | `banner: no colour exceeds 280 % ink`, `paper: …` (a 5 832-colour cube sweep) |
| Invalid page resolution falls back to paper TAC | `invalid page resolution uses the paper TAC default` |
| Clamping keeps the hue it can keep | `clamping keeps the hue it can keep` |
| The same input always converts the same way | `the same input always gives the same ink` |
| Plates quantise correctly, labels read like a ticket | `plates quantise to bytes`, `labels read like a print ticket` |
| Pixels become four plates in order; alpha composites onto paper | `a pixel becomes four plates in order`, `a transparent pixel is paper, not black`, `partial alpha is composited onto white before CMYK conversion` |
| The PDF is a PDF: catalogue, DeviceCMYK, 8 bpc, one page | `it is a PDF`, `it declares a DeviceCMYK image`, `it has one page` |
| **The xref points at its objects** | `every xref entry lands on its object`, `every two-page xref entry lands on its object` |
| Malformed PDF dimensions and crop marks are rejected | `PDF writer rejects invalid page geometry`, `PDF writer rejects crop marks outside the media box` |
| Stream lengths match the bytes; filters only claimed when used | `the image stream length matches its bytes`, `no compression is claimed when there is none` |
| FlateDecode preserves the original plate bytes | `FlateDecode image stream inflates to the original CMYK plate bytes` |
| The page box is the physical sheet | `the page is the physical sheet`, `and that sheet is A4 to within a rounding`, `the banner sheet is 48 × 96 in` |
| Crop marks are vector in the black plate | `crop marks are vector, in the black plate` |
| Resolution and canvas budget | `paper is over-sampled toward 300 dpi`, `rounded CMYK canvas dimensions stay within the exact pixel budget` |

**Not proven here:** how a specific RIP treats an untagged DeviceCMYK image. A RIP may apply its configured DeviceCMYK handling or house settings; behaviour is vendor- and configuration-dependent. The only reliable proof is the receiving shop's own preflight and output test.

## Using it

**Backstage ▸ Export ▸ Commercial PDF ▸ Colour: CMYK** turns the button into *Create CMYK PDF*, respects the
bleed and crop-mark settings, and states the ink ceiling and the resolution it will produce. During export the card
shows page progress; after completion it reports page count, maximum stored ink and the DPI range across pages.
Failures appear in a dismissible in-app message. The default stays sRGB, because a shop that *does* want to run its
own conversion should keep the chance to.

## Not done, on purpose

- **ICC profiles and output intents.** The PDF has no `/OutputIntents` or ICCBased colour space. Real colour management needs an agreed CMYK profile (often shop- and material-specific).
  That is a desktop RIP's job, and pretending otherwise would be the dishonest version of this feature.
- **Vector text in the CMYK PDF.** The renderer is a canvas; there is no vector path to CMYK operators. Flattened
  colour, like Canva's own CMYK print export.
- **Overprint, spot colours, trapping.** A banner shop with a 4-colour eco-solvent machine has no use for them,
  and getting them wrong on a spec file is worse than omitting them.

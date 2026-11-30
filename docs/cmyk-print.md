# CMYK tarpulin PDF export

**Purpose:** Create a flattened CMYK PDF for a tarpulin design. Export the file, then give it to the supplier manually. The app does not automate supplier handoff.

## Canva-style print export

The CMYK PDF is a flattened, print-oriented raster PDF: text, shapes, gradients, photos and page backgrounds are rendered together at the configured output resolution, converted to four CMYK channels, and placed into a PDF with the document's physical page geometry. This is the practical Canva-style workflow for a single finished print file.

When a CMYK ICC output profile is assigned, LittleCMS performs a real sRGB-to-CMYK transform using that profile with perceptual rendering intent and black-point compensation. The same profile bytes are embedded in the PDF and referenced by the image's ICCBased colour space and PDF output intent. Without an assigned profile, the app uses its generic fallback conversion; it does not pretend that fallback is ICC-managed.

## Dimensions and resolution

The 4 × 8 ft preset exports a trim page of exactly 48 × 96 inches (3,456 × 6,912 PDF points). Its 100 DPI target produces approximately 4,800 × 9,600 raster pixels (46.08 million pixels), within the 48-million-pixel per-page budget.

The export reports the page raster DPI. Large placed photographs can have lower effective resolution if their source pixel dimensions are insufficient; page DPI does not invent image detail. Use high-resolution originals for large photo areas.

## Colour behavior

- The assigned CMYK profile drives pixel conversion, not just PDF metadata.
- Perceptual rendering intent is selected for photographic and mixed banner artwork.
- Black-point compensation is enabled.
- The banner total-area-coverage safeguard remains applied after conversion. This can constrain profile output further to the app's banner limit (280%); it is a software ceiling, not a validated specification for every PVC, ink, printer or supplier.
- The PDF is flattened; text and vector shapes are rasterized. Transparency is composited onto white.
- No assigned profile means generic DeviceCMYK conversion. The app labels this as generic, not profile-managed.

A correct ICC transform improves consistency but cannot guarantee an exact physical match. The supplier's RIP, ink set, substrate and calibration still affect the result. Use the profile recommended for the actual tarpulin material and request a proof when exact brand colours matter.

## Export

Open **File → Export → Commercial PDF**, choose **CMYK**, review the displayed DPI and click **Export CMYK PDF**. The PDF is downloaded locally. Supplier delivery remains a manual step.

## Automated checks

Run `npm run check:cmyk` and `npm run check:icc-profiles`. The checks cover four-channel image data, PDF stream integrity, embedded output-profile references, physical page geometry, the 4 × 8 ft 100-DPI raster target and pixel-budget limits.
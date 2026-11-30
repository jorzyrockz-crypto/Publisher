# CMYK tarpulin PDF export

**Purpose:** Create a CMYK PDF for a tarpulin design. Export the file, then give it to the supplier manually. The app does not automate supplier handoff.

## What the export does

- Renders each page and converts the flattened pixels to four 8-bit CMYK channels.
- Writes a PDF image using DeviceCMYK when no output profile is assigned.
- When a CMYK ICC output profile is assigned, embeds the original profile bytes, references it from the image with an ICCBased colour space, and adds a PDF output intent.
- The RGB-to-CMYK conversion remains the built-in generic conversion. The assigned profile describes/interprets the resulting CMYK values; it is **not** used for a profile-to-profile pixel transform or a calibrated soft proof.
- Composites transparency onto white. Text, shapes, gradients and photos are flattened into the page image.
- Uses a 48-million-pixel per-page raster budget. Tarpaulin presets target their configured print resolution (100 DPI for 4 × 8 ft); the export reports the actual DPI after budget constraints.

## 4 × 8 ft dimensions and resolution

The 4 × 8 ft preset is 2,304 × 4,608 design pixels at 48 px/in. Its PDF trim page is exactly 3,456 × 6,912 points (48 × 96 inches). At 100 DPI the raster is approximately 4,800 × 9,600 pixels (46.08 million pixels), within the 48-million-pixel budget.

Large photographs are rasterized at the final export resolution. Their effective output resolution cannot exceed the source image's available pixels; the export DPI is the page raster DPI, not a guarantee that every placed photo is equally sharp. Use high-resolution source photographs and check each image's effective DPI in the editor before exporting.

## Colour and profile limits

The generic conversion uses black generation and software total-area-coverage ceilings (280% for banner presets, 300% for paper). These are software safeguards, not validated specifications for every PVC, ink, printer or supplier.

An imported CMYK ICC profile is embedded in the PDF, but does not drive the RGB-to-CMYK conversion. Do not describe this as ICC profile-based conversion, calibrated colour management, soft proofing, or guaranteed colour matching. Printed appearance still depends on the supplier's RIP, ink set, substrate and settings. If exact colour matters, request a proof from the supplier.

## Export

Open **File → Export → Commercial PDF**, choose **CMYK**, review the displayed DPI and click **Export CMYK PDF**. The PDF is downloaded locally. Supplier delivery is a separate manual step.

## Automated checks

Run `npm run check:cmyk`. The suite verifies actual four-channel CMYK image data, PDF stream integrity and cross-reference offsets, ICC profile embedding/output-intent references, physical page dimensions, the 4 × 8 ft 100-DPI raster target, and pixel-budget limits.
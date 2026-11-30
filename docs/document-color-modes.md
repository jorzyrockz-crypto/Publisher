# Document colour modes

The status bar exposes a per-document working colour mode:

- **RGB** is the default for new and legacy documents.
- **CMYK** marks the document's working mode while keeping editable RGB paint values intact. The dedicated print-export path performs the existing generic sRGB-to-DeviceCMYK conversion. It is not a printer-profile conversion or a soft proof.
- **Grayscale** converts supported editable colour values to neutral values using sRGB relative-luminance weights.

## Reversibility

A mode switch is one project history operation. Before converting a colour value, the original value is stored in `DocumentProject.colorModeOriginals`, keyed by its object path. Grayscale stores the source values and switching between non-RGB modes starts from those originals rather than repeatedly converting already-converted values. Returning to RGB restores the original values and clears the conversion metadata. CMYK mode does not rewrite the editable RGB paint values. Undo and Redo use the normal project history.

Supported values are hexadecimal colours (`#RGB`, `#RRGGBB`, `#RRGGBBAA`) and CSS `rgb()` / `rgba()` values on properties whose names end in `Color` or `Colour`. Unsupported CSS colour syntaxes and named colours are left unchanged.

## ICC profile assignment

The Settings panel can import an `.icc` or `.icm` file up to 4 MB. The importer validates the ICC header signature, declared size, tag-table bounds, and colour-space signature, and reads a profile description when a supported `desc` tag is present. It identifies RGB, CMYK, and Grayscale profiles and accepts CMYK output profiles for print export; the profile is independent of the editable document working mode.

The profile's original bytes and identifying metadata are stored in the document project, so the assignment travels with the project file and participates in normal project Undo/Redo. A replacement replaces the single assigned profile; removing it clears the assignment without changing document paint values.

## CMYK PDF output profile

When a CMYK ICC profile is assigned, CMYK PDF export embeds its original profile bytes as an ICCBased colour space for the page images and as the PDF output intent. PDF viewers and downstream RIPs can therefore interpret the exported CMYK values using the selected output profile. Without an assigned profile, export remains untagged DeviceCMYK.

The current RGB-to-CMYK plate conversion remains the built-in generic conversion with its existing total-ink limit; it is not a LittleCMS profile-to-profile pixel transform. The assigned profile is used to characterize and interpret the resulting CMYK values, not to calculate those values. No calibrated soft proof or gamut warning is claimed.

Run `npm run check:document-color-mode`, `npm run check:icc-profiles`, and `npm run check:cmyk` to verify the colour-mode, profile, and PDF paths.

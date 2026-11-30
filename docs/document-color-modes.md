# Document colour modes

The status bar exposes a per-document working colour mode:

- **RGB** is the default for new and legacy documents.
- **CMYK** marks the document's working mode while keeping editable RGB paint values intact. The dedicated print-export path performs the existing generic sRGB-to-DeviceCMYK conversion. It is not a printer-profile conversion or a soft proof.
- **Grayscale** converts supported editable colour values to neutral values using sRGB relative-luminance weights.

## Reversibility

A mode switch is one project history operation. Before converting a colour value, the original value is stored in `DocumentProject.colorModeOriginals`, keyed by its object path. Grayscale stores the source values and switching between non-RGB modes starts from those originals rather than repeatedly converting already-converted values. Returning to RGB restores the original values and clears the conversion metadata. CMYK mode does not rewrite the editable RGB paint values. Undo and Redo use the normal project history.

Supported values are hexadecimal colours (`#RGB`, `#RRGGBB`, `#RRGGBBAA`) and CSS `rgb()` / `rgba()` values on properties whose names end in `Color` or `Colour`. Unsupported CSS colour syntaxes and named colours are left unchanged.

## ICC profile assignment

The Settings panel can import an `.icc` or `.icm` file up to 4 MB. The importer validates the ICC header signature, declared size, tag-table bounds, and colour-space signature, and reads a profile description when a supported `desc` tag is present. It identifies RGB, CMYK, and Grayscale profiles and checks that the profile colour space matches the current document mode before assigning it.

The profile's original bytes and identifying metadata are stored in the document project, so the assignment travels with the project file and participates in normal project Undo/Redo. A replacement replaces the single assigned profile; removing it clears the assignment without changing document paint values.

## Important colour-management boundary

This phase provides reversible document-mode switching, grayscale conversion, ICC profile import/validation/assignment, and a clearly labelled generic CMYK print-export path. It does **not** claim ICC accuracy. Imported ICC profiles are currently stored and assigned as document metadata only. They are not yet used for pixel transforms, rendering-intent selection, profile-based gamut analysis, or calibrated soft-proof preview. Those features require a real colour-management engine; no profile is silently applied and no print-fidelity guarantee is made. Commercial CMYK PDF export continues to use the documented DeviceCMYK path and its stated limitations in [CMYK print](./cmyk-print.md).

Run `npm run check:document-color-mode` to verify immutability, mode switching, restoration, and unsupported-value preservation. Run `npm run check:icc-profiles` to verify ICC header and tag parsing, colour-space identification, and malformed-file rejection. Run `npm run check:pdf` to verify PDF physical sizing and crop/bleed geometry.

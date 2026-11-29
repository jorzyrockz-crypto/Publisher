# Document colour modes

The status bar exposes a per-document working colour mode:

- **RGB** is the default for new and legacy documents.
- **CMYK** marks the document's working mode while keeping editable RGB paint values intact. The dedicated print-export path performs the existing generic sRGB-to-DeviceCMYK conversion. It is not a printer-profile conversion or a soft proof.
- **Grayscale** converts supported editable colour values to neutral values using sRGB relative-luminance weights.

## Reversibility

A mode switch is one project history operation. Before converting a colour value, the original value is stored in `DocumentProject.colorModeOriginals`, keyed by its object path. Grayscale stores the source values and switching between non-RGB modes starts from those originals rather than repeatedly converting already-converted values. Returning to RGB restores the original values and clears the conversion metadata. CMYK mode does not rewrite the editable RGB paint values. Undo and Redo use the normal project history.

Supported values are hexadecimal colours (`#RGB`, `#RRGGBB`, `#RRGGBBAA`) and CSS `rgb()` / `rgba()` values on properties whose names end in `Color` or `Colour`. Unsupported CSS colour syntaxes and named colours are left unchanged.

## Important colour-management boundary

This phase provides reversible document-mode switching, grayscale conversion, and a clearly labelled generic CMYK print-export path. It does **not** claim ICC accuracy. Imported ICC profiles, rendering-intent selection, profile-based gamut analysis, and a calibrated soft-proof view require a real colour-management engine and remain separate work; no profile is silently assumed and no print-fidelity guarantee is made. Commercial CMYK PDF export continues to use the documented DeviceCMYK path and its stated limitations in [CMYK print](./cmyk-print.md).

Run `npm run check:document-color-mode` to verify immutability, mode switching, restoration, and unsupported-value preservation. Run `npm run check:pdf` to verify PDF physical sizing and crop/bleed geometry.

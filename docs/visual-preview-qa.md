# Visual Preview QA

The visual preview gate exercises the production page renderer, not a second geometry-only model. It renders a compact editorial fixture at the page's native dimensions and inspects the resulting pixels with a real Canvas 2D implementation.

Run:

```sh
npm run check:visual-preview
```

Coverage:

- A4, A3 and Letter in both orientations; Legal (8.5 × 14 in) as explicit custom dimensions; the explicit A4 Landscape preset; and a custom-size page. Legal is tested as a custom size because the page-size picker does not yet expose a Legal preset.
- Wrapped text is measured through the same `layoutText` function used by the editor and export renderer; the fixture must form multiple lines, stay within its frame, and leave visible ink.
- Master-page furniture (header rule and footer/page number) is included in the rendered output and must appear at the expected page regions. The production renderer receives master elements through its existing argument; no second page/furniture model is introduced.
- Photo crop output uses the production `renderPageModelToCanvas` / image frame path and must visibly fill its frame without blank margins for cover, while contain keeps the entire source visible and leaves letterbox space where aspect ratios differ.
- Every render has the expected pixel dimensions and non-empty image content.

The main `npm run check` command runs this gate through `npm run check:visual-preview`. This is a rendered-output smoke/regression layer. It does not yet replace browser screenshot baselines or perceptual image diffs of the interactive editor DOM. Those remain a follow-up for a real browser runner (Playwright or equivalent), particularly for CSS-only differences such as font loading and responsive chrome.

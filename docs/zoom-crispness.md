# Why zoom looked soft, and what changed

**Symptom:** the page you were working on got blurry as you zoomed in — obvious by ~240 %, and worse the
further you went — while the papers beside it on the pasteboard stayed sharp.

**Cause:** a compositing layer is a texture, not a re-render.

Zoom here is not a re-layout. The paper keeps its design size (816 × 1056, whatever the page says) and is
*scaled* by `transform: scale(var(--sp-zoom))`, so a zoom gesture writes one CSS custom property and the
compositor moves a quad. That is what keeps a wheel zoom from re-rendering the ribbon, both sidebars, the
thumbnails and every element on every page sixty times a second — `src/hooks/useLiveZoom.ts`.

The catch is what a layer *is*. `PageCanvas` used to mark the active paper `will-change: transform`, all the
time, to keep that gesture smooth. That hint says to Chrome: **do not repaint this element when its transform
changes.** The element becomes a GPU texture captured at the zoom it was promoted at, and every later scale
change stretches that texture instead. Stretch a 1× raster to 2.4× and you get exactly the reported symptom:

- the text is not re-rasterised, so glyph edges soften and hinting is lost;
- at 100 % the texture matches the screen 1:1 — no stretching, so nothing looks wrong;
- the softer it gets, the higher the zoom, so it reads as a threshold rather than a continuum;
- only the **active** page carried the hint, which is why its neighbours were sharp and the page you were
  editing was not.

It also explained the memory story the old comment in `PageCanvas` worried about: a promoted letter sheet at
2× device pixels is ~14 MB of VRAM, and a pasteboard of thirty of them reserved ~400 MB before anything was
drawn. The hint was expensive *and* wrong.

## The fix: promote for the gesture, not for the page

`useLiveZoom` now owns the hint. It sets `data-sp-zooming="true"` on the canvas viewport when a gesture
paints a new scale — wheel, pinch, the zoom menu, a Fit animation all go through the same painter — and
clears it when the gesture settles (`flush()`, the 180 ms settle timer, or a zoom that arrived from
elsewhere). The stylesheet grants the promotion only under that flag:

```css
[data-canvas-viewport][data-sp-zooming='true'] [data-paper-canvas][data-paper-active='true'] {
  will-change: transform;
}
```

So during a gesture the compositor stretches a texture and the frame rate holds. The instant the gesture ends
the attribute goes, the hint with it, the layer is dropped, and the page is painted again at the scale you
actually stopped at. One repaint per gesture — at 240 % that is a ~2 000 × 2 500 px paint, tens of
milliseconds, once, instead of a permanently soft page.

`npm run check:zoom-crisp` holds the arrangement in place (11 checks): no inline `will-change` on the paper,
the marker attribute present, the flag raised before the scale changes and cleared by every exit, the CSS rule
scoped to the flag, and no rule anywhere promoting `[data-paper-canvas]` unconditionally.

## Two things this does not fix, on purpose

1. **Bitmaps have the pixels they have.** A 512 px clipart sticker shown 1 228 px wide at 240 % is
   interpolating — that is resolution, not rasterisation. Vector text and shapes now stay crisp; photographs and
   the clipart kit top out where their source does. If the softness you see is *only* pictures, that is the
   reason, and the cure is a bigger source image rather than a rendering change.
2. **Very large layers can still be capped by the browser.** Chrome will lower a layer's raster scale when a
   single texture gets too big to be comfortable (a tarpapel poster at 300 % is millions of pixels). The
   gesture-scoped hint means we no longer *hold* a stale texture there, but the ceiling itself belongs to the
   browser and to the GPU's memory budget.

## If it is still soft on your machine

Check in this order, because each has a different answer:

1. Zoom to 240 % and look at **type**: if glyph edges are clean, the raster is fine.
2. Look at **photos and clipart** at the same zoom: softness there is source resolution.
3. Check **Settings ▸ Appearance**: the interface scale multiplies the shell, not the artwork (the canvas
   divides it back out), so 125 % should not change the paper's sharpness — if it does, that is a bug worth
   reporting with the screen's resolution and the page size.

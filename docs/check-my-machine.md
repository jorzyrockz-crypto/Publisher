# Will this machine run it?

I cannot see your hardware from here, so this is the thirty-second version of finding out. Three
numbers decide it: **cores**, **RAM**, and whether the **GPU is actually being used**.

## 1. Is hardware acceleration on?

Open `chrome://gpu` (or `edge://gpu`) and read the first line of **Graphics Feature Status**.

* `Hardware accelerated` — good, you have the important part.
* `Software only, hardware acceleration unavailable` — this is the one answer that changes
  everything. The app will run, but scroll, zoom and drag will jank regardless of how new the machine
  is. Fix the driver, or use a different machine.

## 2. What are the numbers?

Paste this into the browser console on the app's page (F12 → Console). It is four reads of
`navigator` and a WebGL string; nothing is sent anywhere.

```js
(() => {
  const c = document.createElement('canvas').getContext('webgl');
  const dbg = c && c.getExtension('WEBGL_debug_renderer_info');
  const gpu = dbg ? c.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : 'unknown';
  return {
    cores: navigator.hardwareConcurrency,
    ramGB: navigator.deviceMemory,            // Chrome rounds down, e.g. 8
    gpu,
    softwareGPU: /swiftshader|llvmpipe|software/i.test(gpu),
    dpr: window.devicePixelRatio,
    screen: `${screen.width}×${screen.height}`,
  };
})()
```

## 3. Read the verdict

| cores | RAM | verdict |
| --- | --- | --- |
| 8+ | 8 GB+ | **Comfortable.** Nothing in the app will push it. |
| 4 | 8 GB | **Recommended.** The whole 150-page cap drags and zooms at 60 fps. |
| 4 | 4 GB | **Minimum-plus.** Fine for documents up to ~40 artboards; close other tabs. |
| 2 | 4 GB | **Minimum.** Boots in 2–4 s, smooth to 10–20 artboards; blur stutters, exports ~1 s/page. |
| 2 | 2 GB | **Below minimum.** It will open, but the browser itself will be the bottleneck. |

Then subtract a tier if `softwareGPU` is true or `chrome://gpu` says software, and another if you work
at 4K (the compositor moves four times the pixels; a 4K screen on a 2-core machine is a bad pairing).

## 4. The honest test — two minutes

Numbers on a spec sheet mislead; these three actions do not.

1. Open the brand board in your screenshot (six artboards) at 100 % and drag one paper around for ten
   seconds. It should track the cursor with no visible lag.
2. Zoom to 20 % and pan across the whole board. The paper names and the size lines should stay crisp
   and the pan should not smear.
3. Open **Pages**, click through the thumbnails quickly. The active page's full-resolution redraw
   should not flash blank.

If 1 and 2 are smooth, you are at least at Recommended for that document size. If they stutter, it is
almost always step 1 — hardware acceleration — and not the CPU.

## What to send me

The object from step 2 and the first line of `chrome://gpu`, and I can tell you exactly which tier you
are on and whether anything in the app should change for it. If your machine lands at Minimum, the
first two levers I would pull are the blurred chrome (`backdrop-filter` is the expensive effect) and
viewport culling for large documents — both are described in `docs/requirements.md` and
`docs/canvas-capacity.md`.

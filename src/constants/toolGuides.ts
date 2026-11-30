import type { ToolGuide as ToolGuideData } from '../components/common/ToolGuide';

/**
 * The first-run guides for the five modal tools that need one.
 *
 * Deliberately short. A guide is not documentation: it is the three things a teacher cannot guess by looking at
 * the tool, on the screen that appears once. Everything else is discoverable, or belongs in the label beside the
 * control.
 *
 * Every entry reuses art already shipped — the same clay render the tool's tile in the sidebar uses. That is
 * the point of recycling: no second render, and the guide looks like the door it was opened through. The two
 * clay renders that carry a `-dark` variant use the light one, because the guide card is white.
 *
 * `image` paths are relative (`./`), like the rest of `public/`, so the built site works from a project
 * subdirectory as well as from a domain root.
 *
 * Every banner is `contain` on a field sampled from the art. The two clay renders are square, and `cover` in a
 * 4:1.4 band threw away about half their height — cutting the grid out of the Collage picture, which is the one
 * thing that picture is explaining. Matching the field to each render's own background lets the subject sit in
 * its own colour instead of in a grey letterbox.
 */
export const TOOL_GUIDES: Record<
  'ai-studio' | 'backdrop-studio' | 'collage' | 'tarpapel' | 'merge-print',
  ToolGuideData
> = {
  /**
   * The generator. It joined the Tools list last and is the one tool here that begins with nothing — no photos, no
   * list, no design — so its three bullets are about the two choices a first-time reader cannot see: that a Look has
   * a preview, and that the engine decides how many takes you get.
   */
  'ai-studio': {
    id: 'ai-studio',
    title: 'AI Image Generator',
    purpose: 'Describe a picture, and put it on the page.',
    image: './tool-art/ai-studio-clay.webp',
    imageAlt: 'A clay render of an easel holding a painted picture, with a star-tipped wand',
    imageFit: 'contain',
    imageBg: '#efeae1',
    bullets: [
      'Type what you want, then pick a Look — its preview shows the result.',
      'Cloud AI draws pictures of things. For grounds, open Backdrop Studio.',
      'Insert one picture, or send the whole batch to the page as stickers.',
    ],
    action: 'Describe my picture',
  },

  /**
   * The local renderer, which used to be the generator's third engine. Its bullets are all about the three things
   * this tool does differently from the one above it: it works at the page's size, it needs no prompt, and it is the
   * only offline path left.
   */
  'backdrop-studio': {
    id: 'backdrop-studio',
    title: 'Backdrop Studio',
    purpose: 'A ground behind your words — drawn here, no connection.',
    image: './tool-art/backdrop-studio-clay.webp',
    imageAlt: 'A clay render of an ornate paper sheet with a rolled corner and a paint pot',
    imageFit: 'contain',
    imageBg: '#efeae1',
    bullets: [
      'Pick a motif and a palette; the page on the left is your own sheet.',
      'A text safe zone lifts the middle, so headings stay readable.',
      'Apply to this page or every page at once, then Undo as one step.',
    ],
    action: 'Make a backdrop',
  },
  collage: {
    id: 'collage',
    title: 'Collage Maker',
    purpose: 'Drop in your photos and arrange them on one page.',
    image: './tool-art/collage-clay.webp',
    imageAlt: 'A clay render of overlapping photographs arranged into a grid',
    imageFit: 'contain',
    imageBg: '#f5f2e9',
    bullets: [
      'Add photos from your computer, or drag them onto a slot.',
      'Pick a grid — the photos fill it in order.',
      'Drag any photo onto another to swap the two.',
    ],
    action: 'Start a collage',
  },

  tarpapel: {
    id: 'tarpapel',
    title: 'Tarpapel Printer',
    purpose: 'Print one big poster on ordinary A4 sheets, then glue them together.',
    image: './tool-art/tarpapel-clay.webp',
    imageAlt: 'A clay render of a large printed poster tiled from smaller sheets of paper',
    imageFit: 'contain',
    imageBg: '#eae5d9',
    bullets: [
      'Choose your design, or drop in a picture.',
      'Set how many sheets across and down.',
      'Print on A4, then trim and glue — the sheets show where they join.',
    ],
    action: 'Set up my print',
  },

  'merge-print': {
    id: 'merge-print',
    title: 'Merge & Print',
    purpose: 'One design, many copies — class sets, tickets and cards.',
    image: './assets/tools/tool-bulk-certificates.svg',
    imageAlt: 'A stylised certificate with a gold seal, drawn for the Merge and Print tool',
    imageFit: 'contain',
    imageBg: '#fdf6ea',
    bullets: [
      'Add a class list or a CSV — or let Sequence number each one for you.',
      'Choose how many go on each sheet.',
      'Print with equal cut lines between them.',
    ],
    action: 'Start a merge',
  },
};

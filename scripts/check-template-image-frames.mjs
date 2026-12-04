import { createServer } from 'vite';

const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: 'custom',
  logLevel: 'error',
});

try {
  const [{ normalizeTemplateImageFrames }, { TEMPLATES }] = await Promise.all([
    server.ssrLoadModule('/src/utils/templateImageFrames.ts'),
    server.ssrLoadModule('/src/constants/templates.ts'),
  ]);
  const failures = [];
  const check = (condition, message) => { if (!condition) failures.push(message); };
  const base = {
    id: 'image', type: 'image', src: 'photo.jpg', x: 10, y: 20,
    width: 300, height: 200, rotation: 0, zIndex: 1,
  };
  const project = {
    id: 'test', name: 'test', pages: [{
      id: 'page', name: 'Page 1', width: 500, height: 500,
      orientation: 'portrait', backgroundColor: '#fff',
      margins: { top: 0, right: 0, bottom: 0, left: 0 },
      guides: [],
      elements: [
        { ...base },
        { ...base, id: 'sticker', isSticker: true },
        { ...base, id: 'circle', maskShape: 'circle' },
        { ...base, id: 'custom', clipPathD: 'M 0 0 L 10 0 L 10 10 Z', clipBaseWidth: 300, clipBaseHeight: 200 },
        { ...base, id: 'bad', objectFit: 'broken', imageScale: 9, panX: 90, panY: -90, imageRotation: 47, maskShape: 'invalid' },
      ],
    }],
  };
  const { project: normalized, stats } = normalizeTemplateImageFrames(project);
  const images = normalized.pages[0].elements;
  const byId = (id) => images.find((image) => image.id === id);
  check(byId('image').objectFit === 'cover', 'ordinary photo defaults to proportional cover');
  check(byId('sticker').objectFit === 'contain', 'sticker defaults to contain');
  check(byId('circle').maskShape === 'circle', 'intentional circle mask is preserved');
  check(byId('custom').clipPathD === 'M 0 0 L 10 0 L 10 10 Z', 'authored custom clip path is preserved');
  check(byId('bad').objectFit === 'cover', 'invalid fit is repaired');
  check(byId('bad').imageScale === 2.5, 'zoom is clamped to supported maximum');
  check(byId('bad').panX === 50 && byId('bad').panY === -50, 'pan values are clamped');
  check(byId('bad').imageRotation === 90, 'rotation is normalized to quarter turns');
  check(byId('bad').maskShape === 'none', 'unknown mask is cleared');
  check(stats.imagesChecked === 5, 'normalizer reports all inspected images');
  check(project.pages[0].elements[0].objectFit === undefined, 'normalizer does not mutate source project');

  let catalogueImages = 0;
  for (const template of TEMPLATES) {
    for (const page of template.project.pages) {
      for (const image of page.elements.filter((element) => element.type === 'image')) {
        catalogueImages += 1;
        check(['cover', 'contain', 'fill'].includes(image.objectFit), `${template.id}/${image.id}: image fit is normalized`);
        check(Number.isFinite(image.imageScale) && image.imageScale >= 1 && image.imageScale <= 2.5, `${template.id}/${image.id}: zoom is in supported range`);
        check(image.panX === undefined || (Number.isFinite(image.panX) && image.panX >= -50 && image.panX <= 50), `${template.id}/${image.id}: horizontal pan is valid`);
        check(image.panY === undefined || (Number.isFinite(image.panY) && image.panY >= -50 && image.panY <= 50), `${template.id}/${image.id}: vertical pan is valid`);
      }
    }
  }
  check(catalogueImages > 0, 'live template catalogue contains image frames');

  if (failures.length) {
    console.error(`Template image-frame normalization: FAIL (${failures.length})`);
    failures.forEach((failure) => console.error(` - ${failure}`));
    process.exitCode = 1;
  } else {
    console.log(`Template image-frame normalization: PASS (${catalogueImages} catalogue images checked)`);
  }
} finally {
  await server.close();
}

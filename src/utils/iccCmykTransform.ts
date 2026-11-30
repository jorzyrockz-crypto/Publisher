/**
 * Profile-based sRGB → CMYK conversion using LittleCMS.
 *
 * The supplied CMYK output profile drives the pixel transform. This is deliberately separate from
 * the generic fallback converter: embedding a profile in a PDF is not the same as converting through it.
 */
export interface IccCmykConverter {
  convert(rgba: Uint8ClampedArray, pixelCount: number, tacLimit: number): { data: Uint8Array; maxInk: number };
  dispose(): void;
}

export async function createIccCmykConverter(profileBytes: Uint8Array): Promise<IccCmykConverter> {
  const [cms, formats, flags] = await Promise.all([
    import('@kittl/little-cms'),
    import('@kittl/little-cms/formats'),
    import('@kittl/little-cms/flags'),
  ]);
  const initialized = await cms.initWasm();
  if (initialized.error) throw initialized.error;

  const sourceResult = cms.cmsCreate_sRGBProfile();
  if (sourceResult.error || !sourceResult.value) {
    throw sourceResult.error ?? new Error('LittleCMS could not create its built-in sRGB input profile.');
  }
  const outputResult = cms.cmsOpenProfileFromMem(profileBytes);
  if (outputResult.error || !outputResult.value) {
    cms.cmsCloseProfile(sourceResult.value);
    throw outputResult.error ?? new Error('LittleCMS could not open the assigned CMYK output profile.');
  }
  const transformResult = cms.cmsCreateTransform(
    sourceResult.value,
    formats.TYPE_RGB_8,
    outputResult.value,
    formats.TYPE_CMYK_8,
    cms.CmsIntent.Percepttual,
    flags.FLAGS_BLACKPOINTCOMPENSATION
  );
  if (transformResult.error || !transformResult.value) {
    cms.cmsCloseProfile(sourceResult.value);
    cms.cmsCloseProfile(outputResult.value);
    throw transformResult.error ?? new Error('LittleCMS could not create the sRGB-to-CMYK transform.');
  }

  let disposed = false;
  return {
    convert(rgba, pixelCount, tacLimit) {
      if (disposed) throw new Error('The ICC colour transform has already been closed.');
      if (rgba.length !== pixelCount * 4) throw new Error('The raster chunk has an invalid RGBA byte length.');

      const rgb = new Uint8Array(pixelCount * 3);
      for (let source = 0, target = 0; source < rgba.length; source += 4) {
        const alpha = rgba[source + 3] / 255;
        const inverse = 1 - alpha;
        rgb[target++] = Math.round(rgba[source] * alpha + 255 * inverse);
        rgb[target++] = Math.round(rgba[source + 1] * alpha + 255 * inverse);
        rgb[target++] = Math.round(rgba[source + 2] * alpha + 255 * inverse);
      }

      const converted = cms.cmsDoTransform(transformResult.value, rgb, pixelCount);
      if (converted.error || !converted.value || converted.value.length !== pixelCount * 4) {
        throw converted.error ?? new Error('LittleCMS returned an invalid CMYK raster chunk.');
      }

      const data = converted.value.slice();
      let maxInk = 0;
      const limit = Math.max(0, Math.min(4, tacLimit));
      for (let offset = 0; offset < data.length; offset += 4) {
        let c = data[offset];
        let m = data[offset + 1];
        let y = data[offset + 2];
        const k = data[offset + 3];
        const total = c + m + y + k;
        const max = limit * 255;
        if (total > max) {
          const chromatic = c + m + y;
          const room = Math.max(0, max - k);
          const scale = chromatic > 0 ? room / chromatic : 0;
          c = Math.min(255, Math.round(c * scale));
          m = Math.min(255, Math.round(m * scale));
          y = Math.min(255, Math.round(y * scale));
          // Correct byte-rounding overflow without changing the black generation chosen by the profile.
          let excess = c + m + y + k - max;
          for (const channel of [2, 1, 0]) {
            if (excess <= 0) break;
            const current = channel === 2 ? y : channel === 1 ? m : c;
            const reduction = Math.min(current, Math.ceil(excess));
            if (channel === 2) y -= reduction;
            if (channel === 1) m -= reduction;
            if (channel === 0) c -= reduction;
            excess -= reduction;
          }
        }
        data[offset] = c;
        data[offset + 1] = m;
        data[offset + 2] = y;
        data[offset + 3] = k;
        maxInk = Math.max(maxInk, (c + m + y + k) / 255);
      }
      return { data, maxInk };
    },
    dispose() {
      if (disposed) return;
      disposed = true;
      cms.cmsDeleteTransform(transformResult.value);
      cms.cmsCloseProfile(sourceResult.value);
      cms.cmsCloseProfile(outputResult.value);
    },
  };
}

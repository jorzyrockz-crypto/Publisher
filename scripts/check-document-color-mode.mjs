import assert from 'node:assert/strict';
import {
  convertDocumentColorMode,
  countConvertibleDocumentColors,
} from '../src/utils/documentColorMode.ts';

const source = {
  id: 'color-mode-test',
  name: 'Color mode test',
  pages: [{
    id: 'page-1',
    name: 'Page 1',
    width: 816,
    height: 1056,
    backgroundColor: '#336699',
    elements: [
      {
        id: 'text-1',
        type: 'text',
        color: '#ff0000',
        backgroundColor: '#ffffff',
        textFillType: 'gradient',
        textGradientColor2: '#0000ff',
        wordArtConfig: {
          fillColor1: '#00ff00',
          fillColor2: '#0000ff',
        },
      },
      { id: 'shape-1', type: 'shape', fillColor: '#00aa66', strokeColor: '#112233' },
      { id: 'unsupported', type: 'shape', fillColor: 'transparent' },
    ],
  }],
  activePageIndex: 0,
  pageSizeName: 'Letter',
  colorScheme: 'default',
};

assert.equal(countConvertibleDocumentColors(source), 8);

const gray = convertDocumentColorMode(source, 'grayscale');
assert.equal(gray.colorMode, 'grayscale');
assert.equal(gray.pages[0].backgroundColor, '#5f5f5f');
assert.equal(gray.pages[0].elements[0].color, '#363636');
assert.equal(gray.pages[0].elements[0].textGradientColor2, '#121212');
assert.equal(gray.pages[0].elements[0].wordArtConfig.fillColor1, '#b6b6b6');
assert.equal(gray.pages[0].elements[0].wordArtConfig.fillColor2, '#121212');
assert.equal(gray.pages[0].elements[2].fillColor, 'transparent');
assert.equal(source.colorMode, undefined, 'source project must remain immutable');

const restored = convertDocumentColorMode(gray, 'rgb');
assert.equal(restored.colorMode, undefined);
assert.equal(restored.colorModeOriginals, undefined);
assert.equal(restored.pages[0].backgroundColor, '#336699');
assert.equal(restored.pages[0].elements[0].color, '#ff0000');
assert.equal(restored.pages[0].elements[0].textGradientColor2, '#0000ff');
assert.equal(restored.pages[0].elements[0].wordArtConfig.fillColor1, '#00ff00');
assert.equal(restored.pages[0].elements[0].wordArtConfig.fillColor2, '#0000ff');
assert.equal(restored.pages[0].elements[1].fillColor, '#00aa66');

const cmyk = convertDocumentColorMode(source, 'cmyk');
assert.equal(cmyk.colorMode, 'cmyk');
assert.equal(cmyk.pages[0].backgroundColor, '#336699', 'CMYK working mode must preserve editable RGB paint values');
const cmykToGray = convertDocumentColorMode(cmyk, 'grayscale');
assert.equal(cmykToGray.colorMode, 'grayscale');
assert.equal(cmykToGray.pages[0].elements[0].textGradientColor2, '#121212');
const cmykToRgb = convertDocumentColorMode(cmykToGray, 'rgb');
assert.equal(cmykToRgb.pages[0].elements[0].color, '#ff0000');
assert.equal(cmykToRgb.pages[0].elements[0].textGradientColor2, '#0000ff');

console.log('Document color mode checks passed: reversible RGB, CMYK working mode, solid and gradient Grayscale, immutable source, and unsupported CSS values.');

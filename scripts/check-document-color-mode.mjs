import assert from 'node:assert/strict';
import {
  convertDocumentColorMode,
  countConvertibleDocumentColors,
} from '../src/utils/documentColorMode.ts';
import type { DocumentProject } from '../src/types/publisher.ts';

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
      { id: 'text-1', type: 'text', color: '#ff0000', backgroundColor: '#ffffff' },
      { id: 'shape-1', type: 'shape', fillColor: '#00aa66', strokeColor: '#112233' },
      { id: 'unsupported', type: 'shape', fillColor: 'transparent' },
    ],
  }],
  activePageIndex: 0,
  pageSizeName: 'Letter',
  colorScheme: 'default',
} as unknown as DocumentProject;

assert.equal(countConvertibleDocumentColors(source), 5);

const gray = convertDocumentColorMode(source, 'grayscale');
assert.equal(gray.colorMode, 'grayscale');
assert.equal(gray.pages[0].backgroundColor, '#595959');
assert.equal((gray.pages[0].elements[0] as { color: string }).color, '#363636');
assert.equal((gray.pages[0].elements[2] as { fillColor: string }).fillColor, 'transparent');
assert.equal(source.colorMode, undefined, 'source project must remain immutable');

const restored = convertDocumentColorMode(gray, 'rgb');
assert.equal(restored.colorMode, undefined);
assert.equal(restored.colorModeOriginals, undefined);
assert.equal(restored.pages[0].backgroundColor, '#336699');
assert.equal((restored.pages[0].elements[0] as { color: string }).color, '#ff0000');
assert.equal((restored.pages[0].elements[1] as { fillColor: string }).fillColor, '#00aa66');

const cmyk = convertDocumentColorMode(source, 'cmyk');
assert.equal(cmyk.colorMode, 'cmyk');
assert.notEqual((cmyk.pages[0].elements[0] as { color: string }).color, '#ff0000');
const cmykToGray = convertDocumentColorMode(cmyk, 'grayscale');
assert.equal(cmykToGray.colorMode, 'grayscale');
const cmykToRgb = convertDocumentColorMode(cmykToGray, 'rgb');
assert.equal((cmykToRgb.pages[0].elements[0] as { color: string }).color, '#ff0000');

console.log('Document color mode checks passed: reversible RGB, CMYK approximation, Grayscale, immutable source, and unsupported CSS values.');

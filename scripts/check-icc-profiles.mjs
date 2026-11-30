import assert from 'node:assert/strict';
import { parseIccProfile, ICC_PROFILE_MAX_BYTES } from '../src/utils/iccProfiles.ts';

function makeProfile(space = 'RGB ', description = 'Studio Test'): ArrayBuffer {
  const bytes = new Uint8Array(168);
  const view = new DataView(bytes.buffer);
  const ascii = (offset, value) => {
    for (let i = 0; i < value.length; i += 1) bytes[offset + i] = value.charCodeAt(i);
  };
  view.setUint32(0, bytes.length, false);
  bytes[8] = 4;
  bytes[9] = 0x30;
  bytes[10] = 0;
  ascii(12, 'mntr');
  ascii(16, space);
  ascii(20, 'XYZ ');
  ascii(36, 'acsp');
  ascii(48, 'TEST');
  ascii(52, 'MODL');
  view.setUint32(128, 1, false);
  ascii(132, 'desc');
  view.setUint32(136, 144, false);
  view.setUint32(140, 24, false);
  ascii(144, 'desc');
  view.setUint32(152, description.length + 1, false);
  ascii(156, description);
  return bytes.buffer;
}

const rgb = parseIccProfile(makeProfile());
assert.equal(rgb.description, 'Studio Test');
assert.equal(rgb.colorSpace, 'RGB');
assert.equal(rgb.profileClass, 'mntr');
assert.equal(rgb.connectionSpace, 'XYZ ');
assert.equal(rgb.version, '4.48.0');
assert.equal(rgb.manufacturer, 'TEST');
assert.equal(rgb.model, 'MODL');
assert.equal(rgb.byteLength, 160);

assert.equal(parseIccProfile(makeProfile('CMYK')).colorSpace, 'CMYK');
assert.equal(parseIccProfile(makeProfile('GRAY')).colorSpace, 'GRAY');
assert.equal(parseIccProfile(makeProfile('Lab ')).colorSpace, 'LAB');
assert.equal(parseIccProfile(makeProfile('nCLR')).colorSpace, 'OTHER');

const invalidSignature = new Uint8Array(makeProfile());
invalidSignature[36] = 0;
assert.throws(() => parseIccProfile(invalidSignature.buffer), /signature/);

const invalidSize = new Uint8Array(makeProfile());
new DataView(invalidSize.buffer).setUint32(0, 9999, false);
assert.throws(() => parseIccProfile(invalidSize.buffer), /file size/);

const invalidTagTable = new Uint8Array(makeProfile());
new DataView(invalidTagTable.buffer).setUint32(128, 9999, false);
assert.throws(() => parseIccProfile(invalidTagTable.buffer), /tag table/);

const outsideDeclaredSize = new Uint8Array(180);
outsideDeclaredSize.set(new Uint8Array(makeProfile()));
const outsideView = new DataView(outsideDeclaredSize.buffer);
outsideView.setUint32(136, 168, false);
outsideView.setUint32(140, 12, false);
assert.equal(parseIccProfile(outsideDeclaredSize.buffer).description, 'RGB ICC profile', 'tag data outside declared profile size must be ignored');

assert.equal(ICC_PROFILE_MAX_BYTES, 4 * 1024 * 1024);
assert.throws(() => parseIccProfile(new ArrayBuffer(32)), /too small/);

console.log('ICC profile checks passed: header validation, RGB/CMYK/GRAY identification, description tags, metadata, and malformed-profile rejection.');

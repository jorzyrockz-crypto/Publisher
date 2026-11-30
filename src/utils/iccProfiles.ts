import type { IccProfileAssignment } from '../types/publisher';

export const ICC_PROFILE_MAX_BYTES = 4 * 1024 * 1024;

export interface ParsedIccProfile extends Omit<IccProfileAssignment, 'id' | 'fileName' | 'dataBase64'> {}

function ascii(bytes: Uint8Array, offset: number, length: number): string {
  return Array.from(bytes.subarray(offset, offset + length))
    .map((value) => value >= 32 && value <= 126 ? String.fromCharCode(value) : '')
    .join('')
    .trim();
}

function signature(bytes: Uint8Array, offset: number): string {
  return Array.from(bytes.subarray(offset, offset + 4)).map((value) => String.fromCharCode(value)).join('');
}

function readU32(view: DataView, offset: number): number {
  return view.getUint32(offset, false);
}

function readU16(view: DataView, offset: number): number {
  return view.getUint16(offset, false);
}

function readUtf16Be(bytes: Uint8Array, start: number, length: number): string {
  let result = '';
  for (let offset = start; offset + 1 < start + length; offset += 2) {
    result += String.fromCharCode((bytes[offset] << 8) | bytes[offset + 1]);
  }
  return result.replace(/\0/g, '').trim();
}

function decodeDescription(bytes: Uint8Array, view: DataView, offset: number, size: number): string | null {
  if (offset < 132 || size < 12 || offset + size > bytes.length) return null;
  const type = ascii(bytes, offset, 4);
  if (type === 'desc' && size >= 16) {
    const length = Math.min(readU32(view, offset + 8), size - 12);
    return length > 0 ? ascii(bytes, offset + 12, length).replace(/\0/g, '').trim() : null;
  }
  if (type === 'mluc' && size >= 28) {
    const count = readU32(view, offset + 8);
    const recordSize = readU32(view, offset + 12);
    if (count > 0 && recordSize >= 12 && 16 + recordSize <= size) {
      const length = readU32(view, offset + 20);
      const relative = readU32(view, offset + 24);
      if (length > 0 && relative + length <= size) {
        return readUtf16Be(bytes, offset + relative, length);
      }
    }
  }
  return null;
}

export function parseIccProfile(buffer: ArrayBuffer): ParsedIccProfile {
  const bytes = new Uint8Array(buffer);
  if (bytes.byteLength < 132) throw new Error('This file is too small to be a valid ICC profile.');
  if (bytes.byteLength > ICC_PROFILE_MAX_BYTES) throw new Error('ICC profiles must be 4 MB or smaller.');
  const view = new DataView(buffer);
  const declaredSize = readU32(view, 0);
  if (declaredSize < 132 || declaredSize > bytes.byteLength) {
    throw new Error('The ICC profile header contains an invalid file size.');
  }
  if (ascii(bytes, 36, 4) !== 'acsp') {
    throw new Error('This file does not contain the required ICC profile signature.');
  }

  const colorCode = signature(bytes, 16);
  const colorSpace: ParsedIccProfile['colorSpace'] =
    colorCode === 'RGB ' ? 'RGB'
      : colorCode === 'CMYK' ? 'CMYK'
        : colorCode === 'GRAY' ? 'GRAY'
          : colorCode === 'Lab ' ? 'LAB'
            : colorCode === 'XYZ ' ? 'XYZ' : 'OTHER';

  const tagCount = readU32(view, 128);
  if (tagCount > 4096 || 132 + tagCount * 12 > declaredSize) {
    throw new Error('The ICC profile has an invalid tag table.');
  }

  let description: string | null = null;
  for (let index = 0; index < tagCount; index += 1) {
    const record = 132 + index * 12;
    if (ascii(bytes, record, 4) !== 'desc') continue;
    const offset = readU32(view, record + 4);
    const size = readU32(view, record + 8);
    description = decodeDescription(bytes.subarray(0, declaredSize), view, offset, size);
    if (description) break;
  }

  const version = [
    bytes[8],
    bytes[9],
    bytes[10],
  ].map((value) => String(value)).join('.');
  const profileClass = signature(bytes, 12) || 'Unknown';
  const connectionSpace = signature(bytes, 20) || 'Unknown';
  const manufacturer = signature(bytes, 48) || 'Not specified';
  const model = signature(bytes, 52) || 'Not specified';

  return {
    description: description || `${colorSpace} ICC profile`,
    colorSpace,
    profileClass,
    connectionSpace,
    version,
    manufacturer,
    model,
    byteLength: declaredSize,
  };
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let offset = 0; offset < bytes.length; offset += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + chunkSize));
  }
  return btoa(binary);
}

export async function readIccProfileFile(file: File): Promise<IccProfileAssignment> {
  if (!/\.(icc|icm)$/i.test(file.name)) {
    throw new Error('Choose an .icc or .icm profile file.');
  }
  if (file.size > ICC_PROFILE_MAX_BYTES) {
    throw new Error('ICC profiles must be 4 MB or smaller.');
  }
  const buffer = await file.arrayBuffer();
  const parsed = parseIccProfile(buffer);
  const bytes = new Uint8Array(buffer);
  return {
    id: `icc-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`,
    fileName: file.name,
    ...parsed,
    dataBase64: toBase64(bytes.subarray(0, parsed.byteLength)),
  };
}

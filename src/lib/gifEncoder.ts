/**
 * Lightweight, zero-dependency GIF89a animated GIF encoder for browser canvases.
 * Uses a 256-color palette (6x6x6 RGB cube + 40-step grayscale) with standard
 * variable-width LZW compression and infinite Netscape loop extension.
 */

function buildPalette(): Uint8Array {
  const palette = new Uint8Array(256 * 3);
  let idx = 0;
  // 6x6x6 RGB color cube (216 colors)
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        palette[idx++] = Math.round((r * 255) / 5);
        palette[idx++] = Math.round((g * 255) / 5);
        palette[idx++] = Math.round((b * 255) / 5);
      }
    }
  }
  // Remaining 40 colors: smooth grayscale ramp
  for (let i = 0; i < 40; i++) {
    const v = Math.round((i * 255) / 39);
    palette[idx++] = v;
    palette[idx++] = v;
    palette[idx++] = v;
  }
  return palette;
}

function quantizeFrame(imageData: ImageData): Uint8Array {
  const { data, width, height } = imageData;
  const indexed = new Uint8Array(width * height);
  for (let i = 0, p = 0; i < indexed.length; i++, p += 4) {
    const a = data[p + 3];
    // Composite transparent pixels over pure white
    const r = a < 128 ? 255 : data[p];
    const g = a < 128 ? 255 : data[p + 1];
    const b = a < 128 ? 255 : data[p + 2];

    // Near-grayscale check for smoother monochrome gradients
    const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
    if (maxDiff <= 8 && r > 12 && r < 244) {
      const gray = Math.round((r + g + b) / 3);
      indexed[i] = 216 + Math.min(39, Math.round((gray * 39) / 255));
    } else {
      const ri = Math.round((r * 5) / 255);
      const gi = Math.round((g * 5) / 255);
      const bi = Math.round((b * 5) / 255);
      indexed[i] = ri * 36 + gi * 6 + bi;
    }
  }
  return indexed;
}

function lzwEncode(indices: Uint8Array, minCodeSize: number): number[] {
  const clearCode = 1 << minCodeSize;
  const endCode = clearCode + 1;
  let codeSize = minCodeSize + 1;
  let nextCode = endCode + 1;

  const outBytes: number[] = [];
  let bitBuf = 0;
  let bitCount = 0;

  const emitCode = (code: number) => {
    bitBuf |= code << bitCount;
    bitCount += codeSize;
    while (bitCount >= 8) {
      outBytes.push(bitBuf & 0xff);
      bitBuf >>= 8;
      bitCount -= 8;
    }
  };

  let dict = new Map<number, number>();
  const resetDict = () => {
    dict = new Map<number, number>();
    codeSize = minCodeSize + 1;
    nextCode = endCode + 1;
  };

  emitCode(clearCode);
  if (indices.length === 0) {
    emitCode(endCode);
  } else {
    let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const k = indices[i];
      const key = (prefix << 8) | k;
      const found = dict.get(key);
      if (found !== undefined) {
        prefix = found;
      } else {
        emitCode(prefix);
        if (nextCode < 4096) {
          dict.set(key, nextCode++);
          if (nextCode > (1 << codeSize) && codeSize < 12) {
            codeSize++;
          }
        } else {
          emitCode(clearCode);
          resetDict();
        }
        prefix = k;
      }
    }
    emitCode(prefix);
    emitCode(endCode);
  }

  if (bitCount > 0) {
    outBytes.push(bitBuf & 0xff);
  }

  return outBytes;
}

export function encodeAnimatedGif(
  frames: ImageData[],
  delayMs = 140
): Blob {
  if (frames.length === 0) {
    throw new Error("At least one frame is required to encode a GIF.");
  }

  const width = frames[0].width;
  const height = frames[0].height;
  const delayCentisec = Math.max(2, Math.round(delayMs / 10));
  const palette = buildPalette();
  const bytes: number[] = [];

  const pushStr = (s: string) => {
    for (let i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i));
  };
  const pushU16 = (v: number) => {
    bytes.push(v & 0xff, (v >> 8) & 0xff);
  };

  // Header
  pushStr("GIF89a");

  // Logical Screen Descriptor
  pushU16(width);
  pushU16(height);
  bytes.push(0xf7); // Global color table flag (1), color res (7), sort (0), size (7 => 256 colors)
  bytes.push(0); // Background color index
  bytes.push(0); // Pixel aspect ratio

  // Global Color Table (256 * 3 bytes)
  for (let i = 0; i < palette.length; i++) {
    bytes.push(palette[i]);
  }

  // Netscape 2.0 Application Extension (infinite loop)
  bytes.push(0x21, 0xff, 0x0b);
  pushStr("NETSCAPE2.0");
  bytes.push(0x03, 0x01, 0x00, 0x00, 0x00);

  // Each frame
  for (const frame of frames) {
    // Graphic Control Extension
    bytes.push(0x21, 0xf9, 0x04);
    bytes.push(0x04); // Disposal method: do not dispose, no transparency
    pushU16(delayCentisec);
    bytes.push(0x00); // Transparent color index
    bytes.push(0x00); // Block terminator

    // Image Descriptor
    bytes.push(0x2c);
    pushU16(0);
    pushU16(0);
    pushU16(width);
    pushU16(height);
    bytes.push(0x00); // No local color table

    // LZW Image Data
    const minCodeSize = 8;
    bytes.push(minCodeSize);
    const indexed = quantizeFrame(frame);
    const lzw = lzwEncode(indexed, minCodeSize);

    for (let offset = 0; offset < lzw.length; offset += 255) {
      const chunkLen = Math.min(255, lzw.length - offset);
      bytes.push(chunkLen);
      for (let j = 0; j < chunkLen; j++) {
        bytes.push(lzw[offset + j]);
      }
    }
    bytes.push(0x00); // Block terminator
  }

  // GIF Trailer
  bytes.push(0x3b);

  return new Blob([new Uint8Array(bytes)], { type: "image/gif" });
}


const SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);
const EIGHT_BIT_RGBA = [8, 6, 0, 0, 0];

export async function encodePng(pixels: Uint8ClampedArray, width: number, height = width): Promise<Uint8Array<ArrayBuffer>> {
  const header = new Uint8Array(13);
  const view = new DataView(header.buffer);
  view.setUint32(0, width);
  view.setUint32(4, height);
  header.set(EIGHT_BIT_RGBA, 8);
  const compressed = new Blob([filterRows(pixels, width, height)]).stream().pipeThrough(new CompressionStream("deflate"));
  const data = new Uint8Array(await new Response(compressed).arrayBuffer());
  const file = new Blob([SIGNATURE, chunk("IHDR", header), chunk("IDAT", data), chunk("IEND", new Uint8Array(0))]);
  return new Uint8Array(await file.arrayBuffer());
}

/** Stores each pixel as the difference from the one before it, which packs smooth shading well. */
function filterRows(pixels: Uint8ClampedArray, width: number, height: number) {
  const stride = width * 4;
  const rows = new Uint8Array(height * (stride + 1));
  for (let y = 0, o = 0; y < height; y++) {
    rows[o++] = 1;
    for (let i = 0; i < stride; i++) rows[o++] = pixels[y * stride + i]! - (i < 4 ? 0 : pixels[y * stride + i - 4]!);
  }
  return rows;
}

function chunk(type: string, body: Uint8Array) {
  const out = new Uint8Array(body.length + 12);
  const view = new DataView(out.buffer);
  view.setUint32(0, body.length);
  out.set(new TextEncoder().encode(type), 4);
  out.set(body, 8);
  view.setUint32(body.length + 8, crc32(out.subarray(4, body.length + 8)));
  return out;
}

function crc32(bytes: Uint8Array) {
  let crc = -1;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return ~crc >>> 0;
}

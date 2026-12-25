/* Decode only known raster containers. Every outgoing picture is a fresh canvas render. */
const DrillPictures = (() => {
  'use strict';

  const MiB = 1024 * 1024, maxSource = 12 * MiB, maxSaved = 20 * MiB;
  const longSide = 2200;
  const fail = code => { throw new Error(code); };

  function dimensions(w, h, saved) {
    if (!w || !h) fail('CORRUPT');
    if (w > 16384 || h > 16384 || w * h > 24000000 ||
        (saved && Math.max(w, h) > longSide)) fail('DIMENSIONS');
  }

  // Check the encoded dimensions before invoking an image decoder. This also
  // catches missing end markers that some browsers otherwise accept silently.
  function inspect(bytes, saved) {
    const size = bytes.length;
    const v = new DataView(bytes.buffer, bytes.byteOffset, size);
    const u16 = i => v.getUint16(i);
    const u24le = i => v.getUint16(i, true) + bytes[i + 2] * 65536;
    const u32 = i => v.getUint32(i);
    const four = i => String.fromCharCode(...bytes.subarray(i, i + 4));
    const check = (w, h) => dimensions(w, h, saved);

    if (size >= 8 && u32(0) === 0x89504e47 && u32(4) === 0x0d0a1a0a) {
      if (size < 45 || u32(8) !== 13 || four(12) !== 'IHDR') fail('CORRUPT');
      check(u32(16), u32(20));
      let pixels = false;
      for (let p = 33; p + 12 <= size;) {
        const n = u32(p), kind = four(p + 4);
        if (kind === 'acTL' || kind === 'fcTL') fail('TYPE');
        if (kind === 'IHDR') fail('CORRUPT');
        if (kind === 'IDAT') pixels = true;
        if (kind === 'IEND') {
          if (!pixels || n !== 0 || p + 12 !== size || u32(p + 8) !== 0xae426082) fail('CORRUPT');
          return 'image/png';
        }
        p += n + 12;
      }
      fail('CORRUPT');
    }

    if (size >= 2 && u16(0) === 0xffd8) {
      if (u16(size - 2) !== 0xffd9) fail('CORRUPT');
      let found = false;
      for (let p = 2; p + 4 <= size;) {
        if (bytes[p] !== 255) fail('CORRUPT');
        while (bytes[p] === 255) p++;
        const marker = bytes[p++];
        if (p + 2 > size) fail('CORRUPT');
        const n = u16(p);
        if (n < 2 || p + n > size) fail('CORRUPT');
        if (marker === 0xda && found) return 'image/jpeg';
        if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) {
          if (n < 8 || found) fail('CORRUPT');
          check(u16(p + 5), u16(p + 3));
          found = true;
        }
        p += n;
      }
      fail('CORRUPT');
    }

    if (four(0) === 'RIFF' && four(8) === 'WEBP') {
      if (v.getUint32(4, true) + 8 !== size) fail('CORRUPT');
      let found = false;
      for (let p = 12; p < size;) {
        if (p + 8 > size) fail('CORRUPT');
        const n = v.getUint32(p + 4, true), kind = four(p), a = p + 8;
        p = a + n + n % 2;
        if (p > size) fail('CORRUPT');
        if (kind === 'ANIM' || kind === 'ANMF') fail('TYPE');
        if (kind === 'VP8X') {
          if (n !== 10) fail('CORRUPT');
          if (bytes[a] & 2) fail('TYPE');
          check(1 + u24le(a + 4), 1 + u24le(a + 7));
        }
        if (kind === 'VP8 ' || kind === 'VP8L') {
          if (found) fail('CORRUPT');
          found = true;
          if (kind === 'VP8 ') {
            if (n < 10) fail('CORRUPT');
            check(v.getUint16(a + 6, true) & 16383, v.getUint16(a + 8, true) & 16383);
          } else {
            if (n < 5 || bytes[a] !== 0x2f) fail('CORRUPT');
            const bits = v.getUint32(a + 1, true);
            check(1 + (bits & 16383), 1 + ((bits >>> 14) & 16383));
          }
        }
      }
      if (!found) fail('CORRUPT');
      return 'image/webp';
    }
    fail('TYPE');
  }

  function unpack(image) {
    if (typeof image !== 'string') fail('TYPE');
    if (image.length > Math.ceil(maxSaved / 3) * 4 + 32) fail('SIZE');
    const header = /^data:(image\/(?:png|jpeg));base64,/.exec(image);
    if (!header) fail('TYPE');
    const b64 = image.slice(header[0].length);
    if (!b64 || b64.length % 4 || /[^a-zA-Z0-9+/=]/.test(b64)) fail('CORRUPT');
    let raw;
    try { raw = atob(b64); } catch { fail('CORRUPT'); }
    if (raw.length > maxSaved) fail('SIZE');
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < bytes.length; i++) bytes[i] = raw.charCodeAt(i);
    if (inspect(bytes, true) !== header[1]) fail('TYPE');
  }

  function encode(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = reader.onabort = () => reject(new Error('CORRUPT'));
      reader.onload = () => resolve(reader.result);
      reader.readAsDataURL(file);
    });
  }

  function validMask(r) {
    return r && [r.x, r.y, r.w, r.h].every(Number.isFinite) &&
      r.x >= 0 && r.y >= 0 && r.w > 0 && r.h > 0 &&
      r.x + r.w <= 1 + 1e-10 && r.y + r.h <= 1 + 1e-10;
  }

  async function render(data, masks, source) {
    const img = new Image();
    img.src = data;
    try { await img.decode(); } catch { fail('CORRUPT'); }
    const w = img.naturalWidth, h = img.naturalHeight;
    dimensions(w, h, !source);
    const scale = Math.min(1, longSide / Math.max(w, h));
    const canvas = document.createElement('canvas');
    const width = canvas.width = Math.max(1, Math.round(w * scale));
    const height = canvas.height = Math.max(1, Math.round(h * scale));
    try {
      const ctx = canvas.getContext('2d', {alpha:false});
      if (!ctx) fail('CORRUPT');
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);
      // Mask pixels on the final bitmap, without fractional edge blending.
      // No underlying layer or unmodified input is included in the encoding.
      ctx.fillStyle = '#162336';
      for (const {x, y, w:rw, h:rh} of masks) {
        const x0 = Math.floor(x * width) - 2, y0 = Math.floor(y * height) - 2;
        const x1 = Math.ceil((x + rw) * width) + 2, y1 = Math.ceil((y + rh) * height) + 2;
        ctx.fillRect(x0, y0, x1 - x0, y1 - y0);
      }
      let image = canvas.toDataURL('image/png');
      if (source && image.length > 4 * MiB) image = canvas.toDataURL('image/jpeg', 0.95);
      if (!/^data:image\/(png|jpeg);base64,/.test(image)) fail('CORRUPT');
      return {image, width, height};
    } catch { fail('CORRUPT'); }
    finally { canvas.width = canvas.height = 1; }
  }

  async function read(file) {
    if (!(file instanceof Blob)) fail('TYPE');
    if (file.size > maxSource) fail('SIZE');
    let bytes;
    try { bytes = new Uint8Array(await file.arrayBuffer()); } catch { fail('CORRUPT'); }
    const mime = inspect(bytes, false);
    const declared = file.type.toLowerCase();
    if (declared && declared !== 'application/octet-stream' && declared !== mime &&
        !(declared === 'image/jpg' && mime === 'image/jpeg')) fail('TYPE');
    if (file.name && /\.[^./]+$/.test(file.name)) {
      const ext = file.name.split('.').pop().toLowerCase();
      const types = {png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',jfif:'image/jpeg',webp:'image/webp'};
      if (types[ext] !== mime) fail('TYPE');
    }
    return render(await encode(new Blob([bytes], {type:mime})), [], true);
  }

  async function restore(image) {
    unpack(image);
    return render(image, [], false);
  }

  async function flatten(image, masks = []) {
    if (!Array.isArray(masks) || !masks.every(validMask)) fail('MASK');
    const copy = Array.from(masks, r => {
      if (!validMask(r)) fail('MASK');
      return {x:r.x, y:r.y, w:r.w, h:r.h};
    });
    unpack(image);
    return (await render(image, copy, false)).image;
  }

  return Object.freeze({read, restore, flatten});
})();

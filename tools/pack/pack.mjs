// Packs the surface pictures into KTX2, the format a graphics chip reads without unpacking: a 1024 picture then takes about 0.7 to 1.4 MB of memory
// where a JPEG of the same size takes 5.6. Run it again when a picture in public/textures changes:
//   npm i --no-save ktx2-encoder sharp && node tools/pack/pack.mjs [part of a name]
import { encodeToKTX2 } from 'ktx2-encoder'; import sharp from 'sharp'; import fs from 'node:fs'; import path from 'node:path';
const S = 'public/textures', O = 'public/pack', only = process.argv[2];
// Packed pictures cannot be turned over while loading, so they are stored upside down.
const imageDecoder = async b => { const { data, info } = await sharp(b).flip().ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data: new Uint8Array(data), width: info.width, height: info.height }; };
for (const f of fs.readdirSync(S, { recursive: true }).filter(f => f.endsWith('.jpg') && (!only || f.includes(only)))) {
  const normal = /Normal/.test(f), colour = /BaseColor/.test(f), k = await encodeToKTX2(new Uint8Array(fs.readFileSync(path.join(S, f))), { isUASTC: false, qualityLevel: normal ? 255 : colour ? 190 : 140, compressionLevel: 2, isNormalMap: normal, isPerceptual: colour, isSetKTX2SRGBTransferFunc: colour, generateMipmap: true, imageDecoder });
  const p = path.join(O, f.replace('.jpg', '.ktx2')); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, k); console.log(path.basename(p), Math.round(k.length / 1024) + ' KB'); }

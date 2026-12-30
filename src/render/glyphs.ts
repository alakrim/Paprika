import * as THREE from 'three';
import { MAT_BY_ID, RAMP } from '../world/materials';

export const TILE_W = 16, TILE_H = 28;
/** extra rows after the material ramps */
export const EXTRA_ROWS = [
  '-|/\\_`^+=~*#', // 0 edges: 0 '-', 1 '|', 2 '/', 3 '\'
  '   . `. \' +*.', // 1 sky
  '*+x.:%#&o@~^', // 2 particles
  '0123456789!-', // 3 numbers
];
export const ROWS = MAT_BY_ID.length + EXTRA_ROWS.length;

/** Rasterise every glyph ramp once, at 2x cell size, and let mipmaps handle the smaller cells. */
export function makeGlyphAtlas(): THREE.Texture {
  const c = document.createElement('canvas');
  c.width = TILE_W * RAMP; c.height = TILE_H * ROWS;
  const g = c.getContext('2d', { willReadFrequently: true })!;
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `700 ${TILE_H * 0.86}px "JetBrains Mono","DejaVu Sans Mono","Roboto Mono",Menlo,Consolas,monospace`;
  const m = g.measureText('M').width, sx = Math.min(1.25, (TILE_W * 0.98) / m);
  const rows = [...MAT_BY_ID.map((d) => d.ramp), ...EXTRA_ROWS];
  rows.forEach((row, j) => {
    for (let i = 0; i < RAMP; i++) {
      const ch = row[i] ?? ' ';
      if (ch === ' ') continue;
      g.save();
      g.beginPath(); g.rect(i * TILE_W, j * TILE_H, TILE_W, TILE_H); g.clip();
      g.translate((i + 0.5) * TILE_W, (j + 0.54) * TILE_H); g.scale(sx, 1);
      g.fillText(ch, 0, 0);
      g.restore();
    }
  });
  const img = g.getImageData(0, 0, c.width, c.height);
  const data = new Uint8Array(c.width * c.height);
  for (let i = 0; i < data.length; i++) data[i] = img.data[i * 4];
  const t = new THREE.DataTexture(data, c.width, c.height, THREE.RedFormat, THREE.UnsignedByteType);
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true;
  return t;
}

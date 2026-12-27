/**
 * Merges tiny triangles that don't change how a car looks. Called by build_cars.py: reads and writes raw numbers.
 *
 *     node slim.mjs in.bin out.bin <vertices> <triangles> <largest shift in metres> <importance of the shading>
 *
 * in.bin: 3 positions and 3 normals per vertex (float32), then 3 indices per triangle (uint32). THREE_DIR may point at
 * a copy of three.js if it isn't installed next to the site.
 */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [, , from, to, vertices, triangles, shift, shading] = process.argv;
const three = process.env.THREE_DIR ?? path.resolve(import.meta.dirname, '../../node_modules/three');
const { MeshoptSimplifier } = await import(
  pathToFileURL(path.join(three, 'examples/jsm/libs/meshopt_simplifier.module.js')).href
);
await MeshoptSimplifier.ready;
const data = fs.readFileSync(from);
const numbers = new Float32Array(data.buffer.slice(data.byteOffset, data.byteOffset + vertices * 24));
const index = new Uint32Array(data.buffer.slice(data.byteOffset + vertices * 24, data.byteOffset + vertices * 24 + triangles * 12));
const position = new Float32Array(vertices * 3);
const normal = new Float32Array(vertices * 3);
for (let i = 0; i < vertices; i++) {
  position.set(numbers.subarray(i * 6, i * 6 + 3), i * 3);
  normal.set(numbers.subarray(i * 6 + 3, i * 6 + 6), i * 3);
}
const w = Number(shading);
const [out] = MeshoptSimplifier.simplifyWithAttributes(
  index, position, 3, normal, 3, [w, w, w], null, 0, Number(shift), ['ErrorAbsolute']
);
fs.writeFileSync(to, Buffer.from(out.buffer, out.byteOffset, out.byteLength));

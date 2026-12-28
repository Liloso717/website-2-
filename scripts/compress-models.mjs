#!/usr/bin/env node
/**
 * Build-time 3D model compression.
 *
 * Repo GLBs in public/assets stay uncompressed (editable with the house
 * scripts, diffable history); the copies Vite puts in dist/assets are
 * meshopt-compressed (EXT_meshopt_compression) in place so phones
 * download ~60% fewer bytes. The runtime decoder is attached in
 * src/utils/gltfLoader.ts and also loads plain GLBs, so `npm run dev`
 * (which serves the uncompressed originals) works unchanged.
 *
 * Pipeline per model: dequantize -> meshopt (high). Dequantizing first
 * is critical: meshopt's quantize step collapses the pre-quantized
 * villa geometry if it runs on the raw files. body.glb textures are
 * additionally capped at 1024px.
 *
 * Idempotent: models already carrying EXT_meshopt_compression are
 * skipped. Any failure throws and fails the build loudly rather than
 * silently shipping heavy (or broken) models.
 */
import { readdirSync, statSync } from 'node:fs';
import { basename, join, relative } from 'node:path';
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, meshopt, textureCompress } from '@gltf-transform/functions';
import { MeshoptDecoder, MeshoptEncoder } from 'meshoptimizer';
import sharp from 'sharp';

const DIST_ASSETS = join(process.cwd(), 'dist', 'assets');

function findGlbs(dir) {
  const found = [];
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) found.push(...findGlbs(path));
    else if (entry.name.toLowerCase().endsWith('.glb')) found.push(path);
  }
  return found.sort();
}

const kb = (bytes) => `${(bytes / 1024).toFixed(0)}K`;

await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });

const models = findGlbs(DIST_ASSETS);
if (models.length === 0) {
  throw new Error(`compress-models: no .glb files found under ${DIST_ASSETS} — did vite build run first?`);
}

let totalBefore = 0;
let totalAfter = 0;

for (const path of models) {
  const label = relative(process.cwd(), path);
  const before = statSync(path).size;
  const doc = await io.read(path);

  const extensions = doc.getRoot().listExtensionsUsed().map((ext) => ext.extensionName);
  if (extensions.includes('EXT_meshopt_compression')) {
    console.log(`compress-models: skip ${label} (already meshopt-compressed, ${kb(before)})`);
    totalBefore += before;
    totalAfter += before;
    continue;
  }

  const transforms = [];
  if (basename(path) === 'body.glb') {
    transforms.push(textureCompress({ encoder: sharp, resize: [1024, 1024] }));
  }
  transforms.push(dequantize(), meshopt({ encoder: MeshoptEncoder, level: 'high' }));

  await doc.transform(...transforms);
  await io.write(path, doc);

  const after = statSync(path).size;
  totalBefore += before;
  totalAfter += after;
  console.log(
    `compress-models: ${label} ${kb(before)} -> ${kb(after)} (-${Math.round((1 - after / before) * 100)}%)`,
  );
}

console.log(
  `compress-models: total ${kb(totalBefore)} -> ${kb(totalAfter)} (-${Math.round((1 - totalAfter / totalBefore) * 100)}%) across ${models.length} models`,
);

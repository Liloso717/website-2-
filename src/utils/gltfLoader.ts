import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

/**
 * Production .glb files are meshopt-compressed at build time
 * (EXT_meshopt_compression, see scripts/compress-models.mjs) so the
 * 3D house and dress-up download ~60% fewer bytes on phones.
 * GLTFLoader refuses those files unless the decoder is attached, so
 * always load models through here. The decoder also loads the plain
 * uncompressed GLBs served in dev.
 */
export function createGltfLoader(): GLTFLoader {
  const loader = new GLTFLoader();
  loader.setMeshoptDecoder(MeshoptDecoder);
  return loader;
}

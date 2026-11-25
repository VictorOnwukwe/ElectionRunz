import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';

/**
 * Loads GLTF/GLB assets with a promise cache: concurrent and repeated
 * requests for the same URL share one network fetch and one parse.
 *
 * Callers that need independent copies of a cached scene should clone it
 * (use SkeletonUtils.clone for skinned meshes). Compression decoders
 * (Draco / KTX2 / Meshopt) can be wired into `gltfLoader` here later.
 */
export class AssetLoader {
  private readonly gltfLoader = new GLTFLoader();
  private readonly gltfCache = new Map<string, Promise<GLTF>>();

  loadGLTF(url: string): Promise<GLTF> {
    const cached = this.gltfCache.get(url);
    if (cached) return cached;

    const pending = this.gltfLoader.loadAsync(url).catch((error: unknown) => {
      // Don't cache failures; allow a retry.
      this.gltfCache.delete(url);
      throw error;
    });
    this.gltfCache.set(url, pending);
    return pending;
  }

  isCached(url: string): boolean {
    return this.gltfCache.has(url);
  }

  /** Forget cached entries. Does not dispose GPU resources held by scenes already in use. */
  clear(): void {
    this.gltfCache.clear();
  }
}

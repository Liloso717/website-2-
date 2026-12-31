declare module 'three' {
  export class Object3D {
    static DEFAULT_UP: Vector3;
    [key: string]: any;
    position: Vector3;
    rotation: any;
    scale: Vector3;
    userData: Record<string, any>;
    visible: boolean;
    castShadow: boolean;
    receiveShadow: boolean;
    parent: Object3D | null;
    children: Object3D[];
    add(...objects: Object3D[]): this;
    remove(...objects: Object3D[]): this;
    traverse(callback: (object: Object3D) => void): void;
  }

  export class Group extends Object3D {
    constructor(...args: any[]);
  }

  export class Scene extends Object3D {
    constructor(...args: any[]);
  }

  export class Material {
    [key: string]: any;
    dispose(): void;
  }

  export class Mesh<TGeometry = any, TMaterial = Material | Material[]> extends Object3D {
    constructor(geometry?: TGeometry, material?: TMaterial);
    geometry: TGeometry;
    material: TMaterial;
    isMesh: boolean;
  }

  export class Bone extends Object3D {}

  export class Skeleton {
    constructor(bones: Object3D[], boneInverses?: Matrix4[]);
    bones: Object3D[];
    boneInverses: Matrix4[];
    dispose(): void;
  }

  export class SkinnedMesh<TGeometry = any, TMaterial = Material | Material[]> extends Mesh<TGeometry, TMaterial> {
    isSkinnedMesh: boolean;
    skeleton: Skeleton;
    boundingSphere: Sphere | null;
    bind(skeleton: Skeleton, bindMatrix?: Matrix4): void;
  }

  export class InstancedMesh<TGeometry = any, TMaterial = Material | Material[]> extends Mesh<TGeometry, TMaterial> {
    constructor(...args: any[]);
  }

  export class Vector4 {
    constructor(x?: number, y?: number, z?: number, w?: number);
    x: number;
    y: number;
    z: number;
    w: number;
    set(x: number, y: number, z: number, w: number): this;
    dot(v: Vector4): number;
    applyMatrix4(m: Matrix4): this;
  }

  export class Plane {
    constructor(normal?: Vector3, constant?: number);
    normal: Vector3;
    constant: number;
    setFromNormalAndCoplanarPoint(normal: Vector3, point: Vector3): this;
    applyMatrix4(m: Matrix4): this;
  }

  export class PerspectiveCamera extends Object3D {
    constructor(...args: any[]);
  }

  export class OrthographicCamera extends Object3D {
    left: number;
    right: number;
    top: number;
    bottom: number;
    near: number;
    far: number;
    zoom: number;
    updateProjectionMatrix(): void;
    constructor(
      left?: number,
      right?: number,
      top?: number,
      bottom?: number,
      near?: number,
      far?: number
    );
  }

  export class Clock {
    constructor(autoStart?: boolean);
    getDelta(): number;
    getElapsedTime(): number;
    start(): void;
    stop(): void;
  }

  export class KeyframeTrack {
    name: string;
    times: Float32Array;
    values: Float32Array;
    constructor(name: string, times: ArrayLike<number>, values: ArrayLike<number>);
  }

  export class NumberKeyframeTrack extends KeyframeTrack {}
  export class VectorKeyframeTrack extends KeyframeTrack {}
  export class QuaternionKeyframeTrack extends KeyframeTrack {}

  export class AnimationClip {
    name: string;
    duration: number;
    tracks: KeyframeTrack[];
    constructor(name?: string, duration?: number, tracks?: KeyframeTrack[]);
  }

  export class AnimationAction {
    [key: string]: any;
    timeScale: number;
    clampWhenFinished: boolean;
    play(): this;
    stop(): this;
    reset(): this;
    fadeIn(duration: number): this;
    fadeOut(duration: number): this;
    crossFadeTo(fadeInAction: AnimationAction, duration: number, warp?: boolean): this;
    setLoop(mode: number, repetitions: number): this;
    setEffectiveWeight(weight: number): this;
    setEffectiveTimeScale(timeScale: number): this;
    isRunning(): boolean;
  }

  export class AnimationMixer {
    constructor(root: Object3D);
    clipAction(clip: AnimationClip, optionalRoot?: Object3D): AnimationAction;
    update(deltaTime: number): this;
    stopAllAction(): this;
  }

  export class LineSegments<TGeometry = any, TMaterial = Material | Material[]> extends Object3D {
    constructor(geometry?: TGeometry, material?: TMaterial);
    geometry: TGeometry;
    material: TMaterial;
  }

  export class EdgesGeometry extends BufferGeometry {
    constructor(geometry?: BufferGeometry, thresholdAngle?: number);
  }

  export class LineBasicMaterial extends Material {
    constructor(...args: any[]);
  }

  export class MeshLambertMaterial extends Material {
    constructor(...args: any[]);
  }

  export class WebGLRenderer {
    [key: string]: any;
    constructor(...args: any[]);
  }

  export class WebGLRenderTarget {
    [key: string]: any;
    constructor(...args: any[]);
  }

  export class PMREMGenerator {
    [key: string]: any;
    constructor(...args: any[]);
  }

  export class MeshStandardMaterial extends Material {
    constructor(...args: any[]);
  }

  export class MeshPhysicalMaterial extends Material {
    constructor(...args: any[]);
  }

  export class MeshBasicMaterial extends Material {
    constructor(...args: any[]);
  }

  export class ShaderMaterial extends Material {
    uniforms: Record<string, { value: any }>;
    constructor(...args: any[]);
  }

  export class PointsMaterial extends Material {
    constructor(...args: any[]);
  }

  export class SpriteMaterial extends Material {
    constructor(...args: any[]);
  }

  export class Points<TGeometry = any, TMaterial = Material | Material[]> extends Object3D {
    constructor(geometry?: TGeometry, material?: TMaterial);
    geometry: TGeometry;
    material: TMaterial;
  }

  export class Sprite extends Object3D {
    constructor(material?: SpriteMaterial);
    material: SpriteMaterial;
  }

  export class Texture {
    [key: string]: any;
    constructor(...args: any[]);
  }

  export class CanvasTexture extends Texture {
    constructor(...args: any[]);
  }

  export class VideoTexture extends Texture {
    constructor(...args: any[]);
  }

  export class DataTexture extends Texture {
    constructor(...args: any[]);
  }

  export class TextureLoader {
    constructor(...args: any[]);
    setCrossOrigin(crossOrigin: string): this;
    loadAsync(url: string): Promise<any>;
    load(
      url: string,
      onLoad?: (texture: Texture) => void,
      onProgress?: (event: ProgressEvent) => void,
      onError?: (err: unknown) => void
    ): Texture;
  }

  export class Fog {
    [key: string]: any;
    constructor(...args: any[]);
  }

  export class FogExp2 {
    [key: string]: any;
    constructor(...args: any[]);
  }

  export class Color {
    [key: string]: any;
    constructor(...args: any[]);
  }

  export class Vector2 {
    [key: string]: any;
    constructor(...args: any[]);
  }

  export class Sphere {
    center: any;
    radius: number;
    constructor(center?: any, radius?: number);
  }

  export class Vector3 {
    [key: string]: any;
    constructor(...args: any[]);
  }

  export class Euler {
    [key: string]: any;
    constructor(...args: any[]);
  }
  export class Quaternion {
    [key: string]: any;
    constructor(...args: any[]);
  }
  export class Matrix3 {
    [key: string]: any;
    constructor(...args: any[]);
  }
  export class Matrix4 {
    [key: string]: any;
    constructor(...args: any[]);
  }
  export class Box3 {
    [key: string]: any;
    constructor(...args: any[]);
  }

  export class Raycaster {
    [key: string]: any;
    constructor(...args: any[]);
  }

  export class Shape {
    [key: string]: any;
    constructor(...args: any[]);
  }

  export class CatmullRomCurve3 {
    [key: string]: any;
    constructor(...args: any[]);
  }

  export class DirectionalLight extends Object3D {
    constructor(...args: any[]);
  }

  export class HemisphereLight extends Object3D {
    constructor(...args: any[]);
  }

  export class AmbientLight extends Object3D {
    constructor(...args: any[]);
  }

  export class PointLight extends Object3D {
    constructor(...args: any[]);
  }

  export class SpotLight extends Object3D {
    constructor(...args: any[]);
  }

  export class BufferAttribute {
    [key: string]: any;
    constructor(...args: any[]);
  }

  export class Float32BufferAttribute extends BufferAttribute {
    constructor(...args: any[]);
  }

  export class BufferGeometry {
    [key: string]: any;
    constructor(...args: any[]);
    dispose(): void;
  }

  export class BoxGeometry extends BufferGeometry {
    constructor(...args: any[]);
  }

  export class CapsuleGeometry extends BufferGeometry {
    constructor(...args: any[]);
  }

  export const MultiplyBlending: any;
  export class CircleGeometry extends BufferGeometry {
    constructor(...args: any[]);
  }

  export class ConeGeometry extends BufferGeometry {
    constructor(...args: any[]);
  }

  export class CylinderGeometry extends BufferGeometry {
    constructor(...args: any[]);
  }

  export class ShapeGeometry extends BufferGeometry {
    constructor(shapes?: Shape | Shape[], curveSegments?: number);
  }
  export class ExtrudeGeometry extends BufferGeometry {
    constructor(...args: any[]);
  }

  export class IcosahedronGeometry extends BufferGeometry {
    constructor(...args: any[]);
  }

  export class LatheGeometry extends BufferGeometry {
    constructor(...args: any[]);
  }

  export class OctahedronGeometry extends BufferGeometry {
    constructor(...args: any[]);
  }

  export class PlaneGeometry extends BufferGeometry {
    constructor(...args: any[]);
  }

  export class RingGeometry extends BufferGeometry {
    constructor(...args: any[]);
  }

  export class SphereGeometry extends BufferGeometry {
    constructor(...args: any[]);
  }

  export class TorusGeometry extends BufferGeometry {
    constructor(...args: any[]);
  }

  export class TubeGeometry extends BufferGeometry {
    constructor(...args: any[]);
  }

  export const MathUtils: Record<string, any>;
  export const ACESFilmicToneMapping: any;
  export const SRGBColorSpace: any;
  export const NoColorSpace: any;
  export const HalfFloatType: number;
  export const DynamicDrawUsage: number;
  export const DoubleSide: any;
  export const FrontSide: any;
  export const BackSide: any;
  export const RepeatWrapping: any;
  export const ClampToEdgeWrapping: any;
  export const LinearFilter: any;
  export const LinearMipmapLinearFilter: any;
  export const PCFShadowMap: any;
  export const PCFSoftShadowMap: any;
  export const RGBAFormat: any;
  export const UnsignedByteType: any;
  export const AdditiveBlending: any;
  export const CustomBlending: any;
  export const SrcAlphaFactor: any;
  export const OneMinusSrcAlphaFactor: any;
  export const ZeroFactor: any;
  export const OneFactor: any;
  export const NormalBlending: any;
  export const LoopRepeat: number;
  export const LoopOnce: number;
  export const EquirectangularReflectionMapping: any;
}

declare module 'three/addons/libs/meshopt_decoder.module.js' {
  export const MeshoptDecoder: {
    ready: Promise<void>;
    supported: boolean;
    decodeGltfBufferAsync: (...args: any[]) => Promise<any>;
  };
}

declare module 'three/addons/loaders/GLTFLoader.js' {
  import type { Object3D } from 'three';
  export class GLTFLoader {
    setMeshoptDecoder(decoder: unknown): GLTFLoader;
    load(
      url: string,
      onLoad: (gltf: { scene: Object3D }) => void,
      onProgress?: (event: ProgressEvent) => void,
      onError?: (event: unknown) => void
    ): void;
    parse(
      data: ArrayBuffer | string,
      path: string,
      onLoad: (gltf: { scene: Object3D }) => void,
      onError?: (event: unknown) => void
    ): void;
  }
}

declare module 'three/addons/environments/RoomEnvironment.js' {
  import type { Scene } from 'three';
  export class RoomEnvironment extends Scene {
    constructor(...args: any[]);
  }
}

declare module 'three/addons/*' {
  export class RoomEnvironment {
    [key: string]: any;
    constructor(...args: any[]);
  }
  export class OrbitControls {
    [key: string]: any;
    constructor(...args: any[]);
  }
  const addon: any;
  export default addon;
}

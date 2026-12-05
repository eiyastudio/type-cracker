// Real-time 3D Gold Coin renderer using WebGPU (with true 3D-spinning 2D Canvas fallback)

export interface CoinInstance3D {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  scale: number;
  alpha: number;
}

export interface GemInstance3D {
  x: number;
  y: number;
  z: number;
  rx: number;
  ry: number;
  rz: number;
  scale: number;
  alpha: number;
  r: number;
  g: number;
  b: number;
}

const COIN_WGSL = /* wgsl */ `
struct Uniforms {
  resolution: vec2<f32>,
  time: f32,
  _pad: f32,
};

@group(0) @binding(0) var<uniform> uniforms: Uniforms;

struct VertexInput {
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) rimFlag: f32,
  // Instance attributes
  @location(3) instPos: vec3<f32>,   // pixel x, pixel y, depth z
  @location(4) instRot: vec3<f32>,   // rx, ry, rz
  @location(5) instMeta: vec2<f32>,  // scale (px), alpha
};

struct VertexOutput {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldNormal: vec3<f32>,
  @location(1) localPos: vec3<f32>,
  @location(2) localNormal: vec3<f32>,
  @location(3) instRot: vec3<f32>,
  @location(4) rimFlag: f32,
  @location(5) alpha: f32,
};

fn rotX(a: f32) -> mat3x3<f32> {
  let c = cos(a);
  let s = sin(a);
  return mat3x3<f32>(
    vec3<f32>(1.0, 0.0, 0.0),
    vec3<f32>(0.0, c, -s),
    vec3<f32>(0.0, s, c)
  );
}

fn rotY(a: f32) -> mat3x3<f32> {
  let c = cos(a);
  let s = sin(a);
  return mat3x3<f32>(
    vec3<f32>(c, 0.0, s),
    vec3<f32>(0.0, 1.0, 0.0),
    vec3<f32>(-s, 0.0, c)
  );
}

fn rotZ(a: f32) -> mat3x3<f32> {
  let c = cos(a);
  let s = sin(a);
  return mat3x3<f32>(
    vec3<f32>(c, -s, 0.0),
    vec3<f32>(s, c, 0.0),
    vec3<f32>(0.0, 0.0, 1.0)
  );
}

@vertex
fn vs_main(in: VertexInput) -> VertexOutput {
  var out: VertexOutput;
  let rotMat = rotZ(in.instRot.z) * rotY(in.instRot.y) * rotX(in.instRot.x);
  let rotated = rotMat * in.pos;
  let worldNorm = normalize(rotMat * in.normal);

  let scalePx = in.instMeta.x;
  let persp = 1.0 / (1.0 - rotated.z * 0.14);
  let pxX = in.instPos.x + rotated.x * scalePx * persp;
  let pxY = in.instPos.y - rotated.y * scalePx * persp;

  let ndcX = (pxX / uniforms.resolution.x) * 2.0 - 1.0;
  let ndcY = 1.0 - (pxY / uniforms.resolution.y) * 2.0;
  let ndcZ = clamp(0.5 - rotated.z * 0.12 - in.instPos.z * 0.1, 0.01, 0.99);

  out.clipPos = vec4<f32>(ndcX, ndcY, ndcZ, 1.0);
  out.worldNormal = worldNorm;
  out.localPos = in.pos;
  out.localNormal = in.normal;
  out.instRot = in.instRot;
  out.rimFlag = in.rimFlag;
  out.alpha = in.instMeta.y;
  return out;
}

// 5-pointed star SDF for embossed coin relief
fn sdStar5(pIn: vec2<f32>, r: f32, rf: f32) -> f32 {
  let k1 = vec2<f32>(0.809016994375, -0.587785252292);
  let k2 = vec2<f32>(-k1.x, k1.y);
  var p = vec2<f32>(abs(pIn.x), pIn.y);
  p = p - 2.0 * max(dot(k1, p), 0.0) * k1;
  p = p - 2.0 * max(dot(k2, p), 0.0) * k2;
  p.x = abs(p.x);
  p.y = p.y - r;
  let ba = rf * vec2<f32>(-k1.y, k1.x) - vec2<f32>(0.0, 1.0);
  let h = clamp(dot(p, ba) / dot(ba, ba), 0.0, r);
  return length(p - ba * h) * sign(p.y * ba.x - p.x * ba.y);
}

// Studio HDRI procedural environment reflection for realistic 24K gold metal
fn sampleGoldEnv(R: vec3<f32>) -> vec3<f32> {
  let up = R.y * 0.5 + 0.5;
  let sky = mix(vec3<f32>(0.42, 0.30, 0.08), vec3<f32>(0.94, 0.78, 0.34), smoothstep(0.1, 0.9, up));
  let strip1 = smoothstep(0.50, 0.90, dot(R, normalize(vec3<f32>(-0.42, 0.70, 0.58))));
  let strip2 = smoothstep(0.62, 0.95, dot(R, normalize(vec3<f32>(0.62, -0.20, 0.75))));
  let strip3 = smoothstep(0.70, 0.96, dot(R, normalize(vec3<f32>(0.0, 0.45, 0.89))));
  let rimBand = smoothstep(0.45, 0.86, abs(R.x * 0.7 + R.y * 0.5));
  return sky + vec3<f32>(1.0, 0.96, 0.78) * (strip1 * 1.15 + strip2 * 0.85 + strip3 * 0.55 + rimBand * 0.22);
}

// Heightfield for crisp embossed coin bump map (beveled rim, beaded ring, 3D faceted star)
fn coinHeight(p: vec2<f32>) -> f32 {
  let r = length(p);
  let angle = atan2(p.y, p.x);

  // Outer raised beveled rim
  let outerRim = smoothstep(0.72, 0.80, r) * (1.0 - smoothstep(0.94, 0.99, r)) * 0.95;

  // Beaded inner ring (24 small pearls around r = 0.65)
  let beadRing = exp(-pow((r - 0.65) * 24.0, 2.0)) * (0.5 + 0.5 * cos(angle * 24.0)) * 0.55;

  // 3D beveled 5-pointed star relief in the center (sloped facets catch light across the whole star)
  let starDist = sdStar5(p, 0.46, 0.46);
  let starBevel = clamp(-starDist * 6.5, 0.0, 1.0) * 0.95;

  // Subtle concentric lathe rings in the recessed field
  let grain = sin(r * 140.0) * 0.035 * (1.0 - outerRim);

  return outerRim + beadRing + starBevel + grain;
}

@fragment
fn fs_main(in: VertexOutput) -> @location(0) vec4<f32> {
  let rotMat = rotZ(in.instRot.z) * rotY(in.instRot.y) * rotX(in.instRot.x);
  let p2 = in.localPos.xy;
  let r = length(p2);
  let angle = atan2(p2.y, p2.x);

  var localN = normalize(in.localNormal);
  if (in.rimFlag > 0.5) {
    // Deep reeded edge grooves along coin side
    let tangent = vec3<f32>(-in.localNormal.y, in.localNormal.x, 0.0);
    let groove = cos(angle * 48.0) * 0.55;
    localN = normalize(localN + tangent * groove);
  } else {
    // Finite-difference gradient bump map in coin local space
    let eps = 0.015;
    let dhdx = (coinHeight(p2 + vec2<f32>(eps, 0.0)) - coinHeight(p2 - vec2<f32>(eps, 0.0))) / (2.0 * eps);
    let dhdy = (coinHeight(p2 + vec2<f32>(0.0, eps)) - coinHeight(p2 - vec2<f32>(0.0, eps))) / (2.0 * eps);
    let bumpStrength = 0.28;
    let faceSign = select(-1.0, 1.0, in.localNormal.z >= 0.0);
    localN = normalize(vec3<f32>(-dhdx * bumpStrength, -dhdy * bumpStrength, faceSign));
  }

  // Transform bumped local normal into world space!
  let N = normalize(rotMat * localN);
  let V = vec3<f32>(0.0, 0.0, 1.0);
  let R = reflect(-V, N);

  var goldAlbedo = vec3<f32>(1.0, 0.85, 0.30);
  if (in.rimFlag > 0.5) {
    let ridgeShade = 0.82 + 0.18 * sin(angle * 48.0);
    goldAlbedo *= ridgeShade;
  } else {
    let h = coinHeight(p2);
    // Bright 24K gold field vs luminous polished raised relief
    goldAlbedo = mix(vec3<f32>(0.95, 0.76, 0.20), vec3<f32>(1.0, 0.91, 0.46), clamp(h, 0.0, 1.0));
  }

  let env = sampleGoldEnv(R);
  let NdotV = max(dot(N, V), 0.0);
  let fresnel = goldAlbedo + (vec3<f32>(1.0) - goldAlbedo) * pow(1.0 - NdotV, 5.0);

  let L1 = normalize(vec3<f32>(-0.45, 0.65, 0.85));
  let diff = max(dot(N, L1), 0.0);
  let H1 = normalize(L1 + V);
  let specSharp = pow(max(dot(N, H1), 0.0), 64.0);

  let metallicColor =
    goldAlbedo * (0.28 + diff * 0.35) +
    env * fresnel * 0.85 +
    vec3<f32>(1.0, 0.98, 0.85) * specSharp * 1.1;
  let color = clamp(metallicColor, vec3<f32>(0.0), vec3<f32>(1.0));
  return vec4<f32>(color * in.alpha, in.alpha);
}
`;

const GEM_WGSL = /* wgsl */ `
struct Uniforms {
  resolution: vec2<f32>,
  time: f32,
  _pad: f32,
};

@group(0) @binding(0) var<uniform> uniforms: Uniforms;

struct GemVertexIn {
  @location(0) pos: vec3<f32>,
  @location(1) normal: vec3<f32>,
  // Instance attributes
  @location(2) instPos: vec3<f32>,   // px x, px y, depth z
  @location(3) instRot: vec3<f32>,   // rx, ry, rz
  @location(4) instMeta: vec2<f32>,  // scale (px), alpha
  @location(5) instColor: vec3<f32>, // base RGB
};

struct GemVertexOut {
  @builtin(position) clipPos: vec4<f32>,
  @location(0) worldNormal: vec3<f32>,
  @location(1) color: vec3<f32>,
  @location(2) alpha: f32,
};

fn rotX(a: f32) -> mat3x3<f32> {
  let c = cos(a);
  let s = sin(a);
  return mat3x3<f32>(vec3<f32>(1.0,0.0,0.0), vec3<f32>(0.0,c,-s), vec3<f32>(0.0,s,c));
}
fn rotY(a: f32) -> mat3x3<f32> {
  let c = cos(a);
  let s = sin(a);
  return mat3x3<f32>(vec3<f32>(c,0.0,s), vec3<f32>(0.0,1.0,0.0), vec3<f32>(-s,0.0,c));
}
fn rotZ(a: f32) -> mat3x3<f32> {
  let c = cos(a);
  let s = sin(a);
  return mat3x3<f32>(vec3<f32>(c,-s,0.0), vec3<f32>(s,c,0.0), vec3<f32>(0.0,0.0,1.0));
}

@vertex
fn vs_gem(in: GemVertexIn) -> GemVertexOut {
  var out: GemVertexOut;
  let rotMat = rotZ(in.instRot.z) * rotY(in.instRot.y) * rotX(in.instRot.x);
  let rotated = rotMat * in.pos;
  let worldNorm = normalize(rotMat * in.normal);

  let scalePx = in.instMeta.x;
  let persp = 1.0 / (1.0 - rotated.z * 0.34);
  let pxX = in.instPos.x + rotated.x * scalePx * persp;
  let pxY = in.instPos.y - rotated.y * scalePx * persp;

  let ndcX = (pxX / uniforms.resolution.x) * 2.0 - 1.0;
  let ndcY = 1.0 - (pxY / uniforms.resolution.y) * 2.0;
  let ndcZ = clamp(0.48 - rotated.z * 0.14 - in.instPos.z * 0.1, 0.01, 0.99);

  out.clipPos = vec4<f32>(ndcX, ndcY, ndcZ, 1.0);
  out.worldNormal = worldNorm;
  out.color = in.instColor;
  out.alpha = in.instMeta.y;
  return out;
}

@fragment
fn fs_gem(in: GemVertexOut) -> @location(0) vec4<f32> {
  let N = normalize(in.worldNormal);
  let V = vec3<f32>(0.0, 0.0, 1.0);
  let R = reflect(-V, N);

  let L1 = normalize(vec3<f32>(-0.55, 0.78, 0.75));
  let L2 = normalize(vec3<f32>(0.8, -0.45, 0.45));
  let H1 = normalize(L1 + V);
  let H2 = normalize(L2 + V);

  let NdotV = max(dot(N, V), 0.0);
  let diff1 = max(dot(N, L1), 0.0);
  let diff2 = max(dot(N, L2), 0.0);

  // Dual sharp diamond specular highlights + intense glowing inner core
  let specSharp = pow(max(dot(N, H1), 0.0), 110.0) * 2.8 + pow(max(dot(N, H2), 0.0), 70.0) * 1.6;
  let specBroad = pow(max(dot(N, H1), 0.0), 16.0) * 0.65;
  let fresnel = pow(1.0 - NdotV, 1.8);

  // Internal crystal luminescence (bright glowing heart + vibrant faceted edges)
  let coreEmission = mix(in.color, vec3<f32>(1.0), 0.42) * (0.55 + pow(NdotV, 1.5) * 0.75);
  let facetContrast = in.color * (0.28 + diff1 * 1.15 + diff2 * 0.55);

  let prism = vec3<f32>(
    0.5 + 0.5 * sin(R.x * 8.0 + uniforms.time * 3.2),
    0.5 + 0.5 * sin(R.y * 8.0 + uniforms.time * 3.2 + 2.1),
    0.5 + 0.5 * sin(R.z * 8.0 + uniforms.time * 3.2 + 4.2)
  );

  let edgeGlow = mix(in.color, prism, 0.55) * fresnel * 1.65;
  let sparkle = vec3<f32>(1.0, 0.99, 0.95) * (specSharp + specBroad);

  let finalCol = clamp(coreEmission * 0.55 + facetContrast + edgeGlow + sparkle, vec3<f32>(0.0), vec3<f32>(1.0));
  return vec4<f32>(finalCol * in.alpha, in.alpha);
}
`;

function buildCoinGeometry(): { vertices: Float32Array; vertexCount: number } {
  const segments = 32;
  const halfThick = 0.065;
  const data: number[] = [];

  const pushVert = (
    x: number,
    y: number,
    z: number,
    nx: number,
    ny: number,
    nz: number,
    rimFlag: number
  ) => {
    data.push(x, y, z, nx, ny, nz, rimFlag);
  };

  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const x0 = Math.cos(a0);
    const y0 = Math.sin(a0);
    const x1 = Math.cos(a1);
    const y1 = Math.sin(a1);

    // Front face (+Z)
    pushVert(0, 0, halfThick, 0, 0, 1, 0);
    pushVert(x0, y0, halfThick, 0, 0, 1, 0);
    pushVert(x1, y1, halfThick, 0, 0, 1, 0);

    // Back face (-Z)
    pushVert(0, 0, -halfThick, 0, 0, -1, 0);
    pushVert(x1, y1, -halfThick, 0, 0, -1, 0);
    pushVert(x0, y0, -halfThick, 0, 0, -1, 0);

    // Thick rim (2 triangles)
    pushVert(x0, y0, halfThick, x0, y0, 0, 1);
    pushVert(x0, y0, -halfThick, x0, y0, 0, 1);
    pushVert(x1, y1, halfThick, x1, y1, 0, 1);

    pushVert(x1, y1, halfThick, x1, y1, 0, 1);
    pushVert(x0, y0, -halfThick, x0, y0, 0, 1);
    pushVert(x1, y1, -halfThick, x1, y1, 0, 1);
  }

  return {
    vertices: new Float32Array(data),
    vertexCount: data.length / 7,
  };
}

// Build a faceted 3D brilliant-cut diamond / gem mesh with crisp flat facet normals
function buildGemGeometry(): { vertices: Float32Array; vertexCount: number } {
  const segments = 10;
  const tableR = 0.52;
  const crownY = 0.36;
  const girdleR = 0.92;
  const girdleY = 0.08;
  const culetY = -0.92;
  const data: number[] = [];

  const pushTri = (
    ax: number, ay: number, az: number,
    bx: number, by: number, bz: number,
    cx: number, cy: number, cz: number
  ) => {
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len; ny /= len; nz /= len;
    // Ensure outward normal
    const mx = (ax + bx + cx) / 3;
    const my = (ay + by + cy) / 3;
    const mz = (az + bz + cz) / 3;
    if (nx * mx + ny * my + nz * mz < 0) {
      nx = -nx; ny = -ny; nz = -nz;
    }
    data.push(ax, ay, az, nx, ny, nz);
    data.push(bx, by, bz, nx, ny, nz);
    data.push(cx, cy, cz, nx, ny, nz);
  };

  for (let i = 0; i < segments; i++) {
    const a0 = (i / segments) * Math.PI * 2;
    const a1 = ((i + 1) / segments) * Math.PI * 2;
    const tx0 = Math.cos(a0) * tableR, tz0 = Math.sin(a0) * tableR;
    const tx1 = Math.cos(a1) * tableR, tz1 = Math.sin(a1) * tableR;
    const gx0 = Math.cos(a0) * girdleR, gz0 = Math.sin(a0) * girdleR;
    const gx1 = Math.cos(a1) * girdleR, gz1 = Math.sin(a1) * girdleR;

    // Top table facet
    pushTri(0, crownY, 0, tx0, crownY, tz0, tx1, crownY, tz1);
    // Crown bezel facets
    pushTri(tx0, crownY, tz0, gx0, girdleY, gz0, gx1, girdleY, gz1);
    pushTri(tx0, crownY, tz0, gx1, girdleY, gz1, tx1, crownY, tz1);
    // Pavilion facets down to bottom tip
    pushTri(gx0, girdleY, gz0, 0, culetY, 0, gx1, girdleY, gz1);
  }

  return {
    vertices: new Float32Array(data),
    vertexCount: data.length / 6,
  };
}

/* eslint-disable @typescript-eslint/no-explicit-any */
export class WebGpuCoinRenderer {
  private canvas: HTMLCanvasElement;
  private device: any = null;
  private context: any = null;
  private pipeline: any = null;
  private uniformBuffer: any = null;
  private uniformBindGroup: any = null;
  private vertexBuffer: any = null;
  private instanceBuffer: any = null;
  private gemPipeline: any = null;
  private gemVertexBuffer: any = null;
  private gemInstanceBuffer: any = null;
  private gemVertexCount = 0;
  private gemBindGroup: any = null;
  private depthTexture: any = null;
  private depthWidth = 0;
  private depthHeight = 0;
  private vertexCount = 0;
  private maxInstances = 128;
  private format = 'bgra8unorm';
  private ready = false;
  private useFallback = false;
  private fallback2d: CanvasRenderingContext2D | null = null;
  private destroyed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
  }

  private enableFallback(): void {
    if (this.useFallback) return;
    this.useFallback = true;
    this.fallback2d = this.canvas.getContext('2d');
  }

  public async init(): Promise<void> {
    const gpu = (navigator as any).gpu;
    if (!gpu) {
      this.enableFallback();
      return;
    }

    try {
      const adapter = await gpu.requestAdapter();
      if (!adapter || this.destroyed) {
        this.enableFallback();
        return;
      }

      this.device = await adapter.requestDevice();
      if (this.destroyed) return;

      this.context = this.canvas.getContext('webgpu');
      if (!this.context) {
        this.enableFallback();
        return;
      }

      this.format = gpu.getPreferredCanvasFormat();
      this.context.configure({
        device: this.device,
        format: this.format,
        alphaMode: 'premultiplied',
      });

      const { vertices, vertexCount } = buildCoinGeometry();
      this.vertexCount = vertexCount;

      this.vertexBuffer = this.device.createBuffer({
        size: vertices.byteLength,
        usage: 0x0020 | 0x0008, // VERTEX | COPY_DST
        mappedAtCreation: true,
      });
      new Float32Array(this.vertexBuffer.getMappedRange()).set(vertices);
      this.vertexBuffer.unmap();

      this.instanceBuffer = this.device.createBuffer({
        size: this.maxInstances * 8 * 4,
        usage: 0x0020 | 0x0008,
      });

      this.uniformBuffer = this.device.createBuffer({
        size: 16,
        usage: 0x0040 | 0x0008,
      });

      const shaderModule = this.device.createShaderModule({ code: COIN_WGSL });

      this.pipeline = this.device.createRenderPipeline({
        layout: 'auto',
        vertex: {
          module: shaderModule,
          entryPoint: 'vs_main',
          buffers: [
            {
              arrayStride: 7 * 4,
              stepMode: 'vertex',
              attributes: [
                { shaderLocation: 0, offset: 0, format: 'float32x3' },
                { shaderLocation: 1, offset: 3 * 4, format: 'float32x3' },
                { shaderLocation: 2, offset: 6 * 4, format: 'float32' },
              ],
            },
            {
              arrayStride: 8 * 4,
              stepMode: 'instance',
              attributes: [
                { shaderLocation: 3, offset: 0, format: 'float32x3' },
                { shaderLocation: 4, offset: 3 * 4, format: 'float32x3' },
                { shaderLocation: 5, offset: 6 * 4, format: 'float32x2' },
              ],
            },
          ],
        },
        fragment: {
          module: shaderModule,
          entryPoint: 'fs_main',
          targets: [
            {
              format: this.format,
              blend: {
                color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
                alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
              },
            },
          ],
        },
        primitive: {
          topology: 'triangle-list',
          cullMode: 'none',
        },
        depthStencil: {
          depthWriteEnabled: true,
          depthCompare: 'less',
          format: 'depth24plus',
        },
      });

      this.uniformBindGroup = this.device.createBindGroup({
        layout: this.pipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer: this.uniformBuffer } }],
      });

      // Gem pipeline setup
      const gemGeo = buildGemGeometry();
      this.gemVertexCount = gemGeo.vertexCount;
      this.gemVertexBuffer = this.device.createBuffer({
        size: gemGeo.vertices.byteLength,
        usage: 0x0020 | 0x0008,
        mappedAtCreation: true,
      });
      new Float32Array(this.gemVertexBuffer.getMappedRange()).set(gemGeo.vertices);
      this.gemVertexBuffer.unmap();

      // 11 floats per gem instance: pos(3), rot(3), meta(2), color(3)
      this.gemInstanceBuffer = this.device.createBuffer({
        size: 64 * 11 * 4,
        usage: 0x0020 | 0x0008,
      });

      const gemShaderModule = this.device.createShaderModule({ code: GEM_WGSL });
      this.gemPipeline = this.device.createRenderPipeline({
        layout: 'auto',
        vertex: {
          module: gemShaderModule,
          entryPoint: 'vs_gem',
          buffers: [
            {
              arrayStride: 6 * 4,
              stepMode: 'vertex',
              attributes: [
                { shaderLocation: 0, offset: 0, format: 'float32x3' },
                { shaderLocation: 1, offset: 3 * 4, format: 'float32x3' },
              ],
            },
            {
              arrayStride: 11 * 4,
              stepMode: 'instance',
              attributes: [
                { shaderLocation: 2, offset: 0, format: 'float32x3' },
                { shaderLocation: 3, offset: 3 * 4, format: 'float32x3' },
                { shaderLocation: 4, offset: 6 * 4, format: 'float32x2' },
                { shaderLocation: 5, offset: 8 * 4, format: 'float32x3' },
              ],
            },
          ],
        },
        fragment: {
          module: gemShaderModule,
          entryPoint: 'fs_gem',
          targets: [
            {
              format: this.format,
              blend: {
                color: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
                alpha: { srcFactor: 'one', dstFactor: 'one-minus-src-alpha', operation: 'add' },
              },
            },
          ],
        },
        primitive: { topology: 'triangle-list', cullMode: 'none' },
        depthStencil: { depthWriteEnabled: true, depthCompare: 'less', format: 'depth24plus' },
      });

      this.gemBindGroup = this.device.createBindGroup({
        layout: this.gemPipeline.getBindGroupLayout(0),
        entries: [{ binding: 0, resource: { buffer: this.uniformBuffer } }],
      });

      this.ready = true;
    } catch {
      this.enableFallback();
    }
  }

  public render(
    instances: CoinInstance3D[],
    gemInstances: GemInstance3D[],
    timeSec: number
  ): void {
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const height = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    if (this.useFallback) {
      this.renderFallback2D(instances, gemInstances, dpr);
      return;
    }

    if (!this.ready) return;

    if (!this.depthTexture || this.depthWidth !== width || this.depthHeight !== height) {
      this.depthTexture?.destroy();
      this.depthTexture = this.device.createTexture({
        size: [width, height],
        format: 'depth24plus',
        usage: 0x0010, // RENDER_ATTACHMENT
      });
      this.depthWidth = width;
      this.depthHeight = height;
    }

    const count = Math.min(instances.length, this.maxInstances);
    const gemCount = Math.min(gemInstances.length, 64);

    const uniformData = new Float32Array([this.canvas.clientWidth, this.canvas.clientHeight, timeSec, 0]);
    this.device.queue.writeBuffer(this.uniformBuffer, 0, uniformData);

    if (count > 0) {
      const instData = new Float32Array(count * 8);
      for (let i = 0; i < count; i++) {
        const c = instances[i];
        const o = i * 8;
        instData[o] = c.x;
        instData[o + 1] = c.y;
        instData[o + 2] = c.z;
        instData[o + 3] = c.rx;
        instData[o + 4] = c.ry;
        instData[o + 5] = c.rz;
        instData[o + 6] = c.scale;
        instData[o + 7] = c.alpha;
      }
      this.device.queue.writeBuffer(this.instanceBuffer, 0, instData);
    }

    if (gemCount > 0) {
      const gemData = new Float32Array(gemCount * 11);
      for (let i = 0; i < gemCount; i++) {
        const g = gemInstances[i];
        const o = i * 11;
        gemData[o] = g.x;
        gemData[o + 1] = g.y;
        gemData[o + 2] = g.z;
        gemData[o + 3] = g.rx;
        gemData[o + 4] = g.ry;
        gemData[o + 5] = g.rz;
        gemData[o + 6] = g.scale;
        gemData[o + 7] = g.alpha;
        gemData[o + 8] = g.r;
        gemData[o + 9] = g.g;
        gemData[o + 10] = g.b;
      }
      this.device.queue.writeBuffer(this.gemInstanceBuffer, 0, gemData);
    }

    const encoder = this.device.createCommandEncoder();
    const view = this.context.getCurrentTexture().createView();
    const pass = encoder.beginRenderPass({
      colorAttachments: [
        {
          view,
          clearValue: { r: 0, g: 0, b: 0, a: 0 },
          loadOp: 'clear',
          storeOp: 'store',
        },
      ],
      depthStencilAttachment: {
        view: this.depthTexture.createView(),
        depthClearValue: 1.0,
        depthLoadOp: 'clear',
        depthStoreOp: 'store',
      },
    });

    if (count > 0) {
      pass.setPipeline(this.pipeline);
      pass.setBindGroup(0, this.uniformBindGroup);
      pass.setVertexBuffer(0, this.vertexBuffer);
      pass.setVertexBuffer(1, this.instanceBuffer);
      pass.draw(this.vertexCount, count, 0, 0);
    }

    if (gemCount > 0 && this.gemPipeline) {
      pass.setPipeline(this.gemPipeline);
      pass.setBindGroup(0, this.gemBindGroup);
      pass.setVertexBuffer(0, this.gemVertexBuffer);
      pass.setVertexBuffer(1, this.gemInstanceBuffer);
      pass.draw(this.gemVertexCount, gemCount, 0, 0);
    }

    pass.end();
    this.device.queue.submit([encoder.finish()]);
  }

  // True 3D-extruded spinning gold coin & gem fallback when WebGPU is unavailable
  private renderFallback2D(
    instances: CoinInstance3D[],
    gemInstances: GemInstance3D[],
    dpr: number
  ): void {
    const ctx = this.fallback2d;
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);

    for (const g of gemInstances) {
      ctx.save();
      ctx.globalAlpha = g.alpha;
      ctx.translate(g.x, g.y);
      const s = g.scale;

      // Luminous outer aura glow around the 3D gem
      const rBase = Math.round(g.r * 255);
      const gBase = Math.round(g.g * 255);
      const bBase = Math.round(g.b * 255);
      const aura = ctx.createRadialGradient(0, 0, s * 0.15, 0, 0, s * 1.45);
      aura.addColorStop(0, `rgba(255, 255, 255, 0.65)`);
      aura.addColorStop(0.45, `rgba(${rBase}, ${gBase}, ${bBase}, 0.55)`);
      aura.addColorStop(1, `rgba(${rBase}, ${gBase}, ${bBase}, 0)`);
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, s * 1.45, 0, Math.PI * 2);
      ctx.fill();

      ctx.shadowColor = `rgb(${rBase}, ${gBase}, ${bBase})`;
      ctx.shadowBlur = 18;

      // True 3D projected faceted octagon diamond in 2D fallback
      const segs = 8;
      const cosX = Math.cos(g.rx), sinX = Math.sin(g.rx);
      const cosY = Math.cos(g.ry), sinY = Math.sin(g.ry);
      const proj = (x: number, y: number, z: number): [number, number, number] => {
        const x1 = x * cosY + z * sinY;
        const z1 = -x * sinY + z * cosY;
        const y2 = y * cosX - z1 * sinX;
        const z2 = y * sinX + z1 * cosX;
        const persp = 1 / (1 - z2 * 0.34);
        return [x1 * s * persp, -y2 * s * persp, z2];
      };

      const tris: { pts: [number, number, number][]; shade: number; zAvg: number }[] = [];
      const addTri = (a: [number, number, number], b: [number, number, number], c: [number, number, number]) => {
        const ux = b[0] - a[0], uy = b[1] - a[1];
        const vx = c[0] - a[0], vy = c[1] - a[1];
        // Backface cull in screen space
        if (ux * vy - uy * vx <= 0) return;
        const zAvg = (a[2] + b[2] + c[2]) / 3;
        const nx = (a[0] + b[0] + c[0]) / (3 * s);
        const ny = (a[1] + b[1] + c[1]) / (3 * s);
        const shade = Math.max(0.22, Math.min(1.35, 0.65 - nx * 0.45 - ny * 0.45));
        tris.push({ pts: [a, b, c], shade, zAvg });
      };

      const topC = proj(0, 0.38, 0);
      const botC = proj(0, -0.92, 0);
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        const t0 = proj(Math.cos(a0) * 0.52, 0.38, Math.sin(a0) * 0.52);
        const t1 = proj(Math.cos(a1) * 0.52, 0.38, Math.sin(a1) * 0.52);
        const g0 = proj(Math.cos(a0) * 0.92, 0.08, Math.sin(a0) * 0.92);
        const g1 = proj(Math.cos(a1) * 0.92, 0.08, Math.sin(a1) * 0.92);
        addTri(topC, t1, t0);
        addTri(t0, t1, g1);
        addTri(t0, g1, g0);
        addTri(g0, g1, botC);
      }
      tris.sort((a, b) => a.zAvg - b.zAvg);
      for (const tri of tris) {
        const rr = Math.min(255, Math.round(g.r * 255 * tri.shade + (tri.shade > 1.1 ? 65 : 0)));
        const gg = Math.min(255, Math.round(g.g * 255 * tri.shade + (tri.shade > 1.1 ? 65 : 0)));
        const bb = Math.min(255, Math.round(g.b * 255 * tri.shade + (tri.shade > 1.1 ? 65 : 0)));
        ctx.fillStyle = `rgb(${rr},${gg},${bb})`;
        ctx.beginPath();
        ctx.moveTo(tri.pts[0][0], tri.pts[0][1]);
        ctx.lineTo(tri.pts[1][0], tri.pts[1][1]);
        ctx.lineTo(tri.pts[2][0], tri.pts[2][1]);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    for (const c of instances) {
      ctx.save();
      ctx.globalAlpha = c.alpha;
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rz * 0.35);

      const r = c.scale;
      const cosY = Math.cos(c.ry);
      const sinY = Math.sin(c.ry);
      const rxWidth = Math.max(1.5, Math.abs(cosY) * r);
      const thickness = Math.abs(sinY) * r * 0.14;
      const edgeDir = cosY >= 0 ? -1 : 1;

      // Extruded metallic 3D edge thickness
      if (thickness > 0.4) {
        const edgeGrad = ctx.createLinearGradient(0, -r, 0, r);
        edgeGrad.addColorStop(0, '#facc15');
        edgeGrad.addColorStop(0.3, '#fef9c3');
        edgeGrad.addColorStop(0.7, '#eab308');
        edgeGrad.addColorStop(1, '#ca8a04');
        ctx.fillStyle = edgeGrad;
        ctx.beginPath();
        ctx.ellipse(edgeDir * thickness, 0, rxWidth, r, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(edgeDir < 0 ? edgeDir * thickness : 0, -r, thickness, r * 2);
      }

      // Metallic face without cartoon outline, with moving specular reflection band
      const specOffset = Math.sin(c.ry * 2.0) * 0.35;
      const faceGrad = ctx.createLinearGradient(-rxWidth, -r, rxWidth, r);
      faceGrad.addColorStop(0, '#ca8a04');
      faceGrad.addColorStop(Math.max(0.05, Math.min(0.45, 0.25 + specOffset)), '#facc15');
      faceGrad.addColorStop(Math.max(0.1, Math.min(0.85, 0.48 + specOffset)), '#fffbeb');
      faceGrad.addColorStop(Math.max(0.55, Math.min(0.95, 0.65 + specOffset)), '#eab308');
      faceGrad.addColorStop(1, '#a16207');
      ctx.fillStyle = faceGrad;
      ctx.beginPath();
      ctx.ellipse(0, 0, rxWidth, r, 0, 0, Math.PI * 2);
      ctx.fill();

      // Embossed inner rim & star highlight when facing camera
      if (rxWidth > r * 0.22) {
        ctx.strokeStyle = 'rgba(255, 248, 200, 0.45)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, rxWidth * 0.8, r * 0.8, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.fillStyle = 'rgba(255, 248, 210, 0.72)';
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const ang = (i * Math.PI) / 5 - Math.PI / 2;
          const rad = i % 2 === 0 ? r * 0.42 : r * 0.19;
          const sx = Math.cos(ang) * rad * (rxWidth / r);
          const sy = Math.sin(ang) * rad;
          if (i === 0) ctx.moveTo(sx, sy);
          else ctx.lineTo(sx, sy);
        }
        ctx.closePath();
        ctx.fill();
      }

      ctx.restore();
    }
  }

  public destroy(): void {
    this.destroyed = true;
    try {
      this.vertexBuffer?.destroy();
      this.instanceBuffer?.destroy();
      this.gemVertexBuffer?.destroy();
      this.gemInstanceBuffer?.destroy();
      this.uniformBuffer?.destroy();
      this.depthTexture?.destroy();
    } catch {
      // ignore
    }
  }
}

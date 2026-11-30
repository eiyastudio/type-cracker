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
  @location(2) rimFlag: f32,
  @location(3) alpha: f32,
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

@fragment
fn fs_main(in: VertexOutput) -> @location(0) vec4<f32> {
  var N = normalize(in.worldNormal);
  let V = vec3<f32>(0.0, 0.0, 1.0);
  let r = length(in.localPos.xy);

  var goldBase = vec3<f32>(0.98, 0.74, 0.12);
  if (in.rimFlag > 0.5) {
    let angle = atan2(in.localPos.y, in.localPos.x);
    let ridge = 0.75 + 0.25 * sin(angle * 40.0);
    goldBase = vec3<f32>(0.84, 0.52, 0.06) * ridge;
  } else {
    // Embossed outer ring and central star
    let starDist = sdStar5(in.localPos.xy, 0.44, 0.45);
    if (r > 0.78 || starDist < 0.0) {
      goldBase = vec3<f32>(1.0, 0.85, 0.26);
    } else if (r > 0.72 || abs(starDist) < 0.04) {
      goldBase = vec3<f32>(0.72, 0.45, 0.06);
    }
  }

  let L1 = normalize(vec3<f32>(-0.55, 0.65, 0.85));
  let L2 = normalize(vec3<f32>(0.7, -0.35, 0.55));
  let H1 = normalize(L1 + V);
  let H2 = normalize(L2 + V);

  let diff1 = max(dot(N, L1), 0.0);
  let diff2 = max(dot(N, L2), 0.0);
  let spec1 = pow(max(dot(N, H1), 0.0), 36.0);
  let spec2 = pow(max(dot(N, H2), 0.0), 22.0);
  let fresnel = pow(1.0 - max(dot(N, V), 0.0), 2.5);

  let ambient = goldBase * 0.36;
  let diffuse = goldBase * (diff1 * 0.75 + diff2 * 0.30);
  let specular = vec3<f32>(1.0, 0.98, 0.82) * (spec1 * 1.25 + spec2 * 0.5);
  let rimLight = vec3<f32>(1.0, 0.86, 0.38) * fresnel * 0.45;

  let color = clamp(ambient + diffuse + specular + rimLight, vec3<f32>(0.0), vec3<f32>(1.0));
  return vec4<f32>(color * in.alpha, in.alpha);
}
`;

function buildCoinGeometry(): { vertices: Float32Array; vertexCount: number } {
  const segments = 32;
  const halfThick = 0.18;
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

      this.ready = true;
    } catch {
      this.enableFallback();
    }
  }

  public render(instances: CoinInstance3D[], timeSec: number): void {
    const dpr = window.devicePixelRatio || 1;
    const width = Math.max(1, Math.floor(this.canvas.clientWidth * dpr));
    const height = Math.max(1, Math.floor(this.canvas.clientHeight * dpr));
    if (this.canvas.width !== width || this.canvas.height !== height) {
      this.canvas.width = width;
      this.canvas.height = height;
    }

    if (this.useFallback) {
      this.renderFallback2D(instances, dpr);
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

    pass.end();
    this.device.queue.submit([encoder.finish()]);
  }

  // True 3D-extruded spinning gold coin fallback when WebGPU is unavailable
  private renderFallback2D(instances: CoinInstance3D[], dpr: number): void {
    const ctx = this.fallback2d;
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);

    for (const c of instances) {
      ctx.save();
      ctx.globalAlpha = c.alpha;
      ctx.translate(c.x, c.y);
      ctx.rotate(c.rz * 0.35);

      const r = c.scale;
      const cosY = Math.cos(c.ry);
      const sinY = Math.sin(c.ry);
      const rxWidth = Math.max(2.2, Math.abs(cosY) * r);
      const thickness = Math.abs(sinY) * r * 0.42;
      const edgeDir = cosY >= 0 ? -1 : 1;

      // Extruded metallic 3D edge thickness
      if (thickness > 0.6) {
        const edgeGrad = ctx.createLinearGradient(0, -r, 0, r);
        edgeGrad.addColorStop(0, '#f59f00');
        edgeGrad.addColorStop(0.3, '#fff3bf');
        edgeGrad.addColorStop(0.7, '#b45309');
        edgeGrad.addColorStop(1, '#78350f');
        ctx.fillStyle = edgeGrad;
        ctx.beginPath();
        ctx.ellipse(edgeDir * thickness, 0, rxWidth, r, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillRect(edgeDir < 0 ? edgeDir * thickness : 0, -r, thickness, r * 2);
      }

      // Coin face
      const faceGrad = ctx.createLinearGradient(-rxWidth, -r, rxWidth, r);
      faceGrad.addColorStop(0, '#fff7ae');
      faceGrad.addColorStop(0.45, '#ffd43b');
      faceGrad.addColorStop(1, '#d97706');
      ctx.fillStyle = faceGrad;
      ctx.strokeStyle = '#92400e';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(0, 0, rxWidth, r, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Inner rim & star when facing camera
      if (rxWidth > r * 0.25) {
        ctx.strokeStyle = 'rgba(180, 83, 9, 0.7)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.ellipse(0, 0, rxWidth * 0.78, r * 0.78, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Star emblem
        ctx.fillStyle = '#fff3bf';
        ctx.beginPath();
        for (let i = 0; i < 10; i++) {
          const ang = (i * Math.PI) / 5 - Math.PI / 2;
          const rad = i % 2 === 0 ? r * 0.44 : r * 0.2;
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
      this.uniformBuffer?.destroy();
      this.depthTexture?.destroy();
    } catch {
      // ignore
    }
  }
}

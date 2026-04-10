/// <reference types="@webgpu/types" />
import "./style.css";
import shaderCode from "./shader.wgsl?raw";
import { Camera } from "./camera";
import { mat4 } from "./math";
import { loadOBJ } from "./objLoader";

// 1. Configuración de Modelos (Punto 2)
const modelConfigs = {
  teapot: {
    url: "/models/teapot.obj",
    center: [0.217, 1.575, 0],
    cameraDist: 10.0
  },
  beacon: {
    url: "/models/KAUST_Beacon.obj",
    center: [125, 125, 125],
    cameraDist: 600.0
  }
};

let currentConfig = modelConfigs.teapot;

// 2. Estado Global
let fov = 60;
const minFov = 10;
const maxFov = 100;
let cameraZ = currentConfig.cameraDist; 
let shadingMode = 0; 
let isDragging = false;
let lastX = 0;
let lastY = 0;
let arcballRotX = 0;
let arcballRotY = 0;

const keys = new Set<string>();
const modelState = { tx: 0, ty: 0, tz: 0, s: 1 };

// 3. Inicialización WebGPU
if (!navigator.gpu) throw new Error("WebGPU not supported");
const canvas = document.querySelector("#gfx-main") as HTMLCanvasElement;
const adapter = await navigator.gpu.requestAdapter();
const device = await adapter.requestDevice()!;
const context = canvas.getContext("webgpu") as unknown as GPUCanvasContext;
const format = navigator.gpu.getPreferredCanvasFormat();

let depthTexture: GPUTexture;
let normalTexture: GPUTexture;
let vertexBuffer: GPUBuffer;
let vertexCount: number = 0;

function resize() {
  canvas.width = Math.max(1, Math.floor(window.innerWidth * devicePixelRatio));
  canvas.height = Math.max(1, Math.floor(window.innerHeight * devicePixelRatio));
  context.configure({ device, format, alphaMode: "premultiplied" });

  depthTexture?.destroy();
  depthTexture = device.createTexture({
    size: [canvas.width, canvas.height],
    format: "depth24plus",
    usage: GPUTextureUsage.RENDER_ATTACHMENT
  });

  normalTexture?.destroy();
  normalTexture = device.createTexture({
    size: [canvas.width, canvas.height],
    format: "rgba8unorm",
    usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING
  });
}
window.addEventListener("resize", resize);
resize();

// 4. Función de Carga de Modelo
async function loadModel(config: typeof modelConfigs.teapot) {
  currentConfig = config;
  const mesh = await loadOBJ(config.url);
  
  if (!mesh.positions || mesh.positions.length === 0) {
    console.error("La malla no cargó posiciones:", mesh);
    return;
  }

  const vertexData = new Float32Array(mesh.positions.length + mesh.normals.length);
  for (let i = 0, j = 0; i < mesh.positions.length; i += 3) {
    vertexData[j++] = mesh.positions[i];
    vertexData[j++] = mesh.positions[i + 1];
    vertexData[j++] = mesh.positions[i + 2];
    vertexData[j++] = mesh.normals[i];
    vertexData[j++] = mesh.normals[i + 1];
    vertexData[j++] = mesh.normals[i + 2];
  }

  vertexCount = vertexData.length / 6; 
  console.log(`Modelo cargado: ${config.url}, Vértices: ${vertexCount}`);

  if (vertexBuffer) vertexBuffer.destroy();
  vertexBuffer = device.createBuffer({
    size: vertexData.byteLength,
    usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST,
  });
  device.queue.writeBuffer(vertexBuffer, 0, vertexData);
  
  cameraZ = config.cameraDist;
  arcballRotX = 0;
  arcballRotY = 0;
}

// 5. Layout Explícito (Corregido)
const bindGroupLayout = device.createBindGroupLayout({
  entries: [
    { binding: 0, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, buffer: { type: "uniform" } },
    { binding: 1, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, sampler: { type: "filtering" } },
    { binding: 2, visibility: GPUShaderStage.VERTEX | GPUShaderStage.FRAGMENT, texture: { sampleType: "float" } },
  ],
});

const pipelineLayout = device.createPipelineLayout({
  bindGroupLayouts: [bindGroupLayout],
});

// 6. Pipelines
const shader = device.createShaderModule({ code: shaderCode });

const pipelineSolid = device.createRenderPipeline({
  label: "Solid Pipeline",
  layout: pipelineLayout,
  vertex: {
    module: shader,
    entryPoint: "vs_main",
    buffers: [{
      arrayStride: 6 * 4,
      attributes: [
        { shaderLocation: 0, offset: 0, format: "float32x3" },
        { shaderLocation: 1, offset: 3 * 4, format: "float32x3" }
      ]
    }]
  },
  fragment: {
    module: shader,
    entryPoint: "fs_main",
    targets: [{ format }, { format: "rgba8unorm" }]
  },
  primitive: { topology: "triangle-list", cullMode: "back" },
  depthStencil: { format: "depth24plus", depthWriteEnabled: true, depthCompare: "less" }
});

const pipelineWireframe = device.createRenderPipeline({
  label: "Wireframe Pipeline",
  layout: pipelineLayout,
  vertex: {
    module: shader,
    entryPoint: "vs_main",
    buffers: [{
      arrayStride: 6 * 4,
      attributes: [
        { shaderLocation: 0, offset: 0, format: "float32x3" },
        { shaderLocation: 1, offset: 3 * 4, format: "float32x3" }
      ]
    }]
  },
  fragment: {
    module: shader,
    entryPoint: "fs_main",
    targets: [{ format }, { format: "rgba8unorm" }]
  },
  primitive: { topology: "line-list", cullMode: "none" },
  depthStencil: { format: "depth24plus", depthWriteEnabled: true, depthCompare: "less" }
});

let currentPipeline = pipelineSolid;

// 7. Uniforms y Texturas
const uniformBuffer = device.createBuffer({
  size: 128,
  usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST,
});

async function loadTexture(url: string) {
  const res = await fetch(url);
  const bitmap = await createImageBitmap(await res.blob());
  const tex = device.createTexture({
    size: [bitmap.width, bitmap.height],
    format: "rgba8unorm",
    usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT
  });
  device.queue.copyExternalImageToTexture({ source: bitmap }, { texture: tex }, [bitmap.width, bitmap.height]);
  return tex;
}

const texture = await loadTexture("/textures/Ladrillo.webp");
const sampler = device.createSampler({ magFilter: "linear", minFilter: "linear" });

const bindGroup = device.createBindGroup({
  layout: bindGroupLayout, // Usamos directamente el layout guardado
  entries: [
    { binding: 0, resource: { buffer: uniformBuffer } },
    { binding: 1, resource: sampler },
    { binding: 2, resource: texture.createView() }
  ]
});

// 8. Eventos e Interacción
const camera = new Camera();

window.addEventListener("keydown", async (e) => {
  keys.add(e.key);
  if (e.key === "p") shadingMode = 0;
  if (e.key === "g") shadingMode = 1;
  if (e.key === "m" || e.key === "M") {
    const nextConfig = currentConfig === modelConfigs.teapot ? modelConfigs.beacon : modelConfigs.teapot;
    await loadModel(nextConfig);
  }
  if (e.key === "k" || e.key === "K") {
    currentPipeline = (currentPipeline === pipelineSolid) ? pipelineWireframe : pipelineSolid;
  }
});

window.addEventListener("keyup", (e) => keys.delete(e.key));

window.addEventListener("wheel", (e) => {
  cameraZ = Math.max(1.0, Math.min(cameraZ + e.deltaY * 0.1, 3000));
  fov = Math.max(minFov, Math.min(maxFov, fov + e.deltaY * 0.02));
});

canvas.addEventListener("mousedown", (e) => { isDragging = true; lastX = e.clientX; lastY = e.clientY; });
canvas.addEventListener("mouseup", () => isDragging = false);
canvas.addEventListener("mousemove", (e) => {
  if (!isDragging) return;
  arcballRotY += (e.clientX - lastX) * 0.01;
  arcballRotX += (e.clientY - lastY) * 0.01;
  lastX = e.clientX; lastY = e.clientY;
});

function buildModelMatrix() {
  const T_to_origin = mat4.translation(-currentConfig.center[0], -currentConfig.center[1], -currentConfig.center[2]);
  const T_back = mat4.translation(modelState.tx, modelState.ty, modelState.tz);
  const S = mat4.scaling(modelState.s, modelState.s, modelState.s);
  const R = mat4.multiply(mat4.rotationY(arcballRotY), mat4.rotationX(arcballRotX));
  return mat4.multiply(T_back, mat4.multiply(R, mat4.multiply(S, T_to_origin)));
}

// 9. Loop Principal
await loadModel(modelConfigs.teapot);
let lastTime = performance.now();

function frame(now: number) {
  if (vertexCount === 0) { requestAnimationFrame(frame); return; }

  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;

  camera.update(keys, dt);
  camera.position = [0, 0, cameraZ]; 

  const aspect = canvas.width / canvas.height;
  const proj = mat4.perspective((fov * Math.PI) / 180, aspect, 0.1, 5000.0);
  const view = camera.getViewMatrix();
  const model = buildModelMatrix();

  const uniformData = new Float32Array(28);
  uniformData.set(mat4.multiply(mat4.multiply(proj, view), model), 0);
  uniformData.set([0, 500, 500], 16); 
  uniformData.set(camera.position, 20);
  uniformData[23] = shadingMode;

  device.queue.writeBuffer(uniformBuffer, 0, uniformData);

  const encoder = device.createCommandEncoder();
  const pass = encoder.beginRenderPass({
    colorAttachments: [
      { view: context.getCurrentTexture().createView(), clearValue: { r: 0.05, g: 0.05, b: 0.05, a: 1.0 }, loadOp: "clear", storeOp: "store" },
      { view: normalTexture.createView(), clearValue: { r: 0, g: 0, b: 0, a: 1 }, loadOp: "clear", storeOp: "store" }
    ],
    depthStencilAttachment: { view: depthTexture.createView(), depthClearValue: 1.0, depthLoadOp: "clear", depthStoreOp: "store" },
  });

  pass.setPipeline(currentPipeline);
  pass.setBindGroup(0, bindGroup);
  pass.setVertexBuffer(0, vertexBuffer);
  pass.draw(vertexCount);
  pass.end();

  device.queue.submit([encoder.finish()]);
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
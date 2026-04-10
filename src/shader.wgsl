struct Uniforms {
  mvp: mat4x4<f32>,
  lightPos: vec3<f32>,
  _pad1: f32,
  camPos: vec3<f32>,
  shadingMode: f32,
};

@binding(0) @group(0) var<uniform> u: Uniforms;
@binding(1) @group(0) var mySampler: sampler;
@binding(2) @group(0) var myTexture: texture_2d<f32>;

struct VSOut {
  @builtin(position) pos: vec4<f32>,
  @location(0) fragPos: vec3<f32>,
  @location(1) normal: vec3<f32>,
  @location(2) lighting: vec3<f32>, // Renombrado para mayor claridad
  @location(3) uv: vec2<f32>,
};

fn atan2_approx(y: f32, x: f32) -> f32 {
  if (x > 0.0) { return atan(y / x); }
  if (x < 0.0 && y >= 0.0) { return atan(y / x) + 3.141592; }
  if (x < 0.0 && y < 0.0) { return atan(y / x) - 3.141592; }
  if (x == 0.0 && y > 0.0) { return 3.141592 / 2.0; }
  if (x == 0.0 && y < 0.0) { return -3.141592 / 2.0; }
  return 0.0;
}

@vertex
fn vs_main(
  @location(0) position: vec3<f32>,
  @location(1) normal: vec3<f32>
) -> VSOut {
  var out: VSOut;

  let p = normalize(position);
  let uCoord = 0.5 + atan2_approx(p.z, p.x) / (2.0 * 3.141592);
  let vCoord = 0.5 - asin(p.y) / 3.141592;

  out.uv = vec2<f32>(uCoord, vCoord);
  out.pos = u.mvp * vec4<f32>(position, 1.0);
  out.fragPos = position;
  out.normal = normalize(normal);

  // GOURAUD (Cálculo de iluminación por vértice)
  let N = normalize(normal);
  let L = normalize(u.lightPos - position);
  let V = normalize(u.camPos - position);

  let ambient = 0.2;
  let diff = max(dot(N, L), 0.0);
  let R = reflect(-L, N);
  let spec = pow(max(dot(R, V), 0.0), 16.0);

  // Guardamos solo el factor de iluminación, sin la textura
  out.lighting = vec3<f32>(ambient + diff + spec);

  return out;
}

struct FSOut {
  @location(0) color: vec4<f32>,
  @location(1) normal: vec4<f32>,
};

@fragment
fn fs_main(in: VSOut) -> FSOut {
  var out: FSOut;

  // El muestreo se hace aquí para ambos casos
  let texColor = textureSample(myTexture, mySampler, in.uv).rgb;
  let N = normalize(in.normal);

  // Guardar normal en el segundo target
  out.normal = vec4<f32>(N * 0.5 + 0.5, 1.0);

  if (u.shadingMode < 0.5) {
    // PHONG (Cálculo de iluminación por píxel)
    let L = normalize(u.lightPos - in.fragPos);
    let V = normalize(u.camPos - in.fragPos);

    let ambient = 0.2;
    let diff = max(dot(N, L), 0.0);
    let R = reflect(-L, N);
    let spec = pow(max(dot(R, V), 0.0), 32.0);

    let color = (ambient + diff + spec) * texColor;
    out.color = vec4<f32>(color, 1.0);
  } else {
    // GOURAUD (Usa la iluminación interpolada del vértice)
    let color = in.lighting * texColor;
    out.color = vec4<f32>(color, 1.0);
  }

  return out;
}
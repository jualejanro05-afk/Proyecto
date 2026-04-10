(function(){const e=document.createElement("link").relList;if(e&&e.supports&&e.supports("modulepreload"))return;for(const n of document.querySelectorAll('link[rel="modulepreload"]'))r(n);new MutationObserver(n=>{for(const a of n)if(a.type==="childList")for(const i of a.addedNodes)i.tagName==="LINK"&&i.rel==="modulepreload"&&r(i)}).observe(document,{childList:!0,subtree:!0});function o(n){const a={};return n.integrity&&(a.integrity=n.integrity),n.referrerPolicy&&(a.referrerPolicy=n.referrerPolicy),n.crossOrigin==="use-credentials"?a.credentials="include":n.crossOrigin==="anonymous"?a.credentials="omit":a.credentials="same-origin",a}function r(n){if(n.ep)return;n.ep=!0;const a=o(n);fetch(n.href,a)}})();const $=`struct Uniforms {\r
  mvp: mat4x4<f32>,\r
  lightPos: vec3<f32>,\r
  _pad1: f32,\r
  camPos: vec3<f32>,\r
  shadingMode: f32,\r
};\r
\r
@binding(0) @group(0) var<uniform> u: Uniforms;\r
@binding(1) @group(0) var mySampler: sampler;\r
@binding(2) @group(0) var myTexture: texture_2d<f32>;\r
\r
struct VSOut {\r
  @builtin(position) pos: vec4<f32>,\r
  @location(0) fragPos: vec3<f32>,\r
  @location(1) normal: vec3<f32>,\r
  @location(2) lighting: vec3<f32>, // Renombrado para mayor claridad\r
  @location(3) uv: vec2<f32>,\r
};\r
\r
fn atan2_approx(y: f32, x: f32) -> f32 {\r
  if (x > 0.0) { return atan(y / x); }\r
  if (x < 0.0 && y >= 0.0) { return atan(y / x) + 3.141592; }\r
  if (x < 0.0 && y < 0.0) { return atan(y / x) - 3.141592; }\r
  if (x == 0.0 && y > 0.0) { return 3.141592 / 2.0; }\r
  if (x == 0.0 && y < 0.0) { return -3.141592 / 2.0; }\r
  return 0.0;\r
}\r
\r
@vertex\r
fn vs_main(\r
  @location(0) position: vec3<f32>,\r
  @location(1) normal: vec3<f32>\r
) -> VSOut {\r
  var out: VSOut;\r
\r
  let p = normalize(position);\r
  let uCoord = 0.5 + atan2_approx(p.z, p.x) / (2.0 * 3.141592);\r
  let vCoord = 0.5 - asin(p.y) / 3.141592;\r
\r
  out.uv = vec2<f32>(uCoord, vCoord);\r
  out.pos = u.mvp * vec4<f32>(position, 1.0);\r
  out.fragPos = position;\r
  out.normal = normalize(normal);\r
\r
  // GOURAUD (Cálculo de iluminación por vértice)\r
  let N = normalize(normal);\r
  let L = normalize(u.lightPos - position);\r
  let V = normalize(u.camPos - position);\r
\r
  let ambient = 0.2;\r
  let diff = max(dot(N, L), 0.0);\r
  let R = reflect(-L, N);\r
  let spec = pow(max(dot(R, V), 0.0), 16.0);\r
\r
  // Guardamos solo el factor de iluminación, sin la textura\r
  out.lighting = vec3<f32>(ambient + diff + spec);\r
\r
  return out;\r
}\r
\r
struct FSOut {\r
  @location(0) color: vec4<f32>,\r
  @location(1) normal: vec4<f32>,\r
};\r
\r
@fragment\r
fn fs_main(in: VSOut) -> FSOut {\r
  var out: FSOut;\r
\r
  // El muestreo se hace aquí para ambos casos\r
  let texColor = textureSample(myTexture, mySampler, in.uv).rgb;\r
  let N = normalize(in.normal);\r
\r
  // Guardar normal en el segundo target\r
  out.normal = vec4<f32>(N * 0.5 + 0.5, 1.0);\r
\r
  if (u.shadingMode < 0.5) {\r
    // PHONG (Cálculo de iluminación por píxel)\r
    let L = normalize(u.lightPos - in.fragPos);\r
    let V = normalize(u.camPos - in.fragPos);\r
\r
    let ambient = 0.2;\r
    let diff = max(dot(N, L), 0.0);\r
    let R = reflect(-L, N);\r
    let spec = pow(max(dot(R, V), 0.0), 32.0);\r
\r
    let color = (ambient + diff + spec) * texColor;\r
    out.color = vec4<f32>(color, 1.0);\r
  } else {\r
    // GOURAUD (Usa la iluminación interpolada del vértice)\r
    let color = in.lighting * texColor;\r
    out.color = vec4<f32>(color, 1.0);\r
  }\r
\r
  return out;\r
}`,s={add(t,e){return[t[0]+e[0],t[1]+e[1],t[2]+e[2]]},sub(t,e){return[t[0]-e[0],t[1]-e[1],t[2]-e[2]]},scale(t,e){return[t[0]*e,t[1]*e,t[2]*e]},dot(t,e){return t[0]*e[0]+t[1]*e[1]+t[2]*e[2]},cross(t,e){return[t[1]*e[2]-t[2]*e[1],t[2]*e[0]-t[0]*e[2],t[0]*e[1]-t[1]*e[0]]},normalize(t){const e=Math.hypot(t[0],t[1],t[2])||1;return[t[0]/e,t[1]/e,t[2]/e]}},l={identity(){const t=new Float32Array(16);return t[0]=1,t[5]=1,t[10]=1,t[15]=1,t},multiply(t,e){const o=new Float32Array(16);for(let r=0;r<4;r++)for(let n=0;n<4;n++)o[r*4+n]=t[0+n]*e[r*4+0]+t[4+n]*e[r*4+1]+t[8+n]*e[r*4+2]+t[12+n]*e[r*4+3];return o},translation(t,e,o){const r=l.identity();return r[12]=t,r[13]=e,r[14]=o,r},scaling(t,e,o){const r=l.identity();return r[0]=t,r[5]=e,r[10]=o,r},rotationX(t){const e=Math.cos(t),o=Math.sin(t),r=l.identity();return r[5]=e,r[6]=o,r[9]=-o,r[10]=e,r},rotationY(t){const e=Math.cos(t),o=Math.sin(t),r=l.identity();return r[0]=e,r[2]=-o,r[8]=o,r[10]=e,r},rotationZ(t){const e=Math.cos(t),o=Math.sin(t),r=l.identity();return r[0]=e,r[1]=o,r[4]=-o,r[5]=e,r},perspective(t,e,o,r){const n=1/Math.tan(t/2),a=new Float32Array(16);return a[0]=n/e,a[5]=n,a[10]=r/(o-r),a[11]=-1,a[14]=r*o/(o-r),a},lookAt(t,e,o){const r=s.normalize(s.sub(t,e)),n=s.normalize(s.cross(o,r)),a=s.cross(r,n),i=new Float32Array(16);return i[0]=n[0],i[4]=n[1],i[8]=n[2],i[12]=-s.dot(n,t),i[1]=a[0],i[5]=a[1],i[9]=a[2],i[13]=-s.dot(a,t),i[2]=r[0],i[6]=r[1],i[10]=r[2],i[14]=-s.dot(r,t),i[3]=0,i[7]=0,i[11]=0,i[15]=1,i}};class Z{position=[0,.8,6];yaw=-Math.PI/2;pitch=0;moveSpeed=3.5;turnSpeed=1.9;clampPitch(){const e=Math.PI/2-.01;this.pitch>e&&(this.pitch=e),this.pitch<-e&&(this.pitch=-e)}getForward(){const e=Math.cos(this.pitch);return s.normalize([Math.cos(this.yaw)*e,Math.sin(this.pitch),Math.sin(this.yaw)*e])}getViewMatrix(){const e=this.getForward(),o=s.add(this.position,e);return l.lookAt(this.position,o,[0,1,0])}update(e,o){e.has("ArrowLeft")&&(this.yaw-=this.turnSpeed*o),e.has("ArrowRight")&&(this.yaw+=this.turnSpeed*o),e.has("ArrowUp")&&(this.pitch+=this.turnSpeed*o),e.has("ArrowDown")&&(this.pitch-=this.turnSpeed*o),this.clampPitch();const r=this.getForward(),n=s.normalize(s.cross(r,[0,1,0])),a=[0,1,0],i=this.moveSpeed*o;e.has("w")&&(this.position=s.add(this.position,s.scale(r,i))),e.has("s")&&(this.position=s.add(this.position,s.scale(r,-i))),e.has("a")&&(this.position=s.add(this.position,s.scale(n,-i))),e.has("d")&&(this.position=s.add(this.position,s.scale(n,i))),e.has("q")&&(this.position=s.add(this.position,s.scale(a,-i))),e.has("e")&&(this.position=s.add(this.position,s.scale(a,i)))}}async function J(t){const o=await(await fetch(t)).text(),r=[],n=[],a=[],i=[],y=[],d=o.split(`
`);for(const K of d){const u=K.trim().split(/\s+/);if(u[0]==="v"&&i.push([parseFloat(u[1]),parseFloat(u[2]),parseFloat(u[3])]),u[0]==="vn"&&y.push([parseFloat(u[1]),parseFloat(u[2]),parseFloat(u[3])]),u[0]==="f")for(let V=1;V<=3;V++){const _=i[parseInt(u[1].split("/")[0])-1],B=i[parseInt(u[2].split("/")[0])-1],D=i[parseInt(u[3].split("/")[0])-1],b=Q(_,B,D);r.push(..._,...B,...D),n.push(...b,...b,...b),a.push(a.length,a.length+1,a.length+2)}}return{positions:r,normals:n,indices:a}}function Q(t,e,o){const r=[e[0]-t[0],e[1]-t[1],e[2]-t[2]],n=[o[0]-t[0],o[1]-t[1],o[2]-t[2]],a=[r[1]*n[2]-r[2]*n[1],r[2]*n[0]-r[0]*n[2],r[0]*n[1]-r[1]*n[0]],i=Math.hypot(a[0],a[1],a[2])||1;return[a[0]/i,a[1]/i,a[2]/i]}const g={teapot:{url:"models/teapot.obj",center:[.217,1.575,0],cameraDist:10},beacon:{url:"models/KAUST_Beacon.obj",center:[125,125,125],cameraDist:600}};let m=g.teapot,S=60;const tt=10,et=100;let x=m.cameraDist,M=0,A=!1,T=0,E=0,C=0,N=0;const O=new Set,f={tx:0,ty:0,tz:0,s:1};if(!navigator.gpu)throw new Error("WebGPU not supported");const p=document.querySelector("#gfx-main"),q=await navigator.gpu.requestAdapter();if(!q)throw new Error("No adapter found");const c=await q.requestDevice(),X=p.getContext("webgpu"),z=navigator.gpu.getPreferredCanvasFormat();let U,F,h,v=0;function Y(){p.width=Math.max(1,Math.floor(window.innerWidth*devicePixelRatio)),p.height=Math.max(1,Math.floor(window.innerHeight*devicePixelRatio)),X.configure({device:c,format:z,alphaMode:"premultiplied"}),U?.destroy(),U=c.createTexture({size:[p.width,p.height],format:"depth24plus",usage:GPUTextureUsage.RENDER_ATTACHMENT}),F?.destroy(),F=c.createTexture({size:[p.width,p.height],format:"rgba8unorm",usage:GPUTextureUsage.RENDER_ATTACHMENT|GPUTextureUsage.TEXTURE_BINDING})}window.addEventListener("resize",Y);Y();async function W(t){m=t;const e=await J(t.url);if(!e.positions||e.positions.length===0){console.error("La malla no cargó posiciones:",e);return}const o=new Float32Array(e.positions.length+e.normals.length);for(let r=0,n=0;r<e.positions.length;r+=3)o[n++]=e.positions[r],o[n++]=e.positions[r+1],o[n++]=e.positions[r+2],o[n++]=e.normals[r],o[n++]=e.normals[r+1],o[n++]=e.normals[r+2];v=o.length/6,console.log(`Modelo cargado: ${t.url}, Vértices: ${v}`),h&&h.destroy(),h=c.createBuffer({size:o.byteLength,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),c.queue.writeBuffer(h,0,o),x=t.cameraDist,C=0,N=0}const H=c.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,buffer:{type:"uniform"}},{binding:1,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,sampler:{type:"filtering"}},{binding:2,visibility:GPUShaderStage.VERTEX|GPUShaderStage.FRAGMENT,texture:{sampleType:"float"}}]}),j=c.createPipelineLayout({bindGroupLayouts:[H]}),P=c.createShaderModule({code:$}),G=c.createRenderPipeline({label:"Solid Pipeline",layout:j,vertex:{module:P,entryPoint:"vs_main",buffers:[{arrayStride:24,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"}]}]},fragment:{module:P,entryPoint:"fs_main",targets:[{format:z},{format:"rgba8unorm"}]},primitive:{topology:"triangle-list",cullMode:"back"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"less"}}),rt=c.createRenderPipeline({label:"Wireframe Pipeline",layout:j,vertex:{module:P,entryPoint:"vs_main",buffers:[{arrayStride:24,attributes:[{shaderLocation:0,offset:0,format:"float32x3"},{shaderLocation:1,offset:12,format:"float32x3"}]}]},fragment:{module:P,entryPoint:"fs_main",targets:[{format:z},{format:"rgba8unorm"}]},primitive:{topology:"line-list",cullMode:"none"},depthStencil:{format:"depth24plus",depthWriteEnabled:!0,depthCompare:"less"}});let L=G;const k=c.createBuffer({size:128,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});async function nt(t){const e=await fetch(t);if(!e.ok)throw new Error(`Fallo al cargar textura: ${t}`);const o=await e.blob(),r=await createImageBitmap(o),n=c.createTexture({size:[r.width,r.height],format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});return c.queue.copyExternalImageToTexture({source:r},{texture:n},[r.width,r.height]),n}const ot=await nt("textures/Ladrillo.webp"),it=c.createSampler({magFilter:"linear",minFilter:"linear"}),at=c.createBindGroup({layout:H,entries:[{binding:0,resource:{buffer:k}},{binding:1,resource:it},{binding:2,resource:ot.createView()}]}),w=new Z;window.addEventListener("keydown",async t=>{if(O.add(t.key),t.key==="p"&&(M=0),t.key==="g"&&(M=1),t.key==="m"||t.key==="M"){const e=m===g.teapot?g.beacon:g.teapot;await W(e)}(t.key==="k"||t.key==="K")&&(L=L===G?rt:G)});window.addEventListener("keyup",t=>O.delete(t.key));window.addEventListener("wheel",t=>{x=Math.max(1,Math.min(x+t.deltaY*.1,3e3)),S=Math.max(tt,Math.min(et,S+t.deltaY*.02))});p.addEventListener("mousedown",t=>{A=!0,T=t.clientX,E=t.clientY});p.addEventListener("mouseup",()=>A=!1);p.addEventListener("mousemove",t=>{A&&(N+=(t.clientX-T)*.01,C+=(t.clientY-E)*.01,T=t.clientX,E=t.clientY)});function st(){const t=l.translation(-m.center[0],-m.center[1],-m.center[2]),e=l.translation(f.tx,f.ty,f.tz),o=l.scaling(f.s,f.s,f.s),r=l.multiply(l.rotationY(N),l.rotationX(C));return l.multiply(e,l.multiply(r,l.multiply(o,t)))}await W(g.teapot);let I=performance.now();function R(t){if(v===0){requestAnimationFrame(R);return}const e=Math.min(.033,(t-I)/1e3);I=t,w.update(O,e),w.position=[0,0,x];const o=p.width/p.height,r=l.perspective(S*Math.PI/180,o,.1,5e3),n=w.getViewMatrix(),a=st(),i=new Float32Array(28);i.set(l.multiply(l.multiply(r,n),a),0),i.set([0,500,500],16),i.set(w.position,20),i[23]=M,c.queue.writeBuffer(k,0,i);const y=c.createCommandEncoder(),d=y.beginRenderPass({colorAttachments:[{view:X.getCurrentTexture().createView(),clearValue:{r:.05,g:.05,b:.05,a:1},loadOp:"clear",storeOp:"store"},{view:F.createView(),clearValue:{r:0,g:0,b:0,a:1},loadOp:"clear",storeOp:"store"}],depthStencilAttachment:{view:U.createView(),depthClearValue:1,depthLoadOp:"clear",depthStoreOp:"store"}});d.setPipeline(L),d.setBindGroup(0,at),d.setVertexBuffer(0,h),d.draw(v),d.end(),c.queue.submit([y.finish()]),requestAnimationFrame(R)}requestAnimationFrame(R);

import * as T from '../../lib/three.module.min.js';
const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1);
export class FullScreen {
  constructor(fs, uniforms, defines = {}) {
    this.mat = new T.RawShaderMaterial({ glslVersion: T.GLSL3, vertexShader: 'in vec3 position; out vec2 vUv; void main(){ vUv=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: 'precision highp float; precision highp int; precision highp sampler2D; precision highp sampler3D; precision highp sampler2DArray;\n' + fs, uniforms, defines, depthTest: false, depthWrite: false });
    this.mesh = new T.Mesh(geo, this.mat); this.mesh.frustumCulled = false; this.scene = new T.Scene(); this.scene.add(this.mesh); this.u = uniforms;
  }
  render(r, target) { r.setRenderTarget(target); r.render(this.scene, cam); }
}

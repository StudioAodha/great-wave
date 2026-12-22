// dots.js: draw up to a few hundred thousand glowing dots with WebGL2. Reusable, no libraries.
//   const field = DotField(canvas, count);
//   field.old is where each dot was a moment ago. A moving dot is drawn as a streak from old to pos, like light on film.
//   field.pos (x, y, z), field.col (r, g, b, 0 to 1) and field.size are plain arrays. Fill them, then call:
//   field.draw({ eye: [0, 9.6], back: 16, yaw: 0, focus: 0, blur: 1, glow: 1, sky: [r, g, b] })
// eye is where the camera stands. view is the height that sits in the middle of the frame. 1 unit is 100 px where z is 0. y points down, z points away. Nothing here remembers the last frame.
window.DotField = function (canvas, count) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, preserveDrawingBuffer: true });
  if (!gl || !gl.getExtension("EXT_color_buffer_float")) throw Error("dots.js needs WebGL2 with float colors");
  gl.getExtension("OES_texture_float_linear");
  const W = canvas.width, H = canvas.height;
  const program = (vs, fs) => {
    const p = gl.createProgram();
    for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
      const s = gl.createShader(type); gl.shaderSource(s, "#version 300 es\nprecision highp float;\n" + src); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(p));
    const u = {}; for (let i = 0; i < gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p, i).name; u[n] = gl.getUniformLocation(p, n); }
    return { p, u };
  };
  const points = program(`
    layout(location=0) in vec3 pos; layout(location=1) in vec3 col; layout(location=2) in float size; layout(location=3) in vec3 old;
    uniform vec2 screen, eye; uniform float back, view, yaw, focus, blur; out vec3 c; out float edge, r, box; out vec2 half_;
    vec3 turn(vec3 p){ vec3 q = vec3(p.x, p.y - eye.y, p.z); float s = sin(yaw), k = cos(yaw); q = vec3(q.x*k + q.z*s, q.y, q.z*k - q.x*s); q.x -= eye.x; return q; }
    vec2 flat_(vec3 q){ float m = back / max(back + q.z, .4); return vec2(q.x*m + eye.x, q.y*m + eye.y - view)*100.; }
    void main(){
      vec3 q = turn(pos); vec2 a = flat_(q), b = flat_(turn(old)), way = a - b; float len = length(way); if (len > 150.) { way *= 150./len; len = 150.; }
      float far = back + q.z, m = back / max(far, .4);
      float real = 1.95 * size * m, soften = min(26., blur * abs(q.z - focus) * m * .55);
      r = sqrt(real*real + soften*soften); float seen = max(r, .8);
      // a blurred or tiny dot keeps the same amount of light, spread out
      c = col * (real*real) / (seen*seen) * (3.14159*seen / (3.14159*seen + 2.*len)) * smoothstep(1.2, 4., far) * mix(1., .35, smoothstep(14., 44., q.z)); r = seen;
      edge = mix(.9, r*.55, clamp(soften/6., 0., 1.));
      gl_Position = far < .8 || size <= 0. ? vec4(9.) : vec4((a - way*.5) * vec2(2., -2.) / screen, 0., 1.);
      half_ = way*.5; box = 2. * (r + edge) + 2. + len; gl_PointSize = box;
    }`, `
    in vec3 c; in float edge, r, box; in vec2 half_; out vec4 o;
    void main(){ vec2 p = (gl_PointCoord - .5) * box; float l = dot(half_, half_); float d = l < .01 ? length(p) : length(p - half_ * clamp(dot(p, half_) / l, -1., 1.)); float a = 1. - smoothstep(r - edge, r + edge, d); if (a <= 0.) discard; o = vec4(c*a, 1.); }`);
  const quad = `out vec2 v; void main(){ v = vec2(gl_VertexID&1, gl_VertexID>>1)*2.; gl_Position = vec4(v*2.-1., 0., 1.); }`;
  const blurP = program(quad, `in vec2 v; out vec4 o; uniform sampler2D a; uniform vec2 d;
    void main(){ vec3 s = texture(a,v).rgb*.196; float w[4]=float[4](.175,.122,.067,.038); for(int i=1;i<5;i++){ s += (texture(a,v+d*float(i)).rgb + texture(a,v-d*float(i)).rgb)*w[i-1]; } o = vec4(s,1.); }`);
  const endP = program(quad, `in vec2 v; out vec4 o; uniform sampler2D a, b0, b1, b2; uniform vec3 sky; uniform float glow, horizon;
    float grain(vec2 p){ return fract(52.9829189*fract(dot(p, vec2(.06711056,.00583715)))); }
    void main(){
      vec3 light = texture(a,v).rgb + glow*(texture(b0,v).rgb*.30 + texture(b1,v).rgb*.30 + texture(b2,v).rgb*.42);
      float band = exp(-pow((1.-v.y-horizon)*2.6, 2.)); vec2 q = (v-.5)*vec2(.9,1.);
      vec3 back = sky*(.22 + .78*band)*(1.-dot(q,q)*1.3);
      vec3 x = back + light; float top = max(x.r, max(x.g, x.b));
      // very bright light rolls off instead of clipping, and leans a little to white
      float t = top < .7 ? top : .7 + .3*(1.-exp(-(top-.7)/.3)); x *= t/max(top,1e-4); x = mix(x, vec3(t), clamp((top-1.)*.14,0.,.5));
      o = vec4(x + (grain(gl_FragCoord.xy)-.5)/255., 1.);
    }`);
  const target = (w, h) => {
    const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h);
    for (const [k, x] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, x);
    gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0); return { t, f, w, h };
  };
  const full = target(W, H), levels = [2, 4, 12].map((n) => [target(W / n | 0, H / n | 0), target(W / n | 0, H / n | 0)]);
  const pos = new Float32Array(count * 3), old = new Float32Array(count * 3), col = new Float32Array(count * 3), size = new Float32Array(count);
  const vao = gl.createVertexArray(), empty = gl.createVertexArray(); gl.bindVertexArray(vao);
  const buffers = [[pos, 3], [col, 3], [size, 1], [old, 3]].map(([data, n], i) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, data.byteLength, gl.DYNAMIC_DRAW); gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, n, gl.FLOAT, false, 0, 0); return [b, data]; });
  const pass = (to, w, h, tex, set) => { gl.bindFramebuffer(gl.FRAMEBUFFER, to); gl.viewport(0, 0, w, h); tex.forEach((t, i) => { gl.activeTexture(gl.TEXTURE0 + i); gl.bindTexture(gl.TEXTURE_2D, t); }); set(); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  function draw({ eye = [0, H / 200], view = eye[1], back = 16, yaw = 0, focus = 0, blur = 1, glow = 1, sky = [.02, .03, .08], horizon = .5 } = {}) {
    gl.bindVertexArray(vao); for (const [b, d] of buffers) { gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferSubData(gl.ARRAY_BUFFER, 0, d); }
    gl.bindFramebuffer(gl.FRAMEBUFFER, full.f); gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.useProgram(points.p);
    const u = points.u; gl.uniform2f(u.screen, W, H); gl.uniform2f(u.eye, eye[0], eye[1]); gl.uniform1f(u.back, back); gl.uniform1f(u.view, view); gl.uniform1f(u.yaw, yaw); gl.uniform1f(u.focus, focus); gl.uniform1f(u.blur, blur);
    gl.drawArrays(gl.POINTS, 0, count); gl.disable(gl.BLEND); gl.bindVertexArray(empty);
    gl.useProgram(blurP.p); let from = full;
    for (const [a, b] of levels) {
      pass(a.f, a.w, a.h, [from.t], () => gl.uniform2f(blurP.u.d, 1.3 / a.w, 0)); pass(b.f, b.w, b.h, [a.t], () => gl.uniform2f(blurP.u.d, 0, 1.3 / a.h));
      pass(a.f, a.w, a.h, [b.t], () => gl.uniform2f(blurP.u.d, 2.6 / a.w, 0)); pass(b.f, b.w, b.h, [a.t], () => gl.uniform2f(blurP.u.d, 0, 2.6 / a.h)); from = b;
    }
    gl.useProgram(endP.p); ["a", "b0", "b1", "b2"].forEach((n, i) => gl.uniform1i(endP.u[n], i));
    pass(null, W, H, [full.t, ...levels.map((l) => l[1].t)], () => { gl.uniform3f(endP.u.sky, ...sky); gl.uniform1f(endP.u.glow, glow); gl.uniform1f(endP.u.horizon, horizon); });
  }
  return { pos, old, col, size, count, draw };
};

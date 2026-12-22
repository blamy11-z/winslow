// Every letter gets its own piece of folded cloth, made from its number. The colors come from one small family whose
// highlights share the cream of the page, so any handful of letters looks like a set.

export type Ink = [string, string, string];

export const FAMILY: Ink[] = [
  ['#4a1d16', '#b4573f', '#f3dcc4'], // clay
  ['#26323a', '#76878a', '#efe6d6'], // slate
  ['#2f3420', '#868a58', '#f1e8cc'], // olive
  ['#4b2f14', '#c08a48', '#f6e6c6'], // honey
  ['#40222a', '#ad7576', '#f4ded2'], // wine
  ['#2b2a28', '#8c8378', '#f2e9db'], // stone
  ['#5a2c14', '#cf7f4c', '#f8e2c6'], // rust
  ['#23322c', '#6d8a78', '#eee8d2'], // sage
];

const FRAGMENT = `precision highp float; uniform vec2 R; uniform float S,Z; uniform vec3 A,B,C;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float F(vec2 p){vec2 q=vec2(n(p*.9+S),n(p*.9+S+5.2));vec2 r=vec2(n(p*.7+2.2*q+S*1.7),n(p*.7+2.2*q+9.1));
  float a=p.x*.8+p.y*.55+2.6*r.x+1.2*q.y; return .5+.5*sin(a*3.1)*.72+.28*(n(p*1.3+3.*r)-.5);}
void main(){vec2 p=(gl_FragCoord.xy/R.y)*Z; float e=.006; float f=F(p);
  vec2 g=vec2(F(p+vec2(e,0.))-f,F(p+vec2(0.,e))-f)/e;
  vec3 N=normalize(vec3(-g*.55,1.)); vec3 L=normalize(vec3(-.55,.7,.62)); float d=max(dot(N,L),0.);
  float s=pow(max(dot(reflect(-L,N),vec3(0,0,1)),0.),14.);
  vec3 k=mix(A,B,smoothstep(.05,.62,f)); k=mix(k,C,smoothstep(.62,1.05,f)*.85); k*=.42+.82*d; k+=C*s*.22;
  k+=(h(gl_FragCoord.xy+S)-.5)*.035; gl_FragColor=vec4(k,1.);}`;

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];

let loom: ((canvas: HTMLCanvasElement, ink: Ink, seed: number, zoom: number) => boolean) | undefined;

/** One hidden WebGL canvas draws them all: browsers allow only a few of those per page. */
function makeLoom(): NonNullable<typeof loom> {
  const gl = document.createElement('canvas').getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
  if (!gl) return () => false;
  const shader = (type: number, source: string) => {
    const made = gl.createShader(type)!;
    gl.shaderSource(made, source);
    gl.compileShader(made);
    return made;
  };
  const program = gl.createProgram()!;
  gl.attachShader(program, shader(gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER, FRAGMENT));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return () => false;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, 'a');
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = (name: string) => gl.getUniformLocation(program, name);
  return (canvas, ink, seed, zoom) => {
    if (gl.isContextLost()) return false;
    const { width, height } = canvas;
    gl.canvas.width = width;
    gl.canvas.height = height;
    gl.viewport(0, 0, width, height);
    gl.uniform2f(at('R'), width, height);
    gl.uniform1f(at('S'), seed);
    gl.uniform1f(at('Z'), zoom);
    (['A', 'B', 'C'] as const).forEach((name, i) => gl.uniform3f(at(name), ...channels(ink[i]!)));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.getContext('2d')!.drawImage(gl.canvas as HTMLCanvasElement, 0, 0);
    return true;
  };
}

/** Folds that look good on a small piece; the number picks one and shifts it, so two letters never match. */
const SEEDS = [3.1, 8.4, 1.7, 5.6, 11.9, 14.2, 7.3, 17.8];

/** Paints the cloth of a letter: its folds come from the number, its colors are given. */
export function weave(canvas: HTMLCanvasElement, id: number, ink: Ink = FAMILY[id % FAMILY.length]!, zoom = 1.25): void {
  loom ??= makeLoom();
  if (loom(canvas, ink, SEEDS[id % SEEDS.length]! + Math.floor(id / FAMILY.length) * 2.37, zoom)) return;
  const flat = canvas.getContext('2d')!;
  const fill = flat.createLinearGradient(0, 0, canvas.width * 0.6, canvas.height);
  ink.forEach((color, i) => fill.addColorStop(i / 2, color));
  flat.fillStyle = fill;
  flat.fillRect(0, 0, canvas.width, canvas.height);
}

/** Faint fibres for paper, painted once and shared by every envelope as the CSS variable --grain. */
export function layGrain(): void {
  const size = 160;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const flat = canvas.getContext('2d')!;
  const dots = flat.createImageData(size, size);
  for (let at = 0; at < dots.data.length; at += 4) {
    const dark = Math.random() < 0.5;
    dots.data.set(dark ? [42, 26, 12, Math.random() * 14] : [255, 250, 240, Math.random() * 14], at);
  }
  flat.putImageData(dots, 0, 0);
  document.documentElement.style.setProperty('--grain', `url(${canvas.toDataURL()})`);
}

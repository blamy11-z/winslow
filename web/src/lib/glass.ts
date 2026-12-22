// Letters are seen through ribbed glass. While a letter is sealed every rib bends what is behind it, so that one sees
// there are words and cannot read them. On its day the glass turns flat, from left to right, and the words stand still.
//
// The words are drawn once and softened a few times. Then a shader looks at them through the ribs.

const VERTEX = '#version 300 es\nin vec2 a;out vec2 u;void main(){u=a*.5+.5;gl_Position=vec4(a,0.,1.);}';

const SOFTEN = `#version 300 es
precision highp float;in vec2 u;out vec4 o;uniform sampler2D from;uniform vec2 way;
void main(){vec4 sum=vec4(0.);float all=0.;for(int i=-14;i<=14;i++){float x=float(i)/14.*2.6;float g=exp(-.5*x*x);sum+=texture(from,u+way*x)*g;all+=g;}o=sum/all;}`;

// `clear` is 0 for ribbed glass and 1 for no glass at all. `edge` is how far from the top the glass begins.
const LOOK = `#version 300 es
precision highp float;in vec2 u;out vec4 o;
uniform sampler2D words,soft,softer,glow;uniform vec2 size;uniform float time,clear,edge,rib,shift;uniform vec3 inks[6];uniform vec3 page,ink;
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
vec3 dye(float x){x=clamp(x,0.,.9999)*5.;int i=int(x);return mix(inks[i],inks[i+1],smoothstep(0.,1.,fract(x)));}
float letters(vec2 at,float flatness){at.y+=shift;at=clamp(at,0.,1.);
  return mix(mix(texture(softer,at).r*1.9,texture(soft,at).r*1.25,smoothstep(0.,.6,flatness)),texture(words,at).r,smoothstep(.55,1.,flatness));}
void main(){
  float flatness=smoothstep(0.,1.,clear*1.9-u.x*.9);
  float pane=edge<=0.?1.:smoothstep(1.-edge+.01,1.-edge-.115,u.y);float bend=(1.-flatness)*pane;
  float place=u.x*size.x/rib,number=floor(place),s=fract(place)*2.-1.;
  float pull=(s*s*s*.75+s*.25)*rib*2.6*bend+(noise(vec2(number*.37,time*.12))-.5)*rib*1.4*bend;
  vec2 at=u+vec2(pull/size.x,(noise(vec2(number*.21,3.+time*.05))-.5)*rib*.9/size.y*bend);
  float seen=0.;for(int i=-2;i<=2;i++)seen+=letters(at+vec2(float(i)*rib*.11*bend/size.x,0.),flatness);seen/=5.;
  vec2 cell=vec2(number*rib,gl_FragCoord.y*size.x/float(textureSize(words,0).x))/900.;
  float hue=clamp((noise(cell*vec2(1.1,1.7)+vec2(time*.03,1.+time*.01))*.7+noise(cell*vec2(2.6,3.2)+vec2(9.,-time*.04))*.3)*1.5-.25,0.,1.);
  vec3 color=mix(dye(hue),ink,smoothstep(.45,1.,flatness));
  float light=texture(glow,clamp(at+vec2(0.,shift),0.,1.)).r;
  vec3 back=mix(page,dye(clamp(hue+.12,0.,1.)),clamp(light*2.6,0.,.6)*bend);
  vec3 c=mix(back,color,clamp(seen*mix(1.35,1.,flatness),0.,1.));
  c*=1.-bend*(.12*smoothstep(.55,1.,abs(s))*step(0.,s)+.035*(1.+s));
  c+=bend*vec3(1.,.97,.92)*(.12*smoothstep(-.3,-.8,s)*smoothstep(-1.02,-.86,s)+.02*(1.-s));
  o=vec4(c+(hash(gl_FragCoord.xy+time)-.5)*.018*bend,1.);}`;

type Vec3 = [number, number, number];
const rgb = (hex: string): Vec3 => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as Vec3;
const PAGE = rgb('#e8e4dc');
const INK = rgb('#1d1916');

/** Six inks that melt into each other. A letter keeps its set wherever it is shown. */
const DYES: string[][] = [
  ['#22404c', '#3f7480', '#8fb0a4', '#e8c98a', '#c9743f', '#6d2f36'],
  ['#4f2436', '#a5321f', '#dd6430', '#ecae52', '#c0504a', '#35606e'],
  ['#3a3f1c', '#7c8238', '#c9b04f', '#ecc27a', '#b85a34', '#4f2436'],
  ['#5a2347', '#a13c5b', '#d9776a', '#f0b98b', '#d08a3c', '#6b3a24'],
  ['#20323f', '#4b5d7a', '#8f7f9c', '#d59a90', '#e9bd7c', '#a5432b'],
  ['#5b1f1a', '#b0402a', '#e58a4a', '#f3cf8c', '#93a06a', '#2f4f4a'],
  ['#2c2a3c', '#6a4058', '#b4585a', '#e59a5c', '#edcf97', '#4c6c70'],
];

export interface Setting {
  /** Of the letters, in pixels of the page. */
  size: number;
  left: number;
  top: number;
  /** The longest line. */
  width: number;
  leading: number;
}

/** Breaks a text into lines like the browser would. An empty line stands for half a line of space. */
export function linesOf(text: string, { size, width }: Pick<Setting, 'size' | 'width'>): string[] {
  const flat = document.createElement('canvas').getContext('2d')!;
  flat.font = `500 ${size}px Gambetta, Georgia, serif`;
  flat.letterSpacing = `${-0.018 * size}px`;
  return text.split('\n').flatMap((paragraph) => {
    const lines: string[] = [];
    let line = '';
    for (const word of paragraph.split(' ')) {
      const longer = line ? `${line} ${word}` : word;
      if (line && flat.measureText(longer).width > width) {
        lines.push(line);
        line = word;
      } else line = longer;
    }
    return [...lines, line];
  });
}

function setType(text: string, width: number, height: number, density: number, setting: Setting): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(width * density);
  canvas.height = Math.round(height * density);
  const flat = canvas.getContext('2d')!;
  flat.scale(density, density);
  flat.fillRect(0, 0, width, height);
  flat.fillStyle = '#fff';
  flat.font = `500 ${setting.size}px Gambetta, Georgia, serif`;
  flat.letterSpacing = `${-0.018 * setting.size}px`;
  const step = setting.size * setting.leading;
  let y = setting.top + step / 2 + setting.size * 0.32;
  for (const line of linesOf(text, setting)) {
    if (y > height + step) break;
    flat.fillText(line, setting.left, y);
    y += line ? step : step / 2;
  }
  return canvas;
}

export interface Look {
  time?: number;
  clear?: number;
  edge?: number;
  rib?: number;
  /** Moves the words up, in pixels. */
  shift?: number;
}

/** What one pane shows, kept on the graphics card. */
export interface Words {
  textures: WebGLTexture[];
  width: number;
  height: number;
  dye: number;
}

export class Glazier {
  readonly canvas: HTMLCanvasElement;
  readonly #gl: WebGL2RenderingContext;
  readonly #soften: WebGLProgram;
  readonly #look: WebGLProgram;

  private constructor(canvas: HTMLCanvasElement, gl: WebGL2RenderingContext) {
    this.canvas = canvas;
    this.#gl = gl;
    gl.getExtension('EXT_color_buffer_float');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.#soften = this.#program(SOFTEN);
    this.#look = this.#program(LOOK);
  }

  /** `null` where the browser has no WebGL 2; the page then blurs the words by itself. */
  static on(canvas: HTMLCanvasElement): Glazier | null {
    const gl = canvas.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true });
    return gl ? new Glazier(canvas, gl) : null;
  }

  #program(fragment: string): WebGLProgram {
    const gl = this.#gl;
    const program = gl.createProgram();
    for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, fragment]] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
    }
    gl.bindAttribLocation(program, 0, 'a');
    gl.linkProgram(program);
    return program;
  }

  #texture(from: HTMLCanvasElement | [number, number]): WebGLTexture {
    const gl = this.#gl;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, !Array.isArray(from));
    if (Array.isArray(from)) gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA16F, from[0], from[1], 0, gl.RGBA, gl.HALF_FLOAT, null);
    else gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, from);
    for (const name of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, name, gl.LINEAR);
    for (const name of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, name, gl.CLAMP_TO_EDGE);
    return texture;
  }

  /** A softer copy of a texture. `reach` is in pixels of a picture that is `width` by `height`. */
  #softer(source: WebGLTexture, width: number, height: number, reach: number, shrink: number): WebGLTexture {
    const gl = this.#gl;
    const small: [number, number] = [Math.max(2, Math.round(width / shrink)), Math.max(2, Math.round(height / shrink))];
    const across = this.#texture(small);
    const both = this.#texture(small);
    const frame = gl.createFramebuffer();
    gl.useProgram(this.#soften);
    gl.viewport(0, 0, ...small);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    for (const [from, to, x, y] of [[source, across, reach / width, 0], [across, both, 0, reach / height]] as const) {
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, to, 0);
      gl.bindTexture(gl.TEXTURE_2D, from);
      gl.uniform2f(gl.getUniformLocation(this.#soften, 'way'), x, y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.deleteFramebuffer(frame);
    gl.deleteTexture(across);
    return both;
  }

  /** Puts words behind the glass. `dye` picks the inks. */
  write(text: string, dye: number, width: number, height: number, density: number, setting: Setting): Words {
    const type = setType(text, width, height, density, setting);
    const { width: w, height: h } = type;
    const em = setting.size * density;
    const words = this.#texture(type);
    const soft = this.#softer(words, w, h, em * 0.05, 1);
    const softer = this.#softer(soft, w, h, em * 0.13, 2);
    return { textures: [words, soft, softer, this.#softer(softer, w, h, em * 0.62, 4)], width: w, height: h, dye: Math.max(0, dye) % DYES.length };
  }

  forget({ textures }: Words): void {
    for (const texture of textures) this.#gl.deleteTexture(texture);
  }

  draw(words: Words, density: number, { time = 0, clear = 0, edge = 0, rib = 30, shift = 0 }: Look): void {
    const gl = this.#gl;
    const { width, height } = words;
    if (this.canvas.width !== width || this.canvas.height !== height) Object.assign(this.canvas, { width, height });
    gl.viewport(0, 0, width, height);
    gl.useProgram(this.#look);
    const at = (name: string) => gl.getUniformLocation(this.#look, name);
    ['words', 'soft', 'softer', 'glow'].forEach((name, unit) => {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, words.textures[unit]!);
      gl.uniform1i(at(name), unit);
    });
    gl.uniform2f(at('size'), width / density, height / density);
    gl.uniform1f(at('shift'), (-shift * density) / height);
    for (const [name, value] of Object.entries({ time, clear, edge, rib })) gl.uniform1f(at(name), value);
    gl.uniform3fv(at('inks'), DYES[words.dye]!.flatMap(rgb));
    gl.uniform3f(at('page'), ...PAGE);
    gl.uniform3f(at('ink'), ...INK);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

let shared: Glazier | null | undefined;
/** Browsers allow only a few WebGL canvases on a page, so all the small panes are made by one and copied. */
export const sharedGlazier = (): Glazier | null => (shared === undefined ? (shared = Glazier.on(document.createElement('canvas'))) : shared);

/**
 * Something that looks like writing, for a letter nobody can read. This page does not know its text either: the
 * lengths of the words come from the letter's number and mean nothing.
 */
export function scribble(id: number, words = 60): string {
  let state = Math.imul((Number.isInteger(id) ? id : 0) + 1, 0x9e3779b1) >>> 0;
  const next = (below: number) => {
    state = Math.imul(state ^ (state >>> 15), 0x85ebca77) >>> 0;
    state = (state ^ (state >>> 13)) >>> 0;
    return state % below;
  };
  const alphabet = 'aeionrstlhdmuc';
  const word = () => Array.from({ length: 2 + next(4) + next(4) }, () => alphabet[next(alphabet.length)]).join('');
  return `${'DESMH'[next(5)]}${word()} ${word()},\n${Array.from({ length: words }, word).join(' ')}`;
}

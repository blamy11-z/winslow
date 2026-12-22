// The two things on an envelope that are painted, not styled: the wax seal and the fibres of the paper.

// Sealing wax: a blob that ran a little over the stamp, pressed flat in the middle, with the W standing out.
const SEAL = `precision highp float; uniform vec2 R; uniform float S; uniform vec3 A;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float line(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float edge(vec2 p){vec2 d=normalize(p+1e-4);return .95+.04*(n(d*1.5+S)-.5)*2.+.014*(n(d*4.+S+7.)-.5);}
float high(vec2 p){float r=length(p);float t=edge(p)-r;
  float body=sqrt(clamp(1.-pow(1.-clamp(t/.24,0.,1.),2.),0.,1.))*.26;
  float press=smoothstep(.735,.675,r);
  body=mix(body+.02*n(p*5.+S),.17+.006*n(p*9.+S),press);
  body+=.035*exp(-pow((r-.6)/.022,2.));
  float w=min(min(line(p,vec2(-.4,.2),vec2(-.185,-.2)),line(p,vec2(-.185,-.2),vec2(0.,.1))),min(line(p,vec2(0.,.1),vec2(.185,-.2)),line(p,vec2(.185,-.2),vec2(.4,.2))));
  return body+.06*smoothstep(.082,.03,w);}
void main(){vec2 p=(gl_FragCoord.xy/R*2.-1.)*1.06; float e=.012; float f=high(p);
  vec2 g=vec2(high(p+vec2(e,0.))-high(p-vec2(e,0.)),high(p+vec2(0.,e))-high(p-vec2(0.,e)))/(2.*e);
  vec3 N=normalize(vec3(-g*.62,1.)); vec3 L=normalize(vec3(-.5,.72,.68)); vec3 H=normalize(L+vec3(0.,0.,1.));
  float d=max(dot(N,L),0.); vec3 k=A*(.46+.7*d)+vec3(1.,.95,.88)*pow(max(dot(N,H),0.),7.)*.035;
  float cover=smoothstep(0.,.022,edge(p)-length(p)); gl_FragColor=vec4(k*cover,cover);}`;

/**
 * A canvas as a CSS image with a short address. As a data URL the whole picture would stand in the styles, and the
 * browser would read all of it again for every envelope on every frame of a movement.
 */
function image(canvas: HTMLCanvasElement): string {
  const bytes = Uint8Array.from(atob(canvas.toDataURL().split(',')[1]!), (letter) => letter.charCodeAt(0));
  return `url(${URL.createObjectURL(new Blob([bytes], { type: 'image/png' }))})`;
}

const SIZE = 200;
let paint: ((seed: number, color: string) => string) | undefined;

function makeSeal(): NonNullable<typeof paint> {
  const canvas = Object.assign(document.createElement('canvas'), { width: SIZE, height: SIZE });
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true, antialias: false });
  const plain = (_: number, color: string) => `radial-gradient(circle, ${color} 66%, transparent 68%)`;
  if (!gl) return plain;
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, 'attribute vec2 a;void main(){gl_Position=vec4(a,0,1);}'], [gl.FRAGMENT_SHADER, SEAL]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, 'a');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return plain;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.uniform2f(gl.getUniformLocation(program, 'R'), SIZE, SIZE);
  return (seed, color) => {
    if (gl.isContextLost()) return plain(seed, color);
    gl.uniform1f(gl.getUniformLocation(program, 'S'), seed);
    gl.uniform3fv(gl.getUniformLocation(program, 'A'), [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16) / 255));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    return image(canvas);
  };
}

const KINDS = 5;
const seals = new Map<number, string>();
/** The seal of a letter as a CSS image. The wax runs a little differently on every one of five. */
export function wax(id: number, color: string): string {
  const kind = id % KINDS;
  let seal = seals.get(kind);
  if (!seal) seals.set(kind, (seal = (paint ??= makeSeal())(kind * 3.7 + 1.3, color)));
  return seal;
}

/** Faint fibres for paper, painted once and shared by every envelope as the CSS variable --grain. */
export function layGrain(): void {
  // Twice as fine as it is shown, for sharp screens.
  const size = 320;
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const flat = canvas.getContext('2d')!;
  const dots = flat.createImageData(size, size);
  for (let at = 0; at < dots.data.length; at += 4) {
    const strength = Math.random() * 13;
    dots.data.set(Math.random() < 0.5 ? [42, 26, 12, strength] : [255, 250, 240, strength], at);
  }
  flat.putImageData(dots, 0, 0);
  document.documentElement.style.setProperty('--grain', `${image(canvas)} 0 0 / 160px`);
}

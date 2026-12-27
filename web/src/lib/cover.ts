// Paints one large envelope, seen from the back: four folded panels of black paper, a wax seal, a red lining and the
// sheet inside. Everything that can be read lies above it as ordinary text; this file only knows shapes and light.

/** Where the parts of the envelope are, in CSS pixels of the canvas. */
export interface Shape {
  width: number;
  height: number;
  left: number;
  top: number;
  w: number;
  h: number;
  /** How far the flap reaches down, and how far its sides run straight before they lean in. */
  tip: number;
  shoulder: number;
  /** Where the edge of the pocket meets the sides of the envelope. */
  base: number;
  seal: number;
  sheet: number;
  /** Distance of the eye from the paper. */
  eye: number;
  /** Where the upper edge of the sheet is once it is out. */
  high: number;
  /** Where the sheet was folded, from its upper edge. */
  fold: number;
}

export interface Pose {
  /** The flap: 0 shut, 1 folded all the way up. */
  turn: number;
  /** How far the paper bends up while somebody pulls and the wax holds, in pixels. */
  bow: number;
  /** The wax: 0 none, up to 0.6 it spreads, up to 1 the stamp goes in. */
  stamp: number;
  /** 0 whole, 1 broken in two. */
  crack: number;
  /** How far the sheet has come out, 0 to 1. */
  out: number;
  /** How far the whole envelope has moved down to make room for the sheet, as a part of its height. */
  drop: number;
  /** The light: 0 at rest, and one more for every day that passes in a story. */
  days: number;
}

export const SHUT: Pose = { turn: 0, bow: 0, stamp: 1, crack: 0, out: 0, drop: 0, days: 0 };

/** How far the paper gives while the wax holds, as a part of the length of the flap. */
export const GIVES = 0.34;

/** Where the side panels meet, and where the pocket in front of them ends, as parts of the height. */
const SIDE = 0.5;
const POCKET = 0.47;

/** Fits an envelope into a box. `head` stays free above it, and `more` below it, for a letter longer than the box. */
export function fit(width: number, height: number, head: number, more = 0, high = Math.min(40, head * 0.45)): Shape {
  const narrow = width < height;
  const edge = narrow ? 10 : Math.min(28, Math.max(14, width * 0.0135));
  const [w, h] = [width - 2 * edge, height - head - edge];
  const seal = narrow ? Math.min(46, h * 0.062) : Math.min(76, Math.max(42, h * 0.082));
  return {
    width, height: height + more, left: edge, top: head, w, h, seal,
    tip: h * (narrow ? 0.57 : 0.605),
    shoulder: narrow ? h * 0.3 : 0,
    base: h * (narrow ? 0.7 : 0.985),
    sheet: narrow ? w - 34 : Math.min(780, w * (w < 900 ? 0.7 : 0.56)),
    eye: Math.max(w, h) * 1.7,
    high,
    fold: h * 0.28,
  };
}

/** The upper edge of the sheet for a pose, from the top of the canvas. */
export const sheetTop = ({ top, h, high }: Shape, out: number): number => top + h * 0.6 - out * (h * 0.6 + top - high);

/** How far the envelope has to move down before a sheet of this height is out as far as its last line. */
export const roomFor = ({ top, w, h, sheet, high }: Shape, height: number): number => Math.max(0.12, (high + height - top - h * SIDE * (1 - sheet / w)) / h);

export const lowered = (shape: Shape, drop: number): Shape => ({ ...shape, top: shape.top + shape.h * drop });

/** The opening of the envelope as a clip path: what is written on the sheet stops where the pocket begins. */
export const mouth = ({ left, top, w, h }: Shape): string => {
  const middle = left + w / 2;
  return `polygon(0 0, 100% 0, 100% ${top}px, ${left + w}px ${top}px, ${middle}px ${top + h * SIDE}px, ${left}px ${top}px, 0 ${top}px)`;
};

const VERTEX = 'attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FRAGMENT = `precision highp float;
uniform vec2 R; uniform float K; uniform vec4 E; uniform vec4 F; uniform vec3 S; uniform vec4 T; uniform vec4 Q; uniform float P; uniform float D; uniform sampler2D G;
const float GIVES=${GIVES}; const vec3 PAPER=vec3(.112,.095,.082), LINING=vec3(.735,.205,.115), WAX=vec3(.70,.165,.092), SHEET=vec3(.925,.875,.79);
float cover(float d){return clamp(.5-d*K,0.,1.);}
float smax(float a,float b,float k){float h=clamp(.5+.5*(a-b)/k,0.,1.);return mix(b,a,h)+k*h*(1.-h);}
float hash(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}

/* One light, up on the left. When days pass it goes over the paper from left to right, and sinks in between. */
vec3 L; float power; vec2 pool;
void daylight(){float turn=D*6.2832; float going=smoothstep(0.,.02,D);
  L=normalize(vec3(-.5*cos(turn),-.74,.95-.25*sin(turn)*going)); pool=vec2(.34+.5*(1.-cos(turn))*.5*going,.1);
  power=1.-.42*going*(.5-.5*cos(turn*2.));}
float falloff(vec2 p){vec2 q=(p-E.xy)/E.zw-pool; q.x*=1.15; return power*(.5+.92*exp(-dot(q,q)*2.1));}

float lit(vec2 q,vec3 N,float rough){vec2 u=q/300.; float e=1./512.;
  vec2 g=vec2(texture2D(G,u+vec2(e,0.)).r-texture2D(G,u-vec2(e,0.)).r,texture2D(G,u+vec2(0.,e)).r-texture2D(G,u-vec2(0.,e)).r);
  N=normalize(N-vec3(g*rough,0.)); return max(dot(N,L),0.)/L.z;}

/* Distances to the edges of the panels, negative inside. x is counted from the middle, y from the top edge. */
float edges(vec2 q){float x=sqrt(q.x*q.x+E.z*E.z*.00009); vec2 a=vec2(E.z*.5,F.y),b=vec2(0.,F.x); vec2 n=normalize(vec2(b.y-a.y,a.x));
  return smax(dot(vec2(x,q.y)-b,n),x-E.z*.5,F.y*.12+1.);}
float flap(vec2 q){return max(edges(q),-q.y);}
float side(vec2 q){float m=E.w*.5,s=2.*m/E.z; return (m-s*abs(q.x)-q.y)/sqrt(1.+s*s);}
float pocket(vec2 q){float x=sqrt(q.x*q.x+E.z*E.z*.0002); float s=2.*(F.w-F.z)/E.z; return (F.z+s*x-q.y)/sqrt(1.+s*s);}
float body(vec2 q){vec2 r=abs(q-vec2(0.,E.w*.5))-vec2(E.z,E.w)*.5+7.; return length(max(r,0.))+min(max(r.x,r.y),0.)-7.;}

/* The wax. p runs from -1 to 1 with y up; it ran a little over the stamp and is pressed flat in the middle. */
float line(vec2 p,vec2 a,vec2 b){vec2 q=p-a,d=b-a;return length(q-d*clamp(dot(q,d)/dot(d,d),0.,1.));}
float rim(vec2 p){float a=atan(p.y,p.x+1e-4),s=S.z; return .94+.024*sin(2.*a+s)+.022*sin(3.*a+s*1.7)+.011*sin(5.*a+s*2.3)+.006*sin(9.*a+s*.7);}
float high(vec2 p,float pressed){float r=length(p),t=rim(p)-r;
  float b=sqrt(clamp(1.-pow(1.-clamp(t/.26,0.,1.),2.),0.,1.))*.27;
  float flat_=smoothstep(.735,.675,r)*pressed;
  b=mix(b+.02*noise(p*5.+S.z),.165+.006*noise(p*9.+S.z),flat_); b+=.034*exp(-pow((r-.6)/.022,2.))*pressed;
  float w=min(min(line(p,vec2(-.4,.2),vec2(-.185,-.2)),line(p,vec2(-.185,-.2),vec2(0.,.1))),min(line(p,vec2(0.,.1),vec2(.185,-.2)),line(p,vec2(.185,-.2),vec2(.4,.2))));
  return b+.062*smoothstep(.082,.03,w)*pressed;}
float broken(vec2 p){return p.y+.1-.34*(noise(vec2(p.x*1.7+S.z*2.,3.))-.5)-.12*(noise(vec2(p.x*7.,9.))-.5);}
/* half: 0 the whole seal, 1 what stays on the flap, -1 what stays on the pocket */
vec4 seal(vec2 q,float half_,float size,float light){
  float grown=smoothstep(0.,.6,T.z); if(grown<=0.) return vec4(0.);
  vec2 p=q*vec2(1.,-1.)/(size*(.35+.65*grown)); if(dot(p,p)>1.4) return vec4(0.);
  float pressed=smoothstep(.62,.8,T.z),e=.014,c=broken(p);
  float a=smoothstep(0.,1.6/size,rim(p)-length(p));
  if(half_!=0.) a*=smoothstep(-.8/size,.8/size,c*half_);
  vec2 g=vec2(0.); for(int i=0;i<4;i++){float n=float(i); vec2 to=n<.5?vec2(1.,0.):n<1.5?vec2(-1.,0.):n<2.5?vec2(0.,1.):vec2(0.,-1.); g+=to*high(p+to*e,pressed);} g/=2.*e;
  vec3 N=normalize(vec3(-g.x*.66,g.y*.66,1.)); vec3 H=normalize(L+vec3(0.,0.,1.));
  vec3 k=WAX*(.34+.62*max(dot(N,L),0.)/L.z)*mix(1.,light,.5)*(1.+.05*(noise(p*9.+S.z)-.5))+vec3(1.,.8,.7)*pow(max(dot(N,H),0.),5.)*.03*light;
  if(half_!=0.) k*=1.-.45*exp(-abs(c)*size*.35)*T.w;
  return vec4(k,a)*min(1.,grown*3.);}

vec3 lining(vec2 q){float row=q.y/9.; float x=abs(fract(q.x/13.)-.5)*2.; float z=abs(fract(row+x*.55)-.5)*2.;
  return LINING*(1.-.13*smoothstep(.72,.9,z));}

void main(){
  daylight();
  vec2 p=vec2(gl_FragCoord.x,R.y-gl_FragCoord.y)/K; float mid=E.x+E.z*.5; vec2 q=vec2(p.x-mid,p.y-E.y);
  float light=falloff(p); vec4 o=vec4(0.);
  float s=sin(T.x),c=cos(T.x); vec2 eye=vec2(0.,E.w*.46);
  float den=c+s*(q.y-eye.y)/P, v=q.y/(abs(den)<1e-4?1e-4:den), t=1.-v*s/P;
  vec2 f=vec2(q.x*t,v);
  /* pulled up in the middle, held at both ends */
  float z=T.y*sin(3.1416*clamp(v/F.x,0.,1.)); if(T.y>0.){f=mix(eye,q,(P-z)/P); f.x=q.x*(P-z)/P; z=T.y*sin(3.1416*clamp(f.y/F.x,0.,1.));}
  float slope=T.y*3.1416/F.x*cos(3.1416*clamp(f.y/F.x,0.,1.));
  bool outside=den>0.;
  /* The strain, 0 to 1. It bends the panels around the wax, and under the lifted edge the red inside shines through. */
  float pull=clamp(T.y/(F.x*GIVES),0.,1.); vec2 tent=q-vec2(0.,S.x); tent=pull*.62*exp(-dot(tent,tent)/(S.y*S.y*9.))*tent/(length(tent)+S.y*.5);
  float gap=pull*pull*smoothstep(0.,.5,sin(3.1416*clamp(q.y/F.x,0.,1.)))*step(0.,q.y); float leak=gap*exp(-max(flap(f),0.)/(E.w*.02+T.y*.09));

  /* The wax: what stays on the pocket, and what the flap carries. In a loop, because a graphics card takes twice as long to build two copies. */
  float half_=T.w>0.?1.:0.; vec2 below=q-vec2(0.,S.x+T.w*2.),above=f-vec2(0.,S.x-T.w*3.); above=vec2(above.x*(1.+.05*pull),(above.y+S.y*.05*pull)/(1.+.1*pull));
  vec4 kept=vec4(0.),taken=vec4(0.); for(int i=0;i<2;i++){bool low=i==0; if(low&&T.w<=0.)continue; vec4 k=seal(low?below:above,low?-1.:half_,S.y,light); if(low)kept=k; else taken=k;}

  /* the shadow below everything */
  vec2 rest=min(p,R/K-p); float under=smoothstep(46.,-30.,body(q-vec2(0.,20.)))*smoothstep(0.,E.x,min(rest.x,rest.y)); o=vec4(0.,0.,0.,under*.55);

  /* the flap, folded up: black border, red lining */
  if(!outside&&v>0.&&t>0.){float d=flap(f); float a=cover(d); if(a>0.){
    vec3 N=vec3(0.,.16,1.); float l=light*(.72+.3*clamp(v/F.x,0.,1.));
    vec3 k=PAPER*1.05*lit(f,N,1.1)*l; float in_=cover(edges(f)+E.z*.011+2.);
    k=mix(k,lining(f)*lit(f,N,.55)*l*.86,in_); k*=mix(.5,1.,smoothstep(0.,F.x*.3,v));
    o=mix(o,vec4(k,1.),a);}}

  float b=cover(body(q)); float ds=side(q),dp=pocket(q);
  /* the inside */
  if(b>0.&&ds>-2.){vec3 k=lining(q+vec2(5.,3.))*lit(q,vec3(0.,0.,1.),.5)*light*.62; float deep=smoothstep(E.w*.34,0.,ds);
    k*=mix(1.,.3,deep); k*=mix(.5,1.,smoothstep(0.,26.,q.y)); o=mix(o,vec4(k,1.),b);}

  /* the sheet, folded once */
  if(Q.x>0.){vec2 m=vec2(q.x,p.y-Q.y); vec2 r=abs(m-vec2(0.,Q.w*.5))-vec2(Q.z,Q.w)*.5+3.; float d=length(max(r,0.))+min(max(r.x,r.y),0.)-3.;
    float shade=smoothstep(26.,-2.,d-2.)*.5; o=mix(o,vec4(0.,0.,0.,1.),shade*cover(-d)*step(0.,q.y)*b);
    float a=cover(d)*(q.y<E.w*.4?1.:b); if(a>0.){float fold=(m.y-Q.x)/3.; float crease=exp(-fold*fold);
      vec3 N=vec3(0.,.24*crease*sign(fold),1.); vec3 k=SHEET*lit(m,N,.62)*mix(.8,1.,clamp(light,0.,1.))*mix(1.,.97,crease);
      k*=1.-.42*exp(-max(min(ds,dp),0.)/(E.w*.05))*smoothstep(-E.w*.05,E.w*.03,q.y); o=mix(o,vec4(k,1.),a);}}

  /* what the flap throws on the panels below it */
  float shadow=0.; if(den>-.4){float down=c+.5*s; float vs=q.y/max(down,.05); vec2 g=vec2(q.x-.3*vs*s,vs-3.); float zz=vs*s+T.y*sin(3.1416*clamp(vs/F.x,0.,1.));
    float soft=9.+zz*.42; shadow=(1.-smoothstep(-soft*.4,soft,flap(g)-zz*.06))*step(0.,q.y)*mix(.62,.3,clamp(s,0.,1.))*smoothstep(-.4,.1,den);}

  if(b>0.){
    float as=cover(ds)*b; if(as>0.){vec3 N=vec3(vec2(sign(q.x)*-.1,.03)+tent,1.); vec3 k=PAPER*.8*lit(q+vec2(90.,40.),N,1.)*light;
      k+=PAPER*1.5*exp(-abs(ds+.6)*1.7)*light*.7; k*=1.-shadow; k*=1.-.5*exp(-max(dp,0.)/9.)*step(0.,dp); k+=LINING*leak*.62; o=mix(o,vec4(k,1.),as);}
    float ap=cover(dp)*b; if(ap>0.){vec3 N=vec3(vec2(0.,.05)+tent,1.); vec3 k=PAPER*1.02*lit(q+vec2(20.,130.),N,1.)*light*mix(1.1,.86,smoothstep(E.w*.5,E.w,q.y));
      k+=PAPER*2.1*exp(-abs(dp+.6)*1.7)*light*.8; k*=1.-shadow; k+=LINING*leak*.5; o=mix(o,vec4(k,1.),ap);}
    /* light on the outer edge of the paper */
    o.rgb+=PAPER*1.6*exp(-abs(body(q)+.7)*1.6)*light*.55*max(as,ap);
    if(T.w>0.){float dark=smoothstep(1.25,.8,length(below-vec2(2.,5.))/S.y)*.5*step(0.,-broken((below*vec2(1.,-1.))/S.y)); o.rgb*=1.-dark*b; o=mix(o,vec4(kept.rgb,1.),kept.a);}
  }

  /* the flap, from outside */
  if(outside&&v>-2.&&t>0.){float d=flap(f); float a=cover(d); if(a>0.){
    vec3 N=vec3(0.,-.035-slope*.9-s*.55,1.); vec3 k=PAPER*1.1*lit(f,N,1.)*light*mix(1.06,.93,smoothstep(0.,F.x,f.y));
    k+=PAPER*2.3*exp(-abs(d+.6)*1.7)*light; o=mix(o,vec4(k,1.),a);}
    float dark=smoothstep(1.3,.82,length(above-vec2(2.,6.))/S.y)*.5*smoothstep(.2,.7,T.z)*(half_>0.?step(0.,broken(above*vec2(1.,-1.)/S.y)):1.); o.rgb*=1.-dark*o.a;
    o=mix(o,vec4(taken.rgb,1.),taken.a);}

  o.rgb+=(hash(gl_FragCoord.xy)-.5)/255.*1.6*o.a;
  gl_FragColor=vec4(pow(max(o.rgb,0.),vec3(1.))*o.a,o.a);
}`;

let paper: HTMLCanvasElement | undefined;
/** Fibres: grain, and short threads pressed into it. The right edge continues on the left. */
function fibres(size: number): HTMLCanvasElement {
  const canvas = Object.assign(document.createElement('canvas'), { width: size, height: size });
  const flat = canvas.getContext('2d', { willReadFrequently: true })!;
  // The same paper on every visit.
  let seed = 20441222;
  const random = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const dots = flat.createImageData(size, size);
  for (let at = 0; at < dots.data.length; at += 4) {
    const tone = 112 + random() * 32;
    dots.data.set([tone, tone, tone, 255], at);
  }
  flat.putImageData(dots, 0, 0);
  flat.filter = 'blur(0.7px)';
  flat.drawImage(canvas, 0, 0);
  flat.filter = 'none';
  for (let i = 0; i < 1500; i++) {
    const [x, y, long, way, bend] = [random() * size, random() * size, 6 + random() * 26, random() * 6.283, (random() - 0.5) * 14];
    flat.strokeStyle = `rgb(${random() < 0.55 ? '255 255 255' : '0 0 0'} / ${0.05 + random() * 0.13})`;
    flat.lineWidth = 0.7 + random() * 0.9;
    for (const dx of [0, -size, size]) {
      for (const dy of [0, -size, size]) {
        const [a, b] = [x + dx, y + dy];
        if (a < -40 || b < -40 || a > size + 40 || b > size + 40) continue;
        flat.beginPath();
        flat.moveTo(a, b);
        flat.quadraticCurveTo(a + Math.cos(way) * long * 0.5 - Math.sin(way) * bend, b + Math.sin(way) * long * 0.5 + Math.cos(way) * bend, a + Math.cos(way) * long, b + Math.sin(way) * long);
        flat.stroke();
      }
    }
  }
  return canvas;
}

export interface Painter {
  /** `calm` is for a picture that stays: every pixel of a sharp screen. While something moves, fewer are enough. */
  paint(shape: Shape, pose: Pose, seed: number, calm: boolean): void;
}

/** Most pixels that are painted for one frame of a movement, and for a picture that stays. */
const QUICK = 1_900_000;
const SHARP = 9_000_000;
/** What part of that this device manages. It goes down when frames of a movement come too late, and is the same for every envelope. */
let power = 1;
let late = 0;
let before = 0;
function keepUp(): void {
  const now = performance.now();
  const gap = now - before;
  before = now;
  // A longer gap is a pause between two movements.
  if (gap > 400) return;
  late = gap > 42 ? late + 1 : Math.max(0, late - 0.5);
  if (late < 5) return;
  late = 0;
  power = Math.max(0.1, power * 0.5);
}

/**
 * Calls `ready` when it can paint, and with null where the browser has no WebGL: the page then shows plain panels.
 * On a first visit a graphics card needs up to a second to build the picture. The page does not wait for that, and its words
 * come first. Returns what gives everything back.
 */
export function painter(canvas: HTMLCanvasElement, ready: (painter: Painter | null) => void): () => void {
  let gl: WebGLRenderingContext | null = null;
  let timer: ReturnType<typeof setTimeout>;
  const frame = requestAnimationFrame(() => {
    // The card also draws the page. Asked too early, it builds the envelope first and leaves the window empty.
    timer = setTimeout(() => {
      gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true });
      if (!gl) return ready(null);
      const program = build(gl);
      const built = gl.getExtension('KHR_parallel_shader_compile');
      const look = () => {
        if (built && !gl!.isContextLost() && !gl!.getProgramParameter(program, built.COMPLETION_STATUS_KHR)) timer = setTimeout(look, 12);
        else ready(gl!.getProgramParameter(program, gl!.LINK_STATUS) ? equip(canvas, gl!, program) : null);
      };
      look();
    }, 40);
  });
  return () => {
    cancelAnimationFrame(frame);
    clearTimeout(timer);
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  };
}

/** For a page that shows an envelope only after a click: the card builds the picture now, and has it when it is needed. */
export function warm(): () => void {
  const free = painter(document.createElement('canvas'), (brush) => {
    brush?.paint(fit(64, 48, 0), SHUT, 0, true);
    setTimeout(free, 1000);
  });
  return free;
}

let asked = false;
function build(gl: WebGLRenderingContext): WebGLProgram {
  // Without a graphics card the processor paints every pixel. The question holds the page, so it is asked once.
  const card = !asked && gl.getExtension('WEBGL_debug_renderer_info');
  asked = true;
  if (card && /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(card.UNMASKED_RENDERER_WEBGL)))) power = Math.min(power, 0.12);
  const program = gl.createProgram()!;
  for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, FRAGMENT]] as const) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (import.meta.env.DEV && !gl.getShaderParameter(shader, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(shader));
    gl.attachShader(program, shader);
  }
  gl.bindAttribLocation(program, 0, 'a');
  gl.linkProgram(program);
  return program;
}

function equip(canvas: HTMLCanvasElement, gl: WebGLRenderingContext, program: WebGLProgram): Painter {
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, (paper ??= fibres(512)));
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  const at = (name: string) => gl.getUniformLocation(program, name);
  const [R, K, E, F, S, T, Q, P, D] = ['R', 'K', 'E', 'F', 'S', 'T', 'Q', 'P', 'D'].map(at);

  return {
    paint(shape, pose, seed, calm) {
      if (gl.isContextLost()) return;
      if (!calm) keepUp();
      const { width, height, left, top, w, h } = shape;
      const sharp = Math.min(2, devicePixelRatio || 1);
      const scale = Math.min(sharp, Math.sqrt(((calm ? SHARP : QUICK) * power) / (width * height)));
      const [x, y] = [Math.round(width * scale), Math.round(height * scale)];
      if (canvas.width !== x || canvas.height !== y) Object.assign(canvas, { width: x, height: y });
      gl.viewport(0, 0, x, y);
      gl.uniform2f(R!, x, y);
      gl.uniform1f(K!, x / width);
      gl.uniform4f(E!, left, top, w, h);
      gl.uniform4f(F!, shape.tip, shape.shoulder, h * POCKET, shape.base);
      gl.uniform3f(S!, shape.tip - shape.seal * 0.2, shape.seal, (seed % 7) * 3.7 + 1.3);
      gl.uniform4f(T!, pose.turn * Math.PI, pose.bow, pose.stamp, pose.crack);
      gl.uniform4f(Q!, pose.out > 0.001 ? shape.fold : 0, sheetTop(shape, pose.out), shape.sheet, Math.max(h * 1.25, top + h * 0.8 - shape.high));
      gl.uniform1f(P!, shape.eye);
      gl.uniform1f(D!, pose.days);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}

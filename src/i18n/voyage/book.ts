// All distances are in book units. The poster and live canvas use the same
// orthographic projection, folds and lighting so the swap keeps its silhouette.
import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh,
  MeshBasicMaterial, OrthographicCamera, PlaneGeometry, Scene, ShaderMaterial,
  WebGLRenderer, type Vector3Tuple,
} from 'three';

type Point = Vector3Tuple;
const tau = 2 * Math.PI;
const cream = '#fff8e6';

// Batch the hard edges into one vertex-coloured mesh per moving part.
class Paper {
  positions: number[] = [];
  colors: number[] = [];

  face(points: Point[], paint: string | string[]) {
    for (let i = 2; i < points.length; i++) {
      for (const index of [0, i - 1, i]) {
        this.positions.push(...points[index]);
        this.colors.push(...new Color(typeof paint === 'string' ? paint : paint[index]).toArray());
      }
    }
  }

  mesh() {
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3));
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3));
    return new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, side: DoubleSide }));
  }
}

function binding() {
  const book = new Paper();
  for (const side of [-1, 1]) {
    // Fanned page edges, cloth cover, gilt rule and central gutter.
    const leaves = 14;
    for (let layer = -1; layer <= leaves; layer++) {
      const cover = layer === -1, height = Math.max(0, layer) / leaves;
      const halfWidth = cover ? 3.92 : 3.71 + height * .08;
      const depth = cover ? 2.27 : 2.12 + height * .035;
      const edge = cover ? '#132d65' : layer === leaves ? '#fff5de' : layer % 3 ? '#e3cfae' : '#bda787';
      function page(x: number, z: number, lower = false): Point {
        const curl = .28 * (1 - Math.exp(-8 * x)) - .14 * x * x;
        const y = cover ? -.08 - (lower ? .13 : 0)
          : .31 * height + curl * (.25 + .75 * height) - (lower ? .036 : 0);
        return [side * x * halfWidth, y, z * depth];
      }
      for (let i = 0; i < 24; i++) {
        const x = i / 24, u = (i + 1) / 24;
        book.face([page(x,1), page(u,1), page(u,1,true), page(x,1,true)], edge);
        if (cover || layer === leaves) {
          const shade = (v: number) => cover ? '#2352a7' : v < .02 ? '#b39f81' : v < .16 ? '#f6e9d1' : cream;
          book.face([page(x,1), page(u,1), page(u,-1), page(x,-1)], [shade(x),shade(u),shade(u),shade(x)]);
        }
      }
      book.face([page(1,1),page(1,-1),page(1,-1,true),page(1,1,true)], cover ? '#102955' : layer % 3 ? '#c9b28f' : '#a28d72');
    }
  }
  // A folded silk bookmark emerges from the signature, not the surface of the water.
  book.face([[-2,.37,2.15],[-1.54,.36,2.15],[-1.58,.1,2.33],[-2.04,.1,2.33]], ['#6cafff','#3788ff','#144db8','#1f64db']);
  book.face([[-1.81,-.17,2.54],[-2.04,.1,2.33],[-1.58,.1,2.33],[-1.68,-.27,2.7]], '#154fc9');
  book.face([[-1.81,-.17,2.54],[-2.1,-.27,2.7],[-2.04,.1,2.33]], '#296be8');
  return book.mesh();
}

function vessel() {
  const boat = new Paper();
  // Folded fore and aft triangles meet at the keel. Interior facets stay visible
  // from the steeper camera used on the Academy page.
  const bow: Point = [1.25,.66,0], stern: Point = [-1.18,.59,0];
  const apex: Point = [-.08,1.22,0];
  for (const side of [-1, 1]) {
    const rim: Point = [-.03,.35,.42*side];
    const keel: Point = [-.01,-.08,.2*side];
    const front: Point = [.65,-.04,.12*side], rear: Point = [-.68,-.04,.12*side];
    boat.face([stern, rim, keel, rear], ['#fffdf4','#c6dbef','#9ebdd9','#bad6ed']);
    boat.face([rim,bow,front,keel], ['#fff7dd','#ffffff','#e6e1ce','#fcf7ed']);
    boat.face([stern,[-.5,.24,0],rim], '#688fc6');
    boat.face([rim,[.54,.24,0],bow], '#adc9ef');
    boat.face([[-.62,.26,0],apex,[-.02,.26,.27*side]], ['#d1e0ed','#ffffff','#a4bddb']);
    boat.face([apex,[.61,.26,0],[-.02,.26,.27*side]], ['#fffefa','#faf3dd','#fffdf4']);
  }
  return boat.mesh();
}

function lighthouse() {
  const rock = new Paper();
  function ring(x: number, y: number, z: number, height: number, base: number, top: number, tint: string, facets = 14) {
    const point = (angle: number, r: number, h: number): Point => [x+r*Math.cos(angle),y+h,z+r*Math.sin(angle)];
    for (let i=0; i<facets; i++) {
      const a=tau*i/facets, b=tau*(i+1)/facets;
      const color = new Color(tint).multiplyScalar(.48+.52*Math.cos(a-2.55)**2);
      rock.face([point(a,base,0),point(b,base,0),point(b,top,height),point(a,top,height)], '#'+color.getHexString());
      rock.face([[x,y+height,z],point(a,top,height),point(b,top,height)],tint);
    }
  }
  ring(0,0,0,.24,.76,.55,'#b59b77',9);
  ring(-.49,0,.17,.34,.38,.16,'#dfc9a1',6);
  ring(.42,0,.35,.21,.38,.21,'#f2deb4',7);
  ring(-.79,0,.52,.15,.23,.12,'#f6e1bb',5);
  ring(0,.24,0,.42,.3,.25,cream);
  ring(0,.66,0,.24,.25,.22,'#1d62d9');
  ring(0,.9,0,.31,.22,.19,cream);
  ring(0,1.21,0,.085,.31,.31,'#123970');
  ring(0,1.295,0,.25,.18,.18,'#ffce4d');
  ring(0,1.545,0,.23,.3,.02,'#2056bd');
  return rock.mesh();
}

function sea() {
  // Thin reflections break across multiple scales. A pair of diverging wave
  // fronts and a soft contact shadow follow the actual keel in world space.
  const surface = new PlaneGeometry(6.98,3.69,76,44);
  surface.rotateX(-Math.PI/2);
  return new Mesh(surface, new ShaderMaterial({
    uniforms: { t:{value:0}, keel:{value:0} },
    vertexShader: `
      uniform float t;
      varying vec2 p;
      void main() {
        p = position.xz;
        float swell = .032*sin(p.y*6.+p.x*2.+t)+.019*sin(p.x*5.-p.y*9.-t*2.);
        vec3 v = position;
        v.y += swell-.15*exp(-abs(p.x)*6.)-.078*pow(abs(p.x)/3.5,3.);
        gl_Position = projectionMatrix*modelViewMatrix*vec4(v,1.);
      }`,
    fragmentShader: `
      uniform float t, keel;
      varying vec2 p;
      void main(){
        vec2 q = p - vec2(keel, .22);
        float rip = sin(p.x*6.+p.y*4.+t)+.45*sin(p.x*13.-p.y*9.-t*2.);
        float wave = sin(27.*p.y + 1.6*rip + t*2.)*.5+.5;
        float shallows = smoothstep(0.,1.,.5-.18*p.x-.17*p.y+.04*rip);
        vec3 col = mix(vec3(.033,.22,.64),vec3(.07,.69,.89),shallows);
        col += .038*rip + .04*wave;
        float edge = min(3.49-abs(p.x),1.845-abs(p.y));
        col += .13*exp(-edge*8.);
        col *= 1.-.23*exp(-abs(p.x)*5.);
        float island = length((p-vec2(2.31,-.84))*vec2(.89,1.));
        col += vec3(.05,.42,.24)*exp(-island*island*.92);
        float wake = abs(q.y) + .32*q.x;
        float foam = exp(-pow(abs(wake-.10+.026*rip)*20.,2.))*smoothstep(.0,1.,-q.x)*smoothstep(-3.,-1.,q.x);
        float fleck = smoothstep(.94,1.,wave)*smoothstep(.75,1.6,rip);
        col += vec3(.72,.8,.81)*(fleck+foam*.83+smoothstep(.90,1.,sin(island*32.-t*2.+rip))*exp(-pow(abs(island-.8)*3.,2.))*.63);
        col *= 1.-.30*exp(-pow(length((p-vec2(2.57,-.71))*vec2(1.,1.4)),2.));
        col *= 1.-.6*exp(-q.x*q.x*1.7-q.y*q.y*8.);
        gl_FragColor=vec4(col,1.);
      }`,
  }));
}

export function createBook(canvas: HTMLCanvasElement, overhead = false) {
  const gl = canvas.getContext('webgl2', { alpha:true, antialias:true, powerPreference:'low-power' });
  if (!gl) return null;
  const renderer = new WebGLRenderer({ canvas, context:gl, alpha:true, antialias:true });
  const scene = new Scene();
  const w = 9.25, h = w * (overhead ? .74 : .58);
  const camera = new OrthographicCamera(-w/2,w/2,h/2,-h/2,.1,60);
  camera.position.set(overhead ? -.85 : 2.4, overhead ? 16 : 7.2, 11);
  camera.lookAt(0,.43,0);
  const water = sea(), boat = new Group(), beacon = lighthouse();
  water.position.y = .65;
  beacon.position.set(2.31,.52,-.84);
  boat.add(vessel());
  scene.add(binding(),water,beacon,boat);
  return {
    draw(width:number, seconds:number, destination:number) {
      const height = Math.round(width*h/w);
      if (canvas.width !== width || canvas.height !== height) renderer.setSize(width, height, false);
      const angle = seconds * tau / 5;
      const x = -1.12 + destination * 1.82;
      boat.position.set(x,.625+.034*Math.sin(2*angle),.22);
      boat.rotation.set(.06*Math.cos(angle*2),.11+.035*Math.sin(angle),.04*Math.sin(angle*3));
      water.material.uniforms.keel.value = x;
      water.material.uniforms.t.value = angle;
      renderer.render(scene,camera);
    },
    dispose() {
      scene.traverse(part => {
        if (part instanceof Mesh) {
          part.geometry.dispose();
          part.material.dispose();
        }
      });
      renderer.dispose();
    },
  };
}

import {
  BACKDROP_FRAG,
  BACKDROP_VERT,
  ORNAMENT_FRAG,
  ORNAMENT_VERT,
  PARTICLE_FRAG,
  PARTICLE_VERT,
} from './shaders';
import { CONFETTI, INK_LIGHT, LABELS, MATERIAL, WORLDS, type RGB, type World } from './palette';

export interface OrnamentSpec {
  material: number;
  tint: RGB;
  ink?: RGB;
  label?: string;
  /** Уровень шампанского, 0…1. */
  level?: number;
  /** Насколько бурно идут пузырьки, 0…1. */
  heat?: number;
  /** Висит на нити от верхнего края экрана. */
  hang?: boolean;
  /** Поворачивается за указателем. */
  look?: boolean;
  /** Отбрасывает зайчики на шёлк. */
  sparkle?: boolean;
  entry?: 'drop' | 'pop';
  delay?: number;
}

interface Body {
  id: string;
  el: HTMLElement | null;
  spec: OrnamentSpec;
  placed: boolean;
  wait: number;
  leaving: boolean;
  falling: boolean;
  age: number;
  x: number; y: number; r: number;
  vx: number; vy: number; vr: number;
  alpha: number;
  spin: number; spinV: number; spinTo: number;
  tilt: number;
  hover: number; hovered: boolean;
  theta: number; thetaV: number;
  length: number;
  slosh: number; sloshV: number;
  material: number; previous: number; mix: number;
  tint: RGB; ink: RGB;
  level: number; heat: number;
  seed: number;
}

interface Foil {
  x: number; y: number; vx: number; vy: number;
  size: number; rot: number; rotV: number;
  color: RGB; life: number;
}

const FLOATS = 24;
const MAX_QUADS = 72;
const MAX_POINTS = 700;
const SNOW = 90;
const TAU = Math.PI * 2;

const reducedMotion =
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;

function compile(gl: WebGL2RenderingContext, vert: string, frag: string): WebGLProgram {
  const program = gl.createProgram()!;
  const sources: [number, string][] = [
    [gl.VERTEX_SHADER, vert],
    [gl.FRAGMENT_SHADER, frag],
  ];
  for (const [type, source] of sources) {
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS) && !gl.isContextLost()) {
      throw new Error(gl.getShaderInfoLog(shader) ?? 'shader');
    }
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS) && !gl.isContextLost()) {
    throw new Error(gl.getProgramInfoLog(program) ?? 'link');
  }
  return program;
}

const approach = (from: number, to: number, rate: number, dt: number) =>
  to + (from - to) * Math.exp(-rate * dt);

/**
 * Сцена живёт отдельно от React: компоненты сообщают, где должен лежать шар,
 * а пружины сами довозят его туда. Поэтому один и тот же шар перелетает
 * с доски на экран вопроса и становится бокалом-таймером.
 */
class Stage {
  private bodies = new Map<string, Body>();
  private foil: Foil[] = [];
  private world: World = 'ruby';
  private calm = 0.4;
  private light = structuredClone(WORLDS.ruby);
  private calmNow = 0.4;
  private pointer = { x: 0, y: 0, px: -1e4, py: -1e4, vx: 0 };
  private pointerNow = { x: 0, y: 0 };
  private disco = { x: 0.5, y: 0.5, r: 0.1, power: 0 };
  private time = 0;
  private last = 0;
  private frame = 0;
  private raf = 0;
  private quality = 1;
  private slow = 0;
  private scrollY = 0;
  private snap = false;
  private quads = new Float32Array(MAX_QUADS * FLOATS);
  private points = new Float32Array(MAX_POINTS * 9);
  private snow = Array.from({ length: SNOW }, () => ({
    x: Math.random(),
    y: Math.random(),
    z: Math.random(),
    phase: Math.random() * TAU,
  }));

  mount(id: string, el: HTMLElement) {
    const existing = this.bodies.get(id);
    if (existing) {
      existing.el = el;
      existing.leaving = false;
      existing.falling = false;
      existing.hovered = false;
      existing.spinTo = Math.round(existing.spinTo / TAU) * TAU;
      existing.alpha = 1;
      return;
    }
    this.bodies.set(id, {
      id, el,
      spec: { material: MATERIAL.gloss, tint: [1, 1, 1] },
      placed: false, wait: 0, leaving: false, falling: false, age: 0,
      x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0,
      alpha: 1, spin: 0, spinV: 0, spinTo: 0, tilt: 0,
      hover: 0, hovered: false, theta: 0, thetaV: 0, length: 0,
      slosh: 0, sloshV: 0,
      material: -1, previous: 0, mix: 1,
      tint: [1, 1, 1], ink: INK_LIGHT, level: 1, heat: 0,
      seed: Math.random() * TAU,
    });
  }

  update(id: string, spec: OrnamentSpec) {
    const body = this.bodies.get(id);
    if (!body) return;
    if (body.material === -1) {
      body.material = spec.material;
      body.previous = spec.material;
      body.tint = [...spec.tint];
      body.ink = [...(spec.ink ?? INK_LIGHT)];
      body.level = spec.level ?? 1;
      body.wait = reducedMotion ? 0 : (spec.delay ?? 0);
    } else if (spec.material !== body.material) {
      body.previous = body.material;
      body.material = spec.material;
      body.mix = 0;
      body.level = spec.level ?? 1;
      if (!body.hovered) body.spinTo += TAU;
    }
    body.spec = spec;
  }

  unmount(id: string, el: HTMLElement) {
    const body = this.bodies.get(id);
    if (!body || body.el !== el) return;
    body.el = null;
    body.leaving = true;
    body.hovered = false;
  }

  /** Фокус с пульта вместо мыши: на него смотрит кот и поворачивается свет. */
  point(x: number, y: number) {
    this.pointer.px = x;
    this.pointer.py = y;
    this.pointer.x = (x / innerWidth) * 2 - 1;
    this.pointer.y = 1 - (y / innerHeight) * 2;
  }

  hover(id: string, hovered: boolean) {
    const body = this.bodies.get(id);
    if (!body) return;
    if (hovered && !body.hovered && !reducedMotion) body.spinTo += TAU;
    body.hovered = hovered;
  }

  setWorld(world: World, calm: number) {
    this.world = world;
    this.calm = calm;
  }

  /** Залп фольги из точки экрана. */
  burst(x: number, y: number, amount = 70, spread = 1) {
    if (reducedMotion) return;
    for (let i = 0; i < amount && this.foil.length < MAX_POINTS; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.5 * spread;
      const speed = (380 + Math.random() * 820) * (0.7 + spread * 0.3);
      this.foil.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 9 + Math.random() * 13,
        rot: Math.random() * TAU,
        rotV: (Math.random() - 0.5) * 9,
        color: CONFETTI[Math.floor(Math.random() * CONFETTI.length)],
        life: 2.6 + Math.random() * 1.8,
      });
    }
  }

  /** Дождь из фольги по всей ширине. */
  shower(amount = 160) {
    if (reducedMotion) return;
    for (let i = 0; i < amount && this.foil.length < MAX_POINTS; i++) {
      this.foil.push({
        x: Math.random() * innerWidth,
        y: -20 - Math.random() * innerHeight * 0.9,
        vx: (Math.random() - 0.5) * 60,
        vy: 60 + Math.random() * 120,
        size: 9 + Math.random() * 14,
        rot: Math.random() * TAU,
        rotV: (Math.random() - 0.5) * 7,
        color: CONFETTI[Math.floor(Math.random() * CONFETTI.length)],
        life: 7 + Math.random() * 4,
      });
    }
  }

  start(backCanvas: HTMLCanvasElement, frontCanvas: HTMLCanvasElement): () => void {
    const options: WebGLContextAttributes = {
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    };
    const back = backCanvas.getContext('webgl2', { ...options, alpha: false });
    const front = frontCanvas.getContext('webgl2', {
      ...options,
      alpha: true,
      premultipliedAlpha: true,
    });
    if (!back || !front) throw new Error('WebGL2 недоступен');

    const drawBack = this.setupBackdrop(back, backCanvas);
    const drawFront = this.setupFront(front, frontCanvas);

    const onMove = (event: PointerEvent) => {
      this.pointer.vx += event.movementX;
      this.pointer.px = event.clientX;
      this.pointer.py = event.clientY;
      this.pointer.x = (event.clientX / innerWidth) * 2 - 1;
      this.pointer.y = 1 - (event.clientY / innerHeight) * 2;
    };
    const onResize = () => {
      this.snap = true;
    };
    addEventListener('pointermove', onMove, { passive: true });
    addEventListener('resize', onResize);

    this.last = performance.now();
    this.scrollY = scrollY;
    const tick = (now: number) => {
      this.raf = requestAnimationFrame(tick);
      const elapsed = (now - this.last) / 1000;
      this.last = now;
      const dt = Math.min(elapsed, 1 / 20);
      this.time += reducedMotion ? 0 : dt;
      this.frame++;
      this.watchQuality(elapsed);
      this.simulate(dt);
      // На слабом железе шёлк обновляется через кадр: он движется медленно
      if (this.quality > 0.6 || this.frame % 2 === 0) drawBack();
      drawFront();
    };
    this.raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(this.raf);
      removeEventListener('pointermove', onMove);
      removeEventListener('resize', onResize);
    };
  }

  /** Если кадры не успевают, снижаем разрешение, а не плавность. */
  private watchQuality(elapsed: number) {
    if (elapsed > 0.25 || document.hidden) return;
    this.slow = this.slow * 0.96 + (elapsed > 1 / 42 ? 0.04 : 0);
    if (this.slow > 0.6 && this.frame > 90 && this.quality > 0.4) {
      this.quality = Math.max(0.4, this.quality - 0.2);
      this.slow = 0;
    }
  }

  private simulate(dt: number) {
    const target = WORLDS[this.world];
    const rate = reducedMotion ? 30 : 2.6;
    for (const key of Object.keys(target) as (keyof typeof target)[]) {
      for (let i = 0; i < 3; i++) {
        this.light[key][i] = approach(this.light[key][i], target[key][i], rate, dt);
      }
    }
    this.calmNow = approach(this.calmNow, this.calm, rate, dt);
    this.pointerNow.x = approach(this.pointerNow.x, this.pointer.x, 5, dt);
    this.pointerNow.y = approach(this.pointerNow.y, this.pointer.y, 5, dt);

    const scrolled = scrollY - this.scrollY;
    this.scrollY = scrollY;
    let disco: Body | null = null;

    for (const body of this.bodies.values()) {
      body.age += dt;
      if (body.wait > 0) {
        body.wait -= dt;
        continue;
      }
      if (body.leaving) {
        if (!body.falling) {
          // Толчок только тем, кто правда падает: шар мог просто переехать на другой экран
          body.falling = true;
          body.age = 0;
          body.vx += (Math.random() - 0.5) * 220;
          body.vy = Math.min(body.vy, 0) - 120 - Math.random() * 120;
          body.spinTo += (Math.random() - 0.5) * 6;
        }
        body.vy += 3600 * dt;
        body.y += body.vy * dt;
        body.x += body.vx * dt;
        body.alpha = Math.max(0, body.alpha - dt * (body.y > innerHeight ? 4 : 0.7));
        if (reducedMotion || body.alpha <= 0 || body.y - body.r > innerHeight + 80 || !body.placed) {
          this.bodies.delete(body.id);
          continue;
        }
      } else if (body.el) {
        this.settle(body, dt, scrolled);
        if (body.spec.sparkle) disco = body;
      }
      this.dress(body, dt);
    }
    this.pointer.vx *= Math.exp(-9 * dt);
    this.snap = false;

    this.disco.power = approach(this.disco.power, disco ? 1 : 0, 2.2, dt);
    if (disco) {
      this.disco.x = disco.x / innerWidth;
      this.disco.y = 1 - disco.y / innerHeight;
      this.disco.r = disco.r / innerHeight;
    }

    for (const piece of this.foil) {
      const drag = Math.exp(-1.5 * dt);
      piece.vx = piece.vx * drag + Math.sin(this.time * 2 + piece.rot) * 26 * dt;
      piece.vy = piece.vy * drag + 420 * dt;
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      piece.rot += piece.rotV * dt;
      piece.life -= dt;
    }
    this.foil = this.foil.filter(piece => piece.life > 0 && piece.y < innerHeight + 40);
  }

  private settle(body: Body, dt: number, scrolled: number) {
    const rect = body.el!.getBoundingClientRect();
    if (!rect.width) return;
    const r = Math.min(rect.width, rect.height) / 2;
    const cx = rect.left + rect.width / 2;
    let cy = rect.top + rect.height / 2;
    const { spec } = body;

    if (!body.placed) {
      body.placed = true;
      body.x = cx;
      body.y = spec.entry === 'pop' ? cy : -r * 2.4;
      body.r = spec.entry === 'pop' ? 0 : r;
      body.length = cy + 40;
      if (spec.hang) body.theta = (Math.random() - 0.5) * 0.35;
    }
    if (this.snap || reducedMotion) {
      body.x = cx; body.y = cy; body.r = r;
      body.vx = body.vy = body.vr = 0;
    }
    body.y -= scrolled;

    if (spec.look && !reducedMotion) cy += Math.sin(this.time * 1.4) * r * 0.025;

    const k = 150;
    const damping = spec.entry === 'drop' && body.age < 2 ? 15 : 21;
    const steps = 2;
    const h = dt / steps;
    const goal = r * (1 + body.hover * 0.07);
    for (let i = 0; i < steps; i++) {
      body.vx += ((cx - body.x) * k - body.vx * damping) * h;
      body.vy += ((cy - body.y) * k - body.vy * damping) * h;
      body.vr += ((goal - body.r) * k - body.vr * damping) * h;
      body.x += body.vx * h;
      body.y += body.vy * h;
      body.r = Math.max(0, body.r + body.vr * h);
    }

    if (spec.hang && !reducedMotion) {
      const near = Math.hypot(this.pointer.px - body.x, this.pointer.py - body.y) < body.r * 1.2;
      if (near) body.thetaV += this.pointer.vx * 0.0011;
      body.thetaV += (-body.theta * 5.2 - body.thetaV * 0.75 + Math.sin(this.time * 0.9 + body.seed) * 0.035) * dt;
      body.theta = Math.max(-0.4, Math.min(0.4, body.theta + body.thetaV * dt));
    } else {
      body.theta = approach(body.theta, 0, 6, dt);
    }

    body.sloshV += (-body.slosh * 60 - body.sloshV * 3.2 - body.vx * 0.012) * dt;
    body.slosh = Math.max(-0.35, Math.min(0.35, body.slosh + body.sloshV * dt));

    const level = spec.level ?? 1;
    const gap = level - body.level;
    body.level += Math.sign(gap) * Math.min(Math.abs(gap), dt * (Math.abs(gap) > 0.12 ? 1.4 : 1 / 14.5));
  }

  private dress(body: Body, dt: number) {
    const { spec } = body;
    body.hover = approach(body.hover, body.hovered ? 1 : 0, 9, dt);
    body.mix = Math.min(1, body.mix + dt / 0.7);
    for (let i = 0; i < 3; i++) {
      body.tint[i] = approach(body.tint[i], spec.tint[i], 5, dt);
      body.ink[i] = approach(body.ink[i], (spec.ink ?? INK_LIGHT)[i], 5, dt);
    }
    body.heat = approach(body.heat, spec.heat ?? 0, 3, dt);

    let spinTo = body.spinTo;
    let tiltTo = Math.sin(this.time * 0.7 + body.seed) * 0.03 + this.pointerNow.y * -0.05;
    if (spec.look) {
      const dx = (this.pointer.px - body.x) / innerWidth;
      const dy = (this.pointer.py - body.y) / innerHeight;
      const seen = this.pointer.px > -1e3;
      const wander = Math.sin(this.time * 0.6) * 0.28;
      spinTo += seen ? Math.max(-0.5, Math.min(0.5, dx * 1.3)) : wander;
      tiltTo = seen ? Math.max(-0.35, Math.min(0.35, dy * 0.9)) : 0;
    } else if (!body.leaving) {
      spinTo -= this.pointerNow.x * 0.1;
    }
    const k = body.leaving ? 20 : 34;
    body.spinV += ((spinTo - body.spin) * k - body.spinV * 9.5) * dt;
    body.spin += body.spinV * dt;
    body.tilt = approach(body.tilt, tiltTo, 6, dt);
  }

  private setupBackdrop(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement) {
    const program = compile(gl, BACKDROP_VERT, BACKDROP_FRAG);
    gl.useProgram(program);
    const triangle = gl.createVertexArray();
    gl.bindVertexArray(triangle);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    const at = (name: string) => gl.getUniformLocation(program, name);
    const dust = this.setupDust(gl);
    const u = {
      res: at('uRes'), time: at('uTime'), deep: at('uDeep'), mid: at('uMid'),
      sheen: at('uSheen'), calm: at('uCalm'), pointer: at('uPointer'), disco: at('uDisco'),
    };
    return () => {
      const scale = 0.62 * Math.max(0.5, this.quality);
      const w = Math.max(2, Math.round(innerWidth * scale));
      const h = Math.max(2, Math.round(innerHeight * scale));
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.disable(gl.BLEND);
      gl.useProgram(program);
      gl.bindVertexArray(triangle);
      gl.uniform2f(u.res, w, h);
      gl.uniform1f(u.time, this.time + 12);
      gl.uniform3fv(u.deep, this.light.deep);
      gl.uniform3fv(u.mid, this.light.mid);
      gl.uniform3fv(u.sheen, this.light.sheen);
      gl.uniform1f(u.calm, this.calmNow);
      gl.uniform2f(u.pointer, this.pointerNow.x, this.pointerNow.y);
      gl.uniform4f(u.disco, this.disco.x, this.disco.y, this.disco.r, this.disco.power);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      dust(this.writeSnow(), scale);
    };
  }

  private setupFront(gl: WebGL2RenderingContext, canvas: HTMLCanvasElement) {
    const program = compile(gl, ORNAMENT_VERT, ORNAMENT_FRAG);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(program, 'aPos');
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    const quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.quads.byteLength, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 6; i++) {
      const loc = gl.getAttribLocation(program, `i${i}`);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, 4, gl.FLOAT, false, FLOATS * 4, i * 16);
      gl.vertexAttribDivisor(loc, 1);
    }

    const dust = this.setupDust(gl);

    const texture = gl.createTexture();
    const upload = () => {
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawLabels());
      gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    };
    upload();
    document.fonts.load(`700 100px ${DISPLAY_FONT}`, '0123456789').then(upload, () => {});

    const at = (name: string) => gl.getUniformLocation(program, name);
    const u = {
      view: at('uView'), time: at('uTime'), dpr: at('uDpr'), floor: at('uFloor'),
      sky: at('uSky'), key: at('uKey'), pointer: at('uPointer'),
    };

    return () => {
      const dpr = Math.min(devicePixelRatio || 1, 2) * this.quality;
      const w = Math.round(innerWidth * dpr);
      const h = Math.round(innerHeight * dpr);
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w;
        canvas.height = h;
      }
      gl.viewport(0, 0, w, h);
      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);

      const count = this.writeQuads();
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.bindTexture(gl.TEXTURE_2D, texture);
      gl.bindBuffer(gl.ARRAY_BUFFER, quadBuffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.quads, 0, count * FLOATS);
      gl.uniform2f(u.view, innerWidth, innerHeight);
      gl.uniform1f(u.time, this.time);
      gl.uniform1f(u.dpr, dpr);
      gl.uniform3fv(u.floor, this.light.floor);
      gl.uniform3fv(u.sky, this.light.sky);
      gl.uniform3fv(u.key, this.light.key);
      gl.uniform2f(u.pointer, this.pointerNow.x, this.pointerNow.y);
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count);

      dust(this.writeFoil(), dpr);
    };
  }

  /** Точки: снег рисуется под текстом, фольга поверх всего. */
  private setupDust(gl: WebGL2RenderingContext) {
    const program = compile(gl, PARTICLE_VERT, PARTICLE_FRAG);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, this.points.byteLength, gl.DYNAMIC_DRAW);
    [4, 4, 1].forEach((size, i) => {
      const loc = gl.getAttribLocation(program, `a${i}`);
      gl.enableVertexAttribArray(loc);
      gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 36, i * 16);
    });
    const view = gl.getUniformLocation(program, 'uView');
    const ratio = gl.getUniformLocation(program, 'uDpr');
    return (count: number, dpr: number) => {
      if (!count) return;
      gl.enable(gl.BLEND);
      gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.points, 0, count * 9);
      gl.uniform2f(view, innerWidth, innerHeight);
      gl.uniform1f(ratio, dpr);
      gl.drawArrays(gl.POINTS, 0, count);
    };
  }

  private writeQuads(): number {
    let n = 0;
    const put = (...values: number[]) => {
      if (n < MAX_QUADS) this.quads.set(values, n++ * FLOATS);
    };
    const bodies = [...this.bodies.values()]
      .filter(body => body.placed && body.r > 0.5)
      .sort((a, b) => a.r - b.r);

    for (const body of bodies) {
      const { spec, r } = body;
      let x = body.x;
      let y = body.y;
      if (spec.hang) {
        // Маятник: точка подвеса над верхним краем экрана
        const anchorX = body.x;
        const anchorY = -40;
        const length = body.leaving ? body.length : body.y - anchorY;
        const theta = body.theta;
        if (!body.leaving) {
          x = anchorX - Math.sin(theta) * length;
          y = anchorY + Math.cos(theta) * length;
          body.length = length;
        }
        const lift = body.leaving ? body.age * body.age * 2600 : 0;
        // На узком экране шары висят в два ряда, поэтому нити короткие
        const end = Math.max(0, length - r * 1.3);
        const start = innerWidth < innerHeight * 1.1 ? Math.max(0, end - r * 0.9) : 0;
        const half = (end - start) / 2;
        const middle = start + half;
        const ink = this.world === 'frost' ? [0.10, 0.22, 0.28] : [0.95, 0.76, 0.5];
        put(
          anchorX - Math.sin(theta) * middle, anchorY + Math.cos(theta) * middle - lift, 1.6, half,
          1, theta, MATERIAL.string, 0.75,
          ink[0], ink[1], ink[2], 0,
          0, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 0,
        );
      }
      const label = spec.label ? LABELS.indexOf(spec.label) : -1;
      put(
        x, y, r * 1.75, r * 1.75,
        r, body.theta, body.material, body.alpha,
        body.tint[0], body.tint[1], body.tint[2], body.hover,
        body.ink[0], body.ink[1], body.ink[2], label,
        body.spin, body.material === MATERIAL.vessel ? body.slosh : body.tilt, body.level, body.seed,
        body.previous, body.mix, spec.hang ? 0 : spec.material === MATERIAL.vessel ? 0.45 : 1, body.heat,
      );
    }
    return n;
  }

  private writeSnow(): number {
    // На экране вопроса снег почти гаснет, чтобы крупинки не сходили за точки в тексте
    const presence = Math.max(0, 1 - this.calmNow * 1.35);
    if (reducedMotion || presence < 0.03) return 0;
    const [r, g, b] = this.light.snow;
    this.snow.forEach((flake, n) => {
      const depth = 0.35 + flake.z * 0.65;
      const y = (flake.y + this.time * 0.034 * depth) % 1;
      const x = (flake.x + Math.sin(this.time * 0.35 + flake.phase) * 0.012 + 1) % 1;
      const large = flake.z > 0.88;
      const size = large ? 14 + flake.z * 8 : 3 + depth * 4.5;
      const alpha = (large ? 0.16 : 0.25 + depth * 0.4) * presence;
      this.points.set(
        [x * innerWidth, y * (innerHeight + 40) - 20, size, 0, r, g, b, alpha, 0],
        n * 9,
      );
    });
    return this.snow.length;
  }

  private writeFoil(): number {
    const count = Math.min(this.foil.length, MAX_POINTS);
    for (let n = 0; n < count; n++) {
      const { x, y, size, rot, color, life } = this.foil[n];
      this.points.set([x, y, size, rot, ...color, Math.min(1, life * 1.6), 1], n * 9);
    }
    return count;
  }
}

const DISPLAY_FONT = "'Noto Serif Display Variable', 'Times New Roman', serif";

/** Атлас цифр: красный канал — сама надпись, зелёный — мягкая подложка под неё. */
function drawLabels(): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = 2048;
  canvas.height = 1024;
  const c = canvas.getContext('2d')!;
  c.fillStyle = '#000';
  c.fillRect(0, 0, canvas.width, canvas.height);
  c.globalCompositeOperation = 'lighter';
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  LABELS.forEach((label, i) => {
    const x = (i % 4) * 512 + 256;
    const y = Math.floor(i / 4) * 256 + 128;
    c.save();
    c.beginPath();
    c.rect(x - 256, y - 128, 512, 256);
    c.clip();
    c.font = `700 condensed ${label.length > 3 ? 240 : 292}px ${DISPLAY_FONT}`;
    c.save();
    // Сам текст уводим за край, на холсте остаётся только его размытая тень
    c.shadowColor = '#00ff00';
    c.shadowBlur = 46;
    c.shadowOffsetX = 4096;
    c.fillStyle = '#00ff00';
    c.fillText(label, x - 4096, y + 12);
    c.fillText(label, x - 4096, y + 12);
    c.restore();
    c.fillStyle = '#ff0000';
    c.fillText(label, x, y + 12);
    c.restore();
  });
  return canvas;
}

export const stage = new Stage();

/** Шёлк на заднем плане: складки, свет и зайчики от зеркального шара. */
export const BACKDROP_VERT = `#version 300 es
in vec2 aPos;
void main(){ gl_Position = vec4(aPos, 0., 1.); }`;

export const BACKDROP_FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec3 uDeep, uMid, uSheen;
uniform float uCalm;
uniform vec2 uPointer;
uniform vec4 uDisco; // x, y (доли экрана), радиус (доли высоты), сила
out vec4 o;

float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }

float fold(vec2 p){
  float t = uTime*.055;
  p += .34*sin(p.yx*vec2(1.25, 1.6) + vec2(t*1.3, -t));
  p += .17*sin(p.yx*vec2(2.7, 2.2) + vec2(-t*1.6, t*1.1) + 1.7);
  float a = p.x*.86 + p.y*.62;
  float w = sin(a*2.9 + .9*sin(p.y*1.15 - t));
  float ridge = 1. - pow(w*w + .0016, .37);
  return ridge*.40 + .15*sin(a*5.7 + p.y*1.9) + .035*sin(a*13. - p.y*4.);
}

void main(){
  vec2 uv = gl_FragCoord.xy/uRes;
  vec2 p = (gl_FragCoord.xy - .5*uRes)/uRes.y*2.1;
  vec2 e = vec2(.012, 0.);
  float h = fold(p);
  vec2 g = vec2(fold(p+e.xy)-h, fold(p+e.yx)-h)/e.x;
  vec3 n = normalize(vec3(-g*.55, 1.));
  vec3 l = normalize(vec3(-.55 + uPointer.x*.22, .75 + uPointer.y*.18, .62));
  float dif = max(dot(n, l), 0.);
  vec3 hv = normalize(l + vec3(0., 0., 1.));
  float sheen = pow(max(dot(n, hv), 0.), 14.);
  float edge = pow(1. - n.z, 1.4);

  vec3 c = mix(uDeep, uMid, smoothstep(.08, .95, dif)*(.35 + .65*smoothstep(-.25, .5, h)));
  c += uSheen*(sheen*.42 + edge*.16)*(.35 + .65*dif);

  // Тишина под текстом: приглушаем контраст складок, но не цвет
  vec3 quiet = mix(uDeep, uMid, .30 + .16*smoothstep(1.2, .0, length((uv-vec2(.35,.75))*vec2(1.2,1.))));
  c = mix(c, quiet, uCalm);

  if(uDisco.w > .001){
    vec2 q = (gl_FragCoord.xy - uDisco.xy*uRes)/uRes.y;
    float r = length(q);
    float lr = log(max(r, .001)/max(uDisco.z, .01))*5.2;
    float ring = floor(lr);
    float cnt = 22. + 2.*mod(ring, 3.);
    float a = atan(q.y, q.x)/6.28318 + uTime*.012*(mod(ring, 2.) < 1. ? 1. : .8) + hash(vec2(ring, 3.))*.7;
    vec2 cell = vec2(fract(a*cnt), fract(lr)) - .5;
    float id = floor(a*cnt);
    id = mod(id, cnt);
    float rnd = hash(vec2(id, ring + 11.));
    cell += (vec2(rnd, fract(rnd*7.3)) - .5)*.40;
    vec2 c2 = cell*cell*vec2(1.5, .9);
    float s = smoothstep(.27, .08, pow(dot(c2, c2), .25));
    s *= step(.52, rnd)*(.18 + .82*pow(fract(rnd*13.7), 2.));
    s *= smoothstep(uDisco.z*1.02, uDisco.z*1.6, r)*smoothstep(1.9, .35, r);
    c += (uSheen*.5 + .24)*s*uDisco.w*(.45 + .55*dif);
  }

  float vig = smoothstep(1.35, .25, length((uv - .5)*vec2(1.05, 1.2)));
  c *= mix(.62, 1., vig);
  c += (hash(gl_FragCoord.xy + fract(uTime)) - .5)/160.;
  o = vec4(c, 1.);
}`;

/** Игрушки: один квадрат на шар, материал выбирается номером. */
export const ORNAMENT_VERT = `#version 300 es
in vec2 aPos;
in vec4 i0; // cx, cy, половина ширины, половина высоты (px)
in vec4 i1; // радиус, поворот, материал, прозрачность
in vec4 i2; // цвет, наведение
in vec4 i3; // цвет цифр, номер надписи
in vec4 i4; // вращение, наклон, уровень, зерно
in vec4 i5; // прошлый материал, переход, тень, возбуждение
uniform vec2 uView;
out vec2 vP;
flat out vec4 v1, v2, v3, v4, v5;
void main(){
  vec2 q = aPos*i0.zw;
  float c = cos(i1.y), s = sin(i1.y);
  vec2 w = vec2(c*q.x - s*q.y, s*q.x + c*q.y);
  vec2 px = i0.xy + w;
  vP = vec2(q.x, -q.y)/i1.x;
  v1 = i1; v2 = i2; v3 = i3; v4 = i4; v5 = i5;
  gl_Position = vec4(px/uView*2. - 1., 0., 1.);
  gl_Position.y *= -1.;
}`;

export const ORNAMENT_FRAG = `#version 300 es
precision highp float;
in vec2 vP;
flat in vec4 v1, v2, v3, v4, v5;
uniform float uTime, uDpr;
uniform vec3 uFloor, uSky, uKey;
uniform vec2 uPointer;
uniform sampler2D uAtlas;
out vec4 o;

const float PI = 3.14159265;
const float TAU = 6.2831853;

float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p+45.32); return fract(p.x*p.y); }
float hash3(vec3 p){ p = fract(p*.1031); p += dot(p, p.zyx + 31.32); return fract((p.x+p.y)*p.z); }

mat3 rotY(float a){ float c=cos(a), s=sin(a); return mat3(c,0.,s, 0.,1.,0., -s,0.,c); }
mat3 rotX(float a){ float c=cos(a), s=sin(a); return mat3(1.,0.,0., 0.,c,-s, 0.,s,c); }

float boxLight(vec3 r, vec3 k, vec2 b, float s){
  float f = dot(r, k);
  if(f <= .02) return 0.;
  vec3 u = normalize(cross(vec3(0.,1.,0.), k));
  vec3 v = cross(k, u);
  vec2 q = abs(vec2(dot(r,u), dot(r,v))/f) - b;
  return smoothstep(s, -s, max(q.x, q.y));
}

/** Воображаемая фотостудия, которую отражают шары. */
vec3 studio(vec3 r, float rough){
  float s = .035 + rough*.55;
  vec3 c = mix(uFloor, uSky, smoothstep(-.75, .95, r.y));
  vec3 k = normalize(vec3(-.62 + uPointer.x*.16, .74 + uPointer.y*.10, .22));
  c += uKey*2.9*boxLight(r, k, vec2(.44, .50), s)/(1. + rough*1.6);
  c += uKey*1.5*boxLight(r, normalize(vec3(.90, .12, .10)), vec2(.09, .95), s)/(1. + rough*2.);
  c += uKey*.55*boxLight(r, normalize(vec3(.35, -.85, -.10)), vec2(.75, .16), s + .08);
  return c;
}

/** Та же студия плюс гирлянда. */
vec3 env(vec3 r, float rough){
  vec3 c = studio(r, rough);
  float a = atan(r.x, r.z);
  float y = r.y + .30 + .10*sin(a*2.5);
  vec2 d = vec2((fract(a*5.5) - .5)/5.5, y);
  c += vec3(1., .72, .42)*2.2*smoothstep(.045 + rough*.10, .008, length(d))/(1. + rough*5.);
  return c;
}

/** Металл красит отражения сам, поэтому цвет зала в них приглушён. */
vec3 pale(vec3 e){ return mix(e, vec3(dot(e, vec3(.34, .46, .20))*1.18), .62); }

vec3 aces(vec3 x){ return clamp((x*(2.51*x + .03))/(x*(2.43*x + .59) + .14), 0., 1.); }

vec4 vessel(vec2 p, vec3 N, vec3 tint, float level, float slosh, float heat){
  float ca = .955, sa = .296;
  vec3 a = vec3(p.x, p.y*ca + N.z*sa, -p.y*sa + N.z*ca);
  vec3 b = vec3(p.x, p.y*ca - N.z*sa, -p.y*sa - N.z*ca);
  float lev = mix(-1.02, .74, level) + slosh*p.x;
  float calmSea = smoothstep(-1., -.2, lev);
  lev += calmSea*(.006*sin(p.x*7. + uTime*2.2) + .003*sin(p.x*15. - uTime*3.4)*(1. + heat*2.));
  vec3 R = reflect(vec3(0.,0.,-1.), N);
  float F = pow(1. - N.z, 2.6);
  vec3 glass = env(R, 0.)*(.10 + .95*F);
  vec3 c = vec3(0.);
  float alpha = .20 + .55*F;
  bool front = a.y < lev;
  bool cross_ = !front && b.y < lev;
  if(front || cross_){
    float t = front ? 0. : (a.y - lev)/max(a.y - b.y, 1e-3);
    float thick = (1. - t)*N.z;
    vec3 deep = tint*tint*.80;
    vec3 body = mix(tint*1.25, deep, smoothstep(.0, 1.25, thick)*.70);
    body *= .72 + .42*smoothstep(-1., .8, p.y - p.x*.35);
    body += tint*.35*pow(max(0., 1. - length(p - vec2(.36, -.42))), 2.);
    for(int i = 0; i < 3; i++){
      float fi = float(i);
      float sc = 9. + fi*5.;
      vec2 q = p*sc*vec2(1., .8);
      q.x += .25*sin(q.y*.7 + uTime*.9 + fi*2.);
      float col = floor(q.x);
      float sp = (1.1 + hash(vec2(col, fi))*1.5)*(1. + heat*.9);
      q.y -= uTime*sp + hash(vec2(col, fi + 7.))*20.;
      vec2 id = floor(q);
      float rn = hash(id + fi*17.);
      vec2 f = fract(q) - .5 - (vec2(rn, fract(rn*9.1)) - .5)*.5;
      float rad = .07 + .13*fract(rn*5.3);
      float dd = length(f);
      float on = step(.52, rn);
      float ring = smoothstep(rad, rad*.75, dd) - .72*smoothstep(rad*.8, rad*.45, dd);
      float spec = smoothstep(rad*.45, 0., length(f - vec2(-rad, rad)*.35));
      body += on*(ring*.34 + spec*.8)*(1. - fi*.2)*smoothstep(.0, .5, N.z);
    }
    if(cross_){
      vec3 S = mix(a, b, t);
      float rim = length(S)*1.;
      float foam = smoothstep(.86, 1., rim);
      float fizz = hash(floor(S.xz*46.) + floor(uTime*7.));
      body = tint*1.45 + vec3(.10, .07, .03) + foam*.38 + step(.92, fizz)*.16;
      body += uKey*.35*smoothstep(.55, .0, length(S.xz - vec2(-.35, -.25)));
    } else {
      float d = lev - a.y;
      body += smoothstep(.035, .0, d)*.55;
    }
    c = body;
    alpha = .97;
  } else {
    c = tint*.05;
  }
  c += glass;
  alpha = clamp(max(alpha, max(glass.r, max(glass.g, glass.b))*.8), 0., 1.);
  return vec4(c, alpha);
}

vec4 cat(vec2 p, vec3 N, mat3 rot){
  vec3 R = reflect(vec3(0.,0.,-1.), N);
  float F = pow(1. - N.z, 2.4);
  vec3 c = vec3(.012, .009, .012) + studio(R, .02)*(.12 + .50*F) + uSky*.42*F;
  vec3 q = rot*N;
  if(q.z > 0.){
    vec2 e = vec2(atan(q.x, q.z), asin(q.y));
    float blink = smoothstep(.0, .06, abs(fract(uTime*.19) - .5) - .012);
    vec2 m = vec2(abs(e.x) - .41, e.y - .10);
    m = mat2(.966, .259, -.259, .966)*m;
    float open_ = .195*mix(.04, 1., blink);
    float eye = length(m/vec2(.27, open_));
    float aa = 3./max(v1.x, 40.);
    float mask = smoothstep(1. + aa*5., 1., eye);
    vec3 iris = mix(vec3(1.5, 1.15, .25), vec3(.55, .85, .12), smoothstep(.1, 1., eye));
    iris *= .55 + .65*smoothstep(-.2, .2, -m.y);
    float slit = smoothstep(.055 + aa, .035, abs(m.x)*(1. + pow(abs(m.y)/.17, 2.)*1.6));
    iris = mix(iris, vec3(.01), slit);
    iris += 2.*smoothstep(.045, .02, length(m - vec2(-.07, .06)));
    c = mix(c, iris, mask);
    c += vec3(1., .75, .2)*.10*smoothstep(2.2, 1., eye);
    vec3 gold = vec3(1.0, .66, .30)*(.65 + .6*max(dot(N, normalize(vec3(-.4,.7,.6))), 0.));
    vec2 nq = e - vec2(0., -.13);
    float nose = max(abs(nq.x)*.85 + nq.y*-.62, nq.y - .035);
    float g = smoothstep(.052 + aa, .052, nose);
    vec2 mq = vec2(abs(e.x) - .085, e.y + .235);
    float mouth = abs(length(mq) - .085);
    g = max(g, smoothstep(.016 + aa, .010, mouth)*step(mq.y, .0));
    for(int i = 0; i < 3; i++){
      float fi = float(i) - 1.;
      vec2 w = vec2(abs(e.x) - .34, e.y + .20 + fi*.075);
      float line = abs(w.y + w.x*fi*.22 + w.x*w.x*.12);
      g = max(g, smoothstep(.010 + aa, .004, line)*smoothstep(0., .05, w.x)*smoothstep(.62, .40, w.x));
    }
    c = mix(c, gold, g);
  }
  return vec4(c, 1.);
}

float triangle(vec2 p, vec2 a, vec2 b, vec2 c){
  vec2 e0 = b - a, e1 = c - b, e2 = a - c;
  vec2 v0 = p - a, v1_ = p - b, v2_ = p - c;
  vec2 q0 = v0 - e0*clamp(dot(v0, e0)/dot(e0, e0), 0., 1.);
  vec2 q1 = v1_ - e1*clamp(dot(v1_, e1)/dot(e1, e1), 0., 1.);
  vec2 q2 = v2_ - e2*clamp(dot(v2_, e2)/dot(e2, e2), 0., 1.);
  float s = sign(e0.x*e2.y - e0.y*e2.x);
  vec2 d = min(min(vec2(dot(q0, q0), s*(v0.x*e0.y - v0.y*e0.x)),
                   vec2(dot(q1, q1), s*(v1_.x*e1.y - v1_.y*e1.x))),
                   vec2(dot(q2, q2), s*(v2_.x*e2.y - v2_.y*e2.x)));
  return -sqrt(d.x)*sign(d.y);
}

/** Ухо: x — весь силуэт, y — розовая раковина внутри. */
vec2 ear(vec2 p){
  p.x = abs(p.x);
  p.x += .10*(p.y - .6)*(1.38 - p.y); // чуть выгибаем внешний край
  float outer = triangle(p, vec2(.20, .82), vec2(.92, .30), vec2(.80, 1.32)) - .045;
  float inner = triangle(p, vec2(.44, .82), vec2(.84, .50), vec2(.765, 1.16)) - .015;
  return vec2(outer, inner);
}

vec4 shade(int m, vec2 p, vec3 N, mat3 rot, mat3 rotSlow){
  vec3 tint = v2.rgb;
  vec3 V = vec3(0.,0.,1.);
  vec3 R = reflect(-V, N);
  float F = pow(1. - N.z, 2.8);
  float dif = .5 + .5*dot(N, normalize(vec3(-.5, .75, .5)));
  vec3 q = rot*N;
  vec3 c; float al = 1.;

  if(m == 0){ // матовое стекло с инеем
    c = tint*(.26 + .98*dif*dif);
    c += tint*pale(env(R, .95))*.30 + uKey*F*.30 + uSky*.16*(1. - dif);
    vec3 cell = floor(q*46.);
    float h = hash3(cell + 7.);
    float tw = pow(.5 + .5*sin(uTime*1.7 + h*90.), 6.);
    c += uKey*step(.972, h)*(.18 + 1.5*tw)*smoothstep(.1, .6, N.z);
  } else if(m == 1){ // серебрёное стекло
    vec3 e = env(R, .0);
    c = tint*tint*(.22 + .30*dif) + tint*pale(e)*1.05 + e*(.12 + .75*F);
  } else if(m == 2){ // рифлёное
    float lon = atan(q.x, q.z);
    float w = sqrt(max(1. - q.y*q.y, 0.));
    float fade = smoothstep(.05, .45, w);
    float ph = lon*20.;
    vec3 T = normalize(vec3(N.z, 0., -N.x) + 1e-4);
    vec3 N2 = normalize(N + T*sin(ph)*.62*fade);
    vec3 e = env(reflect(-V, N2), .06);
    float groove = .5 + .5*cos(ph);
    c = tint*tint*(.18 + .28*dif) + tint*pale(e)*1.45 + e*(.08 + .5*F);
    c *= mix(1., .42 + .58*groove, fade*.85);
  } else if(m == 3){ // прозрачное радужное
    float sw = .5*sin(q.x*2.3 + q.y*3.1 + uTime*.35) + .5*sin(q.y*4.3 - q.z*2.);
    vec3 film = .5 + .5*cos(TAU*((1.25 + .22*sw)*(1. - N.z)*1.3 + vec3(.0, .30, .62) + .12*sw));
    vec3 e = env(R, .0);
    vec3 back = env(reflect(-V, normalize(vec3(-N.xy, N.z*1.1))), .12);
    float rimv = pow(1. - N.z, 1.35);
    c = film*(.10 + .95*rimv)*mix(vec3(1.), tint, .45);
    c += e*(.17 + .8*F)*mix(vec3(1.), film, .35) + back*.13;
    c += tint*(.10 + .16*dif) + tint*tint*.10;
    al = clamp(.34 + .62*rimv, 0., 1.);
    al = clamp(max(al, max(c.r, max(c.g, c.b))*.85), 0., 1.);
  } else if(m == 4){ // зеркальный шар
    vec3 s = rotSlow*N;
    float rows = v1.x > 110. ? 27. : 15.;
    float lat = asin(clamp(s.y, -1., 1.));
    float ry = lat/PI*rows + 100.;
    float la = (floor(ry) + .5 - 100.)/rows*PI;
    float n = max(5., floor(cos(la)*rows*2.));
    float rx = atan(s.x, s.z)/TAU*n + 200.;
    float lo = (floor(rx) + .5 - 200.)/n*TAU;
    vec2 id = vec2(mod(floor(rx), n), floor(ry));
    vec3 jit = (vec3(hash(id), hash(id + 5.1), hash(id + 9.7)) - .5)*.16;
    vec3 nt = normalize(vec3(cos(la)*sin(lo), sin(la), cos(la)*cos(lo)) + jit);
    vec3 nv = nt*rotSlow;
    vec3 e = env(reflect(-V, normalize(nv)), .22);
    vec2 f = abs(vec2(fract(rx), fract(ry)) - .5);
    float wpx = .5 - 1.1*rows/(v1.x*uDpr*3.);
    float grout = smoothstep(.5, wpx*.86, max(f.x, f.y));
    float sp = hash(id + 3.3);
    c = tint*mix(e, pale(e), .55)*(.95 + .9*sp) + tint*(.05 + .26*dif*sp) + e*.08;
    float gl = pow(max(dot(reflect(-V, normalize(nv)), normalize(vec3(-.45, .55, .70))), 0.), 46.);
    c += (uKey + tint)*gl*2.6;
    c *= mix(.10, 1., grout);
    c += tint*F*.35;
  } else if(m == 5){
    return vessel(p, N, tint, v4.z, v4.y, v5.w);
  } else {
    return cat(p, N, rot);
  }
  return vec4(c, al);
}

void over(inout vec4 dst, vec4 src){ dst = src + dst*(1. - src.a); }

void main(){
  int m = int(v1.z + .5);
  if(m == 7){ // нить
    float x = 1. - abs(vP.x*v1.x)/1.4;
    o = vec4(v2.rgb, 1.)*clamp(x + .4, 0., 1.)*v1.w;
    return;
  }
  vec2 p = vP;
  float d = length(p);
  float aa = 1.2/(v1.x*uDpr);
  vec4 acc = vec4(0.);

  float sh = smoothstep(1.42, .60, length((p - vec2(.05, -.20 - .16*v2.w))*vec2(1., 1.08)));
  acc = vec4(uFloor*.12, 1.)*sh*sh*.62*v5.z;

  bool isCat = m == 6;
  float catMix = isCat ? v5.y : (int(v5.x + .5) == 6 ? 1. - v5.y : 0.);
  if(catMix > .01){
    vec2 ep = p;
    ep.y += (1. - catMix)*.6;
    vec2 e = ear(ep);
    float k = smoothstep(aa, -aa, e.x);
    float inner = smoothstep(.012, -.012, e.y);
    vec3 ec = vec3(.016, .011, .014) + uSky*.30*smoothstep(-.05, .0, e.x)*step(0., p.x*sign(p.x));
    ec += uKey*.16*smoothstep(-.09, -.02, e.x)*smoothstep(.0, -.02, e.x)*smoothstep(.7, 1.3, p.y);
    ec = mix(ec, mix(vec3(.30, .06, .03), vec3(.95, .36, .20), smoothstep(.62, 1.15, p.y)), inner);
    over(acc, vec4(aces(ec), 1.)*k);
  }
  float capK = (1. - catMix);
  if(capK > .01){
    vec2 q = p - vec2(0., 1.055);
    float ring = abs(length(p - vec2(0., 1.235)) - .078) - .017;
    float kr = smoothstep(aa, -aa, ring);
    vec3 metal = vec3(.95, .74, .46);
    vec3 rc = metal*(.45 + .9*smoothstep(-.1, .1, p.x*-1. + (p.y - 1.235)));
    over(acc, vec4(aces(rc), 1.)*kr*capK);
    float cw = .185 - .02*q.y;
    float cap = max(abs(q.x) - cw, abs(q.y) - .105);
    float kc = smoothstep(aa, -aa, cap - .012);
    float nx = clamp(q.x/cw, -1., 1.);
    vec3 cn = normalize(vec3(nx, .15, sqrt(max(1. - nx*nx, .02))));
    vec3 cc = metal*(.26 + pale(env(reflect(vec3(0.,0.,-1.), cn), .15))*1.15);
    cc *= .78 + .22*sin(asin(nx)*22.);
    cc *= mix(1., .55, smoothstep(-.02, -.10, q.y));
    over(acc, vec4(aces(cc), 1.)*kc*capK);
  }

  if(d < 1. + aa){
    float dd = min(d, .9995);
    vec2 pp = d > .9995 ? p/d*.9995 : p;
    vec3 N = vec3(pp, sqrt(1. - dd*dd));
    float tilt = (m == 5) ? 0. : v4.y;
    mat3 rot = rotY(v4.x)*rotX(tilt);
    mat3 rs = rotY(v4.x + uTime*.22 + v4.w)*rotX(.18);
    vec4 s = shade(m, pp, N, rot, rs);
    if(v5.y < .995){
      vec4 s0 = shade(int(v5.x + .5), pp, N, rot, rs);
      s = mix(s0, s, smoothstep(0., 1., v5.y));
    }
    s.rgb = aces(s.rgb*(1. + v2.w*.16));
    if(v3.w > -.5){
      vec3 q = rot*N;
      float lat = asin(clamp(q.y, -1., 1.));
      float lit = .74 + .30*(.5 + .5*dot(N, normalize(vec3(-.5, .75, .5))));
      float keep = m == 5 || m == 6 ? 1. - v5.y : 1.;
      bool lightInk = dot(v3.rgb, vec3(.333)) > .5;
      vec3 ink = v3.rgb;
      // На рифлёных и зеркальных шарах цифры лежат на эмалевом пояске
      int skin = keep < 1. ? int(v5.x + .5) : m;
      bool band = skin == 2 || skin == 4;
      if(band){
        float w = .40;
        float e = 1.6*aa;
        float k = smoothstep(w + e, w - e, abs(lat))*keep;
        float trim = smoothstep(.030 + e, .030 - e, abs(abs(lat) - w))*keep;
        vec3 enamel = v3.rgb*lit*1.35 + studio(reflect(vec3(0.,0.,-1.), N), .2)*.11;
        s.rgb = mix(s.rgb, enamel, k);
        s.rgb = mix(s.rgb, vec3(1., .78, .46)*(.30 + 1.1*lit*pow(max(N.z, 0.), .5)), trim);
        s.a = max(s.a, max(k, trim));
        ink = lightInk ? v2.rgb*v2.rgb*.30 : vec3(1., .97, .92);
      }
      if(q.z > 0.){
        vec2 uv = vec2(atan(q.x, q.z)/1.62 + .5, .5 - lat/.81);
        if(uv.x > 0. && uv.x < 1. && uv.y > 0. && uv.y < 1.){
          float col = mod(v3.w, 4.), row = floor(v3.w/4.);
          vec2 at = (vec2(col, row) + clamp(uv, .01, .99))/vec2(4., 4.);
          float lod = max(0., log2(512./(v1.x*uDpr*1.62)) - .4);
          vec4 tx = textureLod(uAtlas, at, lod);
          if(!band){
            s.rgb = mix(s.rgb, lightInk ? v2.rgb*.10 : v2.rgb*.7 + .3, tx.g*.60*keep);
            s.a = max(s.a, tx.g*.6*keep);
          }
          s.rgb = mix(s.rgb, ink*lit, tx.r*keep);
          s.a = max(s.a, tx.r*keep);
        }
      }
    }
    float k = smoothstep(1. + aa, 1. - aa, d);
    over(acc, vec4(s.rgb*s.a, s.a)*k);
  }
  o = acc*v1.w;
}`;

/** Снег и фольга. */
export const PARTICLE_VERT = `#version 300 es
in vec4 a0; // x, y, размер, поворот
in vec4 a1; // цвет, прозрачность
in float a2; // 0 снег, 1 фольга
uniform vec2 uView;
uniform float uDpr;
out vec4 vC; out float vR; flat out float vK;
void main(){
  vC = a1; vR = a0.w; vK = a2;
  gl_PointSize = a0.z*uDpr;
  gl_Position = vec4(a0.xy/uView*2. - 1., 0., 1.);
  gl_Position.y *= -1.;
}`;

export const PARTICLE_FRAG = `#version 300 es
precision highp float;
in vec4 vC; in float vR; flat in float vK;
out vec4 o;
void main(){
  vec2 p = gl_PointCoord*2. - 1.;
  if(vK < .5){
    float a = smoothstep(1., .1, length(p))*vC.a;
    o = vec4(vC.rgb*a, a);
    return;
  }
  float c = cos(vR), s = sin(vR);
  p = mat2(c, s, -s, c)*p;
  float flip = cos(vR*2.7);
  p.y /= max(abs(flip), .08);
  float a = step(abs(p.x), .42)*step(abs(p.y), .72)*vC.a;
  vec3 col = vC.rgb*(.55 + .75*max(flip, 0.)) + pow(max(flip, 0.), 12.)*.8;
  o = vec4(min(col, 1.)*a, a);
}`;

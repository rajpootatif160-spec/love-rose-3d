import * as THREE from "./vendor/three.module.min.js";

// 48 multilingual "I love you" phrases (4 cols x 12 rows atlas)
const PHRASES = [
  "I love you",
  "Te amo",
  "Je t'aime",
  "Kocham cię",
  "Ik hou van jou",
  "Miluji tě",
  "Ti amo",
  "Ich liebe dich",
  "Eu te amo",
  "Seni seviyorum",
  "Jag älskar dig",
  "Jeg elsker deg",
  "Volim te",
  "Szeretlek",
  "Σ' αγαπώ",
  "Я тебя люблю",
  "أحبك",
  "मैं तुमसे प्यार करता हूँ",
  "میں تم سے پیار کرتا ہوں",
  "愛してる",
  "사랑해",
  "我爱你",
  "Mahal kita",
  "Aku cinta kamu",
  "Anh yêu em",
  "ฉันรักคุณ",
  "Te iubesc",
  "Ma armastan sind",
  "Aš tave myliu",
  "Ti voglio bene",
  "T'estimo",
  "Ek het jou lief",
  "Aloha wau iā ʻoe",
  "Nakupenda",
  "Mo nifẹ rẹ",
  "Ես քեզ սիրում եմ",
  "אני אוהב אותך",
  "Es tevi mīlu",
  "Minä rakastan sinua",
  "Ég elska þig",
  "Ljubim te",
  "Обичам те",
  "Mən səni sevirəm",
  "Ngiyakuthanda",
  "Is breá liom thú",
  "Rwy'n dy garu di",
  "Të dua",
  "Kuv hlub koj",
];

const ATLAS_COLS = 4;
const ATLAS_ROWS = 12;
const FLOOR_Y = -2.72;
const GOLDEN_ANGLE = 2.399963229728653;
const TOTAL_PETALS = 36;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function createTextAtlas() {
  const width = 2048;
  const height = 2048;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");

  ctx.clearRect(0, 0, width, height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";

  const cellW = width / ATLAS_COLS;
  const cellH = height / ATLAS_ROWS;
  const fontFamily =
    '"Noto Sans", "Segoe UI", "Apple SD Gothic Neo", "Hiragino Sans", "PingFang SC", "Noto Naskh Arabic", system-ui, sans-serif';

  for (let i = 0; i < PHRASES.length; i++) {
    const col = i % ATLAS_COLS;
    const row = Math.floor(i / ATLAS_COLS);
    const cx = col * cellW + cellW * 0.5;
    const cy = row * cellH + cellH * 0.5;
    const text = PHRASES[i];

    let fontSize = 58;
    ctx.font = `500 ${fontSize}px ${fontFamily}`;
    const measured = ctx.measureText(text).width;
    if (measured > cellW * 0.82) {
      fontSize = Math.max(24, Math.floor(fontSize * ((cellW * 0.82) / measured)));
      ctx.font = `500 ${fontSize}px ${fontFamily}`;
    }

    ctx.shadowColor = "rgba(255, 255, 255, 0.55)";
    ctx.shadowBlur = 7;
    ctx.fillStyle = "#ffffff";
    ctx.fillText(text, cx, cy);

    ctx.shadowBlur = 0;
    ctx.fillText(text, cx, cy);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.generateMipmaps = true;
  texture.anisotropy = 4;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

// Sculptural cupped 3D rose petal parametric surface
function samplePetalPoint(petalIdx, totalPetals, u, v, openAmt) {
  const t = petalIdx / (totalPetals - 1);
  const theta = petalIdx * GOLDEN_ANGLE;

  // Classic rounded rose petal fan
  const vPow = Math.pow(v, 0.68);
  const widthProfile = Math.pow(Math.sin(vPow * Math.PI), 0.54) * (0.56 + 0.64 * v);
  const halfSpan = (0.56 + 0.40 * Math.pow(t, 0.72)) * widthProfile;

  const rBase = 0.04 + 0.30 * Math.pow(t, 1.15) * (0.5 + 0.5 * openAmt);
  const petalLen = (0.78 + 0.86 * Math.pow(t, 0.78)) * (0.82 + 0.18 * openAmt);

  // Upright spiraling center bud -> gracefully cupped mid & outer petals
  const tiltBud = 0.06 + 0.28 * Math.pow(t, 1.25);
  const tiltBloom = 0.10 + 0.84 * Math.pow(t, 0.90);
  const tilt = tiltBud + (tiltBloom - tiltBud) * openAmt;

  // Gentle recurved lip only at the top edge
  const s = v * petalLen;
  const lipCurl = (0.06 + 0.34 * openAmt * (0.2 + 0.8 * t)) * Math.pow(Math.max(0, v - 0.50), 1.9);
  const localAngle = tilt + lipCurl;

  const du = (u - 0.5) * 2.0; // -1 .. 1
  const phi = theta + du * halfSpan;

  // Full rounded rose-goblet belly at the lower half of each petal
  const bowlOut = 0.24 * Math.sin(v * Math.PI * 0.85) * (0.35 + 0.65 * t) * (0.45 + 0.55 * openAmt);
  let r = rBase + s * Math.sin(localAngle) + bowlOut;
  let y =
    -0.22 +
    0.20 * (1.0 - t) +
    s * Math.cos(localAngle) -
    0.14 * openAmt * Math.pow(t, 1.2) * Math.pow(v, 2.5);

  // Cupped corner flare + organic scalloped rose edge
  r += 0.11 * openAmt * Math.pow(v, 1.8) * (du * du) * (0.35 + 0.65 * t);
  y += 0.042 * Math.sin(du * Math.PI * 1.5 + petalIdx * 1.37) * Math.pow(v, 2.0);
  y -= 0.028 * Math.exp(-du * du * 6.0) * Math.pow(v, 3.0);

  // Gentle natural head tilt (~6 deg)
  const x0 = r * Math.cos(phi);
  const z0 = r * Math.sin(phi);
  const y0 = y;

  const headTilt = 0.10;
  const cosT = Math.cos(headTilt);
  const sinT = Math.sin(headTilt);
  const x = x0 * cosT - y0 * sinT;
  const yRot = x0 * sinT + y0 * cosT + 0.16;
  const z = z0;

  return [x, yRot, z];
}

// Slender curved green stem seamlessly joining the base of the bloom
function stemCenter(s) {
  const y = -0.08 - s * 2.50;
  const x = -0.05 * Math.sin(s * Math.PI * 1.1) - 0.04 * s * s;
  const z = 0.03 * Math.sin(s * Math.PI * 0.85);
  return [x, y, z];
}

// Pointed arched green rose leaf
function sampleLeafPoint(side, attachS, u, v) {
  const [bx, by, bz] = stemCenter(attachS);
  const leafLen = side > 0 ? 1.08 : 0.86;
  const leafMaxW = side > 0 ? 0.25 : 0.21;

  const widthProfile = Math.pow(Math.sin(v * Math.PI), 0.84) * (1.0 - 0.18 * v);
  const du = (u - 0.5) * 2.0;

  const out = v * leafLen;
  const archY = 0.16 * Math.sin(v * Math.PI * 0.85) - 0.25 * Math.pow(v, 1.85);
  const foldY = 0.04 * Math.abs(du) * widthProfile;

  const angleY = side > 0 ? -0.18 : Math.PI + 0.36;
  const cosA = Math.cos(angleY);
  const sinA = Math.sin(angleY);

  const lx = out;
  const ly = archY + foldY;
  const lz = du * leafMaxW * widthProfile;

  return [
    bx + lx * cosA - lz * sinA,
    by + ly,
    bz + lx * sinA + lz * cosA,
  ];
}

// Smooth 3D layered rose petal mesh (creates crisp 3D depth separation & luminous petal rims!)
function buildSilkyPetalMesh() {
  const segU = 16;
  const segV = 18;
  const vertsPerPetal = (segU + 1) * (segV + 1);
  const totalVerts = TOTAL_PETALS * vertsPerPetal;

  const posBud = new Float32Array(totalVerts * 3);
  const posBloom = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const layerAttr = new Float32Array(totalVerts);
  const indices = [];

  let vOffset = 0;
  for (let p = 0; p < TOTAL_PETALS; p++) {
    const t = p / (TOTAL_PETALS - 1);
    const baseVert = vOffset;
    for (let iv = 0; iv <= segV; iv++) {
      const v = iv / segV;
      for (let iu = 0; iu <= segU; iu++) {
        const u = iu / segU;
        const bPos = samplePetalPoint(p, TOTAL_PETALS, u, v, 0.0);
        const fPos = samplePetalPoint(p, TOTAL_PETALS, u, v, 1.0);
        posBud[vOffset * 3] = bPos[0];
        posBud[vOffset * 3 + 1] = bPos[1];
        posBud[vOffset * 3 + 2] = bPos[2];

        posBloom[vOffset * 3] = fPos[0];
        posBloom[vOffset * 3 + 1] = fPos[1];
        posBloom[vOffset * 3 + 2] = fPos[2];

        uvs[vOffset * 2] = u;
        uvs[vOffset * 2 + 1] = v;
        layerAttr[vOffset] = t;
        vOffset++;
      }
    }
    for (let iv = 0; iv < segV; iv++) {
      for (let iu = 0; iu < segU; iu++) {
        const a = baseVert + iv * (segU + 1) + iu;
        const b = a + 1;
        const c = a + (segU + 1);
        const d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(posBloom, 3));
  geo.setAttribute("aPosBud", new THREE.BufferAttribute(posBud, 3));
  geo.setAttribute("uv", new THREE.BufferAttribute(uvs, 2));
  geo.setAttribute("aLayer", new THREE.BufferAttribute(layerAttr, 1));
  geo.setIndex(indices);
  return geo;
}

const SILK_VERTEX = /* glsl */ `
  attribute vec3 aPosBud;
  attribute float aLayer;

  uniform float uTime;
  uniform float uBloom;
  uniform float uRoseRotY;
  uniform float uMirror;
  uniform float uFloorY;

  varying vec2 vUv;
  varying float vLayer;
  varying float vHeightFade;

  vec3 rotateY(vec3 p, float a) {
    float c = cos(a);
    float s = sin(a);
    return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
  }

  void main() {
    vec3 target = mix(aPosBud, position, uBloom);
    float breathe = 1.0 + 0.01 * sin(uTime * 1.35 + target.y * 1.8);
    target.xz *= breathe;
    vec3 worldPos = rotateY(target, uRoseRotY);

    vHeightFade = 1.0;
    if (uMirror > 0.5) {
      float h = max(0.0, worldPos.y - uFloorY);
      worldPos.y = 2.0 * uFloorY - worldPos.y;
      vHeightFade = exp(-h * 0.13);
    }

    vUv = uv;
    vLayer = aLayer;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(worldPos, 1.0);
  }
`;

const SILK_FRAGMENT = /* glsl */ `
  uniform float uSilkOpacity;
  uniform float uMirror;

  varying vec2 vUv;
  varying float vLayer;
  varying float vHeightFade;

  void main() {
    float u = vUv.x;
    float v = vUv.y;

    float rimTop = smoothstep(0.80, 1.0, v);
    float rimSide = smoothstep(0.78, 1.0, abs(u - 0.5) * 2.0) * smoothstep(0.18, 0.72, v);
    float rim = max(rimTop, rimSide * 0.85);

    // Subtle radial veins inside each petal (matching ref_18s!)
    float vein = pow(0.5 + 0.5 * cos((u - 0.5) * 44.0), 8.0) * smoothstep(0.15, 0.85, v) * (1.0 - rim) * 0.22;

    // Deep velvety crimson shadow at base -> luminous rose-pink mid -> glowing blush-white edge
    vec3 deepCol = vec3(0.22, 0.03, 0.10);
    vec3 midCol = vec3(0.82, 0.26, 0.48);
    vec3 rimCol = vec3(1.0, 0.86, 0.92);

    vec3 col = mix(deepCol, midCol, smoothstep(0.04, 0.76, v) * (0.58 + 0.42 * vLayer));
    col += vec3(0.95, 0.55, 0.72) * vein;
    col = mix(col, rimCol, rim * 0.88);

    // Translucent lacy silk with higher opacity near rims so every layered petal separates cleanly!
    float baseAlpha = mix(0.46, 0.82, rim) * smoothstep(0.0, 0.12, v);
    float alpha = baseAlpha * uSilkOpacity;

    if (uMirror > 0.5) {
      // Rich deep glossy crimson mirror reflection (matching ref_31s!)
      col = mix(vec3(0.28, 0.03, 0.08), vec3(0.58, 0.10, 0.18), smoothstep(0.1, 0.9, v));
      alpha = mix(0.42, 0.68, rim) * smoothstep(0.0, 0.12, v) * uSilkOpacity * vHeightFade;
    }

    if (alpha < 0.01) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

function buildRoseParticles() {
  const rand = mulberry32(20261226);

  const STEM_PARTICLES = 1350;
  const LEAF_PARTICLES = 1300;
  const SEPAL_PARTICLES = 300;
  const PETAL_PARTICLES = 13000;
  const AMBIENT_PARTICLES = 60;
  const COUNT =
    STEM_PARTICLES + LEAF_PARTICLES + SEPAL_PARTICLES + PETAL_PARTICLES + AMBIENT_PARTICLES;

  const aStartPos = new Float32Array(COUNT * 3);
  const aTargetBud = new Float32Array(COUNT * 3);
  const aTargetBloom = new Float32Array(COUNT * 3);
  const aColor = new Float32Array(COUNT * 3);
  const aMeta = new Float32Array(COUNT * 4); // delay, atlasIdx, scaleRose, scaleSwarm
  const aKind = new Float32Array(COUNT * 3); // [rimBoost, isAmbient, isGreen]

  let idx = 0;

  function writeParticle(
    budPos,
    bloomPos,
    r,
    g,
    b,
    delay,
    scaleRose,
    scaleSwarm,
    rimBoost,
    isAmbient = 0,
    isGreen = 0
  ) {
    const angle = rand() * Math.PI * 2;
    const elev = (rand() - 0.5) * 2.0;
    const spread = isAmbient ? 5.5 + rand() * 8.5 : 3.2 + Math.pow(rand(), 0.62) * 10.5;
    const sx = Math.cos(angle) * spread * (0.72 + 0.45 * Math.cos(elev));
    const sy = elev * (isAmbient ? 5.2 : 4.6) + (rand() - 0.5) * 1.4;
    const sz = Math.sin(angle) * spread * (0.72 + 0.45 * Math.cos(elev));

    aStartPos[idx * 3] = sx;
    aStartPos[idx * 3 + 1] = sy;
    aStartPos[idx * 3 + 2] = sz;

    aTargetBud[idx * 3] = budPos[0];
    aTargetBud[idx * 3 + 1] = budPos[1];
    aTargetBud[idx * 3 + 2] = budPos[2];

    aTargetBloom[idx * 3] = bloomPos[0];
    aTargetBloom[idx * 3 + 1] = bloomPos[1];
    aTargetBloom[idx * 3 + 2] = bloomPos[2];

    aColor[idx * 3] = r;
    aColor[idx * 3 + 1] = g;
    aColor[idx * 3 + 2] = b;

    const atlasIdx = Math.floor(rand() * PHRASES.length);
    aMeta[idx * 4] = delay;
    aMeta[idx * 4 + 1] = atlasIdx;
    aMeta[idx * 4 + 2] = scaleRose;
    aMeta[idx * 4 + 3] = scaleSwarm;

    aKind[idx * 3] = rimBoost;
    aKind[idx * 3 + 1] = isAmbient;
    aKind[idx * 3 + 2] = isGreen;

    idx++;
  }

  // DRAW ORDER MATTERS: Stem, Leaves, Sepals FIRST so the lush pink rose bloom sits cleanly ON TOP in Top View!

  // 1. Slender graceful curved green stem
  for (let i = 0; i < STEM_PARTICLES; i++) {
    const s = rand();
    const [cx, cy, cz] = stemCenter(s);
    const theta = rand() * Math.PI * 2;
    const radius = (0.056 - 0.018 * s) * (0.65 + 0.35 * rand());

    const pos = [
      cx + Math.cos(theta) * radius,
      cy,
      cz + Math.sin(theta) * radius,
    ];

    const shine = 0.38 + 0.62 * (0.5 + 0.5 * Math.cos(theta - 0.8));
    const fadeBottom = 1.0 - 0.30 * Math.pow(s, 2.0);
    const gr = (0.10 + 0.24 * shine) * fadeBottom;
    const gg = (0.44 + 0.48 * shine) * fadeBottom;
    const gb = (0.24 + 0.32 * shine) * fadeBottom;

    writeParticle(
      pos,
      pos,
      gr,
      gg,
      gb,
      0.02 + s * 0.24 + rand() * 0.14,
      0.024 + rand() * 0.016,
      0.11 + rand() * 0.14,
      0.52 + 0.42 * shine,
      0,
      1
    );
  }

  // 2. Two graceful arched pointed green leaves (left upper, right lower)
  for (let i = 0; i < LEAF_PARTICLES; i++) {
    const isRight = i < LEAF_PARTICLES * 0.55;
    const side = isRight ? 1 : -1;
    const attachS = isRight ? 0.54 : 0.30;

    const mode = rand();
    let u, v, isRim = 0;
    if (mode < 0.44) {
      isRim = 1.0;
      if (rand() < 0.66) {
        u = rand() < 0.5 ? rand() * 0.10 : 1.0 - rand() * 0.10;
        v = rand();
      } else {
        u = 0.46 + rand() * 0.08;
        v = rand();
      }
    } else {
      u = rand();
      v = rand();
    }

    const pos = sampleLeafPoint(side, attachS, u, v);
    const rimMix = isRim > 0.5 ? 0.85 : 0.22;
    const gr = 0.10 + 0.38 * rimMix;
    const gg = 0.48 + 0.48 * rimMix;
    const gb = 0.26 + 0.36 * rimMix;

    writeParticle(
      pos,
      pos,
      gr,
      gg,
      gb,
      0.14 + rand() * 0.26,
      isRim > 0.5 ? 0.026 + rand() * 0.016 : 0.032 + rand() * 0.018,
      0.11 + rand() * 0.14,
      isRim > 0.5 ? 1.0 : 0.58,
      0,
      1
    );
  }

  // 3. Subtle calyx cradling the underside of the rose head (tucked neatly against petal base)
  for (let i = 0; i < SEPAL_PARTICLES; i++) {
    const sepalIdx = i % 5;
    const angle = (sepalIdx / 5) * Math.PI * 2 + 0.3;
    const v = rand();
    const u = rand();
    const du = (u - 0.5) * 2.0;
    const w = (1.0 - v) * 0.14;

    const r = 0.06 + v * 0.34;
    const y = -0.02 + 0.08 * Math.sin(v * Math.PI * 0.7) - 0.08 * v * v;
    const phi = angle + du * w;
    const pos = [r * Math.cos(phi), y, r * Math.sin(phi)];

    const rim = Math.abs(du) > 0.72 || v > 0.8 ? 0.92 : 0.42;
    const gr = 0.12 + 0.30 * rim;
    const gg = 0.48 + 0.44 * rim;
    const gb = 0.26 + 0.32 * rim;

    writeParticle(
      pos,
      pos,
      gr,
      gg,
      gb,
      0.08 + rand() * 0.24,
      0.026 + rand() * 0.015,
      0.11 + rand() * 0.14,
      rim,
      0,
      1
    );
  }

  // 4. Petals (36 sculpted petals: delicate crisp multilingual text laced across every petal & rim!)
  const petalWeights = [];
  let weightSum = 0;
  for (let p = 0; p < TOTAL_PETALS; p++) {
    const t = p / (TOTAL_PETALS - 1);
    const w = 0.65 + 1.10 * Math.pow(t, 0.72);
    petalWeights.push(w);
    weightSum += w;
  }

  let allocatedPetals = 0;
  for (let p = 0; p < TOTAL_PETALS; p++) {
    const t = p / (TOTAL_PETALS - 1);
    const nForPetal =
      p === TOTAL_PETALS - 1
        ? PETAL_PARTICLES - allocatedPetals
        : Math.round((petalWeights[p] / weightSum) * PETAL_PARTICLES);
    allocatedPetals += nForPetal;

    for (let k = 0; k < nForPetal; k++) {
      const mode = rand();
      let u, v, isRim = 0, isVein = 0;

      if (mode < 0.36) {
        isRim = 1.0;
        if (rand() < 0.76) {
          u = rand();
          v = 0.90 + 0.10 * Math.pow(rand(), 0.55);
        } else {
          u = rand() < 0.5 ? rand() * 0.08 : 1.0 - rand() * 0.08;
          v = 0.26 + 0.74 * rand();
        }
      } else if (mode < 0.48) {
        isVein = 1.0;
        const veinIdx = Math.floor(rand() * 7);
        const veinCenter = (veinIdx + 0.5) / 7;
        u = Math.max(0, Math.min(1, veinCenter + (rand() - 0.5) * 0.022));
        v = 0.14 + 0.84 * rand();
      } else {
        u = rand();
        v = Math.pow(rand(), 0.74);
      }

      const budPos = samplePetalPoint(p, TOTAL_PETALS, u, v, 0.0);
      const bloomPos = samplePetalPoint(p, TOTAL_PETALS, u, v, 1.0);

      const jit = 0.008;
      bloomPos[0] += (rand() - 0.5) * jit;
      bloomPos[1] += (rand() - 0.5) * jit;
      bloomPos[2] += (rand() - 0.5) * jit;

      const edgeProx = Math.max(
        Math.pow(v, 2.3),
        Math.pow(Math.abs(u - 0.5) * 2.0, 3.0) * v
      );
      const depthShade = Math.pow(v, 0.62) * (0.58 + 0.42 * t);

      let cr = 0.50 + 0.46 * depthShade;
      let cg = 0.10 + 0.34 * depthShade;
      let cb = 0.24 + 0.38 * depthShade;

      if (isVein > 0.5) {
        cr = cr * 0.5 + 1.0 * 0.5;
        cg = cg * 0.5 + 0.78 * 0.5;
        cb = cb * 0.5 + 0.88 * 0.5;
      }

      const rimMix = isRim > 0.5 ? 0.76 + 0.24 * edgeProx : edgeProx * 0.34;
      cr = cr * (1.0 - rimMix) + 1.0 * rimMix;
      cg = cg * (1.0 - rimMix) + 0.90 * rimMix;
      cb = cb * (1.0 - rimMix) + 0.95 * rimMix;

      const delay = 0.04 + 0.36 * t + rand() * 0.14;
      // Crisp, delicate micro-text lace size (never chunky horizontal bars!)
      const scaleRose = isRim > 0.5 ? 0.028 + rand() * 0.016 : 0.032 + rand() * 0.020;
      const scaleSwarm = 0.11 + Math.pow(rand(), 1.4) * 0.15;

      writeParticle(
        budPos,
        bloomPos,
        Math.min(1, cr),
        Math.min(1, cg),
        Math.min(1, cb),
        delay,
        scaleRose,
        scaleSwarm,
        isRim > 0.5 ? 1.0 : isVein > 0.5 ? 0.70 : 0.36 + 0.30 * edgeProx,
        0,
        0
      );
    }
  }

  // 5. Subtle ambient distant floating "I love you" phrases in the black void
  for (let i = 0; i < AMBIENT_PARTICLES; i++) {
    writeParticle(
      [0, 0, 0],
      [0, 0, 0],
      0.94,
      0.78,
      0.86,
      0.0,
      0.11 + rand() * 0.11,
      0.11 + rand() * 0.11,
      0.4,
      1.0,
      0
    );
  }

  const baseQuad = new THREE.PlaneGeometry(2.6, 0.78);
  const instGeo = new THREE.InstancedBufferGeometry();
  instGeo.index = baseQuad.index;
  instGeo.attributes.position = baseQuad.attributes.position;
  instGeo.attributes.uv = baseQuad.attributes.uv;

  instGeo.setAttribute("aStartPos", new THREE.InstancedBufferAttribute(aStartPos, 3));
  instGeo.setAttribute("aTargetBud", new THREE.InstancedBufferAttribute(aTargetBud, 3));
  instGeo.setAttribute("aTargetBloom", new THREE.InstancedBufferAttribute(aTargetBloom, 3));
  instGeo.setAttribute("aColor", new THREE.InstancedBufferAttribute(aColor, 3));
  instGeo.setAttribute("aMeta", new THREE.InstancedBufferAttribute(aMeta, 4));
  instGeo.setAttribute("aKind", new THREE.InstancedBufferAttribute(aKind, 3));
  instGeo.instanceCount = COUNT;

  instGeo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, -1, 0), 28);
  return instGeo;
}

const VERTEX_SHADER = /* glsl */ `
  attribute vec3 aStartPos;
  attribute vec3 aTargetBud;
  attribute vec3 aTargetBloom;
  attribute vec3 aColor;
  attribute vec4 aMeta; // delay, atlasIdx, scaleRose, scaleSwarm
  attribute vec3 aKind; // rimBoost, isAmbient, isGreen

  uniform float uTime;
  uniform float uAssemble;
  uniform float uBloom;
  uniform float uRoseRotY;
  uniform float uMirror;
  uniform float uFloorY;
  uniform float uCols;
  uniform float uRows;

  varying vec2 vAtlasUv;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vConverged;

  vec3 rotateY(vec3 p, float a) {
    float c = cos(a);
    float s = sin(a);
    return vec3(p.x * c + p.z * s, p.y, -p.x * s + p.z * c);
  }

  void main() {
    float delay = aMeta.x;
    float atlasIdx = aMeta.y;
    float scaleRose = aMeta.z;
    float scaleSwarm = aMeta.w;
    float rimBoost = aKind.x;
    float isAmbient = aKind.y;
    float isGreen = aKind.z;

    vec3 worldCenter;
    float quadScale;
    vec3 tintColor;
    float alpha;
    float converged = 0.0;

    if (isAmbient > 0.5) {
      vec3 drift = vec3(
        sin(uTime * 0.14 + atlasIdx * 1.7) * 0.5,
        cos(uTime * 0.11 + atlasIdx * 2.3) * 0.35,
        sin(uTime * 0.13 + atlasIdx * 0.9) * 0.5
      );
      worldCenter = rotateY(aStartPos + drift, uTime * 0.03);
      quadScale = scaleRose;
      tintColor = aColor;
      alpha = uMirror > 0.5 ? 0.0 : 0.16;
    } else {
      float p = smoothstep(delay, delay + 0.52, uAssemble);
      float eased = 1.0 - pow(1.0 - p, 3.0);
      converged = eased;

      vec3 target = mix(aTargetBud, aTargetBloom, uBloom);
      float breathe = 1.0 + 0.01 * sin(uTime * 1.35 + target.y * 1.8);
      target.xz *= breathe;

      vec3 rotTarget = rotateY(target, uRoseRotY);

      vec3 floatOffset = vec3(
        sin(uTime * 0.5 + atlasIdx * 1.3) * 0.24,
        cos(uTime * 0.45 + atlasIdx * 2.1) * 0.18,
        sin(uTime * 0.48 + atlasIdx * 0.7) * 0.24
      ) * (1.0 - eased);

      float swirlAngle = (1.0 - eased) * (2.0 + mod(atlasIdx, 7.0) * 0.2);
      vec3 startSwirled = rotateY(aStartPos + floatOffset, swirlAngle);

      worldCenter = mix(startSwirled, rotTarget, eased);
      quadScale = mix(scaleSwarm, scaleRose, smoothstep(0.18, 0.96, eased));

      vec3 swarmColor = mix(vec3(0.96, 0.91, 0.94), aColor, 0.32);
      tintColor = mix(swarmColor, aColor, smoothstep(0.28, 0.94, eased));

      float swarmAlpha = 0.78;
      float roseAlpha = mix(0.58, 0.96, rimBoost);
      alpha = mix(swarmAlpha, roseAlpha, eased);
    }

    if (uMirror > 0.5) {
      float heightAboveFloor = max(0.0, worldCenter.y - uFloorY);
      worldCenter.y = 2.0 * uFloorY - worldCenter.y;

      vec3 refTint = isGreen > 0.5 ? vec3(0.30, 0.46, 0.34) : vec3(0.60, 0.16, 0.24);
      tintColor *= refTint;

      float reflectFade = exp(-heightAboveFloor * 0.14) * 0.72;
      alpha *= reflectFade * smoothstep(0.25, 0.85, uAssemble);
    }

    vec4 mvCenter = modelViewMatrix * vec4(worldCenter, 1.0);
    // Tiny forward nudge toward camera so micro-text lace sits crisply on top of its own petal surface
    mvCenter.z += 0.04 * converged;

    vec2 localPos = position.xy * quadScale;
    if (uMirror > 0.5) {
      localPos.y = -localPos.y;
    }
    mvCenter.xy += localPos;

    gl_Position = projectionMatrix * mvCenter;

    float col = mod(atlasIdx, uCols);
    float row = floor(atlasIdx / uCols);
    float uMin = col / uCols;
    float vMin = 1.0 - (row + 1.0) / uRows;
    vAtlasUv = vec2(uMin + uv.x / uCols, vMin + uv.y / uRows);

    vColor = tintColor;
    vAlpha = alpha;
    vConverged = converged;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uAtlas;

  varying vec2 vAtlasUv;
  varying vec3 vColor;
  varying float vAlpha;
  varying float vConverged;

  void main() {
    vec4 tex = texture2D(uAtlas, vAtlasUv);
    // Keep text delicate and lacy (never fat opaque rectangles!)
    float shapedA = mix(tex.a, pow(tex.a, 0.68) * 1.18, vConverged);
    float a = clamp(shapedA * vAlpha, 0.0, 1.0);
    if (a < 0.02) discard;
    gl_FragColor = vec4(vColor, a);
  }
`;

function createFloorSheen() {
  const geo = new THREE.PlaneGeometry(14, 14);
  geo.rotateX(-Math.PI / 2);
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: {
      uOpacity: { value: 0.0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec2 vUv;
      void main() {
        float d = length(vUv - 0.5) * 2.0;
        float glow = exp(-d * d * 5.8) * 0.09 * uOpacity;
        gl_FragColor = vec4(0.84, 0.22, 0.44, glow);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.y = FLOOR_Y + 0.005;
  return mesh;
}

function easeInOut(t) {
  const x = Math.max(0, Math.min(1, t));
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function evaluateAutoCamera(elapsed) {
  // Phase 1 (0..8.5s): Wide hero angle watching floating phrases swarm & assemble
  if (elapsed < 8.5) {
    const k = easeInOut(elapsed / 8.5);
    return {
      theta: lerp(-0.35, 0.25, k),
      phi: lerp(1.36, 1.24, k),
      radius: lerp(10.6, 8.2, k),
      targetY: lerp(-0.35, -0.45, k),
    };
  }
  // Phase 2 (8.5..15.0s): Rose blooms open, rotating hero showcase
  if (elapsed < 15.0) {
    const k = easeInOut((elapsed - 8.5) / 6.5);
    return {
      theta: lerp(0.25, 1.15, k),
      phi: lerp(1.24, 1.16, k),
      radius: lerp(8.2, 7.6, k),
      targetY: lerp(-0.45, -0.58, k),
    };
  }
  // Phase 3 (15.0..21.5s): Low reflective angle showing full rose, stem, leaves & mirror floor
  if (elapsed < 21.5) {
    const k = easeInOut((elapsed - 15.0) / 6.5);
    return {
      theta: lerp(1.15, 2.05, k),
      phi: lerp(1.16, 1.38, k),
      radius: lerp(7.6, 8.8, k),
      targetY: lerp(-0.58, -1.48, k),
    };
  }
  // Phase 4 (21.5..28.5s): High/top-down spiral petals + deep crimson reflection directly below
  if (elapsed < 28.5) {
    const k = easeInOut((elapsed - 21.5) / 7.0);
    return {
      theta: lerp(2.05, 3.05, k),
      phi: lerp(1.38, 0.56, k),
      radius: lerp(8.8, 9.4, k),
      targetY: lerp(-1.48, -0.92, k),
    };
  }
  // Phase 5 (28.5s+): Smooth glide back to reflective 3/4 hero profile with continuous rotation
  const tAfter = elapsed - 28.5;
  const k = easeInOut(Math.min(1, tAfter / 5.5));
  return {
    theta: 3.05 + tAfter * 0.14,
    phi: lerp(0.56, 1.24, k),
    radius: lerp(9.4, 8.6, k),
    targetY: lerp(-0.92, -1.20, k),
  };
}

function init() {
  const canvas = document.getElementById("scene");
  const hint = document.getElementById("hint");
  const buttons = Array.from(document.querySelectorAll(".pill-btn"));

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    alpha: false,
    powerPreference: "high-performance",
  });
  renderer.setClearColor(0x000000, 1);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x000000);

  const camera = new THREE.PerspectiveCamera(
    45,
    window.innerWidth / window.innerHeight,
    0.1,
    100
  );

  const atlasTex = createTextAtlas();
  const instGeo = buildRoseParticles();
  const silkGeo = buildSilkyPetalMesh();

  const sharedUniforms = {
    uAtlas: { value: atlasTex },
    uTime: { value: 0 },
    uAssemble: { value: 0 },
    uBloom: { value: 0 },
    uRoseRotY: { value: 0 },
    uFloorY: { value: FLOOR_Y },
    uCols: { value: ATLAS_COLS },
    uRows: { value: ATLAS_ROWS },
    uSilkOpacity: { value: 0 },
  };

  // Depth-writing silky petals separate every single concentric layer cleanly in 3D!
  const silkMainMat = new THREE.ShaderMaterial({
    vertexShader: SILK_VERTEX,
    fragmentShader: SILK_FRAGMENT,
    transparent: true,
    depthWrite: true,
    depthTest: true,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    uniforms: { ...sharedUniforms, uMirror: { value: 0.0 } },
  });

  const silkMirrorMat = new THREE.ShaderMaterial({
    vertexShader: SILK_VERTEX,
    fragmentShader: SILK_FRAGMENT,
    transparent: true,
    depthWrite: true,
    depthTest: true,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    uniforms: { ...sharedUniforms, uMirror: { value: 1.0 } },
  });

  const mainMat = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    uniforms: { ...sharedUniforms, uMirror: { value: 0.0 } },
  });

  const mirrorMat = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.NormalBlending,
    side: THREE.DoubleSide,
    uniforms: { ...sharedUniforms, uMirror: { value: 1.0 } },
  });

  const silkMirrorMesh = new THREE.Mesh(silkGeo, silkMirrorMat);
  silkMirrorMesh.frustumCulled = false;
  silkMirrorMesh.renderOrder = 1;

  const mirrorMesh = new THREE.Mesh(instGeo, mirrorMat);
  mirrorMesh.frustumCulled = false;
  mirrorMesh.renderOrder = 2;

  const silkMainMesh = new THREE.Mesh(silkGeo, silkMainMat);
  silkMainMesh.frustumCulled = false;
  silkMainMesh.renderOrder = 3;

  const roseMesh = new THREE.Mesh(instGeo, mainMat);
  roseMesh.frustumCulled = false;
  roseMesh.renderOrder = 4;

  const floorSheen = createFloorSheen();
  floorSheen.renderOrder = 0;

  scene.add(floorSheen);
  scene.add(silkMirrorMesh);
  scene.add(mirrorMesh);
  scene.add(silkMainMesh);
  scene.add(roseMesh);

  let mode = "auto";
  let presetTarget = null;
  let camState = { theta: -0.35, phi: 1.36, radius: 10.6, targetY: -0.35 };
  let manualTarget = { ...camState };
  let portraitZoom = 1.0;

  const params = new URLSearchParams(window.location.search);
  const viewParam = params.get("view");
  const timeParam = params.get("t");

  let startTime = performance.now() / 1000;
  let frozenElapsed = null;

  if (timeParam !== null && !Number.isNaN(parseFloat(timeParam))) {
    frozenElapsed = Math.max(0, parseFloat(timeParam));
  }

  function setActiveButton(actionName) {
    buttons.forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.action === actionName);
    });
  }

  function applyPreset(name, instant = false) {
    if (name === "mirror") {
      presetTarget = { theta: 0.42, phi: 1.36, radius: 8.6, targetY: -1.48 };
      mode = "preset";
    } else if (name === "top") {
      presetTarget = { theta: 0.35, phi: 0.56, radius: 9.4, targetY: -0.92 };
      mode = "preset";
    } else if (name === "auto") {
      mode = "auto";
      presetTarget = null;
    }
    if (instant && presetTarget) {
      camState = { ...presetTarget };
      manualTarget = { ...presetTarget };
    }
    setActiveButton(name);
  }

  if (viewParam === "swarm") {
    frozenElapsed = 3.8;
    camState = evaluateAutoCamera(frozenElapsed);
  } else if (viewParam === "mirror") {
    frozenElapsed = 20.0;
    applyPreset("mirror", true);
  } else if (viewParam === "topdown") {
    frozenElapsed = 27.0;
    applyPreset("top", true);
  } else if (frozenElapsed !== null) {
    camState = evaluateAutoCamera(frozenElapsed);
  }

  const hintTimer = setTimeout(() => hint && hint.classList.add("hidden"), 5000);
  function dismissHint() {
    clearTimeout(hintTimer);
    if (hint) hint.classList.add("hidden");
  }

  buttons.forEach((btn) => {
    btn.addEventListener("click", () => {
      dismissHint();
      const action = btn.dataset.action;
      if (action === "replay") {
        frozenElapsed = null;
        startTime = performance.now() / 1000;
        mode = "auto";
        presetTarget = null;
        setActiveButton("auto");
      } else if (action === "mirror") {
        if (frozenElapsed === null && performance.now() / 1000 - startTime < 12) {
          startTime = performance.now() / 1000 - 15.0;
        }
        applyPreset("mirror", false);
      } else if (action === "top") {
        if (frozenElapsed === null && performance.now() / 1000 - startTime < 12) {
          startTime = performance.now() / 1000 - 15.0;
        }
        applyPreset("top", false);
      } else if (action === "auto") {
        frozenElapsed = null;
        applyPreset("auto", false);
      }
    });
  });

  const activePointers = new Map();
  let lastPinchDist = null;

  function takeManualControl() {
    dismissHint();
    if (mode !== "manual") {
      manualTarget = { ...camState };
      mode = "manual";
      setActiveButton("");
    }
  }

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture(e.pointerId);
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    takeManualControl();
    if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      lastPinchDist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
    }
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!activePointers.has(e.pointerId)) return;
    const prev = activePointers.get(e.pointerId);
    const dx = e.clientX - prev.x;
    const dy = e.clientY - prev.y;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      manualTarget.theta -= dx * 0.0075;
      manualTarget.phi = Math.max(0.14, Math.min(1.62, manualTarget.phi - dy * 0.0065));
    } else if (activePointers.size === 2) {
      const pts = Array.from(activePointers.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      if (lastPinchDist !== null) {
        const delta = lastPinchDist - dist;
        manualTarget.radius = Math.max(3.6, Math.min(16.0, manualTarget.radius + delta * 0.025));
      }
      lastPinchDist = dist;
    }
  });

  function releasePointer(e) {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) {
      lastPinchDist = null;
    }
  }
  canvas.addEventListener("pointerup", releasePointer);
  canvas.addEventListener("pointercancel", releasePointer);

  canvas.addEventListener(
    "wheel",
    (e) => {
      e.preventDefault();
      takeManualControl();
      manualTarget.radius = Math.max(3.6, Math.min(16.0, manualTarget.radius + e.deltaY * 0.006));
    },
    { passive: false }
  );

  function onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const aspect = w / h;
    camera.aspect = aspect;
    camera.fov = aspect < 0.8 ? 48 : 44;
    portraitZoom = aspect < 0.70 ? Math.min(1.26, 0.70 / aspect) : 1.0;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(w, h);
  }
  window.addEventListener("resize", onResize);
  onResize();

  let lastFrame = performance.now() / 1000;

  function renderFrame() {
    requestAnimationFrame(renderFrame);

    const now = performance.now() / 1000;
    const dt = Math.min(0.05, now - lastFrame);
    lastFrame = now;

    const elapsed = frozenElapsed !== null ? frozenElapsed : now - startTime;

    const assemble = Math.max(0, Math.min(1, elapsed / 9.2));
    const bloom = easeInOut(Math.max(0, Math.min(1, (elapsed - 6.8) / 6.7)));
    const silkOp = easeInOut(Math.max(0, (assemble - 0.58) / 0.42));

    sharedUniforms.uTime.value = elapsed;
    sharedUniforms.uAssemble.value = assemble;
    sharedUniforms.uBloom.value = bloom;
    sharedUniforms.uRoseRotY.value = elapsed * 0.24;
    sharedUniforms.uSilkOpacity.value = silkOp;

    silkMainMesh.visible = silkOp > 0.01;
    silkMirrorMesh.visible = silkOp > 0.01;

    floorSheen.material.uniforms.uOpacity.value = easeInOut(Math.max(0, (assemble - 0.35) / 0.65));

    const damp = frozenElapsed !== null ? 1.0 : 1.0 - Math.exp(-dt * 4.5);
    let desired;
    if (mode === "auto") {
      desired = evaluateAutoCamera(elapsed);
    } else if (mode === "preset" && presetTarget) {
      desired = presetTarget;
    } else {
      desired = manualTarget;
    }

    camState.theta = lerp(camState.theta, desired.theta, damp);
    camState.phi = lerp(camState.phi, desired.phi, damp);
    camState.radius = lerp(camState.radius, desired.radius, damp);
    camState.targetY = lerp(camState.targetY, desired.targetY, damp);

    const effectiveRadius = camState.radius * (mode === "manual" ? 1.0 : portraitZoom);
    const sinPhi = Math.sin(camState.phi);
    camera.position.set(
      effectiveRadius * sinPhi * Math.sin(camState.theta),
      camState.targetY + effectiveRadius * Math.cos(camState.phi),
      effectiveRadius * sinPhi * Math.cos(camState.theta)
    );
    camera.lookAt(0, camState.targetY, 0);

    renderer.render(scene, camera);
  }

  renderFrame();
}

init();

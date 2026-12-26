/**
 * Sons feitos no navegador, em estéreo a 44,1 kHz, com camadas e reverberação.
 * As vozes partem de duas falas gravadas com o sintetizador do Windows (npm run vozes).
 * O resto é calculado, sem arquivos. Cada receita desenha num OfflineAudioContext.
 */
const RATE = 44100;
type Ctx = OfflineAudioContext;
type Recipe = (c: Ctx, out: AudioNode) => void | Promise<void>;

const rand = (a: number, b: number) => a + Math.random() * (b - a);

function noise(
  c: Ctx,
  seconds: number,
  color: 'branco' | 'rosa' | 'marrom',
): AudioBufferSourceNode {
  const buffer = c.createBuffer(2, Math.ceil(seconds * RATE), RATE);
  for (let ch = 0; ch < 2; ch++) {
    const d = buffer.getChannelData(ch);
    const b = [0, 0, 0];
    let brown = 0;
    for (let i = 0; i < d.length; i++) {
      const w = Math.random() * 2 - 1;
      if (color === 'branco') d[i] = w;
      else if (color === 'rosa') {
        b[0] = 0.99765 * b[0]! + w * 0.099046;
        b[1] = 0.963 * b[1]! + w * 0.2965164;
        b[2] = 0.57 * b[2]! + w * 1.0526913;
        d[i] = (b[0] + b[1] + b[2] + w * 0.1848) * 0.2;
      } else {
        brown = (brown + 0.02 * w) / 1.02;
        d[i] = brown * 3.5;
      }
    }
  }
  const node = c.createBufferSource();
  node.buffer = buffer;
  return node;
}
function filter(c: Ctx, type: BiquadFilterType, frequency: number, q = 0.7): BiquadFilterNode {
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = q;
  return f;
}
function gain(c: Ctx, value: number): GainNode {
  const g = c.createGain();
  g.gain.value = value;
  return g;
}
const chain = (...nodes: AudioNode[]) => nodes.reduce((a, b) => (a.connect(b), b));

/** Reverberação: ruído que decai e escurece, como em rua de pedra (curta) ou catedral (longa). */
function space(c: Ctx, out: AudioNode, seconds: number, wet: number, dark: number): GainNode {
  const input = gain(c, 1);
  const impulse = c.createBuffer(2, Math.ceil(seconds * RATE), RATE);
  for (let ch = 0; ch < 2; ch++) {
    const d = impulse.getChannelData(ch);
    let low = 0;
    for (let i = 0; i < d.length; i++) {
      const t = i / d.length;
      low += (Math.random() * 2 - 1 - low) * (dark * (1 - t) + 0.02);
      d[i] = low * (1 - t) ** 3 * Math.min(1, i / 400);
    }
  }
  const verb = c.createConvolver();
  verb.buffer = impulse;
  input.connect(out);
  chain(input, verb, gain(c, wet), out);
  return input;
}
function pluck(g: AudioParam, at: number, peak: number, attack: number, decay: number) {
  g.setValueAtTime(0.0001, at);
  g.exponentialRampToValueAtTime(peak, at + attack);
  g.exponentialRampToValueAtTime(0.0001, at + attack + decay);
}
/** Curva lenta e irregular, para vento e chuva não soarem mecânicos. */
function drift(p: AudioParam, seconds: number, low: number, high: number, step: number) {
  p.setValueAtTime(rand(low, high), 0);
  for (let t = step; t < seconds + step; t += step * rand(0.6, 1.4))
    p.linearRampToValueAtTime(rand(low, high), t);
}

/** Sino grande: parciais inarmônicas de bronze, em pares levemente desafinados que pulsam. */
const bell =
  (pitch: number): Recipe =>
  (c, out) => {
    const hall = space(c, out, 4.5, 0.8, 0.35);
    const partials: [ratio: number, level: number, decay: number][] = [
      [0.5, 0.5, 9],
      [1, 0.42, 6.5],
      [1.19, 0.34, 4.8],
      [1.5, 0.14, 3.6],
      [2, 0.36, 3.2],
      [2.52, 0.13, 2],
      [2.67, 0.1, 1.7],
      [3.01, 0.12, 1.4],
      [4.1, 0.09, 0.9],
      [5.43, 0.06, 0.55],
      [6.8, 0.04, 0.35],
    ];
    for (const [ratio, level, decay] of partials)
      for (const side of [-1, 1]) {
        const o = c.createOscillator();
        o.frequency.value = pitch * ratio * (1 + side * 0.0011);
        const g = gain(c, 0);
        pluck(g.gain, 0.01, level * 0.5, 0.004 + 0.012 / ratio, decay);
        const pan = c.createStereoPanner();
        pan.pan.value = side * 0.35;
        chain(o, g, pan, hall);
        o.start();
      }
    const strike = noise(c, 0.2, 'rosa');
    const g = gain(c, 0);
    pluck(g.gain, 0.008, 0.5, 0.002, 0.07);
    chain(strike, filter(c, 'bandpass', 1500, 0.8), g, hall);
    strike.start();
  };

const thunder: Recipe = (c, out) => {
  const sky = space(c, out, 5, 0.9, 0.12);
  const strikes: [at: number, level: number, tone: number, decay: number][] = [
    [0.05, 0.9, 1800, 0.5],
    [0.2, 1, 420, 1.4],
  ];
  for (let t = 0.7; t < 4.6; t += rand(0.25, 0.7))
    strikes.push([t, rand(0.25, 0.75) * (1 - t / 6.5), rand(90, 240), rand(0.7, 1.7)]);
  for (const [at, level, tone, decay] of strikes) {
    const n = noise(c, decay + 0.4, 'marrom');
    const f = filter(c, 'lowpass', tone);
    f.frequency.setValueAtTime(tone, at);
    f.frequency.exponentialRampToValueAtTime(65, at + decay);
    const g = gain(c, 0);
    pluck(g.gain, at, level, at < 0.1 ? 0.004 : 0.09, decay);
    const pan = c.createStereoPanner();
    pan.pan.value = rand(-0.7, 0.7);
    chain(n, f, g, pan, sky);
    n.start(at);
  }
};

/** Trem ao longe: apito de três notas e baforadas que aceleram. */
const train: Recipe = (c, out) => {
  const street = space(c, out, 3, 0.75, 0.3);
  const far = filter(c, 'lowpass', 2600);
  far.connect(street);
  for (const [start, length] of [
    [0.05, 0.5],
    [0.75, 1.3],
  ] as const)
    for (const [k, hz] of [349, 440, 523].entries()) {
      const o = c.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(hz * 0.94, start);
      o.frequency.linearRampToValueAtTime(hz, start + 0.12);
      o.frequency.setValueAtTime(hz, start + length - 0.15);
      o.frequency.linearRampToValueAtTime(hz * 0.93, start + length + 0.15);
      const g = gain(c, 0);
      g.gain.setValueAtTime(0, start);
      g.gain.linearRampToValueAtTime(0.13 - k * 0.02, start + 0.09);
      g.gain.setValueAtTime(0.13 - k * 0.02, start + length - 0.1);
      g.gain.linearRampToValueAtTime(0, start + length + 0.18);
      chain(o, g, far);
      o.start(start);
      o.stop(start + length + 0.3);
      const breath = noise(c, length + 0.3, 'branco');
      chain(breath, filter(c, 'bandpass', hz * 3, 5), gain(c, 0.02), g);
      breath.start(start);
    }
  let gap = 0.42;
  for (let t = 1.9, i = 0; t < 6; t += gap, gap *= 0.955, i++) {
    const n = noise(c, 0.5, 'rosa');
    const g = gain(c, 0);
    pluck(g.gain, t, (i % 4 ? 0.5 : 0.8) * Math.min(1, (6.6 - t) / 2.5), 0.018, 0.26);
    chain(n, filter(c, 'bandpass', i % 2 ? 520 : 680, 0.7), g, far);
    n.start(t);
    const thump = c.createOscillator();
    thump.frequency.value = 62;
    const low = gain(c, 0);
    pluck(low.gain, t, 0.22, 0.01, 0.14);
    chain(thump, low, far);
    thump.start(t);
    thump.stop(t + 0.3);
  }
};

/** Alerta: cordas graves em semitom, crescendo e sumindo. */
const alert: Recipe = (c, out) => {
  const hall = space(c, out, 4, 0.7, 0.2);
  const tone = filter(c, 'lowpass', 200, 1.2);
  tone.frequency.setValueAtTime(160, 0);
  tone.frequency.linearRampToValueAtTime(950, 1.7);
  tone.frequency.linearRampToValueAtTime(180, 4.2);
  const g = gain(c, 0);
  g.gain.setValueAtTime(0, 0);
  g.gain.linearRampToValueAtTime(0.16, 1.6);
  g.gain.linearRampToValueAtTime(0, 4.4);
  chain(tone, g, hall);
  for (const hz of [55, 82.4, 110, 116.5, 164.8])
    for (const cents of [-9, 0, 8]) {
      const o = c.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = hz;
      o.detune.value = cents + rand(-2, 2);
      const pan = c.createStereoPanner();
      pan.pan.value = cents / 14;
      chain(o, gain(c, 0.3), pan, tone);
      o.start();
      o.stop(4.6);
    }
};

/** Captura: porta de ferro que bate e tranca. */
const capture: Recipe = (c, out) => {
  const cell = space(c, out, 3, 0.8, 0.4);
  const slam = (at: number, level: number, pitch: number, decay: number) => {
    for (const ratio of [1, 1.47, 2.09, 2.56, 3.39, 4.08, 5.2]) {
      const o = c.createOscillator();
      o.frequency.value = pitch * ratio;
      const g = gain(c, 0);
      pluck(g.gain, at, (level * 0.2) / Math.sqrt(ratio), 0.002, decay / Math.sqrt(ratio));
      chain(o, g, cell);
      o.start(at);
    }
    const n = noise(c, 0.4, 'marrom');
    const g = gain(c, 0);
    pluck(g.gain, at, level, 0.003, 0.22);
    chain(n, filter(c, 'lowpass', 900), g, cell);
    n.start(at);
  };
  slam(0.05, 1, 118, 1.5);
  slam(0.75, 0.22, 640, 0.16);
  slam(0.95, 0.35, 480, 0.24);
};

/** Cavalo e carruagem passando de um lado ao outro sobre paralelepípedos. */
const hooves: Recipe = (c, out) => {
  const street = space(c, out, 1.3, 0.45, 0.45);
  const pan = c.createStereoPanner();
  const from = Math.random() < 0.5 ? -0.85 : 0.85;
  pan.pan.setValueAtTime(from, 0);
  pan.pan.linearRampToValueAtTime(-from, 7);
  const pass = gain(c, 0);
  pass.gain.setValueAtTime(0.02, 0);
  pass.gain.linearRampToValueAtTime(1, 3.4);
  pass.gain.linearRampToValueAtTime(0, 7);
  chain(pass, pan, street);
  const beat = 0.62;
  for (let t = 0.1; t < 6.8; t += beat)
    for (const [k, offset] of [0, 0.24, 0.5, 0.74].entries()) {
      const at = t + offset * beat + rand(-0.012, 0.012);
      const n = noise(c, 0.12, 'branco');
      const g = gain(c, 0);
      pluck(g.gain, at, rand(0.7, 1), 0.0015, 0.045);
      chain(n, filter(c, 'bandpass', [820, 1180, 760, 1060][k]! * rand(0.95, 1.05), 5), g, pass);
      n.start(at);
      const body = c.createOscillator();
      body.frequency.value = k % 2 ? 210 : 165;
      const low = gain(c, 0);
      pluck(low.gain, at, 0.22, 0.002, 0.05);
      chain(body, low, pass);
      body.start(at);
      body.stop(at + 0.12);
    }
  const wheels = noise(c, 7.2, 'marrom');
  const rattle = gain(c, 0.4);
  drift(rattle.gain, 7, 0.2, 0.6, 0.11);
  chain(wheels, filter(c, 'bandpass', 260, 0.6), rattle, pass);
  wheels.start();
};

const rain =
  (seconds: number): Recipe =>
  (c, out) => {
    const hiss = noise(c, seconds, 'rosa');
    const level = gain(c, 0.5);
    drift(level.gain, seconds, 0.4, 0.55, 1.4);
    chain(hiss, filter(c, 'highpass', 500), filter(c, 'lowpass', 6500, 0.4), level, out);
    hiss.start();
    const roofs = noise(c, seconds, 'marrom');
    chain(roofs, filter(c, 'bandpass', 240, 0.5), gain(c, 0.35), out);
    roofs.start();
    // Pingos próximos: escritos direto nas amostras, pois são centenas.
    const drops = c.createBuffer(2, Math.ceil(seconds * RATE), RATE);
    for (let k = 0; k < seconds * 75; k++) {
      const at = Math.floor(rand(0, drops.length - 2000));
      const hz = rand(900, 4200);
      const loud = rand(0.02, 0.16) * Math.random();
      const side = Math.random();
      for (let i = 0; i < 1400; i++) {
        const v =
          Math.sin((2 * Math.PI * hz * (1 + i / 9000) * i) / RATE) *
          Math.exp(-i / 190) *
          loud *
          Math.min(1, i / 12);
        drops.getChannelData(0)[at + i]! += v * (1 - side);
        drops.getChannelData(1)[at + i]! += v * side;
      }
    }
    const node = c.createBufferSource();
    node.buffer = drops;
    node.connect(space(c, out, 0.8, 0.3, 0.5));
    node.start();
  };

const wind =
  (seconds: number): Recipe =>
  (c, out) => {
    const layers: [low: number, high: number, q: number, level: number, step: number][] = [
      [110, 240, 0.6, 0.9, 2.6],
      [320, 720, 3.5, 0.22, 1.7],
      [800, 1300, 7, 0.045, 1.2],
    ];
    for (const [low, high, q, level, step] of layers) {
      const n = noise(c, seconds, 'rosa');
      const f = filter(c, 'bandpass', low, q);
      drift(f.frequency, seconds, low, high, step);
      const g = gain(c, level);
      drift(g.gain, seconds, level * 0.25, level, step);
      chain(n, f, g, out);
      n.start();
    }
  };

/** Fundo da cidade: rumor distante e grave, quase um silêncio cheio. */
const city =
  (seconds: number): Recipe =>
  (c, out) => {
    const far = noise(c, seconds, 'marrom');
    const g = gain(c, 0.6);
    drift(g.gain, seconds, 0.4, 0.65, 2.2);
    chain(far, filter(c, 'lowpass', 260), g, out);
    far.start();
    const air = noise(c, seconds, 'rosa');
    const a = gain(c, 0.1);
    drift(a.gain, seconds, 0.05, 0.11, 1.8);
    chain(air, filter(c, 'bandpass', 520, 0.6), a, out);
    air.start();
  };

/** Murmúrio calculado, sem palavras, para quando não há gravação: garganta, três formantes e sílabas. */
function murmur(c: Ctx, pitch: number): AudioBuffer {
  const rate = 16000;
  const buffer = c.createBuffer(1, rate * 24, rate);
  const d = buffer.getChannelData(0);
  const vowels = [
    [730, 1090, 2440],
    [530, 1840, 2480],
    [390, 1990, 2550],
    [570, 840, 2410],
    [440, 1020, 2240],
  ];
  const state = [0, 0, 0, 0, 0, 0];
  let phase = 0;
  let end = 0;
  let start = 0;
  let loud = 0;
  let tone = pitch;
  let vowel = vowels[0]!;
  for (let i = 0; i < d.length; i++) {
    if (i >= end) {
      start = i;
      end = i + Math.floor(rate * rand(0.11, 0.24));
      loud = Math.random() < 0.14 ? 0 : rand(0.5, 1);
      tone = pitch * rand(0.86, 1.2);
      vowel = vowels[Math.floor(Math.random() * vowels.length)]!;
    }
    phase = (phase + tone / rate) % 1;
    const throat = (1 - 2 * phase) * 0.6 + (Math.random() - 0.5) * 0.12;
    const shape = Math.sin((Math.PI * (i - start)) / (end - start)) ** 0.6 * loud;
    let sum = 0;
    for (let f = 0; f < 3; f++) {
      const r = Math.exp((-Math.PI * (70 + f * 50)) / rate);
      const y =
        throat * (1 - r) +
        2 * r * Math.cos((2 * Math.PI * vowel[f]!) / rate) * state[f * 2]! -
        r * r * state[f * 2 + 1]!;
      state[f * 2 + 1] = state[f * 2]!;
      state[f * 2] = y;
      sum += y / (f + 1);
    }
    d[i] = sum * shape;
  }
  return buffer;
}

let speech: Promise<(ArrayBuffer | null)[]> | null = null;
/** Falas de origem: um homem e uma mulher. Sem gravação, cada um vira murmúrio calculado. */
async function voices(c: Ctx): Promise<AudioBuffer[]> {
  speech ??= Promise.all(
    ['daniel', 'maria'].map(async (name) => {
      const r = await fetch(`/sounds/voz-${name}.wav`).catch(() => null);
      // O servidor pode responder a página inicial no lugar do arquivo que falta.
      return r?.ok && r.headers.get('content-type')?.startsWith('audio/') ? r.arrayBuffer() : null;
    }),
  );
  return Promise.all(
    (await speech).map((data, i) =>
      data ? c.decodeAudioData(data.slice(0)) : murmur(c, i ? 195 : 112),
    ),
  );
}
/**
 * Muita gente falando ao mesmo tempo. Cada pessoa tem tom, lado, distância e pausas próprios;
 * juntas, viram murmúrio e nenhuma frase se destaca.
 */
async function babble(c: Ctx, out: AudioNode, seconds: number, people: number, near: number) {
  const sources = await voices(c);
  for (let i = 0; i < people; i++) {
    const buffer = sources[i % 2]!;
    const pan = c.createStereoPanner();
    pan.pan.value = rand(-0.95, 0.95);
    const distance = Math.random();
    const tone = filter(c, 'lowpass', 900 + (1 - distance) * 2600 * near);
    const level = gain(c, (0.25 + (1 - distance) * 0.6) / Math.sqrt(people));
    chain(tone, level, pan, out);
    let t = rand(-2, 0.5);
    while (t < seconds) {
      const rate = (i % 2 ? 0.9 : 0.96) * rand(0.9, 1.13);
      const length = rand(1.2, 4.2);
      const n = c.createBufferSource();
      n.buffer = buffer;
      n.playbackRate.value = rate;
      const g = gain(c, 0);
      const at = Math.max(0, t);
      g.gain.setValueAtTime(0, at);
      g.gain.linearRampToValueAtTime(rand(0.6, 1), at + 0.12);
      g.gain.setValueAtTime(0.8, at + length - 0.2);
      g.gain.linearRampToValueAtTime(0, at + length);
      chain(n, g, tone);
      n.start(at, rand(0, buffer.duration - length * rate - 0.1), length * rate);
      t = at + length + rand(0.2, 2.4);
    }
  }
}
const street =
  (seconds: number): Recipe =>
  async (c, out) => {
    const air = space(c, out, 1.6, 0.6, 0.3);
    await babble(c, filterTo(c, 'highpass', 170, air), seconds, 26, 0.55);
  };
const crowd =
  (seconds: number): Recipe =>
  async (c, out) => {
    const square = space(c, out, 2.2, 0.8, 0.3);
    await babble(c, filterTo(c, 'highpass', 150, square), seconds, 60, 0.9);
  };
const tavern =
  (seconds: number): Recipe =>
  async (c, out) => {
    const room = space(c, out, 0.9, 0.7, 0.4);
    await babble(c, filterTo(c, 'highpass', 130, room), seconds, 18, 1);
    // Canecas que se tocam e batem na mesa.
    for (let t = 0.6; t < seconds; t += rand(0.7, 3.2)) {
      const pan = c.createStereoPanner();
      pan.pan.value = rand(-0.8, 0.8);
      pan.connect(room);
      if (Math.random() < 0.6)
        for (const hz of [1, 1.58, 2.41, 3.2]) {
          const o = c.createOscillator();
          o.frequency.value = hz * rand(1500, 1580);
          const g = gain(c, 0);
          pluck(g.gain, t, rand(0.012, 0.03) / hz, 0.001, 0.32 / hz);
          chain(o, g, pan);
          o.start(t);
          o.stop(t + 0.5);
        }
      else {
        const n = noise(c, 0.2, 'marrom');
        const g = gain(c, 0);
        pluck(g.gain, t, rand(0.12, 0.25), 0.002, 0.09);
        chain(n, filter(c, 'lowpass', 420), g, pan);
        n.start(t);
      }
    }
  };
function filterTo(c: Ctx, type: BiquadFilterType, hz: number, to: AudioNode) {
  const f = filter(c, type, hz);
  f.connect(to);
  return f;
}

/** Duas pessoas passando: salto, sola e um raspar de areia na pedra. */
const steps: Recipe = (c, out) => {
  const alley = space(c, out, 1.5, 0.5, 0.4);
  for (const [pace, pitch, from, level] of [
    [0.53, 1, -0.8, 1],
    [0.6, 1.3, 0.7, 0.55],
  ] as const) {
    const pan = c.createStereoPanner();
    pan.pan.setValueAtTime(from, 0);
    pan.pan.linearRampToValueAtTime(-from, 6.5);
    const pass = gain(c, 0);
    pass.gain.linearRampToValueAtTime(level, 3);
    pass.gain.linearRampToValueAtTime(0, 6.6);
    chain(pass, pan, alley);
    for (let t = rand(0.05, 0.4); t < 6.4; t += pace * rand(0.96, 1.04))
      for (const [offset, hz, loud, decay] of [
        [0, 190, 0.8, 0.055],
        [0.07, 1100, 0.22, 0.05],
        [0.09, 3300, 0.06, 0.11],
      ] as const) {
        const n = noise(c, 0.2, 'rosa');
        const g = gain(c, 0);
        pluck(g.gain, t + offset, loud * rand(0.7, 1), 0.003, decay);
        chain(n, filter(c, 'bandpass', hz * pitch * rand(0.92, 1.08), 1.3), g, pass);
        n.start(t + offset);
      }
  }
};

export const SOUNDS = {
  rua: { name: 'Gente na rua', seconds: 24, loop: true, recipe: street(27) },
  taverna: { name: 'Taverna cheia', seconds: 24, loop: true, recipe: tavern(27) },
  multidao: { name: 'Multidão', seconds: 20, loop: true, recipe: crowd(23) },
  passos: { name: 'Passos', seconds: 7.5, loop: false, recipe: steps },
  sino: { name: 'Sino do relógio', seconds: 10, loop: false, recipe: bell(196) },
  sinoGrave: { name: 'Décima terceira badalada', seconds: 11, loop: false, recipe: bell(131) },
  trovao: { name: 'Trovão', seconds: 9, loop: false, recipe: thunder },
  trem: { name: 'Trem', seconds: 8.5, loop: false, recipe: train },
  carruagem: { name: 'Carruagem', seconds: 8, loop: false, recipe: hooves },
  alerta: { name: 'Alerta', seconds: 7, loop: false, recipe: alert },
  captura: { name: 'Captura', seconds: 4.5, loop: false, recipe: capture },
  chuva: { name: 'Chuva', seconds: 14, loop: true, recipe: rain(17) },
  vento: { name: 'Vento', seconds: 20, loop: true, recipe: wind(23) },
  cidade: { name: 'Fundo da cidade', seconds: 16, loop: true, recipe: city(19) },
} as const;
export type SoundId = keyof typeof SOUNDS;

const BLEND = 3;

/** Desenha o som, emenda os contínuos e nivela o volume. */
export async function renderSound(
  id: SoundId,
): Promise<{ left: Float32Array; right: Float32Array }> {
  const { seconds, loop, recipe } = SOUNDS[id];
  const c = new OfflineAudioContext(2, Math.ceil((seconds + (loop ? BLEND : 0)) * RATE), RATE);
  await recipe(c, c.destination);
  const buffer = await c.startRendering();
  const n = Math.floor(seconds * RATE);
  const channels = [0, 1].map((ch) => {
    const d = buffer.getChannelData(ch);
    const kept = d.slice(0, n);
    const fade = BLEND * RATE;
    if (loop)
      for (let i = 0; i < fade; i++) {
        // O que viria depois do fim se dissolve no começo: a volta não tem emenda.
        const t = (i / fade) * (Math.PI / 2);
        kept[i] = kept[i]! * Math.sin(t) + d[n + i]! * Math.cos(t);
      }
    else for (let i = 0; i < RATE * 0.4; i++) kept[n - 1 - i]! *= i / (RATE * 0.4);
    return kept;
  }) as [Float32Array, Float32Array];
  let peak = 0;
  for (const d of channels) for (const v of d) peak = Math.max(peak, Math.abs(v));
  for (const d of channels) for (let i = 0; i < d.length; i++) d[i]! *= 0.85 / (peak || 1);
  return { left: channels[0], right: channels[1] };
}

export function toWav({ left, right }: { left: Float32Array; right: Float32Array }): Blob {
  const view = new DataView(new ArrayBuffer(44 + left.length * 4));
  const ascii = (at: number, s: string) =>
    [...s].forEach((ch, i) => view.setUint8(at + i, ch.charCodeAt(0)));
  ascii(0, 'RIFF');
  view.setUint32(4, 36 + left.length * 4, true);
  ascii(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 2, true);
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 4, true);
  view.setUint16(32, 4, true);
  view.setUint16(34, 16, true);
  ascii(36, 'data');
  view.setUint32(40, left.length * 4, true);
  for (let i = 0; i < left.length; i++) {
    view.setInt16(44 + i * 4, left[i]! * 32767, true);
    view.setInt16(46 + i * 4, right[i]! * 32767, true);
  }
  return new Blob([view.buffer], { type: 'audio/wav' });
}

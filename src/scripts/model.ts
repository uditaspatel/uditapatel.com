import weights from '../data/model.json';

// A character-level language model: 10 letters in, two layers of 48 tanh units,
// 27 probabilities out (space, then a to z). See tools/train-model.py.
export const CTX = 10, EMB = 8, HID = 48, VOC = 27;
const sizes = [VOC * EMB, CTX * EMB * HID, HID, HID * HID, HID, HID * VOC, VOC];
const raw = Int8Array.from(atob(weights.data), (c) => c.charCodeAt(0));
let at = 0;
const [emb, w1, b1, w2, b2, w3, b3] = sizes.map((n, i) => {
  const part = Float32Array.from(raw.subarray(at, at + n), (v) => v * weights.scales[i]);
  at += n;
  return part;
});

export type Edge = { from: number; to: number; w: number };
export type Pass = { text: string; a: Float32Array; h: Float32Array; p: Float32Array; edges: Edge[][] };

export const clean = (s: string) => s.toLowerCase().replace(/[^a-z]+/g, ' ');
const id = (c: string) => (c === ' ' ? 0 : c.charCodeAt(0) - 96);
export const letter = (i: number) => (i ? String.fromCharCode(96 + i) : ' ');

const strongest = (edges: Edge[], n: number) => {
  edges.sort((x, y) => Math.abs(y.w) - Math.abs(x.w));
  const top = Math.abs(edges[0].w) || 1;
  return edges.slice(0, n).map((e) => ({ ...e, w: e.w / top }));
};

export function run(input: string): Pass {
  const text = clean(input).slice(-CTX).padStart(CTX);
  const a = new Float32Array(HID), h = new Float32Array(HID), p = new Float32Array(VOC);
  const e1: Edge[] = [], e2: Edge[] = [], e3: Edge[] = [];
  for (let j = 0; j < HID; j++) {
    let sum = b1[j];
    for (let c = 0; c < CTX; c++) {
      let w = 0;
      for (let k = 0; k < EMB; k++) w += emb[id(text[c]) * EMB + k] * w1[(c * EMB + k) * HID + j];
      sum += w;
      e1.push({ from: c, to: j, w });
    }
    a[j] = Math.tanh(sum);
  }
  for (let j = 0; j < HID; j++) {
    let sum = b2[j];
    for (let i = 0; i < HID; i++) { const w = a[i] * w2[i * HID + j]; sum += w; e2.push({ from: i, to: j, w }); }
    h[j] = Math.tanh(sum);
  }
  let total = 0;
  for (let o = 0; o < VOC; o++) {
    let sum = b3[o];
    for (let i = 0; i < HID; i++) { const w = h[i] * w3[i * VOC + o]; sum += w; e3.push({ from: i, to: o, w }); }
    total += p[o] = Math.exp(sum);
  }
  for (let o = 0; o < VOC; o++) p[o] /= total;
  return { text, a, h, p, edges: [strongest(e1, 110), strongest(e2, 130), strongest(e3, 90)] };
}

// Shakespeare could be rude, so words it learned from him are kept off the page.
const rude = /whor|slut|bitch|bastar|cunt|fuck|shit|nigg|rape|cock|dick|fag|(^| )ass/;
export function next(text: string, p: Float32Array, temperature = 0.5) {
  const q = Array.from(p, (v) => v ** (1 / temperature)), sum = q.reduce((x, y) => x + y, 0);
  for (let tries = 0; tries < 12; tries++) {
    let r = Math.random() * sum, i = 0;
    while (i < VOC - 1 && (r -= q[i]) > 0) i++;
    if (!rude.test(text + letter(i))) return letter(i);
  }
  return ' ';
}

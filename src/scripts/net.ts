import { run, next, clean, letter, CTX, HID, VOC, type Pass } from './model';

type P = [number, number];
const still = matchMedia('(prefers-reduced-motion: reduce)');
const prompts = ['to be or not ', 'the king of ', 'my lord ', 'i cannot '];
const FULL = 46;

function start(root: HTMLElement) {
  const canvas = root.querySelector('canvas')!, g = canvas.getContext('2d')!;
  const input = root.querySelector('input')!, button = root.querySelector('button')!;
  const bars = [...root.querySelectorAll<HTMLElement>('[data-bar]')];
  const { color: ink, fontFamily: font } = getComputedStyle(root);
  let W = 0, H = 0, tall = false, visible = true, raf = 0;
  let auto = !still.matches, turn = 0, wait = 300;
  let hover: [number, number] | null = null;
  let pass = run(input.value), old: Pass | null = null, began = performance.now(), length = 1900;

  // Where each layer sits: a line of letters, a circle, a square and a triangle.
  let mid: P[] = [], r = 0, cell = 0;
  const place = () => {
    if (tall) {
      cell = Math.min(30, W / CTX); r = Math.min(W * 0.22, H * 0.16);
      mid = [[W / 2, cell / 2 + 1], [r + 8, H * 0.35], [W - r * 1.18 - 8, H * 0.47], [W * 0.36, H * 0.82]];
    } else {
      cell = Math.min(40, (H - 4) / CTX); r = Math.min(H * 0.39, W * 0.125);
      mid = [[cell / 2, H * 0.5], [W * 0.3, H * 0.5], [W * 0.6, H * 0.5], [W - r * 1.2 - 14, H * 0.6]];
    }
  };
  const polar = (R: number, t: number): P => [R * Math.cos(t), R * Math.sin(t)];
  const node = (layer: number, i: number, t: number): P => {
    const [x, y] = mid[layer];
    if (layer === 0) { const d = (i - (CTX - 1) / 2) * cell; return tall ? [x + d, y] : [x, y + d]; }
    if (layer === 1) { const [u, v] = polar(r, (i / HID) * Math.PI * 2 + t * 0.05); return [x + u, y + v]; }
    const n = layer === 2 ? 4 : 3, per = (layer === 2 ? HID : VOC) / n, side = Math.floor(i / per), f = (i % per) / per;
    const R = r * (layer === 2 ? 1.18 : 1.25), turned = layer === 2 ? Math.PI / 4 - t * 0.035 : -Math.PI / 2;
    const [ax, ay] = polar(R, turned + (side / n) * Math.PI * 2), [bx, by] = polar(R, turned + ((side + 1) / n) * Math.PI * 2);
    return [x + ax + (bx - ax) * f, y + ay + (by - ay) * f];
  };

  const ease = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };
  const write = (s: string, x: number, y: number, size: number, weight: number) => {
    g.font = `${weight} ${size}px ${font}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, x, y);
  };

  function edges(p: Pass, prog: number, fade: number, t: number) {
    p.edges.forEach((list, s) => {
      const grow = ease(prog * 3.4 - s);
      if (!grow) return;
      for (const e of list) {
        const on = hover && ((hover[0] === s && hover[1] === e.from) || (hover[0] === s + 1 && hover[1] === e.to));
        const [ax, ay] = node(s, e.from, t), [bx, by] = node(s + 1, e.to, t), m = Math.abs(e.w);
        const x = ax + (bx - ax) * grow, y = ay + (by - ay) * grow;
        g.globalAlpha = fade * (hover ? (on ? 0.9 : 0.05) : 0.05 + m * 0.6);
        g.lineWidth = on ? 1.3 : 0.4 + m * 1.1;
        g.beginPath(); g.moveTo(ax, ay); g.lineTo(x, y); g.stroke();
        if (grow < 1 && m > 0.3) { g.globalAlpha = fade; g.beginPath(); g.arc(x, y, 1.8, 0, 7); g.fill(); }
      }
    });
  }

  function draw(now: number) {
    if (!W) return;
    const t = still.matches ? 0 : now / 1000, prog = still.matches ? 1 : Math.max(0, Math.min(1, (now - began) / length));
    g.clearRect(0, 0, W, H); g.strokeStyle = g.fillStyle = ink;
    if (old && prog < 0.45) edges(old, 1, 1 - prog / 0.45, t);
    edges(pass, prog, 1, t);
    g.globalAlpha = 1;

    // Letters going in
    for (let i = 0; i < CTX; i++) {
      const [x, y] = node(0, i, t), s = cell - 5, last = i === CTX - 1;
      g.fillStyle = last ? ink : '#fff'; g.lineWidth = 1.4;
      g.fillRect(x - s / 2, y - s / 2, s, s); g.strokeRect(x - s / 2, y - s / 2, s, s);
      g.fillStyle = last ? '#fff' : ink;
      if (pass.text[i] !== ' ') write(pass.text[i], x, y + 1, s * 0.52, 600);
    }
    // Hidden units: filled when positive, hollow when negative, bigger when stronger
    for (const layer of [1, 2]) {
      const unit = r / 145;
      const key = layer === 1 ? 'a' : 'h', k = ease(prog * 3.4 - layer + 0.25);
      for (let i = 0; i < HID; i++) {
        const v = (old ? old[key][i] : 0) * (1 - k) + pass[key][i] * k;
        const [x, y] = node(layer, i, t), s = Math.max(1.2, (1.6 + Math.abs(v) * 4.4) * unit);
        g.beginPath(); g.lineWidth = 1.2;
        if (layer === 1) g.arc(x, y, s, 0, 7); else g.rect(x - s, y - s, s * 2, s * 2);
        g.fillStyle = v > 0 ? ink : '#fff'; g.fill(); g.stroke();
      }
    }
    // Letters coming out, sized by probability
    const k = ease(prog * 3.4 - 2.6);
    let best = 0;
    for (let i = 0; i < VOC; i++) {
      if (pass.p[i] > pass.p[best]) best = i;
      const v = (old ? old.p[i] : 0) * (1 - k) + pass.p[i] * k, [x, y] = node(3, i, t), s = tall ? 4 + Math.sqrt(v) * 12 : (8 + Math.sqrt(v) * 15) * Math.max(0.72, Math.min(1, r / 145));
      const path = () => { g.beginPath(); g.moveTo(x, y - s * 1.15); g.lineTo(x + s, y + s * 0.6); g.lineTo(x - s, y + s * 0.6); g.closePath(); };
      path(); g.fillStyle = '#fff'; g.fill();
      g.globalAlpha = v > 0.15 ? 1 : v * 1.5; g.fillStyle = ink; g.fill(); g.globalAlpha = 1; g.lineWidth = 1.1; g.stroke();
      if (!tall || v > 0.06) { g.fillStyle = v > 0.15 ? '#fff' : ink; write(i ? letter(i) : '_', x, y, Math.max(tall ? 9 : 7.5, s * 0.75), 600); }
    }
    g.fillStyle = ink; g.globalAlpha = k; write(best ? letter(best) : 'space', mid[3][0], mid[3][1] + r * 0.08, r * (best ? 0.62 : 0.2), 700); g.globalAlpha = 1;
  }

  function show() {
    const top = Array.from(pass.p, (v, i) => [v, i]).sort((x, y) => y[0] - x[0]);
    bars.forEach((el, n) => {
      const [v, i] = top[n];
      el.querySelector('b')!.textContent = i ? letter(i) : '_';
      el.querySelector('span')!.textContent = `${Math.round(v * 100)}%`;
      el.style.setProperty('--p', String(v));
    });
  }
  function feed(ms: number) {
    old = pass; pass = run(input.value); began = performance.now(); length = ms; show();
    if (still.matches) draw(began);
  }
  function step() {
    input.value = (input.value + next(clean(input.value), pass.p)).replace(/ {2,}/g, ' ');
    input.scrollLeft = input.scrollWidth;
    feed(620);
  }
  const fresh = () => { input.value = prompts[++turn % prompts.length]; feed(900); };
  const label = () => { button.textContent = still.matches ? 'Next letter' : auto ? 'Pause' : 'Let it write'; };
  function frame(now: number) {
    raf = 0;
    if (!visible || document.hidden || still.matches) return;
    if (auto && now - began > length + wait) {
      if (input.value.length >= FULL) { fresh(); wait = 400; } else { step(); wait = input.value.length >= FULL ? 1800 : 90; }
    }
    draw(now);
    raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };

  input.addEventListener('focus', () => { auto = false; label(); });
  input.addEventListener('input', () => feed(520));
  button.addEventListener('click', () => {
    if (still.matches) return step();
    auto = !auto; wait = 0;
    if (auto && input.value.length >= FULL) fresh();
    label();
  });
  root.querySelector('form')!.addEventListener('submit', (e) => { e.preventDefault(); step(); });
  canvas.addEventListener('pointermove', (e) => {
    const box = canvas.getBoundingClientRect(), x = e.clientX - box.left, y = e.clientY - box.top;
    const now = performance.now(), t = still.matches ? 0 : now / 1000;
    let near = 15; hover = null;
    [CTX, HID, HID, VOC].forEach((n, l) => {
      for (let i = 0; i < n; i++) {
        const q = node(l, i, t), d = Math.hypot(q[0] - x, q[1] - y);
        if (d < near) { near = d; hover = [l, i]; }
      }
    });
    if (still.matches) draw(now);
  });
  canvas.addEventListener('pointerleave', () => { hover = null; if (still.matches) draw(performance.now()); });
  new ResizeObserver(() => {
    W = canvas.clientWidth; H = canvas.clientHeight; tall = W < 600;
    const d = Math.min(devicePixelRatio || 1, 2);
    canvas.width = W * d; canvas.height = H * d; g.setTransform(d, 0, 0, d, 0, 0);
    if (W) { place(); draw(performance.now()); }
  }).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(); }).observe(canvas);
  document.addEventListener('visibilitychange', wake);
  still.addEventListener('change', () => { auto = false; label(); draw(performance.now()); wake(); });
  document.fonts?.ready.then(() => draw(performance.now()));
  label(); show(); wake();
}

document.querySelectorAll<HTMLElement>('[data-net]').forEach(start);

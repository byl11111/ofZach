'use strict';
window.lessons = new Map();
window.draftLessons = new Map();
const TAU = Math.PI * 2;
const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(max, x));
const lerp = (a, b, t) => a + (b - a) * t;
const map = (x, a, b, c, d) => lerp(c, d, clamp((x - a) / (b - a)));
const mixPoint = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t) });
const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
const angle = (a, b) => Math.atan2(b.y - a.y, b.x - a.x);
const wrapAngle = a => Math.atan2(Math.sin(a), Math.cos(a));
const gray = v => 'rgb(' + v + ' ' + v + ' ' + v + ')';
const flat = (c, w, h, color) => { c.fillStyle = color; c.fillRect(0, 0, w, h); };
function dot(c, x, y, r, color) {
  c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fillStyle = color; c.fill();
}
function line(c, a, b, color = '#171715', width = 1) {
  c.beginPath(); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.strokeStyle = color; c.lineWidth = width; c.stroke();
}
function poly(c, points, color = '#171715', width = 1) {
  if (points.length < 2) return;
  c.beginPath(); c.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) c.lineTo(points[i].x, points[i].y);
  c.strokeStyle = color; c.lineWidth = width; c.stroke();
}
function polygon(c, points, color) {
  if (points.length < 3) return;
  c.beginPath(); c.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i++) c.lineTo(points[i].x, points[i].y);
  c.closePath(); c.fillStyle = color; c.fill();
}
function label(c, text, x, y, color = '#1a1a1a', size = 17) {
  c.fillStyle = color; c.font = size + 'px system-ui'; c.textAlign = 'left'; c.textBaseline = 'alphabetic'; c.fillText(text, x, y);
}
function elements(tag, text, classname) {
  const element = document.createElement(tag);
  if (text != null) element.textContent = text;
  if (classname) element.className = classname;
  return element;
}
function define(key, title, usage, principle, formulas, steps, create, note = '') {
  if (lessons.has(key)) throw new Error('Duplicate JS implementation ' + key);
  lessons.set(key, { title, usage, principle, formulas, steps, create, note });
}
function canvasBuffer(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = h;
  return canvas.getContext('2d', { willReadFrequently: true });
}
function signal(c, data, x, y, w, h, color = '#1d1d1d', stretch = 1, background = '#fff') {
  c.fillStyle = background; c.fillRect(x, y, w, h);
  line(c, { x, y: y+h/2 }, { x: x+w, y: y+h/2 }, '#bdb9af');
  const points = Array.from(data, (v, i) => ({ x: x + i*w/(data.length-1), y: y+h/2 - clamp(v*stretch, -1, 1)*h*0.48 }));
  poly(c, points, color, 1.35);
}
function uniform(points, count) {
  if (points.length < 2) return points.slice();
  const lengths = [0];
  for (let i=1; i<points.length; i++) lengths.push(lengths.at(-1) + dist(points[i-1], points[i]));
  const total = lengths.at(-1);
  if (!total || count < 2) return points.slice(0, 1);
  let j = 1;
  return Array.from({ length: count }, (_, i) => {
    const target = total * i / (count-1);
    while (j < lengths.length-1 && lengths[j] < target) j++;
    return mixPoint(points[j-1], points[j], (target-lengths[j-1])/(lengths[j]-lengths[j-1] || 1));
  });
}
function strokeExample(w, h, offset = 0, count = 112) {
  return Array.from({ length: count }, (_, i) => {
    const t = i/(count-1);
    return { x: w*(0.17+0.66*t+0.06*Math.sin(1.5*TAU*t)), y: h*(0.52+offset+0.19*Math.sin(TAU*t+0.33) + 0.09*Math.sin(2*TAU*t)), t: t*2.7 };
  });
}

function mountScene(host, entry, implementation) {
  const { width: w, height: h } = entry;
  const stage = elements('div', null, 'stage');
  const controls = elements('div', null, 'controls');
  const canvas = elements('canvas');
  const status = elements('p', null, 'status');
  status.hidden = true; status.setAttribute('aria-live','polite');
  canvas.width = w; canvas.height = h; canvas.tabIndex = 0;
  canvas.setAttribute('aria-label', implementation.title + '交互画布');
  stage.append(controls, canvas, status);
  host.append(stage);
  const c = canvas.getContext('2d');
  const mouse = { x: w/2, y: h/2, down: false, inside: false, button: 0 };
  const keys = new Set();
  const cleanup = [];
  let disposed = false, activePointer = null, request = null;
  const env = {
    c, w, h, mouse, keys, canvas, entry, now: 0,
    dispose: fn => cleanup.push(fn),
    isDisposed: () => disposed,
    asset: name => lessonImages[entry.assets[name]] || entry.assets[name],
    status(text) { if (status.textContent !== text) status.textContent = text; status.hidden = !text; },
    button(text, action) {
      const button = elements('button', text); button.type = 'button'; button.addEventListener('click', action);
      controls.append(button); return button;
    },
    toggle(text, selected, action) {
      const button = env.button(text, () => {
        const value = button.getAttribute('aria-pressed') !== 'true';
        button.setAttribute('aria-pressed', value); action(value);
      });
      button.setAttribute('aria-pressed', selected); return button;
    },
    range(text, min, max, step, value) {
      const label = elements('label', text), field = elements('input'), out = elements('output', value);
      Object.assign(field, { type: 'range', min, max, step, value });
      field.setAttribute('aria-label', text);
      field.addEventListener('input', () => { out.textContent = field.value; });
      label.append(field, out); controls.append(label);
      return { field, get value() { return field.valueAsNumber; }, set value(v) { field.value = v; out.textContent = field.value; } };
    },
    select(text, choices) {
      const field = elements('select'), label = elements('label', text);
      for (const [val, title] of choices) {
        const item = elements('option', title); item.value = val; field.append(item);
      }
      label.append(field); controls.append(label); return field;
    },
    file(text, accept, load) {
      const field = elements('input'), label = elements('label', text);
      field.type = 'file'; field.accept = accept;
      field.addEventListener('change', () => { const f = field.files[0]; if (f) load(f); });
      label.append(field); controls.append(label); return field;
    }
  };
  const scene = implementation.create(env) || {};
  controls.hidden = controls.childElementCount === 0;
  const locate = event => {
    const bounds = canvas.getBoundingClientRect();
    mouse.x = clamp((event.clientX - bounds.left)*w/bounds.width, 0, w-0.001);
    mouse.y = clamp((event.clientY - bounds.top)*h/bounds.height, 0, h-0.001);
    return { x: mouse.x, y: mouse.y, t: env.now, button: mouse.button };
  };
  canvas.addEventListener('pointerdown', event => {
    if (activePointer !== null) return;
    activePointer = event.pointerId; mouse.down = true; mouse.inside = true; mouse.button = event.button;
    canvas.focus({ preventScroll: true });
    if (event.isTrusted) canvas.setPointerCapture(event.pointerId);
    scene.down?.(locate(event));
  });
  canvas.addEventListener('pointermove', event => {
    if (activePointer !== null && event.pointerId !== activePointer) return;
    const p = locate(event); mouse.inside = true;
    scene.move?.(p);
    if (mouse.down) scene.drag?.(p);
  });
  canvas.addEventListener('pointerleave', () => { mouse.inside = false; });
  canvas.addEventListener('pointerup', event => {
    if (activePointer !== event.pointerId) return;
    mouse.down = false; activePointer = null; scene.up?.(locate(event));
  });
  canvas.addEventListener('pointercancel', () => { mouse.down = false; activePointer = null; scene.cancel?.(); });
  canvas.addEventListener('contextmenu', event => event.preventDefault());
  canvas.addEventListener('keydown', ev => {
    const key = ev.key.toLowerCase();
    keys.add(key);
    if (key === ' ' || key.startsWith('arrow')) ev.preventDefault();
    if (!ev.repeat) scene.key?.(key);
  });
  canvas.addEventListener('keyup', ev => keys.delete(ev.key.toLowerCase()));
  canvas.addEventListener('blur', () => keys.clear());
  let previous = performance.now();
  function draw(timestamp) {
    const dt = clamp((timestamp - previous) / 1000, 0, .05);
    previous = timestamp; env.now += dt;
    scene.draw?.(dt, env.now);
    if (!disposed) request = requestAnimationFrame(draw);
  }
  request = requestAnimationFrame(draw);
  return () => {
    disposed = true; cancelAnimationFrame(request);
    for (const action of cleanup.reverse()) action();
  };
}

'use strict';

const examples = [
  {
    id: 'drawing-with-time', title: '手绘轨迹控制声音', file: 'week3 / 4_drawingWithTime_4',
    instructions: '打开设备声音，按住画布画一笔。松手后听红点沿笔迹循环播放。',
    principle: '记录每个采样点的坐标和时间。回放时在相邻采样点之间插值，并用过去 90 毫秒的位移估计速度。画得越快，声音越响。位置越高，原采样播放越快、听起来越高。横向位置控制左右声像。',
    create: sketches.drawingWithTime
  },
  {
    id: 'image-noise', title: '噪声取色', file: 'week3 / 11_noise',
    instructions: '在画布上左右移动鼠标。越往右，画出的彩色圆越多。触屏可按住移动。',
    principle: '用时间和编号计算二维噪声，得到每个圆的位置。到原图 sunset.png 的对应位置取色，再画半透明圆。每个圆的半径由固定种子决定，因此移动时大小稳定。',
    create: sketches.imageNoise
  },
  {
    id: 'image-particles', title: '带图片的粒子', file: 'week7 / 1_particle_w_image',
    instructions: '移动鼠标吸引粒子，拖动会把最早的粒子换到鼠标位置。按 R 切换粒子间的吸引和排斥。',
    principle: '200 个粒子都绘制同一张半透明的 spot.png。鼠标吸引粒子，粒子之间在指定半径内互相吸引或排斥。每帧先累加力和阻尼，再更新速度和位置。',
    keys: [[' ', '重置'], ['a', '增强'], ['s', '减弱'], ['z', '扩大半径'], ['x', '缩小半径'], ['r', '切换吸引／排斥']],
    create: report => sketches.interactingParticles('image', report)
  },
  {
    id: 'bounce', title: '重力与碰壁', file: 'week4 / bounceOffTheWalls',
    instructions: '点击画布，50 个粒子会从点击位置以不同速度散开。',
    principle: '每帧给粒子增加向下的力，并用阻尼抵消一部分速度。碰到边界时，把粒子移回边界并反转垂直于墙面的速度，所以会弹回来。',
    create: sketches.bounceOffWalls
  },
  {
    id: 'noise-particles', title: '噪声力场', file: 'week9 / noiseParticles',
    instructions: '移动鼠标让粒子聚拢。按住切换到噪声力场，松开恢复鼠标吸引。',
    principle: '按住时，用每个粒子的横纵位置和时间查询三维噪声，再把数值转换成力的方向。邻近粒子受力方向相近，整群粒子就像被一股不断变化的风带走。',
    create: report => sketches.interactingParticles('noise', report)
  },
  {
    id: 'mixing-forces', title: '混合力与旋转', file: 'week6 / 3_mixing_forces',
    instructions: '移动鼠标吸引粒子，观察它们聚到一起后怎样旋转。空格重置分布。',
    principle: '鼠标提供吸引力，粒子之间同时有排斥力和切向力。切向力垂直于两粒子的连线，会让邻近粒子绕着彼此转动。合力和阻尼共同改变速度。',
    keys: [[' ', '重置']],
    create: report => sketches.interactingParticles('mixing', report)
  },
  {
    id: 'linear-stretch', title: '曲线拉直与恢复', file: 'week1 / drawingLinearStretch',
    instructions: '在黑色画布上画一笔。松手后看它拉直、恢复，再重复。',
    principle: '用笔画的首尾方向、平均位置和弧长构造目标直线，再按采样顺序对应到直线上的点。每次更新移动剩余距离的 2.5%。误差总和低于 2 时切换目标，在直线和原笔迹间往返。',
    create: sketches.drawingLinearStretch
  }
];

const stage = document.querySelector('#stage');
const ctx = stage.getContext('2d', { alpha: false });
const list = document.querySelector('#case-list');
const shortcuts = document.querySelector('#shortcuts');
const status = document.querySelector('#status');
let active;
let sketch;
let activePointer = null;
let started = 0;
let previous = 0;
let accumulated = 0;

for (const example of examples) {
  const link = document.createElement('a');
  link.href = `#${example.id}`;
  link.textContent = example.title;
  list.append(link);
}

function showCase() {
  const next = examples.find(example => example.id === location.hash.slice(1)) ?? examples[0];
  if (next === active) return;
  const pointer = activePointer;
  activePointer = null;
  if (pointer !== null && stage.hasPointerCapture(pointer)) stage.releasePointerCapture(pointer);
  sketch?.dispose?.();
  active = next;
  started = performance.now();
  previous = 0;
  accumulated = 0;
  status.hidden = true;
  sketch = next.create(message => {
    if (active !== next) return;
    status.textContent = message;
    status.hidden = false;
  });
  document.querySelector('#case-title').textContent = next.title;
  document.querySelector('#case-file').textContent = next.file;
  document.querySelector('#instructions').textContent = next.instructions;
  document.querySelector('#principle').textContent = next.principle;
  stage.setAttribute('aria-label', next.title);
  for (const link of list.children) {
    if (link.hash === `#${next.id}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  shortcuts.replaceChildren();
  for (const [key, label] of next.keys ?? []) {
    const button = document.createElement('button');
    const symbol = document.createElement('kbd');
    symbol.textContent = key === ' ' ? '空格' : key.toUpperCase();
    button.append(symbol, label);
    button.addEventListener('click', () => sketch.key(key));
    shortcuts.append(button);
  }
}

function coordinates(event) {
  const bounds = stage.getBoundingClientRect();
  const x = (event.clientX - bounds.left - stage.clientLeft) / stage.clientWidth * stage.width;
  const y = (event.clientY - bounds.top - stage.clientTop) / stage.clientHeight * stage.height;
  return [Math.max(0, Math.min(stage.width, x)), Math.max(0, Math.min(stage.height, y)), performance.now()];
}

stage.addEventListener('pointerdown', event => {
  if (activePointer !== null || event.button !== 0) return;
  stage.focus({ preventScroll: true });
  activePointer = event.pointerId;
  stage.setPointerCapture(event.pointerId);
  const position = coordinates(event);
  sketch.move?.(...position);
  sketch.down?.(...position);
});
stage.addEventListener('pointermove', event => {
  if (activePointer !== null && event.pointerId !== activePointer) return;
  const position = coordinates(event);
  sketch.move?.(...position);
  if (activePointer !== null) sketch.drag?.(...position);
});
function endPointer(event) {
  if (event.pointerId !== activePointer) return;
  activePointer = null;
  sketch.up?.(...coordinates(event));
}
stage.addEventListener('pointerup', endPointer);
stage.addEventListener('pointercancel', endPointer);
stage.addEventListener('lostpointercapture', endPointer);
stage.addEventListener('keydown', event => {
  const key = event.key.toLowerCase();
  if (active.keys?.some(([shortcut]) => shortcut === key)) {
    event.preventDefault();
    sketch.key(key);
  }
});
window.addEventListener('hashchange', showCase);
showCase();

function frame(now) {
  const tick = 1000 / 60;
  accumulated += previous ? Math.min(now - previous, 100) : tick;
  previous = now;
  const elapsed = Math.max(0, now - started) / 1000;
  while (accumulated >= tick) {
    sketch.step?.(elapsed);
    accumulated -= tick;
  }
  ctx.fillStyle = sketch.background;
  ctx.fillRect(0, 0, stage.width, stage.height);
  sketch.draw(ctx, now, elapsed);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

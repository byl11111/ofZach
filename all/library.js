'use strict';

let catalog = [], active, sketch, pointer = null, previous = 0, elapsed = 0, accumulated = 0;
const stage = document.querySelector('#stage'), ctx = stage.getContext('2d', { alpha: false });
const controls = document.querySelector('#controls');
const $ = id => document.getElementById(id);
const report = message => { $('status').textContent = message; $('status').hidden = false; };
const special = {
  drawingLinearStretch: sketches.drawingLinearStretch,
  '4_drawingWithTime_4': sketches.drawingWithTime,
  '11_noise': sketches.imageNoise,
  bounceOffTheWalls: sketches.bounceOffWalls,
  noiseParticles: r => sketches.interactingParticles('noise', r),
  '3_mixing_forces': r => sketches.interactingParticles('mixing', r),
  '1_particle_w_image': r => sketches.interactingParticles('image', r)
};
function create(entry) {
  if (special[entry.name]) return special[entry.name](report);
  if (entry.name === 'videoDrawing' || entry.name.endsWith('_video')) return videoCases.create(entry, controls, report);
  if (entry.week <= 3) return earlyCases.create(entry);
  if (entry.week === 9 || entry.name === '1_particle_particle') return lateCases.create(entry, controls, report);
  if (entry.name.startsWith('vectorField')) return physicsCases.field(entry);
  return physicsCases.create(entry, controls);
}
function renderList() {
  const query = $('search').value.toLowerCase(); $('case-list').replaceChildren();
  for (let week = 1; week <= 9; week++) {
    const entries = catalog.filter(e => e.week === week && `${e.title} ${e.name} ${e.principle} ${e.algorithm?.name ?? ''}`.toLowerCase().includes(query));
    if (!entries.length) continue;
    const heading = document.createElement('h2'); heading.textContent = `Week ${week} · ${entries.length}`; $('case-list').append(heading);
    for (const entry of entries) {
      const link = document.createElement('a'); link.href = `#${entry.id}`; link.append(entry.title);
      const small = document.createElement('small'); small.textContent = entry.name; link.append(small);
      if (entry === active) link.setAttribute('aria-current', 'page'); $('case-list').append(link);
    }
  }
}
function instructions(entry) {
  if (entry.name.includes('manyAreSlow')) return '移动鼠标观察万粒子运动。橙点是附近选中的一个粒子，红圈内互斥、蓝圈内有弱吸引；可切换邻域优化与原始计算，比较候选对数和耗时。空格打乱粒子。';
  if (entry.name === '3_particle_particle_video') return '先看黑色粒子绕开红色手部边界；点“查看四格分析”对照原视频、灰度、背景和差分。空格重拍背景，D 切换视图，R 重置粒子。';
  if (entry.name === 'videoDrawing') return '在左上角播放的视频上，按住鼠标描手的轮廓后松开，再点“回到开头”。红线会在下一轮播放到相同时刻重新出现。空格清空，A 回到开头，+／− 调速；速度降至负数可倒放。';
  if (entry.name.endsWith('_video')) return '空格重拍背景，D 切换诊断画面，R 重置粒子，拖动替换粒子。摄像头力场可按 T 反转方向。';
  if (entry.name === '4_drawingWithTime_4') return '打开设备声音，按住画一笔后松开，红点沿笔迹循环控制声音。';
  if (entry.name === 'scene') return '先点击画布获得键盘焦点，再按任意键切换场景。';
  if (entry.name === 'vectorField') return '左键拖动绘制向外力场，右键拖动绘制旋转力场。';
  if (entry.name.startsWith('vectorField')) return '拖动写入力场。空格清场，带粒子版本可按 A 切换模式、F 切换衰减，右键拖动添加粒子。';
  if (entry.name === 'noiseParticles') return '移动鼠标吸引粒子，按住切换噪声风场，松开恢复吸引。';
  if (entry.week === 8) return '移动鼠标施力，空格打乱位置。弹簧链和肌肉可按住拖动首点。';
  if (entry.name.includes('drawing') || entry.name.includes('Drawing') || entry.name.includes('pointRecorder') || entry.name === 'angleStrokeWidth') return '按住画布拖动画线，松开后观察。每个版本的记录、回放与运动方式见下方原理。';
  if (entry.week >= 6 && entry.week !== 9 || entry.name === 'inheritance') return '移动鼠标观察受力。支持按键的案例可用空格重置，A/S、Z/X、R 对应原程序报告参数。';
  if (entry.name === 'controlPanel' || entry.name === 'noise' || entry.name === 'flocking') return '通过画布下方的原参数滑块和开关观察变化。';
  if (entry.week === 4) return '点击画布重新发射粒子。';
  return '移动鼠标观察画面变化，自动动画会随时间持续运行。';
}
function selectCase() {
  const next = catalog.find(e => e.id === decodeURIComponent(location.hash.slice(1))) ?? catalog[0];
  if (!next || next === active) return;
  sketch?.dispose?.(); pointer = null; active = next; controls.replaceChildren(); $('status').hidden = true;
  elapsed = previous = accumulated = 0;
  sketch = create(next);
  if (next.name.includes('manyAreSlow') || next.name === '3_particle_particle_video') stage.before(controls);
  else stage.after(controls);
  stage.classList.toggle('video-drawing', next.name === 'videoDrawing');
  $('case-title').textContent = next.title; $('case-file').textContent = next.id;
  renderAlgorithm(next); $('adaptation').textContent = next.note;
  $('instructions').textContent = instructions(next);
  $('source-file').replaceChildren();
  for (const name of Object.keys(next.sources)) { const option = document.createElement('option'); option.value = option.textContent = name; $('source-file').append(option); }
  $('source-file').value = 'src/testApp.cpp'; showSource();
  const index = catalog.indexOf(next); $('position').textContent = `${index + 1} / ${catalog.length}`;
  $('previous').disabled = index === 0; $('next').disabled = index === catalog.length - 1;
  stage.setAttribute('aria-label', next.title); renderList();
}
function renderAlgorithm(entry) {
  const data = entry.algorithm, container = $('algorithm');
  $('principle').textContent = data?.summary ?? entry.principle;
  container.replaceChildren(); container.hidden = !data;
  if (!data) return;
  const title = document.createElement('h3'); title.className = 'algorithm-name'; title.textContent = data.name;
  const symbols = document.createElement('p'); symbols.className = 'algorithm-symbols'; symbols.textContent = data.symbols;
  container.append(title, symbols);
  const formulas = document.createElement('div'); formulas.className = 'algorithm-formulas';
  formulas.setAttribute('role', 'group'); formulas.setAttribute('aria-label', '核心公式');
  for (const formula of data.formulas) {
    const line = document.createElement('p'); line.textContent = formula; formulas.append(line);
  }
  container.append(formulas);
  for (const [label, value] of [['关键步骤', data.steps], ['参数与复用', data.reuse]]) {
    const block = document.createElement('div'); block.className = 'algorithm-detail';
    const heading = document.createElement('h4'); heading.textContent = label;
    const body = document.createElement('p'); body.textContent = value;
    block.append(heading, body); container.append(block);
  }
}
function showSource() { $('source-code').textContent = active.sources[$('source-file').value] ?? ''; }
$('source-file').onchange = showSource; $('search').oninput = renderList;
$('previous').onclick = () => { location.hash = catalog[catalog.indexOf(active) - 1].id; };
$('next').onclick = () => { location.hash = catalog[catalog.indexOf(active) + 1].id; };
function coords(e) { const r = stage.getBoundingClientRect(); return [Math.max(0, Math.min(1024, (e.clientX - r.left) / r.width * 1024)), Math.max(0, Math.min(768, (e.clientY - r.top) / r.height * 768)), performance.now(), pointer?.button ?? e.button]; }
stage.oncontextmenu = e => e.preventDefault();
stage.onpointerdown = e => {
  if (pointer || !sketch) return; pointer = { id: e.pointerId, button: e.button };
  stage.setPointerCapture(e.pointerId); stage.focus({ preventScroll: true });
  sketch.move?.(...coords(e)); sketch.down?.(...coords(e));
};
stage.onpointermove = e => { if (!sketch || pointer && pointer.id !== e.pointerId) return; sketch.move?.(...coords(e)); if (pointer) sketch.drag?.(...coords(e)); };
function release(e) { if (pointer?.id !== e.pointerId) return; sketch.up?.(...coords(e)); pointer = null; }
stage.onpointerup = release; stage.onpointercancel = release; stage.onlostpointercapture = release;
stage.onkeydown = e => { e.preventDefault(); sketch?.key?.(e.key.toLowerCase()); };
window.onhashchange = selectCase;
fetch('catalog.json').then(r => { if (!r.ok) throw Error(); return r.json(); }).then(data => { catalog = data; selectCase(); }).catch(() => report('案例目录未能加载，请刷新重试。'));
function frame(now) {
  requestAnimationFrame(frame);
  if (!sketch) return;
  const delta = previous ? Math.min(now - previous, 100) : 1000 / 60; previous = now; elapsed += delta / 1000;
  if (active.name.includes('manyAreSlow')) sketch.step?.(elapsed);
  else { accumulated += delta; while (accumulated >= 1000 / 60) { sketch.step?.(elapsed); accumulated -= 1000 / 60; } }
  ctx.fillStyle = sketch.background; ctx.fillRect(0, 0, 1024, 768);
  sketch.draw(ctx, now, elapsed);
}
requestAnimationFrame(frame);

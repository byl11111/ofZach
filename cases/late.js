'use strict';

const lateCases = (() => {
  const { W, H, circle, path, random, rect } = earlyCases;
  const { particle, pointForce, pair, integrate } = physicsCases;
  function create(entry, controls, report) {
    let mx = 0, my = 0, scene = 0;
    let particles = Array.from({ length: entry.name === 'flocking' ? 60 : 200 }, () => ({ ...particle(), type: 0 }));
    const values = {};
    function slider(key, label, value, min, max, step = .001) {
      values[key] = value;
      const wrapper = document.createElement('label'); wrapper.textContent = label;
      const output = document.createElement('output'); output.textContent = value;
      const input = document.createElement('input'); input.type = 'range'; input.min = min; input.max = max; input.step = step; input.value = value;
      input.oninput = () => { values[key] = Number(input.value); output.textContent = input.value; };
      wrapper.append(input, output); controls.append(wrapper);
    }
    function toggle(key, label, value) {
      values[key] = value;
      const wrapper = document.createElement('label'); wrapper.textContent = label;
      const input = document.createElement('input'); input.type = 'checkbox'; input.checked = value;
      input.onchange = () => { values[key] = input.checked; }; wrapper.append(input); controls.append(wrapper);
    }
    const name = entry.name;
    const particleCase = name === 'inheritance' || name === '1_particle_particle';
    let hudStrength = .5, hudRadius = 40, hudRepel = true;
    if (name === 'controlPanel') {
      for (const channel of ['red', 'green', 'blue']) slider(channel, channel, 0, 0, 255, 1);
      toggle('rect', 'rect', true);
    }
    let texture, textureCtx, image;
    if (name === 'noise') {
      slider('scale', 'scale factor', .1, .0001, .3, .0001); slider('z', 'z value', 0, 0, 10); toggle('time', 'use time', false);
      texture = document.createElement('canvas'); texture.width = 800; texture.height = 600; textureCtx = texture.getContext('2d');
    }
    if (name === 'flocking') {
      for (const kind of ['cohesion', 'alignment', 'separation']) {
        slider(kind + 'Strength', kind + ' strength', .01, 0, 1);
        slider(kind + 'Radius', kind + ' radius', 50, 0, 200, 1);
      }
      slider('damping', 'damping', .01, .001, .5);
    }
    if (name === 'scene') { image = new Image(); image.src = 'assets/frog-1.jpg'; image.onerror = () => report('原图加载失败'); }
    return {
      background: particleCase || name === 'scene' ? '#c8c8c8' : '#000',
      move(x, y) { mx = x; my = y; },
      key(key) {
        if (name === 'scene') scene = (scene + 1) % 3;
        if (key === ' ' && (name === 'flocking' || particleCase)) for (const p of particles) Object.assign(p, particle());
        if (particleCase) {
          if (key === 'a') hudStrength += .02;
          if (key === 's') hudStrength = Math.max(.02, hudStrength - .02);
          if (key === 'z') hudRadius += 5;
          if (key === 'x') hudRadius = Math.max(5, hudRadius - 5);
          if (key === 'r') hudRepel = !hudRepel;
        }
      },
      drag(x, y) {
        if (particleCase) { particles.shift(); particles.push({ ...particle(x, y), type: Math.floor(random(0, 3)) }); }
        if (name === 'flocking' && x < 500) { const a = random(0, Math.PI * 2); particles.shift(); particles.push(particle(x, y, Math.cos(a), Math.sin(a))); }
      },
      step() {
        if (!particleCase && name !== 'flocking') return;
        for (const p of particles) { p.fx = p.fy = 0; }
        if (particleCase) {
          for (let i = 0; i < particles.length; i++) {
            pointForce(particles[i], mx, my, 200, 1.4);
            for (let j = 0; j < i; j++) { pair(particles[i], particles[j], 50, .4); pair(particles[i], particles[j], 500, -.005); }
          }
        } else for (const p of particles) {
          const sums = { cohesion: [0, 0, 0], alignment: [0, 0, 0], separation: [0, 0, 0] };
          for (const q of particles) {
            const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy);
            if (!d) continue;
            for (const kind of Object.keys(sums)) if (d < values[kind + 'Radius']) {
              const s = sums[kind], speed = Math.hypot(q.vx, q.vy) || 1;
              s[0] += kind === 'cohesion' ? q.x : kind === 'alignment' ? q.vx / speed : dx / d;
              s[1] += kind === 'cohesion' ? q.y : kind === 'alignment' ? q.vy / speed : dy / d; s[2]++;
            }
          }
          for (const [kind, s] of Object.entries(sums)) if (s[2]) {
            let x = s[0] / s[2], y = s[1] / s[2];
            if (kind === 'cohesion') { x -= p.x; y -= p.y; }
            if (kind !== 'alignment') { const d = Math.hypot(x, y) || 1; x /= d; y /= d; }
            const strength = values[kind + 'Strength'] * (kind === 'separation' ? -1 : 1);
            p.fx += x * strength; p.fy += y * strength;
          }
          pointForce(p, mx, my, 40, .4);
        }
        for (const p of particles) {
          integrate(p, particleCase ? .12 : values.damping);
          if (name === 'flocking') { if (p.x < 0) p.x = W; if (p.x > W) p.x = 0; if (p.y < 0) p.y = H; if (p.y > H) p.y = 0; }
        }
      },
      draw(c, _now, time) {
        if (name === 'controlPanel') {
          const color = `rgb(${values.red},${values.green},${values.blue})`;
          if (values.rect) { c.fillStyle = color; c.fillRect(10, 10, 800, 600); } else circle(c, 400, 400, 200, color);
        }
        if (name === 'noise') {
          const pixels = textureCtx.createImageData(800, 600), z = values.time ? time : values.z;
          for (let y = 0; y < 600; y++) for (let x = 0; x < 800; x++) {
            const i = (y * 800 + x) * 4, v = Math.floor(simplex.noise3(x * values.scale, y * values.scale, z) * 255);
            pixels.data[i] = pixels.data[i + 1] = pixels.data[i + 2] = v; pixels.data[i + 3] = 255;
          }
          textureCtx.putImageData(pixels, 0, 0); c.drawImage(texture, 0, 0);
        }
        if (name === 'scene') {
          if (scene === 0) rect(c, W / 2, H / 2, 300 + 100 * Math.sin(time), 300 + 100 * Math.sin(time), 0, '#f00');
          if (scene === 1) for (let i = 0; i < 100; i++) circle(c, random(0, W), random(0, H), random(50, 100), '#000');
          if (scene === 2 && image.complete) c.drawImage(image, 100, 100);
        }
        if (name === 'flocking') for (const p of particles) {
          circle(c, p.x, p.y, 3, '#fff'); const v = Math.hypot(p.vx, p.vy) || 1;
          path(c, [p, { x: p.x + p.vx / v * 10, y: p.y + p.vy / v * 10 }], '#fff');
        }
        if (name === 'inheritance') for (const p of particles) {
          if (p.type === 0) path(c, [1, 2, 3].map(i => ({ x: p.x + 4 * Math.cos(i * Math.PI * 2 / 3), y: p.y + 4 * Math.sin(i * Math.PI * 2 / 3) })), '#000', true);
          if (p.type === 1) circle(c, p.x, p.y, 4, '#000', true);
          if (p.type === 2) rect(c, p.x, p.y, 4, 4, 0, '#000');
        }
        if (name === '1_particle_particle') for (const p of particles) circle(c, p.x, p.y, 3, '#000');
        if (particleCase) {
          c.fillStyle = '#282800'; c.fillRect(10, 10, 300, 80); c.fillStyle = '#fff'; c.font = '12px monospace';
          [`space reset`, `a/s strength = ${hudStrength.toFixed(2)}`, `z/x radius = ${hudRadius}`, `r mode = ${hudRepel ? 'repelling' : 'attracting'}`].forEach((s, i) => c.fillText(s, 30, 30 + i * 14));
        }
      }
    };
  }
  return { create };
})();

'use strict';

const physicsCases = (() => {
  const { W, H, random, circle, path, rect, clamp } = earlyCases;
  const particle = (x = random(0, W), y = random(0, H), vx = 0, vy = 0) => ({ x, y, vx, vy, fx: 0, fy: 0 });
  function pointForce(p, x, y, radius, strength) {
    const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
    if (!d || d > radius) return;
    const weight = strength * (1 - d / radius) / d;
    p.fx += dx * weight; p.fy += dy * weight;
  }
  function pair(p, q, radius, strength, rotate = false) {
    const dx = p.x - q.x, dy = p.y - q.y, d2 = dx * dx + dy * dy;
    if (!d2 || d2 > radius * radius) return;
    const d = Math.sqrt(d2), weight = strength * (1 - d / radius) / d;
    const fx = (rotate ? dy : dx) * weight, fy = (rotate ? -dx : dy) * weight;
    p.fx += fx; p.fy += fy; q.fx -= fx; q.fy -= fy;
  }
  function integrate(p, damping, walls = false) {
    if (walls) {
      let collision = false;
      if (p.x < 0 || p.x > W) { p.x = clamp(p.x, 0, W); p.vx *= -1; collision = true; }
      if (p.y < 0 || p.y > H) { p.y = clamp(p.y, 0, H); p.vy *= -1; collision = true; }
      if (collision) { p.vx *= .3; p.vy *= .3; }
    }
    if (p.fixed) return;
    p.vx += p.fx - p.vx * damping; p.vy += p.fy - p.vy * damping;
    p.x += p.vx; p.y += p.vy;
  }

  function manyParticleForces(particles, optimized = true) {
    if (particles.length < 2) return 0;
    let candidates = 0;
    const x = new Float64Array(particles.length), y = new Float64Array(particles.length);
    const forceX = new Float64Array(particles.length), forceY = new Float64Array(particles.length);
    for (let i = 0; i < particles.length; i++) { x[i] = particles[i].x; y[i] = particles[i].y; }
    function apply(i, j) {
      candidates++;
      const dx = x[i] - x[j], dy = y[i] - y[j];
      const squared = dx * dx + dy * dy;
      if (!squared || squared >= 10000) return;
      const distance = Math.sqrt(squared);
      let strength = -.01 * (1 - distance / 100);
      if (distance < 30) strength += 1 - distance / 30;
      const weight = strength / distance;
      const fx = dx * weight, fy = dy * weight;
      forceX[i] += fx; forceY[i] += fy;
      forceX[j] -= fx; forceY[j] -= fy;
    }
    if (optimized) {
      const cellSize = 50;
      let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
      for (let i = 0; i < particles.length; i++) {
        const cx = Math.floor(x[i] / cellSize), cy = Math.floor(y[i] / cellSize);
        minX = Math.min(minX, cx); maxX = Math.max(maxX, cx);
        minY = Math.min(minY, cy); maxY = Math.max(maxY, cy);
      }
      const columns = maxX - minX + 1, rows = maxY - minY + 1;
      const heads = new Int32Array(columns * rows).fill(-1);
      const next = new Int32Array(particles.length);
      for (let i = 0; i < particles.length; i++) {
        const cellX = Math.floor(x[i] / cellSize) - minX, cellY = Math.floor(y[i] / cellSize) - minY;
        for (let gy = Math.max(0, cellY - 2); gy <= Math.min(rows - 1, cellY + 2); gy++) {
          for (let gx = Math.max(0, cellX - 2); gx <= Math.min(columns - 1, cellX + 2); gx++) {
            const left = (gx + minX) * cellSize, top = (gy + minY) * cellSize;
            const dx = Math.max(left - x[i], 0, x[i] - left - cellSize);
            const dy = Math.max(top - y[i], 0, y[i] - top - cellSize);
            if (dx * dx + dy * dy >= 10000) continue;
            for (let j = heads[gy * columns + gx]; j !== -1; j = next[j]) apply(i, j);
          }
        }
        const cell = cellY * columns + cellX;
        next[i] = heads[cell]; heads[cell] = i;
      }
    } else {
      for (let i = 0; i < particles.length; i++) {
        for (let j = 0; j < i; j++) apply(i, j);
      }
    }
    for (let i = 0; i < particles.length; i++) { particles[i].fx += forceX[i]; particles[i].fy += forceY[i]; }
    return candidates;
  }

  function create(entry, controls) {
    const name = entry.name, week = entry.week;
    let mx = 0, my = 0, px = 0, py = 0, sx = 0, sy = 0, pressed = false;
    let particles = [], trail = [], links = [];
    const drawing = name.startsWith('drawingWithParticles');
    const springs = week === 8;
    const slow = name.includes('manyAreSlow'), fast = name.endsWith('_fast'), binning = name.endsWith('_binning');
    let count = { singleParticle: 1, multiParticles: 1000, attractionRepulsion: 1000, multiForces: 20, multiForces2: 400, muscles: 4, shapes: 4, springs: 4 }[name] ?? (slow ? 10000 : fast ? 8000 : binning ? 2000 : 200);
    let damping = springs ? .05 : slow ? .08 : fast || binning || name === 'singleParticle' || name === 'multiParticles' || name === 'drawingWithParticles2' ? .01 : drawing ? .06 : name === 'attractionRepulsion' ? .09 : .12;
    const color = springs || fast || binning ? '#fff' : '#000';
    let optimized = true, guides = true;
    let candidates = 0, updateTime = 0;
    let statistics;
    if (slow && controls) {
      const label = document.createElement('label'); label.textContent = '计算方式';
      const select = document.createElement('select');
      select.setAttribute('aria-label', '粒子计算方式');
      for (const [value, text] of [['nearby', '邻域优化'], ['all', '原始全对全（较慢）']]) {
        const option = document.createElement('option'); option.value = value; option.textContent = text; select.append(option);
      }
      select.onchange = () => { optimized = select.value === 'nearby'; };
      label.append(select); controls.append(label);
      const resetButton = document.createElement('button'); resetButton.textContent = '打乱粒子（空格）';
      resetButton.onclick = () => reset(); controls.append(resetButton);
      const rangeLabel = document.createElement('label'); rangeLabel.textContent = '显示附近粒子的作用范围';
      const checkbox = document.createElement('input'); checkbox.type = 'checkbox'; checkbox.checked = guides;
      checkbox.onchange = () => { guides = checkbox.checked; }; rangeLabel.append(checkbox); controls.append(rangeLabel);
      statistics = document.createElement('output'); statistics.className = 'computation-stats'; controls.append(statistics);
    }
    function reset() {
      particles = Array.from({ length: drawing ? 0 : count }, (_, i) => {
        if (name === 'singleParticle' || name === 'multiParticles') return particle(300, 300, random(-4, 4), random(-4, 4));
        if (name === 'multiForces2') return particle(500 + 100 * Math.cos(i / 200 * Math.PI * 2), 500 + 100 * Math.sin(i / 200 * Math.PI * 2));
        if (name === 'shapes' || name === 'muscles') return particle([400, 400, 500, 500][i], [400, 500, 500, 400][i]);
        if (springs) return particle(random(500, 550), random(500, 550));
        if (name === 'attractionRepulsion') return particle(random(0, 1000), random(0, 1000));
        return particle();
      });
      if (name === 'singleParticle') { particles[0].vx = random(-1, 1); particles[0].vy = random(-1, 1); }
      if (name === 'multiForces') particles[0].fixed = true;
    }
    reset();
    const connect = (a, b, length, k) => links.push({ a, b, length, k });
    if (name === 'springs') for (let i = 0; i < 3; i++) connect(i, i + 1, 25, .4);
    if (name === 'multiForces') for (let i = 1; i < 20; i++) connect(0, i, 100, .2);
    if (name === 'multiForces2') for (let i = 0; i < 400; i++) connect(i, (i + 1) % 400, 10, .2);
    if (name === 'shapes' || name === 'muscles') {
      for (let i = 0; i < 4; i++) connect(i, (i + 1) % 4, 100, .2);
      connect(0, 2, Math.sqrt(20000), .2); connect(1, 3, Math.sqrt(20000), .2);
    }
    function nearby(radius, action) {
      // Spatial hashing excludes pairs outside the finite interaction radius.
      const grid = new Map();
      for (const p of particles) {
        const gx = Math.floor(p.x / radius), gy = Math.floor(p.y / radius);
        for (let ix = gx - 1; ix <= gx + 1; ix++) for (let iy = gy - 1; iy <= gy + 1; iy++) {
          for (const q of grid.get(`${ix},${iy}`) ?? []) action(p, q);
        }
        const key = `${gx},${gy}`;
        if (!grid.has(key)) grid.set(key, []);
        grid.get(key).push(p);
      }
    }
    return {
      background: springs || fast || binning ? '#000' : name === 'singleParticle' || name === 'drawingWithParticles' ? '#fff' : '#c8c8c8',
      move(x, y) { mx = x; my = y; if (drawing && !pressed) { px = x; py = y; } },
      down(x, y) {
        pressed = true;
        if (drawing) particles = [];
        if (name === 'singleParticle' || name === 'multiParticles') for (const p of particles) Object.assign(p, particle(x, y, random(name === 'singleParticle' ? -10 : -4, name === 'singleParticle' ? 10 : 4), random(name === 'singleParticle' ? -10 : -4, name === 'singleParticle' ? 10 : 4)));
        if (springs && name !== 'shapes') particles[0].fixed = true;
      },
      drag(x, y) {
        if (name === 'drawingWithParticles') { particles.push(particle(x, y, .3 * (x - px), .3 * (y - py))); px = x; py = y; }
        if (springs && name !== 'shapes') { particles[0].x = x; particles[0].y = y; }
        if (week === 6) { particles.shift(); particles.push(particle(x, y)); }
      },
      up() { pressed = false; if (springs && name !== 'shapes' && name !== 'multiForces') particles[0].fixed = false; },
      key(key) { if (key === ' ' && (springs || week === 6)) {
        for (const p of particles) { p.x = random(0, W); p.y = random(0, H); p.vx = p.vy = 0; }
      } },
      step(time) {
        const started = slow ? performance.now() : 0;
        for (const p of particles) { p.fx = 0; p.fy = 0; }
        if (name === 'drawingWithParticles2') {
          const ox = sx, oy = sy; sx = .9 * sx + .1 * mx; sy = .9 * sy + .1 * my;
          if (pressed) particles.push(particle(mx, my, sx - ox, sy - oy));
        }
        if (name === 'muscles') { links[0].length = 100 + 50 * Math.sin(8 * time); links[2].length = 100 + 50 * Math.sin(8 * time + Math.PI); }
        for (const p of particles) {
          if (name === 'singleParticle') p.fy = .1;
          if (name === 'attractionRepulsion') { pointForce(p, mx, my, 1000, -.1); pointForce(p, mx, my, 60, 1); }
          if (slow) pointForce(p, mx, my, 1000, -.01);
          if (fast || binning) { pointForce(p, 500, 500, 1500, -.01); pointForce(p, mx, my, fast ? 50 : 100, fast ? 1.7 : .7); }
          if (springs && name !== 'springs') pointForce(p, mx, my, name === 'shapes' || name === 'muscles' ? 300 : 200, .7);
          if (name === 'muscles') p.fy += .1;
        }
        if (slow) candidates = manyParticleForces(particles, optimized);
        if (fast) {
          particles.sort((a, b) => a.x - b.x);
          for (let i = 0; i < particles.length; i++) for (let j = i - 1; j >= 0 && particles[i].x - particles[j].x <= 10; j--) pair(particles[i], particles[j], 10, 1.1);
        }
        if (binning) {
          function flags(position, size) {
            const x = Math.trunc(clamp(position, 0, size)), cell = size / 15;
            let bits = 1 << (Math.trunc(x / cell) * 2);
            if (x > cell / 2 && x < size - cell / 2) bits |= 1 << (1 + Math.trunc((x - cell / 2) / cell) * 2);
            return bits;
          }
          for (const p of particles) { p.binX = flags(p.x, W); p.binY = flags(p.y, H); }
          for (let i = 0; i < particles.length; i++) for (let j = 0; j < i; j++) {
            const a = particles[i], b = particles[j];
            if ((a.binX & b.binX) && (a.binY & b.binY)) pair(a, b, 15, 1.8);
          }
        }
        if (name === 'multiForces' || name === 'multiForces2') nearby(20, (p, q) => pair(p, q, 20, name === 'multiForces' ? .03 : .1));
        for (const link of links) {
          const a = particles[link.a], b = particles[link.b], dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy);
          if (!d) continue;
          const f = link.k * (link.length - d) / d;
          a.fx += dx * f; a.fy += dy * f; b.fx -= dx * f; b.fy -= dy * f;
        }
        for (const p of particles) integrate(p, damping, springs && name !== 'springs' && name !== 'multiForces');
        if (slow) updateTime = performance.now() - started;
        if (name === 'springs') { trail.push({ x: particles[3].x, y: particles[3].y }); if (trail.length > 150) trail.shift(); }
      },
      draw(c) {
        if (slow) {
          c.fillStyle = '#000'; c.beginPath();
          for (const p of particles) { c.moveTo(p.x + 3, p.y); c.arc(p.x, p.y, 3, 0, Math.PI * 2); }
          c.fill();
          if (guides && particles.length) {
            let nearest = particles[0], distance = Infinity;
            for (const p of particles) { const d = (p.x - mx) ** 2 + (p.y - my) ** 2; if (d < distance) { distance = d; nearest = p; } }
            circle(c, nearest.x, nearest.y, 30, '#c73d3d', true);
            circle(c, nearest.x, nearest.y, 100, '#2657b0', true);
            circle(c, nearest.x, nearest.y, 5, '#f27922');
            c.fillStyle = 'rgba(255,255,255,.94)'; c.fillRect(10, 7, 425, 27);
            c.font = '14px sans-serif'; c.fillStyle = '#1c2430';
            c.fillText('红圈 30：近处排斥 · 蓝圈 100：远处弱吸引', 18, 26);
          }
          if (statistics) statistics.value = `10000 粒子 · 本次候选 ${candidates.toLocaleString()} 对 / 全部 49,995,000 对 · 更新 ${updateTime.toFixed(1)} ms`;
        } else if (name === 'drawingWithParticles2') {
          c.beginPath(); c.strokeStyle = '#000';
          for (let i = 1; i < particles.length - 2; i++) {
            const a = particles[i - 1], b = particles[i], d = particles[i + 1], e = particles[i + 2];
            if (i === 1) c.moveTo(b.x, b.y);
            c.bezierCurveTo(b.x + (d.x - a.x) / 6, b.y + (d.y - a.y) / 6, d.x - (e.x - b.x) / 6, d.y - (e.y - b.y) / 6, d.x, d.y);
          }
          c.stroke();
        } else for (const p of particles) {
          if (fast || binning) { c.fillStyle = '#fff'; c.fillRect(p.x - Number(fast), p.y - Number(fast), 2, 2); }
          else circle(c, p.x, p.y, 3, color);
        }
        if (name === 'drawingWithParticles') path(c, particles, '#000');
        for (const link of links) path(c, [particles[link.a], particles[link.b]], '#fff');
        if (trail.length) path(c, trail, '#fff');
      }
    };
  }

  function field(entry) {
    const name = entry.name;
    const plain = name === 'vectorField', drawings = name === 'vectorField_drawings';
    const columns = plain ? 102 : 60, rows = plain ? 76 : 40;
    const vectors = Array.from({ length: columns * rows }, () => ({ x: plain ? random(-6.5, 6.5) : 0, y: plain ? random(-6.5, 6.5) : 0 }));
    const particles = Array.from({ length: plain ? 0 : 1000 }, () => particle());
    let mode = 0, fade = false, px = 0, py = 0;
    return {
      background: '#c8c8c8',
      down(x, y) { px = x; py = y; },
      drag(x, y, _now, button = 0) {
        if (!plain && !drawings && button === 2) { particles.shift(); particles.push(particle(x, y)); return; }
        const cx = Math.trunc(x / W * columns), cy = Math.trunc(y / H * rows);
        const operation = drawings ? 4 : plain ? (button === 2 ? 3 : 1) : mode;
        const radius = (drawings ? 60 : operation === 0 || plain && button === 2 ? 200 : 100) / W * columns;
        for (let i = Math.max(0, Math.floor(cx - radius)); i < Math.min(columns, cx + radius); i++) for (let j = Math.max(0, Math.floor(cy - radius)); j < Math.min(rows, cy + radius); j++) {
          const dx = cx - i, dy = cy - j, d = Math.hypot(dx, dy);
          if (!d || d > radius) continue;
          const weight = .3 * (1 - d / radius), v = vectors[j * columns + i];
          const direction = [[dx / d, dy / d], [-dx / d, -dy / d], [dy / d, -dx / d], [-dy / d, dx / d], [(x - px) * .3, (y - py) * .3]][operation];
          v.x += direction[0] * weight; v.y += direction[1] * weight;
        }
        px = x; py = y;
      },
      key(key) { if (key === ' ') for (const v of vectors) v.x = v.y = 0; if (key === 'a') mode = (mode + 1) % 4; if (key === 'f') fade = !fade; },
      step() {
        for (const p of particles) {
          const v = p.x >= 0 && p.x < W && p.y >= 0 && p.y < H ? vectors[Math.floor(p.y / H * rows) * columns + Math.floor(p.x / W * columns)] : { x: 0, y: 0 };
          p.fx = v.x * .1; p.fy = v.y * .1; integrate(p, drawings ? .05 : .08);
        }
        if (plain || fade) for (const v of vectors) { v.x *= .99; v.y *= .99; }
      },
      draw(c) {
        if (!drawings) for (let i = 0; i < columns; i++) for (let j = 0; j < rows; j++) {
          const v = vectors[j * columns + i], x = i * W / columns, y = j * H / rows;
          path(c, [{ x, y }, { x: x + v.x * 5, y: y + v.y * 5 }], 'rgba(0,130,130,.78)');
          path(c, [{ x: x - v.y, y: y + v.x }, { x: x + v.y, y: y - v.x }], 'rgba(0,130,130,.78)');
        }
        for (const p of particles) circle(c, p.x, p.y, 3, '#000');
        if (!plain && !drawings) { c.fillStyle = 'rgba(0,130,130,.78)'; c.fillRect(30, 30, 300, 75); c.fillStyle = '#fff'; c.font = '14px monospace'; c.fillText('space clear · a mode · f fade', 50, 55); c.fillText(['inward', 'outward', 'clockwise', 'counter-clockwise'][mode], 50, 90); }
      }
    };
  }
  return { create, field, particle, pair, pointForce, integrate, manyParticleForces };
})();

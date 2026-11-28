'use strict';

const earlyCases = (() => {
  const W = 1024, H = 768, TAU = Math.PI * 2;
  const clamp = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
  const mix = (a, b, t) => a + (b - a) * t;
  const random = (a, b) => mix(a, b, Math.random());
  const gray = x => `rgb(${x},${x},${x})`;
  function circle(c, x, y, r, color, stroke = false) {
    c.fillStyle = c.strokeStyle = color;
    c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU);
    if (stroke) c.stroke(); else c.fill();
  }
  function path(c, points, color, close = false) {
    if (!points.length) return;
    c.strokeStyle = c.fillStyle = color;
    c.beginPath(); c.moveTo(points[0].x, points[0].y);
    for (const p of points.slice(1)) c.lineTo(p.x, p.y);
    if (close) { c.closePath(); c.fill(); } else c.stroke();
  }
  function rect(c, x, y, w, h, angle = 0, color = '#c6f637') {
    c.fillStyle = color; c.save(); c.translate(x, y); c.rotate(angle);
    c.fillRect(-w / 2, -h / 2, w, h); c.restore();
  }

  function create(entry) {
    const name = entry.name, week = entry.week;
    let mouseX = 0, mouseY = 0, pct = 0, x = 100, y = 50;
    let angleA = 0, angleB = 0, radius = 50;
    let points = [], lines = [], recording = false, start = 0, playback = 0;
    const circles = name === 'circleDistancePct' ? Array.from({ length: 1000 }, () => {
      const inner = random(20, 100);
      const hue = random(0, 60) / 255 * 360;
      return { x: random(0, W), y: random(0, H), inner, outer: inner + random(20, 300), hue, hueB: random(0, 360) };
    }) : [];
    const background = week === 1 ? (name.includes('rectangle') ? '#1e1e1e' : '#c8c8c8') :
      (week === 2 ? (name === 'angleSmooth' ? '#c8c8c8' : name === 'angleStrokeWidth' ? '#505050' : name === '8_sinExample_atan' ? '#1e1e1e' : name.includes('pointRecorder') ? '#fff' : '#000') :
        (name.includes('drawingWithTime') ? '#fff' : name === 'multipleDrawings' ? '#000' : '#c8c8c8'));
    if (name === '0_rectangleClass') { x = 120; y = 40; }
    function at(time) {
      for (let i = 0; i < points.length - 1; i++) {
        const a = points[i], b = points[i + 1];
        if (time >= a.t && time <= b.t) {
          const t = (time - a.t) / (b.t - a.t || 1);
          return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t) };
        }
      }
      return { x: 0, y: 0 };
    }
    return {
      background,
      move(mx, my) { mouseX = mx; mouseY = my; },
      down(mx, my, now) {
        recording = true; start = now;
        if (name === 'multipleDrawings') points.push({ x: mx, y: my });
        else points = name.includes('pointRecorder') ? [] : [{ x: mx, y: my, t: 0 }];
      },
      drag(mx, my, now) {
        if (name === 'angleStrokeWidth' && Math.hypot(mx - points.at(-1).x, my - points.at(-1).y) <= 10) return;
        points.push({ x: mx, y: my, t: (now - start) / 1000 });
        if (name.includes('pointRecorder') && points.length > 50) points.shift();
        if (name === '1_drawingWithTime_1') console.log('point', points.length, points.at(-1));
      },
      up(_mx, _my, now) {
        recording = false; playback = now;
        if (name === 'multipleDrawings') { lines.push(points); points = []; }
      },
      step(time) {
        if (name === '0_rectangleClass') x += random(-1, 1);
        if (name === '1_rectangleInterpolate') pct += .001;
        if (name === '3_rectangleInterpolatePowf') pct += .01;
        if (name === '4_rectangleInterpolatePowfMultiple') pct += .003;
        if (pct > 1) pct = 0;
        if (name === '5_rectangleXeno' || name === '8_sinExample_atan') {
          const alpha = name === '5_rectangleXeno' ? .03 : .06;
          const previousX = x, previousY = y;
          x = mix(x, mouseX, alpha); y = mix(y, mouseY, alpha);
          angleA = Math.atan2(y - previousY, x - previousX);
        }
        if (name === 'angleSmooth') {
          angleA = mix(angleA, Math.atan2(mouseY - 200, mouseX - 200), .03);
          let delta = Math.atan2(mouseY - 200, mouseX - 600) - angleB;
          if (delta < -Math.PI) delta += TAU;
          if (delta > Math.PI) delta -= TAU;
          angleB += .03 * delta;
        }
        if (name === '6_sinExample_circlePlusPath' || name === '7_sinExample_circlePlusPath_lissajus') {
          const lissajous = name.startsWith('7_');
          if (!lissajous) radius += .1;
          const a = time * 3.5;
          points.push({ x: 500 + (lissajous ? 200 : radius) * Math.cos(a * (lissajous ? 3.4 : 1)), y: 300 - (lissajous ? 200 : radius) * Math.sin(a * (lissajous ? 4.7 : 1)) });
          if (points.length > (lissajous ? 400 : 1000)) points.shift();
        }
      },
      draw(c, now, time) {
        if (week === 1) {
          if (name === '0_rectangleClass' || name === '5_rectangleXeno') rect(c, x, y, 20, 20);
          if (name === '1_rectangleInterpolate') rect(c, mix(10, 500, pct), mix(100, 140, pct), 20, 20);
          if (name === '2_rectangleInterpolate2') {
            const t = mouseY / H; circle(c, 500 * t, mix(50, 500, t), mix(30, 200, t), '#c6f637');
          }
          if (name === '3_rectangleInterpolatePowf') rect(c, 400 * pct ** 2, 50, 20, 20);
          if (name === '4_rectangleInterpolatePowfMultiple') for (let i = 0; i < 10; i++) {
            rect(c, 400 * pct ** (.4 + i * .2), 10 + i * 20, 20, 20);
            path(c, [{ x: 0, y: i * 20 }, { x: W, y: i * 20 }], '#fff');
          }
          if (name === 'linearMapping') { c.fillStyle = `hsl(${mouseX / W * 360},100%,50%)`; c.fillRect(0, 0, W, H); }
          if (name === 'circleDistancePct') for (const p of circles) {
            const t = clamp((Math.hypot(mouseX - p.x, mouseY - p.y) - p.inner) / (p.outer - p.inner));
            // The interpolation is performed in RGB, as in ofColor, using two cached swatches.
            if (!p.a) {
              c.fillStyle = `hsl(${p.hue},100%,50%)`; p.a = colorRGB(c.fillStyle);
              c.fillStyle = `hsl(${p.hueB},${(60 / 255) / (2 - 60 / 255) * 100}%,${60 / 255 * (1 - 60 / 510) * 100}%)`; p.b = colorRGB(c.fillStyle);
            }
            circle(c, p.x, p.y, p.inner * t, `rgb(${mix(p.a[0], p.b[0], t)},${mix(p.a[1], p.b[1], t)},${mix(p.a[2], p.b[2], t)})`);
          }
          return;
        }
        if (week === 2) {
          if (name === '0_sinExample') circle(c, 400, 400, mix(50, 80, (Math.sin(2 * time) + 1) / 2), '#fff');
          if (name === '1_sinExample_phase') { c.fillStyle = gray((Math.sin(time) + 1) * 127.5); c.fillRect(0, 0, W, H); c.fillStyle = gray((Math.sin(time + Math.PI) + 1) * 127.5); c.fillRect(100, 100, W - 200, H - 200); }
          if (name === '2_sinExample3_AM') { c.fillStyle = '#fff'; c.fillRect((Math.sin(3 * time) * (Math.sin(12.7 * time) + 1) / 2 + 1) / 2 * W, 100, 20, 20); }
          if (name === '3_sinExample_circle') rect(c, mouseX + 50 * Math.cos(5 * time), mouseY - 50 * Math.sin(5 * time), 30, 30, 0, '#fff');
          if (name === '5_sinExample_multiCircles') for (let i = 0; i < 20; i++) rect(c, W / 2 + (50 + i * 20) * Math.cos(time * (1 + i / 10)), H / 2 - (50 + i * 20) * Math.sin(time * (1 + i / 10)), 10, 10, 0, '#fff');
          if (name.startsWith('6_') || name.startsWith('7_')) { path(c, points, '#fff'); if (points.length) circle(c, points.at(-1).x, points.at(-1).y, 10, '#ff007f'); }
          if (name === '8_sinExample_atan') { rect(c, x, y, 20, 20, angleA); rect(c, x + 15 * Math.cos(angleA), y + 15 * Math.sin(angleA), 3, 3, angleA); }
          if (name === 'angleGrid') for (let i = 0; i < W; i += 20) for (let j = 0; j < H; j += 20) {
            if (Math.hypot(i - mouseX, j - mouseY) >= 200) continue;
            const a = Math.atan2(mouseY - j, mouseX - i);
            path(c, [{ x: i, y: j }, { x: i - 10 * Math.sin(a), y: j + 10 * Math.cos(a) }], '#fff');
          }
          if (name === 'angleSmooth') for (const [cx, a] of [[200, angleA], [600, angleB]]) {
            circle(c, cx, 200, 100, '#000', true);
            path(c, [90, 110].map(r => ({ x: cx + r * Math.cos(a), y: 200 + r * Math.sin(a) })), '#000');
          }
          if (name.includes('pointRecorder')) path(c, points, '#000');
          if (name === 'angleStrokeWidth') {
            path(c, points, '#fff');
            const sides = points.map((p, i) => {
              const prev = points[Math.max(i - 1, 0)], next = points[Math.min(i + 1, points.length - 1)];
              const a = Math.atan2(next.y - prev.y, next.x - prev.x) + Math.PI / 2;
              return [1, -1].map(sign => ({ x: p.x + sign * 20 * Math.cos(a), y: p.y + sign * 20 * Math.sin(a) }));
            });
            for (const side of sides) path(c, side, '#fff');
            for (let i = 1; i < sides.length; i++) path(c, [sides[i - 1][0], sides[i - 1][1], sides[i][1], sides[i][0]], 'rgba(255,120,0,.392)', true);
          }
          return;
        }
        if (name === 'multipleDrawings') { for (const line of lines) path(c, line, '#b4b4b4'); path(c, points, '#fff'); }
        if (name.includes('drawingWithTime')) {
          const variant = Number(name[0]);
          const valid = !recording && points.length > 1 && points.at(-1).t > 0;
          const duration = valid ? points.at(-1).t : 0;
          const t = variant === 5 ? (Math.sin(time) + 1) / 2 * duration : duration ? (now - playback) / 1000 % duration : 0;
          const p = valid ? at(t) : { x: 0, y: 0 };
          if (variant === 5) { c.fillStyle = gray(mix(50, 200, p.y / H)); c.fillRect(0, 0, W, H); }
          path(c, points, '#000');
          if (variant === 1 || (variant > 2 && !valid)) return;
          const prev = at(Math.max(0, t - (variant === 6 ? .05 : .09)));
          const velocity = Math.hypot(p.x - prev.x, p.y - prev.y);
          if (variant === 6) rect(c, p.x, p.y, 50 + velocity / 2, 50, Math.atan2(p.y - prev.y, p.x - prev.x), '#f00');
          else circle(c, p.x, p.y, variant === 3 ? 2 + velocity / 5 : 10, '#f00');
        }
        if (name === '9_noise') circle(c, simplex.noise1(time) * W, simplex.noise1(time + 1000) * H, 20, '#ff007f');
        if (name === '10_noise') {
          const shape = Array.from({ length: 100 }, (_, i) => {
            const r = 200 + 100 * simplex.noise2(i / 20, time * 3 * mouseX / W), a = i / 100 * TAU;
            return { x: 500 + r * Math.cos(a), y: 500 + r * Math.sin(a) };
          });
          path(c, shape, '#ff007f', true);
        }
      }
    };
  }
  function colorRGB(color) {
    const buffer = document.createElement('canvas').getContext('2d');
    buffer.fillStyle = color; buffer.fillRect(0, 0, 1, 1);
    return buffer.getImageData(0, 0, 1, 1).data;
  }
  return { create, circle, path, rect, clamp, mix, random, W, H };
})();

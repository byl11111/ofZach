'use strict';

const sketches = (() => {
  const width = 1024;
  const height = 768;
  const asset = name => new URL(`assets/${name}`, document.baseURI);
  const random = (low, high) => low + Math.random() * (high - low);
  const clamp = (value, low, high) => Math.min(high, Math.max(low, value));
  const lerp = (a, b, t) => a + (b - a) * t;

  function circle(ctx, x, y, radius, fill) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();
  }

  function polyline(ctx, points, color) {
    if (points.length < 2) return;
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
  }

  function loadImage(name) {
    const image = new Image();
    image.src = asset(name);
    return image.decode().then(() => image);
  }

  function drawingWithTime(report) {
    let points = [];
    let recording = false;
    let start = 0;
    let playback = 0;
    let audio, source, gain, pan, audioLoading;
    let disposed = false;

    function startAudio() {
      if (audioLoading) {
        audio?.resume().catch(() => report('浏览器未能开启声音。请在画布上再按一次。'));
        return;
      }
      const AudioEngine = window.AudioContext || window.webkitAudioContext;
      if (!AudioEngine) {
        report('当前浏览器无法播放这个案例的声音。');
        return;
      }
      audio = new AudioEngine();
      audio.resume().catch(() => report('浏览器未能开启声音。请在画布上再按一次。'));
      audioLoading = fetch(asset('drawbar_c4_a.wav')).then(response => {
        if (!response.ok) throw new Error('Unable to load sample');
        return response.arrayBuffer();
      }).then(bytes => audio.decodeAudioData(bytes)).then(buffer => {
        if (disposed) return;
        gain = audio.createGain();
        gain.gain.value = 0;
        pan = audio.createStereoPanner();
        source = audio.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(gain).connect(pan).connect(audio.destination);
        source.start();
      }).catch(() => {
        if (!disposed) report('课件声音未能加载。请重新进入该案例。');
      });
    }

    function positionAt(time) {
      let low = 0, high = points.length - 1;
      while (high - low > 1) {
        const mid = (high + low) >> 1;
        if (points[mid].time <= time) low = mid;
        else high = mid;
      }
      const a = points[low], b = points[high];
      const pct = (time - a.time) / (b.time - a.time);
      return { x: lerp(a.x, b.x, pct), y: lerp(a.y, b.y, pct) };
    }

    return {
      background: '#fff',
      down(x, y, now) {
        startAudio();
        points = [{ x, y, time: 0 }];
        recording = true;
        start = now;
        if (gain) gain.gain.value = 0;
      },
      drag(x, y, now) {
        const time = (now - start) / 1000;
        if (time > points.at(-1).time) points.push({ x, y, time });
      },
      up(_x, _y, now) {
        recording = false;
        playback = now;
      },
      draw(ctx, now) {
        polyline(ctx, points, '#000');
        if (recording || points.length < 2) return;
        const time = (Math.max(0, now - playback) / 1000) % points.at(-1).time;
        const point = positionAt(time);
        const previous = positionAt(Math.max(time - .09, 0));
        const distance = Math.hypot(point.x - previous.x, point.y - previous.y);
        if (source) {
          gain.gain.value = clamp(distance / 200, 0, 1);
          source.playbackRate.value = lerp(2.5, .1, clamp(point.y / height, 0, 1));
          pan.pan.value = lerp(-1, 1, clamp(point.x / width, 0, 1));
        }
        circle(ctx, point.x, point.y, 2 + distance / 5, '#f00');
      },
      dispose() {
        disposed = true;
        source?.stop();
        if (audio && audio.state !== 'closed') audio.close().catch(() => {});
      }
    };
  }

  function imageNoise(report) {
    let palette;
    let count = 0;
    loadImage('sunset.png').then(image => {
      const buffer = document.createElement('canvas');
      buffer.width = image.naturalWidth;
      buffer.height = image.naturalHeight;
      const ctx = buffer.getContext('2d', { willReadFrequently: true });
      ctx.drawImage(image, 0, 0);
      palette = ctx.getImageData(0, 0, buffer.width, buffer.height);
    }).catch(() => report('课件图片 sunset.png 未能加载。'));

    // Equivalent to reseeding once per draw. The original RNG varied by platform.
    let seed = 0;
    const radii = Array.from({ length: width * 3 }, () => {
      seed = (Math.imul(seed, 214013) + 2531011) >>> 0;
      return lerp(4, 40, ((seed >>> 16) & 32767) / 32767);
    });

    return {
      background: '#fff',
      move(x) { count = Math.ceil(clamp(x, 0, width) * 3); },
      draw(ctx, _now, time) {
        if (!palette) return;
        ctx.globalAlpha = 85 / 255;
        for (let i = 0; i < count; i++) {
          const x = simplex.noise2(time * .2, i * .3);
          const y = simplex.noise2(-time * .2, i * .3);
          const ix = clamp(Math.floor(x * palette.width), 0, palette.width - 1);
          const iy = clamp(Math.floor(y * palette.height), 0, palette.height - 1);
          const pixel = (iy * palette.width + ix) * 4;
          const rgb = `rgb(${palette.data[pixel]},${palette.data[pixel + 1]},${palette.data[pixel + 2]})`;
          circle(ctx, x * width, y * height, radii[i], rgb);
        }
        ctx.globalAlpha = 1;
      }
    };
  }

  function particle(x, y, vx = 0, vy = 0) {
    return { x, y, vx, vy, fx: 0, fy: 0 };
  }

  function scatter(count) {
    return Array.from({ length: count }, () => particle(random(0, width), random(0, height)));
  }

  function integrate(p) {
    p.vx += p.fx;
    p.vy += p.fy;
    p.x += p.vx;
    p.y += p.vy;
  }

  function damp(p, strength) {
    p.fx -= p.vx * strength;
    p.fy -= p.vy * strength;
  }

  function attraction(p, x, y, radius, strength) {
    const dx = x - p.x, dy = y - p.y;
    const distance = Math.hypot(dx, dy);
    if (!distance || distance > radius) return;
    const weight = strength * (1 - distance / radius) / distance;
    p.fx += dx * weight;
    p.fy += dy * weight;
  }

  function pairForce(p, q, radius, strength, rotate = false) {
    const dx = p.x - q.x, dy = p.y - q.y;
    const squareDistance = dx * dx + dy * dy;
    if (!squareDistance || squareDistance > radius * radius) return;
    const distance = Math.sqrt(squareDistance);
    const weight = strength * (1 - distance / radius) / distance;
    const fx = (rotate ? dy : dx) * weight;
    const fy = (rotate ? -dx : dy) * weight;
    p.fx += fx;
    p.fy += fy;
    q.fx -= fx;
    q.fy -= fy;
  }

  function bounceOffWalls() {
    let particles;
    function reset(x, y) {
      particles = Array.from({ length: 50 }, () => particle(x, y, random(-10, 10), random(-10, 10)));
    }
    reset(300, 300);
    return {
      background: '#fff',
      down: reset,
      step() {
        for (const p of particles) {
          p.fx = 0;
          p.fy = .28;
          damp(p, .01);
          if (p.x < 0 || p.x > width) {
            p.x = clamp(p.x, 0, width);
            p.vx *= -1;
          }
          if (p.y < 0 || p.y > height) {
            p.y = clamp(p.y, 0, height);
            p.vy *= -1;
          }
          integrate(p);
        }
      },
      draw(ctx) {
        for (const p of particles) circle(ctx, p.x, p.y, 3, '#000');
      }
    };
  }

  function interactingParticles(kind, report) {
    let particles = scatter(200);
    let mouseX = 0, mouseY = 0;
    let pressed = false;
    let repel = true, radius = 40, strength = .5;
    let spot;
    if (kind === 'image') {
      loadImage('spot.png').then(image => { spot = image; })
        .catch(() => report('课件图片 spot.png 未能加载。'));
    }
    const damping = { image: .12, mixing: .13, noise: .08 }[kind];

    function drawOriginalLabels(ctx) {
      ctx.font = '12px monospace';
      if (kind === 'noise') {
        ctx.fillStyle = '#000';
        ctx.fillRect(10, 10, 230, 20);
        ctx.fillStyle = '#fff';
        ctx.fillText('mouse press to use noise', 20, 23);
      }
      if (kind === 'image') {
        ctx.fillStyle = 'rgb(40,40,0)';
        ctx.fillRect(10, 10, 300, 80);
        ctx.fillStyle = '#fff';
        ctx.fillText('(space) = reset', 30, 30);
        ctx.fillText(`(a/s) strength = ${strength.toFixed(2)}`, 30, 44);
        ctx.fillText(`(z/x) radius = ${radius}`, 30, 58);
        ctx.fillText(`(r) toggle mode = ${repel ? 'repelling' : 'attracting'}`, 30, 72);
      }
    }

    return {
      background: { image: '#3c3c3c', mixing: '#000', noise: '#c8c8c8' }[kind],
      move(x, y) { mouseX = x; mouseY = y; },
      down() { pressed = true; },
      drag(x, y) {
        particles.shift();
        particles.push(particle(x, y));
      },
      up() { pressed = false; },
      key(key) {
        if (key === ' ' && kind !== 'noise') particles = scatter(200);
        if (kind !== 'image') return;
        if (key === 'a') strength += .02;
        if (key === 's') strength = Math.max(.02, strength - .02);
        if (key === 'z') radius += 5;
        if (key === 'x') radius = Math.max(5, radius - 5);
        if (key === 'r') repel = !repel;
      },
      step(time) {
        for (const p of particles) { p.fx = 0; p.fy = 0; }
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          if (kind === 'noise') {
            if (pressed) {
              const angle = simplex.noise3(p.x * .01, p.y * .01, time * .1) * Math.PI * 2 * 1.6;
              p.fx += Math.cos(angle) * .32;
              p.fy += Math.sin(angle) * .32;
            } else attraction(p, mouseX, mouseY, 2000, .5);
          } else {
            attraction(p, mouseX, mouseY, 1000, kind === 'image' ? .4 : .07);
          }
          for (let j = 0; j < i; j++) {
            const q = particles[j];
            if (kind === 'image') pairForce(p, q, radius, repel ? strength : -strength);
            if (kind === 'noise') pairForce(p, q, 30, pressed ? .3 : 1.5);
            if (kind === 'mixing') {
              pairForce(p, q, 200, .001);
              pairForce(p, q, 80, .09, true);
            }
          }
        }
        for (const p of particles) {
          damp(p, damping);
          integrate(p);
        }
      },
      draw(ctx) {
        if (kind === 'image') {
          if (spot) {
            ctx.globalAlpha = 80 / 255;
            for (const p of particles) ctx.drawImage(spot, p.x - 50, p.y - 50, 100, 100);
            ctx.globalAlpha = 1;
          }
        } else {
          for (const p of particles) circle(ctx, p.x, p.y, 3, kind === 'noise' ? '#000' : '#fff');
        }
        drawOriginalLabels(ctx);
      }
    };
  }

  function drawingLinearStretch() {
    const strokes = [];
    let drawing;
    return {
      background: '#000',
      down(x, y) { drawing = [{ x, y }]; },
      drag(x, y) { drawing?.push({ x, y }); },
      up() {
        const original = drawing;
        drawing = undefined;
        if (!original || original.length < 2) return;
        let centerX = 0, centerY = 0, length = 0;
        for (let i = 0; i < original.length; i++) {
          const p = original[i];
          centerX += p.x;
          centerY += p.y;
          if (i) length += Math.hypot(p.x - original[i - 1].x, p.y - original[i - 1].y);
        }
        const count = original.length;
        centerX /= count;
        centerY /= count;
        const dx = original.at(-1).x - original[0].x;
        const dy = original.at(-1).y - original[0].y;
        const chord = Math.hypot(dx, dy) || 1;
        const straight = original.map((_, i) => ({
          x: centerX + dx / chord * length * (i / count - .5),
          y: centerY + dy / chord * length * (i / count - .5)
        }));
        strokes.push({ original, straight, target: straight, current: original.map(p => ({ ...p })) });
      },
      step() {
        for (const stroke of strokes) {
          let distance = 0;
          for (let i = 0; i < stroke.current.length; i++) {
            const p = stroke.current[i], target = stroke.target[i];
            p.x = .975 * p.x + .025 * target.x;
            p.y = .975 * p.y + .025 * target.y;
            distance += Math.hypot(target.x - p.x, target.y - p.y);
          }
          if (distance < 2) stroke.target = stroke.target === stroke.straight ? stroke.original : stroke.straight;
        }
      },
      draw(ctx) {
        for (const stroke of strokes) polyline(ctx, stroke.current, '#fff');
        if (drawing) polyline(ctx, drawing, '#fff');
      }
    };
  }

  return { drawingWithTime, imageNoise, bounceOffWalls, interactingParticles, drawingLinearStretch };
})();

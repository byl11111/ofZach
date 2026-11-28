'use strict';

const videoCases = (() => {
  const { W, H, circle, path, random } = earlyCases;
  const { particle, pointForce, pair, integrate } = physicsCases;
  function create(entry, controls, report) {
    const camera = entry.week === 6;
    const drawing = entry.name === 'videoDrawing';
    const video = document.createElement('video');
    video.muted = true; video.loop = true; video.playsInline = true;
    let stream, disposed = false;
    if (camera) {
      const button = document.createElement('button'); button.textContent = '启用摄像头'; controls.append(button);
      button.onclick = async () => {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { width: 320, height: 240 }, audio: false });
          if (disposed) { stream.getTracks().forEach(track => track.stop()); return; }
          video.srcObject = stream; await video.play(); button.remove();
        } catch { report('摄像头未开启。请允许摄像头权限后重试。'); }
      };
    } else { video.src = 'assets/fingers.mp4'; video.play().catch(() => report('请点击画布开始播放原视频。')); }
    const buffer = document.createElement('canvas'); buffer.width = 320; buffer.height = 240;
    const b = buffer.getContext('2d', { willReadFrequently: true });
    const maskCanvas = document.createElement('canvas'); maskCanvas.width = 320; maskCanvas.height = 240;
    const maskContext = maskCanvas.getContext('2d');
    let background, gray, mask, boundary = [], diagnostic = true, inward = false;
    let stroke = [], strokes = [], previousVideoTime = -1;
    let particles = Array.from({ length: camera ? 1000 : 500 }, () => particle());
    function readFrame() {
      if (video.readyState < 2 || video.currentTime === previousVideoTime) return;
      previousVideoTime = video.currentTime;
      b.drawImage(video, 0, 0, 320, 240);
      const image = b.getImageData(0, 0, 320, 240);
      gray = new Uint8Array(320 * 240);
      for (let i = 0; i < gray.length; i++) gray[i] = .299 * image.data[i * 4] + .587 * image.data[i * 4 + 1] + .114 * image.data[i * 4 + 2];
      if (!background) background = gray.slice();
      mask = new Uint8Array(gray.length);
      for (let i = 0; i < gray.length; i++) {
        mask[i] = Math.abs(gray[i] - background[i]) > 30 ? 255 : 0;
        image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = mask[i];
      }
      maskContext.putImageData(image, 0, 0);
      boundary = [];
      if (!camera) {
        // Connected components isolate the largest foreground region.
        const visited = new Uint8Array(mask.length);
        let largest = [];
        for (let i = 0; i < mask.length; i++) {
          if (!mask[i] || visited[i]) continue;
          const queue = [i], edges = []; visited[i] = 1;
          for (let head = 0; head < queue.length; head++) {
            const p = queue[head], x = p % 320, y = Math.floor(p / 320);
            let edge = false;
            for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
              const nx = x + dx, ny = y + dy, n = ny * 320 + nx;
              if (nx < 0 || nx >= 320 || ny < 0 || ny >= 240 || !mask[n]) { edge = true; continue; }
              if (!visited[n]) { visited[n] = 1; queue.push(n); }
            }
            if (edge) edges.push({ x: x / 320 * W, y: y / 240 * H });
          }
          if (queue.length >= 25 && queue.length > largest.length) { largest = queue; boundary = edges.filter((_, i) => i % 4 === 0); }
        }
      }
    }
    return {
      background: '#c8c8c8',
      down() { if (!camera) video.play().catch(() => {}); },
      drag(x, y) {
        if (drawing) stroke.push({ x, y, t: video.duration ? video.currentTime / video.duration : 0 });
        else { particles.shift(); particles.push(particle(x, y)); }
      },
      up() { if (drawing) strokes.push(stroke.slice()); },
      key(key) {
        if (drawing) {
          if (key === ' ') { strokes = []; stroke = []; }
          if (key === 'a') video.currentTime = 0;
          if (key === '+' || key === '-') video.playbackRate = Math.max(.0625, video.playbackRate + (key === '+' ? .05 : -.05));
        } else {
          if (key === ' ') background = undefined;
          if (key === 'd') diagnostic = !diagnostic;
          if (key === 't' && camera) inward = !inward;
          if (key === 'r') particles = particles.map(() => particle());
        }
      },
      step() {
        if (drawing) return;
        readFrame();
        if (!mask) return;
        for (const p of particles) { p.fx = p.fy = 0; }
        if (!camera) for (let i = 0; i < particles.length; i++) {
          for (let j = 0; j < i; j++) pair(particles[i], particles[j], 20, .7);
          for (const edge of boundary) pointForce(particles[i], edge.x, edge.y, 30, 1.3);
          pointForce(particles[i], 500, 500, 1500, -.01); particles[i].fy += .04;
        }
        for (const p of particles) {
          const x = Math.max(2, Math.min(317, Math.floor(p.x / W * 320))), y = Math.max(2, Math.min(237, Math.floor(p.y / H * 240)));
          if (camera) {
            let dx = 0, dy = 0;
            for (let k = -2; k <= 2; k++) { dx += mask[(y + k) * 320 + x - 1] - mask[(y + k) * 320 + x + 1]; dy += mask[(y - 1) * 320 + x + k] - mask[(y + 1) * 320 + x + k]; }
            p.fx = dx * .005 * (inward ? -1 : 1); p.fy = dy * .005 * (inward ? -1 : 1);
          }
          integrate(p, camera ? .08 : .01, !camera);
          if (!camera && mask[y * 320 + x]) Object.assign(p, particle(random(0, W), 0));
        }
      },
      draw(c) {
        if (video.readyState < 2) return;
        if (drawing) {
          c.globalAlpha = 180 / 255; c.drawImage(video, 0, 0); c.globalAlpha = 1; c.lineWidth = 3;
          const t = video.currentTime / video.duration;
          for (const line of [...strokes, stroke]) for (let i = 1; i < line.length; i++) if (line[i - 1].t < t && line[i].t < t) path(c, [line[i - 1], line[i]], '#f00');
          c.lineWidth = 1; return;
        }
        if (diagnostic) {
          c.drawImage(video, 20, 20, 320, 240); c.drawImage(maskCanvas, 360, 280);
          if (gray && background) {
            const image = maskContext.createImageData(320, 240);
            for (const [data, dx, dy] of [[gray, 360, 20], [background, 20, 280]]) {
              for (let i = 0; i < data.length; i++) { image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = data[i]; image.data[i * 4 + 3] = 255; }
              b.putImageData(image, 0, 0); c.drawImage(buffer, dx, dy);
            }
          }
        } else {
          c.globalAlpha = .2; c.drawImage(video, 0, 0, W, H); c.globalAlpha = 1;
          for (const p of particles) circle(c, p.x, p.y, camera ? 3 : 4, '#000');
          if (!camera) for (const edge of boundary) circle(c, edge.x, edge.y, 10, '#f00');
        }
      },
      dispose() { disposed = true; video.pause(); video.removeAttribute('src'); video.load(); stream?.getTracks().forEach(track => track.stop()); }
    };
  }
  return { create };
})();

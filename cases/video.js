'use strict';

const videoCases = (() => {
  const { W, H, circle, path, random } = earlyCases;
  const { particle, pointForce, pair, integrate } = physicsCases;
  function drawingOnVideo(controls, report) {
    const video = document.createElement('video');
    video.src = 'assets/fingers.mp4';
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = 'auto';
    let disposed = false;
    let stroke = [];
    let strokes = [];
    let speed = 1;
    let cursor = 0;
    let lastFrame = performance.now();
    const frame = document.createElement('canvas');
    frame.width = 320;
    frame.height = 240;
    const frameContext = frame.getContext('2d');
    let hasFrame = false;
    let frameTime = 0;

    const toolbar = document.createElement('div');
    toolbar.className = 'video-playback';
    toolbar.setAttribute('aria-label', '视频播放操作');
    controls.append(toolbar);
    const readout = document.createElement('output');
    readout.setAttribute('aria-label', '视频时间与速度');
    const timeline = document.createElement('input');
    timeline.type = 'range';
    timeline.min = 0;
    timeline.max = 1;
    timeline.step = .001;
    timeline.value = 0;
    timeline.setAttribute('aria-label', '视频进度');
    const feedback = document.createElement('span');
    feedback.className = 'video-feedback';

    function nativePlayback() {
      return speed >= .0625 && speed <= 16;
    }
    function applySpeed() {
      lastFrame = performance.now();
      cursor = video.currentTime;
      if (nativePlayback()) {
        video.playbackRate = speed;
        video.play().catch(() => {
          if (!disposed) report('请点击画布或播放按钮，开始播放视频。');
        });
      } else video.pause();
    }
    function seek(time) {
      if (!Number.isFinite(video.duration)) return;
      cursor = Math.max(0, Math.min(video.duration - .001, time));
      video.currentTime = cursor;
      lastFrame = performance.now();
    }
    function key(value) {
      if (value === ' ') { stroke = []; strokes = []; }
      if (value === 'a') seek(0);
      if (value === '+' || value === '=' || value === '-') {
        speed = Math.round((speed + (value === '-' ? -.05 : .05)) * 100) / 100;
        applySpeed();
      }
    }
    for (const [label, value] of [['回到开头 A', 'a'], ['清空笔迹 空格', ' '], ['减速 −', '-'], ['加速 +', '+']]) {
      const button = document.createElement('button');
      button.textContent = label;
      button.onclick = () => key(value);
      toolbar.append(button);
    }
    toolbar.append(readout);
    const timelineLabel = document.createElement('label');
    timelineLabel.className = 'video-timeline';
    timelineLabel.append('视频进度', timeline, feedback);
    controls.append(timelineLabel);
    timeline.oninput = () => seek(Number(timeline.value) * video.duration);
    video.onloadedmetadata = applySpeed;
    video.onerror = () => {
      if (!disposed) report('原课件视频未能加载，请刷新后重试。');
    };
    video.play().catch(() => {});

    return {
      background: '#c8c8c8',
      down() {
        if (nativePlayback()) video.play().catch(() => {});
      },
      drag(x, y) {
        if (video.readyState >= 2 && video.duration) {
          stroke.push({ x, y, t: video.currentTime / video.duration });
        }
      },
      up() {
        // The C++ source keeps TS after copying it into strokes.
        strokes.push(stroke.slice());
      },
      key,
      draw(c, now) {
        const delta = Math.min((now - lastFrame) / 1000, .25);
        lastFrame = now;
        if (video.readyState >= 2 && !video.seeking) {
          if (frame.width !== video.videoWidth || frame.height !== video.videoHeight) {
            frame.width = video.videoWidth;
            frame.height = video.videoHeight;
          }
          frameContext.drawImage(video, 0, 0);
          frameTime = video.currentTime;
          hasFrame = true;
        }
        if (video.readyState >= 2 && !nativePlayback() && speed !== 0) {
          cursor = ((cursor + delta * speed) % video.duration + video.duration) % video.duration;
          if (!video.seeking) video.currentTime = cursor;
        }
        const progress = video.duration ? frameTime / video.duration : 0;
        let visible = 0;
        if (hasFrame) {
          c.globalAlpha = 180 / 255;
          c.drawImage(frame, 0, 0);
          c.globalAlpha = 1;
          c.lineWidth = 3;
          for (const line of [stroke, ...strokes]) {
            for (let i = 1; i < line.length; i++) {
              if (line[i - 1].t < progress && line[i].t < progress) {
                path(c, [line[i - 1], line[i]], '#f00');
                if (line === stroke) visible++;
              }
            }
          }
          c.lineWidth = 1;
        }
        const labels = [
          "press ' ' to clear",
          'press a to reset video position',
          'press + to increase video speed',
          'press - to decrease video speed',
          `video speed: ${speed.toFixed(3)}`
        ];
        c.font = '13px monospace';
        const labelX = (video.videoWidth || 320) + 50;
        labels.forEach((label, i) => {
          const y = 50 + i * 30;
          c.fillStyle = '#f0f';
          c.fillRect(labelX - 3, y - 14, c.measureText(label).width + 6, 18);
          c.fillStyle = '#fff';
          c.fillText(label, labelX, y);
        });
        timeline.value = progress;
        readout.value = `${video.currentTime.toFixed(1)} / ${Number.isFinite(video.duration) ? video.duration.toFixed(1) : '—'} 秒 · ${speed.toFixed(2)}×`;
        feedback.textContent = stroke.length ? `已记录 ${stroke.length} 个点 · 当前显示 ${visible} 段` : '在视频上按住描画，下一轮会按原时刻重现红线';
      },
      dispose() {
        disposed = true;
        video.onloadedmetadata = video.onerror = null;
        video.pause();
        video.removeAttribute('src');
        video.load();
      }
    };
  }
  function create(entry, controls, report) {
    if (entry.name === 'videoDrawing') return drawingOnVideo(controls, report);
    const camera = entry.week === 6;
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
    let decodedFrame = 0, frameCallback;
    function onDecodedFrame(_now, metadata) {
      decodedFrame = metadata.presentedFrames;
      if (!disposed) frameCallback = video.requestVideoFrameCallback(onDecodedFrame);
    }
    if (video.requestVideoFrameCallback) frameCallback = video.requestVideoFrameCallback(onDecodedFrame);
    const buffer = document.createElement('canvas'); buffer.width = 320; buffer.height = 240;
    const b = buffer.getContext('2d', { willReadFrequently: true });
    const maskCanvas = document.createElement('canvas'); maskCanvas.width = 320; maskCanvas.height = 240;
    const maskContext = maskCanvas.getContext('2d');
    const grayCanvas = document.createElement('canvas'); grayCanvas.width = 320; grayCanvas.height = 240;
    const backgroundCanvas = document.createElement('canvas'); backgroundCanvas.width = 320; backgroundCanvas.height = 240;
    const grayContext = grayCanvas.getContext('2d');
    const backgroundContext = backgroundCanvas.getContext('2d');
    let background, gray, mask, boundary = [], diagnostic = camera, inward = false;
    let threshold = 30, foregroundCount = 0;
    let viewButton, pauseButton, analysis;
    if (!camera) {
      const toolbar = document.createElement('div'); toolbar.className = 'video-playback';
      viewButton = document.createElement('button'); viewButton.textContent = '查看四格分析（D）';
      viewButton.onclick = () => { diagnostic = !diagnostic; };
      const snap = document.createElement('button'); snap.textContent = '重拍背景（空格）'; snap.onclick = () => { background = undefined; previousVideoTime = -1; };
      const reset = document.createElement('button'); reset.textContent = '重置粒子（R）'; reset.onclick = () => { particles = particles.map(() => particle()); };
      pauseButton = document.createElement('button'); pauseButton.textContent = '暂停视频';
      pauseButton.onclick = () => { if (video.paused) video.play().catch(() => report('视频未能播放，请重试。')); else video.pause(); };
      toolbar.append(viewButton, snap, reset, pauseButton); controls.append(toolbar);
      const label = document.createElement('label'); label.textContent = '差分阈值';
      const slider = document.createElement('input'); slider.type = 'range'; slider.min = 0; slider.max = 255; slider.step = 1; slider.value = threshold;
      slider.setAttribute('aria-label', '差分阈值');
      const value = document.createElement('output'); value.value = threshold;
      slider.oninput = () => { threshold = Number(slider.value); value.value = threshold; previousVideoTime = -1; };
      label.append(slider, value); controls.append(label);
      analysis = document.createElement('output'); analysis.className = 'computation-stats'; controls.append(analysis);
    }
    let previousVideoTime = -1;
    let particles = Array.from({ length: camera ? 1000 : 500 }, () => particle());
    function readFrame() {
      const frameToken = video.requestVideoFrameCallback ? decodedFrame : Math.floor(video.currentTime * 25);
      if (video.readyState < 2 || frameToken === previousVideoTime) return;
      previousVideoTime = frameToken;
      b.drawImage(video, 0, 0, 320, 240);
      const image = b.getImageData(0, 0, 320, 240);
      gray = new Uint8Array(320 * 240);
      for (let i = 0; i < gray.length; i++) gray[i] = .299 * image.data[i * 4] + .587 * image.data[i * 4 + 1] + .114 * image.data[i * 4 + 2];
      const captured = !background;
      if (captured) background = gray.slice();
      mask = new Uint8Array(gray.length);
      const grayImage = grayContext.createImageData(320, 240);
      foregroundCount = 0;
      for (let i = 0; i < gray.length; i++) {
        mask[i] = Math.abs(gray[i] - background[i]) > threshold ? 255 : 0;
        if (mask[i]) foregroundCount++;
        grayImage.data[i * 4] = grayImage.data[i * 4 + 1] = grayImage.data[i * 4 + 2] = gray[i];
        grayImage.data[i * 4 + 3] = 255;
        image.data[i * 4] = image.data[i * 4 + 1] = image.data[i * 4 + 2] = mask[i];
      }
      grayContext.putImageData(grayImage, 0, 0);
      if (captured) backgroundContext.putImageData(grayImage, 0, 0);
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
        particles.shift(); particles.push(particle(x, y));
      },
      key(key) {
        if (key === ' ') { background = undefined; previousVideoTime = -1; }
        if (key === 'd') diagnostic = !diagnostic;
        if (key === 't' && camera) inward = !inward;
        if (key === 'r') particles = particles.map(() => particle());
      },
      step() {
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
          if (!camera) {
            const px = Math.max(0, Math.min(319, Math.floor(p.x / W * 320)));
            const py = Math.max(0, Math.min(239, Math.floor(p.y / H * 240)));
            if (mask[py * 320 + px]) Object.assign(p, particle(random(0, W), 0));
          }
        }
      },
      draw(c) {
        if (video.readyState < 2) return;
        if (!camera) {
          for (const p of particles) circle(c, p.x, p.y, 4, '#000');
          for (const edge of boundary) circle(c, edge.x, edge.y, 10, '#f00');
          viewButton.textContent = diagnostic ? '显示粒子效果（D）' : '查看四格分析（D）';
          pauseButton.textContent = video.paused ? '播放视频' : '暂停视频';
          analysis.value = `500 粒子 · 视频 ${video.currentTime.toFixed(1)} 秒 · 白色前景 ${(foregroundCount / 768).toFixed(1)}% · 边界采样 ${boundary.length} 点`;
        }
        if (diagnostic) {
          c.drawImage(buffer, 20, 20, 320, 240); c.drawImage(maskCanvas, 360, 280);
          if (gray && background) {
            c.drawImage(grayCanvas, 360, 20); c.drawImage(backgroundCanvas, 20, 280);
          }
          c.font = '15px sans-serif';
          for (const [text, x, y] of [['① 当前视频', 20, 20], ['② 当前灰度', 360, 20], ['③ 拍下的背景', 20, 280], ['④ 差分前景：白色是变化处', 360, 280]]) {
            c.fillStyle = 'rgba(0,0,0,.8)'; c.fillRect(x, y, 320, 26); c.fillStyle = '#fff'; c.fillText(text, x + 8, y + 19);
          }
        } else if (camera) {
          c.globalAlpha = .2; c.drawImage(video, 0, 0, W, H); c.globalAlpha = 1;
          for (const p of particles) circle(c, p.x, p.y, 3, '#000');
        } else {
          c.fillStyle = 'rgba(255,255,255,.88)'; c.fillRect(12, 12, 590, 48);
          c.fillStyle = '#222'; c.font = '15px sans-serif';
          c.fillText('黑点：粒子 · 红点：检测到的变化边界', 22, 32);
          c.fillText(boundary.length ? '观察粒子在红色边界附近被推开，进入白色前景的粒子从顶部重生。' : '背景已拍摄，等待视频里的手进入画面。', 22, 52);
        }
      },
      dispose() { disposed = true; if (frameCallback !== undefined) video.cancelVideoFrameCallback?.(frameCallback); video.pause(); video.removeAttribute('src'); video.load(); stream?.getTracks().forEach(track => track.stop()); }
    };
  }
  return { create };
})();

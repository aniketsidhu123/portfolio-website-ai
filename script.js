(() => {
  'use strict';
  const one = (s) => document.querySelector(s);
  const many = (s) => [...document.querySelectorAll(s)];
  const clamp = (x, min = 0, max = 1) => Math.max(min, Math.min(x, max));
  const smooth = (x) => {
    x = clamp(x);
    return x * x * (3 - 2 * x);
  };
  const root = document.documentElement;
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const compact = matchMedia(
    '(max-width:900px),(pointer:coarse),(max-height:540px)'
  );
  const portraitScreen = matchMedia('(orientation: portrait)');
  const intro = one('#intro');
  const opening = root.classList.contains('opening');
  function enter() {
    if (!root.classList.contains('opening')) return;
    root.classList.remove('opening');
    try {
      sessionStorage.setItem('seen-eyes', '1');
    } catch {}
  }
  if (opening) {
    intro.onclick = enter;
    intro.addEventListener('animationend', (event) => {
      if (event.animationName === 'leave') enter();
    });
    setTimeout(enter, 4300); // Fallback if animations are disabled mid-intro.
    for (const event of ['keydown', 'wheel', 'touchmove'])
      window.addEventListener(event, enter, { once: true, passive: true });
  }
  addEventListener(
    'pointermove',
    (e) => {
      const eyes = one('.identity .eyes');
      eyes.style.setProperty('--gx', (e.clientX / innerWidth - 0.5) * 105 + '%');
      eyes.style.setProperty('--gy', (e.clientY / innerHeight - 0.5) * 24 + '%');
    },
    { passive: true }
  );

  // The recorded pass runs from frames 108–175 at 30 fps. Coordinates are
  // relative to the tilted photo on a 240-unit square, including the approach
  // and exit. Interpolate the samples so the demo follows the display clock.
  function portraitMotion() {
    const card = one('.portrait');
    const photo = one('#headshot');
    const canvas = card.querySelector('canvas');
    const cursor = one('.portrait-cursor');
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    const path = [
      [-137,24], [-121,23], [-101,22], [-82,25], [-60,32], [-42,44], [-23,61], [1,82],
      [19,97], [36,112], [46,119], [58,127], [66,135], [75,140], [81,143], [89,146],
      [96,148], [105,150], [113,151], [119,152], [124,151], [130,148], [137,141], [144,137],
      [151,131], [158,122], [163,112], [168,103], [172,93], [175,84], [176,74], [173,64],
      [168,54], [159,41], [148,31], [139,25], [128,27], [121,38], [116,60], [113,86],
      [110,122], [106,152], [101,176], [96,198], [96,214], [96,228], [98,236], [98,238],
      [94,238], [80,235], [60,226], [40,219], [23,212], [1,204], [-18,194], [-32,184],
      [-42,172], [-47,160], [-48,147], [-52,133], [-57,122], [-68,114], [-88,105],
      [-114,103], [-127,101], [-137,102], [-147,106], [-149,110],
    ];
    const step = 1000 / 60;
    const tilt = 4 * Math.PI / 180;
    const cos = Math.cos(tilt), sin = Math.sin(tilt);
    // The arrow passes over the scroll link before entering the photograph.
    // Switch on the midpoints between reference frames 117/118 and 161/162.
    const entry = (117.5 - 108) * 1000 / 30;
    const exit = (161.5 - 108) * 1000 / 30;
    const history = [];
    let frame = 0, time = 0, lastPush = 0, demo = null;
    function sample(ms) {
      const f = clamp((ms - demo) * 0.03, 0, path.length - 1);
      const i = Math.min(Math.floor(f), path.length - 2);
      const [x, y] = path[i], [u, v] = path[i + 1];
      return { x: x + (u - x) * (f - i), y: y + (v - y) * (f - i) };
    }

    // Move actual samples of the portrait. Each sample carries a 2 × 2 patch.
    // Compression packs the dots into a dark edge. Expansion opens the fine
    // parallel lines behind it. The lettering is a separate, stationary layer.
    function makeField() {
      const n = compact.matches ? 192 : 264;
      const width = n * 2;
      canvas.width = canvas.height = width;
      const side = photo.naturalWidth;
      ctx.fillStyle = '#cbcbcb';
      ctx.fillRect(0, 0, width, width);
      ctx.save();
      const mask = one('#portrait-mask path');
      ctx.scale(width / 650, width / 650);
      ctx.clip(new Path2D(mask.getAttribute('d')));
      ctx.drawImage(photo, 0, (photo.naturalHeight - side) * 0.45, side, side, 0, 0, 650, 650);
      ctx.restore();
      const pixels = ctx.getImageData(0, 0, width, width);
      const output = new Uint32Array(pixels.data.buffer);
      const color = output.slice();
      const dx = new Float32Array(n * n), dy = dx.slice();
      const vx = dx.slice(), vy = dx.slice(), fromX = dx.slice(), fromY = dx.slice();
      const exposure = new Uint8Array(n * n);
      const pitch = 240 / n;
      const trail = [];
      let fold = null;
      // A tight reversal traps a slower fold between the two passes. The
      // recording shows it closing over the hair even after the pointer exits.
      // Estimate the turn's axis and scale from the last 14 video frames.
      function updateFold(point) {
        if (fold && ++fold.age > 80) fold = null;
        if (!point || point.outside) {
          trail.length = 0;
          return;
        }
        trail.push(point);
        if (trail.length > 29) trail.shift();
        if (trail.length < 29 || fold) return;
        const a = trail[0], b = trail[14];
        const ax = a.x - b.x, ay = a.y - b.y;
        const bx = point.x - b.x, by = point.y - b.y;
        const before = Math.hypot(ax, ay), after = Math.hypot(bx, by);
        if (Math.min(before, after) < 35 || ax * bx + ay * by < before * after * 0.8) return;
        const u = (ax + bx) / 2, v = (ay + by) / 2;
        const length = Math.hypot(u, v);
        fold = {
          x: b.x + u / 2, y: b.y + v / 2, ux: u / length, uy: v / length,
          radius: clamp(length / 2, 26, 48), age: 0,
        };
      }
      let focus = null;
      function advance(point) {
        updateFold(point);
        // Follow the crosshair with a short delay and carry momentum through
        // turns. Use the same lag for recorded, mouse and touch movement.
        const tx = point ? (point.x - (focus?.x ?? point.x)) * 0.32 : 0;
        const ty = point ? (point.y - (focus?.y ?? point.y)) * 0.32 : 0;
        if (point) {
          focus ||= { x: point.x, y: point.y };
          focus.x += tx;
          focus.y += ty;
        } else focus = null;
        const active = point && !point.outside;
        const speed = Math.min(1.6, Math.hypot(tx, ty) / 7);
        const moving = smooth(speed * 3);
        const px = active ? focus.x - moving : -100;
        const py = active ? focus.y - 2 * moving : -100;
        const radius = 52.5;
        // The ridges roll around the crosshair on a sweep. Ease the spin
        // out when the pointer stops so the photo settles under a held cursor.
        const spin = 0.16 * moving;
        const strength = 6.4 * (1 - 0.15 * (speed - 0.7));
        for (let row = 0, i = 0; row < n; row++) {
          const y = (row + 0.5) * pitch - py;
          for (let col = 0; col < n; col++, i++) {
            const x = (col + 0.5) * pitch - px;
            // As the front passes, let the still photo close any hairline
            // gaps while the displaced rows continue to curl back into place.
            if (x * x + y * y < radius * radius) exposure[i] = 255;
            else if (exposure[i]) exposure[i] = Math.max(0, exposure[i] - 10);
            const a = dx[i], b = dy[i];
            fromX[i] = a;
            fromY[i] = b;
            let u = vx[i], v = vy[i];
            const rx = x + a, ry = y + b;
            const d2 = rx * rx + ry * ry;
            if (d2 < radius * radius) {
              const d = Math.sqrt(d2) || 0.001;
              const weight = 1 - d / radius;
              const impulse = strength * weight * weight / d;
              u += (rx - ry * spin) * impulse + tx * 0.19 * weight;
              v += (ry + rx * spin) * impulse + ty * 0.19 * weight;
            }
            // A quick initial rebound gives way to a slower closing fold.
            const stretch = Math.min(1, (a * a + b * b) / 1600);
            const back = 0.038 + 0.057 * stretch;
            const inertia = 0.918 + 0.027 * stretch;
            vx[i] = u * inertia - a * 0.044;
            vy[i] = v * inertia - b * 0.044;
            dx[i] = a * (1 - back) + vx[i];
            dy[i] = b * (1 - back) + vy[i];
          }
        }
      }
      function draw(fraction, opacity) {
        output.fill(0);
        const scale = 2 / pitch;
        const age = fold ? fold.age + fraction : 0;
        const curl = smooth((age - 6) / 12) * (1 - smooth((age - 40) / 40));
        const rebound = 0.22 * smooth((age - 16) / 16);
        const reflection = Math.cos((age - 14) * 0.23) * 85 * curl;
        for (let row = 0, i = 0; row < n; row++) {
          for (let col = 0; col < n; col++, i++) {
            let a = fromX[i] + (dx[i] - fromX[i]) * fraction;
            let b = fromY[i] + (dy[i] - fromY[i]) * fraction;
            let light = 0;
            if (curl) {
              const { x, y, ux, uy, radius } = fold;
              const u = ((col + 0.5) * pitch - x) / radius;
              const v = ((row + 0.5) * pitch - y) / radius;
              const along = u * ux + v * uy - rebound;
              const across = (v * ux - u * uy) * (2.1 + 0.4 * along);
              const r2 = along * along + across * across;
              if (r2 < 1) {
                // The highlight switches sides as the curved edge recoils.
                const edge = Math.abs(r2 - 0.83);
                if (edge < 0.17) light = reflection * across * smooth(1 - edge / 0.17);
                const pull = curl * radius * smooth((1 - r2) * 1.85) * (0.33 - 0.16 * along);
                a += pull * ux;
                b += pull * uy;
              }
            }
            const x = col * 2 + Math.round(a * scale);
            const y = row * 2 + Math.round(b * scale);
            if (x < 0 || y < 0 || x >= width - 1 || y >= width - 1) continue;
            const src = 2 * (row * width + col), dest = y * width + x;
            output[dest] = color[src];
            output[dest + 1] = color[src + 1];
            output[dest + width] = color[src + width];
            output[dest + width + 1] = color[src + width + 1];
            if (light) {
              for (let p = dest; p <= dest + width; p += width) {
                for (let k = 0; k < 8; k++) {
                  if (k % 4 !== 3) pixels.data[p * 4 + k] += light;
                }
              }
            }
          }
        }
        // Bridge sub-pixel cracks in the returning rows, leaving the broader
        // openings intact. Read ahead so the fill never spreads into the wake.
        for (let i = 0; i < output.length; i++) {
          if (output[i]) continue;
          const cell = (Math.floor(i / width) >> 1) * n + ((i % width) >> 1);
          const alpha = Math.min(255, exposure[cell] * 2);
          output[i] = output[i + width] || output[i + 1] || ((alpha << 24) | 0xcbcbcb);
        }
        // Fade in this buffer so the browser doesn't switch compositing
        // modes mid-animation as the last few rows settle.
        if (opacity < 1) {
          for (let i = 3; i < pixels.data.length; i += 4) pixels.data[i] *= opacity;
        }
        ctx.putImageData(pixels, 0, 0);
      }
      function clear() {
        focus = null;
        fold = null;
        trail.length = 0;
        for (const values of [dx, dy, vx, vy, fromX, fromY, exposure]) values.fill(0);
      }
      return { advance, draw, clear };
    }

    // Read the photo once while the cover is still closed. A new pass only
    // needs to reset the motion, never decode or sample the image again.
    const particles = makeField();
    function cancelDemo() {
      demo = null;
      cursor.hidden = true;
      card.classList.remove('playing');
    }
    function reset() {
      cancelDemo();
      cancelAnimationFrame(frame);
      frame = time = lastPush = 0;
      history.length = 0;
      particles.clear();
      canvas.hidden = true;
    }
    function pointAt(ms) {
      if (demo !== null) {
        const point = sample(ms);
        point.outside = ms - demo < entry || ms - demo >= exit;
        return point;
      }
      while (history.length > 1 && history[1].time <= ms) history.shift();
      const [a, b] = history;
      if (!a || a.time > ms) return null;
      if (a.end) {
        history.shift();
        return null;
      }
      if (!b || b.end || b.time - a.time > 80) return a;
      const t = (ms - a.time) / (b.time - a.time);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t };
    }
    function paint(now) {
      frame = 0;
      if (document.hidden || reduced.matches || scrollY > innerHeight) return reset();
      if (demo !== null && now >= demo) {
        // Hold the arrow at its exit point until the photo has settled.
        if (now - demo >= 2800) return reset();
        const { x, y } = sample(now);
        cursor.hidden = false;
        cursor.classList.toggle('cross', now - demo >= entry && now - demo < exit);
        cursor.style.transform = 'translate(' + (x / 2.4 - 50) + '%, ' + (y / 2.4 - 50) + '%)';
      }
      // Integrate at 60 Hz regardless of the refresh rate, then interpolate
      // the last two positions on faster displays. Bound catch-up after stalls.
      time = Math.max(time, now - step * 6);
      while (time + step <= now + 0.001) {
        time += step;
        const point = pointAt(time);
        if (point && !point.outside) lastPush = time;
        if (lastPush || point) particles.advance(point);
      }
      if (lastPush) {
        const age = now - lastPush;
        if (age > 1000 && !history.length) return reset();
        particles.draw(clamp((now - time) / step), 1 - smooth((age - 630) / 370));
        canvas.hidden = false;
      }
      // Rest on a stationary crosshair without spending frames until it moves.
      if (history.length && now - history.at(-1).time > 1200) return;
      if (demo !== null || history.length || lastPush) frame = requestAnimationFrame(paint);
    }
    function wake() {
      if (frame || reduced.matches) return;
      time = (demo ?? performance.now()) - step;
      frame = requestAnimationFrame(paint);
    }
    function preview(delay) {
      if (scrollY || document.hidden || reduced.matches) return;
      reset();
      demo = performance.now() + delay;
      card.classList.add('playing');
      wake();
    }
    function track(event) {
      if (reduced.matches) return;
      const box = card.getBoundingClientRect();
      const x = (event.clientX - box.left - box.width / 2) * 240 / card.clientWidth;
      const y = (event.clientY - box.top - box.height / 2) * 240 / card.clientHeight;
      history.push({ x: 120 + x * cos - y * sin, y: 120 + x * sin + y * cos, time: performance.now() });
      wake();
    }
    function release() {
      const last = history.at(-1);
      if (!last || last.end) return;
      // Let the buffered path finish, including a tap shorter than one frame.
      history.push({ end: true, time: Math.max(performance.now(), last.time + step) });
      wake();
    }
    if (opening) intro.addEventListener('animationend', (event) => {
      if (event.animationName === 'leave') preview(400);
    });
    function interrupt() {
      if (demo === null) return;
      if (lastPush) cancelDemo();
      else reset();
    }
    for (const type of ['pointermove', 'pointerdown', 'wheel', 'keydown', 'scroll'])
      window.addEventListener(type, interrupt, { passive: true, capture: true });
    card.addEventListener('pointermove', (event) => {
      if (event.pointerType !== 'touch') track(event);
    });
    card.addEventListener('pointerleave', release);
    card.addEventListener('pointercancel', release);
    for (const type of ['touchstart', 'touchmove'])
      card.addEventListener(type, (event) => {
        if (event.touches.length === 1) track(event.touches[0]);
        else release();
      }, { passive: true });
    for (const type of ['touchend', 'touchcancel'])
      card.addEventListener(type, release, { passive: true });
    card.addEventListener('click', (event) => {
      if (!event.detail) preview(0);
    });
    card.disabled = reduced.matches;
    reduced.addEventListener('change', () => {
      card.disabled = reduced.matches;
      reset();
    });
    document.addEventListener('visibilitychange', reset);
    window.addEventListener('blur', reset);
  }
  one('#headshot').decode().then(portraitMotion).catch(() => {});

  const work = one('#work'),
    stage = one('.work-stage'),
    capsule = one('.capsule'),
    reel = one('.reel');
  const contact = one('#contact'),
    contactInner = one('.contact-inner'),
    chess = one('.chess');
  const expert = one('#expertise'),
    cards = many('.cards article');
  const controls = many('[data-step]'),
    count = one('#count');
  // One continuous document. Section positions and navigation targets share
  // the same distances, in viewport heights, including the final reel exit.
  const first = 1.13,
    gap = 0.6,
    exitTravel = 1.18,
    cardsOpen = 0.85,
    formOpen = 1.4;
  const hero = one('.hero'),
    title = one('.expert-stage h2'),
    cook = one('.cook');
  let frames = [],
    active = 0,
    raf = 0,
    h = 0;
  const grid = one('.cards');
  let workTime, cardTime, contactTime;
  let gridTravel = 0, photoRatio = 1, reelEdge = 1.15, capsuleScale = 9.1;
  let controlsTimer, selectPreview;
  reel.addEventListener('pointermove', (event) => {
    if (event.pointerType === 'touch') return;
    reel.classList.add('pointing');
    clearTimeout(controlsTimer);
    controlsTimer = setTimeout(() => reel.classList.remove('pointing'), 1250);
  });

  // Ease discrete wheel notches against real document scroll. Keep small
  // trackpad deltas, touch, zoom, nested scrollers and reduced motion native.
  let wheel = null;
  function releaseWheel() {
    wheel = null;
  }
  function onWheel(e) {
    const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? h : 1;
    if (
      reduced.matches || !e.cancelable || e.defaultPrevented || !e.deltaY ||
      e.ctrlKey || e.shiftKey || e.metaKey || e.altKey ||
      Math.abs(e.deltaX) > Math.abs(e.deltaY) || one('dialog[open]') ||
      e.target.closest?.('input, textarea, select, [contenteditable]')
    ) {
      releaseWheel();
      return;
    }
    const delta = e.deltaY * unit;
    if (!wheel && Math.abs(delta) < 40) return;
    const current = scrollY;
    const max = root.scrollHeight - root.clientHeight;
    if (!wheel || Math.abs(current - wheel.applied) > 1 || (wheel.target - current) * delta < 0) {
      wheel = { position: current, target: current, applied: current, time: performance.now() - 12 };
    }
    wheel.target = clamp(wheel.target + delta, 0, max);
    if (current === wheel.target) {
      releaseWheel();
      return;
    }
    e.preventDefault();
    repaint();
  }
  function advanceWheel(now) {
    if (Math.abs(scrollY - wheel.applied) > 1 || one('dialog[open]')) {
      releaseWheel();
      return;
    }
    const dt = clamp(now - wheel.time, 1, 80);
    wheel.time = now;
    wheel.position += (wheel.target - wheel.position) * (1 - Math.exp(-dt / 68));
    const finished = Math.abs(wheel.target - wheel.position) < 0.8;
    window.scrollTo({ top: finished ? wheel.target : wheel.position, behavior: 'instant' });
    wheel.applied = scrollY;
    if (finished) releaseWheel();
    else repaint();
  }
  window.addEventListener('wheel', onWheel, { passive: false });
  for (const event of ['keydown', 'pointerdown', 'touchstart', 'blur', 'pagehide'])
    window.addEventListener(event, releaseWheel, { passive: true, capture: true });

  function repaint() {
    if (!raf) raf = requestAnimationFrame(draw);
  }
  function drawWork(y, last) {
    // Hold the bottom of the name while the capsule expands around its centre.
    hero.style.transform = 'translateY(' + clamp(y, 0, 0.51) * 100 + 'svh)';
    const zoom = clamp((y - 0.07) / 0.36);
    capsule.style.transform = 'translate(-50%, -50%) scale(' + (1 + (capsuleScale - 1) * zoom * zoom) + ')';
    capsule.style.visibility = y > 0.44 ? 'hidden' : 'visible';
    capsule.firstElementChild.style.opacity = 1 - smooth((y + 0.06) / 0.16);
    const exit = y - first - last * gap;
    stage.style.setProperty('--wipe', (100 / 2.2 - 100 * smooth((exit - 0.62) / (exitTravel - 0.62))) + '%');
    reel.style.opacity = smooth((y - 0.414) / 0.025);
    reel.classList.toggle('ready', y > 0.44 && exit < 0.65);
    // A shorter phone frame has to travel farther to clear the mask.
    const p = y < first ? (y - first) * reelEdge / (first - 0.43)
      : exit > 0 ? last + exit * reelEdge / 0.69
      : (y - first) / gap;
    active = clamp(Math.round(p), 0, last);
    selectPreview?.(compact.matches ? frames[active] : null);
    const counter = String(active + 1).padStart(2, '0') + ' / ' + String(frames.length).padStart(2, '0');
    if (count.textContent !== counter) count.textContent = counter;
    controls[0].disabled = active === 0;
    controls[1].disabled = active === last;
    frames.forEach((frame, i) => {
      const delta = i - p;
      // The mask stays fixed. Only the slides move, so adjacent edges align.
      const visible = Math.abs(delta) < reelEdge + 0.35;
      frame.style.visibility = visible ? 'visible' : 'hidden';
      frame.style.transform = 'translate(-50%, ' + (clamp(delta, -3, 3) * 104.5 - 50) + '%)';
      // Phone screens show enough of the adjacent slide to tap its button.
      const inactive = compact.matches ? !visible : i !== active;
      if (frame.inert !== inactive) frame.inert = inactive;
    });
  }
  function drawCards(y) {
    title.style.transform = 'translateY(' + (-7 * (1 - smooth((y + 0.04) / 0.33))) + 'svh)';
    const travel = clamp(y - cardsOpen, 0, gridTravel);
    cards.forEach((el, i) => {
      const start = smooth((y + 0.22 - i * 0.135) / 0.36);
      const finish = smooth((y - gridTravel - 1.08 - i * 0.018) / 0.37);
      el.style.opacity = start * (1 - finish);
      el.style.transform = 'translateY(' + ((1 - start - finish) * 65 - travel * 100) + 'svh)';
      el.style.pointerEvents = start > 0.6 && finish < 0.4 ? 'auto' : 'none';
    });
  }
  function drawContact(y) {
    const grow = smooth((y + 0.47) / 0.52);
    const zoom = smooth((y - 0.63) / 0.45);
    const show = smooth((y - 1.04) / 0.32);
    const width = 10 + 41 * grow + 49 * zoom;
    // Keep the opening photo at 16:9 until it reaches the viewport edges.
    const fillStart = compact.matches ? 0.35 : 0.8;
    const fill = smooth((zoom - fillStart) / (1 - fillStart));
    const extra = Math.max(0, 1 - photoRatio) * 100 * fill;
    const height = Math.min(100, width * photoRatio + extra);
    chess.style.opacity = smooth((y + 0.43) / 0.33);
    chess.style.clipPath = 'inset(' + (100 - height) / 2 + '% ' + (100 - width) / 2 + '%)';
    const tall = compact.matches && portraitScreen.matches;
    const scale = tall ? width + fill * 10 : Math.max(width, height / (compact.matches ? photoRatio : 1));
    if (tall) {
      chess.style.setProperty('--room', smooth(zoom / fillStart));
      chess.style.setProperty('--feather', 22 * fill + '%');
    }
    chess.firstElementChild.style.transform = 'scale(' + (scale / 100) * (1 + show * 0.1) + ')';
    chess.firstElementChild.style.filter = 'blur(' + smooth((y - 0.93) / 0.24) * 7 + 'px)';
    chess.style.setProperty('--shade', show * 0.61);
    cook.style.opacity = smooth((y - 0.13) / 0.18) * (1 - smooth((y - 0.54) / 0.17));
    contactInner.style.opacity = show;
    contactInner.style.pointerEvents = show > 0.65 ? 'auto' : 'none';
    contactInner.style.transform = 'translateY(' + (1 - show) * 42 + 'svh)';
  }
  function draw(now) {
    raf = 0;
    if (reduced.matches || !h) return;
    if (wheel) advanceWheel(now);
    // Read all geometry before writing styles. Skip scenes at rest.
    const last = Math.max(0, frames.length - 1);
    const y = clamp(-work.getBoundingClientRect().top / h, -0.1, first + last * gap + exitTravel);
    const expY = clamp(-expert.getBoundingClientRect().top / h, -0.25, 1.55 + gridTravel);
    const endY = clamp(-contact.getBoundingClientRect().top / h, -0.5, formOpen);
    if (workTime !== y) drawWork(y, last);
    if (cardTime !== expY) drawCards(expY);
    if (contactTime !== endY) drawContact(endY);
    workTime = y;
    cardTime = expY;
    contactTime = endY;
  }
  let lastWidth = innerWidth, wasPortrait = portraitScreen.matches;
  function resize() {
    releaseWheel();
    // Retain the same scene if a phone is rotated mid-swipe. Browser bars
    // and the soft keyboard can change height without a physical rotation.
    const rotated = compact.matches && wasPortrait !== portraitScreen.matches && lastWidth !== innerWidth;
    lastWidth = innerWidth;
    wasPortrait = portraitScreen.matches;
    const previous = rotated && !one('dialog[open]') && !contactInner.contains(document.activeElement)
      ? [[work, workTime, first + (frames.length - 1) * gap + exitTravel],
         [expert, cardTime, 1.55 + gridTravel], [contact, contactTime, formOpen]]
          .find(([, time, end]) => time >= 0 && time < end)
      : null;
    workTime = cardTime = contactTime = undefined;
    // Use the stable small viewport for travel, even as browser bars retract.
    h = hero.offsetHeight;
    if (reduced.matches) {
      reel.classList.remove('ready');
      expert.style.removeProperty('--extra-travel');
      [
        hero, stage, capsule, capsule.firstElementChild, reel, ...frames, title,
        ...cards, chess, chess.firstElementChild, cook, contactInner,
      ].forEach((el) => {
        el.removeAttribute('style');
        el.inert = false;
      });
    } else {
      const frameHeight = frames[0]?.offsetHeight || h * 0.72;
      reelEdge = (stage.offsetHeight / frameHeight + 1) / (2 * 1.045);
      capsuleScale = Math.max(innerWidth / capsule.offsetWidth, 1.35 * stage.offsetHeight / capsule.offsetHeight) + 0.2;
      photoRatio = chess.offsetWidth * 9 / (chess.offsetHeight * 16);
      gridTravel = Math.max(0, (grid.offsetTop + grid.offsetHeight + 18 - h) / h);
      expert.style.setProperty('--extra-travel', gridTravel * h + 'px');
      if (previous) {
        const [section, time] = previous;
        const top = section.getBoundingClientRect().top + scrollY + time * h;
        window.scrollTo({ top, behavior: 'instant' });
      }
    }
    repaint();
  }
  window.profileReady
    .then((data) => {
      selectPreview = window.work.gallery(data.projects);
      frames = many('.frame');
      const travel = first + Math.max(0, frames.length - 1) * gap + exitTravel;
      work.style.setProperty('--work-height', (1 + travel) * 100 + 'svh');
      resize();
    })
    .catch(() => {
      one('#frames').innerHTML =
        '<a class="fallback" href="https://github.com/aniketsidhu123">Browse my projects on GitHub ↗</a>';
    });
  const scrollToPart = (section, offset = 0, instant = false) => {
    releaseWheel();
    const top = section === hero
      ? 0
      : section.getBoundingClientRect().top + scrollY + (reduced.matches ? 0 : offset * h);
    window.scrollTo({ top, behavior: reduced.matches || instant ? 'instant' : 'smooth' });
  };
  const destinations = { home: 0, work: first, about: 0, expertise: cardsOpen, contact: formOpen };
  function jump(hash, instant) {
    const id = hash.slice(1);
    if (!Object.hasOwn(destinations, id)) return;
    const target = document.getElementById(id);
    target.tabIndex = -1;
    target.focus({ preventScroll: true });
    scrollToPart(target, destinations[id], instant);
  }
  function stepProject(step, keyboard) {
    const index = active + step;
    if (!frames[index]) return;
    scrollToPart(work, first + index * gap, keyboard);
    // For a keyboard step, let the scroll handler release inert before
    // moving focus. Otherwise Tab could skip past the newly selected project.
    if (keyboard) {
      repaint();
      requestAnimationFrame(() => {
        if (active === index) frames[index].querySelector('button').focus({ preventScroll: true });
      });
    }
  }
  work.addEventListener('keydown', (e) => {
    if (reduced.matches || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key];
    if (!step || !frames[active + step]) return;
    e.preventDefault();
    stepProject(step, true);
  });
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (a && Object.hasOwn(destinations, a.hash.slice(1))) {
      e.preventDefault();
      if (location.hash !== a.hash) history.pushState(null, '', a.hash);
      jump(a.hash, false);
    }
    const button = e.target.closest('[data-step]');
    if (button) stepProject(Number(button.dataset.step), e.detail === 0);
  });
  addEventListener('hashchange', () => jump(location.hash, true));
  if (location.hash) addEventListener('load', () => jump(location.hash, true), { once: true });
  document.addEventListener('focusin', (e) => {
    if (reduced.matches || !e.target.matches(':focus-visible')) return;
    if (e.target.closest('.frame, .reel-controls, .exit') && !reel.classList.contains('ready'))
      scrollToPart(work, first, true);
    // Native focus scrolling can happen before the next animation frame.
    // Check the track position, since opacity may still be from the last frame.
    const card = e.target.closest('.cards article');
    if (card) {
      const box = e.target.getBoundingClientRect();
      if (box.top < 0 || box.bottom > innerHeight || Number(card.style.opacity) < 0.6)
        scrollToPart(expert, cardsOpen + (card.offsetTop > 0 ? gridTravel : 0), true);
    }
    if (contactInner.contains(e.target) && -contact.getBoundingClientRect().top / h < 1.24)
      scrollToPart(contact, formOpen, true);
  });
  const reveals = new IntersectionObserver(
    (entries) => {
      for (const item of entries)
        if (item.isIntersecting) {
          item.target.classList.remove('pending');
          reveals.unobserve(item.target);
        }
    },
    { threshold: 0.1 }
  );
  many('.statement>div,.ambassador>div,.signature').forEach((el) => {
    if (!reduced.matches) {
      el.classList.add('pending');
      reveals.observe(el);
    }
  });
  reduced.addEventListener('change', resize);
  compact.addEventListener('change', resize);
  // Font wrapping and form status messages can change height after load.
  const sizes = new ResizeObserver(resize);
  for (const el of [grid, stage, chess]) sizes.observe(el);
  addEventListener('resize', resize);
  addEventListener('scroll', repaint, { passive: true });
  resize();
})();

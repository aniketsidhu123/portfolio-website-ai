/* Local previews. Only the active artwork gets an animation frame. */
(() => {
  'use strict';
  const tau = Math.PI * 2;
  const demos = {
    teach: 'Concept animation',
    palm: 'Workbench recording · Pointer input',
    flow: 'Simulation illustration',
    risk: 'Team project · Concept animation',
    exo: 'Artist’s illustration',
    trace: 'Process illustration',
    sat: 'Orbital illustration',
    code: 'Credit model · Evaluation charts',
  };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const earth = new Image();
  function fill(ctx, color, x = 0, y = 0, w = 1200, h = 675) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, w, h);
  }
  function dot(c, x, y, r, color) {
    c.beginPath();
    c.arc(x, y, r, 0, tau);
    c.fillStyle = color;
    c.fill();
  }
  function line(c, points, color, width = 1) {
    c.beginPath();
    points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  function label(c, str, x, y, size, color, weight = 600) {
    c.font = weight + ' ' + size + 'px Tight, Arial, sans-serif';
    c.textAlign = 'center';
    c.fillStyle = color;
    c.fillText(str, x, y);
  }
  function wash(c, a, b) {
    const g = c.createRadialGradient(600, 320, 50, 600, 320, 735);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    fill(c, g);
  }
  function teach(c, t) {
    wash(c, '#9180ff', '#33209b');
    c.save();
    c.translate(600, 260 + 9 * Math.sin(t * 2));
    c.rotate(0.12 * Math.cos(t));
    for (let i = 0; i < 12; i++) {
      c.rotate(tau / 12);
      c.beginPath();
      c.roundRect(-24, 0, 48, 139 + 7 * Math.sin(t * 2 + i), 24);
      c.fillStyle = '#ffdf65';
      c.fill();
    }
    dot(c, 0, 0, 83, '#ffdf65');
    for (const x of [-24, 24]) {
      c.save();
      c.translate(x + 7 * Math.sin(t * 2), -6);
      c.scale(1, Math.max(0.06, Math.min(1, Math.abs(Math.cos(t * 1.2)) * 10)));
      dot(c, 0, 0, 11, '#241b50');
      c.restore();
    }
    c.beginPath();
    c.arc(0, 11, 21, 0.15, Math.PI - 0.15);
    c.lineWidth = 6;
    c.strokeStyle = '#241b50';
    c.stroke();
    c.restore();
    const phrase = t % 9 < 4.5 ? 'Plants eat sunlight.' : 'How do they turn light into food?';
    const n = Math.min(phrase.length, Math.floor((t % 4.5) * 23) + 1);
    c.beginPath();
    c.roundRect(330, 422, 540, 62, 31);
    c.fillStyle = '#fff9e9';
    c.fill();
    label(c, phrase.slice(0, n), 600, 463, 28, '#241b50');
    for (let i = 0; i < 7; i++) {
      const a = t * 0.11 + i * 0.93;
      dot(c, 600 + 450 * Math.cos(a), 305 + 221 * Math.sin(a), 5 + (i % 4), '#fff9e9aa');
    }
  }
  function flow(c, t) {
    wash(c, '#122b40', '#050f17');
    for (let i = 0; i < 1200; i += 30)
      line(
        c,
        [
          [i, 0],
          [i, 675],
        ],
        '#a9dcff16'
      );
    for (let i = 0; i < 675; i += 30)
      line(
        c,
        [
          [0, i],
          [1200, i],
        ],
        '#a9dcff16'
      );
    for (let i = 0; i < 540; i++) {
      const x = ((i * 233 + 85 * t) % 1240) - 20,
        spread = Math.sin(i * 33.7) * Math.cos(i * 1.28);
      const j = Math.exp(-(((x - 600) / 190) ** 2));
      const reroute = Math.max(0, Math.sin(t * 0.76)) * Math.min(1, j * 2);
      const y =
        310 +
        spread * (258 - 228 * j) +
        Math.sin(x * 0.014 + 4 * i + t) * 11 -
        (i % 3 === 0 ? 200 * reroute : 0);
      dot(c, x, y, 2.1 + 2 * j, j > 0.84 && y > 240 ? '#ff7649' : j > 0.59 ? '#f9cb6d' : '#58e2e3');
    }
    for (const y of [-1, 1])
      line(
        c,
        [
          [0, 310 + y * 295],
          [260, 310 + y * 295],
          [556, 310 + y * 76],
          [644, 310 + y * 76],
          [940, 310 + y * 295],
          [1200, 310 + y * 295],
        ],
        '#87d5ee99',
        2
      );
  }
  function risk(c, t) {
    wash(c, '#261720', '#07080e');
    c.save();
    c.translate(600, 300);
    c.rotate(-0.25);
    for (let x = -720; x < 720; x += 9) {
      const a = x / 84 + t * 1.6,
        y = 140 * Math.sin(a),
        z = Math.cos(a);
      line(
        c,
        [
          [x, y],
          [x, -y],
        ],
        '#f6897644',
        1.5
      );
      dot(c, x, y, 5 + z * 2, '#ff684a');
      dot(c, x, -y, 5 - z * 2, '#99adff');
    }
    c.restore();
    label(c, 'FRAUD    /    REPAYMENT', 600, 320, 24, 'white', 700);
  }
  function exo(c, t) {
    c.clearRect(0, 0, 1200, 675);
    c.save();
    c.translate(600, 337);
    c.rotate(-0.33);
    for (let i = 0; i < 3; i++) {
      const r = 443 + i * 32,
        b = 102 + i * 21,
        a = t * 0.4 + i * 2;
      c.beginPath();
      c.ellipse(0, 0, r, b, 0, 0, Math.PI);
      c.strokeStyle = '#ffe7b578';
      c.lineWidth = 1.5;
      c.stroke();
      if (Math.sin(a) > 0) dot(c, Math.cos(a) * r, Math.sin(a) * b, 6, '#ffe7b5');
    }
    c.restore();
  }
  function trace(c, t) {
    wash(c, '#fae3ba', '#f27532');
    // A loose group of articles resolves into individual rows in a dataset.
    const phase = t % 6;
    for (let i = 0; i < 3; i++) {
      c.save();
      c.translate(263 + i * 37, 303 + Math.sin(t + i) * 7);
      c.rotate((i - 1) * 0.16);
      fill(c, '#7c421326', -109, -140, 227, 280);
      fill(c, '#fff7eb', -113, -146, 226, 280);
      fill(c, '#32221e', -92, -124, 122, 12);
      fill(c, '#fdb982', -92, -92, 184, 80);
      for (let j = 0; j < 6; j++) fill(c, '#452a2590', -92, 10 + j * 16, 182 - (j % 3) * 24, 5);
      c.restore();
    }
    line(
      c,
      [
        [472, 298],
        [663, 298],
      ],
      '#fff7eb',
      2
    );
    fill(c, '#241917', 686, 146, 339, 300);
    label(c, 'DATASET', 757, 184, 18, '#fff8ee');
    for (let i = 0; i < 6; i++) {
      const f = Math.max(0, Math.min(1, (phase - i * 0.55) / 1.35));
      const p = f * f * (3 - 2 * f);
      const x = 337 + 373 * p,
        y = 298 + (215 + 37 * i - 298) * p;
      c.save();
      c.globalAlpha = Math.min(1, f * 8, (6 - phase) * 3);
      if (p < 1) fill(c, '#fffaf1', x - 8, y - 12, 302 * p + 16, 30);
      for (let j = 0; j < 3; j++)
        fill(
          c,
          j === 0 ? '#ff7941' : p === 1 ? '#fff7eb' : '#241917',
          x + p * 102 * j,
          y,
          6 + p * (60 + 15 * Math.cos(i + j)),
          7
        );
      c.restore();
    }
    dot(c, 578, 298, 37, '#ff5d21');
    label(c, '↗', 578, 310, 34, 'white');
  }
  function sat(c, t) {
    fill(c, '#040811');
    for (let i = 0; i < 380; i++)
      dot(c, (i * 283) % 1200, (i * 197) % 675, 0.75 + (i % 4) * 0.2, '#bdcdea99');
    if (!earth.naturalWidth) return;
    // Map longitude strips onto a sphere, then add a shaded night side.
    c.save();
    c.translate(600, 338);
    c.rotate(-0.32);
    const radius = 272,
      d = radius * 2;
    c.shadowColor = '#54bcff';
    c.shadowBlur = 34;
    dot(c, 0, 0, radius, '#61c6ff');
    c.shadowBlur = 0;
    c.clip();
    for (let x = -radius; x < radius; x += 2) {
      const u = (Math.asin(x / radius) / tau + 0.72 + t * 0.019) % 1;
      const height = d * Math.sqrt(1 - (x / radius) ** 2);
      c.drawImage(earth, u * earth.width, 0, 3, earth.height, x, -height / 2, 2.3, height);
    }
    const g = c.createRadialGradient(-170, -170, 40, -90, -100, 390);
    g.addColorStop(0, '#77bfff20');
    g.addColorStop(0.55, '#02113442');
    g.addColorStop(0.85, '#000516ee');
    g.addColorStop(1, '#00020c');
    fill(c, g, -radius, -radius, d, d);
    const scan = ((t * 90) % d) - radius;
    fill(c, '#e4fcffbc', scan, -radius, 2, d);
    c.restore();
  }
  const animators = { teach, flow, risk, exo, trace, sat };
  function preview(id, detail = false) {
    const art = document.createElement('div');
    art.className = 'art ' + id;
    if (id === 'palm') {
      art.innerHTML =
        '<img loading="lazy" src="assets/workbench.jpg" alt="Palmivo workbench"><video muted playsinline loop preload="none" poster="assets/workbench.jpg" aria-label="Palmivo pointer demo" src="assets/palmivo.webm"></video>';
      const video = art.querySelector('video');
      video.controls = detail;
      video.muted = true;
      video.addEventListener('error', () => {
        video.hidden = true;
      });
      art.play = () => {
        if (!motion.matches) video.play().catch(() => {});
      };
      art.stop = () => video.pause();
    } else if (id === 'code') {
      art.innerHTML =
        '<div class="charts"><img loading="lazy" src="assets/roc.png" alt="Credit scoring ROC curve"><img loading="lazy" src="assets/features.png" alt="Feature importance chart"></div>';
    } else {
      const canvas = document.createElement('canvas');
      canvas.width = 1200;
      canvas.height = 675;
      canvas.setAttribute('aria-hidden', 'true');
      art.append(canvas);
      const c = canvas.getContext('2d');
      let raf = 0,
        last = 0,
        painted = false;
      art.still = () => {
        if (!c || painted) return;
        painted = true;
        animators[id](c, 2);
        if (id === 'sat' && !earth.naturalWidth) {
          if (!earth.src) earth.src = 'assets/earth.jpg';
          earth
            .decode()
            .then(() => {
              if (!raf) sat(c, 2);
            })
            .catch(() => {});
        }
      };
      const draw = (time) => {
        if (time - last > 31) {
          animators[id](c, time / 1000);
          last = time;
        }
        raf = motion.matches ? 0 : requestAnimationFrame(draw);
      };
      art.play = () => {
        if (raf || !c) return;
        art.still();
        if (!motion.matches) raf = requestAnimationFrame(draw);
      };
      art.stop = () => {
        cancelAnimationFrame(raf);
        raf = 0;
      };
    }
    return art;
  }
  function gallery(projects) {
    const frames = document.querySelector('#frames');
    for (const p of projects) {
      const item = document.createElement('article');
      item.className = 'frame';
      item.innerHTML =
        '<small>' +
        demos[p.id] +
        '</small><div class="frame-meta"><h3>' +
        p.title +
        '</h3><button data-project="' +
        p.id +
        '" aria-label="View project: ' +
        p.title +
        '">View Project ↗</button></div>';
      item.prepend(preview(p.id));
      frames.append(item);
    }
    // Peeking frames only need a still. Pause the underlying gallery while a
    // dialog is open, including when the same video is playing in detail.
    const visible = new Set();
    let current = null;
    function updatePlayback() {
      const paused = document.hidden || motion.matches || !!document.querySelector('dialog[open]');
      for (const frame of frames.children) {
        const playing = !paused && visible.has(frame) && (!current || current === frame);
        if (frame.classList.contains('active') === playing) continue;
        frame.classList.toggle('active', playing);
        const art = frame.firstElementChild;
        if (playing) art.play?.();
        else art.stop?.();
      }
    }
    const watch = new IntersectionObserver(
      (changes) => {
        for (const { target, isIntersecting, intersectionRatio } of changes) {
          if (isIntersecting) target.firstElementChild.still?.();
          if (intersectionRatio >= 0.32) visible.add(target);
          else visible.delete(target);
        }
        updatePlayback();
      },
      { threshold: [0, 0.32] }
    );
    for (const frame of frames.children) watch.observe(frame);
    const dialogs = new MutationObserver(updatePlayback);
    for (const dialog of document.querySelectorAll('dialog'))
      dialogs.observe(dialog, { attributeFilter: ['open'] });
    motion.addEventListener('change', updatePlayback);
    document.addEventListener('visibilitychange', updatePlayback);
    // Up to three previews fit on a phone. Keep their buttons available
    // while reserving playback for the centred project.
    return (frame) => {
      if (frame === current) return;
      current = frame;
      updatePlayback();
    };
  }
  window.work = { preview, gallery, demos };
})();

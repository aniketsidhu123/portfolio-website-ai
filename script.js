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
  const simple = matchMedia(
    '(max-width:760px),(pointer:coarse),(max-height:540px),(prefers-reduced-motion:reduce)'
  );
  const intro = one('#intro');
  const opening = root.classList.contains('opening');
  let preview = opening && !simple.matches;
  function enter(event) {
    if (event) preview = false;
    if (!root.classList.contains('opening')) return;
    root.classList.remove('opening');
    try {
      sessionStorage.setItem('seen-eyes', '1');
    } catch {}
    loadPortrait();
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

  // Refract only the pixels inside the tilted portrait. The actual image remains
  // underneath for browsers without WebGL and when the lens settles.
  function portrait() {
    const card = one('.portrait'),
      img = one('#headshot'),
      canvas = one('.portrait canvas');
    if (reduced.matches || matchMedia('(hover:none)').matches) return;
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false });
    if (!gl) return;
    const program = gl.createProgram();
    function shader(kind, source) {
      const s = gl.createShader(kind);
      gl.shaderSource(s, source);
      gl.compileShader(s);
      gl.attachShader(program, s);
    }
    shader(
      gl.VERTEX_SHADER,
      `attribute vec2 position;
      varying vec2 st;
      void main(){gl_Position=vec4(position,0.,1.);st=vec2(.5+.5*position.x,.5-.5*position.y);}`
    );
    shader(
      gl.FRAGMENT_SHADER,
      `precision mediump float;
      uniform sampler2D photo;
      uniform vec4 trail[7];
      uniform float crop;
      varying vec2 st;
      void main(){
        vec2 p=st;
        float light=0.;
        for(int i=0;i<7;i++){
          vec2 v=st-trail[i].xy;
          vec2 drag=trail[i].zw;
          float speed=length(drag);
          float r=length(v);
          float lens=1.-smoothstep(.045,.225,r);
          float rim=1.-smoothstep(0.,.025,abs(r-.17));
          vec2 curl=vec2(-v.y,v.x);
          p-=lens*(drag*.108+speed*(.32*v+.28*curl));
          light+=speed*rim*dot(v,vec2(-.55,-.85));
        }
        p=clamp(p,0.,1.);
        vec4 c=texture2D(photo,vec2(p.x,.45*(1.-crop)+p.y*crop));
        gl_FragColor=vec4(c.rgb+light,1.);
      }`
    );
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
    gl.useProgram(program);
    const position = gl.getAttribLocation(program, 'position');
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(position);
    gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
    gl.uniform1f(gl.getUniformLocation(program, 'crop'), img.naturalWidth / img.naturalHeight);
    const trail = gl.getUniformLocation(program, 'trail[0]');
    const data = new Float32Array(7 * 4);
    const marks = [];
    // One short pass follows the pointer in the recording. A real pointer
    // takes over immediately and a skipped intro never starts the pass.
    const path = [
      [0, 0, 0.6],
      [210, 0.35, 0.6],
      [540, 0.63, 0.43],
      [870, 0.53, 0.27],
      [1200, 0.54, 0.7],
      [1400, 0.27, 0.94],
    ];
    const start = performance.now() + 850;
    let raf = 0;
    function add(x, y, now) {
      // Retain one sample per 100ms plus a live tip, independent of refresh rate.
      if (marks.length > 1 && now - marks[1].time < 100) marks.shift();
      const prev = marks[0];
      const dx = x - (prev?.x ?? x);
      const dy = y - (prev?.y ?? y);
      const scale = Math.max(0.12, Math.hypot(dx, dy));
      const active = prev && now - prev.time < 200;
      marks.unshift({ x, y, time: now, dx: active ? dx / scale : 0, dy: active ? dy / scale : 0 });
      if (marks.length > 7) marks.pop();
    }
    function paint(now) {
      const elapsed = now - start;
      if (scrollY > 100 || simple.matches || elapsed > path.at(-1)[0]) preview = false;
      if (preview) {
        const i = Math.max(1, path.findIndex(([t]) => t >= elapsed));
        const [t, x, y] = path[i - 1];
        const [end, u, v] = path[i];
        const p = clamp((elapsed - t) / (end - t));
        add(x + p * (u - x), y + p * (v - y), now);
      }
      if (!marks.length || now - marks[0].time > 720 || reduced.matches || gl.isContextLost()) {
        canvas.style.display = 'none';
        raf = 0;
        return;
      }
      const size = Math.min(960, Math.round(card.offsetWidth * devicePixelRatio));
      if (canvas.width !== size) {
        canvas.width = canvas.height = size;
        gl.viewport(0, 0, size, size);
      }
      canvas.style.display = 'block';
      marks.forEach((m, i) => {
        const fade = (1 - clamp((now - m.time) / 720)) ** 2;
        data.set([m.x, m.y, m.dx * fade, m.dy * fade], i * 4);
      });
      gl.uniform4fv(trail, data);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      raf = requestAnimationFrame(paint);
    }
    const move = (e) => {
      if (reduced.matches || e.pointerType === 'touch') return;
      preview = false;
      // The image fills the rotated square. Local coordinates already undo
      // its tilt, unlike coordinates relative to the axis-aligned screen box.
      add(e.offsetX / card.clientWidth, e.offsetY / card.clientHeight, performance.now());
      if (!raf) raf = requestAnimationFrame(paint);
    };
    card.addEventListener('pointermove', move);
    card.addEventListener('pointerdown', move);
    if (preview)
      setTimeout(() => {
        if (preview && !raf) raf = requestAnimationFrame(paint);
      }, 850);
  }
  // Keep shader compilation out of the eye animation's first frames.
  function loadPortrait() {
    if (!preview) {
      // Skipping with the wheel should never wait for WebGL to initialize.
      one('.portrait').addEventListener('pointermove', prepareLens, { once: true });
      return;
    }
    prepareLens();
  }
  function prepareLens() {
    one('#headshot')
      .decode()
      .then(portrait)
      .catch(() => {});
  }
  if (!opening) loadPortrait();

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
  let workTime, cardTime, contactTime;
  let controlsTimer;
  reel.addEventListener('pointermove', () => {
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
      simple.matches || !e.cancelable || e.defaultPrevented || !e.deltaY ||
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
    capsule.style.transform = 'translate(-50%, -50%) scale(' + (1 + 8.1 * zoom * zoom) + ')';
    capsule.style.visibility = y > 0.44 ? 'hidden' : 'visible';
    capsule.firstElementChild.style.opacity = 1 - smooth((y + 0.06) / 0.16);
    const exit = y - first - last * gap;
    stage.style.setProperty('--wipe', (100 - 220 * smooth((exit - 0.62) / (exitTravel - 0.62))) + 'svh');
    reel.style.opacity = smooth((y - 0.414) / 0.025);
    reel.classList.toggle('ready', y > 0.44 && exit < 0.65);
    const p = (y - first) / gap;
    active = clamp(Math.round(p), 0, last);
    const counter = String(active + 1).padStart(2, '0') + ' / ' + String(frames.length).padStart(2, '0');
    if (count.textContent !== counter) count.textContent = counter;
    controls[0].disabled = active === 0;
    controls[1].disabled = active === last;
    frames.forEach((frame, i) => {
      const delta = i - p;
      // The mask stays fixed. Only the slides move, so adjacent edges align.
      const visible = Math.abs(delta) < 1.7;
      frame.style.visibility = visible ? 'visible' : 'hidden';
      frame.style.transform = 'translate(-50%, ' + (clamp(delta, -2, 2) * 104.5 - 50) + '%)';
      const inactive = i !== active;
      if (frame.inert !== inactive) frame.inert = inactive;
    });
  }
  function drawCards(y) {
    title.style.transform = 'translateY(' + (-7 * (1 - smooth((y + 0.04) / 0.33))) + 'svh)';
    cards.forEach((el, i) => {
      const start = smooth((y + 0.22 - i * 0.135) / 0.36);
      const finish = smooth((y - 1.08 - i * 0.018) / 0.37);
      el.style.opacity = start * (1 - finish);
      el.style.transform = 'translateY(' + (1 - start - finish) * 65 + 'svh)';
      el.style.pointerEvents = start > 0.6 && finish < 0.4 ? 'auto' : 'none';
    });
  }
  function drawContact(y) {
    const grow = smooth((y + 0.47) / 0.52);
    const zoom = smooth((y - 0.63) / 0.45);
    const show = smooth((y - 1.04) / 0.32);
    const width = 10 + 41 * grow + 49 * zoom;
    // Keep the opening photo at 16:9 until it reaches the viewport edges.
    const ratio = (innerWidth * 9) / (h * 16);
    const extra = Math.max(0, 1 - ratio) * 100 * smooth((zoom - 0.8) / 0.2);
    const height = Math.min(100, width * ratio + extra);
    chess.style.opacity = smooth((y + 0.43) / 0.33);
    chess.style.clipPath = 'inset(' + (100 - height) / 2 + '% ' + (100 - width) / 2 + '%)';
    chess.firstElementChild.style.transform =
      'scale(' + (Math.max(width, height) / 100) * (1 + show * 0.1) + ')';
    chess.firstElementChild.style.filter = 'blur(' + smooth((y - 0.93) / 0.24) * 7 + 'px)';
    chess.style.setProperty('--shade', show * 0.61);
    cook.style.opacity = smooth((y - 0.13) / 0.18) * (1 - smooth((y - 0.54) / 0.17));
    contactInner.style.opacity = show;
    contactInner.style.pointerEvents = show > 0.65 ? 'auto' : 'none';
    contactInner.style.transform = 'translateY(' + (1 - show) * 42 + 'svh)';
  }
  function draw(now) {
    raf = 0;
    if (simple.matches || !h) return;
    if (wheel) advanceWheel(now);
    // Read all geometry before writing styles. Skip scenes at rest.
    const last = Math.max(0, frames.length - 1);
    const y = clamp(-work.getBoundingClientRect().top / h, -0.1, first + last * gap + exitTravel);
    const expY = clamp(-expert.getBoundingClientRect().top / h, -0.25, 1.55);
    const endY = clamp(-contact.getBoundingClientRect().top / h, -0.5, formOpen);
    if (workTime !== y) drawWork(y, last);
    if (cardTime !== expY) drawCards(expY);
    if (contactTime !== endY) drawContact(endY);
    workTime = y;
    cardTime = expY;
    contactTime = endY;
  }
  function resize() {
    releaseWheel();
    workTime = cardTime = contactTime = undefined;
    h = stage.offsetHeight;
    reel.classList.remove('ready');
    if (simple.matches) {
      [
        hero, stage, capsule, capsule.firstElementChild, reel, ...frames, title,
        ...cards, chess, chess.firstElementChild, cook, contactInner,
      ].forEach((el) => {
        el.removeAttribute('style');
        el.inert = false;
      });
    }
    repaint();
  }
  window.profileReady
    .then((data) => {
      window.work.gallery(data.projects);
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
      : section.getBoundingClientRect().top + scrollY + (simple.matches ? 0 : offset * h);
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
    if (simple.matches || e.altKey || e.ctrlKey || e.metaKey || e.shiftKey) return;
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
    if (simple.matches || !e.target.matches(':focus-visible')) return;
    if (e.target.closest('.frame, .reel-controls, .exit') && !reel.classList.contains('ready'))
      scrollToPart(work, first, true);
    // Native focus scrolling can happen before the next animation frame.
    // Check the track position, since opacity may still be from the last frame.
    const card = e.target.closest('.cards article');
    if (card) {
      const box = e.target.getBoundingClientRect();
      if (box.top < 0 || box.bottom > innerHeight || Number(card.style.opacity) < 0.6)
        scrollToPart(expert, cardsOpen, true);
    }
    if (contactInner.contains(e.target) && -contact.getBoundingClientRect().top / h < 1.35)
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
  simple.addEventListener('change', resize);
  addEventListener('resize', resize);
  addEventListener('scroll', repaint, { passive: true });
  resize();
})();

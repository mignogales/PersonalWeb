// The sign-in forms and reduced-motion views use the CSS sky alone.
(() => {
  const root = document.documentElement;
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const canvas = document.createElement('canvas');
  canvas.className = 'project-stars';
  canvas.setAttribute('aria-hidden', 'true');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const accents = ['#ffee00', '#fcc2cf', '#ff00ff', '#00e1ff'];
  let stars = [];
  let frame, lastFrame = 0;
  let pointer;

  function resize() {
    if (canvas.width === innerWidth && canvas.height === innerHeight && stars.length) return;
    // One canvas pixel per CSS pixel, including on high-density phones.
    canvas.width = innerWidth;
    canvas.height = innerHeight;
    const count = Math.min(640, Math.max(110, Math.round(innerWidth * innerHeight * .00036)));
    stars = Array.from({ length: count }, () => {
      const size = Math.random();
      return {
        x: Math.floor(Math.random() * innerWidth),
        y: Math.floor(Math.random() * innerHeight),
        depth: .18 + Math.random() * .82,
        radius: size < .035 ? 5 : size < .195 ? 3 : 1,
        color: Math.random() < .1 ? accents[Math.floor(Math.random() * accents.length)] : '#eaf6ff',
        phase: Math.random() * 2 * Math.PI,
        speed: .0011 + Math.random() * .0019
      };
    });
  }

  function draw(time) {
    frame = requestAnimationFrame(draw);
    if (time - lastFrame < 1000 / 30 - 1) return;
    lastFrame = time;
    const { width, height } = canvas;
    const range = Math.min(153, Math.max(86, Math.min(width, height) * .16));
    const strength = pointer ? Math.max(0, 1 - (time - pointer.until) / 800) : 0;
    const offset = scrollY * .12;
    ctx.clearRect(0, 0, width, height);
    for (const star of stars) {
      const { x, radius, color } = star;
      const y = Math.floor(((star.y - offset * star.depth) % height + height) % height);
      const pulse = .5 + .5 * Math.sin(star.phase + time * star.speed);
      let hover = 0;
      if (strength && Math.abs(x - pointer.x) < range && Math.abs(y - pointer.y) < range) {
        const proximity = Math.max(0, 1 - Math.hypot(x - pointer.x, y - pointer.y) / range);
        hover = proximity * proximity * (3 - 2 * proximity) * Math.min(1, strength);
      }
      const glow = Math.min(1, hover + (radius > 1 ? pulse ** 4 * .45 : 0));
      if (glow > .03) {
        const r = Math.round(7 + 22 * glow);
        const halo = ctx.createRadialGradient(x, y, 0, x, y, r);
        halo.addColorStop(0, color);
        halo.addColorStop(1, color + '00');
        ctx.fillStyle = halo;
        ctx.globalAlpha = glow * .32;
        ctx.fillRect(x - r, y - r, r * 2, r * 2);
      }
      ctx.fillStyle = color;
      ctx.globalAlpha = Math.min(1, .22 + pulse * .72 + hover);
      const arm = radius + Math.round(hover * 3);
      const core = (radius === 5 ? 2 : 1) + Math.round(hover * 2);
      ctx.fillRect(x - arm, y, arm * 2 + 1, core);
      ctx.fillRect(x, y - arm, core, arm * 2 + 1);
    }
  }

  function point(event) {
    if (!canvas.isConnected) return;
    pointer = { x: event.clientX, y: event.clientY, until: event.pointerType === 'mouse' ? Infinity : performance.now() };
  }
  function release() {
    if (pointer) pointer.until = performance.now();
  }
  function sync() {
    cancelAnimationFrame(frame);
    pointer = null;
    if (!motion.matches || root.dataset.theme !== 'dark') {
      canvas.remove();
      document.body.classList.remove('has-stars');
      return;
    }
    if (document.hidden) return;
    if (!canvas.isConnected) document.body.prepend(canvas);
    resize();
    lastFrame = -Infinity;
    draw(performance.now());
    document.body.classList.add('has-stars');
  }
  window.addEventListener('pointermove', point, { passive: true });
  window.addEventListener('pointerdown', point, { passive: true });
  document.documentElement.addEventListener('pointerleave', release);
  window.addEventListener('blur', release);
  window.addEventListener('resize', () => { if (canvas.isConnected) resize(); });
  window.addEventListener('app-theme-change', sync);
  document.addEventListener('visibilitychange', sync);
  motion.addEventListener('change', sync);
  sync();
})();

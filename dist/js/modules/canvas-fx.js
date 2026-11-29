/**
 * High-DPI dual-canvas ambient ember & card-reveal particle engine.
 * Renders background floating embers on `bgCanvas` and foreground burst rings,
 * sparks, and tumbling gold-leaf confetti on `fxCanvas`.
 */
export function createCanvasFx(bgCanvas, fxCanvas) {
  const bgCtx = bgCanvas.getContext('2d');
  const fxCtx = fxCanvas.getContext('2d');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let width = 0;
  let height = 0;
  let dpr = 1;
  let rafId = 0;
  let paused = false;
  let pointer = { x: -9999, y: -9999, active: false };

  const embers = [];
  const sparks = [];
  const foils = [];
  const rings = [];

  function syncCanvasSize(canvas, ctx) {
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    syncCanvasSize(bgCanvas, bgCtx);
    syncCanvasSize(fxCanvas, fxCtx);
  }

  function initEmbers() {
    embers.length = 0;
    const count = reducedMotion ? 20 : 54;
    for (let i = 0; i < count; i += 1) {
      const isCrimson = i % 5 === 0;
      embers.push({
        x: Math.random() * width,
        y: Math.random() * height,
        r: 0.7 + Math.random() * 1.9,
        vx: (Math.random() - 0.5) * 0.22,
        vy: -(0.12 + Math.random() * 0.34),
        phase: Math.random() * Math.PI * 2,
        baseAlpha: 0.16 + Math.random() * 0.34,
        color: isCrimson ? '196, 40, 40' : '232, 195, 107',
      });
    }
  }

  function stepBackground(now) {
    bgCtx.clearRect(0, 0, width, height);

    for (let i = 0; i < embers.length; i += 1) {
      const p = embers[i];
      if (!reducedMotion) {
        p.x += p.vx + Math.sin(now * 0.0008 + p.phase) * 0.12;
        p.y += p.vy;

        if (pointer.active) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const distSq = dx * dx + dy * dy;
          if (distSq > 1 && distSq < 18000) {
            const push = (18000 - distSq) / 18000;
            p.x += (dx / Math.sqrt(distSq)) * push * 0.65;
            p.y += (dy / Math.sqrt(distSq)) * push * 0.65;
          }
        }

        if (p.y < -12) p.y = height + 12;
        if (p.x < -12) p.x = width + 12;
        if (p.x > width + 12) p.x = -12;
      }

      const alpha = p.baseAlpha + 0.14 * Math.sin(now * 0.0018 + p.phase);
      bgCtx.beginPath();
      bgCtx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      bgCtx.fillStyle = `rgba(${p.color}, ${Math.max(0.06, alpha)})`;
      bgCtx.fill();
    }
  }

  function stepForeground() {
    fxCtx.clearRect(0, 0, width, height);

    for (let i = rings.length - 1; i >= 0; i -= 1) {
      const r = rings[i];
      r.radius += (r.maxRadius - r.radius) * 0.14;
      r.alpha *= 0.91;
      if (r.alpha < 0.02) {
        rings.splice(i, 1);
        continue;
      }
      fxCtx.save();
      fxCtx.beginPath();
      fxCtx.arc(r.x, r.y, r.radius, 0, Math.PI * 2);
      fxCtx.strokeStyle = `rgba(${r.color}, ${r.alpha})`;
      fxCtx.lineWidth = r.lineWidth;
      fxCtx.stroke();
      fxCtx.restore();
    }

    for (let i = sparks.length - 1; i >= 0; i -= 1) {
      const s = sparks[i];
      s.vx *= 0.965;
      s.vy = s.vy * 0.965 + s.gravity;
      s.x += s.vx;
      s.y += s.vy;
      s.life -= s.decay;
      if (s.life <= 0) {
        sparks.splice(i, 1);
        continue;
      }
      const alpha = Math.max(0, s.life);
      fxCtx.beginPath();
      fxCtx.arc(s.x, s.y, s.r * (0.4 + 0.6 * alpha), 0, Math.PI * 2);
      fxCtx.fillStyle = `rgba(${s.color}, ${alpha})`;
      fxCtx.fill();
    }

    for (let i = foils.length - 1; i >= 0; i -= 1) {
      const f = foils[i];
      f.vx *= 0.985;
      f.vy = Math.min(f.vy + 0.055, 3.6);
      f.x += f.vx + Math.sin(f.spin) * 0.65;
      f.y += f.vy;
      f.rot += f.rotSpeed;
      f.spin += f.spinSpeed;
      f.life -= f.decay;
      if (f.life <= 0 || f.y > height + 30) {
        foils.splice(i, 1);
        continue;
      }
      fxCtx.save();
      fxCtx.translate(f.x, f.y);
      fxCtx.rotate(f.rot);
      fxCtx.scale(Math.cos(f.spin), 1);
      fxCtx.fillStyle = `rgba(${f.color}, ${Math.min(1, f.life * 1.4)})`;
      fxCtx.fillRect(-f.w / 2, -f.h / 2, f.w, f.h);
      fxCtx.restore();
    }
  }

  function frame(now) {
    if (paused) {
      rafId = 0;
      return;
    }
    stepBackground(now);
    stepForeground();
    rafId = requestAnimationFrame(frame);
  }

  function start() {
    if (!rafId && !paused) {
      rafId = requestAnimationFrame(frame);
    }
  }

  function triggerCharge(x, y) {
    if (reducedMotion) return;
    for (let i = 0; i < 16; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 48 + Math.random() * 68;
      const sx = x + Math.cos(angle) * dist;
      const sy = y + Math.sin(angle) * dist;
      sparks.push({
        x: sx,
        y: sy,
        vx: (x - sx) * 0.055,
        vy: (y - sy) * 0.055,
        gravity: 0,
        r: 1.4 + Math.random() * 1.8,
        life: 0.9,
        decay: 0.036,
        color: i % 3 === 0 ? '255, 243, 201' : '232, 195, 107',
      });
    }
  }

  function triggerRevealBurst(x, y, tier = 'original', intensity = 1) {
    if (reducedMotion) return;

    const palette = {
      poem: ['255, 243, 201', '232, 195, 107', '246, 173, 120'],
      original: ['232, 195, 107', '212, 72, 72', '255, 243, 201'],
      digest: ['222, 194, 138', '196, 146, 52', '241, 230, 210'],
    }[tier] || ['232, 195, 107', '212, 72, 72'];

    rings.push({
      x,
      y,
      radius: 26,
      maxRadius: tier === 'poem' ? 250 * intensity : 195 * intensity,
      alpha: tier === 'poem' ? 0.72 : 0.55,
      lineWidth: tier === 'poem' ? 2.5 : 1.8,
      color: palette[0],
    });

    if (tier === 'poem') {
      rings.push({
        x,
        y,
        radius: 12,
        maxRadius: 170 * intensity,
        alpha: 0.65,
        lineWidth: 1.5,
        color: palette[1],
      });
    }

    const sparkCount = Math.round((tier === 'poem' ? 62 : 44) * intensity);
    for (let i = 0; i < sparkCount; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2.2 + Math.random() * 6.8 * intensity;
      sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        gravity: 0.04,
        r: 1.4 + Math.random() * 2.6,
        life: 0.8 + Math.random() * 0.45,
        decay: 0.014 + Math.random() * 0.012,
        color: palette[i % palette.length],
      });
    }

    const foilCount = Math.round((tier === 'poem' ? 28 : 18) * intensity);
    for (let i = 0; i < foilCount; i += 1) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
      const speed = 2.4 + Math.random() * 5.2;
      foils.push({
        x: x + (Math.random() - 0.5) * 80,
        y: y + (Math.random() - 0.5) * 60,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.6,
        w: 5 + Math.random() * 5,
        h: 7 + Math.random() * 6,
        rot: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 0.14,
        spin: Math.random() * Math.PI,
        spinSpeed: 0.08 + Math.random() * 0.12,
        life: 1.15 + Math.random() * 0.45,
        decay: 0.0085 + Math.random() * 0.006,
        color: palette[i % palette.length],
      });
    }
  }

  function handlePointerMove(event) {
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
  }

  function handlePointerLeave() {
    pointer.active = false;
  }

  function handleVisibilityChange() {
    paused = document.hidden;
    if (!paused) {
      start();
    }
  }

  resize();
  initEmbers();
  start();

  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', handlePointerMove, { passive: true });
  window.addEventListener('pointerleave', handlePointerLeave, { passive: true });
  document.addEventListener('visibilitychange', handleVisibilityChange);

  return {
    triggerCharge,
    triggerRevealBurst,
    destroy() {
      paused = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerleave', handlePointerLeave);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    },
  };
}

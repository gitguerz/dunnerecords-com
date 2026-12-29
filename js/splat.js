/* ==========================================================================
   DUNNE RECORDS — Volumetric 3D Gaussian Splatter Field
   - Anisotropic 3D-projected Gaussian splats in the emblem's exact palette
     (brushed gold, luminous cyan, electric neural indigo) over pure #000000
   - Smooth pointer & device-orientation parallax + subtle click pulse
   - Respects prefers-reduced-motion (including live OS toggle)
   ========================================================================== */

(() => {
  const reducedMotionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  let prefersReducedMotion = reducedMotionQuery.matches;
  const splatCanvas = document.getElementById('splat-canvas');
  if (!splatCanvas) return;

  const sctx = splatCanvas.getContext('2d');
  if (!sctx) return;
  const emblemStage = document.getElementById('emblem-stage');

  const SPLAT_COUNT = prefersReducedMotion ? 75 : 280;

  // Colors sampled directly from the Dunne Records logo
  const SPLAT_COLORS = [
    [204, 162, 99],  // DUNNE brushed gold
    [227, 188, 119], // DUNNE bright gold highlight
    [164, 120, 58],  // deep antique bronze
    [125, 199, 204], // RECORDS luminous cyan
    [88, 102, 214]   // neural circuit indigo
  ];

  function createGaussianSprite(r, g, b) {
    const size = 112;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grad.addColorStop(0.0, `rgba(${r},${g},${b},0.92)`);
    grad.addColorStop(0.18, `rgba(${r},${g},${b},0.58)`);
    grad.addColorStop(0.45, `rgba(${r},${g},${b},0.18)`);
    grad.addColorStop(0.76, `rgba(${r},${g},${b},0.03)`);
    grad.addColorStop(1.0, `rgba(${r},${g},${b},0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    return c;
  }

  const sprites = SPLAT_COLORS.map(([r, g, b]) => createGaussianSprite(r, g, b));

  // Distribute splats in a cosmic vinyl-groove / harmonic-wave torus around the emblem
  const splats = [];
  for (let i = 0; i < SPLAT_COUNT; i++) {
    const tNorm = i / SPLAT_COUNT;
    const u = tNorm * Math.PI * 6 + (Math.random() - 0.5) * 0.55;
    const tube = 0.24 + Math.random() * 0.58;
    const v = Math.random() * Math.PI * 2;
    const ringRadius = 1.18 + Math.sin(u * 0.5) * 0.22;

    // Bias gold on the left/inner orbital rings and cyan/indigo toward the outer neural arcs
    const colorRoll = Math.random();
    let spriteIdx = 0;
    if (colorRoll < 0.34) spriteIdx = 0;
    else if (colorRoll < 0.52) spriteIdx = 1;
    else if (colorRoll < 0.66) spriteIdx = 2;
    else if (colorRoll < 0.86) spriteIdx = 3;
    else spriteIdx = 4;

    splats.push({
      x: (ringRadius + tube * Math.cos(v)) * Math.cos(u) * 1.24,
      y: (tube * Math.sin(v) + Math.cos(u * 0.5) * 0.32) * 1.06,
      z: (ringRadius + tube * Math.cos(v)) * Math.sin(u),
      rx: 14 + Math.random() * 68,
      ry: 4 + Math.random() * 20,
      angle: Math.random() * Math.PI,
      spin: (Math.random() - 0.5) * 0.004,
      alpha: 0.05 + Math.random() * 0.21,
      spriteIdx,
      phase: Math.random() * Math.PI * 2
    });
  }

  const motion = {
    targetX: 0,
    targetY: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    energy: 0
  };

  window.addEventListener('pointermove', (e) => {
    if (prefersReducedMotion) return;
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    motion.vx = (nx - motion.targetX) * 5;
    motion.vy = (ny - motion.targetY) * 5;
    motion.targetX = nx;
    motion.targetY = ny;
    motion.energy = Math.min(1, motion.energy + Math.hypot(motion.vx, motion.vy) * 0.22);
  }, { passive: true });

  window.addEventListener('pointerdown', () => {
    if (prefersReducedMotion) return;
    motion.energy = Math.min(1, motion.energy + 0.65);
  }, { passive: true });

  window.addEventListener('deviceorientation', (e) => {
    if (prefersReducedMotion || e.gamma == null || e.beta == null) return;
    motion.targetX = Math.max(-1, Math.min(1, e.gamma / 34));
    motion.targetY = Math.max(-1, Math.min(1, (e.beta - 45) / 34));
  }, { passive: true });

  let cw = 0;
  let ch = 0;

  function resizeSplatCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    cw = window.innerWidth;
    ch = window.innerHeight;
    splatCanvas.width = Math.floor(cw * dpr);
    splatCanvas.height = Math.floor(ch * dpr);
    sctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (prefersReducedMotion) drawSplatFrame(0);
  }

  function drawSplatFrame(t) {
    sctx.globalCompositeOperation = 'source-over';
    sctx.fillStyle = '#000000';
    sctx.fillRect(0, 0, cw, ch);

    const yaw = (prefersReducedMotion ? 0.42 : t * 0.42) + motion.x * 0.62;
    const pitch = motion.y * 0.48 + (prefersReducedMotion ? 0.08 : Math.sin(t * 0.55) * 0.08);
    const camZ = 2.85;
    const cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    const cosP = Math.cos(pitch), sinP = Math.sin(pitch);

    const focal = Math.min(cw, ch) * 0.92;
    const projected = [];

    for (let i = 0; i < splats.length; i++) {
      const p = splats[i];
      const pulse = prefersReducedMotion ? 1 : (1 + Math.sin(t * 1.9 + p.phase) * 0.045 + motion.energy * 0.14);
      const px = p.x * pulse;
      const py = p.y * pulse;
      const pz = p.z * pulse;

      const x1 = px * cosY - pz * sinY;
      const z1 = px * sinY + pz * cosY;
      const y2 = py * cosP - z1 * sinP;
      const z2 = py * sinP + z1 * cosP + camZ;

      if (z2 < 0.35) continue;
      const scale = focal / (z2 * 330);
      const dof = 1 + Math.abs(z2 - 2.7) * 0.16;
      const sx = cw * 0.5 + (x1 * focal * 0.48) / z2;
      const sy = ch * 0.5 + (y2 * focal * 0.48) / z2;

      // Slight center balance so splats shine clearly through the transparent rings without washing out DUNNE
      const dx = (sx - cw * 0.5) / (Math.min(cw, ch) * 0.34);
      const dy = (sy - ch * 0.5) / (Math.min(cw, ch) * 0.34);
      const distSq = dx * dx + dy * dy;
      const centerEase = distSq < 1 ? (0.76 + 0.24 * distSq) : 1;

      projected.push({
        sx,
        sy,
        z: z2,
        rx: p.rx * scale * dof,
        ry: p.ry * scale * dof,
        angle: p.angle + (prefersReducedMotion ? 0 : t * p.spin * 55 + motion.x * 0.32),
        alpha: p.alpha * centerEase * Math.min(1, 2.05 / z2) * (1 + motion.energy * 0.5),
        sprite: sprites[p.spriteIdx]
      });
    }

    projected.sort((a, b) => b.z - a.z);

    sctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < projected.length; i++) {
      const g = projected[i];
      sctx.save();
      sctx.translate(g.sx, g.sy);
      sctx.rotate(g.angle);
      sctx.globalAlpha = g.alpha;
      sctx.drawImage(g.sprite, -g.rx, -g.ry, g.rx * 2, g.ry * 2);
      sctx.restore();
    }
  }

  resizeSplatCanvas();
  window.addEventListener('resize', resizeSplatCanvas);

  let lastAppliedX = null;
  let lastAppliedY = null;
  let rafId = null;

  function renderLoop(now) {
    if (prefersReducedMotion) {
      rafId = null;
      return;
    }
    const t = now * 0.00038;

    motion.x += (motion.targetX - motion.x) * 0.075;
    motion.y += (motion.targetY - motion.y) * 0.075;
    motion.energy *= 0.935;

    if (
      emblemStage &&
      (lastAppliedX === null || Math.abs(motion.x - lastAppliedX) > 0.0005 || Math.abs(motion.y - lastAppliedY) > 0.0005)
    ) {
      lastAppliedX = motion.x;
      lastAppliedY = motion.y;
      const rotY = motion.x * 7.5;
      const rotX = -motion.y * 6.5;
      const tx = motion.x * -8;
      const ty = motion.y * -6;
      emblemStage.style.transform = `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, 0) rotateX(${rotX.toFixed(2)}deg) rotateY(${rotY.toFixed(2)}deg)`;
    }

    drawSplatFrame(t);
    rafId = requestAnimationFrame(renderLoop);
  }

  function handleReducedMotionChange(e) {
    prefersReducedMotion = e.matches;
    if (prefersReducedMotion) {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      motion.targetX = 0;
      motion.targetY = 0;
      motion.x = 0;
      motion.y = 0;
      motion.energy = 0;
      lastAppliedX = null;
      lastAppliedY = null;
      if (emblemStage) emblemStage.style.transform = '';
      drawSplatFrame(0);
    } else if (rafId === null) {
      rafId = requestAnimationFrame(renderLoop);
    }
  }

  if (typeof reducedMotionQuery.addEventListener === 'function') {
    reducedMotionQuery.addEventListener('change', handleReducedMotionChange);
  }

  if (prefersReducedMotion) {
    drawSplatFrame(0);
  } else {
    rafId = requestAnimationFrame(renderLoop);
  }
})();

import { useEffect, useRef } from 'react';

const SEPARATION = 100;
const AMOUNTX = 100;
const AMOUNTY = 70;
const FOV = 120;
const NEAR = 1;
const FAR = 10000;
const CAMERA_Z = 1000;
const PI2 = Math.PI * 2;

// ClearScope palette buckets matched to #0C0C0E surface, #F5F2EB warm ink & #FF4D2A signal orange
const COLOR_BUCKETS = [
  'rgba(150, 145, 136, 0.16)', // distant warm ash
  'rgba(201, 196, 186, 0.24)', // mid-far warm stone
  'rgba(245, 242, 235, 0.30)', // mid warm ivory ink
  'rgba(245, 242, 235, 0.44)', // near warm ivory ink
  'rgba(255, 77, 42, 0.28)',   // distant orange crest
  'rgba(255, 77, 42, 0.46)',   // mid orange crest
  'rgba(255, 77, 42, 0.66)',   // bright ClearScope signal orange crest
  'rgba(255, 107, 74, 0.82)',  // peak accent highlight
];

export function ParticleWaveBackground() {
  const canvasRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return undefined;

    let ctx = null;
    try {
      ctx = canvas.getContext('2d');
    } catch {
      ctx = null;
    }
    if (!ctx) return undefined;

    const prefersReducedMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = window.innerWidth;
    let height = window.innerHeight;
    let windowHalfX = width / 2;
    let windowHalfY = height / 2;

    let mouseX = 85;
    let mouseY = -342;
    let camX = 85;
    let camY = 342;
    let count = 0;

    let rafId = 0;
    let lastTime = 0;

    const halfSpanX = (AMOUNTX * SEPARATION) / 2;
    const halfSpanZ = (AMOUNTY * SEPARATION) / 2;
    const buckets = COLOR_BUCKETS.map(() => []);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      windowHalfX = width / 2;
      windowHalfY = height / 2;

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const onMouseMove = (event) => {
      mouseX = event.clientX - windowHalfX;
      mouseY = event.clientY - windowHalfY;
    };

    const onTouchMove = (event) => {
      if (event.touches.length === 1) {
        mouseX = event.touches[0].clientX - windowHalfX;
        mouseY = event.touches[0].clientY - windowHalfY;
      }
    };

    const renderFrame = (dtScale) => {
      camX += (mouseX - camX) * Math.min(1, 0.05 * dtScale);
      camY += (-mouseY - camY) * Math.min(1, 0.05 * dtScale);

      const camLen = Math.hypot(camX, camY, CAMERA_Z) || 1;
      const fx = -camX / camLen;
      const fy = -camY / camLen;
      const fz = -CAMERA_Z / camLen;

      const rLen = Math.hypot(-fz, fx) || 1;
      const rx = -fz / rLen;
      const rz = fx / rLen;

      const ux = -rz * fy;
      const uy = rz * fx - rx * fz;
      const uz = rx * fy;

      const focal = (height * 0.5) / Math.tan((FOV * Math.PI) / 360);
      const halfW = width * 0.5;
      const halfH = height * 0.5;

      for (let b = 0; b < buckets.length; b++) {
        buckets[b].length = 0;
      }

      for (let ix = 0; ix < AMOUNTX; ix++) {
        const px = ix * SEPARATION - halfSpanX;
        const sinX = Math.sin((ix + count) * 0.3);
        const yX = sinX * 50;
        const scaleX = (sinX + 1) * 2;
        const dx = px - camX;

        for (let iy = 0; iy < AMOUNTY; iy++) {
          const pz = iy * SEPARATION - halfSpanZ;
          const sinY = Math.sin((iy + count) * 0.5);
          const py = yX + sinY * 50;
          const dy = py - camY;
          const dz = pz - CAMERA_Z;

          const vz = dx * fx + dy * fy + dz * fz;
          if (vz <= NEAR || vz >= FAR) continue;

          const persp = focal / vz;
          const vx = dx * rx + dz * rz;
          const sx = halfW + vx * persp;
          if (sx < -20 || sx > width + 20) continue;

          const vy = dx * ux + dy * uy + dz * uz;
          const sy = halfH - vy * persp;
          if (sy < -20 || sy > height + 20) continue;

          const scale = scaleX + (sinY + 1) * 2;
          const radius = Math.max(0.55, scale * 0.6 * persp);

          const depthFactor = Math.max(0, Math.min(1, 1 - (vz - 350) / 4200));
          const isCrest = py > 18;
          const shadeIndex = Math.min(3, Math.floor(depthFactor * 4));
          const bucketIndex = isCrest ? 4 + shadeIndex : shadeIndex;

          const bucket = buckets[bucketIndex];
          bucket.push(sx, sy, radius);
        }
      }

      ctx.clearRect(0, 0, width, height);

      for (let b = 0; b < buckets.length; b++) {
        const list = buckets[b];
        if (list.length === 0) continue;

        ctx.fillStyle = COLOR_BUCKETS[b];
        ctx.beginPath();
        for (let i = 0; i < list.length; i += 3) {
          const sx = list[i];
          const sy = list[i + 1];
          const r = list[i + 2];
          ctx.moveTo(sx + r, sy);
          ctx.arc(sx, sy, r, 0, PI2);
        }
        ctx.fill();
      }

      count += 0.1 * dtScale;
    };

    const animate = (timestamp) => {
      rafId = window.requestAnimationFrame(animate);
      if (document.visibilityState === 'hidden') {
        lastTime = timestamp;
        return;
      }
      const deltaMs = lastTime ? Math.min(timestamp - lastTime, 50) : 16.667;
      lastTime = timestamp;
      renderFrame(deltaMs / 16.667);
    };

    resize();
    renderFrame(1);

    window.addEventListener('resize', resize, { passive: true });
    if (!prefersReducedMotion) {
      document.addEventListener('mousemove', onMouseMove, { passive: true });
      document.addEventListener('touchstart', onTouchMove, { passive: true });
      document.addEventListener('touchmove', onTouchMove, { passive: true });
      rafId = window.requestAnimationFrame(animate);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('touchstart', onTouchMove);
      document.removeEventListener('touchmove', onTouchMove);
    };
  }, []);

  return (
    <div
      data-testid="particle-wave-background"
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,rgba(12,12,14,0.10)_0%,rgba(12,12,14,0.64)_100%)]" />
    </div>
  );
}


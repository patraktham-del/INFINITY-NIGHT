/* Ambient effects: floating red particles, hero parallax, smoke page transition */

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const hasFinePointer = () => window.matchMedia('(hover: hover) and (pointer: fine)').matches;

let particlesStarted = false;

export function initParticles() {
  if (particlesStarted) return;
  particlesStarted = true;
  if (prefersReducedMotion()) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'particle-fx';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const spriteSize = 64;
  const sprite = document.createElement('canvas');
  sprite.width = spriteSize;
  sprite.height = spriteSize;
  const spriteCtx = sprite.getContext('2d');
  const glow = spriteCtx.createRadialGradient(
    spriteSize / 2, spriteSize / 2, 0,
    spriteSize / 2, spriteSize / 2, spriteSize / 2
  );
  glow.addColorStop(0, 'rgba(255, 116, 126, 0.9)');
  glow.addColorStop(0.4, 'rgba(230, 57, 70, 0.28)');
  glow.addColorStop(1, 'rgba(230, 57, 70, 0)');
  spriteCtx.fillStyle = glow;
  spriteCtx.fillRect(0, 0, spriteSize, spriteSize);

  const dots = [];
  let width = 0;
  let height = 0;
  let raf = 0;

  const spawn = (anywhere) => ({
    x: Math.random() * width,
    y: anywhere ? Math.random() * height : height + Math.random() * 48,
    r: 0.9 + Math.random() * 2.4,
    vx: (Math.random() - 0.5) * 0.16,
    vy: -(0.05 + Math.random() * 0.3),
    phase: Math.random() * Math.PI * 2,
    alpha: 0.12 + Math.random() * 0.42
  });

  const targetCount = () => Math.max(12, Math.min(70, Math.round(width / 26)));

  const seed = () => {
    dots.length = 0;
    const count = targetCount();
    for (let i = 0; i < count; i += 1) dots.push(spawn(true));
  };

  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    const budget = Math.sqrt(3600000 / Math.max(1, width * height));
    const dpr = Math.min(window.devicePixelRatio || 1, 2, budget);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
  };

  const frame = (time) => {
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';

    for (let i = 0; i < dots.length; i += 1) {
      const dot = dots[i];
      dot.phase += 0.006;
      dot.x += dot.vx + Math.sin(dot.phase) * 0.12;
      dot.y += dot.vy;

      if (dot.y < -24) {
        dot.y = height + 24;
        dot.x = Math.random() * width;
      }
      if (dot.x < -24) dot.x = width + 24;
      else if (dot.x > width + 24) dot.x = -24;

      ctx.globalAlpha = dot.alpha * (0.7 + 0.3 * Math.sin(time / 900 + dot.phase));
      const size = dot.r * 7;
      ctx.drawImage(sprite, dot.x - size / 2, dot.y - size / 2, size, size);
    }

    ctx.globalAlpha = 1;
    raf = requestAnimationFrame(frame);
  };

  const start = () => {
    if (!raf) raf = requestAnimationFrame(frame);
  };

  const stop = () => {
    if (raf) {
      cancelAnimationFrame(raf);
      raf = 0;
    }
  };

  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(resize, 180);
  }, { passive: true });

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop();
    else start();
  });

  resize();
  start();
}

export function initParallax() {
  const hero = document.querySelector('.hero');
  const layer = hero ? hero.querySelector('.hero-bg') : null;
  if (!hero || !layer || prefersReducedMotion() || !hasFinePointer()) return;

  const strengthX = 16;
  const strengthY = 12;
  let targetX = 0;
  let targetY = 0;
  let currentX = 0;
  let currentY = 0;
  let raf = 0;

  const render = () => {
    currentX += (targetX - currentX) * 0.09;
    currentY += (targetY - currentY) * 0.09;
    layer.style.transform =
      'translate3d(' + currentX.toFixed(2) + 'px, ' + currentY.toFixed(2) + 'px, 0) scale(1.06)';

    if (Math.abs(targetX - currentX) > 0.15 || Math.abs(targetY - currentY) > 0.15) {
      raf = requestAnimationFrame(render);
    } else {
      raf = 0;
    }
  };

  const queue = () => {
    if (!raf) raf = requestAnimationFrame(render);
  };

  window.addEventListener('pointermove', (event) => {
    if (event.pointerType !== 'mouse') return;
    targetX = ((event.clientX / window.innerWidth) * 2 - 1) * -strengthX;
    targetY = ((event.clientY / window.innerHeight) * 2 - 1) * -strengthY;
    queue();
  }, { passive: true });

  document.addEventListener('mouseleave', () => {
    targetX = 0;
    targetY = 0;
    queue();
  });
}

export function initSmokeTransition() {
  if (prefersReducedMotion()) return;

  const overlay = document.createElement('div');
  overlay.className = 'smoke-fx';
  overlay.setAttribute('aria-hidden', 'true');
  overlay.innerHTML = '<span></span><span></span><span></span>';
  document.body.append(overlay);

  let leaving = false;

  const isInternalPage = (url) => {
    if (url.origin !== window.location.origin) return false;
    if (url.hash) return false;
    if (url.pathname === window.location.pathname && url.search === window.location.search) return false;
    return /\.html?$/.test(url.pathname) || url.pathname.endsWith('/');
  };

  document.addEventListener('click', (event) => {
    if (leaving || event.defaultPrevented || event.button !== 0) return;
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

    const target = event.target instanceof Element ? event.target.closest('a[href]') : null;
    if (!target || target.target === '_blank' || target.hasAttribute('download')) return;

    let url;
    try {
      url = new URL(target.href, window.location.href);
    } catch {
      return;
    }
    if (!isInternalPage(url)) return;

    event.preventDefault();
    leaving = true;
    overlay.classList.add('is-active');
    window.setTimeout(() => {
      window.location.href = url.href;
    }, 460);
  });
}

/**
 * Ultra-lightweight, zero-dependency HTML5 Canvas confetti engine.
 * Spawns an explosive burst of festive particles originating from given coordinates.
 */
export function fireConfetti(originX?: number, originY?: number): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const x = originX !== undefined ? originX : window.innerWidth / 2;
  const y = originY !== undefined ? originY : window.innerHeight / 2;

  const canvas = document.createElement("canvas");
  canvas.style.position = "fixed";
  canvas.style.top = "0";
  canvas.style.left = "0";
  canvas.style.width = "100vw";
  canvas.style.height = "100vh";
  canvas.style.pointerEvents = "none";
  canvas.style.zIndex = "999999";
  document.body.appendChild(canvas);

  const ctx = canvas.getContext("2d");
  if (!ctx) {
    if (canvas.parentNode) canvas.parentNode.removeChild(canvas);
    return;
  }

  const dpr = window.devicePixelRatio || 1;
  canvas.width = window.innerWidth * dpr;
  canvas.height = window.innerHeight * dpr;
  ctx.scale(dpr, dpr);

  const colors = [
    "#10b981", // Emerald
    "#34d399", // Mint
    "#6ee7b7", // Light Emerald
    "#fbbf24", // Warm Amber
    "#38bdf8", // Sky Blue
    "#a855f7", // Purple
    "#f43f5e", // Rose
    "#ffffff"  // Crisp White
  ];

  const particleCount = 45;
  const particles: Array<{
    x: number;
    y: number;
    vx: number;
    vy: number;
    size: number;
    color: string;
    rotation: number;
    rotSpeed: number;
    alpha: number;
    decay: number;
    shape: "rect" | "circle";
  }> = [];

  for (let i = 0; i < particleCount; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 3.0 + Math.random() * 6.5;
    particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2.8, // Upward burst bias
      size: 3.5 + Math.random() * 4.5,
      color: colors[Math.floor(Math.random() * colors.length)],
      rotation: Math.random() * Math.PI * 2,
      rotSpeed: (Math.random() - 0.5) * 0.28,
      alpha: 1,
      decay: 0.016 + Math.random() * 0.018,
      shape: Math.random() > 0.35 ? "rect" : "circle"
    });
  }

  let animationFrameId: number;
  const startTime = performance.now();

  function render(currentTime: number) {
    if (!ctx) return;
    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    let hasVisibleParticles = false;

    for (const p of particles) {
      if (p.alpha <= 0) continue;
      hasVisibleParticles = true;

      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.24; // Gravity
      p.vx *= 0.95; // Air friction
      p.rotation += p.rotSpeed;
      p.alpha = Math.max(0, p.alpha - p.decay);

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;

      if (p.shape === "circle") {
        ctx.beginPath();
        ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      }
      ctx.restore();
    }

    if (hasVisibleParticles && currentTime - startTime < 1400) {
      animationFrameId = requestAnimationFrame(render);
    } else {
      cancelAnimationFrame(animationFrameId);
      if (canvas.parentNode) {
        canvas.parentNode.removeChild(canvas);
      }
    }
  }

  animationFrameId = requestAnimationFrame(render);
}

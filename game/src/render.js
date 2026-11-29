import { WIDTH, HEIGHT, FLOOR_Y, MAX_HEALTH } from './config.js';

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  draw(world) {
    const ctx = this.ctx;
    ctx.save();

    // Screen shake
    if (world.screenShake > 0.5) {
      const sx = (Math.random() - 0.5) * world.screenShake;
      const sy = (Math.random() - 0.5) * world.screenShake;
      ctx.translate(sx, sy);
    }

    // 1. Cyberpunk Neon Skyline & Arena Background
    this.drawBackground(ctx);

    // 2. Projectiles
    this.drawProjectiles(ctx, world.projectiles);

    // 3. Fighters
    this.drawFighter(ctx, world.p1);
    this.drawFighter(ctx, world.p2);

    // 4. Hitsparks & Particles
    world.particles.draw(ctx);

    // 5. Arena Floor & Neon Border
    this.drawFloor(ctx);

    // 6. HUD: Health Bars, Super Meters, Timer, Combos
    this.drawHUD(ctx, world);

    // 7. Banners / Overlays
    this.drawBanners(ctx, world);

    ctx.restore();
  }

  drawBackground(ctx) {
    // Gradient sky
    const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
    sky.addColorStop(0, '#060515');
    sky.addColorStop(0.5, '#160b28');
    sky.addColorStop(1, '#2a0e3d');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, WIDTH, FLOOR_Y);

    // Distant Neon City Buildings
    ctx.fillStyle = '#10081e';
    for (let x = 30; x < WIDTH; x += 75) {
      const bh = 120 + ((x * 37) % 180);
      ctx.fillRect(x, FLOOR_Y - bh, 60, bh);

      // Cyber Windows
      ctx.fillStyle = (x % 150 === 0) ? 'rgba(0, 240, 255, 0.25)' : 'rgba(255, 0, 128, 0.2)';
      for (let wy = FLOOR_Y - bh + 15; wy < FLOOR_Y - 20; wy += 22) {
        ctx.fillRect(x + 10, wy, 14, 10);
        ctx.fillRect(x + 36, wy, 14, 10);
      }
      ctx.fillStyle = '#10081e';
    }

    // Neon Moon / Synth Grid Glow
    const moon = ctx.createRadialGradient(WIDTH / 2, 140, 10, WIDTH / 2, 140, 180);
    moon.addColorStop(0, 'rgba(255, 0, 128, 0.4)');
    moon.addColorStop(0.5, 'rgba(0, 240, 255, 0.1)');
    moon.addColorStop(1, 'transparent');
    ctx.fillStyle = moon;
    ctx.beginPath();
    ctx.arc(WIDTH / 2, 140, 180, 0, Math.PI * 2);
    ctx.fill();
  }

  drawFloor(ctx) {
    // Synthwave Perspective Grid
    const floorGrad = ctx.createLinearGradient(0, FLOOR_Y, 0, HEIGHT);
    floorGrad.addColorStop(0, '#110726');
    floorGrad.addColorStop(1, '#05020c');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, FLOOR_Y, WIDTH, HEIGHT - FLOOR_Y);

    // Neon Floor Baseline
    ctx.strokeStyle = '#00f0ff';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, FLOOR_Y);
    ctx.lineTo(WIDTH, FLOOR_Y);
    ctx.stroke();

    // Perspective grid lines
    ctx.strokeStyle = 'rgba(255, 0, 128, 0.25)';
    ctx.shadowBlur = 0;
    ctx.lineWidth = 1;
    for (let x = -200; x <= WIDTH + 200; x += 80) {
      ctx.beginPath();
      ctx.moveTo(x, FLOOR_Y);
      ctx.lineTo(WIDTH / 2 + (x - WIDTH / 2) * 2.8, HEIGHT);
      ctx.stroke();
    }
  }

  drawFighter(ctx, f) {
    ctx.save();
    const isKage = f.type === 'kage';
    const mainColor = isKage ? '#00f0ff' : '#ff4400';
    const accentColor = isKage ? '#38bdf8' : '#fb923c';

    // Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(f.x, FLOOR_Y, f.width * 0.7, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    const facing = f.facing;
    const bodyY = f.y - f.height;

    // Guard Aura
    if (f.isGuarding) {
      ctx.strokeStyle = '#38bdf8';
      ctx.shadowColor = '#38bdf8';
      ctx.shadowBlur = 15;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(f.x, bodyY + f.height / 2, f.height * 0.55, 0, Math.PI * 2);
      ctx.stroke();
      ctx.shadowBlur = 0;
    }

    // Fighter Sprite Body
    ctx.fillStyle = mainColor;
    ctx.shadowColor = mainColor;
    ctx.shadowBlur = 10;

    // Torso
    ctx.fillRect(f.x - f.width / 2, bodyY + 28, f.width, f.height - 48);

    // Head / Mask
    ctx.fillStyle = accentColor;
    ctx.fillRect(f.x - f.width * 0.35, bodyY, f.width * 0.7, 24);
    // Glowing Visor / Eyes
    ctx.fillStyle = isKage ? '#ffffff' : '#facc15';
    ctx.shadowColor = ctx.fillStyle;
    ctx.shadowBlur = 8;
    ctx.fillRect(f.x + (facing === 1 ? 2 : -12), bodyY + 8, 12, 5);

    // Legs
    ctx.fillStyle = '#0f172a';
    ctx.shadowBlur = 0;
    ctx.fillRect(f.x - f.width * 0.4, f.y - 20, f.width * 0.35, 20);
    ctx.fillRect(f.x + f.width * 0.05, f.y - 20, f.width * 0.35, 20);

    // Attack Action Visuals
    if (f.state === 'jab') {
      ctx.fillStyle = mainColor;
      ctx.shadowColor = mainColor;
      ctx.shadowBlur = 12;
      ctx.fillRect(f.x + (facing === 1 ? 16 : -52), bodyY + 36, 36, 14);
    } else if (f.state === 'kick') {
      ctx.fillStyle = mainColor;
      ctx.shadowColor = mainColor;
      ctx.shadowBlur = 14;
      ctx.fillRect(f.x + (facing === 1 ? 14 : -68), bodyY + 60, 54, 16);
    }

    ctx.restore();
  }

  drawProjectiles(ctx, projectiles) {
    for (const p of projectiles) {
      ctx.save();
      const isShuriken = p.type === 'shuriken';
      ctx.fillStyle = isShuriken ? '#00f0ff' : '#ff5500';
      ctx.shadowColor = ctx.fillStyle;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawHUD(ctx, world) {
    // P1 Health Bar
    this.drawBar(ctx, 40, 36, 360, 22, world.p1.health, world.p1.lagHealth, '#00f0ff', 'P1: KAGE', false);
    // P2 Health Bar
    this.drawBar(ctx, WIDTH - 400, 36, 360, 22, world.p2.health, world.p2.lagHealth, '#ff4400', 'P2: TITAN', true);

    // Round Win Dots
    this.drawRounds(ctx, 40, 66, world.p1.roundsWon, '#00f0ff');
    this.drawRounds(ctx, WIDTH - 400, 66, world.p2.roundsWon, '#ff4400', true);

    // Center Timer
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.fillRect(WIDTH / 2 - 34, 22, 68, 48);
    ctx.strokeRect(WIDTH / 2 - 34, 22, 68, 48);

    ctx.fillStyle = world.timer <= 10 ? '#ef4444' : '#f8fafc';
    ctx.font = 'bold 30px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(String(world.timer).padStart(2, '0'), WIDTH / 2, 57);
    ctx.restore();

    // Combo Counters
    if (world.p1.combo > 1) {
      this.drawCombo(ctx, 70, 130, world.p1.combo, '#00f0ff');
    }
    if (world.p2.combo > 1) {
      this.drawCombo(ctx, WIDTH - 180, 130, world.p2.combo, '#ff4400');
    }
  }

  drawBar(ctx, x, y, w, h, health, lagHealth, color, name, alignRight) {
    ctx.save();
    // Name
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 15px sans-serif';
    ctx.textAlign = alignRight ? 'right' : 'left';
    ctx.fillText(name, alignRight ? x + w : x, y - 8);

    // Container
    ctx.fillStyle = '#090914';
    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 2;
    ctx.fillRect(x, y, w, h);
    ctx.strokeRect(x, y, w, h);

    const lagW = (lagHealth / MAX_HEALTH) * w;
    const curW = (health / MAX_HEALTH) * w;

    // Delayed Damage Lag Bar (Yellow/Orange)
    ctx.fillStyle = '#f59e0b';
    if (alignRight) ctx.fillRect(x + w - lagW, y, lagW, h);
    else ctx.fillRect(x, y, lagW, h);

    // Active Health Bar
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    if (alignRight) ctx.fillRect(x + w - curW, y, curW, h);
    else ctx.fillRect(x, y, curW, h);

    ctx.restore();
  }

  drawRounds(ctx, x, y, wins, color, alignRight = false) {
    ctx.save();
    for (let i = 0; i < 2; i++) {
      const rx = alignRight ? x + 360 - 24 - i * 22 : x + i * 22;
      ctx.fillStyle = i < wins ? color : '#1e293b';
      ctx.strokeStyle = color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(rx + 8, y + 8, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  drawCombo(ctx, x, y, hits, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.font = 'italic 900 28px sans-serif';
    ctx.shadowColor = color;
    ctx.shadowBlur = 12;
    ctx.fillText(`${hits} HITS!`, x, y);
    ctx.restore();
  }

  drawBanners(ctx, world) {
    if (!world.message) return;
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.65)';
    ctx.fillRect(0, HEIGHT / 2 - 50, WIDTH, 100);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 44px sans-serif';
    ctx.textAlign = 'center';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 18;
    ctx.fillText(world.message, WIDTH / 2, HEIGHT / 2 + 15);
    ctx.restore();
  }
}

/**
 * Cyber Clash - Canvas Game Renderer
 * Handles visual rendering of the cyberpunk arena, dynamic lighting,
 * combat UI/HUD, fighter animations, hit particles, and combo meters.
 */

import { FighterState } from './fighter.js';

export class GameRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = canvas.width || 800;
    this.height = canvas.height || 480;

    // Animated visual timers
    this.globalTicks = 0;
    this.particles = [];
    this.damageTexts = [];

    // Cached decorative elements
    this.buildings = this.generateSkyline();
  }

  generateSkyline() {
    const buildings = [];
    let currentX = -20;
    while (currentX < 850) {
      const bWidth = 35 + Math.random() * 55;
      const bHeight = 120 + Math.random() * 180;
      const windows = [];
      for (let wy = 20; wy < bHeight - 15; wy += 14) {
        for (let wx = 6; wx < bWidth - 8; wx += 10) {
          if (Math.random() > 0.45) {
            windows.push({ x: wx, y: wy, color: Math.random() > 0.8 ? '#00f0ff' : '#ff0055' });
          }
        }
      }
      buildings.push({
        x: currentX,
        width: bWidth,
        height: bHeight,
        windows
      });
      currentX += bWidth + 5;
    }
    return buildings;
  }

  render(fighter1, fighter2, matchInfo = {}) {
    this.globalTicks++;
    const { ctx, width, height } = this;

    // Clear Screen
    ctx.fillStyle = '#060714';
    ctx.fillRect(0, 0, width, height);

    // 1. Cyberpunk Sky & Backdrop
    this.renderBackdrop();

    // 2. City Skyline
    this.renderSkyline();

    // 3. Grid Floor & Platform
    this.renderFloor();

    // 4. Combatants Shadow & Body
    this.renderFighter(fighter1);
    this.renderFighter(fighter2);

    // 5. Hit Particles & Combat FX
    this.updateAndRenderParticles();
    this.updateAndRenderDamageTexts();

    // 6. Heads-Up Display (Health, Super Meter, Combo Counters, Timer)
    this.renderHUD(fighter1, fighter2, matchInfo);
  }

  renderBackdrop() {
    const { ctx, width, height } = this;
    const gradient = ctx.createLinearGradient(0, 0, 0, height);
    gradient.addColorStop(0, '#0a0520');
    gradient.addColorStop(0.5, '#170938');
    gradient.addColorStop(0.85, '#2e0a44');
    gradient.addColorStop(1, '#050212');
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, width, height);

    // Neon horizon glow
    const horizonGlow = ctx.createRadialGradient(width / 2, 330, 10, width / 2, 330, 420);
    horizonGlow.addColorStop(0, 'rgba(255, 0, 128, 0.28)');
    horizonGlow.addColorStop(0.6, 'rgba(0, 240, 255, 0.12)');
    horizonGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = horizonGlow;
    ctx.fillRect(0, 120, width, 300);

    // Synthwave Sun
    ctx.save();
    const sunY = 230;
    const sunRadius = 75;
    const sunGrad = ctx.createLinearGradient(0, sunY - sunRadius, 0, sunY + sunRadius);
    sunGrad.addColorStop(0, '#ffe600');
    sunGrad.addColorStop(0.6, '#ff0077');
    sunGrad.addColorStop(1, '#7700ff');
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(width / 2, sunY, sunRadius, 0, Math.PI * 2);
    ctx.fill();

    // Sun horizontal scanline cutouts
    ctx.fillStyle = '#170938';
    for (let i = 0; i < 7; i++) {
      const lineY = sunY + 8 + i * 9;
      const lineHeight = 1.8 + i * 0.9;
      ctx.fillRect(width / 2 - sunRadius, lineY, sunRadius * 2, lineHeight);
    }
    ctx.restore();
  }

  renderSkyline() {
    const { ctx, height } = this;
    const groundLevel = 380;

    for (const b of this.buildings) {
      const by = groundLevel - b.height;
      ctx.fillStyle = '#0b081d';
      ctx.fillRect(b.x, by, b.width, b.height);

      // Building neon top edge
      ctx.strokeStyle = '#2d1854';
      ctx.lineWidth = 1;
      ctx.strokeRect(b.x, by, b.width, b.height);

      // Windows
      for (const w of b.windows) {
        ctx.fillStyle = w.color;
        ctx.fillRect(b.x + w.x, by + w.y, 4, 6);
      }
    }
  }

  renderFloor() {
    const { ctx, width, height } = this;
    const groundY = 410;

    // Floor Base
    const floorGrad = ctx.createLinearGradient(0, groundY, 0, height);
    floorGrad.addColorStop(0, '#100c28');
    floorGrad.addColorStop(0.2, '#180731');
    floorGrad.addColorStop(1, '#05020c');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, groundY, width, height - groundY);

    // Neon Floor Rim
    ctx.strokeStyle = '#00f0ff';
    ctx.shadowColor = '#00f0ff';
    ctx.shadowBlur = 12;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(width, groundY);
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Perspective Grid Lines
    ctx.strokeStyle = 'rgba(255, 0, 136, 0.22)';
    ctx.lineWidth = 1.5;
    for (let x = -100; x <= width + 100; x += 65) {
      ctx.beginPath();
      ctx.moveTo(x, groundY);
      ctx.lineTo(x + (x - width / 2) * 1.3, height);
      ctx.stroke();
    }

    // Horizontal Depth Grid Lines
    for (let y = groundY + 12; y < height; y += 18) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  renderFighter(fighter) {
    if (!fighter) return;
    const { ctx } = this;
    const x = fighter.x;
    const y = fighter.y;
    const facing = fighter.facing;
    const pal = fighter.palette;

    ctx.save();

    // Ground Shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
    ctx.beginPath();
    ctx.ellipse(x, fighter.groundY + 2, 28, 8, 0, 0, Math.PI * 2);
    ctx.fill();

    // Hitstun / Flash effect
    if (fighter.state === FighterState.HIT && Math.floor(fighter.stateFrame / 2) % 2 === 0) {
      ctx.filter = 'brightness(2.2) drop-shadow(0px 0px 8px #ff0055)';
    }

    // Flip context if facing left
    ctx.translate(x, y);
    ctx.scale(facing, 1);

    // Stylized Cyber Fighter Sprite (Geometric Vector)
    // Legs
    ctx.fillStyle = '#1b1f38';
    if (fighter.state === FighterState.CROUCH) {
      ctx.fillRect(-14, -30, 28, 30);
    } else if (fighter.state === FighterState.WALK_FORWARD || fighter.state === FighterState.WALK_BACK) {
      const legCycle = Math.sin(this.globalTicks * 0.35) * 12;
      ctx.fillRect(-12 + legCycle, -42, 10, 42);
      ctx.fillRect(4 - legCycle, -42, 10, 42);
    } else {
      ctx.fillRect(-14, -45, 11, 45);
      ctx.fillRect(3, -45, 11, 45);
    }

    // Torso / Armor Plate
    const torsoY = fighter.state === FighterState.CROUCH ? -52 : -74;
    ctx.fillStyle = '#252a4a';
    ctx.fillRect(-15, torsoY, 30, 32);

    // Armor Core Neon Line
    ctx.fillStyle = pal.primary;
    ctx.shadowColor = pal.glow;
    ctx.shadowBlur = 8;
    ctx.fillRect(-3, torsoY + 4, 6, 24);
    ctx.shadowBlur = 0;

    // Head / Helmet
    const headY = torsoY - 22;
    ctx.fillStyle = '#141829';
    ctx.fillRect(-11, headY, 22, 20);

    // Visor
    ctx.fillStyle = pal.secondary;
    ctx.shadowColor = pal.secondary;
    ctx.shadowBlur = 10;
    ctx.fillRect(1, headY + 5, 12, 6);
    ctx.shadowBlur = 0;

    // Arms & Combat Stance
    ctx.fillStyle = '#2c3359';
    if (fighter.state === FighterState.ATTACK_LIGHT) {
      // Extended Jab
      ctx.fillRect(5, torsoY + 6, 38, 9);
      // Fist Neon Spark
      ctx.fillStyle = pal.primary;
      ctx.fillRect(40, torsoY + 4, 10, 13);
    } else if (fighter.state === FighterState.ATTACK_HEAVY) {
      // Heavy Slash Arm
      ctx.fillRect(5, torsoY + 2, 48, 14);
      ctx.fillStyle = pal.secondary;
      ctx.fillRect(48, torsoY - 8, 12, 30);
    } else if (fighter.state === FighterState.ATTACK_SPECIAL) {
      // Overdrive Beam Arm
      ctx.fillRect(6, torsoY + 4, 55, 16);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = pal.glow;
      ctx.shadowBlur = 15;
      ctx.fillRect(55, torsoY - 2, 24, 26);
      ctx.shadowBlur = 0;
    } else if (fighter.state === FighterState.BLOCK) {
      // Shield Guard Pose
      ctx.fillRect(2, torsoY + 2, 14, 24);
      ctx.strokeStyle = '#00f0ff';
      ctx.shadowColor = '#00f0ff';
      ctx.shadowBlur = 12;
      ctx.lineWidth = 3;
      ctx.strokeRect(18, torsoY - 12, 6, 48);
      ctx.shadowBlur = 0;
    } else {
      // Idle Combat Guard
      ctx.fillRect(4, torsoY + 6, 16, 12);
      ctx.fillRect(-8, torsoY + 8, 12, 12);
    }

    ctx.restore();
  }

  renderHUD(f1, f2, matchInfo) {
    const { ctx, width } = this;
    const barWidth = 300;
    const barHeight = 18;
    const topMargin = 28;

    // Player 1 Health Bar (Left)
    this.renderHealthBar(f1, 40, topMargin, barWidth, barHeight, false);

    // Player 2 Health Bar (Right)
    this.renderHealthBar(f2, width - 40 - barWidth, topMargin, barWidth, barHeight, true);

    // Round Timer Center Box
    ctx.fillStyle = '#0f0a24';
    ctx.strokeStyle = '#ff0077';
    ctx.lineWidth = 2;
    ctx.fillRect(width / 2 - 28, topMargin - 8, 56, 36);
    ctx.strokeRect(width / 2 - 28, topMargin - 8, 56, 36);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px "Courier New", monospace';
    ctx.textAlign = 'center';
    const timerText = matchInfo.timeLeft !== undefined ? String(matchInfo.timeLeft) : '99';
    ctx.fillText(timerText, width / 2, topMargin + 18);

    // Player Names
    ctx.font = 'bold 13px sans-serif';
    ctx.fillStyle = '#00f0ff';
    ctx.textAlign = 'left';
    ctx.fillText(f1.name, 40, topMargin - 8);

    ctx.fillStyle = '#ff0055';
    ctx.textAlign = 'right';
    ctx.fillText(f2.name, width - 40, topMargin - 8);

    // Super Meters
    this.renderSuperMeter(f1, 40, topMargin + barHeight + 8, 180, 8);
    this.renderSuperMeter(f2, width - 40 - 180, topMargin + barHeight + 8, 180, 8);

    // Combo Counts
    if (f1.comboHits > 1) {
      this.renderComboDisplay(f1, 60, 160);
    }
    if (f2.comboHits > 1) {
      this.renderComboDisplay(f2, width - 180, 160);
    }
  }

  renderHealthBar(fighter, x, y, w, h, isReversed) {
    const { ctx } = this;
    const pct = Math.max(0, fighter.health / fighter.maxHealth);

    // Background Container
    ctx.fillStyle = '#121226';
    ctx.fillRect(x, y, w, h);

    // Health Fill Gradient
    const fillWidth = w * pct;
    const fillX = isReversed ? x + (w - fillWidth) : x;

    const barGrad = ctx.createLinearGradient(x, 0, x + w, 0);
    barGrad.addColorStop(0, '#00ff88');
    barGrad.addColorStop(0.5, '#ffee00');
    barGrad.addColorStop(1, '#ff0055');

    ctx.fillStyle = barGrad;
    ctx.fillRect(fillX, y, fillWidth, h);

    // Outer Border
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);
  }

  renderSuperMeter(fighter, x, y, w, h) {
    const { ctx } = this;
    const pct = Math.min(1, fighter.meter / fighter.maxMeter);

    ctx.fillStyle = '#111';
    ctx.fillRect(x, y, w, h);

    ctx.fillStyle = pct >= 1 ? '#ffea00' : '#00e1ff';
    ctx.shadowColor = pct >= 1 ? '#ffea00' : '#00e1ff';
    ctx.shadowBlur = 6;
    ctx.fillRect(x, y, w * pct, h);
    ctx.shadowBlur = 0;

    ctx.strokeStyle = '#444';
    ctx.lineWidth = 1;
    ctx.strokeRect(x, y, w, h);
  }

  renderComboDisplay(fighter, x, y) {
    const { ctx } = this;
    ctx.save();
    ctx.font = 'italic bold 28px "Arial Black", sans-serif';
    ctx.fillStyle = '#ffea00';
    ctx.shadowColor = '#ff0055';
    ctx.shadowBlur = 10;
    ctx.textAlign = 'left';
    ctx.fillText(`${fighter.comboHits} HITS!`, x, y);
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(`${fighter.comboDamage} DAMAGE`, x, y + 20);
    ctx.restore();
  }

  spawnHitParticles(x, y, color = '#ff0077', count = 12) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 2 + Math.random() * 5.5;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color,
        size: 3 + Math.random() * 3,
        alpha: 1.0,
        decay: 0.04 + Math.random() * 0.03
      });
    }
  }

  spawnDamageText(x, y, text, color = '#ffffff') {
    this.damageTexts.push({
      x,
      y,
      vy: -1.8,
      text: String(text),
      color,
      alpha: 1.0,
      decay: 0.03
    });
  }

  updateAndRenderParticles() {
    const { ctx } = this;
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= p.decay;

      if (p.alpha <= 0) {
        this.particles.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 6;
      ctx.fillRect(p.x, p.y, p.size, p.size);
      ctx.restore();
    }
  }

  updateAndRenderDamageTexts() {
    const { ctx } = this;
    for (let i = this.damageTexts.length - 1; i >= 0; i--) {
      const dt = this.damageTexts[i];
      dt.y += dt.vy;
      dt.alpha -= dt.decay;

      if (dt.alpha <= 0) {
        this.damageTexts.splice(i, 1);
        continue;
      }

      ctx.save();
      ctx.globalAlpha = dt.alpha;
      ctx.font = 'bold 18px "Arial Black", sans-serif';
      ctx.fillStyle = dt.color;
      ctx.textAlign = 'center';
      ctx.fillText(dt.text, dt.x, dt.y);
      ctx.restore();
    }
  }
}

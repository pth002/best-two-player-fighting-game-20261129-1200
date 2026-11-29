import { Fighter } from './fighter.js';
import { Projectile } from './projectiles.js';
import { ParticleSystem } from './particles.js';
import { FIGHTER_KAGE, FIGHTER_TITAN, ROUND_TIME, MAX_HEALTH } from './config.js';
import { playSound } from './audio.js';

export class GameWorld {
  constructor() {
    this.p1 = new Fighter(1, FIGHTER_KAGE, 280, 1);
    this.p2 = new Fighter(2, FIGHTER_TITAN, 680, -1);
    this.projectiles = [];
    this.particles = new ParticleSystem();
    this.timer = ROUND_TIME;
    this.ticks = 0;
    this.round = 1;
    this.state = 'title'; // 'title', 'fight', 'ko', 'victory'
    this.screenShake = 0;
    this.winner = null;
    this.message = 'PRESS SPACE TO FIGHT';
  }

  startRound() {
    this.p1.health = MAX_HEALTH;
    this.p1.lagHealth = MAX_HEALTH;
    this.p1.x = 280;
    this.p1.y = 460;
    this.p1.state = 'idle';

    this.p2.health = MAX_HEALTH;
    this.p2.lagHealth = MAX_HEALTH;
    this.p2.x = 680;
    this.p2.y = 460;
    this.p2.state = 'idle';

    this.projectiles = [];
    this.timer = ROUND_TIME;
    this.state = 'fight';
    this.message = `ROUND ${this.round} - FIGHT!`;
    setTimeout(() => { if (this.state === 'fight') this.message = ''; }, 1500);
  }

  update(inputMgr) {
    if (this.screenShake > 0) this.screenShake *= 0.85;

    if (this.state === 'title') {
      if (inputMgr.isStart()) {
        this.round = 1;
        this.startRound();
      }
      return;
    }

    if (this.state === 'victory') {
      if (inputMgr.isStart()) {
        this.p1.roundsWon = 0;
        this.p2.roundsWon = 0;
        this.round = 1;
        this.startRound();
      }
      return;
    }

    this.ticks += 1;
    if (this.ticks % 60 === 0 && this.timer > 0 && this.state === 'fight') {
      this.timer -= 1;
      if (this.timer === 0) this.checkTimeOut();
    }

    const p1In = inputMgr.getP1();
    const p2In = inputMgr.getP2();

    const spawnProj = (ownerId, x, y, dir, type) => {
      this.projectiles.push(new Projectile(ownerId, x, y, dir, type));
    };

    this.p1.update(p1In, this.p2, spawnProj);
    this.p2.update(p2In, this.p1, spawnProj);

    // Collision detection: Melee attacks
    this.checkMelee(this.p1, this.p2);
    this.checkMelee(this.p2, this.p1);

    // Update & check projectiles
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const proj = this.projectiles[i];
      proj.update();
      if (!proj.active) {
        this.projectiles.splice(i, 1);
        continue;
      }

      const target = proj.ownerId === 1 ? this.p2 : this.p1;
      const thbox = target.getHurtbox();
      const phbox = proj.getHitbox();

      if (this.intersects(phbox, thbox)) {
        const res = target.receiveHit(proj.damage, 'projectile', proj.x);
        if (res.blocked) {
          this.particles.spawnBlock(proj.x, proj.y);
        } else {
          this.particles.spawnHit(proj.x, proj.y, proj.type === 'shuriken' ? '#00f0ff' : '#ff5500', 16);
          this.screenShake = 6;
        }
        proj.active = false;
        this.projectiles.splice(i, 1);
        this.checkKO();
      }
    }

    this.particles.update();
  }

  checkMelee(attacker, defender) {
    const hitbox = attacker.getHitbox();
    if (!hitbox) return;
    const hurtbox = defender.getHurtbox();

    if (this.intersects(hitbox, hurtbox)) {
      const res = defender.receiveHit(hitbox.damage, hitbox.type, attacker.x, hitbox.type === 'kick');
      attacker.hitstop = 4;
      if (res.blocked) {
        this.particles.spawnBlock(hitbox.x + hitbox.w / 2, hitbox.y + hitbox.h / 2);
      } else {
        attacker.combo += 1;
        attacker.comboTimer = 90;
        this.particles.spawnHit(
          hitbox.x + hitbox.w / 2,
          hitbox.y + hitbox.h / 2,
          attacker.type === FIGHTER_KAGE ? '#00f0ff' : '#ff4400',
          hitbox.type === 'kick' ? 18 : 10
        );
        this.screenShake = hitbox.type === 'kick' ? 9 : 4;
      }
      this.checkKO();
    }
  }

  intersects(r1, r2) {
    return !(r2.x > r1.x + r1.w || r2.x + r2.w < r1.x || r2.y > r1.y + r1.h || r2.y + r2.h < r1.y);
  }

  checkKO() {
    if (this.state !== 'fight') return;
    if (this.p1.health <= 0 || this.p2.health <= 0) {
      this.state = 'ko';
      playSound('ko');
      const roundWinner = this.p1.health > 0 ? this.p1 : this.p2;
      roundWinner.roundsWon += 1;
      this.message = 'K.O.!';

      setTimeout(() => {
        if (this.p1.roundsWon >= 2 || this.p2.roundsWon >= 2) {
          this.state = 'victory';
          this.winner = this.p1.roundsWon >= 2 ? 'PLAYER 1 (KAGE)' : 'PLAYER 2 (TITAN)';
          this.message = `${this.winner} WINS!`;
        } else {
          this.round += 1;
          this.startRound();
        }
      }, 2500);
    }
  }

  checkTimeOut() {
    this.state = 'ko';
    const roundWinner = this.p1.health >= this.p2.health ? this.p1 : this.p2;
    roundWinner.roundsWon += 1;
    this.message = 'TIME UP!';
    setTimeout(() => {
      if (this.p1.roundsWon >= 2 || this.p2.roundsWon >= 2) {
        this.state = 'victory';
        this.winner = this.p1.roundsWon >= 2 ? 'PLAYER 1 (KAGE)' : 'PLAYER 2 (TITAN)';
        this.message = `${this.winner} WINS!`;
      } else {
        this.round += 1;
        this.startRound();
      }
    }, 2500);
  }
}

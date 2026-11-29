/**
 * CYBER STRIKE: Neon Duel - GameWorld Simulation Engine
 * Handles stage arena boundaries, physics constraints, pushback resolution,
 * hit detection, match round timers, KO detection, and round resets.
 */

import { FighterState } from './fighter.js';

export const MatchState = {
  INTRO: 'intro',
  FIGHTING: 'fighting',
  ROUND_OVER: 'round_over',
  MATCH_OVER: 'match_over'
};

export class GameWorld {
  constructor(fighter1, fighter2, options = {}) {
    this.fighter1 = fighter1;
    this.fighter2 = fighter2;

    if (fighter1 && fighter2) {
      fighter1.setOpponent(fighter2);
      fighter2.setOpponent(fighter1);
    }

    // Arena Spatial Constraints
    this.bounds = {
      left: options.minX ?? 40,
      right: options.maxX ?? 920,
      floor: options.floorY ?? 500
    };

    // Match Rules & Timing
    this.roundDurationSeconds = options.roundDuration ?? 99;
    this.maxRoundsToWin = options.roundsToWin ?? 2;
    this.fps = options.fps ?? 60;

    // Match State
    this.currentRound = 1;
    this.p1RoundWins = 0;
    this.p2RoundWins = 0;
    this.state = MatchState.INTRO;
    this.stateTimer = 120; // 2 seconds intro countdown
    this.roundTicks = this.roundDurationSeconds * this.fps;
    this.winner = null;

    // Events callback registry
    this.onHitCallbacks = [];
    this.onRoundEndCallbacks = [];
    this.onMatchEndCallbacks = [];

    // Initialize initial spawn positions
    this.resetPositions();
  }

  resetPositions() {
    if (!this.fighter1 || !this.fighter2) return;

    this.fighter1.x = 240;
    this.fighter1.y = this.bounds.floor;
    this.fighter1.groundY = this.bounds.floor;
    this.fighter1.vx = 0;
    this.fighter1.vy = 0;
    this.fighter1.facing = 1;
    this.fighter1.health = this.fighter1.maxHealth;
    this.fighter1.changeState(FighterState.IDLE);

    this.fighter2.x = 720;
    this.fighter2.y = this.bounds.floor;
    this.fighter2.groundY = this.bounds.floor;
    this.fighter2.vx = 0;
    this.fighter2.vy = 0;
    this.fighter2.facing = -1;
    this.fighter2.health = this.fighter2.maxHealth;
    this.fighter2.changeState(FighterState.IDLE);
  }

  startNewRound() {
    this.resetPositions();
    this.roundTicks = this.roundDurationSeconds * this.fps;
    this.state = MatchState.FIGHTING;
  }

  onHit(cb) {
    this.onHitCallbacks.push(cb);
  }

  onRoundEnd(cb) {
    this.onRoundEndCallbacks.push(cb);
  }

  onMatchEnd(cb) {
    this.onMatchEndCallbacks.push(cb);
  }

  getTimeLeft() {
    return Math.max(0, Math.ceil(this.roundTicks / this.fps));
  }

  update(p1Inputs = {}, p2Inputs = {}) {
    if (this.state === MatchState.INTRO) {
      this.stateTimer--;
      if (this.stateTimer <= 0) {
        this.state = MatchState.FIGHTING;
      }
      return;
    }

    if (this.state === MatchState.ROUND_OVER) {
      this.stateTimer--;
      if (this.stateTimer <= 0) {
        if (this.p1RoundWins >= this.maxRoundsToWin || this.p2RoundWins >= this.maxRoundsToWin) {
          this.state = MatchState.MATCH_OVER;
          this.winner = this.p1RoundWins >= this.maxRoundsToWin ? this.fighter1 : this.fighter2;
          this.onMatchEndCallbacks.forEach(cb => cb(this.winner));
        } else {
          this.currentRound++;
          this.startNewRound();
        }
      }
      return;
    }

    if (this.state === MatchState.MATCH_OVER) {
      return;
    }

    // Active Fight Update
    this.roundTicks--;
    this.fighter1.update(p1Inputs);
    this.fighter2.update(p2Inputs);

    // Arena Boundaries Enforcement
    this.enforceArenaBounds(this.fighter1);
    this.enforceArenaBounds(this.fighter2);

    // Mutual Collision & Body Pushback
    this.resolveFighterPushback(this.fighter1, this.fighter2);

    // Combat Attack Hitbox Resolution
    this.checkAttackCollisions(this.fighter1, this.fighter2);
    this.checkAttackCollisions(this.fighter2, this.fighter1);

    // Check KO or Time Out
    this.checkRoundEndConditions();
  }

  enforceArenaBounds(fighter) {
    const halfWidth = fighter.width / 2;
    if (fighter.x - halfWidth < this.bounds.left) {
      fighter.x = this.bounds.left + halfWidth;
      fighter.vx = 0;
    } else if (fighter.x + halfWidth > this.bounds.right) {
      fighter.x = this.bounds.right - halfWidth;
      fighter.vx = 0;
    }

    if (fighter.y > this.bounds.floor) {
      fighter.y = this.bounds.floor;
      fighter.vy = 0;
      fighter.isGrounded = true;
    }
  }

  resolveFighterPushback(f1, f2) {
    const minDistance = (f1.width + f2.width) * 0.45;
    const dx = f2.x - f1.x;
    const distance = Math.abs(dx);

    if (distance < minDistance) {
      const overlap = minDistance - distance;
      const pushDirection = dx >= 0 ? 1 : -1;
      const halfOverlap = overlap / 2;

      // Check corner conditions
      const f1AtLeftCorner = (f1.x - f1.width / 2) <= this.bounds.left + 5;
      const f1AtRightCorner = (f1.x + f1.width / 2) >= this.bounds.right - 5;
      const f2AtLeftCorner = (f2.x - f2.width / 2) <= this.bounds.left + 5;
      const f2AtRightCorner = (f2.x + f2.width / 2) >= this.bounds.right - 5;

      if (f1AtLeftCorner || f1AtRightCorner) {
        f2.x += pushDirection * overlap;
      } else if (f2AtLeftCorner || f2AtRightCorner) {
        f1.x -= pushDirection * overlap;
      } else {
        f1.x -= pushDirection * halfOverlap;
        f2.x += pushDirection * halfOverlap;
      }
    }
  }

  checkAttackCollisions(attacker, defender) {
    const hitbox = attacker.getHitbox();
    if (!hitbox || attacker.hasHitCurrentAttack) return;

    const hurtbox = defender.getHurtbox();

    // Axis-Aligned Bounding Box (AABB) intersection check
    const isIntersecting = (
      hitbox.x < hurtbox.x + hurtbox.width &&
      hitbox.x + hitbox.width > hurtbox.x &&
      hitbox.y < hurtbox.y + hurtbox.height &&
      hitbox.y + hitbox.height > hurtbox.y
    );

    if (isIntersecting) {
      attacker.registerSuccessfulHit(hitbox.attack);
      const isBlocked = defender.isBlocking && defender.isGrounded && defender.state !== FighterState.HIT;
      const result = defender.takeHit(
        hitbox.attack.damage,
        isBlocked ? hitbox.attack.blockstun : hitbox.attack.hitstun,
        hitbox.attack.knockback,
        isBlocked
      );

      // Trigger callbacks
      const impactPoint = {
        x: (hitbox.x + hitbox.width / 2 + hurtbox.x + hurtbox.width / 2) / 2,
        y: (hitbox.y + hitbox.height / 2 + hurtbox.y + hurtbox.height / 2) / 2
      };

      this.onHitCallbacks.forEach(cb => cb({
        attacker,
        defender,
        attack: hitbox.attack,
        blocked: isBlocked,
        damage: result.damage,
        point: impactPoint
      }));
    }
  }

  checkRoundEndConditions() {
    const p1Dead = this.fighter1.health <= 0;
    const p2Dead = this.fighter2.health <= 0;
    const timeOut = this.roundTicks <= 0;

    if (p1Dead || p2Dead || timeOut) {
      this.state = MatchState.ROUND_OVER;
      this.stateTimer = 150; // 2.5 second victory fanfare before next round

      let roundWinner = null;
      if (p1Dead && !p2Dead) {
        roundWinner = this.fighter2;
        this.p2RoundWins++;
        this.fighter2.changeState(FighterState.VICTORY);
      } else if (p2Dead && !p1Dead) {
        roundWinner = this.fighter1;
        this.p1RoundWins++;
        this.fighter1.changeState(FighterState.VICTORY);
      } else if (timeOut) {
        if (this.fighter1.health > this.fighter2.health) {
          roundWinner = this.fighter1;
          this.p1RoundWins++;
          this.fighter1.changeState(FighterState.VICTORY);
        } else if (this.fighter2.health > this.fighter1.health) {
          roundWinner = this.fighter2;
          this.p2RoundWins++;
          this.fighter2.changeState(FighterState.VICTORY);
        } else {
          // Double Draw
          this.p1RoundWins++;
          this.p2RoundWins++;
        }
      }

      this.onRoundEndCallbacks.forEach(cb => cb({
        round: this.currentRound,
        winner: roundWinner,
        p1Wins: this.p1RoundWins,
        p2Wins: this.p2RoundWins,
        timeOut
      }));
    }
  }
}

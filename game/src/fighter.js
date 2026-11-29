// Fighter entity class v1.0.3 - Fine-tuned collision boxes and hitstop feel
import {
  FLOOR_Y, GRAVITY, MAX_HEALTH, MAX_SUPER, WIDTH,
  FIGHTER_KAGE, FIGHTER_TITAN,
  STATE_IDLE, STATE_WALK, STATE_JUMP, STATE_CROUCH, STATE_GUARD,
  STATE_JAB, STATE_KICK, STATE_SPECIAL, STATE_HITSTUN, STATE_KNOCKDOWN, STATE_VICTORY
} from './config.js';
import { playSound } from './audio.js';

export class Fighter {
  constructor(id, type, x, facing) {
    this.id = id; // 1 or 2
    this.type = type; // 'kage' or 'titan'
    this.x = x;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.facing = facing; // 1 (right) or -1 (left)
    this.state = STATE_IDLE;
    this.stateTimer = 0;
    this.health = MAX_HEALTH;
    this.lagHealth = MAX_HEALTH;
    this.superMeter = 20;
    this.roundsWon = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.isGuarding = false;
    this.hitstop = 0;

    // Dimensions
    this.width = type === FIGHTER_KAGE ? 48 : 58;
    this.height = type === FIGHTER_KAGE ? 96 : 108;
    this.speed = type === FIGHTER_KAGE ? 4.8 : 3.6;
  }

  update(inputs, opponent, spawnProjectile) {
    if (this.hitstop > 0) {
      this.hitstop -= 1;
      return;
    }

    this.stateTimer += 1;
    if (this.comboTimer > 0) {
      this.comboTimer -= 1;
      if (this.comboTimer === 0) this.combo = 0;
    }

    // Health lag bar catchup
    if (this.lagHealth > this.health) {
      this.lagHealth -= 0.5;
    }

    // Facing direction auto-align when idle/walk
    if (this.state === STATE_IDLE || this.state === STATE_WALK) {
      this.facing = this.x < opponent.x ? 1 : -1;
    }

    // State machine updates
    switch (this.state) {
      case STATE_IDLE:
      case STATE_WALK:
        this.handleMovement(inputs);
        this.handleAttacks(inputs, spawnProjectile);
        break;

      case STATE_JUMP:
        this.vy += GRAVITY;
        this.y += this.vy;
        this.x += this.vx;
        if (this.y >= FLOOR_Y) {
          this.y = FLOOR_Y;
          this.vy = 0;
          this.vx = 0;
          this.state = STATE_IDLE;
        }
        break;

      case STATE_CROUCH:
      case STATE_GUARD:
        if (!inputs.crouch && !inputs.guard) this.state = STATE_IDLE;
        this.handleAttacks(inputs, spawnProjectile);
        break;

      case STATE_JAB:
        if (this.stateTimer >= (this.type === FIGHTER_KAGE ? 14 : 18)) {
          this.state = STATE_IDLE;
        }
        break;

      case STATE_KICK:
        if (this.stateTimer >= (this.type === FIGHTER_KAGE ? 22 : 28)) {
          this.state = STATE_IDLE;
        }
        break;

      case STATE_SPECIAL:
        if (this.stateTimer >= 32) {
          this.state = STATE_IDLE;
        }
        break;

      case STATE_HITSTUN:
        this.x += this.vx;
        this.vx *= 0.85;
        if (this.stateTimer >= 16) {
          this.state = STATE_IDLE;
          this.vx = 0;
        }
        break;

      case STATE_KNOCKDOWN:
        this.x += this.vx;
        this.vy += GRAVITY;
        this.y += this.vy;
        if (this.y >= FLOOR_Y) {
          this.y = FLOOR_Y;
          this.vy = 0;
          this.vx *= 0.6;
        }
        if (this.stateTimer >= 45) {
          this.state = STATE_IDLE;
        }
        break;
    }

    // Stage boundary clamps
    this.x = Math.max(50, Math.min(WIDTH - 50, this.x));
  }

  handleMovement(inputs) {
    this.isGuarding = false;
    if (inputs.jump && this.y >= FLOOR_Y) {
      this.state = STATE_JUMP;
      this.vy = -16;
      this.vx = (inputs.right ? 1 : inputs.left ? -1 : 0) * this.speed;
      return;
    }

    if (inputs.crouch || inputs.guard) {
      this.state = STATE_GUARD;
      this.isGuarding = true;
      this.vx = 0;
      return;
    }

    if (inputs.left) {
      this.vx = -this.speed;
      this.state = STATE_WALK;
      // Auto-guard if holding back away from opponent
      if (this.facing === 1) this.isGuarding = true;
    } else if (inputs.right) {
      this.vx = this.speed;
      this.state = STATE_WALK;
      if (this.facing === -1) this.isGuarding = true;
    } else {
      this.vx = 0;
      this.state = STATE_IDLE;
    }

    this.x += this.vx;
  }

  handleAttacks(inputs, spawnProjectile) {
    if (inputs.jab) {
      this.state = STATE_JAB;
      this.stateTimer = 0;
      this.vx = 0;
      playSound('jab');
    } else if (inputs.kick) {
      this.state = STATE_KICK;
      this.stateTimer = 0;
      this.vx = 0;
      playSound('kick');
    } else if (inputs.special) {
      this.state = STATE_SPECIAL;
      this.stateTimer = 0;
      this.vx = 0;
      playSound('special');
      if (spawnProjectile) {
        const projX = this.x + (this.width / 2 + 10) * this.facing;
        const projY = this.y - this.height * 0.6;
        spawnProjectile(this.id, projX, projY, this.facing, this.type === FIGHTER_KAGE ? 'shuriken' : 'magma');
      }
    }
  }

  getHurtbox() {
    const crouchFactor = this.state === STATE_CROUCH || this.state === STATE_GUARD ? 0.7 : 1.0;
    const h = this.height * crouchFactor;
    return {
      x: this.x - this.width / 2,
      y: this.y - h,
      w: this.width,
      h: h
    };
  }

  getHitbox() {
    if (this.state === STATE_JAB && this.stateTimer >= 4 && this.stateTimer <= 9) {
      const reach = this.type === FIGHTER_KAGE ? 42 : 36;
      return {
        x: this.facing === 1 ? this.x + 10 : this.x - 10 - reach,
        y: this.y - this.height * 0.72,
        w: reach,
        h: 22,
        damage: 8,
        type: 'jab'
      };
    }

    if (this.state === STATE_KICK && this.stateTimer >= 7 && this.stateTimer <= 14) {
      const reach = this.type === FIGHTER_KAGE ? 58 : 50;
      return {
        x: this.facing === 1 ? this.x + 10 : this.x - 10 - reach,
        y: this.y - this.height * 0.55,
        w: reach,
        h: 26,
        damage: 16,
        type: 'kick'
      };
    }

    return null;
  }

  receiveHit(damage, hitType, attackerX, isKnockdown = false) {
    if (this.isGuarding) {
      const guardedDamage = Math.max(1, Math.floor(damage * 0.2));
      this.health = Math.max(0, this.health - guardedDamage);
      this.superMeter = Math.min(MAX_SUPER, this.superMeter + 4);
      this.hitstop = 3;
      playSound('block');
      return { blocked: true, damage: guardedDamage };
    }

    this.health = Math.max(0, this.health - damage);
    this.superMeter = Math.min(MAX_SUPER, this.superMeter + 8);
    this.hitstop = 5;
    this.stateTimer = 0;
    const knockDir = this.x > attackerX ? 1 : -1;

    if (isKnockdown || this.health <= 0) {
      this.state = STATE_KNOCKDOWN;
      this.vx = knockDir * 6;
      this.vy = -8;
    } else {
      this.state = STATE_HITSTUN;
      this.vx = knockDir * 3.5;
    }

    return { blocked: false, damage };
  }
}

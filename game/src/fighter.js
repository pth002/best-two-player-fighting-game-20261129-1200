/**
 * Cyber Clash - Core Fighter Engine Module
 * Represents a character in the combat arena with physics, state machine,
 * attack frame data, hitboxes/hurtboxes, hitstun, and combo mechanics.
 */

export const FighterState = {
  IDLE: 'idle',
  WALK_FORWARD: 'walk_forward',
  WALK_BACK: 'walk_back',
  JUMP: 'jump',
  CROUCH: 'crouch',
  ATTACK_LIGHT: 'attack_light',
  ATTACK_HEAVY: 'attack_heavy',
  ATTACK_SPECIAL: 'attack_special',
  BLOCK: 'block',
  HIT: 'hit',
  KNOCKDOWN: 'knockdown',
  VICTORY: 'victory',
  DEFEAT: 'defeat'
};

export const AttackData = {
  [FighterState.ATTACK_LIGHT]: {
    name: 'Cyber Jab',
    startup: 4,
    active: 4,
    recovery: 8,
    damage: 6,
    meterGain: 5,
    hitstun: 14,
    blockstun: 8,
    knockback: { x: 3.5, y: 0 },
    hitbox: { offsetX: 35, offsetY: -55, width: 35, height: 20 },
    canCancelInto: [FighterState.ATTACK_HEAVY, FighterState.ATTACK_SPECIAL]
  },
  [FighterState.ATTACK_HEAVY]: {
    name: 'Plasma Slash',
    startup: 9,
    active: 6,
    recovery: 16,
    damage: 16,
    meterGain: 12,
    hitstun: 22,
    blockstun: 12,
    knockback: { x: 7.0, y: -2.0 },
    hitbox: { offsetX: 42, offsetY: -60, width: 50, height: 32 },
    canCancelInto: [FighterState.ATTACK_SPECIAL]
  },
  [FighterState.ATTACK_SPECIAL]: {
    name: 'Overdrive Surge',
    startup: 12,
    active: 8,
    recovery: 22,
    damage: 28,
    meterCost: 35,
    meterGain: 0,
    hitstun: 30,
    blockstun: 16,
    knockback: { x: 11.0, y: -6.5 },
    hitbox: { offsetX: 48, offsetY: -70, width: 65, height: 50 },
    canCancelInto: []
  }
};

export class Fighter {
  constructor(options = {}) {
    this.id = options.id || 'p1';
    this.name = options.name || 'Striker-01';
    this.palette = options.palette || {
      primary: '#00f0ff',
      secondary: '#ff0077',
      glow: '#00ffff'
    };

    // Position & Spatial Physics
    this.x = options.x ?? 200;
    this.y = options.y ?? 420;
    this.groundY = options.groundY ?? 420;
    this.vx = 0;
    this.vy = 0;
    this.speed = options.speed ?? 4.8;
    this.jumpForce = options.jumpForce ?? -13.8; // Tuned jump velocity for crisper aerial arc
    this.gravity = options.gravity ?? 0.65;
    this.facing = options.facing ?? 1; // 1 = facing right, -1 = facing left

    // Body Dimensions for Hurtboxes
    this.width = 46;
    this.height = 92;

    // Vitals & Stats
    this.maxHealth = options.maxHealth ?? 100;
    this.health = this.maxHealth;
    this.maxMeter = 100;
    this.meter = options.startMeter ?? 20;

    // State Machine
    this.state = FighterState.IDLE;
    this.stateFrame = 0;
    this.isGrounded = true;
    this.isBlocking = false;
    this.hitstunFrames = 0;
    this.blockstunFrames = 0;
    this.hasHitCurrentAttack = false;

    // Combos & Scoring
    this.comboHits = 0;
    this.comboDamage = 0;
    this.comboTimer = 0;

    // Input buffer
    this.inputBuffer = [];
    this.opponent = null;
  }

  setOpponent(otherFighter) {
    this.opponent = otherFighter;
  }

  getHurtbox() {
    return {
      x: this.x - this.width / 2,
      y: this.y - this.height,
      width: this.width,
      height: this.height
    };
  }

  getHitbox() {
    const atk = AttackData[this.state];
    if (!atk) return null;

    // Check if attack is currently active
    const isActive = this.stateFrame >= atk.startup && this.stateFrame < (atk.startup + atk.active);
    if (!isActive) return null;

    const hb = atk.hitbox;
    const boxX = this.facing === 1
      ? this.x + hb.offsetX
      : this.x - hb.offsetX - hb.width;

    return {
      x: boxX,
      y: this.y + hb.offsetY,
      width: hb.width,
      height: hb.height,
      attack: atk
    };
  }

  update(inputs = {}) {
    this.stateFrame++;

    // Decay combo counter if inactive
    if (this.comboTimer > 0) {
      this.comboTimer--;
      if (this.comboTimer <= 0) {
        this.comboHits = 0;
        this.comboDamage = 0;
      }
    }

    // Facing direction auto-lock to opponent if not attacking or in hitstun
    if (this.opponent && this.canTurn()) {
      if (this.x < this.opponent.x) {
        this.facing = 1;
      } else if (this.x > this.opponent.x) {
        this.facing = -1;
      }
    }

    // Process State updates
    this.handleStateLogic(inputs);

    // Apply Physics
    this.applyPhysics();
  }

  canTurn() {
    return (
      this.state === FighterState.IDLE ||
      this.state === FighterState.WALK_FORWARD ||
      this.state === FighterState.WALK_BACK ||
      this.state === FighterState.CROUCH
    );
  }

  canCancel() {
    const atk = AttackData[this.state];
    if (!atk) return false;
    // Allow cancels during active or recovery if attack connected
    return this.hasHitCurrentAttack && this.stateFrame >= (atk.startup + 1);
  }

  handleStateLogic(inputs) {
    // Hitstun and Knockdown recovery
    if (this.state === FighterState.HIT) {
      this.hitstunFrames--;
      if (this.hitstunFrames <= 0) {
        this.changeState(FighterState.IDLE);
      }
      return;
    }

    if (this.state === FighterState.KNOCKDOWN) {
      if (this.stateFrame > 35) {
        this.changeState(FighterState.IDLE);
      }
      return;
    }

    // Blockstun recovery
    if (this.state === FighterState.BLOCK) {
      this.blockstunFrames--;
      if (this.blockstunFrames <= 0) {
        this.changeState(FighterState.IDLE);
      }
      return;
    }

    // Attack state life cycle
    if (this.isAttacking()) {
      const atk = AttackData[this.state];
      const totalFrames = atk.startup + atk.active + atk.recovery;

      // Check attack cancel options
      if (this.canCancel()) {
        if (inputs.special && atk.canCancelInto.includes(FighterState.ATTACK_SPECIAL)) {
          if (this.meter >= AttackData[FighterState.ATTACK_SPECIAL].meterCost) {
            this.executeAttack(FighterState.ATTACK_SPECIAL);
            return;
          }
        }
        if (inputs.heavy && atk.canCancelInto.includes(FighterState.ATTACK_HEAVY)) {
          this.executeAttack(FighterState.ATTACK_HEAVY);
          return;
        }
      }

      if (this.stateFrame >= totalFrames) {
        this.changeState(this.isGrounded ? FighterState.IDLE : FighterState.JUMP);
      }
      return;
    }

    // Grounded action branch
    if (this.isGrounded) {
      // Attacks
      if (inputs.special && this.meter >= AttackData[FighterState.ATTACK_SPECIAL].meterCost) {
        this.executeAttack(FighterState.ATTACK_SPECIAL);
        return;
      }
      if (inputs.heavy) {
        this.executeAttack(FighterState.ATTACK_HEAVY);
        return;
      }
      if (inputs.light) {
        this.executeAttack(FighterState.ATTACK_LIGHT);
        return;
      }

      // Jump
      if (inputs.up) {
        this.vy = this.jumpForce;
        this.isGrounded = false;
        this.changeState(FighterState.JUMP);
        if (inputs.right) this.vx = this.speed * 0.85;
        else if (inputs.left) this.vx = -this.speed * 0.85;
        return;
      }

      // Crouch & Block
      if (inputs.down) {
        this.vx = 0;
        this.changeState(FighterState.CROUCH);
        return;
      }

      // Walk / Block (Hold away from opponent)
      const movingAway = (this.facing === 1 && inputs.left) || (this.facing === -1 && inputs.right);
      const movingToward = (this.facing === 1 && inputs.right) || (this.facing === -1 && inputs.left);

      if (movingToward) {
        this.vx = this.facing * this.speed;
        this.changeState(FighterState.WALK_FORWARD);
      } else if (movingAway) {
        this.vx = -this.facing * (this.speed * 0.65);
        this.isBlocking = true;
        this.changeState(FighterState.WALK_BACK);
      } else {
        this.vx = 0;
        this.isBlocking = false;
        this.changeState(FighterState.IDLE);
      }
    } else {
      // Airborne attacks
      if (inputs.heavy) {
        this.executeAttack(FighterState.ATTACK_HEAVY);
      } else if (inputs.light) {
        this.executeAttack(FighterState.ATTACK_LIGHT);
      }
    }
  }

  executeAttack(attackType) {
    const atk = AttackData[attackType];
    if (atk.meterCost) {
      this.meter = Math.max(0, this.meter - atk.meterCost);
    }
    this.hasHitCurrentAttack = false;
    this.changeState(attackType);
  }

  isAttacking() {
    return (
      this.state === FighterState.ATTACK_LIGHT ||
      this.state === FighterState.ATTACK_HEAVY ||
      this.state === FighterState.ATTACK_SPECIAL
    );
  }

  changeState(newState) {
    if (this.state === newState) return;
    this.state = newState;
    this.stateFrame = 0;
    if (!this.isAttacking()) {
      this.hasHitCurrentAttack = false;
    }
  }

  applyPhysics() {
    this.x += this.vx;
    this.y += this.vy;

    // Gravity
    if (!this.isGrounded) {
      this.vy += this.gravity;
      if (this.y >= this.groundY) {
        this.y = this.groundY;
        this.vy = 0;
        this.isGrounded = true;
        if (this.state === FighterState.JUMP) {
          this.changeState(FighterState.IDLE);
        }
      }
    }

    // Arena horizontal bounds
    const arenaMinX = 50;
    const arenaMaxX = 750;
    if (this.x < arenaMinX) this.x = arenaMinX;
    if (this.x > arenaMaxX) this.x = arenaMaxX;
  }

  takeHit(damage, hitstun, knockback, isBlocked = false) {
    if (isBlocked) {
      const chipDamage = Math.floor(damage * 0.15);
      this.health = Math.max(0, this.health - chipDamage);
      this.blockstunFrames = Math.floor(hitstun * 0.6);
      this.vx = (this.facing === 1 ? -1 : 1) * (knockback.x * 0.5);
      this.changeState(FighterState.BLOCK);
      this.gainMeter(3);
      return { blocked: true, damage: chipDamage };
    }

    this.health = Math.max(0, this.health - damage);
    this.hitstunFrames = hitstun;
    this.vx = (this.facing === 1 ? -1 : 1) * knockback.x;
    this.vy = knockback.y;

    if (knockback.y < 0) {
      this.isGrounded = false;
    }

    if (this.health <= 0) {
      this.changeState(FighterState.DEFEAT);
    } else if (knockback.y <= -4) {
      this.changeState(FighterState.KNOCKDOWN);
    } else {
      this.changeState(FighterState.HIT);
    }

    this.gainMeter(5);
    return { blocked: false, damage };
  }

  registerSuccessfulHit(attack) {
    this.hasHitCurrentAttack = true;
    this.comboHits++;
    this.comboDamage += attack.damage;
    this.comboTimer = 60; // 1 second combo window
    this.gainMeter(attack.meterGain);
  }

  gainMeter(amount) {
    this.meter = Math.min(this.maxMeter, this.meter + amount);
  }
}

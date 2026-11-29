import { FLOOR_Y, WIDTH } from './config.js';

export class Projectile {
  constructor(ownerId, x, y, dir, type) {
    this.ownerId = ownerId;
    this.x = x;
    this.y = y;
    this.dir = dir; // 1 or -1
    this.type = type; // 'shuriken' or 'magma'
    this.vx = (type === 'shuriken' ? 9.5 : 7.0) * dir;
    this.radius = type === 'shuriken' ? 14 : 20;
    this.damage = type === 'shuriken' ? 12 : 18;
    this.active = true;
    this.age = 0;
  }

  update() {
    this.x += this.vx;
    this.age += 1;
    if (this.x < -50 || this.x > WIDTH + 50) {
      this.active = false;
    }
  }

  getHitbox() {
    return {
      x: this.x - this.radius,
      y: this.y - this.radius,
      w: this.radius * 2,
      h: this.radius * 2
    };
  }
}

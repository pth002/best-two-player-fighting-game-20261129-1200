import { GameWorld } from './world.js';
import { Projectile } from './projectiles.js';

export function stageShot(name, world) {
  if (name === 'start') {
    world.state = 'title';
    world.message = 'CYBER STRIKE: NEON DUEL';
    world.timer = 60;
    world.p1.x = 300;
    world.p2.x = 660;
  } else if (name === 'play') {
    world.state = 'fight';
    world.round = 1;
    world.timer = 47;
    world.p1.health = 82;
    world.p1.lagHealth = 88;
    world.p1.x = 380;
    world.p1.state = 'kick';
    world.p1.combo = 3;

    world.p2.health = 54;
    world.p2.lagHealth = 68;
    world.p2.x = 450;
    world.p2.state = 'hitstun';

    world.projectiles = [
      new Projectile(1, 620, 360, 1, 'shuriken')
    ];
    world.particles.spawnHit(450, 380, '#ff4400', 16);
    world.message = '';
  } else if (name === 'end') {
    world.state = 'victory';
    world.round = 2;
    world.timer = 18;
    world.p1.health = 65;
    world.p1.roundsWon = 2;
    world.p1.state = 'idle';
    world.p1.x = 340;

    world.p2.health = 0;
    world.p2.lagHealth = 12;
    world.p2.roundsWon = 1;
    world.p2.state = 'knockdown';
    world.p2.x = 650;
    world.p2.y = 460;

    world.winner = 'PLAYER 1 (KAGE)';
    world.message = 'K.O.! PLAYER 1 WINS';
  }
}

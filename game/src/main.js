// Cyber Strike v1.0.2 - Enhanced input polling and collision fidelity
import { GameWorld } from './world.js';
import { GameRenderer } from './render.js';
import { InputManager } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const world = new GameWorld();
const renderer = new GameRenderer(canvas);
const inputMgr = new InputManager();

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');

if (shot) {
  stageShot(shot, world);
  let frames = 0;
  function renderShot() {
    renderer.draw(world);
    frames += 1;
    if (frames < 3) {
      requestAnimationFrame(renderShot);
    } else {
      window.__shotReady = true;
    }
  }
  requestAnimationFrame(renderShot);
} else {
  function loop() {
    world.update(inputMgr);
    renderer.draw(world);
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);
}

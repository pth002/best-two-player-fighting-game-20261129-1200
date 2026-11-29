export class InputManager {
  constructor() {
    this.keys = new Set();
    window.addEventListener('keydown', (e) => {
      this.keys.add(e.code);
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
        e.preventDefault();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.code);
    });
  }

  getP1() {
    return {
      left: this.keys.has('KeyA'),
      right: this.keys.has('KeyD'),
      jump: this.keys.has('KeyW'),
      crouch: this.keys.has('KeyS'),
      guard: this.keys.has('KeyS'),
      jab: this.keys.has('KeyJ'),
      kick: this.keys.has('KeyK'),
      special: this.keys.has('KeyL'),
      dash: this.keys.has('KeyU')
    };
  }

  getP2() {
    return {
      left: this.keys.has('ArrowLeft'),
      right: this.keys.has('ArrowRight'),
      jump: this.keys.has('ArrowUp'),
      crouch: this.keys.has('ArrowDown'),
      guard: this.keys.has('ArrowDown'),
      jab: this.keys.has('Numpad1') || this.keys.has('KeyZ') || this.keys.has('KeyI'),
      kick: this.keys.has('Numpad2') || this.keys.has('KeyX') || this.keys.has('KeyO'),
      special: this.keys.has('Numpad3') || this.keys.has('KeyC') || this.keys.has('KeyP'),
      dash: this.keys.has('Numpad4') || this.keys.has('KeyV')
    };
  }

  isStart() {
    return this.keys.has('Space') || this.keys.has('Enter');
  }
}

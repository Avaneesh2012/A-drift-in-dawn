// Boot: loads the designers' sprites, makes placeholder art for the rest, then opens the main menu.
class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  preload() {
    // Nikolai's sprites (see src/sprites.js)
    this.load.image('crate', SPRITES.crate.data);
    this.load.image('ladder', SPRITES.ladder.data);
    this.load.image('start-button', SPRITES.startButton.data);
    this.load.spritesheet('spring', SPRITES.spring.data, {
      frameWidth: SPRITES.spring.width,
      frameHeight: SPRITES.spring.height,
    });
    this.load.spritesheet('elevator', SPRITES.elevator.data, {
      frameWidth: SPRITES.elevator.width,
      frameHeight: SPRITES.elevator.height,
    });
    this.load.image('elevator-top', SPRITES.elevatorTop.data);
    this.load.image('elevator-cable', SPRITES.elevatorCable.data);
  }

  create() {
    // Placeholder art: colored 16x16 boxes in the game's palette.
    this.makeBox('player', TILE, TILE, COLORS.peach, null, COLORS.night);
    this.makeBox('predator', TILE, TILE, COLORS.hotPink, null, COLORS.white);
    this.makeBox('ground', TILE, TILE, COLORS.purple, COLORS.magenta);
    this.makeBox('water', TILE, TILE, COLORS.deepPurple, null);
    this.makeBox('door', TILE, TILE * 2, COLORS.purple, COLORS.salmon);
    this.makeBox('crumble', TILE, TILE, COLORS.purple, COLORS.salmon);
    this.makeThorns();

    // Spring: squash, then spring open, then back to resting
    this.anims.create({
      key: 'spring-bounce',
      frames: this.anims.generateFrameNumbers('spring', { frames: [1, 2, 3, 4, 5, 6, 7, 0] }),
      frameRate: 24,
    });

    // Elevator: the gear turns while it moves (frame 0 is the still frame)
    this.anims.create({
      key: 'elevator-move',
      frames: this.anims.generateFrameNumbers('elevator', { frames: [1, 2, 3, 4] }),
      frameRate: 10,
      repeat: -1,
    });

    this.scene.start('Menu');
  }

  // Draws a filled box with an optional border and an optional "eye" on the right side,
  // so you can tell which way characters face.
  makeBox(key, width, height, fill, border, eye) {
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(fill, 1);
    g.fillRect(0, 0, width, height);
    if (border !== null && border !== undefined) {
      g.lineStyle(1, border, 1);
      g.strokeRect(0.5, 0.5, width - 1, height - 1);
    }
    if (eye !== undefined) {
      g.fillStyle(eye, 1);
      g.fillRect(width - 6, 4, 3, 3);
    }
    if (key === 'door') {
      g.fillStyle(COLORS.peach, 1); // door knob
      g.fillRect(width - 5, height / 2, 2, 2);
    }
    if (key === 'crumble') {
      g.fillStyle(COLORS.night, 1); // cracks
      g.fillRect(4, 2, 1, 5);
      g.fillRect(5, 6, 3, 1);
      g.fillRect(10, 8, 1, 6);
      g.fillRect(8, 11, 2, 1);
    }
    if (key === 'water') {
      g.fillStyle(COLORS.salmon, 1); // a little wave line on top
      g.fillRect(0, 0, width, 1);
      g.fillRect(3, 3, 4, 1);
      g.fillRect(10, 6, 3, 1);
    }
    g.generateTexture(key, width, height);
    g.destroy();
  }

  // Thorns: three pink spikes with pale tips
  makeThorns() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(COLORS.magenta, 1);
    g.fillTriangle(0, 16, 2.5, 8, 5, 16);
    g.fillTriangle(5, 16, 8, 6, 11, 16);
    g.fillTriangle(11, 16, 13.5, 8, 16, 16);
    g.fillStyle(COLORS.peach, 1);
    g.fillRect(2, 8, 1, 2);
    g.fillRect(7, 6, 2, 2);
    g.fillRect(13, 8, 1, 2);
    g.generateTexture('thorns', TILE, TILE);
    g.destroy();
  }
}

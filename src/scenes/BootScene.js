// Boot: makes the placeholder art, then opens the main menu.
// When the designers' sprites arrive, load them here in preload() instead,
// for example: this.load.aseprite('player', 'assets/player.png', 'assets/player.json');
class BootScene extends Phaser.Scene {
  constructor() {
    super('Boot');
  }

  create() {
    // Placeholder art: colored 16x16 boxes in the game's palette.
    this.makeBox('player', TILE, TILE, COLORS.peach, null, COLORS.night);
    this.makeBox('predator', TILE, TILE, COLORS.hotPink, null, COLORS.white);
    this.makeBox('ground', TILE, TILE, COLORS.purple, COLORS.magenta);
    this.makeBox('bush', TILE, TILE, COLORS.magenta, COLORS.purple);
    this.makeBox('flag', TILE, TILE * 2, COLORS.salmon, COLORS.peach);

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
    g.generateTexture(key, width, height);
    g.destroy();
  }
}

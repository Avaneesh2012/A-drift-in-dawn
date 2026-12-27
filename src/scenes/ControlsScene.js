// Controls screen. TSA requires clear directions and a list of controls,
// so keep this up to date as controls change.
class ControlsScene extends Phaser.Scene {
  constructor() {
    super('Controls');
  }

  create() {
    const cx = GAME_WIDTH / 2;

    this.add.text(cx, 40, 'CONTROLS', { ...FONT, fontSize: '18px', color: TEXT_COLORS.hotPink }).setOrigin(0.5);

    const controls = [
      ['Move', 'Arrow keys or A and D'],
      ['Jump', 'Up, W, or Space'],
      ['Sneak', 'Hold Down or S'],
      ['Hide', 'Drop into water'],
      ['Sprint', 'Hold Shift (uses stamina)'],
      ['Climb', 'Up or Down on a vine or ladder'],
      ['Repair ship', 'Hold E at your ship'],
      ['Menu', 'Esc'],
    ];

    controls.forEach(([action, keys], i) => {
      const y = 76 + i * 18;
      this.add.text(cx - 20, y, action, { ...FONT, fontSize: '12px', color: TEXT_COLORS.salmon }).setOrigin(1, 0.5);
      this.add.text(cx, y, keys, { ...FONT, fontSize: '12px' }).setOrigin(0, 0.5);
    });

    this.add
      .text(cx, 230, 'Press Enter or click to go back', { ...FONT, color: TEXT_COLORS.magenta })
      .setOrigin(0.5);

    const back = () => this.scene.start('Menu');
    this.input.keyboard.on('keydown-ENTER', back);
    this.input.keyboard.on('keydown-ESC', back);
    this.input.on('pointerdown', back);
  }
}

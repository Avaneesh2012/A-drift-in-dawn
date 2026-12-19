// Main menu: New Game, Continue, Controls.
// Use the arrow keys (or W/S) and Enter, or click with the mouse.
class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    const cx = GAME_WIDTH / 2;

    this.add.text(cx, 64, 'A DRIFT IN DAWN', { ...FONT, fontSize: '24px', color: TEXT_COLORS.hotPink }).setOrigin(0.5);
    this.add.text(cx, 90, 'placeholder build', { ...FONT, color: TEXT_COLORS.magenta }).setOrigin(0.5);

    // action: null means the button is not working yet
    this.options = [
      { label: 'New Game', action: () => this.scene.start('TestLevel') },
      { label: 'Continue', action: null }, // Retesh: connect this to the save system
      { label: 'Controls', action: () => this.scene.start('Controls') },
    ];

    this.items = this.options.map((option, i) =>
      this.add
        .text(cx, 140 + i * 22, option.label, { ...FONT, fontSize: '14px' })
        .setOrigin(0.5)
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.select(i))
        .on('pointerdown', () => this.choose(i))
    );

    this.select(0);

    const keyboard = this.input.keyboard;
    keyboard.on('keydown-UP', () => this.move(-1));
    keyboard.on('keydown-W', () => this.move(-1));
    keyboard.on('keydown-DOWN', () => this.move(1));
    keyboard.on('keydown-S', () => this.move(1));
    keyboard.on('keydown-ENTER', () => this.choose(this.selected));
    keyboard.on('keydown-SPACE', () => this.choose(this.selected));
  }

  move(step) {
    this.select(Phaser.Math.Wrap(this.selected + step, 0, this.options.length));
  }

  select(index) {
    this.selected = index;
    this.items.forEach((item, i) => {
      const option = this.options[i];
      const isSelected = i === index;
      item.setText(isSelected ? `> ${option.label} <` : option.label);
      if (!option.action) {
        item.setColor(TEXT_COLORS.purple); // greyed out
      } else {
        item.setColor(isSelected ? TEXT_COLORS.hotPink : TEXT_COLORS.peach);
      }
    });
  }

  choose(index) {
    const action = this.options[index].action;
    if (action) action();
  }
}

// Main menu: Start, Tutorial, Continue, Controls.
// Use the arrow keys (or W/S) and Enter, or click with the mouse.
class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    const cx = GAME_WIDTH / 2;

    this.add.text(cx, 64, 'A DRIFT IN DAWN', { ...FONT, fontSize: '24px', color: TEXT_COLORS.hotPink }).setOrigin(0.5);
    this.add.text(cx, 90, 'placeholder build', { ...FONT, color: TEXT_COLORS.magenta }).setOrigin(0.5);

    // image: a designer's button sprite (otherwise the label is shown as text)
    // action: null means the button is not working yet
    this.options = [
      { label: 'Start', image: 'start-button', y: 136, action: () => this.scene.start('TestLevel') },
      { label: 'Tutorial', y: 164, action: () => this.scene.start('Tutorial') },
      { label: 'Continue', y: 186, action: null }, // Retesh: connect this to the save system
      { label: 'Controls', y: 208, action: () => this.scene.start('Controls') },
      { label: 'Level 3', y: 230, action: () => this.scene.start('Level3') },
    ];

    this.items = this.options.map((option, i) => {
      const item = option.image
        ? this.add.image(cx, option.y, option.image)
        : this.add.text(cx, option.y, option.label, { ...FONT, fontSize: '14px' }).setOrigin(0.5);
      return item
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.select(i))
        .on('pointerdown', () => this.choose(i));
    });

    // Arrows on both sides of the selected button
    const arrowStyle = { ...FONT, fontSize: '14px', color: TEXT_COLORS.hotPink };
    this.leftArrow = this.add.text(0, 0, '>', arrowStyle).setOrigin(1, 0.5);
    this.rightArrow = this.add.text(0, 0, '<', arrowStyle).setOrigin(0, 0.5);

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
      if (option.image) {
        item.setAlpha(isSelected ? 1 : 0.7); // the sprite dims when it isn't selected
      } else if (!option.action) {
        item.setColor(TEXT_COLORS.purple); // greyed out
      } else {
        item.setColor(isSelected ? TEXT_COLORS.hotPink : TEXT_COLORS.peach);
      }
    });
    const chosen = this.items[index];
    const gap = 6;
    this.leftArrow.setPosition(chosen.x - chosen.displayWidth / 2 - gap, chosen.y);
    this.rightArrow.setPosition(chosen.x + chosen.displayWidth / 2 + gap, chosen.y);
  }

  choose(index) {
    const action = this.options[index].action;
    if (action) action();
  }
}

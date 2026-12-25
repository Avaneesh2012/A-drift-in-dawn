// Main menu: Start, Tutorial, Continue, Controls.
// Use the arrow keys (or W/S) and Enter, or click with the mouse.
class MenuScene extends Phaser.Scene {
  constructor() {
    super('Menu');
  }

  create() {
    // Niko's title screen art: the scene behind, his title on the right, the menu under it
    this.add.image(0, 0, 'menu-background').setOrigin(0, 0);
    this.add.image(266, 8, 'menu-title').setOrigin(0, 0);
    const cx = 358; // middle of the title
    this.add.rectangle(cx, 177, 124, 118, COLORS.night, 0.6); // dark panel so the words show up on the hills

    // image: a designer's button sprite (otherwise the label is shown as text)
    // action: null means the button is not working yet
    this.options = [
      { label: 'Start', image: 'start-button', y: 132, action: () => this.scene.start('TestLevel') },
      { label: 'Tutorial', y: 158, action: () => this.scene.start('Tutorial') },
      { label: 'Continue', y: 180, action: null }, // Retesh: connect this to the save system
      { label: 'Controls', y: 202, action: () => this.scene.start('Controls') },
      { label: 'Level 3', y: 224, action: () => this.scene.start('Level3') },
    ];

    this.items = this.options.map((option, i) => {
      const item = option.image
        ? this.add.image(cx, option.y, option.image)
        : this.add.text(cx, option.y, option.label, { ...FONT, fontSize: '14px', stroke: TEXT_COLORS.night, strokeThickness: 3 }).setOrigin(0.5);
      return item
        .setInteractive({ useHandCursor: true })
        .on('pointerover', () => this.select(i))
        .on('pointerdown', () => this.choose(i));
    });

    // Arrows on both sides of the selected button
    const arrowStyle = { ...FONT, fontSize: '14px', color: TEXT_COLORS.hotPink, stroke: TEXT_COLORS.night, strokeThickness: 3 };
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

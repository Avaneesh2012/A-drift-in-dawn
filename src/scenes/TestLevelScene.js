// Test level: a small stealth level to try out movement, hiding, stamina and predators.
// Everything here uses placeholder boxes. The real Predator Lands level will replace it.

// Level map. Each character is one 16x16 tile:
//   .  empty       #  ground      P  player start
//   B  bush        E  predator    F  finish flag
//   C  crate (push it, stand on it)
//   L  ladder (bottom of the ladder; it reaches up 8 tiles)
//   J  spring (jump pad)
// Edit the map to change the level. Keep every row the same length.
// Tip: bushes go inside a predator's patrol path, so it walks past you while you hide.

// Add ?test to the end of the game's link to turn off predator vision while testing.
const TEST_MODE = new URLSearchParams(window.location.search).has('test');

const TEST_LEVEL = [
  '............................................................',
  '............................................................',
  '............................................................',
  '............................................................',
  '............................................................',
  '............................................................',
  '............................................................',
  '........................................####................',
  '............................................................',
  '...............................####.........................',
  '............................................................',
  '............................................................',
  '.........................####...............................',
  '............................................................',
  '..P.........BB.E....C.BB.....L.........J...BBE....BB.....F..',
  '###################################...######################',
  '###################################...######################',
];

class TestLevelScene extends Phaser.Scene {
  constructor() {
    super('TestLevel');
  }

  create() {
    const worldWidth = TEST_LEVEL[0].length * TILE;
    const worldHeight = TEST_LEVEL.length * TILE;
    this.worldHeight = worldHeight;

    // Falling off the bottom is allowed (that's how pits work)
    this.physics.world.setBounds(0, 0, worldWidth, worldHeight);
    this.physics.world.setBoundsCollision(true, true, true, false);

    this.ground = this.physics.add.staticGroup();
    this.bushes = this.physics.add.staticGroup();
    this.flags = this.physics.add.staticGroup();
    this.ladders = this.physics.add.staticGroup();
    this.springs = this.physics.add.staticGroup();
    this.crates = this.physics.add.group();
    this.predators = [];
    let start = { x: TILE * 2, y: TILE * 10 };

    // Build the level from the map
    TEST_LEVEL.forEach((row, r) => {
      [...row].forEach((cell, c) => {
        const x = c * TILE + TILE / 2;
        const y = r * TILE + TILE / 2;
        if (cell === '#') this.ground.create(x, y, 'ground');
        else if (cell === 'B') this.bushes.create(x, y, 'bush').setDepth(2); // drawn in front of the player
        else if (cell === 'F') this.flags.create(x, y - TILE / 2, 'flag');
        else if (cell === 'E') this.predators.push(this.makePredator(x, y));
        else if (cell === 'P') start = { x, y };
        else if (cell === 'C') this.makeCrate(x, y);
        else if (cell === 'L') this.makeLadder(x, y);
        else if (cell === 'J') this.makeSpring(x, y);
      });
    });

    // Player
    this.player = this.physics.add.sprite(start.x, start.y, 'player').setDepth(1);
    this.player.setCollideWorldBounds(true);
    this.physics.add.collider(this.player, this.ground);
    this.physics.add.overlap(this.player, this.flags, () => this.endLevel('LEVEL COMPLETE', true));

    // Crates: fall onto the ground, the player can push them and stand on them
    this.physics.add.collider(this.crates, this.ground);
    this.physics.add.collider(this.crates, this.crates);
    this.physics.add.collider(this.player, this.crates);

    // Springs: landing on one launches you up
    this.physics.add.overlap(this.player, this.springs, (player, spring) => this.bounce(spring));
    this.climbing = false;

    // Camera follows the player
    this.cameras.main.setBounds(0, 0, worldWidth, worldHeight);
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15);

    // Controls
    this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S,SPACE,SHIFT');
    this.input.keyboard.on('keydown-ESC', () => this.scene.start('Menu'));

    // Jump: remember when a jump key was pressed, so even very quick taps count
    this.jumpPressedAt = -Infinity;
    ['UP', 'W', 'SPACE'].forEach((key) => {
      this.input.keyboard.on(`keydown-${key}`, (event) => {
        if (!event.repeat) this.jumpPressedAt = this.time.now; // holding the key doesn't repeat jumps
      });
    });

    // State
    this.stamina = STAMINA_MAX;
    this.hidden = false;
    this.ended = false;

    // Drawing layers
    this.visionCones = this.add.graphics().setDepth(0);
    this.hud = this.add.graphics().setScrollFactor(0).setDepth(10);
    this.add.text(8, 16, 'STAMINA', { ...FONT, color: TEXT_COLORS.salmon }).setScrollFactor(0).setDepth(10);
    this.statusText = this.add
      .text(GAME_WIDTH - 8, 6, '', { ...FONT, color: TEXT_COLORS.peach })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(10);
    // Control hints at the top of the screen, fading out after 8 seconds
    const hints = this.add
      .text(8, 32, 'Arrows/WASD move   Up/W/Space jump   Hold S sneak (hide in bushes)\nHold Shift sprint   Up/Down climb ladders   Push crates   Esc menu', {
        ...FONT,
        color: TEXT_COLORS.magenta,
      })
      .setScrollFactor(0)
      .setDepth(10);
    this.tweens.add({ targets: hints, alpha: 0, delay: 8000, duration: 1000 });
  }

  // x, y is the center of the map tile. Objects sit on the bottom of their tile.
  makeCrate(x, y) {
    const crate = this.crates.create(x, y, 'crate').setScale(ART_SCALE).setDepth(1);
    crate.setDragX(800); // stops quickly when you stop pushing
    crate.setCollideWorldBounds(true);
  }

  makeLadder(x, y) {
    const bottom = y + TILE / 2;
    const height = TILE * 8; // reaches just above the high platform
    const ladder = this.ladders.create(x, bottom - height / 2, 'ladder');
    ladder.setDisplaySize(SPRITES.ladder.width * ART_SCALE, height).setDepth(0);
    ladder.refreshBody(); // static bodies need this after resizing
  }

  makeSpring(x, y) {
    const spring = this.springs.create(x, 0, 'spring', 0).setScale(ART_SCALE).setDepth(1);
    spring.y = y + TILE / 2 - spring.displayHeight / 2; // stand it on the ground
    spring.refreshBody();
  }

  bounce(spring) {
    const body = this.player.body;
    const landingOnTop = body.velocity.y >= 0 && body.bottom <= spring.body.top + 8;
    if (!landingOnTop || this.climbing) return;
    this.player.setVelocityY(SPRING_VELOCITY);
    spring.play('spring-bounce');
  }

  makePredator(x, y) {
    const predator = this.add.image(x, y, 'predator').setDepth(1);
    predator.startX = x;
    predator.dir = 1; // 1 = facing right, -1 = facing left
    return predator;
  }

  update(time, delta) {
    if (this.ended) return;
    const seconds = delta / 1000;

    this.movePlayer(time, seconds);
    this.updatePredators(seconds);
    this.drawHud();

    if (this.player.y > this.worldHeight + TILE * 2) {
      this.endLevel('YOU FELL', false);
    }
  }

  movePlayer(time, seconds) {
    const k = this.keys;
    const body = this.player.body;
    const left = k.LEFT.isDown || k.A.isDown;
    const right = k.RIGHT.isDown || k.D.isDown;
    const sneaking = k.DOWN.isDown || k.S.isDown;
    const jumpPressed = time - this.jumpPressedAt < JUMP_BUFFER_MS;
    const onGround = body.blocked.down || body.touching.down;

    const sprinting = k.SHIFT.isDown && !sneaking && (left || right) && this.stamina > 0;
    const speed = sneaking ? SNEAK_SPEED : sprinting ? SPRINT_SPEED : WALK_SPEED;

    let velocityX = 0;
    if (left) velocityX -= speed;
    if (right) velocityX += speed;
    this.player.setVelocityX(velocityX);
    if (velocityX !== 0) this.player.setFlipX(velocityX < 0);

    // Ladders: hold Up or Down while touching one to climb
    const up = k.UP.isDown || k.W.isDown;
    let ladder = null;
    this.physics.overlap(this.player, this.ladders, (player, touched) => (ladder = touched));
    if (!ladder) this.climbing = false;
    else if (up || (sneaking && !onGround)) this.climbing = true;
    body.setAllowGravity(!this.climbing);
    if (this.climbing) {
      this.player.setVelocityY(up ? -CLIMB_SPEED : sneaking ? CLIMB_SPEED : 0);
      if (up && body.bottom <= ladder.body.top + 2) this.player.setVelocityY(0); // stop at the top, then walk off
      if (!left && !right) this.player.x = ladder.x; // stay centered so you don't snag on nearby platforms
      this.jumpPressedAt = -Infinity; // Up climbs instead of jumping
    }

    if (jumpPressed && onGround && !sneaking) {
      this.player.setVelocityY(JUMP_VELOCITY);
      this.jumpPressedAt = -Infinity; // used up
    }

    // Hiding: sneak while inside a bush
    const inBush = this.physics.overlap(this.player, this.bushes);
    this.hidden = inBush && sneaking;
    this.player.setAlpha(this.hidden ? 0.4 : sneaking ? 0.75 : 1);

    // Stamina: sprinting uses it, resting refills it (faster while hidden)
    if (sprinting) {
      this.stamina -= STAMINA_DRAIN * seconds;
    } else {
      this.stamina += (this.hidden ? STAMINA_REGEN_HIDDEN : STAMINA_REGEN) * seconds;
    }
    this.stamina = Phaser.Math.Clamp(this.stamina, 0, STAMINA_MAX);

    this.statusText.setText(this.hidden ? 'HIDDEN' : sneaking ? 'SNEAKING' : '');
  }

  updatePredators(seconds) {
    this.visionCones.clear();

    for (const predator of this.predators) {
      // Walk back and forth around the starting spot
      predator.x += predator.dir * PREDATOR_SPEED * seconds;
      if (Math.abs(predator.x - predator.startX) > PREDATOR_PATROL) {
        predator.x = predator.startX + Math.sign(predator.x - predator.startX) * PREDATOR_PATROL;
        predator.dir *= -1;
      }
      predator.setFlipX(predator.dir < 0);

      // Vision cone
      const eyeY = predator.y - 4;
      const farX = predator.x + predator.dir * VISION_RANGE;
      const spread = VISION_RANGE * Math.tan(VISION_HALF_ANGLE);
      const sees = !this.hidden && this.canSee(predator, eyeY);

      this.visionCones.fillStyle(sees ? COLORS.hotPink : COLORS.salmon, sees ? 0.5 : 0.2);
      this.visionCones.fillTriangle(predator.x, eyeY, farX, eyeY - spread, farX, eyeY + spread);

      if (sees) {
        this.endLevel('SPOTTED!', false);
        return;
      }
    }
  }

  // True if the player is inside this predator's vision cone.
  // (No walls block vision yet. Avaneesh: add line-of-sight for the real level.)
  canSee(predator, eyeY) {
    const dx = this.player.x - predator.x;
    const dy = this.player.y - eyeY;
    if (TEST_MODE) return false;
    if (dx * predator.dir <= 0) return false; // behind the predator
    if (Math.abs(dx) > VISION_RANGE) return false; // too far away
    return Math.atan2(Math.abs(dy), Math.abs(dx)) <= VISION_HALF_ANGLE;
  }

  drawHud() {
    const width = 60;
    const fill = (this.stamina / STAMINA_MAX) * width;
    this.hud.clear();
    this.hud.fillStyle(COLORS.deepPurple, 1);
    this.hud.fillRect(8, 8, width, 6);
    this.hud.fillStyle(COLORS.salmon, 1);
    this.hud.fillRect(8, 8, fill, 6);
    this.hud.lineStyle(1, COLORS.peach, 1);
    this.hud.strokeRect(7.5, 7.5, width + 1, 7);
  }

  // Shows a message, then restarts the level (caught or fell) or goes to the menu (won)
  endLevel(message, won) {
    if (this.ended) return;
    this.ended = true;
    this.player.setVelocity(0, 0);
    this.player.body.enable = false;

    if (won) {
      this.cameras.main.flash(300, 251, 193, 177);
    } else {
      this.cameras.main.shake(250, 0.01);
    }

    this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, message, {
        ...FONT,
        fontSize: '20px',
        color: won ? TEXT_COLORS.peach : TEXT_COLORS.hotPink,
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(20);

    this.time.delayedCall(won ? 1500 : 900, () => {
      if (won) this.scene.start('Menu');
      else this.scene.restart();
    });
  }
}

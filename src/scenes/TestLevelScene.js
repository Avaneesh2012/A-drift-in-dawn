// Test level: a small stealth level to try out movement, hiding, stamina and predators.
// Everything here uses placeholder boxes. The real Predator Lands level will replace it.

// Level map. Each character is one 16x16 tile:
//   .  empty       #  ground      P  player start
//   ~  water       E  predator    D  door (the exit)
//   C  crate (push it, stand on it)
//   L  ladder (bottom of the ladder; it reaches up 8 tiles)
//   J  spring (jump pad)
//   V  elevator, 4 tiles wide (put V on the floor at its left edge; leave the 4 floor tiles under it empty)
//   ^  where an elevator stops at the top: same column as its V, in the row of the platform it reaches
//      Chasing predators ride elevators too.
// Edit the map to change the level. Keep every row the same length.
// Water goes in the ground row, so you drop into it. Put pools inside a predator's
// patrol path: hide underwater, let it walk over you, then go the other way.
// Predators can jump gaps up to 3 tiles wide. Make a pit 4 wide to stop them following you.
// Predators see in a cone in front of them (ground and crates block it) and smell all around
// (ground blocks it). Sneaking shrinks both. Hiding underwater hides you completely.

// Add ?test to the end of the game's link so predators can't smell you while testing.
const TEST_MODE = new URLSearchParams(window.location.search).has('test');

// Where the three HUD meters sit (stamina, sneak, oxygen), measured from the top of the screen
const HUD_BAR_Y = [8, 19, 30];

const TEST_LEVEL = [
  '........................................................................................................................',
  '........................................................................................................................',
  '........................................................................................................................',
  '........................................................................................................................',
  '........................................................................................................................',
  '........................................................................................................................',
  '........................................................................................................................',
  '.....................................................................................C..................................',
  '....................................................................................CC..........E.......................',
  '......................................................###...###.............^...##########..########....................',
  '.........................................####...###...............###.............................................D.....',
  '.............................................................................................................^...######.',
  '.....^...##########.............####........................................................###.........................',
  '.......................................................................###..............................................',
  '........................................................................................................................',
  '.......................###..............................................................###.....###.....................',
  '....................C...............................###...###...###...###...............................................',
  '..P..V.........E....C.........L.........J...................................V.........E.............CE.......V..........',
  '#####....###~~####################################........................##....####~~##################....#....#######',
  '##################################################........................##############################....############',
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
    this.water = this.physics.add.staticGroup();
    this.doors = this.physics.add.staticGroup();
    this.ladders = this.physics.add.staticGroup();
    this.springs = this.physics.add.staticGroup();
    this.elevators = this.physics.add.group({ allowGravity: false, immovable: true });
    this.crates = this.physics.add.group();
    this.predatorGroup = this.physics.add.group();
    this.predators = [];
    this.solidTiles = new Set(); // "column,row" of every tile a predator can stand on, so they can see pits
    this.wallTiles = new Set(); // "column,row" of every ground tile: blocks sight and smell
    let start = { x: TILE * 2, y: TILE * 10 };

    // Build the level from the map
    TEST_LEVEL.forEach((row, r) => {
      [...row].forEach((cell, c) => {
        const x = c * TILE + TILE / 2;
        const y = r * TILE + TILE / 2;
        if (cell === '#' || cell === '~') this.solidTiles.add(`${c},${r}`); // predators can walk on both
        if (cell === '#') this.wallTiles.add(`${c},${r}`);
        if (cell === '#') this.ground.create(x, y, 'ground');
        else if (cell === '~') this.water.create(x, y, 'water').setDepth(2).setAlpha(0.85); // drawn in front of the player
        else if (cell === 'D') this.doors.create(x, y - TILE / 2, 'door');
        else if (cell === 'E') this.predators.push(this.makePredator(x, y));
        else if (cell === 'P') start = { x, y };
        else if (cell === 'C') this.makeCrate(x, y);
        else if (cell === 'L') this.makeLadder(x, y);
        else if (cell === 'J') this.makeSpring(x, y);
        else if (cell === 'V') this.makeElevator(c * TILE, (r + 1) * TILE, this.elevatorTopRow(r, c));
      });
    });

    // Player
    this.player = this.physics.add.sprite(start.x, start.y, 'player').setDepth(1);
    this.player.setCollideWorldBounds(true);
    this.physics.add.collider(this.player, this.ground);
    this.physics.add.overlap(this.player, this.doors, () => this.reachDoor());
    this.physics.resume(); // in case the last run ended paused at the door

    // Crates: fall onto the ground, the player can push them and stand on them
    this.physics.add.collider(this.crates, this.ground);
    this.physics.add.collider(this.crates, this.crates);
    this.physics.add.collider(this.player, this.crates);

    // Predators walk on the ground and on top of the water (right over a hiding player)
    this.physics.add.collider(this.predatorGroup, this.ground);
    this.physics.add.collider(this.predatorGroup, this.water);

    // Elevators: stand on one to ride it
    this.physics.add.collider(this.player, this.elevators, (player, car) => {
      if (player.body.bottom <= car.body.top + 3) car.riddenAt = this.time.now;
    });
    this.physics.add.collider(this.predatorGroup, this.elevators, (predator, car) => {
      if (predator.body.bottom <= car.body.top + 3) car.riddenAt = this.time.now;
    });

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
    this.sneakLeft = SNEAK_MAX_SECONDS;
    this.sneakCooldownUntil = 0;
    this.oxygen = OXYGEN_MAX_SECONDS;
    this.hidden = false;
    this.sneaking = false;
    this.sneakBlocked = false; // trying to sneak during the cooldown
    this.chased = false;
    this.ended = false;

    // Drawing layers
    this.visionCones = this.add.graphics().setDepth(0.5); // under the predators, over the ground
    this.hud = this.add.graphics().setScrollFactor(0).setDepth(10);
    // Meters in the top-left corner: stamina, sneak, oxygen
    ['STAMINA', 'SNEAK', 'OXYGEN'].forEach((label, i) => {
      this.add
        .text(72, HUD_BAR_Y[i] - 4, label, { ...FONT, color: TEXT_COLORS.salmon })
        .setScrollFactor(0)
        .setDepth(10);
    });
    this.statusText = this.add
      .text(GAME_WIDTH - 8, 6, '', { ...FONT, color: TEXT_COLORS.peach })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(10);
    // Control hints at the top of the screen, fading out after 8 seconds
    const hints = this.add
      .text(8, 42, 'Arrows/WASD move   Up/W/Space jump   Hold S sneak   Hold Shift sprint\nStay out of their sight  Hide in water or behind crates  Reach the door  Esc', {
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

  // Elevator car with a pulley at the top of its shaft and a cable between them.
  // left = the tile's left edge, floorY = the top of the floor it sits on.
  // The car's plank (where you stand) lines up with the floor at the bottom
  // and with the platform ELEVATOR_RISE_TILES tiles up at the top.
  makeElevator(left, floorY, topRow) {
    const PLANK_TOP = 13; // rows of art above the plank (the gear sticks up over it)
    const s = ELEVATOR_SCALE;
    const car = this.elevators.create(left, 0, 'elevator', 0).setOrigin(0, 0).setScale(s).setDepth(1);
    car.body.setAllowGravity(false);
    car.setImmovable(true);
    car.body.setSize(64, 4).setOffset(0, PLANK_TOP); // the whole plank is solid, so you can step on from either side
    const topLevel = topRow === null ? floorY - ELEVATOR_RISE_TILES * TILE : topRow * TILE;
    car.bottomY = floorY - PLANK_TOP * s;
    car.topY = topLevel - PLANK_TOP * s;
    car.bottomLevel = floorY; // where the plank is at each end, so predators know which floor it serves
    car.topLevel = topLevel;
    car.body.reset(left, car.bottomY);
    car.atTop = false;
    car.moving = 0; // -1 going up, 1 going down, 0 stopped
    car.riddenAt = -Infinity;
    car.waitForStepOff = false; // just arrived with you on it: wait until you step off before moving again

    const gearX = left + 12 * s; // the cable hangs from the gear
    car.pulley = this.add
      .image(gearX - 13 * s, car.topY - 12, 'elevator-top')
      .setOrigin(0, 1)
      .setScale(s)
      .setDepth(1);
    car.cable = this.add.image(gearX, car.pulley.y, 'elevator-cable').setOrigin(0.5, 0).setScale(s).setDepth(0);
    this.updateCable(car);
  }

  // The row of the ^ above an elevator's V (where it stops at the top), or null if there isn't one
  elevatorTopRow(row, column) {
    for (let r = row - 1; r >= 0; r--) {
      if (TEST_LEVEL[r][column] === '^') return r;
    }
    return null;
  }

  updateCable(car) {
    car.cable.displayHeight = Math.max(1, car.y - car.cable.y + 1);
  }

  // Step on: it takes you to the other end. Step off at the top: it comes back down after a moment.
  updateElevators(time) {
    for (const car of this.elevators.getChildren()) {
      const riding = time - car.riddenAt < 150;
      if (!riding) car.waitForStepOff = false;

      if (car.moving === 0) {
        if (riding && !car.waitForStepOff) car.moving = car.atTop ? 1 : -1;
        else if (!riding && car.atTop && time - car.riddenAt > ELEVATOR_RETURN_MS) car.moving = 1;
      }

      if (car.moving !== 0) {
        const target = car.moving < 0 ? car.topY : car.bottomY;
        const arrived = car.moving < 0 ? car.y <= target : car.y >= target;
        if (arrived) {
          car.body.reset(car.x, target);
          car.atTop = car.moving < 0;
          car.moving = 0;
          car.waitForStepOff = riding;
        } else {
          car.setVelocityY(car.moving * ELEVATOR_SPEED);
        }
      }

      // The gear turns while it moves and freezes when it stops
      if (car.moving !== 0) {
        car.anims.play('elevator-move', true);
      } else if (car.anims.isPlaying) {
        car.anims.stop();
        car.setFrame(0);
      }
      this.updateCable(car);
    }
  }

  bounce(spring) {
    const body = this.player.body;
    const landingOnTop = body.velocity.y >= 0 && body.bottom <= spring.body.top + 8;
    if (!landingOnTop || this.climbing) return;
    this.player.setVelocityY(SPRING_VELOCITY);
    spring.play('spring-bounce');
  }

  makePredator(x, y) {
    const predator = this.predatorGroup.create(x, y, 'predator').setDepth(1);
    predator.setCollideWorldBounds(true);
    predator.startX = x;
    predator.startY = y;
    predator.dir = 1; // 1 = facing right, -1 = facing left
    predator.chasing = false;
    predator.climbing = false;
    predator.usingElevator = false; // waiting for or riding an elevator while chasing
    predator.lastDetected = -Infinity; // when it last saw or smelled you
    predator.sawYou = false; // true if it saw you, false if it only smelled you
    // "!" above its head while it's chasing you
    predator.alert = this.add
      .text(x, y - TILE, '!', { ...FONT, fontSize: '12px', color: TEXT_COLORS.hotPink })
      .setOrigin(0.5, 1)
      .setDepth(3)
      .setVisible(false);
    return predator;
  }

  // True if a predator could stand on this map tile (ground or water)
  isSolid(column, row) {
    return this.solidTiles.has(`${column},${row}`);
  }

  // Looks at the tile just ahead of the predator's feet.
  // Returns 'floor' (keep walking), 'drop' (a ledge with ground somewhere below) or 'pit' (nothing below)
  groundAhead(predator, dir) {
    const column = Math.floor((predator.x + dir * (TILE / 2 + 2)) / TILE);
    const row = Math.floor((predator.body.bottom + 1) / TILE);
    if (this.isSolid(column, row)) return 'floor';
    for (let r = row + 1; r < TEST_LEVEL.length; r++) {
      if (this.isSolid(column, r)) return 'drop';
    }
    return 'pit';
  }

  update(time, delta) {
    if (this.ended) return;
    const seconds = delta / 1000;

    this.updateElevators(time);
    this.movePlayer(time, seconds);
    if (this.ended) return; // drowned
    this.updatePredators();
    this.drawHud(time);

    if (this.player.y > this.worldHeight + TILE * 2) {
      this.endLevel('YOU FELL', false);
    }
  }

  movePlayer(time, seconds) {
    const k = this.keys;
    const body = this.player.body;
    const left = k.LEFT.isDown || k.A.isDown;
    const right = k.RIGHT.isDown || k.D.isDown;
    const downHeld = k.DOWN.isDown || k.S.isDown;
    const jumpPressed = time - this.jumpPressedAt < JUMP_BUFFER_MS;
    const onGround = body.blocked.down || body.touching.down;

    // Sneak meter: holding Down/S drains it. If it runs out, sneaking is locked for a moment.
    const coolingDown = time < this.sneakCooldownUntil;
    const sneaking = downHeld && !coolingDown && this.sneakLeft > 0;
    if (sneaking) {
      this.sneakLeft -= seconds;
      if (this.sneakLeft <= 0) {
        this.sneakLeft = 0;
        this.sneakCooldownUntil = time + SNEAK_COOLDOWN_MS;
      }
    } else if (!coolingDown) {
      this.sneakLeft = Math.min(SNEAK_MAX_SECONDS, this.sneakLeft + SNEAK_REFILL_RATE * seconds);
    }
    this.sneakBlocked = downHeld && !sneaking;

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
    else if (up || (downHeld && !onGround)) this.climbing = true;
    body.setAllowGravity(!this.climbing);
    if (this.climbing) {
      this.player.setVelocityY(up ? -CLIMB_SPEED : downHeld ? CLIMB_SPEED : 0);
      if (up && body.bottom <= ladder.body.top + 2) this.player.setVelocityY(0); // stop at the top, then walk off
      if (!left && !right) this.player.x = ladder.x; // stay centered so you don't snag on nearby platforms
      this.jumpPressedAt = -Infinity; // Up climbs instead of jumping
    }

    if (jumpPressed && onGround && !downHeld) {
      this.player.setVelocityY(JUMP_VELOCITY);
      this.jumpPressedAt = -Infinity; // used up
    }

    // Hiding: underwater, predators can't smell you
    let submerged = false;
    this.physics.overlap(this.player, this.water, (player, pool) => {
      if (body.top >= pool.body.top - 4) submerged = true;
    });
    this.hidden = submerged;
    this.sneaking = sneaking;
    this.player.setAlpha(sneaking && !this.hidden ? 0.75 : 1);

    // Stamina: sprinting uses it, resting refills it (faster while hidden)
    if (sprinting) {
      this.stamina -= STAMINA_DRAIN * seconds;
    } else {
      this.stamina += (this.hidden ? STAMINA_REGEN_HIDDEN : STAMINA_REGEN) * seconds;
    }
    this.stamina = Phaser.Math.Clamp(this.stamina, 0, STAMINA_MAX);

    // Oxygen: drains while you're underwater, refills once you're out. Run out and you drown.
    if (this.hidden) {
      this.oxygen -= seconds;
      if (this.oxygen <= 0) {
        this.oxygen = 0;
        this.endLevel('YOU DROWNED', false);
      }
    } else {
      this.oxygen = Math.min(OXYGEN_MAX_SECONDS, this.oxygen + OXYGEN_REFILL_RATE * seconds);
    }
  }

  updatePredators() {
    // Pack alert: while any predator is chasing you, the others see and smell 1.25x farther.
    // It ends when every chasing predator has lost you.
    const packAlerted = this.predators.some((p) => p.chasing);
    this.chased = false;
    this.seen = false;
    // Sneaking shrinks how far they can see and smell you
    const baseScent = this.sneaking ? SCENT_RANGE_SNEAK : SCENT_RANGE;
    const baseVision = this.sneaking ? VISION_RANGE_SNEAK : VISION_RANGE;
    const now = this.time.now;
    this.visionCones.clear();

    for (const predator of this.predators) {
      const boost = packAlerted && !predator.chasing ? ALERT_SCENT_BOOST : 1;
      const scentRange = baseScent * boost;
      const visionRange = baseVision * boost;
      // Fell into a pit: put it back where it started
      if (predator.y > this.worldHeight + TILE * 2) {
        predator.setPosition(predator.startX, predator.startY).setVelocity(0, 0);
        predator.chasing = false;
      }

      // See you (in its cone, nothing in the way) or smell you (close, no ground in the way): chase.
      // Hide underwater, or stay out of sight and smell for a while: it gives up.
      const sees = !this.hidden && !TEST_MODE && this.canSee(predator, visionRange);
      const smells = !this.hidden && !TEST_MODE && !sees && this.canSmell(predator, scentRange);
      if (sees || smells) {
        predator.lastDetected = now;
        predator.sawYou = sees;
        predator.chasing = true;
      } else if (predator.chasing && (this.hidden || (now - predator.lastDetected > LOSE_TRACK_MS && !predator.usingElevator))) {
        predator.chasing = false;
      }
      if (predator.chasing && predator.sawYou) this.seen = true;

      if (predator.chasing) this.chase(predator);
      else this.patrol(predator);
      if (predator.body.velocity.x !== 0) predator.setFlipX(predator.body.velocity.x < 0);
      if (predator.chasing) this.chased = true;

      predator.alert.setPosition(predator.x, predator.body.top - 1).setVisible(predator.chasing);
      if (SHOW_VISION_CONES) this.drawVisionCone(predator, visionRange);

      // Caught: it touched you while you weren't hidden
      if (!this.hidden && !TEST_MODE && this.physics.overlap(this.player, predator)) {
        this.endLevel('IT CAUGHT YOU!', false);
        return;
      }
    }
  }

  // ---- Raycasting: what predators can see and smell ----

  // Where a predator's eyes are
  eyeOf(predator) {
    return { x: predator.x + predator.dir * 4, y: predator.body.top + 4 };
  }

  // True if a point is inside ground (or a crate, when crates count)
  blocksAt(x, y, cratesBlock) {
    if (this.wallTiles.has(`${Math.floor(x / TILE)},${Math.floor(y / TILE)}`)) return true;
    if (cratesBlock) {
      for (const crate of this.crates.getChildren()) {
        const b = crate.body;
        if (x >= b.left && x <= b.right && y >= b.top && y <= b.bottom) return true;
      }
    }
    return false;
  }

  // March along a ray from (x, y) at angle for up to maxLength pixels.
  // Returns how far it got before hitting something.
  castRay(x, y, angle, maxLength, cratesBlock) {
    const step = 4;
    const dx = Math.cos(angle) * step;
    const dy = Math.sin(angle) * step;
    for (let travelled = step; travelled <= maxLength; travelled += step) {
      x += dx;
      y += dy;
      if (this.blocksAt(x, y, cratesBlock)) return travelled - step;
    }
    return maxLength;
  }

  // True if nothing blocks the straight line from (x1, y1) to (x2, y2)
  clearLine(x1, y1, x2, y2, cratesBlock) {
    const length = Phaser.Math.Distance.Between(x1, y1, x2, y2);
    const angle = Math.atan2(y2 - y1, x2 - x1);
    return this.castRay(x1, y1, angle, length, cratesBlock) >= length - 4;
  }

  // Sight: you're within range, inside its cone (where it's facing), and no ground or crate is in the way
  canSee(predator, range) {
    const eye = this.eyeOf(predator);
    const dx = this.player.x - eye.x;
    const dy = this.player.y - eye.y;
    if (Math.hypot(dx, dy) > range) return false;
    const facing = predator.dir > 0 ? 0 : Math.PI;
    const off = Math.abs(Phaser.Math.Angle.Wrap(Math.atan2(dy, dx) - facing));
    if (off > Phaser.Math.DegToRad(VISION_HALF_ANGLE)) return false;
    return this.clearLine(eye.x, eye.y, this.player.x, this.player.y, true);
  }

  // Smell: you're within range in any direction and no ground is in the way (crates don't stop smell)
  canSmell(predator, range) {
    if (Phaser.Math.Distance.Between(predator.x, predator.y, this.player.x, this.player.y) > range) return false;
    return this.clearLine(predator.x, predator.y, this.player.x, this.player.y, false);
  }

  // Draw the cone of rays a predator can see, cut short where ground or crates block it
  drawVisionCone(predator, range) {
    const eye = this.eyeOf(predator);
    const facing = predator.dir > 0 ? 0 : Math.PI;
    const half = Phaser.Math.DegToRad(VISION_HALF_ANGLE);
    const rays = 12;
    const points = [new Phaser.Math.Vector2(eye.x, eye.y)];
    for (let i = 0; i <= rays; i++) {
      const angle = facing - half + (2 * half * i) / rays;
      const length = this.castRay(eye.x, eye.y, angle, range, true);
      points.push(new Phaser.Math.Vector2(eye.x + Math.cos(angle) * length, eye.y + Math.sin(angle) * length));
    }
    this.visionCones.fillStyle(COLORS.hotPink, predator.chasing ? 0.22 : 0.1);
    this.visionCones.fillPoints(points, true);
  }

  // Walk back and forth around the starting spot (and head back there after a chase)
  patrol(predator) {
    predator.climbing = false;
    predator.usingElevator = false;
    predator.body.setAllowGravity(true);
    const offset = predator.x - predator.startX;
    if (offset > PREDATOR_PATROL || predator.body.blocked.right) predator.dir = -1;
    else if (offset < -PREDATOR_PATROL || predator.body.blocked.left) predator.dir = 1;
    // Edges: turn around instead of walking off. If a chase left it away from home,
    // it jumps a gap it can clear, or steps down off a ledge to get back.
    const onGround = predator.body.blocked.down || predator.body.touching.down;
    if (onGround) {
      const ahead = this.groundAhead(predator, predator.dir);
      const awayFromHome = Math.abs(offset) > PREDATOR_PATROL;
      const aboveHome = predator.y < predator.startY - TILE / 2;
      if (ahead !== 'floor') {
        if (awayFromHome && this.canClearGap(predator, predator.dir)) {
          predator.setVelocityY(PREDATOR_JUMP_VELOCITY);
        } else if (!(ahead === 'drop' && aboveHome)) {
          predator.dir *= -1;
        }
      }
    }
    predator.setVelocityX(predator.dir * PREDATOR_SPEED);
  }

  // True if there's somewhere to land within a predator's jump (3 tiles past the edge)
  canClearGap(predator, dir) {
    const row = Math.floor((predator.body.bottom + 1) / TILE); // the row it's standing on
    const edge = Math.floor((predator.x + dir * (TILE / 2 + 2)) / TILE); // first empty column
    for (let i = 1; i <= 3; i++) {
      const column = edge + dir * i;
      for (let r = row - 1; r <= row + 2; r++) {
        if (this.isSolid(column, r) && !this.isSolid(column, r - 1)) return true;
      }
    }
    return false;
  }

  // Run at the player, 2x faster than patrolling. Climbs ladders, and jumps over walls and pits
  // and up toward the player.
  chase(predator) {
    const body = predator.body;
    const speed = PREDATOR_SPEED * CHASE_SPEED_MULTIPLIER;
    const dx = this.player.x - predator.x;
    // Compare feet, so it climbs until it's level with the floor the player is standing on
    const feetGap = this.player.body.bottom - body.bottom; // negative means the player is higher up
    if (this.useElevator(predator, feetGap, speed)) {
      predator.climbing = false;
      body.setAllowGravity(true);
      predator.dir = Math.sign(dx) || predator.dir;
      return;
    }
    let ladder = null;
    this.physics.overlap(predator, this.ladders, (p, touched) => (ladder = touched));
    const atTop = ladder && body.bottom <= ladder.body.top + 2;

    const climbUp = ladder && feetGap < -2 && !atTop;
    const climbDown = ladder && predator.climbing && feetGap > 2 && Math.abs(dx) < TILE;
    if (climbUp || climbDown) {
      predator.climbing = true;
      body.setAllowGravity(false);
      predator.x = ladder.x;
      predator.setVelocity(0, climbUp ? -CLIMB_SPEED : CLIMB_SPEED);
    } else if (ladder && predator.climbing) {
      // Reached the top (or the player's height): step off the ladder toward the player
      body.setAllowGravity(false);
      predator.setVelocity(Math.sign(dx) * speed || speed, 0);
    } else {
      predator.climbing = false;
      body.setAllowGravity(true);
      const dir = Math.sign(dx) || predator.dir;
      const moving = Math.abs(dx) > 2;
      let velocityX = moving ? dir * speed : 0;

      // Jumping, only from the ground and only when it has to:
      const onGround = body.blocked.down || body.touching.down;
      if (onGround) {
        let jump = false;
        if (moving) {
          const wall = dir > 0 ? body.blocked.right : body.blocked.left;
          const ahead = this.groundAhead(predator, dir);
          if (wall) {
            jump = true; // a step or block in the way
          } else if (ahead === 'pit' || (ahead === 'drop' && feetGap <= 2)) {
            // A gap. Jump it if it can land on the other side; at a pit it can't clear, wait at the edge.
            if (this.canClearGap(predator, dir)) jump = true;
            else if (ahead === 'pit') velocityX = 0;
          }
        }
        // You're standing on something a little higher and close by (not just jumping in the air)
        const playerBody = this.player.body;
        const playerStanding = playerBody.blocked.down || playerBody.touching.down;
        if (playerStanding && feetGap < -TILE / 2 && feetGap > -TILE * 4 && Math.abs(dx) < TILE * 3) jump = true;
        if (jump) predator.setVelocityY(PREDATOR_JUMP_VELOCITY);
      }
      predator.setVelocityX(velocityX);
    }
    predator.dir = Math.sign(dx) || predator.dir;
  }

  // The elevator closest to a predator (within 6 tiles, between its two floors), or null
  nearestElevator(predator) {
    let best = null;
    let bestDistance = TILE * 6;
    for (const car of this.elevators.getChildren()) {
      const distance = Math.abs(predator.x - car.body.center.x);
      const between = predator.body.bottom >= car.topLevel - 4 && predator.body.bottom <= car.bottomLevel + 4;
      if (between && distance < bestDistance) {
        best = car;
        bestDistance = distance;
      }
    }
    return best;
  }

  // Chasing predators use elevators: if you're up (or down) and the elevator goes there,
  // it walks onto the car and rides it. If the car is at the other end, it waits beside the shaft.
  // Returns true while it's busy with the elevator.
  useElevator(predator, feetGap, speed) {
    predator.usingElevator = false;
    const car = this.nearestElevator(predator);
    if (!car) return false;
    const body = predator.body;
    const plank = car.body;
    const walkTo = (x) => {
      const dx = x - predator.x;
      predator.setVelocityX(Math.abs(dx) > 2 ? Math.sign(dx) * speed : 0);
    };

    // Riding: move to the middle of the plank and hold on until it stops
    const onCar = Math.abs(body.bottom - plank.top) < 3 && body.right > plank.left && body.left < plank.right;
    if (onCar && car.moving !== 0) {
      predator.usingElevator = true;
      walkTo(plank.center.x);
      return true;
    }

    const atBottom = Math.abs(body.bottom - car.bottomLevel) < 4;
    const atTop = Math.abs(body.bottom - car.topLevel) < 4;
    const wantUp = feetGap < -TILE && atBottom;
    const wantDown = feetGap > TILE && atTop;
    if (!wantUp && !wantDown) return false;

    predator.usingElevator = true;
    const carIsHere = car.moving === 0 && car.atTop === atTop;
    if (carIsHere) {
      walkTo(plank.center.x); // step on; standing on it starts it
    } else {
      // Wait on the floor next to the shaft, not over the hole
      const fromRight = predator.x > plank.center.x;
      walkTo(fromRight ? car.x + car.displayWidth + TILE / 2 + 2 : car.x - TILE / 2 - 2);
    }
    return true;
  }

  drawBar(y, fraction, fillColor) {
    const width = 60;
    this.hud.fillStyle(COLORS.deepPurple, 1);
    this.hud.fillRect(8, y, width, 5);
    this.hud.fillStyle(fillColor, 1);
    this.hud.fillRect(8, y, fraction * width, 5);
    this.hud.lineStyle(1, COLORS.peach, 1);
    this.hud.strokeRect(7.5, y - 0.5, width + 1, 6);
  }

  drawHud(time) {
    const coolingDown = time < this.sneakCooldownUntil;
    const lowOxygen = this.oxygen < OXYGEN_MAX_SECONDS * 0.3;
    this.hud.clear();
    this.drawBar(HUD_BAR_Y[0], this.stamina / STAMINA_MAX, COLORS.salmon);
    this.drawBar(HUD_BAR_Y[1], this.sneakLeft / SNEAK_MAX_SECONDS, coolingDown ? COLORS.purple : COLORS.magenta);
    this.drawBar(HUD_BAR_Y[2], this.oxygen / OXYGEN_MAX_SECONDS, lowOxygen ? COLORS.hotPink : COLORS.white);

    let status = '';
    if (this.hidden) status = lowOxygen ? 'HIDDEN - GET AIR!' : 'HIDDEN (UNDERWATER)';
    else if (this.chased) status = this.seen ? 'IT SEES YOU - RUN!' : 'IT SMELLS YOU - RUN!';
    else if (this.sneaking) status = 'SNEAKING';
    else if (this.sneakBlocked && coolingDown) status = 'SNEAK COOLDOWN';
    this.statusText.setText(status);
  }

  // Reached the door: freeze everything and wait for the player to choose what's next
  reachDoor() {
    if (this.ended) return;
    this.ended = true;
    this.physics.pause();
    this.predators.forEach((p) => p.alert.setVisible(false));
    this.statusText.setText('');

    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, COLORS.night, 0.8).setScrollFactor(0).setDepth(30);
    this.add
      .text(cx, cy - 16, 'LEVEL COMPLETE', { ...FONT, fontSize: '20px', color: TEXT_COLORS.peach })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(31);
    this.add
      .text(cx, cy + 14, 'Enter: menu      R: play again', { ...FONT, color: TEXT_COLORS.salmon })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(31);
    this.input.keyboard.once('keydown-ENTER', () => this.scene.start('Menu'));
    this.input.keyboard.once('keydown-R', () => this.scene.restart());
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

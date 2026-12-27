// Test level: a stealth level to try out movement, hiding, stamina and predators.
// Everything here uses placeholder boxes. The real Predator Lands level will replace it.

// Level map. Each character is one 16x16 tile:
//   .  empty       #  ground      P  player start
//   ~  water       D  the part (a placeholder block)
//   E  predator: roams anywhere it can walk, jump, climb or ride to
//   S  sentry predator: guards one spot and turns to look the other way every few seconds
//   C  crate (push it, stand on it, hide behind it)
//   L  ladder (bottom of the ladder; it reaches up 8 tiles)
//   J  spring (jump pad)
//   V  elevator, 4 tiles wide (put V on the floor at its left edge; leave the 4 floor tiles under it empty)
//   ^  where an elevator stops at the top: same column as its V, in the row of the platform it reaches
//   X  crumbling block: breaks soon after you stand on it, comes back a few seconds later
//   T  thorns: touching them hurts
//   f  plant (Angad's World 1 plants): drawn in front of the player, you walk behind it
//   o  pressure plate: push a crate onto it to open the nearest gate
//   G  gate tile (stack them into a wall): slides open while its plate is pressed
//   K  checkpoint: walk past it and you come back here if you get caught or fall (instead of restarting)
// Edit the map to change the level. Keep every row the same length.
// Water goes in the ground row, so you drop into it. Hiding underwater hides you completely.
// Predators see in a cone in front of them (ground and crates block it) and smell all around
// (ground blocks it). Sneaking shrinks both. They find their own way around the level:
// they walk, jump gaps up to 3 tiles wide, climb ladders and call and ride elevators.

// Add ?test to the end of the game's link so predators can't see or smell you while testing.
const TEST_MODE = new URLSearchParams(window.location.search).has('test');

// Where the three HUD meters sit (stamina, sneak, oxygen), measured from the top of the screen
const HUD_BAR_Y = [8, 19, 30];

// How long predators in other areas stay on alert (sharper senses) after a howl
const WARN_ALERT_MS = 8000;

const TEST_LEVEL = [
  '....................................................................................................................................................................................',
  '..........................................................................................G.........................................................................................',
  '..........................................................................................G.........................................................................................',
  '..........................................................................................G.........................................................................................',
  '..........................................................................................G.........................................................................................',
  '.......................................................................................D..G..o................C.....................................................................',
  '......................................................................................#############XXXXXXXX##########^..............................................................',
  '....................................................................................................................................................................................',
  '....................................................................................................................................................................................',
  '....................................................................................................................................................................................',
  '....................................................................................................................................................................................',
  '....................................................................................................................................................................................',
  '....................................................................................................................................................................................',
  '............................................................................................................C....E...L..............................................................',
  '..........................................................................................................############..............................................................',
  '....................................................................................................................................................................................',
  '....................................................................................................................................................................................',
  '....................................................................................................................................................................................',
  '....................................................................................................................................................................................',
  '....................................................................................................................................................................................',
  '.............................................................................................................................................................................G......',
  '.........................................................................................................J...................................................................G......',
  '................................................................................................^##########..................................................................G......',
  '.............................................................................................................................................................................G......',
  '.............................................................................................................................................................................G......',
  '..............................................................................................................................S..............................................G......',
  '....................................................................................................................##..###########.........................C.....f.o........G......',
  '....................................................................................................................##...................................##############......G.D....',
  '....................................................................................................................##.................................################......G####..',
  '................................................................................f...f.....P.....L..f.............C..###.........E..f..............TT.K.################f....fG####..',
  '######################################################################..^###################################~~########################XXXX###############################~~#########',
  '######################################################################...#############################################################....##########################################',
  '##......G.......................................#####....................#############################################################....##########################################',
  '##......G.......................................#####....................#############################################################....##########################################',
  '##....D.G.......................................#####....................#############################################################....##########################################',
  '##..##############..............................#####....................#############################################################....##########################################',
  '##..............................................#####....................#############################################################....##########################################',
  '##..............................................#####....................#############################################################....##########################################',
  '##.................######.......................#####....................#############################################################....##########################################',
  '##.......................................................................#############################################################....##########################################',
  '##...........................C...........................................#############################################################....##########################################',
  '##........................######.........................................#############################################################....##########################################',
  '##.......................................................................#############################################################....##########################################',
  '##..............................o......................E................L#############################################################....##########################################',
  '############################################XXX#############~~########################################################################....##########################################',
  '############################################...#######################################################################################....##########################################',
];

class TestLevelScene extends Phaser.Scene {
  constructor(key) {
    super(key || 'TestLevel');
  }

  // The level that comes after this one (levels go in order: no skipping from the menu)
  nextLevel() {
    return 'Level2'; // World 2: the Labyrinth
  }

  // The story scene that plays after this level (see StoryScene.js), and what MC finds at the end
  storyAfter() {
    return 'world2';
  }

  materialName() {
    return 'engine part';
  }

  // The map this scene plays (the tutorial has its own)
  levelRows() {
    return TEST_LEVEL;
  }

  // Extra settings for every predator in this level (the tutorial keeps its predators near home)
  predatorOptions() {
    return {};
  }

  create() {
    this.rows = this.levelRows();
    this.safeColumns = SAFE_START_COLUMNS; // roaming predators don't wander into the start area
    const worldWidth = this.rows[0].length * TILE;
    const worldHeight = this.rows.length * TILE;
    this.worldHeight = worldHeight;

    // Falling off the bottom is allowed (that's how pits work)
    this.physics.world.setBounds(0, 0, worldWidth, worldHeight);
    this.physics.world.setBoundsCollision(true, true, true, false);

    this.ground = this.physics.add.staticGroup();
    this.water = this.physics.add.staticGroup();
    this.doors = this.physics.add.staticGroup();
    this.ladders = this.physics.add.staticGroup();
    this.springs = this.physics.add.staticGroup();
    this.thorns = this.physics.add.staticGroup();
    this.crumbles = this.physics.add.staticGroup();
    this.crumbleAt = new Map(); // "column,row" -> crumbling block
    this.flags = []; // checkpoints (K on the map)
    this.plates = []; // pressure plates (o on the map)
    this.gateList = []; // gates (G on the map)
    this.gates = this.physics.add.staticGroup();
    this.partsTotal = 0; // parts to find (D on the map)
    this.partsFound = 0;
    this.checkpoint = null; // where you come back after getting caught (null: restart the level)
    this.respawning = false;
    this.plants = []; // foreground plants (they sway when you brush past)
    this.elevators = this.physics.add.group({ allowGravity: false, immovable: true });
    this.crates = this.physics.add.group();
    this.predatorGroup = this.physics.add.group();
    this.predators = [];
    this.solidTiles = new Set(); // "column,row" of every tile a predator can stand on
    this.wallTiles = new Set(); // "column,row" of every ground tile: blocks sight and smell
    let start = { x: TILE * 2, y: TILE * 10 };

    // Build the level from the map
    this.rows.forEach((row, r) => {
      [...row].forEach((cell, c) => {
        const x = c * TILE + TILE / 2;
        const y = r * TILE + TILE / 2;
        if (this.solidChars().includes(cell)) this.solidTiles.add(`${c},${r}`);
        if (cell === '#') this.wallTiles.add(`${c},${r}`);
        if (cell === '#') this.ground.create(x, y, 'ground');
        else if (cell === '~') this.water.create(x, y, 'water').setDepth(2).setAlpha(0.7); // drawn in front of the player (you show through it a little)
        else if (cell === 'X') this.makeCrumble(x, y, c, r);
        else if (cell === 'T') this.makeThorns(x, y);
        else if (cell === 'D') this.makeDoor(x, y);
        else if (cell === 'E') this.predators.push(this.makePredator(x, y, false));
        else if (cell === 'S') this.predators.push(this.makePredator(x, y, true));
        else if (cell === 'P') start = { x, y };
        else if (cell === 'C') this.makeCrate(x, y);
        else if (cell === 'L') this.makeLadder(x, y, this.elevatorTopRow(r, c));
        else if (cell === 'J') this.makeSpring(x, y);
        else if (cell === 'f') this.makePlant(x, y, c);
        else if (cell === 'o') this.makePlate(x, y);
        else if (cell === 'G') this.makeGateTile(x, y, c, r);
        else if (cell === 'V') this.makeElevator(c * TILE, (r + 1) * TILE, this.elevatorTopRow(r, c)); else this.makeExtra(cell, x, y, c, r);
      });
    });

    this.startColumn = Math.floor(start.x / TILE); // roaming predators stay away from here
    this.linkPlates();

    // Ground is made of separate blocks. Turn off the edges where two blocks touch, so you slide
    // down a wall instead of catching on the line between two blocks
    const isWall = (c, r) => this.wallTiles.has(c + ',' + r);
    this.ground.getChildren().forEach((tile) => {
      if (tile.isPlank) return;
      const c = Math.floor(tile.x / TILE);
      const r = Math.floor(tile.y / TILE);
      const faces = tile.body.checkCollision;
      faces.up = !isWall(c, r - 1);
      faces.down = !isWall(c, r + 1);
      faces.left = !isWall(c - 1, r);
      faces.right = !isWall(c + 1, r);
    });
    this.dressWorld();

    // Player
    this.player = this.physics.add.sprite(start.x, start.y, 'player').setDepth(1);
    this.player.setCollideWorldBounds(true);
    this.player.body.setSize(12, 14).setOffset(2, 2).setMaxVelocityY(480); // hitbox fits the body (slips through 1-tile gaps), and falls can't skip through thin floors
    this.physics.add.collider(this.player, this.ground);
    this.physics.add.overlap(this.player, this.doors, (player, block) => this.reachDoor(block));
    this.physics.resume(); // in case the last run ended paused at the door

    // Your rocket, parked where you start: bring the part back here and repair it
    this.shipSpot = null;
    if (this.materialName()) {
      makeRocketTexture(this); // drawn in AsteroidScene.js
      this.shipSpot = { x: start.x + 40, y: start.y }; // parked just right of the start, so MC isn't hidden inside it
      this.add.image(this.shipSpot.x, start.y + TILE / 2, 'rocket').setOrigin(0.5, 1).setAngle(-6).setDepth(0.2);
      this.repairBar = this.add.graphics().setDepth(5);
    }

    // Crates: fall onto the ground, the player can push them and stand on them
    this.physics.add.collider(this.crates, this.ground);
    this.physics.add.collider(this.crates, this.crates);
    this.physics.add.collider(this.crates, this.crumbles);
    this.physics.add.collider(this.player, this.crates);
    this.physics.add.collider(this.player, this.gates);
    this.physics.add.collider(this.crates, this.gates);
    this.physics.add.collider(this.predatorGroup, this.gates);

    // Predators walk on the ground and on top of the water (right over a hiding player)
    this.physics.add.collider(this.predatorGroup, this.ground);
    this.physics.add.collider(this.predatorGroup, this.water); // they never sink in: they're scared of water and leap off it
    this.physics.add.collider(this.predatorGroup, this.crumbles); // only the player's weight breaks them
    // Crates are solid to predators too: they shove crates out of their way, and can stand on top of one
    this.physics.add.collider(this.predatorGroup, this.crates, null, (predator, crate) => {
      const beside = predator.body.bottom > crate.body.top + 4;
      crate.body.immovable = !beside; // just for this bump; update() lets the player push it again
      if (beside && predator.body.velocity.x !== 0) crate.setVelocityX(predator.body.velocity.x);
      return true;
    });

    // Crumbling blocks break a moment after you stand on them
    this.physics.add.collider(this.player, this.crumbles, (player, block) => {
      if (player.body.bottom <= block.body.top + 2) this.crumble(block);
    });
    // Thorns hurt
    this.physics.add.overlap(this.player, this.thorns, () => {
      if (!TEST_MODE) this.endLevel('THE THORNS GOT YOU', false);
    });

    // Elevators: stand on one to ride it
    this.physics.add.collider(this.player, this.elevators, (player, car) => {
      if (player.body.bottom <= car.body.top + 3) car.riddenAt = this.time.now;
    });
    // Predators only start an elevator when they mean to ride it (not just walking across)
    this.physics.add.collider(this.predatorGroup, this.elevators, (predator, car) => {
      if (predator.ridingCar === car && predator.body.bottom <= car.body.top + 3) car.riddenAt = this.time.now;
    });

    // Springs: landing on one launches you up
    this.physics.add.overlap(this.player, this.springs, (player, spring) => this.bounce(spring));
    this.climbing = false;

    // The map predators use to find their way around
    this.buildNav();

    // Camera follows the player
    this.cameras.main.setBounds(0, 0, worldWidth, worldHeight);
    this.cameras.main.startFollow(this.player, true, 0.15, 0.15);
    // Zoomed in on the player. The HUD gets its own unzoomed camera so it stays the same size.
    if (this.cameraZoom() > 1) {
      this.cameras.main.setZoom(this.cameraZoom());
      this.uiCamera = this.cameras.add(0, 0, GAME_WIDTH, GAME_HEIGHT);
    }

    // Controls
    this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S,SPACE,SHIFT,E');
    this.input.keyboard.on('keydown-ESC', () => this.scene.start('Menu'));
    this.input.keyboard.on('keydown-R', () => {
      if (!this.ended && !this.respawning) this.resetCrates(); // stuck a crate? put them all back
    });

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
    this.playerNode = null;
    this.hasPart = false; // found every part
    this.repair = 0; // how much of the ship is repaired (0 to 1)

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
  }

  // The end of the level: a placeholder block for the part MC came for. Touch it to grab the part.
  makeDoor(x, y) {
    if (!this.textures.exists('part-block')) {
      // A placeholder block until the designers draw the part
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(COLORS.night).fillRect(0, 0, 16, 16);
      g.fillStyle(COLORS.magenta).fillRect(1, 1, 14, 14);
      g.fillStyle(COLORS.hotPink).fillRect(1, 1, 14, 2).fillRect(1, 1, 2, 14);
      g.fillStyle(COLORS.peach).fillRect(6, 4, 4, 1).fillRect(9, 5, 1, 3).fillRect(7, 8, 2, 1).fillRect(7, 9, 1, 1).fillRect(7, 11, 1, 1); // a "?"
      g.generateTexture('part-block', 16, 16);
      g.destroy();
    }
    const block = this.doors.create(x, y, 'part-block').setDepth(1);
    this.partsTotal += 1;
    this.tweens.add({ targets: block, alpha: 0.6, duration: 600, yoyo: true, repeat: -1 }); // glows so you can spot it
  }

  // World 1's look: jungle soil with grass on top, cracked soil for crumbling blocks, and dark
  // leaves behind everything. Drawn in code in the colours of Angad's plants, until the designers
  // make real tiles. (Level 3 has its own stone look.)
  dressWorld() {
    makeJungleTextures(this);
    const width = this.rows[0].length * TILE;
    this.add.tileSprite(0, 0, width, this.worldHeight, 'w1-back').setOrigin(0, 0).setDepth(-3);
    this.ground.getChildren().forEach((tile) => {
      const c = Math.floor(tile.x / TILE);
      const r = Math.floor(tile.y / TILE);
      tile.setTexture(this.wallTiles.has(c + ',' + (r - 1)) ? 'w1-soil' : 'w1-grass'); // grass only where nothing is on top
    });
    this.crumbles.getChildren().forEach((block) => block.setTexture('w1-crumble'));
  }

  // x, y is the center of the map tile. Objects sit on the bottom of their tile.
  makeCrate(x, y) {
    const crate = this.crates.create(x, y, 'crate').setScale(ART_SCALE).setDepth(1);
    crate.setDragX(800); // stops quickly when you stop pushing
    crate.setCollideWorldBounds(true);
    crate.startX = x;
    crate.startY = y;
  }

  // Something to climb: a vine in World 1 and the tutorial, Niko's ladder in Level 3.
  // It reaches up to the ^ above it in the same column (or 8 tiles if there isn't one).
  makeLadder(x, y, topRow) {
    const bottom = y + TILE / 2;
    const height = topRow === null ? TILE * 8 : bottom - topRow * TILE;
    let ladder;
    if (this.climbArt() === 'vine') {
      ladder = this.ladders.create(x, bottom - height / 2, this.vineTexture(height)).setDepth(0);
    } else {
      ladder = this.ladders.create(x, bottom - height / 2, 'ladder');
      ladder.setDisplaySize(SPRITES.ladder.width * ART_SCALE, height).setDepth(0);
    }
    ladder.refreshBody(); // static bodies need this after resizing
  }

  climbArt() {
    return 'vine'; // World 1 is a jungle
  }

  // A vine drawn in code, in the colours of Angad's World 1 plants, as tall as it needs to be
  vineTexture(height) {
    const key = 'vine-' + height;
    if (this.textures.exists(key)) return key;
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    const wave = [0, 0, 1, 1, 1, 1, 0, 0, 0, 0, -1, -1, -1, -1, 0, 0];
    g.fillStyle(0x804270);
    for (let y = 0; y < height; y++) g.fillRect(5 + wave[y % 16], y, 2, 1); // the stem
    for (let y = 0; y + 16 <= height; y += 16) {
      g.fillStyle(0xf2a67b).fillRect(8, y + 2, 3, 2).fillRect(1, y + 10, 3, 2); // leaves
      g.fillStyle(0x522d60).fillRect(10, y + 3, 1, 1).fillRect(1, y + 11, 1, 1);
    }
    g.generateTexture(key, 12, height);
    g.destroy();
    return key;
  }

  makeSpring(x, y) {
    const spring = this.springs.create(x, 0, 'spring', 0).setScale(ART_SCALE).setDepth(1);
    spring.y = y + TILE / 2 - spring.displayHeight / 2; // stand it on the ground
    spring.refreshBody();
  }

  makeThorns(x, y) {
    const thorns = this.thorns.create(x, y, 'thorns').setDepth(1);
    thorns.body.setSize(14, 7, false); // only the spiky bottom part hurts
    thorns.body.setOffset(1, 9);
  }

  makeCrumble(x, y, column, row) {
    const block = this.crumbles.create(x, y, 'crumble');
    block.cracking = false;
    this.crumbleAt.set(`${column},${row}`, block);
  }

  // Shake, break, then come back a few seconds later (but not on top of someone)
  crumble(block) {
    if (block.cracking) return;
    block.cracking = true;
    const homeX = block.x;
    this.tweens.add({ targets: block, x: homeX + 1, duration: 40, yoyo: true, repeat: 4, onComplete: () => (block.x = homeX) });
    this.time.delayedCall(CRUMBLE_DELAY_MS, () => {
      block.body.enable = false;
      block.setAlpha(0.15);
      const restore = () => {
        const b = block.body;
        const blocked = [this.player, ...this.predators].some(
          (who) => who.body.right > b.left && who.body.left < b.right && who.body.bottom > b.top && who.body.top < b.bottom
        );
        if (blocked) {
          this.time.delayedCall(400, restore);
          return;
        }
        block.body.enable = true;
        block.setAlpha(1);
        block.cracking = false;
      };
      this.time.delayedCall(CRUMBLE_RESPAWN_MS, restore);
    });
  }

  // Elevator car with a pulley at the top of its shaft and a cable between them.
  // left = the tile's left edge, floorY = the top of the floor it sits on.
  // The car's plank (where you stand) lines up with the floor at the bottom
  // and with the platform marked ^ at the top.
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
    car.bottomLevel = floorY; // where the plank is at each end
    car.topLevel = topLevel;
    car.body.reset(left, car.bottomY);
    car.atTop = false;
    car.moving = 0; // -1 going up, 1 going down, 0 stopped
    car.riddenAt = -Infinity;
    car.arrivedAt = -Infinity;
    car.callTopAt = -Infinity; // when a predator last asked for it at the top
    car.callBottomAt = -Infinity;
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
      if (this.rows[r][column] === '^') return r;
    }
    return null;
  }

  updateCable(car) {
    car.cable.displayHeight = Math.max(1, car.y - car.cable.y + 1);
  }

  // True if the player is standing next to the shaft at this level (like pressing a call button)
  playerWaitingAt(car, level) {
    const body = this.player.body;
    const standing = body.blocked.down || body.touching.down;
    return (
      standing &&
      Math.abs(body.bottom - level) < 3 &&
      this.player.x > car.x - TILE * 1.5 &&
      this.player.x < car.x + car.displayWidth + TILE * 1.5
    );
  }

  // Step on: it takes you to the other end. Wait next to it: it comes to you.
  // Left at the top with nobody around: it goes back down after a moment.
  updateElevators(time) {
    for (const car of this.elevators.getChildren()) {
      const riding = time - car.riddenAt < 150;
      if (time - car.riddenAt > 400) car.waitForStepOff = false; // a little hop when it stops doesn't count as stepping off
      const wantTop = time - car.callTopAt < 250 || this.playerWaitingAt(car, car.topLevel);
      const wantBottom = time - car.callBottomAt < 250 || this.playerWaitingAt(car, car.bottomLevel);
      const lastUsed = Math.max(car.riddenAt, car.arrivedAt);

      if (car.moving === 0) {
        if (riding && !car.waitForStepOff) car.moving = car.atTop ? 1 : -1;
        else if (!riding && car.atTop && wantBottom && !wantTop) car.moving = 1;
        else if (!riding && !car.atTop && wantTop && !wantBottom) car.moving = -1;
        else if (!riding && car.atTop && !wantTop && time - lastUsed > ELEVATOR_RETURN_MS) car.moving = 1;
      }

      if (car.moving !== 0) {
        const target = car.moving < 0 ? car.topY : car.bottomY;
        const arrived = car.moving < 0 ? car.y <= target : car.y >= target;
        if (arrived) {
          car.body.reset(car.x, target);
          car.atTop = car.moving < 0;
          car.moving = 0;
          car.waitForStepOff = riding;
          car.arrivedAt = time;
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

  makePredator(x, y, sentry) {
    const predator = this.predatorGroup.create(x, y, 'predator').setDepth(1);
    predator.body.setSize(12, 14).setOffset(2, 2); // a little smaller than the art, so you only get caught when you really touch
    predator.setCollideWorldBounds(true);
    predator.startX = x;
    predator.startY = y;
    predator.sentry = sentry; // guards one spot instead of roaming
    predator.homeRange = Infinity; // how many tiles from its start it may roam
    predator.section = this.sectionAt(Math.floor(x / TILE), Math.floor(y / TILE)); // the area it wanders in
    predator.turnMs = SENTRY_TURN_MS;
    Object.assign(predator, this.predatorOptions());
    predator.alert = this.add
      .text(x, y - TILE, '!', { ...FONT, fontSize: '12px', color: TEXT_COLORS.hotPink })
      .setOrigin(0.5, 1)
      .setDepth(3)
      .setVisible(false);
    this.resetPredator(predator);
    return predator;
  }

  // Back to its starting spot, calm
  resetPredator(predator) {
    predator.body.reset(predator.startX, predator.startY); // reset() also clears the fall: speed and touching flags
    predator.setAngle(0);
    predator.searchNode = null;
    predator.waitingForCar = false;
    predator.alertUntil = 0;
    predator.lookUntil = 0;
    predator.body.setAllowGravity(true);
    predator.dir = predator.sentry ? -1 : 1; // 1 = facing right, -1 = facing left
    predator.state = predator.sentry ? 'guard' : 'roam'; // also 'chase' and 'search'
    predator.chasing = false;
    predator.lastDetected = -Infinity;
    predator.sawYou = false;
    predator.path = null;
    predator.jumping = false;
    predator.ridingCar = null;
    predator.idleUntil = 0;
    predator.turnAt = 0;
    predator.lostCount = 0;
  }

  // True if a predator could stand on this map tile (ground, water or a crumbling block)
  // (not water: predators won't step in it, they jump over it)
  solidChars() { return '#X'; }

  // Map letters that only some levels use. Level 3 has its own (statues, scales...).
  makeExtra(cell, x, y) {
    if (cell === 'K') this.makeFlag(x, y);
  }

  // A checkpoint: a small lamp post that lights up when you walk past it
  makeFlag(x, y) {
    if (!this.textures.exists('checkpoint-off')) {
      [['checkpoint-off', COLORS.purple], ['checkpoint-on', COLORS.hotPink]].forEach(([key, light]) => {
        const g = this.make.graphics({ x: 0, y: 0, add: false });
        g.fillStyle(COLORS.night).fillRect(4, 4, 2, 12);
        g.fillStyle(light).fillRect(1, 0, 8, 5);
        g.fillStyle(COLORS.peach).fillRect(3, 1, 2, 2);
        g.generateTexture(key, 10, 16);
        g.destroy();
      });
    }
    const image = this.add.image(x, y, 'checkpoint-off').setDepth(0.5);
    this.flags.push({ x, y, image, reached: false });
  }

  touchFlags() {
    for (const flag of this.flags) {
      if (flag.reached) continue;
      if (Math.abs(this.player.x - flag.x) > 12 || Math.abs(this.player.y - flag.y) > 24) continue;
      if (this.predators.some((p) => p.state === 'chase')) continue; // no saving in the middle of a chase
      flag.reached = true;
      flag.image.setTexture('checkpoint-on');
      this.checkpoint = { x: flag.x, y: flag.y };
      this.showNote('CHECKPOINT'); // same spot as other messages, so they replace each other instead of overlapping
    }
  }

  // Plants sway once when the player moves through them, then settle back
  swayPlants() {
    const body = this.player.body;
    if (Math.abs(body.velocity.x) < 1 && Math.abs(body.velocity.y) < 1) return;
    for (const plant of this.plants) {
      if (plant.anims.isPlaying) continue;
      const touching = Math.abs(plant.x - this.player.x) < 12 && body.bottom > plant.y - TILE && body.top < plant.y;
      if (!touching) continue;
      plant.play({ key: 'plant-' + plant.kind, repeat: 0, frameRate: 8 });
      plant.once('animationcomplete', () => plant.setFrame(plant.kind));
    }
  }

  // A plant in the foreground: drawn in front of the player and predators, but it doesn't block anything.
  // The column picks which of Angad's three plants it is. It stays still until you move past it.
  makePlant(x, y, column) {
    const kind = column % 3;
    const plant = this.add.sprite(x, y + TILE / 2, 'plants', kind).setOrigin(0.5, 1).setDepth(1.5);
    plant.kind = kind;
    this.plants.push(plant);
    return plant;
  }
  isSolid(column, row) {
    return this.solidTiles.has(`${column},${row}`);
  }

  // Looks at the tile just ahead of the predator's feet.
  // Returns 'floor' (keep walking), 'drop' (a ledge with ground somewhere below) or 'pit' (nothing below)
  groundAhead(predator, dir) {
    const column = Math.floor((predator.x + dir * (TILE / 2 + 2)) / TILE);
    const row = Math.floor((predator.body.bottom + 1) / TILE);
    if ((this.rows[row] || '')[column] === '~') return 'pit'; // water: jump over it
    if (this.isSolid(column, row)) return 'floor';
    for (let r = row + 1; r < this.rows.length; r++) {
      if (this.isSolid(column, r)) return 'drop';
    }
    return 'pit';
  }

  update(time, delta) {
    this.sortCameras();
    if (this.ended) return;
    this.crates.getChildren().forEach((crate) => (crate.body.immovable = false));
    const seconds = delta / 1000;

    this.updateElevators(this.time.now);
    this.movePlayer(time, seconds);
    this.swayPlants();
    this.touchFlags();
    if (this.ended) return; // drowned
    this.updatePredators();
    this.drawHud(time);
    this.drawPartArrow();
    this.updatePuzzles();
    this.gateHint();
    this.updateRepair(seconds);
    this.crates.getChildren().forEach((crate) => {
      if (crate.y > this.worldHeight + TILE * 2) crate.body.reset(crate.startX, crate.startY); // fell out: back it comes
    });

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
    for (const l of this.ladders.getChildren()) { const b = l.body; if (body.right > b.left && body.left < b.right && body.bottom >= b.top - 2 && body.top < b.bottom) ladder = l; } // right at the top still counts, so letting go of Up there keeps you at the top
    if (!ladder) this.climbing = false;
    else if ((up || (downHeld && !onGround)) && time - (this.leftLadderAt || -Infinity) > 300) this.climbing = true;
    body.setAllowGravity(!this.climbing);
    if (this.climbing) {
      this.player.setVelocityY(up ? -CLIMB_SPEED : downHeld ? CLIMB_SPEED : 0);
      if (up && body.bottom <= ladder.body.top + 2) {
        this.player.setVelocityY(0); // stop at the top...
        this.player.y -= body.bottom - ladder.body.top; // ...level with the platform, so you don't snag on its edge
      }
      if (!left && !right) this.player.x = ladder.x; // stay centered so you don't snag on nearby platforms
      this.jumpPressedAt = -Infinity; // Up climbs instead of jumping
      // At the top, stepping left or right gets off the ladder: lift your feet just above the top
      // so you walk onto the platform instead of bumping into its side
      if ((left || right) && body.bottom <= ladder.body.top + TILE + 2) {
        body.reset(this.player.x, this.player.y - (body.bottom - ladder.body.top) - 1);
        this.player.setVelocityX(velocityX);
        this.climbing = false;
        body.setAllowGravity(true);
        this.leftLadderAt = time; // don't grab the ladder again straight away
      }
    }

    if (jumpPressed && onGround && !downHeld) {
      this.player.setVelocityY(JUMP_VELOCITY);
      this.jumpPressedAt = -Infinity; // used up
    }

    // Hiding: underwater, predators can't see or smell you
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
    const packAlerted = this.predators.some((p) => p.chasing);
    this.chased = false;
    this.seen = false;
    // Sneaking shrinks how far they can see and smell you
    const baseScent = this.sneaking ? SCENT_RANGE_SNEAK : SCENT_RANGE;
    const baseVision = this.sneaking ? VISION_RANGE_SNEAK : VISION_RANGE;
    const now = this.time.now;
    this.visionCones.clear();
    // Where the player is on the predators' map (kept while jumping)
    this.playerNode = this.navNodeUnder(this.player.x, this.player.body.bottom) || this.playerNode;

    for (const predator of this.predators) {
      const boost = (packAlerted && !predator.chasing) || now < (predator.alertUntil || 0) ? ALERT_SCENT_BOOST : 1;
      const scentRange = baseScent * boost;
      const visionRange = baseVision * boost;
      // Fell into a pit: put it back where it started
      if (predator.y > this.worldHeight + TILE * 2) this.resetPredator(predator);

      // See you (in its cone, nothing in the way) or smell you (close, no ground in the way): chase.
      // Lose you (you hide underwater, or stay out of sight and smell for a while): it goes to
      // where it last noticed you and looks around before going back to what it was doing.
      const sees = !this.hidden && !TEST_MODE && this.canSee(predator, visionRange);
      const smells = !this.hidden && !TEST_MODE && !sees && this.canSmell(predator, scentRange);
      if (sees || smells) {
        if (predator.state !== 'chase') {
          this.callPack(predator, now);
          this.dropPath(predator);
        }
        predator.state = 'chase';
        predator.lastDetected = now;
        predator.sawYou = sees;
        predator.lastSeenX = this.player.x;
        predator.lastSeenBottom = this.player.body.bottom;
      } else if (
        predator.state === 'chase' &&
        (this.hidden || (now - predator.lastDetected > LOSE_TRACK_MS && !predator.ridingCar))
      ) {
        this.startSearch(predator, predator.lastSeenX, predator.lastSeenBottom);
      }
      predator.chasing = predator.state === 'chase';
      if (predator.chasing && predator.sawYou) this.seen = true;

      if (predator.state === 'chase') this.chase(predator, now);
      else if (predator.state === 'search') this.search(predator, now);
      else if (predator.state === 'guard') this.guard(predator, now);
      else this.roam(predator, now);

      // Scared of water: if it ever ends up standing on it, it leaps off
      if (this.onWater(predator)) {
        this.dropPath(predator);
        predator.setVelocity(predator.dir * PREDATOR_SPEED * 3, PREDATOR_JUMP_VELOCITY);
      }

      // Face the way it's moving
      if (Math.abs(predator.body.velocity.x) > 1) predator.dir = Math.sign(predator.body.velocity.x);
      predator.setFlipX(predator.dir < 0);
      if (predator.chasing) this.chased = true;

      predator.alert
        .setText(predator.state === 'search' ? '?' : '!')
        .setPosition(predator.x, predator.body.top - 1)
        .setVisible(predator.state === 'chase' || predator.state === 'search');
      if (SHOW_VISION_CONES) this.drawVisionCone(predator, visionRange);

      // Caught: it touched you while you weren't hidden
      const pb = this.player.body.center;
      const touching = Math.abs(pb.x - predator.body.center.x) < 15 && Math.abs(pb.y - predator.body.center.y) < 17;
      if (!this.hidden && !TEST_MODE && touching) {
        this.endLevel('A PREDATOR CAUGHT YOU', false);
        return;
      }
    }
  }

  // A predator that spots you calls the others in its area that are nearby: they come to look.
  // It also howls to warn the predators in the other areas: they get sharper senses for a while
  // and go to the edge of their own area closest to you.
  callPack(caller, now) {
    let warned = false;
    for (const other of this.predators) {
      if (other === caller || other.state === 'chase') continue;
      if (other.section === caller.section) {
        if (Phaser.Math.Distance.Between(caller.x, caller.y, other.x, other.y) > PACK_CALL_RANGE) continue;
        this.startSearch(other, this.player.x, this.player.body.bottom);
      } else {
        other.alertUntil = now + WARN_ALERT_MS;
        const spot = this.warnSpot(other);
        if (!spot) continue;
        this.startSearch(other, this.player.x, this.player.body.bottom);
        other.searchNode = spot;
        warned = true;
      }
    }
    if (warned && now - (this.lastHowlAt || -Infinity) > 6000) {
      this.lastHowlAt = now;
      this.showNote('A predator howled. The others are on alert!');
    }
  }

  startSearch(predator, x, bottom) {
    predator.state = 'search';
    predator.chasing = false;
    predator.searchNode = this.navNodeUnder(x, bottom);
    predator.lookUntil = 0;
    this.dropPath(predator);
  }

  // ---- Predator behaviour ----

  // Wander: pick somewhere it can get to, go there, look around for a bit, repeat
  roam(predator, now) {
    if (predator.path) {
      const result = this.followPath(predator, PREDATOR_SPEED, now);
      if (result === 'moving') return;
      this.dropPath(predator);
      if (result === 'done') {
        predator.idleUntil = now + Phaser.Math.Between(500, 2200);
        predator.turnAt = now + 600;
      }
      return;
    }
    this.holdStill(predator);
    if (now < predator.idleUntil) {
      if (now > predator.turnAt) {
        if (Math.random() < 0.5) predator.dir *= -1; // look around
        predator.turnAt = now + Phaser.Math.Between(600, 1400);
      }
      return;
    }
    this.pickRoamTarget(predator, now);
  }

  pickRoamTarget(predator, now) {
    const start = this.predatorNode(predator);
    if (!start) {
      // Not on a spot it knows (a corner, a crate edge): step toward the nearest one
      const near = this.navNodeUnder(predator.x, predator.body.bottom) || this.nearestNode(predator);
      if (near) this.setPath(predator, [{ key: near.key, from: near.key, type: 'walk' }], now);
      predator.idleUntil = now + 300;
      return;
    }
    const found = this.navSearch(start.key, null);
    const choices = [];
    for (const [key, distance] of found.dist) {
      if (distance < Math.min(4, predator.homeRange) || distance > 40) continue; // (a small home range still lets it wander)
      const node = this.nav.get(key);
      if (!node.stand || node.car || Math.abs(node.c - this.startColumn) < this.safeColumns) continue;
      if (predator.section && !this.inSection(node, predator.section)) continue; // stays in its own area
      if (Math.abs(node.c * TILE + TILE / 2 - predator.startX) > predator.homeRange * TILE) continue;
      choices.push(key);
    }
    if (choices.length === 0) {
      predator.idleUntil = now + 1000;
      return;
    }
    this.setPath(predator, this.pathTo(found, Phaser.Utils.Array.GetRandom(choices)), now);
  }

  // Sentry: stand on its spot and turn around every few seconds (walk back there after a chase)
  guard(predator, now) {
    if (predator.path) {
      const result = this.followPath(predator, PREDATOR_SPEED, now);
      if (result !== 'moving') this.dropPath(predator);
      return;
    }
    const away = Math.abs(predator.x - predator.startX) > 4 || Math.abs(predator.y - predator.startY) > 8;
    if (away) {
      const planned = predator.homeNode && this.planPath(predator, predator.homeNode.key, now) && predator.path;
      if (!planned) predator.setVelocityX(Math.sign(predator.startX - predator.x) * PREDATOR_SPEED);
      return;
    }
    this.holdStill(predator);
    if (!predator.turnAt) predator.turnAt = now + predator.turnMs;
    if (now > predator.turnAt) {
      predator.dir *= -1;
      predator.turnAt = now + predator.turnMs;
    }
  }

  // Go to where it last noticed you and look both ways
  search(predator, now) {
    const done = () => {
      predator.state = predator.sentry ? 'guard' : 'roam';
      predator.turnAt = 0;
      this.dropPath(predator);
    };
    if (predator.lookUntil) {
      this.holdStill(predator);
      if (now > predator.turnAt) {
        predator.dir *= -1;
        predator.turnAt = now + 650;
      }
      if (now > predator.lookUntil) done();
      return;
    }
    const lookAround = () => {
      this.dropPath(predator);
      predator.lookUntil = now + SEARCH_LOOK_MS;
      predator.turnAt = now + 650;
    };
    if (!predator.searchNode) return lookAround();
    if (!predator.path && !this.planPath(predator, predator.searchNode.key, now)) {
      if (++predator.lostCount > 3) lookAround();
      return;
    }
    const result = this.followPath(predator, PREDATOR_SPEED * 1.5, now);
    if (result === 'done') lookAround();
    else if (result === 'lost') {
      this.dropPath(predator);
      if (++predator.lostCount > 3) lookAround();
    }
  }

  // Run at the player, 2x faster than walking, using the map to find a way there
  chase(predator, now) {
    const speed = PREDATOR_SPEED * CHASE_SPEED_MULTIPLIER;
    const dx = this.player.x - predator.x;
    const close = Math.abs(dx) < TILE * 1.5 && Math.abs(this.player.body.bottom - predator.body.bottom) < TILE;
    if (close && !predator.ridingCar) {
      this.dropPath(predator);
      this.directChase(predator, speed);
      return;
    }
    const goal = this.playerNode;
    const busy = predator.jumping || predator.ridingCar;
    const stale = !predator.path || (predator.pathGoal !== (goal && goal.key) && now - predator.plannedAt > 250) || now - predator.plannedAt > 1200;
    if (!busy && goal && stale) {
      if (!this.planPath(predator, goal.key, now)) this.dropPath(predator);
    }
    if (!predator.path) {
      this.directChase(predator, speed);
      return;
    }
    const result = this.followPath(predator, speed, now);
    if (result === 'done') {
      this.dropPath(predator);
      this.directChase(predator, speed);
    } else if (result === 'lost') {
      this.dropPath(predator);
    }
  }

  // No path (or right next to you): run straight at you, jumping walls and gaps it can clear
  directChase(predator, speed) {
    const body = predator.body;
    body.setAllowGravity(true);
    const dx = this.player.x - predator.x;
    const dir = Math.sign(dx) || predator.dir;
    let velocityX = Math.abs(dx) > 2 ? dir * speed : 0;
    const onGround = body.blocked.down || body.touching.down;
    if (onGround && velocityX !== 0) {
      const wall = dir > 0 ? body.blocked.right : body.blocked.left;
      const ahead = this.groundAhead(predator, dir);
      if (wall) predator.setVelocityY(PREDATOR_JUMP_VELOCITY);
      else if (ahead === 'pit') {
        if (this.canClearGap(predator, dir)) predator.setVelocityY(PREDATOR_JUMP_VELOCITY);
        else velocityX = 0; // wait at the edge
      }
    }
    predator.setVelocityX(velocityX);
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

  holdStill(predator) {
    predator.setVelocityX(0);
    if (!predator.body.allowGravity) predator.setVelocityY(0); // hanging on a ladder
  }

  dropPath(predator) {
    predator.path = null;
    predator.jumping = false;
    predator.ridingCar = null;
    predator.waitingForCar = false;
  }

  setPath(predator, path, now) {
    predator.path = path && path.length ? path : null;
    predator.pathStep = 0;
    predator.stepStartedAt = now;
    predator.plannedAt = now;
    predator.pathGoal = path && path.length ? path[path.length - 1].key : null;
  }

  planPath(predator, goalKey, now) {
    const start = this.predatorNode(predator);
    if (!start) return false;
    if (start.key === goalKey) {
      this.setPath(predator, [], now);
      predator.plannedAt = now;
      predator.pathGoal = goalKey;
      return true;
    }
    const path = this.pathTo(this.navSearch(start.key, goalKey), goalKey);
    if (!path) return false;
    this.setPath(predator, path, now);
    predator.lostCount = 0;
    return true;
  }

  // ---- The predators' map ----
  // Every tile a predator can stand on (or hang on, on a ladder) is a spot. Spots are joined by
  // the moves between them: walk, drop off a ledge, jump, climb, or ride an elevator.

  navKey(column, row) {
    return row * this.navWidth + column;
  }

  buildNav() {
    const rows = this.rows;
    const W = rows[0].length;
    const H = rows.length;
    this.navWidth = W;
    const cellAt = (c, r) => (c < 0 || c >= W ? '#' : r < 0 || r >= H ? '.' : rows[r][c]);
    const blocks = (c, r) => this.solidChars().includes(cellAt(c, r)) || cellAt(c, r) === 'G'; // gates count as walls
    const blocksOrWater = (c, r) => blocks(c, r) || cellAt(c, r) === '~'; // jumps can't land in water

    // Elevator cars: the 4 tiles on the car, at the bottom and at the top
    const carCells = new Map();
    for (const car of this.elevators.getChildren()) {
      const left = Math.round(car.x / TILE);
      for (let i = 0; i < 4; i++) {
        carCells.set(this.navKey(left + i, car.bottomLevel / TILE - 1), { car, top: false });
        carCells.set(this.navKey(left + i, car.topLevel / TILE - 1), { car, top: true });
      }
    }
    const standable = (c, r) =>
      c >= 0 && c < W && r >= 0 && r < H && !blocks(c, r) && cellAt(c, r) !== 'T' && cellAt(c, r) !== '~' &&
      (blocks(c, r + 1) || carCells.has(this.navKey(c, r)));

    // Ladder tiles (a ladder can be climbed until your feet are at its top)
    const ladderCells = new Set();
    rows.forEach((row, r) => {
      [...row].forEach((cell, c) => {
        if (cell !== 'L') return;
        const top = this.elevatorTopRow(r, c); // same reach as makeLadder
        for (let k = top === null ? r - 8 : top - 1; k <= r; k++) if (k >= 0 && !blocks(c, k)) ladderCells.add(this.navKey(c, k));
      });
    });

    const nav = new Map();
    for (let r = 0; r < H; r++) {
      for (let c = 0; c < W; c++) {
        const key = this.navKey(c, r);
        if (!standable(c, r) && !ladderCells.has(key)) continue;
        nav.set(key, { key, c, r, stand: standable(c, r), ladder: ladderCells.has(key), car: carCells.get(key) || null, edges: [] });
      }
    }
    const link = (from, to, type, cost, jumpV) => from.edges.push({ to: to.key, type, cost, jumpV });

    for (const n of nav.values()) {
      const { c, r } = n;
      if (n.ladder) {
        for (const dr of [-1, 1]) {
          const m = nav.get(this.navKey(c, r + dr));
          if (m && m.ladder) link(n, m, 'climb', 1.5);
        }
      }
      for (const dir of [-1, 1]) {
        // Walk to the next tile, or step off a ledge and drop
        const side = nav.get(this.navKey(c + dir, r));
        if (side) link(n, side, 'walk', side.car ? 1.5 : 1);
        else if (!blocks(c + dir, r) && cellAt(c + dir, r) !== 'T') {
          for (let rr = r + 1; rr < H; rr++) {
            if (blocks(c + dir, rr) || cellAt(c + dir, rr) === 'T' || cellAt(c + dir, rr) === '~') break;
            const below = nav.get(this.navKey(c + dir, rr));
            if (below && below.stand) {
              if (!below.car) link(n, below, 'drop', 2 + (rr - r) * 0.3);
              break;
            }
          }
        }
        // Jump: up to 3 tiles across a gap, up to 3 tiles up, with room overhead
        if (n.car || !n.stand) continue; // no jumping off partway up a vine or ladder
        for (let d = 1; d <= 4; d++) {
          for (let dy = -3; dy <= 3; dy++) {
            if (d === 1 && dy >= 0) continue; // walking or dropping does these
            if (dy < 0 && d > 3) continue;
            const t = nav.get(this.navKey(c + dir * d, r + dy));
            if (!t || !t.stand || t.car) continue;
            const jumpV = this.planJump(c, r, c + dir * d, r + dy, blocksOrWater);
            if (jumpV !== null) link(n, t, 'jump', d + 1.5 + Math.max(0, -dy) * 0.5, jumpV);
          }
        }
      }
    }

    // Ride each elevator between its two floors
    for (const car of this.elevators.getChildren()) {
      const column = Math.round(car.x / TILE) + 1;
      const bottom = nav.get(this.navKey(column, car.bottomLevel / TILE - 1));
      const top = nav.get(this.navKey(column, car.topLevel / TILE - 1));
      if (bottom && top) {
        link(bottom, top, 'ride', 8);
        link(top, bottom, 'ride', 8);
      }
    }
    this.nav = nav;
    for (const predator of this.predators) predator.homeNode = this.navNodeUnder(predator.startX, predator.startY + TILE / 2);
  }

  // Tries the jump from tile (c, r) to tile (tc, tr) in a quick pretend run, from running off the
  // edge (no hop) up to a full jump. Returns the lowest jump speed that lands there without hitting anything
  // overhead, or null if none does. Predators use that speed when they make the jump for real.
  planJump(c, r, tc, tr, blocks) {
    const dt = 1 / 60;
    const startX = c * TILE + TILE / 2;
    const startFeet = (r + 1) * TILE;
    const targetX = tc * TILE + TILE / 2;
    const targetFeet = (tr + 1) * TILE;
    const hits = (x, feet) => {
      for (let col = Math.floor((x - 7) / TILE); col <= Math.floor((x + 7) / TILE); col++) {
        for (let row = Math.floor((feet - 15) / TILE); row <= Math.floor((feet - 1) / TILE); row++) {
          if (blocks(col, row)) return true;
        }
      }
      return false;
    };
    // 0 = no hop, just run off the edge (only works going down)
    const speeds = targetFeet > startFeet ? [0, 160, 200, 240, -PREDATOR_JUMP_VELOCITY] : [160, 200, 240, -PREDATOR_JUMP_VELOCITY];
    for (const v of speeds) {
      const disc = v * v + 2 * GRAVITY * (targetFeet - startFeet);
      if (disc < 0) continue; // not high enough
      const vx = (targetX - this.leaveX(c, startX, targetX, v)) / ((v + Math.sqrt(disc)) / GRAVITY);
      if (Math.abs(vx) > 140) continue; // too far for this height
      let x = startX;
      let feet = startFeet;
      let vy = -v;
      for (let i = 0; i < 180; i++) {
        if (!hits(x + vx * dt, feet)) x += vx * dt; // slide along walls
        vy += GRAVITY * dt;
        const next = feet + vy * dt;
        if (hits(x, next)) {
          if (vy < 0) break; // bumped its head
          const landed = Math.floor((next - 1) / TILE) * TILE;
          if (v === 0 && landed === startFeet) {
            vy = 0; // still running along the ledge it started on
            continue;
          }
          if (Math.abs(landed - targetFeet) < 2 && Math.abs(x - targetX) < 10) return v;
          break;
        }
        feet = next;
        if (feet > (this.rows.length + 2) * TILE) break; // fell out of the level
      }
    }
    return null;
  }

  // The closest spot on the same row as the predator's feet (or the row below), for when it is
  // standing somewhere odd and needs to step back onto a spot it knows
  nearestNode(predator) {
    const row = Math.floor((predator.body.bottom - 2) / TILE);
    const col = Math.floor(predator.x / TILE);
    for (let d = 1; d <= 3; d++) {
      for (const c of [col - d, col + d]) {
        for (const r of [row, row + 1]) {
          const n = this.nav.get(this.navKey(c, r));
          if (n && n.stand) return n;
        }
      }
    }
    return null;
  }

  // Where a jump really starts. With no hop it's where the predator walks off the edge of its tile.
  leaveX(column, x, targetX, v) {
    if (v !== 0) return x;
    return targetX > x ? (column + 1) * TILE + TILE / 2 : column * TILE - TILE / 2;
  }

  // The spot at (x, feet), or the first one below it.
  // In water it's the spot on top of the water.
  navNodeUnder(x, bottom) {
    const c = Math.floor(x / TILE);
    const feetRow = Math.floor((bottom - 2) / TILE);
    const solid = (r) => this.solidChars().includes((this.rows[r] || '.')[c] || '#');
    if (solid(feetRow)) return this.nav.get(this.navKey(c, feetRow - 1)) || null;
    for (let r = Math.max(0, feetRow); r < this.rows.length; r++) {
      const node = this.nav.get(this.navKey(c, r));
      if (node) return node;
      if (solid(r)) return null;
    }
    return null;
  }

  // The spot a predator is on right now (only when it's standing or hanging on a ladder)
  predatorNode(predator) {
    const body = predator.body;
    const onLadder = !body.allowGravity;
    if (!onLadder && !(body.blocked.down || body.touching.down)) return null;
    const r = Math.floor((body.bottom - 2) / TILE);
    for (const x of [predator.x, body.left + 1, body.right - 1]) {
      const node = this.nav.get(this.navKey(Math.floor(x / TILE), r));
      if (node) return node;
    }
    return null;
  }

  // Cheapest moves from one spot to every other (stops early at goalKey if given)
  navSearch(startKey, goalKey) {
    const dist = new Map([[startKey, 0]]);
    const prev = new Map();
    const heap = [[0, startKey]];
    while (heap.length) {
      const [d, key] = heapPop(heap);
      if (d > dist.get(key)) continue;
      if (key === goalKey) break;
      for (const edge of this.nav.get(key).edges) {
        const nd = d + edge.cost;
        if (nd < (dist.has(edge.to) ? dist.get(edge.to) : Infinity)) {
          dist.set(edge.to, nd);
          prev.set(edge.to, { from: key, type: edge.type, jumpV: edge.jumpV });
          heapPush(heap, [nd, edge.to]);
        }
      }
    }
    return { dist, prev };
  }

  // The list of moves to goalKey, or null if it can't get there
  pathTo(found, goalKey) {
    if (!found.dist.has(goalKey)) return null;
    const steps = [];
    for (let key = goalKey; found.prev.has(key); key = found.prev.get(key).from) {
      const step = found.prev.get(key);
      steps.push({ key, from: step.from, type: step.type, jumpV: step.jumpV });
    }
    return steps.reverse();
  }

  carHere(info) {
    return info.car.moving === 0 && info.car.atTop === info.top;
  }

  // True if the crumbling block under a spot is broken right now
  brokenUnder(node) {
    const block = this.crumbleAt.get(`${node.c},${node.r + 1}`);
    return block ? !block.body.enable : false;
  }

  // Moves a predator one step along its path.
  // Returns 'moving', 'done' (got there) or 'lost' (something went wrong: it needs a new path)
  followPath(p, speed, now) {
    if (!p.path || p.pathStep >= p.path.length) return 'done';
    const step = p.path[p.pathStep];
    const to = this.nav.get(step.key);
    const from = this.nav.get(step.from);
    const body = p.body;
    const onGround = body.blocked.down || body.touching.down;
    const tx = to.c * TILE + TILE / 2;
    const toBottom = (to.r + 1) * TILE;
    const next = () => {
      p.pathStep++;
      p.stepStartedAt = now;
      return p.pathStep >= p.path.length ? 'done' : 'moving';
    };
    const waiting = step.type === 'ride' || p.waitingForCar || p.waitingForBlock;
    if (now - p.stepStartedAt > (waiting ? 20000 : 4000)) return 'lost';
    p.waitingForCar = false;
    p.waitingForBlock = false;

    // Don't step onto a broken block, or into an elevator shaft when the car isn't there:
    // wait (and call the car)
    if (step.type !== 'ride' && step.type !== 'climb' && this.brokenUnder(to) && !p.jumping) {
      p.waitingForBlock = true;
      this.holdStill(p);
      return 'moving';
    }
    if (to.car && step.type !== 'ride' && !from.car && !this.carHere(to.car)) {
      p.waitingForCar = true;
      if (to.car.top) to.car.car.callTopAt = now;
      else to.car.car.callBottomAt = now;
      this.holdStill(p);
      return 'moving';
    }

    if (step.type === 'walk') {
      const ontoLadder = to.ladder && !to.stand;
      const dx = tx - p.x;
      const passed = Math.abs(dx) < 8 && body.velocity.x !== 0 && Math.sign(dx) !== Math.sign(body.velocity.x);
      if (Math.abs(dx) <= 2 || passed) {
        if (ontoLadder) {
          body.setAllowGravity(false);
          p.setVelocity(0, 0);
          p.x = tx;
        }
        return next();
      }
      body.setAllowGravity(true);
      p.setVelocityX(Math.sign(dx) * speed);
      const wall = dx > 0 ? body.blocked.right : body.blocked.left;
      if (onGround && wall) p.setVelocityY(PREDATOR_JUMP_VELOCITY); // something small in the way
      if (onGround && body.bottom > Math.max(toBottom, (from.r + 1) * TILE) + 4) return 'lost'; // fell
      return 'moving';
    }

    if (step.type === 'drop') {
      body.setAllowGravity(true);
      const stillOnLedge = onGround && Math.abs(body.bottom - (from.r + 1) * TILE) < 4;
      if (stillOnLedge) {
        p.setVelocityX(Math.sign(to.c - from.c) * Math.min(speed, 60)); // keep walking until it falls
        return 'moving';
      }
      const dx = tx - p.x;
      p.setVelocityX(Math.abs(dx) > 2 ? Math.sign(dx) * Math.min(speed, 60) : 0);
      if (onGround && Math.abs(body.bottom - toBottom) < 4) return next(); // landed
      if (onGround && body.bottom > toBottom + 4) return 'lost';
      return 'moving';
    }

    if (step.type === 'jump') {
      if (!p.jumping) {
        const onLadder = !body.allowGravity;
        if (!onGround && !onLadder) return 'moving'; // wait to land first
        const fx = from.c * TILE + TILE / 2;
        if (Math.abs(p.x - fx) > 3) {
          p.setVelocityX(Math.sign(fx - p.x) * speed); // line up on the take-off spot
          return 'moving';
        }
        // Work out how fast to go sideways so it lands on the spot
        const drop = toBottom - body.bottom;
        const v = step.jumpV !== undefined ? step.jumpV : -PREDATOR_JUMP_VELOCITY; // as high as the planned jump needs
        const airTime = (v + Math.sqrt(Math.max(0, v * v + 2 * GRAVITY * drop))) / GRAVITY;
        p.jumpVx = Phaser.Math.Clamp((tx - this.leaveX(from.c, p.x, tx, v)) / airTime, -140, 140);
        body.setAllowGravity(true);
        p.setVelocity(p.jumpVx, -v);
        p.jumping = true;
        p.jumpedAt = now;
        return 'moving';
      }
      p.setVelocityX(p.jumpVx);
      const stillOnLedge = step.jumpV === 0 && Math.abs(body.bottom - (from.r + 1) * TILE) < 4; // running off the edge
      if (onGround && now - p.jumpedAt > 150 && !stillOnLedge) {
        p.jumping = false;
        if (Math.abs(body.bottom - toBottom) < 4 && Math.abs(p.x - tx) < 12) return next();
        return 'lost';
      }
      return 'moving';
    }

    if (step.type === 'climb') {
      body.setAllowGravity(false);
      p.x = tx;
      p.setVelocityX(0);
      const gap = toBottom - body.bottom;
      const climbSpeed = PREDATOR_CLIMB_SPEED * (p.state === 'chase' ? 1.5 : 1);
      const passed = body.velocity.y !== 0 && Math.sign(gap) !== Math.sign(body.velocity.y);
      if (Math.abs(gap) <= 3 || passed) {
        p.setVelocityY(0);
        p.y += gap;
        return next();
      }
      p.setVelocityY(Math.sign(gap) * climbSpeed);
      return 'moving';
    }

    if (step.type === 'ride') {
      const car = to.car.car;
      body.setAllowGravity(true);
      p.ridingCar = car; // standing on it now starts it
      const dx = tx - p.x;
      p.setVelocityX(Math.abs(dx) > 2 ? Math.sign(dx) * PREDATOR_SPEED : 0);
      if (car.moving === 0 && car.atTop === to.car.top && onGround && Math.abs(body.bottom - toBottom) < 4) {
        p.ridingCar = null;
        return next();
      }
      const onCar = Math.abs(body.bottom - car.body.top) < 4;
      if (!onCar && car.moving === 0 && now - p.stepStartedAt > 800) return 'lost';
      return 'moving';
    }
    return 'lost';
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
    if (this.hidden) status = lowOxygen ? 'HIDDEN. GET AIR SOON!' : 'HIDDEN UNDERWATER';
    else if (this.chased) status = this.seen ? 'IT SEES YOU. RUN!' : 'IT SMELLS YOU. RUN!';
    else if (this.sneaking) status = 'SNEAKING';
    else if (this.sneakBlocked && coolingDown) status = 'SNEAK IS RECHARGING';
    this.statusText.setText(status);
  }

  // Touched a part (the glowing block). When you have them all, bring them back to your rocket.
  reachDoor(block) {
    if (this.ended || !block || block.taken) return;
    if (!this.shipSpot) return this.finishLevel();
    block.taken = true;
    block.disableBody(true, true);
    this.partsFound += 1;
    if (this.partsFound < this.partsTotal) {
      this.checkpoint = { x: block.x, y: block.y }; // grabbing a part saves your progress
      return this.showNote('You found a part (' + this.partsFound + ' of ' + this.partsTotal + '). Progress saved.');
    }
    this.hasPart = true;
    const all = this.partsTotal > 1 ? 'You have all ' + this.partsTotal + ' parts!' : 'You have the ' + this.materialName() + '!';
    if (!this.shortcutHome()) return this.showNote(all + ' Go back to your ship and hold E to repair it.');
    // Level 3: the hidden shortcut takes you back to your ship
    this.physics.pause();
    this.cameras.main.fadeOut(400, 37, 24, 48);
    this.cameras.main.once('camerafadeoutcomplete', () => {
      this.player.body.reset(this.shipSpot.x - 40, this.shipSpot.y);
      this.checkpoint = { x: this.shipSpot.x - 40, y: this.shipSpot.y }; // caught now: back to the ship
      this.predators.forEach((p) => this.resetPredator(p));
      this.physics.resume();
      this.cameras.main.fadeIn(400, 37, 24, 48);
      this.showNote(all + ' Hold E at your ship to repair it.');
    });
  }

  // How much the camera zooms in on the player (1 = no zoom)
  cameraZoom() {
    return 2;
  }

  // Each thing is drawn by one camera: the HUD (fixed on screen) by the UI camera, the world by the zoomed one
  sortCameras() {
    if (!this.uiCamera) return;
    for (const obj of this.children.list) {
      if (obj.cameraSorted) continue;
      obj.cameraSorted = true;
      if (obj.scrollFactorX === 0) this.cameras.main.ignore(obj);
      else this.uiCamera.ignore(obj);
    }
  }

  // ---- Areas ----
  // A level is split into areas (rectangles of map tiles). Each predator belongs to the area it starts in:
  // it only wanders there, but it will chase you out of it, and when it spots you it howls to warn the
  // predators in the other areas.
  sections() {
    return [
      { name: 'cave', c0: 0, r0: 30, c1: 79, r1: 45 },
      { name: 'climb', c0: 84, r0: 0, c1: 125, r1: 23 },
      { name: 'surface', c0: 100, r0: 24, c1: 179, r1: 31 },
    ];
  }

  sectionAt(c, r) {
    return this.sections().find((s) => c >= s.c0 && c <= s.c1 && r >= s.r0 && r <= s.r1) || null;
  }

  inSection(node, section) {
    return node.c >= section.c0 && node.c <= section.c1 && node.r >= section.r0 && node.r <= section.r1;
  }

  // The spot in a predator's own area that is closest to you (where it goes when it hears a howl)
  warnSpot(predator) {
    const start = this.predatorNode(predator) || predator.homeNode;
    if (!start || !predator.section) return null;
    const pc = Math.floor(this.player.x / TILE);
    const pr = Math.floor((this.player.body.bottom - 2) / TILE);
    let best = null;
    let bestDistance = Infinity;
    for (const key of this.navSearch(start.key, null).dist.keys()) {
      const node = this.nav.get(key);
      if (!node.stand || node.car || !this.inSection(node, predator.section)) continue;
      const distance = Math.abs(node.c - pc) + Math.abs(node.r - pr) * 2;
      if (distance < bestDistance) {
        bestDistance = distance;
        best = node;
      }
    }
    return best;
  }

  // True if a predator is standing on top of water
  onWater(predator) {
    const body = predator.body;
    if (!(body.blocked.down || body.touching.down)) return false;
    return (this.rows[Math.floor((body.bottom + 1) / TILE)] || '')[Math.floor(predator.x / TILE)] === '~';
  }

  // ---- Crate puzzles ----
  // o = a pressure plate. G = gate tiles (a stack of them is one gate). Push a crate onto the plate
  // and the nearest gate slides open. Take the crate off and it closes again.
  makePuzzleTextures() {
    if (this.textures.exists('gate')) return;
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(COLORS.night).fillRect(0, 0, 16, 16);
    g.fillStyle(COLORS.hotPink).fillRect(2, 0, 3, 16).fillRect(7, 0, 2, 16).fillRect(11, 0, 3, 16);
    g.fillStyle(COLORS.peach).fillRect(3, 0, 1, 16).fillRect(12, 0, 1, 16);
    g.generateTexture('gate', 16, 16);
    g.clear();
    [['plate-off', COLORS.purple], ['plate-on', COLORS.peach]].forEach(([key, top]) => {
      g.fillStyle(COLORS.night).fillRect(0, 0, 16, 4);
      g.fillStyle(top).fillRect(1, 0, 14, 2);
      g.generateTexture(key, 16, 4);
      g.clear();
    });
    g.destroy();
  }

  makePlate(x, y) {
    this.makePuzzleTextures();
    const plate = this.add.image(x, y + TILE / 2, 'plate-off').setOrigin(0.5, 1).setDepth(0.6);
    plate.floorY = y + TILE / 2;
    plate.pressed = false;
    this.plates.push(plate);
  }

  makeGateTile(x, y, c, r) {
    this.makePuzzleTextures();
    let gate = this.gateList.find((g) => g.c === c && g.r1 === r - 1); // the tile above is part of it
    if (!gate) {
      gate = { c, r0: r, r1: r, tiles: [], plates: [], open: false };
      this.gateList.push(gate);
    }
    gate.r1 = r;
    gate.tiles.push(this.gates.create(x, y, 'gate').setDepth(0.8));
  }

  // Each plate opens the gate closest to it
  linkPlates() {
    for (const plate of this.plates) {
      let best = null;
      let bestDistance = Infinity;
      for (const gate of this.gateList) {
        const gy = ((gate.r0 + gate.r1) / 2) * TILE + TILE / 2;
        const distance = Phaser.Math.Distance.Between(plate.x, plate.y, gate.c * TILE + TILE / 2, gy);
        if (distance < bestDistance) {
          bestDistance = distance;
          best = gate;
        }
      }
      if (best) best.plates.push(plate);
    }
  }

  // A crate resting on a plate presses it (it snaps into place so it doesn't slide past)
  updatePuzzles() {
    for (const plate of this.plates) {
      let pressed = false;
      for (const crate of this.crates.getChildren()) {
        const b = crate.body;
        if (Math.abs(b.center.x - plate.x) > 12 || Math.abs(b.bottom - plate.floorY) > 4) continue;
        if (!plate.pressed) {
          b.reset(plate.x, crate.y);
          crate.setVelocityX(0);
        }
        pressed = true;
      }
      if (pressed !== plate.pressed) {
        plate.pressed = pressed;
        plate.setTexture(pressed ? 'plate-on' : 'plate-off');
      }
    }
    for (const gate of this.gateList) {
      const open = gate.plates.length > 0 && gate.plates.every((p) => p.pressed);
      if (open === gate.open) continue;
      if (!open && this.gateBlocked(gate)) continue; // don't close on anyone
      gate.open = open;
      for (const tile of gate.tiles) {
        tile.body.enable = !open;
        this.tweens.add({ targets: tile, alpha: open ? 0.12 : 1, duration: 300 });
      }
      if (open) this.showNote('A GATE OPENED!');
    }
  }

  gateBlocked(gate) {
    const left = gate.c * TILE;
    const top = gate.r0 * TILE;
    const bottom = (gate.r1 + 1) * TILE;
    return [this.player, ...this.predators, ...this.crates.getChildren()].some(
      (o) => o.body.right > left && o.body.left < left + TILE && o.body.bottom > top && o.body.top < bottom
    );
  }

  // Standing by a closed gate: say how to open it
  gateHint() {
    if (this.statusText.text) return;
    for (const gate of this.gateList) {
      if (gate.open) continue;
      const near = Math.abs(this.player.x - (gate.c * TILE + TILE / 2)) < 48;
      if (near && this.player.y > gate.r0 * TILE - TILE && this.player.y < (gate.r1 + 1) * TILE + TILE) {
        this.statusText.setText('PUSH A CRATE ONTO THE PLATE (R: RESET CRATES)');
        return;
      }
    }
  }

  resetCrates() {
    this.crates.getChildren().forEach((crate) => crate.body.reset(crate.startX, crate.startY));
  }

  // After grabbing the last part, does a shortcut take you straight back to the ship? (Level 3 says yes)
  shortcutHome() {
    return false;
  }

  // A message near the top of the screen that fades out after a few seconds
  // A pink arrow near the edge of the screen: points to the nearest part you haven't found (then to your ship)
  drawPartArrow() {
    if (!this.partArrow || !this.partArrow.scene) this.partArrow = this.add.graphics().setScrollFactor(0).setDepth(9);
    const g = this.partArrow.clear();
    let target = this.hasPart ? this.shipSpot : null;
    if (!this.hasPart && this.doors) {
      let best = Infinity;
      this.doors.getChildren().forEach((d) => {
        const dist = d.active ? Phaser.Math.Distance.Between(this.player.x, this.player.y, d.x, d.y) : Infinity;
        if (dist < best) { best = dist; target = d; }
      });
    }
    if (!target || Phaser.Math.Distance.Between(this.player.x, this.player.y, target.x, target.y) < 100) return;
    const a = Phaser.Math.Angle.Between(this.player.x, this.player.y, target.x, target.y);
    const x = GAME_WIDTH / 2 + Math.cos(a) * 120;
    const y = GAME_HEIGHT / 2 + Math.sin(a) * 95;
    const p = (t, r) => [x + Math.cos(a + t) * r, y + Math.sin(a + t) * r];
    g.fillStyle(COLORS.hotPink, 0.9).fillTriangle(...p(0, 8), ...p(2.5, 6), ...p(-2.5, 6));
  }

  showNote(text) {
    if (this.noteText && this.noteText.active) { // one message at a time, so they never overlap
      this.tweens.killTweensOf(this.noteText);
      this.noteText.destroy();
    }
    const note = this.add
      .text(GAME_WIDTH / 2, 48, text, { ...FONT, color: TEXT_COLORS.peach })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(10);
    this.noteText = note;
    this.sortCameras(); // only the HUD camera draws it, so it never shows up twice
    this.tweens.add({ targets: note, alpha: 0, delay: 3500, duration: 500, onComplete: () => note.destroy() });
  }

  // Back at the ship with the part: hold E to repair it (a bar fills up over the ship)
  updateRepair(seconds) {
    if (!this.shipSpot || this.ended) return;
    if (!this.hasPart) {
      if (this.partsTotal > 1 && !this.statusText.text) this.statusText.setText('PARTS ' + this.partsFound + '/' + this.partsTotal);
      return;
    }
    this.repairBar.clear();
    if (Math.abs(this.player.x - this.shipSpot.x) > 48 || Math.abs(this.player.y - this.shipSpot.y) > 24) return;
    this.statusText.setText('HOLD E TO REPAIR THE SHIP');
    if (this.keys.E.isDown) this.repair += seconds / SHIP_REPAIR_SECONDS;
    const x = this.shipSpot.x - 12;
    const y = this.shipSpot.y - 36;
    this.repairBar.fillStyle(COLORS.deepPurple).fillRect(x, y, 40, 4);
    this.repairBar.fillStyle(COLORS.hotPink).fillRect(x, y, 40 * Math.min(1, this.repair), 4);
    this.repairBar.lineStyle(1, COLORS.peach).strokeRect(x - 0.5, y - 0.5, 41, 5);
    if (this.repair >= 1) this.finishLevel();
  }

  // The ship is repaired (or the tutorial's door): freeze everything and wait for the player to choose what's next
  finishLevel() {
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
      .text(cx, cy + 6, 'You found ' + (this.partsTotal > 1 ? 'all ' + this.partsTotal + ' parts' : 'the ' + this.materialName()) + ' and repaired the ship.', { ...FONT, color: TEXT_COLORS.peach })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(31);
    this.add
      .text(cx, cy + 24, 'Enter: continue      R: play again', { ...FONT, color: TEXT_COLORS.salmon })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(31);
    this.input.keyboard.once('keydown-ENTER', () => {
      if (this.storyAfter()) this.scene.start('Story', { part: this.storyAfter() });
      else this.scene.start(this.nextLevel() || 'Menu');
    });
    this.input.keyboard.once('keydown-R', () => this.scene.restart());
  }

  // Back to the last checkpoint: predators and crates go back to where they started
  respawn(message) {
    if (this.respawning || this.ended) return;
    this.respawning = true;
    this.cameras.main.shake(200, 0.008);
    const note = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, [message, 'Back to the last checkpoint'], {
        ...FONT,
        fontSize: '16px',
        color: TEXT_COLORS.hotPink,
        align: 'center',
      })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(20);
    this.player.body.reset(this.checkpoint.x, this.checkpoint.y);
    this.oxygen = OXYGEN_MAX_SECONDS;
    this.stamina = STAMINA_MAX;
    this.predators.forEach((p) => this.resetPredator(p));
    this.crates.getChildren().forEach((crate) => crate.body.reset(crate.startX, crate.startY));
    this.time.delayedCall(1200, () => {
      note.destroy();
      this.respawning = false;
    });
  }

  // Shows a message, then restarts the level (caught or fell) or goes to the menu (won).
  // After a checkpoint, you go back to it instead of starting the whole level again.
  endLevel(message, won) {
    if (!won && this.checkpoint) return this.respawn(message);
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

// A small priority queue for the path search (smallest cost first)
function heapPush(heap, item) {
  heap.push(item);
  let i = heap.length - 1;
  while (i > 0) {
    const parent = (i - 1) >> 1;
    if (heap[parent][0] <= heap[i][0]) break;
    [heap[parent], heap[i]] = [heap[i], heap[parent]];
    i = parent;
  }
}

function heapPop(heap) {
  const top = heap[0];
  const last = heap.pop();
  if (heap.length) {
    heap[0] = last;
    let i = 0;
    for (;;) {
      const l = 2 * i + 1;
      const r = l + 1;
      let m = i;
      if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
      if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
      if (m === i) break;
      [heap[m], heap[i]] = [heap[i], heap[m]];
      i = m;
    }
  }
  return top;
}

// World 1 tiles drawn in code, in the colours of Angad's plants
function makeJungleTextures(scene) {
  const LEAF_DARK = 0x522d60;
  const LEAF = 0x80426e;
  const LEAF_LIGHT = 0xf2a67b;
  const make = (key, w, h, draw) => {
    if (scene.textures.exists(key)) return;
    const g = scene.make.graphics({ x: 0, y: 0, add: false });
    draw(g);
    g.generateTexture(key, w, h);
    g.destroy();
  };
  const soil = (g) => {
    g.fillStyle(COLORS.deepPurple).fillRect(0, 0, TILE, TILE);
    g.fillStyle(LEAF_DARK).fillRect(2, 5, 2, 1).fillRect(10, 3, 3, 1).fillRect(6, 10, 2, 1).fillRect(12, 12, 2, 1).fillRect(1, 13, 2, 1);
    g.fillStyle(COLORS.night).fillRect(5, 6, 1, 3).fillRect(6, 8, 2, 1).fillRect(13, 7, 1, 2); // little roots
    g.fillStyle(LEAF_LIGHT).fillRect(9, 13, 1, 1); // a pebble
  };
  // Soil with grass on top
  make('w1-grass', TILE, TILE, (g) => {
    soil(g);
    g.fillStyle(LEAF).fillRect(0, 0, TILE, 3);
    g.fillRect(1, 3, 2, 1).fillRect(6, 3, 1, 2).fillRect(10, 3, 2, 1).fillRect(14, 3, 1, 2); // grass hanging over the edge
    g.fillStyle(COLORS.magenta).fillRect(0, 0, TILE, 1);
    g.fillStyle(LEAF_LIGHT).fillRect(4, 0, 1, 1).fillRect(12, 0, 1, 1); // tiny flowers
  });
  // Soil under other soil
  make('w1-soil', TILE, TILE, soil);
  // A crumbling block: cracked, paler soil
  make('w1-crumble', TILE, TILE, (g) => {
    g.fillStyle(LEAF_DARK).fillRect(0, 0, TILE, TILE);
    g.fillStyle(LEAF).fillRect(0, 0, TILE, 2);
    g.fillStyle(COLORS.salmon).fillRect(4, 2, 1, 5).fillRect(5, 6, 3, 1).fillRect(10, 8, 1, 6).fillRect(8, 11, 2, 1).fillRect(12, 3, 1, 3);
    g.lineStyle(1, COLORS.night).strokeRect(0.5, 0.5, TILE - 1, TILE - 1);
  });
  // Dark jungle leaves far behind everything (kept dim so the level stays easy to read)
  make('w1-back', 64, 64, (g) => {
    g.fillStyle(0x2b1b38).fillRect(0, 0, 64, 64);
    g.fillStyle(0x32203f);
    g.fillEllipse(12, 14, 18, 7).fillEllipse(44, 8, 14, 6).fillEllipse(30, 34, 20, 8).fillEllipse(54, 46, 16, 7).fillEllipse(10, 54, 14, 6);
    g.fillStyle(COLORS.night).fillRect(21, 0, 1, 64).fillRect(50, 0, 1, 64); // hanging vines
    g.fillStyle(0x3a2547).fillRect(21, 20, 3, 1).fillRect(18, 44, 3, 1).fillRect(50, 30, 3, 1).fillRect(47, 56, 3, 1);
  });
}

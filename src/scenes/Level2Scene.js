// Level 2: the Labyrinth (World 2). PROTOTYPE made from the storyboard until Angad's designs arrive.
// Seen from above. The shadows in this maze are alive, and they are afraid of light. Your lamp keeps
// them back, but it burns oil: as the oil runs low, the light shrinks.
// If the lamp goes out, the shadows start seeping into you, like poison. Get back to light (a lantern
// post or your ship) before the SHADOW bar fills up, or they take you and the level restarts.
// You start at your crashed ship. Find the gem at the end of the maze, bring it back through the maze, and repair the ship.
//
// Map legend (each character is one 16x16 tile):
//   #  wall          .  floor        P  player start
//   R  the gem (the materials): bring it back to the ship
//   L  lantern post (safe light: standing in it refills your lamp and clears the shadows out of you)
//   B  stone block (push it)         a, b  pressure plate: opens the sliding door with the same colour
//   1, 2  sliding door (1 opens when plate a is pressed, 2 when BOTH b plates are pressed)
//   S  your crashed ship: its lights count as a safe light too

const LEVEL2 = [
  '##########################################################',
  '#...S.............#....................#.....#........#..#',
  '#.......P.........#.........L..........#.....#........#..#',
  '#..####..#..#######..#############..#..#..#..####..#..#..#',
  '#.....#..#....................#.....#..#..#.......L#.....#',
  '#.....#..#....................#.....#..#..#........#.....#',
  '####..#..###################..#..####..#..#############..#',
  '#..#..#..#.....#...........#..#..#.....#.....#..#........#',
  '#..#..#..#.....#...........#..#..#.....#.....#..#........#',
  '#..#..####..#..#..#######..#..#..#..#######..#..#..#######',
  '#..#....B....a....#...........#.....1...L....#.....#.....#',
  '#..#..............#...........#.....1........#.L...#.....#',
  '#..################..##########..#############..####..#..#',
  '#.................#.....#........#...........#..#.....#..#',
  '#.................#.....#........#...........#..#.....#..#',
  '##########..#..#######..#..#######..##########..#..#..####',
  '#........#..#..#.....#.....#.......................#.....#',
  '#........#..#..#.....#.....#.......................#.....#',
  '#..####..#..#..#..#..#######..####..#..################..#',
  '#..#..#..#..#..#..#........#..#..#.....#..B...b.......#..#',
  '#..#..#..#..#..#..#........#..#..#.....#........B...b.#..#',
  '#..#..#..#..####..#..####..#..#..#######..#######..#..#..#',
  '#...........#.....#.....#.....#..#...........#.....#.....#',
  '#...........#.....#.....#.....#..#...........#.....#...L.#',
  '#..##########..#######..#..#..#..#..##########..#######22#',
  '#..............#........#..#..#..#..#...........#..#.....#',
  '#..............#........#..#..#..#..#...........#..#.....#',
  '#..#############..##########..#..#..#..##########..#..####',
  '#........#........#.....#.....#.....#..#..#........#.....#',
  '#........#........#.....#.....#.....#..#..#........#.....#',
  '#######..#..#######..#..#..##########..#..#..####..####..#',
  '#........#...........#.................#........#......R.#',
  '#........#...........#.................#........#........#',
  '##########################################################',
];

// Tuning (change these to make the level easier or harder)
const LEVEL2_SPEED = 75; // how fast you walk (pixels per second)
const LEVEL2_OIL_MAX = 12; // seconds of light in a full lamp (there are no oil cans)
const LEVEL2_LANTERN_REFILL = 3; // oil per second you get back standing in a lantern's light
const LEVEL2_CRYSTAL_BURN = 0.4; // with the crystal, the lamp burns this fast (0.4 = lasts 2.5x longer)
const LEVEL2_PLATE_REACH = 10; // a block (or you) this close to a plate's middle presses it
const LEVEL2_LIGHT_MAX = 96; // light radius with a full lamp (pixels)
const LEVEL2_LIGHT_MIN = 30; // light radius when the lamp is almost empty
const LEVEL2_LIGHT_OUT = 10; // just a glow once the oil is gone
const LEVEL2_LANTERN_LIGHT = 44; // light radius of a lantern post
const LEVEL2_SHIP_LIGHT = 60; // light radius of your ship's lights at the start
const LEVEL2_POISON_SECONDS = 4; // with your lamp out, how long you last in the dark before the shadows take you
const LEVEL2_POISON_CLEAR = 2; // back in the light, the shadows leave you this many times faster than they came
const LEVEL2_ZOOM = 2; // the camera stays zoomed in on the player
const LEVEL2_PUZZLE_COLORS = { 1: COLORS.salmon, 2: COLORS.hotPink }; // each door matches the colour of its plates

class Level2Scene extends Phaser.Scene {
  constructor() {
    super('Level2');
  }

  // The level that comes after this one (a story scene plays in between)
  nextLevel() {
    return 'Level3';
  }

  storyAfter() {
    return 'world3';
  }

  create() {
    this.rows = LEVEL2;
    this.cols = this.rows[0].length;
    this.physics.world.gravity.y = 0; // seen from above: no falling
    this.makeTextures();

    const worldW = this.cols * TILE;
    const worldH = this.rows.length * TILE;
    this.worldW = worldW;
    this.worldH = worldH;
    this.physics.world.setBounds(0, 0, worldW, worldH);
    this.add.tileSprite(0, 0, worldW, worldH, 'w2-floor').setOrigin(0, 0).setDepth(-1);

    this.walls = this.physics.add.staticGroup();
    this.blocks = this.physics.add.group();
    this.doorGroup = this.physics.add.staticGroup();
    this.plates = [];
    const doorTiles = {};
    this.lanterns = [];
    let start = { x: TILE * 1.5, y: TILE * 1.5 };

    this.rows.forEach((row, r) => {
      [...row].forEach((cell, c) => {
        const x = c * TILE + TILE / 2;
        const y = r * TILE + TILE / 2;
        if (cell === '#') this.walls.create(x, y, 'w2-wall');
        else if (cell === 'P') start = { x, y };
        else if (cell === 'B') {
          const block = this.blocks.create(x, y, 'w2-block').setDepth(1);
          block.setDrag(900).setCollideWorldBounds(true);
          block.startX = x;
          block.startY = y;
        } else if (cell === 'a' || cell === 'b') {
          const id = cell === 'a' ? 1 : 2;
          const image = this.add.image(x, y, 'w2-plate').setTint(LEVEL2_PUZZLE_COLORS[id]).setDepth(0);
          this.plates.push({ x, y, id, image, down: false });
        } else if (cell === '1' || cell === '2') (doorTiles[cell] = doorTiles[cell] || []).push({ c, r });
        else if (cell === 'L') {
          this.add.image(x, y, 'w2-lantern').setDepth(1);
          this.lanterns.push({ x, y, r: LEVEL2_LANTERN_LIGHT });
        } else if (cell === 'S') {
          makeRocketTexture(this); // the big rocket (AsteroidScene.js), filling the open space around S
          this.add.image(x, y + TILE / 2, 'rocket').setDepth(1);
          this.shipSpot = { x, y: y + TILE / 2 };
          this.lanterns.push({ x, y, r: LEVEL2_SHIP_LIGHT }); // the ship's lights are a safe light
        } else if (cell === 'R') this.crystal = this.physics.add.staticImage(x, y, 'w2-crystal').setDepth(1);
      });
    });

    // Sliding doors: one door covers all the tiles with its number, and slides into the wall beside it
    this.doors = Object.entries(doorTiles).map(([id, tiles]) => this.makeSlidingDoor(Number(id), tiles));

    // Player: a small body so it fits the corridors easily
    this.player = this.physics.add.sprite(start.x, start.y, 'player').setDepth(2);
    this.player.body.setSize(10, 10);
    this.player.setCollideWorldBounds(true);
    this.physics.add.collider(this.player, this.walls);
    this.physics.add.collider(this.player, this.doorGroup);
    this.physics.add.collider(this.player, this.blocks);
    this.physics.add.collider(this.blocks, this.walls);
    this.physics.add.collider(this.blocks, this.doorGroup);
    this.physics.add.collider(this.blocks, this.blocks);
    this.physics.add.overlap(this.player, this.crystal, () => this.pickUpCrystal());

    // State
    this.oil = LEVEL2_OIL_MAX;
    this.hasCrystal = false;
    this.ended = false;
    this.lightRadius = LEVEL2_LIGHT_MAX;
    this.poison = 0; // how far the shadows have seeped into you (0 to 1: at 1 they take you)
    this.tip = null; // the scene object is reused on restart, so forget the last run's text
    this.flashUntil = 0;
    this.lockedTipShown = false;
    this.repair = 0; // how much of the ship is repaired (0 to 1)
    this.atShip = false;

    // The darkness: one dark screen with holes cut out where there is light
    // (it covers exactly what the camera sees)
    if (this.textures.exists('w2-dark')) this.textures.remove('w2-dark');
    this.darkTexture = this.textures.createCanvas('w2-dark', GAME_WIDTH, GAME_HEIGHT);
    this.darkImage = this.add.image(0, 0, 'w2-dark').setOrigin(0, 0).setDepth(10);
    this.darkImage.setDisplaySize(GAME_WIDTH / LEVEL2_ZOOM, GAME_HEIGHT / LEVEL2_ZOOM);

    // Cameras: the main one is zoomed in on the player (we move it ourselves each frame so the light
    // lines up exactly). A second, unzoomed camera draws only the HUD and messages on top.
    this.cameras.cameras.slice(1).forEach((c) => this.cameras.remove(c)); // left over from the last run
    this.cameras.main.setZoom(LEVEL2_ZOOM);
    this.cameras.main.setBounds(0, 0, worldW, worldH);
    this.uiCam = this.cameras.add(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.uiObjects = new Set();

    // Controls
    this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S,E');
    this.input.keyboard.on('keydown-ESC', () => this.scene.start('Menu'));
    this.input.keyboard.on('keydown-R', () => {
      if (this.ended) return; // after the level, R plays again instead
      this.blocks.getChildren().forEach((b) => {
        b.body.reset(b.startX, b.startY);
        b.body.immovable = false;
      });
      this.flashStatus('BLOCKS RESET');
    });

    // HUD
    this.hud = this.ui(this.add.graphics().setScrollFactor(0).setDepth(20));
    this.ui(this.add.text(72, 4, 'OIL', { ...FONT, color: TEXT_COLORS.salmon }).setScrollFactor(0).setDepth(20));
    this.shadowLabel = this.ui(this.add.text(72, 15, 'SHADOW', { ...FONT, color: TEXT_COLORS.hotPink }).setScrollFactor(0).setDepth(20).setVisible(false));
    this.statusText = this.ui(this.add
      .text(GAME_WIDTH - 8, 6, '', { ...FONT, color: TEXT_COLORS.peach })
      .setOrigin(1, 0)
      .setScrollFactor(0)
      .setDepth(20));
    this.ui(this.add
      .text(GAME_WIDTH - 8, GAME_HEIGHT - 4, 'LEVEL 2  Esc: leave', { ...FONT, color: TEXT_COLORS.peach })
      .setOrigin(1, 1)
      .setScrollFactor(0)
      .setDepth(20));
    this.showTip('Find the gem and bring it back to your ship. Keep your lamp lit: in the dark, the shadows seep into you.', 5000);

    // The HUD camera skips everything in the world
    this.uiCam.ignore(this.children.list.filter((o) => !this.uiObjects.has(o)));

    this.updateCamera();
    this.drawDarkness();
  }

  // Marks something as part of the HUD: drawn unzoomed by the HUD camera, not by the zoomed one
  ui(obj) {
    this.cameras.main.ignore(obj);
    this.uiObjects.add(obj);
    return obj;
  }

  // ---- Placeholder art drawn in code, in the game's palette ----
  makeTextures() {
    const make = (key, w, h, draw) => {
      if (this.textures.exists(key)) return;
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      draw(g);
      g.generateTexture(key, w, h);
      g.destroy();
    };
    make('w2-floor', TILE, TILE, (g) => {
      g.fillStyle(COLORS.deepPurple).fillRect(0, 0, TILE, TILE);
      g.fillStyle(COLORS.night).fillRect(0, 15, TILE, 1).fillRect(15, 0, 1, TILE).fillRect(5, 6, 2, 1).fillRect(10, 11, 1, 1);
    });
    make('w2-wall', TILE, TILE, (g) => {
      g.fillStyle(COLORS.purple).fillRect(0, 0, TILE, TILE);
      g.fillStyle(COLORS.magenta).fillRect(0, 0, TILE, 2);
      g.fillStyle(COLORS.deepPurple).fillRect(0, 8, TILE, 1).fillRect(7, 2, 1, 6).fillRect(12, 9, 1, 7);
    });
    make('w2-block', TILE, TILE, (g) => {
      g.fillStyle(COLORS.night).fillRect(0, 0, TILE, TILE);
      g.fillStyle(COLORS.salmon).fillRect(1, 1, 14, 14);
      g.fillStyle(COLORS.peach).fillRect(1, 1, 14, 2).fillRect(1, 1, 2, 14);
      g.fillStyle(COLORS.magenta).fillRect(5, 5, 6, 6);
    });
    make('w2-plate', TILE, TILE, (g) => {
      // white, so it can be tinted the colour of its door
      g.fillStyle(COLORS.white).fillRect(2, 2, 12, 12);
      g.fillStyle(COLORS.night).fillRect(4, 4, 8, 8);
      g.fillStyle(COLORS.white).fillRect(6, 6, 4, 4);
    });
    const doorArt = (w, h) => (g) => {
      g.fillStyle(COLORS.night).fillRect(0, 0, w, h);
      g.fillStyle(COLORS.white).fillRect(1, 1, w - 2, h - 2);
      g.fillStyle(COLORS.deepPurple);
      if (h > w) for (let y = 4; y < h - 2; y += 4) g.fillRect(3, y, w - 6, 1);
      else for (let x = 4; x < w - 2; x += 4) g.fillRect(x, 3, 1, h - 6);
    };
    make('w2-door-v', TILE, TILE * 2, doorArt(TILE, TILE * 2));
    make('w2-door-h', TILE * 2, TILE, doorArt(TILE * 2, TILE));
    make('w2-lantern', TILE, TILE, (g) => {
      g.fillStyle(COLORS.night).fillRect(7, 6, 2, 10);
      g.fillStyle(COLORS.peach).fillRect(5, 1, 6, 6);
      g.fillStyle(COLORS.white).fillRect(7, 3, 2, 2);
    });
    make('w2-crystal', TILE, TILE, (g) => {
      g.fillStyle(COLORS.hotPink).fillTriangle(8, 1, 13, 8, 3, 8).fillTriangle(3, 8, 13, 8, 8, 15);
      g.fillStyle(COLORS.peach).fillTriangle(8, 3, 10, 8, 6, 8);
    });
  }

  isFloor(c, r) {
    return r >= 0 && r < this.rows.length && c >= 0 && c < this.cols && this.rows[r][c] !== '#';
  }

  inLanternLight(x, y, pad = 0) {
    return this.lanterns.some((l) => Phaser.Math.Distance.Between(x, y, l.x, l.y) < l.r + pad);
  }

  // ---- The shadows ----
  // With your lamp out and no safe light around you, the shadows seep into you like poison.
  // Back in the light (a lantern post or the ship), they slowly leave you again.
  updateShadows(seconds) {
    const safe = this.oil > 0 || this.inLanternLight(this.player.x, this.player.y);
    if (safe) this.poison = Math.max(0, this.poison - (seconds * LEVEL2_POISON_CLEAR) / LEVEL2_POISON_SECONDS);
    else this.poison = Math.min(1, this.poison + seconds / LEVEL2_POISON_SECONDS);
    // You turn darker as they fill you up
    const shade = Phaser.Display.Color.Interpolate.ColorWithColor(
      Phaser.Display.Color.ValueToColor(COLORS.white),
      Phaser.Display.Color.ValueToColor(COLORS.purple),
      100,
      Math.round(this.poison * 100)
    );
    if (this.poison > 0) this.player.setTint(Phaser.Display.Color.GetColor(shade.r, shade.g, shade.b));
    else this.player.clearTint();
    if (this.poison >= 1) this.caught();
  }

  // ---- Puzzles: push blocks onto plates to slide doors open ----
  makeSlidingDoor(id, tiles) {
    const cs = tiles.map((t) => t.c);
    const rs = tiles.map((t) => t.r);
    const c0 = Math.min(...cs);
    const r0 = Math.min(...rs);
    const tall = Math.max(...rs) > r0;
    const x = (c0 + (tall ? 0.5 : 1)) * TILE;
    const y = (r0 + (tall ? 1 : 0.5)) * TILE;
    const image = this.doorGroup.create(x, y, tall ? 'w2-door-v' : 'w2-door-h').setTint(LEVEL2_PUZZLE_COLORS[id]).setDepth(1);
    // Slide along its length, into the wall at one end
    let slideX = 0;
    let slideY = 0;
    if (tall) slideY = this.isFloor(c0, r0 - 1) ? 30 : -30;
    else slideX = this.isFloor(c0 - 1, r0) ? 30 : -30;
    return { id, image, x, y, slideX, slideY, open: false };
  }

  // Something (a block or you) is sitting on this plate
  platePressed(plate) {
    const near = (o) => Math.abs(o.x - plate.x) < LEVEL2_PLATE_REACH && Math.abs(o.y - plate.y) < LEVEL2_PLATE_REACH;
    return near(this.player) || this.blocks.getChildren().some(near);
  }

  updatePuzzles() {
    for (const plate of this.plates) {
      // A block pushed onto a plate clicks into place and stays there (R puts the blocks back)
      for (const b of this.blocks.getChildren()) {
        if (b.body.immovable || Math.abs(b.x - plate.x) >= LEVEL2_PLATE_REACH || Math.abs(b.y - plate.y) >= LEVEL2_PLATE_REACH) continue;
        b.body.reset(plate.x, plate.y);
        b.body.immovable = true;
      }
      plate.down = this.platePressed(plate);
      plate.image.setScale(plate.down ? 0.8 : 1);
    }
    for (const door of this.doors) {
      const plates = this.plates.filter((p) => p.id === door.id);
      let open = plates.length > 0 && plates.every((p) => p.down);
      if (!open && door.open) {
        // Never slide shut on top of you or a block
        const b = door.image.body;
        const inside = (o) => Math.abs(o.x - door.x) < b.width / 2 + 6 && Math.abs(o.y - door.y) < b.height / 2 + 6;
        if (inside(this.player) || this.blocks.getChildren().some(inside)) open = true;
      }
      if (open === door.open) continue;
      door.open = open;
      door.image.body.enable = !open;
      this.tweens.killTweensOf(door.image);
      this.tweens.add({
        targets: door.image,
        x: door.x + (open ? door.slideX : 0),
        y: door.y + (open ? door.slideY : 0),
        duration: 350,
        ease: 'Quad.easeOut',
      });
      this.flashStatus(open ? 'A DOOR OPENED!' : 'A DOOR CLOSED');
    }
  }

  // ---- Items ----

  pickUpCrystal() {
    if (this.hasCrystal) return;
    this.hasCrystal = true;
    this.crystal.disableBody(true, true);
    this.cameras.main.flash(200, 237, 86, 177);
    this.oil = LEVEL2_OIL_MAX; // the gem's glow refills your lamp
    this.showTip('You have the gem! Now take it back to your ship.', 3500);
  }

  // Back at the ship with the gem, and the repair is done
  finishLevel() {
    if (this.ended) return;
    this.ended = true;
    this.physics.pause();
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    this.ui(this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, COLORS.night, 0.8).setScrollFactor(0).setDepth(30));
    this.ui(this.add
      .text(cx, cy - 16, 'LEVEL COMPLETE', { ...FONT, fontSize: '20px', color: TEXT_COLORS.peach })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(31));
    this.ui(this.add
      .text(cx, cy + 6, 'You brought the gem back and repaired the ship.', { ...FONT, color: TEXT_COLORS.peach })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(31));
    this.ui(this.add
      .text(cx, cy + 24, 'Enter: continue      R: play again', { ...FONT, color: TEXT_COLORS.salmon })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(31));
    this.input.keyboard.once('keydown-ENTER', () => this.scene.start('Story', { part: this.storyAfter() }));
    this.input.keyboard.once('keydown-R', () => this.scene.restart());
  }

  caught() {
    this.ended = true;
    this.player.setVelocity(0, 0);
    this.cameras.main.shake(250, 0.01);
    this.ui(this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, 'THE SHADOWS TOOK YOU', { ...FONT, fontSize: '20px', color: TEXT_COLORS.hotPink })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(31));
    this.time.delayedCall(1200, () => this.scene.restart());
  }

  // ---- Text on screen ----
  showTip(text, ms) {
    if (this.tip) this.tip.destroy();
    this.tip = this.ui(this.add.container(GAME_WIDTH / 2, 56).setScrollFactor(0).setDepth(21));
    const label = this.add
      .text(0, 0, text, { ...FONT, color: TEXT_COLORS.peach, align: 'center', wordWrap: { width: GAME_WIDTH - 80 } })
      .setOrigin(0.5);
    const box = this.add.rectangle(0, 0, GAME_WIDTH - 40, label.height + 12, COLORS.night, 0.85).setStrokeStyle(1, COLORS.magenta);
    this.tip.add([box, label]);
    const tip = this.tip;
    this.time.delayedCall(ms, () => {
      if (this.tip === tip) this.tweens.add({ targets: tip, alpha: 0, duration: 400 });
    });
  }

  flashStatus(text) {
    this.flashText = text;
    this.flashUntil = this.time.now + 900;
  }

  drawHud() {
    const width = 60;
    const fraction = this.oil / LEVEL2_OIL_MAX;
    const low = fraction < 0.3;
    this.hud.clear();
    this.hud.fillStyle(COLORS.deepPurple, 1).fillRect(8, 8, width, 5);
    this.hud.fillStyle(low ? COLORS.hotPink : COLORS.salmon, 1).fillRect(8, 8, fraction * width, 5);
    this.hud.lineStyle(1, COLORS.peach, 1).strokeRect(7.5, 7.5, width + 1, 6);

    // The SHADOW bar only shows up while the shadows are in you
    this.shadowLabel.setVisible(this.poison > 0);
    if (this.poison > 0) {
      this.hud.fillStyle(COLORS.night, 1).fillRect(8, 19, width, 5);
      this.hud.fillStyle(COLORS.hotPink, 1).fillRect(8, 19, this.poison * width, 5);
      this.hud.lineStyle(1, COLORS.peach, 1).strokeRect(7.5, 18.5, width + 1, 6);
    }

    let status = this.hasCrystal ? 'TAKE THE GEM BACK TO THE SHIP' : 'FIND THE GEM';
    if (this.atShip) status = 'HOLD E TO REPAIR THE SHIP';
    if (this.oil <= 0 && this.poison > 0) status = 'THE SHADOWS ARE SEEPING IN. FIND LIGHT!';
    else if (this.oil <= 0) status = 'YOUR LAMP WENT OUT!';
    else if (low) status = 'LOW OIL. HURRY!';
    if (this.flashUntil > this.time.now) status = this.flashText;
    this.statusText.setText(status);

    // Repair bar at the bottom of the screen while you're at the ship
    if (this.atShip) {
      const x = GAME_WIDTH / 2 - 40;
      const y = GAME_HEIGHT - 40;
      this.hud.fillStyle(COLORS.deepPurple, 1).fillRect(x, y, 80, 6);
      this.hud.fillStyle(COLORS.hotPink, 1).fillRect(x, y, 80 * this.repair, 6);
      this.hud.lineStyle(1, COLORS.peach, 1).strokeRect(x - 0.5, y - 0.5, 81, 7);
    }
  }

  // ---- Light and darkness ----
  // Keeps the player in the middle of the zoomed-in view (stopping at the edges of the maze).
  // viewX, viewY is the top-left corner of what the camera sees, in world pixels.
  updateCamera() {
    const z = LEVEL2_ZOOM;
    const viewW = GAME_WIDTH / z;
    const viewH = GAME_HEIGHT / z;
    this.viewX = Math.round(Phaser.Math.Clamp(this.player.x - viewW / 2, 0, Math.max(0, this.worldW - viewW)) * z) / z;
    this.viewY = Math.round(Phaser.Math.Clamp(this.player.y - viewH / 2, 0, Math.max(0, this.worldH - viewH)) * z) / z;
    this.cameras.main.centerOn(this.viewX + viewW / 2, this.viewY + viewH / 2);
  }

  drawDarkness() {
    const ctx = this.darkTexture.context;
    const z = LEVEL2_ZOOM;
    this.darkImage.setPosition(this.viewX, this.viewY);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    ctx.fillStyle = 'rgba(37, 24, 48, 0.97)'; // the night colour, almost solid
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
    ctx.globalCompositeOperation = 'destination-out';
    const hole = (x, y, worldRadius) => {
      const sx = (x - this.viewX) * z; // the dark canvas is in screen pixels
      const sy = (y - this.viewY) * z;
      const radius = worldRadius * z;
      if (sx < -radius || sy < -radius || sx > GAME_WIDTH + radius || sy > GAME_HEIGHT + radius) return;
      const glow = ctx.createRadialGradient(sx, sy, radius * 0.5, sx, sy, radius);
      glow.addColorStop(0, 'rgba(0, 0, 0, 1)');
      glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(sx - radius, sy - radius, radius * 2, radius * 2);
    };
    hole(this.player.x, this.player.y, this.lightRadius);
    const flicker = Math.sin(this.time.now / 120) * 1.5;
    for (const l of this.lanterns) hole(l.x, l.y, l.r + flicker);
    ctx.globalCompositeOperation = 'source-over';
    if (this.poison > 0) this.drawTendrils(ctx);
    this.darkTexture.refresh();
  }

  // Shadow tendrils reaching in from the edges of the screen toward you: the closer they get, the
  // closer the shadows are to taking you
  drawTendrils(ctx) {
    const px = (this.player.x - this.viewX) * LEVEL2_ZOOM;
    const py = (this.player.y - this.viewY) * LEVEL2_ZOOM;
    const t = this.time.now / 1000;
    const far = Math.hypot(GAME_WIDTH, GAME_HEIGHT) / 2 + 20;
    const reach = 6 + (1 - this.poison) * (far - 6); // where the tips are, measured from you
    ctx.strokeStyle = 'rgba(10, 6, 16, 0.95)';
    ctx.lineCap = 'round';
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2 + Math.sin(t * 0.7 + i) * 0.15;
      ctx.lineWidth = 6 + (i % 3) * 2;
      ctx.beginPath();
      for (let d = far; d >= reach; d -= 8) {
        const wave = Math.sin(d / 14 - t * 4 + i) * 5; // they wriggle
        const x = px + Math.cos(angle) * d - Math.sin(angle) * wave;
        const y = py + Math.sin(angle) * d + Math.cos(angle) * wave;
        if (d === far) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    // The edges of the screen close in too
    const glow = ctx.createRadialGradient(px, py, reach * 0.6, px, py, far);
    glow.addColorStop(0, 'rgba(10, 6, 16, 0)');
    glow.addColorStop(1, 'rgba(10, 6, 16, ' + (0.5 + this.poison * 0.5) + ')');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, GAME_WIDTH, GAME_HEIGHT);
  }

  update(time, delta) {
    if (this.ended) return;
    const seconds = Math.min(delta, 50) / 1000;
    const k = this.keys;

    // Move in any of 8 directions (same speed diagonally)
    let vx = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
    let vy = (k.DOWN.isDown || k.S.isDown ? 1 : 0) - (k.UP.isDown || k.W.isDown ? 1 : 0);
    if (vx && vy) {
      vx *= Math.SQRT1_2;
      vy *= Math.SQRT1_2;
    }
    this.player.setVelocity(vx * LEVEL2_SPEED, vy * LEVEL2_SPEED);
    if (vx) this.player.setFlipX(vx < 0);

    // The lamp burns oil, and the light shrinks as it runs low (it flickers when nearly empty).
    // Standing in the light of the ship or a lantern post tops it back up. With the gem it burns slower.
    if (this.inLanternLight(this.player.x, this.player.y)) this.oil = Math.min(LEVEL2_OIL_MAX, this.oil + LEVEL2_LANTERN_REFILL * seconds);
    else this.oil = Math.max(0, this.oil - seconds * (this.hasCrystal ? LEVEL2_CRYSTAL_BURN : 1));
    const fraction = this.oil / LEVEL2_OIL_MAX;
    let target = this.oil > 0 ? LEVEL2_LIGHT_MIN + (LEVEL2_LIGHT_MAX - LEVEL2_LIGHT_MIN) * fraction : LEVEL2_LIGHT_OUT;
    if (this.oil > 0 && fraction < 0.25) target += Math.sin(time / 45) * 3;
    this.lightRadius += (target - this.lightRadius) * Math.min(1, seconds * 6);

    // Back at the ship with the gem: hold E to repair it
    this.atShip = this.hasCrystal && Phaser.Math.Distance.Between(this.player.x, this.player.y, this.shipSpot.x, this.shipSpot.y) < 40;
    if (this.atShip && this.keys.E.isDown) {
      this.repair += seconds / SHIP_REPAIR_SECONDS;
      if (this.repair >= 1) return this.finishLevel();
    }

    this.updatePuzzles();
    this.updateShadows(seconds);
    if (this.ended) return; // the shadows took you
    this.updateCamera();
    this.drawDarkness();
    this.drawHud();
  }
}

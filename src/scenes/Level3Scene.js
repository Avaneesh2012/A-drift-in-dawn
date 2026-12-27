// Level 3: the tower (World 3). Art from Niko's "world 3 starter kit".
// No predators here: it's a puzzle level about weight. Three floors, one puzzle each:
//   bottom: put a crate on the scale to power the lift
//   middle: the gate opens only with EXACTLY the right weight on its plate
//   top:    two balances (the heavier side sinks) lift you up to the hull plating
// Weights: you = 1, a crate = 1, an iron weight (H) = 2.
// Map legend: see TestLevelScene.js, plus:
//   =  gold plank (thin: jump up through it from below, stand on top)
//   K  statue checkpoint
//   W  seesaw (tips toward you when you stand on it)
//   B  scale: push a block onto it to power the nearest lift on the same floor (the lift won't move until then)
//   H  iron weight (a heavy crate: counts as 2)
//   Y  left pan of a balance, Z  its right pan (the nearest Z to the right on the same row).
//      Each pan is 3 tiles wide starting at the letter. Leave a pit 3 tiles deep under each pan:
//      the heavier pan sinks 1 tile for each unit of extra weight (3 at most), the other one rises.
//   1-9  weighing plate (3 tiles wide, centred on the number): opens the nearest gate (G) only when
//      the weight on it is exactly that number
// Elevators (V) look different depending on which column they are in (LEVEL3_ELEVATORS).

const LEVEL3 = [
  '####################################################',
  '#......................#############################',
  '#......................#############################',
  '#......................#############################',
  '#......................#############################',
  '#....................................###############',
  '#................C.C..............D..###############',
  '#............##########.......######################',
  '#.............................######################',
  '#.............................######################',
  '#..KH.Y...Z............Y...Z..######################',
  '##^###...#...##########...#...######################',
  '##.###...#...##########...#...######################',
  '##.###...#...##########...#...######################',
  '##.#################################################',
  '#....G.............................................#',
  '#....G...............H.............................#',
  '#....G..............=====..........................#',
  '#....G.............................................#',
  '#.L..G.#.3..................C..C........K..........#',
  '############################################^...####',
  '############################################....####',
  '#..................................................#',
  '#..................................................#',
  '#..................................................#',
  '#..P..................C.......W.........B...V......#',
  '####################################################',
  '####################################################',
];

// Column of each V -> which of Niko's elevators it looks like
const LEVEL3_ELEVATORS = { 44: 'lift' };

const LEVEL3_ZOOM = 2; // the camera shows the tower 2x bigger, following the player

const LEVEL3_PAN_SPEED = 50; // how fast a balance's pans move (pixels per second)

// A tip shown the first time you walk into each area (columns and rows of the map)
const LEVEL3_HINTS = [
  { c0: 1, c1: 30, r0: 22, r1: 25, text: 'No predators here. Use weight to climb the tower!' },
  { c0: 6, c1: 26, r0: 15, r1: 19, text: 'This gate only opens with a weight of EXACTLY 3 on the plate.' },
  { c0: 3, c1: 12, r0: 1, r1: 10, text: 'The heavier side sinks. Iron = 2, crate = 1, you = 1.' },
];

const LEVEL3_COLORS = {
  wall: 0x474d4d, // tower wall behind everything
  wallLine: 0x3c4340,
  stone: 0x30383a, // solid stone blocks
  stoneTop: 0x696a6a,
  plank: 0xcfa652,
  plankLight: 0xe2c27a,
  plankDark: 0xbd9749,
  plankEnd: 0x663931,
  rope: 0x8f563b,
};

class Level3Scene extends TestLevelScene {
  constructor() {
    super('Level3');
  }

  levelRows() {
    return LEVEL3;
  }

  climbArt() {
    return 'ladder'; // the tower keeps Niko's ladder
  }

  nextLevel() {
    return null; // last level: the ending story, then the menu
  }

  storyAfter() {
    return 'ending';
  }

  materialName() {
    return 'hull plating';
  }

  shortcutHome() {
    return true; // the tower is tall: grabbing the plating takes you straight back down to the ship
  }

  // Planks count as ground for walking, jumping and the predators' map
  solidChars() {
    return '#X=';
  }

  // No predators in the tower, so no predator areas
  sections() {
    return [];
  }

  // The tower has its own stone look (in create), not World 1's jungle
  dressWorld() {}

  preload() {
    for (const [key, s] of Object.entries(SPRITES_W3)) {
      if (!this.textures.exists(key)) this.load.spritesheet(key, s.data, { frameWidth: s.w, frameHeight: s.h });
    }
  }

  create() {
    this.makeTextures();
    this.statues = [];
    this.seesaws = [];
    this.w3cars = [];
    this.scales = [];
    this.hudBars = {}; // the scene object is reused on restart, so forget the old bars
    this.pans = this.physics.add.group({ allowGravity: false, immovable: true });
    this.panMarks = []; // Y and Z on the map, paired into balances below
    this.balances = [];
    this.hintsShown = new Set();
    super.create();
    this.physics.add.collider(this.player, this.pans);
    this.physics.add.collider(this.crates, this.pans);
    this.linkBalances();
    this.safeColumns = 8;
    this.checkpoint = null;
    this.respawning = false;

    // Stone look: a brick wall behind everything, darker stone blocks
    const w = this.rows[0].length * TILE;
    this.add.tileSprite(0, 0, w, this.worldHeight, 'w3-wall').setOrigin(0, 0).setDepth(-2);
    this.ground.getChildren().forEach((tile) => {
      if (tile.isPlank) return;
      const above = (this.rows[Math.floor(tile.y / TILE) - 1] || '')[Math.floor(tile.x / TILE)];
      tile.setTexture(above === '#' ? 'w3-stone-in' : 'w3-stone'); // only the top of a wall gets the light edge
    });

    this.linkScales();

    this.ropes = this.add.graphics().setDepth(0);
    this.add
      .text(GAME_WIDTH - 8, GAME_HEIGHT - 4, 'LEVEL 3   Esc: leave', { ...FONT, color: TEXT_COLORS.peach })
      .setOrigin(1, 1)
      .setScrollFactor(0)
      .setDepth(10);
    this.checkpointText = this.add
      .text(GAME_WIDTH / 2, 40, 'CHECKPOINT', { ...FONT, fontSize: '14px', color: TEXT_COLORS.peach })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(10)
      .setAlpha(0);
    this.syncDecor();

    this.sortCameras();
    // Move the elevator art after the physics has moved the cars, so it never trails behind them
    this.events.on('postupdate', this.syncDecor, this);
    this.events.once('shutdown', () => this.events.off('postupdate', this.syncDecor, this));
  }

  cameraZoom() {
    return LEVEL3_ZOOM;
  }

  // Standing on an elevator's plank starts it, even where the floor under it is solid
  markRiders() {
    const now = this.time.now;
    for (const car of this.elevators.getChildren()) {
      const c = car.body;
      const on = (b) => (b.blocked.down || b.touching.down) && Math.abs(b.bottom - c.top) <= 3 && b.right > c.left + 2 && b.left < c.right - 2;
      if (on(this.player.body)) car.riddenAt = now;
      for (const p of this.predators) if (p.ridingCar === car && on(p.body)) car.riddenAt = now;
    }
  }

  // Plain textures drawn in code (the stone and the planks)
  makeTextures() {
    const C = LEVEL3_COLORS;
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    if (!this.textures.exists('w3-wall')) {
      g.fillStyle(C.wall).fillRect(0, 0, 32, 16);
      g.fillStyle(C.wallLine).fillRect(0, 7, 32, 1).fillRect(0, 15, 32, 1).fillRect(15, 0, 1, 7).fillRect(7, 8, 1, 7).fillRect(23, 8, 1, 7);
      g.generateTexture('w3-wall', 32, 16);
      g.clear();
    }
    if (!this.textures.exists('w3-stone')) {
      g.fillStyle(C.stone).fillRect(0, 0, TILE, TILE);
      g.fillStyle(C.stoneTop).fillRect(0, 0, TILE, 2);
      g.fillStyle(C.wallLine).fillRect(0, 8, TILE, 1).fillRect(7, 2, 1, 6).fillRect(12, 9, 1, 7);
      g.generateTexture('w3-stone', TILE, TILE);
      g.clear();
    }
    if (!this.textures.exists('w3-stone-in')) {
      g.fillStyle(C.stone).fillRect(0, 0, TILE, TILE);
      g.fillStyle(C.wallLine).fillRect(0, 7, TILE, 1).fillRect(0, 15, TILE, 1).fillRect(5, 0, 1, 7).fillRect(11, 8, 1, 7);
      g.generateTexture('w3-stone-in', TILE, TILE);
      g.clear();
    }
    if (!this.textures.exists('w3-pan')) {
      // A balance pan: a gold plank 3 tiles wide
      g.fillStyle(C.plankEnd).fillRect(0, 0, 48, 6);
      g.fillStyle(C.plankLight).fillRect(1, 0, 46, 1);
      g.fillStyle(C.plank).fillRect(1, 1, 46, 3);
      g.fillStyle(C.plankDark).fillRect(1, 4, 46, 1);
      g.generateTexture('w3-pan', 48, 6);
      g.clear();
    }
    if (!this.textures.exists('w3-weighplate')) {
      // A weighing plate on the floor, 3 tiles wide
      g.fillStyle(C.plankEnd).fillRect(0, 0, 48, 4);
      g.fillStyle(C.stoneTop).fillRect(1, 0, 46, 2);
      g.generateTexture('w3-weighplate', 48, 4);
      g.clear();
    }
    if (!this.textures.exists('w3-iron')) {
      // An iron weight with a handle and a 2 on it (drawn at 2x like the crate art, shown at half size)
      g.fillStyle(0x1f2526).fillRect(10, 1, 12, 4).fillRect(10, 1, 4, 10).fillRect(18, 1, 4, 10);
      g.fillStyle(0x1f2526).fillRect(2, 9, 28, 23);
      g.fillStyle(C.stone).fillRect(4, 11, 24, 19);
      g.fillStyle(C.stoneTop).fillRect(4, 11, 24, 3);
      g.fillStyle(COLORS.peach).fillRect(11, 16, 10, 2).fillRect(19, 16, 2, 6).fillRect(11, 21, 10, 2).fillRect(11, 21, 2, 6).fillRect(11, 26, 10, 2);
      g.generateTexture('w3-iron', 32, 32);
      g.clear();
    }
    if (!this.textures.exists('w3-plank')) {
      g.fillStyle(C.plankLight).fillRect(0, 0, TILE, 1);
      g.fillStyle(C.plank).fillRect(0, 1, TILE, 2);
      g.fillStyle(C.plankDark).fillRect(0, 3, TILE, 1);
      g.fillStyle(C.plankEnd).fillRect(0, 4, TILE, 1);
      g.generateTexture('w3-plank', TILE, TILE);
      g.clear();
    }
    g.destroy();
    const anim = (key, texture, frames, rate) => {
      if (!this.anims.exists(key))
        this.anims.create({ key, frames: this.anims.generateFrameNumbers(texture, { start: 0, end: frames - 1 }), frameRate: rate, repeat: -1 });
    };
    anim('w3-gear-turn', 'w3-gear', 4, 10);
    anim('w3-wheel-turn', 'w3-wheel', 3, 8);
    anim('w3-arch-move', 'w3-arch', 3, 6);
  }

  // Map letters the test level doesn't know
  makeExtra(cell, x, y, column, row) {
    if (cell === '=') {
      const plank = this.ground.create(x, y, 'w3-plank');
      plank.isPlank = true;
      plank.body.setSize(TILE, 6, false); // only the top of the tile is solid
      plank.body.setOffset(0, 0);
      plank.body.checkCollision.down = plank.body.checkCollision.left = plank.body.checkCollision.right = false; // one-way
    } else if (cell === 'K') {
      const image = this.add.image(x, y + TILE / 2, 'w3-judge').setOrigin(0.5, 1).setScale(ART_SCALE).setDepth(-1);
      this.statues.push({ x, y, image, reached: false });
    } else if (cell === 'B') {
      this.scales.push({ x, floorY: y + TILE / 2, loaded: false, car: null, gfx: this.add.graphics().setDepth(0.7) });
    } else if (cell === 'H') {
      this.makeCrate(x, y);
      const iron = this.crates.getChildren()[this.crates.getLength() - 1];
      iron.setTexture('w3-iron');
      iron.weight = 2;
      iron.body.mass = 2; // pushing it is slower
      iron.setDragX(1200);
    } else if (cell === 'Y' || cell === 'Z') {
      const cx = column * TILE + TILE * 1.5;
      const top = y + TILE / 2; // level with the floor
      const pan = this.pans.create(cx, top, 'w3-pan').setOrigin(0.5, 0).setDepth(0.7);
      pan.body.reset(cx, top);
      pan.baseY = top;
      pan.underSince = 0;
      this.panMarks.push({ kind: cell, c: column, r: row, pan });
    } else if (cell >= '1' && cell <= '9') {
      const plate = this.add.image(x, y + TILE / 2, 'w3-weighplate').setOrigin(0.5, 1).setDepth(0.6);
      plate.floorY = y + TILE / 2;
      plate.need = Number(cell);
      plate.weight = 0;
      plate.pressed = false;
      plate.label = this.add.text(x, plate.floorY - 30, '0 / ' + cell, { ...FONT, color: TEXT_COLORS.hotPink }).setOrigin(0.5, 1).setDepth(3);
      this.plates.push(plate);
    } else if (cell === 'W') {
      const cx = x + TILE / 2;
      const base = this.add.image(cx, y + TILE / 2, 'w3-sea').setOrigin(0.5, 1).setScale(ART_SCALE).setDepth(0.6);
      const board = this.add.image(cx, base.y - base.displayHeight, 'w3-saw').setScale(ART_SCALE).setDepth(0.6);
      this.seesaws.push({ x: cx, y, board, tilt: 0 });
    }
  }

  // Same elevator as the test level, dressed up as one of Niko's
  makeElevator(left, floorY, topRow) {
    super.makeElevator(left, floorY, topRow);
    const car = this.elevators.getChildren()[this.elevators.getLength() - 1];
    const style = LEVEL3_ELEVATORS[Math.round(left / TILE)];
    if (!style) return;
    car.setAlpha(0); // keep its solid plank, show Niko's art instead
    car.pulley.setVisible(false);
    car.cable.setVisible(false);
    const deco = { car, style, parts: [] };
    if (style === 'gear') {
      // A gear that climbs a gold pole, carrying the plank
      const poleX = left + 32;
      const poleTop = car.topY - 24;
      deco.parts.push(this.add.tileSprite(poleX, poleTop, 4, car.bottomLevel - poleTop, 'w3-pole').setOrigin(0.5, 0).setDepth(0));
      deco.plank = this.add.image(left, 0, 'w3-bcar').setOrigin(0, 0).setDepth(0.9);
      deco.gear = this.add.sprite(poleX, 0, 'w3-gear', 0).setScale(1.4).setDepth(0.95);
      deco.offset = 13 - 14; // plank top in the art is 14 rows down
    } else if (style === 'lift') {
      // A dome car on ropes from a pulley wheel
      deco.wheel = this.add.sprite(left + 32, car.topY - 44, 'w3-wheel', 0).setOrigin(0.5, 0).setDepth(1);
      deco.plank = this.add.image(left + 3, 0, 'w3-liftcar').setOrigin(0, 0).setScale(1.03).setDepth(0.9);
      deco.offset = 13 - 13;
      deco.ropes = [left + 32 - 13, left + 32 + 13];
    } else if (style === 'cage') {
      // A rope cage hanging from an arch
      deco.arch = this.add.sprite(left + 3, car.topY - 64, 'w3-arch', 0).setOrigin(0, 0).setDepth(1);
      deco.plank = this.add.image(left, 0, 'w3-cage').setOrigin(0, 0).setScale(1.5).setDepth(0.9);
      deco.offset = 13 - 60; // the cage floor is 40 rows down the art (x1.5)
      deco.ropes = [left + 32];
    }
    this.w3cars.push(deco);
  }

  // Each scale powers the nearest lift on the same floor
  linkScales() {
    for (const s of this.scales) {
      let best = null;
      for (const car of this.elevators.getChildren()) {
        if (Math.abs(car.bottomLevel - s.floorY) > 4) continue;
        if (!best || Math.abs(car.x + 32 - s.x) < Math.abs(best.x + 32 - s.x)) best = car;
      }
      s.car = best;
      if (best) best.powerScale = s; // not "scale": Phaser sprites already use that name for their size
      this.drawScale(s);
    }
  }

  // A crate sitting on the scale powers its lift. Without one, the lift ignores riders and calls.
  updateScales() {
    for (const s of this.scales) {
      const loaded = this.crates.getChildren().some((c) => Math.abs(c.x - s.x) < 12 && Math.abs(c.body.bottom - s.floorY) < 4);
      if (loaded !== s.loaded) {
        s.loaded = loaded;
        this.drawScale(s);
        if (loaded) {
          this.checkpointText.setText('LIFT POWERED').setAlpha(1);
          this.tweens.add({ targets: this.checkpointText, alpha: 0, delay: 900, duration: 500, onComplete: () => this.checkpointText.setText('CHECKPOINT') });
        }
      }
      if (!loaded && s.car) {
        s.car.riddenAt = -Infinity;
        s.car.callTopAt = -Infinity;
      }
    }
  }

  playerWaitingAt(car, level) {
    if (car.powerScale && !car.powerScale.loaded) return false;
    return super.playerWaitingAt(car, level);
  }

  // The scale's pan (it sinks when loaded), a wire along the floor, and a lamp by the lift
  drawScale(s) {
    const g = s.gfx;
    const C = LEVEL3_COLORS;
    const lampX = s.car ? s.car.x - 4 : s.x + 20;
    g.clear();
    g.fillStyle(C.stone).fillRect(s.x - 2, s.floorY - 6, 4, 6);
    g.fillStyle(C.plankEnd).fillRect(s.x - 10, s.floorY - (s.loaded ? 3 : 7), 20, 1);
    g.fillStyle(C.plank).fillRect(s.x - 10, s.floorY - (s.loaded ? 5 : 9), 20, 2);
    g.lineStyle(1, s.loaded ? COLORS.peach : C.plankEnd).lineBetween(s.x + 10, s.floorY - 1, lampX, s.floorY - 1);
    g.fillStyle(C.stone).fillRect(lampX - 1, s.floorY - 14, 3, 14);
    g.fillStyle(s.loaded ? COLORS.peach : COLORS.hotPink).fillCircle(lampX + 0.5, s.floorY - 16, 3);
  }

  update(time, delta) {
    if (!this.ended) {
      this.markRiders();
      this.updateScales();
      if (!this.respawning) this.updateBalances(time);
    }
    super.update(time, delta);
    this.sortCameras();
    if (this.ended || this.respawning) return;

    this.showHints();

    // Standing at a lift that has no power: say how to power it
    for (const s of this.scales) {
      const car = s.car;
      if (!car || s.loaded) continue;
      const b = this.player.body;
      if (b.right > car.x - 8 && b.left < car.x + 72 && Math.abs(b.bottom - car.y - 13) < 6) {
        this.statusText.setText('PUSH A CRATE ONTO THE SCALE TO POWER THE LIFT');
      }
    }

    // Touch a statue: it lights up and becomes your checkpoint
    for (const statue of this.statues) {
      if (statue.reached) continue;
      if (Math.abs(this.player.x - statue.x) < 24 && Math.abs(this.player.y - statue.y) < 24) {
        statue.reached = true;
        statue.image.setTexture('w3-judge-on');
        this.checkpoint = { x: statue.x, y: statue.y };
        this.checkpointText.setAlpha(1);
        this.tweens.add({ targets: this.checkpointText, alpha: 0, delay: 900, duration: 500 });
      }
    }
  }

  // ---- Weight puzzles ----
  // How much weight is resting on a surface (from left to right, at height top): you, crates and
  // iron weights touching it, plus anything stacked on top of those
  weightOn(left, right, top) {
    const things = this.crates.getChildren().slice();
    if (this.player.body.enable) things.push(this.player);
    const overlaps = (b, l, r) => b.right > l + 2 && b.left < r - 2;
    const on = things.filter((o) => overlaps(o.body, left, right) && Math.abs(o.body.bottom - top) <= 5 && o.body.velocity.y > -80); // -80: still counts while riding a rising pan, not while jumping
    let added = true;
    while (added) {
      added = false;
      for (const o of things) {
        if (on.includes(o) || o.body.velocity.y < -80) continue;
        if (on.some((u) => overlaps(o.body, u.body.left, u.body.right) && Math.abs(o.body.bottom - u.body.top) <= 3)) {
          on.push(o);
          added = true;
        }
      }
    }
    return on.reduce((sum, o) => sum + (o === this.player ? 1 : o.weight || 1), 0);
  }

  // Pair each left pan (Y) with the nearest right pan (Z) on the same row
  linkBalances() {
    for (const y of this.panMarks.filter((m) => m.kind === 'Y')) {
      const z = this.panMarks
        .filter((m) => m.kind === 'Z' && m.r === y.r && m.c > y.c)
        .sort((a, b) => a.c - b.c)[0];
      if (!z) continue;
      const pivotX = (y.pan.x + z.pan.x) / 2;
      this.balances.push({
        left: y.pan,
        right: z.pan,
        pivotX,
        floorY: y.pan.baseY,
        wl: 0,
        wr: 0,
        labelL: this.add.text(y.pan.x, 0, '0', { ...FONT, color: TEXT_COLORS.peach }).setOrigin(0.5, 1).setDepth(3),
        labelR: this.add.text(z.pan.x, 0, '0', { ...FONT, color: TEXT_COLORS.peach }).setOrigin(0.5, 1).setDepth(3),
      });
    }
    this.balanceGfx = this.add.graphics().setDepth(-0.5); // behind the stone, so ropes vanish into the pits
  }

  // The heavier pan sinks 1 tile for each unit of extra weight (3 at most), the other one rises
  updateBalances(time) {
    for (const b of this.balances) {
      b.wl = this.weightOn(b.left.x - 24, b.left.x + 24, b.left.y);
      b.wr = this.weightOn(b.right.x - 24, b.right.x + 24, b.right.y);
      const d = Phaser.Math.Clamp(b.wl - b.wr, -3, 3);
      this.movePan(b, b.left, b.floorY + d * TILE, time);
      this.movePan(b, b.right, b.floorY - d * TILE, time);
    }
  }

  movePan(b, pan, target, time) {
    const things = this.crates.getChildren().slice();
    if (this.player.body.enable) things.push(this.player);
    pan.underTimes = pan.underTimes || new Map();
    let blocked = false;
    for (const o of things) {
      const ob = o.body;
      // Down in the pit under this pan (not on the floor below the tower floor)
      const inPit = ob.right > pan.x - 22 && ob.left < pan.x + 22 && ob.top >= pan.body.bottom - 3 && ob.bottom > b.floorY + 4 && ob.bottom <= b.floorY + 3 * TILE + 2;
      if (!inPit) {
        pan.underTimes.delete(o);
        continue;
      }
      if (ob.top <= pan.body.bottom + 4) blocked = true; // right under it: don't squash it
      if (!pan.underTimes.has(o)) pan.underTimes.set(o, time);
      if (time - pan.underTimes.get(o) < 600) continue;
      // Stuck under a pan: you climb back out onto the middle of the balance, a crate goes back where it started
      pan.underTimes.delete(o);
      if (o === this.player) o.body.reset(b.pivotX, b.floorY - 8);
      else o.body.reset(o.startX, o.startY);
    }
    const diff = target - pan.y;
    if (Math.abs(diff) < 1 || (diff > 0 && blocked)) {
      if (Math.abs(diff) < 1 && pan.y !== target) pan.body.reset(pan.x, target);
      pan.body.setVelocity(0, 0);
      return;
    }
    pan.body.setVelocity(0, Math.sign(diff) * Math.min(LEVEL3_PAN_SPEED, Math.abs(diff) * 8));
  }

  // Ropes from each pan up to a beam on a post, and the weight on each side
  drawBalances() {
    if (!this.balanceGfx) return;
    const g = this.balanceGfx;
    const C = LEVEL3_COLORS;
    g.clear();
    for (const b of this.balances) {
      const postTop = b.floorY - 72;
      const yl = postTop + (b.left.y - b.floorY) * 0.25;
      const yr = postTop + (b.right.y - b.floorY) * 0.25;
      g.fillStyle(C.stone).fillRect(b.pivotX - 2, postTop, 4, b.floorY - postTop);
      g.lineStyle(3, C.plankEnd).lineBetween(b.left.x, yl, b.right.x, yr);
      g.fillStyle(C.plank).fillCircle(b.pivotX, postTop, 3);
      g.lineStyle(1, C.rope);
      for (const [pan, y] of [[b.left, yl], [b.right, yr]]) {
        g.lineBetween(pan.x, y, pan.x - 22, pan.y);
        g.lineBetween(pan.x, y, pan.x + 22, pan.y);
      }
      b.labelL.setText(String(b.wl)).setPosition(b.left.x, yl - 3);
      b.labelR.setText(String(b.wr)).setPosition(b.right.x, yr - 3);
    }
  }

  // Weighing plates: the gate opens only with exactly the right weight on the plate
  updatePuzzles() {
    for (const plate of this.plates) {
      plate.weight = this.weightOn(plate.x - 24, plate.x + 24, plate.floorY);
      const pressed = plate.weight === plate.need;
      plate.label.setText(plate.weight + ' / ' + plate.need).setColor(pressed ? TEXT_COLORS.peach : TEXT_COLORS.hotPink);
      plate.setTint(pressed ? COLORS.peach : 0xffffff);
      plate.pressed = pressed;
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

  // Standing by a closed gate: say what its plate needs
  gateHint() {
    if (this.statusText.text) return;
    for (const gate of this.gateList) {
      if (gate.open || !gate.plates.length) continue;
      const near = Math.abs(this.player.x - (gate.c * TILE + TILE / 2)) < 64;
      if (near && this.player.y > gate.r0 * TILE - TILE && this.player.y < (gate.r1 + 1) * TILE + TILE) {
        this.statusText.setText('THE PLATE NEEDS EXACTLY ' + gate.plates[0].need + ' (R: RESET CRATES)');
        return;
      }
    }
  }

  // A tip the first time you walk into an area
  showHints() {
    const c = Math.floor(this.player.x / TILE);
    const r = Math.floor(this.player.y / TILE);
    LEVEL3_HINTS.forEach((h, i) => {
      if (this.hintsShown.has(i) || c < h.c0 || c > h.c1 || r < h.r0 || r > h.r1) return;
      this.hintsShown.add(i);
      this.showNote(h.text);
    });
  }

  // Keep Niko's elevator art on the moving planks, turn gears while they move, tip seesaws
  syncDecor() {
    this.drawBalances();
    if (!this.ropes) return;
    this.ropes.clear();
    this.ropes.lineStyle(2, LEVEL3_COLORS.rope);
    for (const d of this.w3cars) {
      const car = d.car;
      const moving = car.moving !== 0;
      d.plank.y = car.y + d.offset;
      if (d.gear) {
        d.gear.y = car.y + 2;
        if (moving) d.gear.anims.play('w3-gear-turn', true);
        else d.gear.anims.stop();
      }
      const spinner = d.wheel || d.arch;
      if (spinner) {
        if (moving) spinner.anims.play(d.wheel ? 'w3-wheel-turn' : 'w3-arch-move', true);
        else spinner.anims.stop();
        const ropeTop = spinner.y + (d.wheel ? 22 : 14);
        for (const rx of d.ropes) this.ropes.lineBetween(rx, ropeTop, rx, d.plank.y + 2);
      }
    }
    const body = this.player.body;
    for (const s of this.seesaws) {
      const on = Math.abs(this.player.x - s.x) < 22 && Math.abs(body.bottom - (s.y + TILE / 2)) < 4;
      const want = on ? Phaser.Math.Clamp((this.player.x - s.x) / 22, -1, 1) * 0.25 : 0;
      s.tilt += (want - s.tilt) * 0.15;
      s.board.setRotation(s.tilt);
    }
  }

  // A solid-colour bar image of exactly this size (no scaling or tint, so it looks the same on every computer)
  barTexture(color, w, h) {
    const key = 'w3-bar-' + color.toString(16) + '-' + w + 'x' + h;
    if (!this.textures.exists(key)) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(color).fillRect(0, 0, w, h);
      g.generateTexture(key, w, h);
      g.destroy();
    }
    return key;
  }

  // HUD bars as images instead of Graphics: with two cameras, Graphics bars
  // could end up drawn underneath nearby planks
  drawBar(y, fraction, fillColor) {
    const width = 60;
    let bar = this.hudBars[y];
    if (!bar) {
      const img = (x, top, key) => this.add.image(x, top, key).setOrigin(0, 0).setScrollFactor(0).setDepth(10);
      bar = {
        frame: img(7, y - 1, this.barTexture(COLORS.peach, width + 2, 7)),
        back: img(8, y, this.barTexture(COLORS.deepPurple, width, 5)),
        fill: img(8, y, this.barTexture(fillColor, width, 5)),
      };
      this.hudBars[y] = bar;
    }
    bar.fill.setVisible(fraction > 0);
    if (fraction > 0) bar.fill.setTexture(this.barTexture(fillColor, width, 5)).setCrop(0, 0, Math.ceil(fraction * width), 5);
  }

  // Caught: go back to the last statue you touched (or restart if you haven't touched one)
  endLevel(message, won) {
    if (won || !this.checkpoint) return super.endLevel(message, won);
    if (this.respawning || this.ended) return;
    this.respawning = true;
    this.cameras.main.shake(200, 0.008);
    const note = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, message + '\nBack to the last statue', {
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
}

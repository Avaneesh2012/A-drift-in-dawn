// Level 3: the tower (World 3). Art and layout from Niko's "world 3 starter kit".
// It plays like the test level, but you start again at the last statue you touched.
// Map legend: see TestLevelScene.js, plus:
//   =  gold plank (thin: jump up through it from below, stand on top)
//   K  statue checkpoint: touch it and you come back here if you get caught
//   W  seesaw (tips toward you when you stand on it)
//   B  scale: push a block onto it to power the nearest lift on the same floor (the lift won't move until then)
// Elevators (V) look different depending on which column they are in (LEVEL3_ELEVATORS).

const LEVEL3 = [
  '####################################################',
  '#..................................................#',
  '#..................................................#',
  '#............................D.......S.....C.......#',
  '#...........................=====.=====..======^...#',
  '#.....................======.......................#',
  '#..................................................#',
  '#......................===.........................#',
  '#..................................................#',
  '#..................====............................#',
  '#........................====...=====..............#',
  '#..................................................#',
  '#.....E.............C.....K...===...E....C.....V...#',
  '############....####################################',
  '#..................................................#',
  '#..................................................#',
  '#............==============........................#',
  '#............................=====.....===.===.....#',
  '#..................................................#',
  '#..........................==......................#',
  '#..................................................#',
  '#............................==.===^.........======#',
  '#..............=====...............................#',
  '#.......=====........=====.........................#',
  '#..................................................#',
  '#........===.......................................#',
  '#...===...===......................................#',
  '#..............====..====..........................#',
  '#..................................V...............#',
  '#..........................^...=========...........#',
  '#........................................=====.....#',
  '#..................................................#',
  '#............................................======#',
  '#..................................................#',
  '#..................................................#',
  '#..................................................#',
  '#........................==........................#',
  '#................==..======........................#',
  '#......=.===.====...=======........................#',
  '#.P.........C.......E...B..V.........K.........W...#',
  '####################################################',
  '####################################################',
];

// Column of each V -> which of Niko's elevators it looks like
const LEVEL3_ELEVATORS = { 27: 'lift', 35: 'cage', 47: 'gear' };

const LEVEL3_ZOOM = 2; // the camera shows the tower 2x bigger, following the player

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
    return '#~X=';
  }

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
    super.create();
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

    // Camera: zoomed in on the player. The HUD gets its own camera so it stays the same size.
    this.cameras.main.setZoom(LEVEL3_ZOOM);
    this.uiCamera = this.cameras.add(0, 0, GAME_WIDTH, GAME_HEIGHT);
    this.sortCameras();
    // Move the elevator art after the physics has moved the cars, so it never trails behind them
    this.events.on('postupdate', this.syncDecor, this);
    this.events.once('shutdown', () => this.events.off('postupdate', this.syncDecor, this));
  }

  // Each thing is drawn by one camera: the HUD (fixed on screen) by the UI camera, the world by the zoomed one
  sortCameras() {
    for (const obj of this.children.list) {
      if (obj.cameraSorted) continue;
      obj.cameraSorted = true;
      if (obj.scrollFactorX === 0) this.cameras.main.ignore(obj);
      else this.uiCamera.ignore(obj);
    }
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
    }
    super.update(time, delta);
    this.sortCameras();
    if (this.ended || this.respawning) return;

    // Standing at a lift that has no power: say how to power it
    for (const s of this.scales) {
      const car = s.car;
      if (!car || s.loaded) continue;
      const b = this.player.body;
      if (b.right > car.x - 8 && b.left < car.x + 72 && Math.abs(b.bottom - car.y - 13) < 6) {
        this.statusText.setText('PUSH A BLOCK ONTO THE SCALE');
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

  // Keep Niko's elevator art on the moving planks, turn gears while they move, tip seesaws
  syncDecor() {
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
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, message + '\nBack to the statue', {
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

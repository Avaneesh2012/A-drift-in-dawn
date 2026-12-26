// Asteroid dodging: the flight from one world to the next (between the story pages).
// Up/Down (or W/S) steer the ship, Left/Right (or A/D) move it forward and back.
// Get hit too many times and the flight starts over. Survive until you reach the next planet.

const ASTEROID_FLIGHT_SECONDS = 30; // how long the flight lasts
const ASTEROID_HULL = 3; // hits the ship can take
const ASTEROID_SHIP_SPEED = 150; // how fast you steer (pixels per second)
const ASTEROID_SPAWN_START_MS = 700; // time between rocks at the start of the flight...
const ASTEROID_SPAWN_END_MS = 300; // ...and at the end (it gets harder)
const ASTEROID_SPEED_START = 130; // how fast the rocks fly at the start...
const ASTEROID_SPEED_END = 240; // ...and at the end
const ASTEROID_SAFE_MS = 1200; // after a hit, the ship blinks and can't be hit for this long

// The rocket, drawn in code (64x32, pointing right). Used here and parked at the start of each level.
function makeRocketTexture(scene) {
  if (scene.textures.exists('rocket')) return;
  const g = scene.make.graphics({ x: 0, y: 0, add: false });
  g.fillStyle(COLORS.purple).fillTriangle(10, 0, 26, 9, 10, 9).fillTriangle(10, 31, 26, 22, 10, 22); // fins
  g.fillStyle(COLORS.deepPurple).fillRect(3, 11, 8, 10); // engine
  g.fillStyle(COLORS.peach).fillRect(10, 8, 40, 16).fillTriangle(50, 8, 63, 16, 50, 24); // body and nose
  g.fillStyle(COLORS.salmon).fillRect(10, 20, 40, 4).fillTriangle(50, 20, 57, 20, 50, 24); // shadow underneath
  g.fillStyle(COLORS.magenta).fillRect(18, 8, 4, 16); // stripe
  g.fillStyle(COLORS.night).fillCircle(42, 15, 5); // window
  g.fillStyle(COLORS.hotPink).fillCircle(42, 15, 4);
  g.fillStyle(COLORS.white).fillRect(40, 12, 2, 2);
  g.fillStyle(COLORS.purple).fillRect(26, 16, 10, 2); // a little door
  g.generateTexture('rocket', 64, 32);
  g.destroy();
}

class AsteroidScene extends Phaser.Scene {
  constructor() {
    super('Asteroids');
  }

  // data.story: the story part that plays after the flight
  create(data) {
    this.flightData = data || {};
    this.makeTextures();
    this.cameras.main.setBackgroundColor(COLORS.night);
    this.cameras.main.fadeIn(300, 37, 24, 48);

    // Stars in two layers: the far ones move slower
    this.farStars = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, 'stars-far').setOrigin(0, 0);
    this.nearStars = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, 'stars-near').setOrigin(0, 0);

    // The next planet: grows on the right as you get close
    this.planet = this.add.circle(GAME_WIDTH + 140, GAME_HEIGHT / 2, 120, COLORS.magenta).setDepth(1);
    this.planetShade = this.add.circle(GAME_WIDTH + 170, GAME_HEIGHT / 2 + 20, 100, COLORS.night, 0.3).setDepth(1);

    // The ship
    makeRocketTexture(this);
    this.flame = this.add.rectangle(0, 0, 10, 6, COLORS.hotPink).setOrigin(1, 0.5).setDepth(2);
    this.ship = this.add.image(90, GAME_HEIGHT / 2, 'rocket').setDepth(3);

    this.rocks = [];
    this.hull = ASTEROID_HULL;
    this.elapsed = 0;
    this.nextRockAt = 2000; // a moment to get ready before the first rock
    this.safeUntil = 0;
    this.done = false;
    this.wrecked = false;

    // HUD: hull boxes, and how far it is to the planet
    this.hud = this.add.graphics().setDepth(10);
    this.add.text(8, 4, 'HULL', { ...FONT, color: TEXT_COLORS.salmon }).setDepth(10);
    this.add.text(GAME_WIDTH / 2, 4, 'TO THE NEXT PLANET', { ...FONT, color: TEXT_COLORS.salmon }).setOrigin(0.5, 0).setDepth(10);
    this.add
      .text(GAME_WIDTH - 8, GAME_HEIGHT - 4, 'Arrows: steer   Esc: leave', { ...FONT, color: TEXT_COLORS.peach })
      .setOrigin(1, 1)
      .setDepth(10);
    this.message = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 40, 'DODGE THE ASTEROIDS!', { ...FONT, fontSize: '20px', color: TEXT_COLORS.peach })
      .setOrigin(0.5)
      .setDepth(11);
    this.tweens.add({ targets: this.message, alpha: 0, delay: 1600, duration: 400 });

    this.keys = this.input.keyboard.addKeys('LEFT,RIGHT,UP,DOWN,A,D,W,S');
    this.input.keyboard.on('keydown-ESC', () => this.scene.start('Menu'));
  }

  makeTextures() {
    const stars = (key, count, colors) => {
      if (this.textures.exists(key)) return;
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      for (let i = 0; i < count; i++) {
        g.fillStyle(Phaser.Utils.Array.GetRandom(colors), Phaser.Math.FloatBetween(0.4, 1));
        g.fillRect(Phaser.Math.Between(0, GAME_WIDTH - 1), Phaser.Math.Between(0, GAME_HEIGHT - 1), 1, 1);
      }
      g.generateTexture(key, GAME_WIDTH, GAME_HEIGHT);
      g.destroy();
    };
    stars('stars-far', 90, [COLORS.salmon, COLORS.magenta]);
    stars('stars-near', 50, [COLORS.peach, COLORS.white]);

    // Rocks in three sizes
    [8, 12, 18].forEach((r, i) => {
      const key = 'rock-' + i;
      if (this.textures.exists(key)) return;
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(COLORS.purple).fillCircle(r, r, r);
      g.fillStyle(COLORS.magenta).fillCircle(r - r * 0.25, r - r * 0.25, r * 0.7);
      g.fillStyle(COLORS.deepPurple).fillCircle(r + r * 0.3, r + r * 0.2, r * 0.25).fillCircle(r - r * 0.35, r + r * 0.35, r * 0.18);
      g.generateTexture(key, r * 2, r * 2);
      g.destroy();
    });
  }

  spawnRock() {
    const t = this.elapsed / ASTEROID_FLIGHT_SECONDS;
    const size = Phaser.Math.Between(0, 2);
    const r = [8, 12, 18][size];
    const speed = Phaser.Math.Linear(ASTEROID_SPEED_START, ASTEROID_SPEED_END, t) * Phaser.Math.FloatBetween(0.8, 1.2);
    const y = Phaser.Math.Between(20, GAME_HEIGHT - 20);
    const img = this.add.image(GAME_WIDTH + r, y, 'rock-' + size).setDepth(4);
    this.rocks.push({ img, r: r - 2, vx: -speed, vy: Phaser.Math.Between(-25, 25), spin: Phaser.Math.FloatBetween(-3, 3) });
  }

  // The ship's hitbox is a bit smaller than the picture, so close calls feel fair
  hits(rock) {
    const left = this.ship.x - 26;
    const right = this.ship.x + 28;
    const top = this.ship.y - 7;
    const bottom = this.ship.y + 7;
    const nx = Phaser.Math.Clamp(rock.img.x, left, right);
    const ny = Phaser.Math.Clamp(rock.img.y, top, bottom);
    return Math.hypot(rock.img.x - nx, rock.img.y - ny) < rock.r;
  }

  hitShip(time) {
    this.hull -= 1;
    this.safeUntil = time + ASTEROID_SAFE_MS;
    this.cameras.main.shake(250, 0.012);
    this.cameras.main.flash(120, 237, 86, 177);
    if (this.hull > 0) return;
    // Wrecked: try the flight again
    this.wrecked = true;
    this.ship.setVisible(false);
    this.flame.setVisible(false);
    this.message.setText('THE SHIP IS WRECKED').setColor(TEXT_COLORS.hotPink).setAlpha(1);
    this.time.delayedCall(1500, () => this.scene.restart(this.flightData));
  }

  arrive() {
    this.done = true;
    this.message.setText('YOU MADE IT!').setColor(TEXT_COLORS.peach).setAlpha(1);
    this.tweens.add({ targets: [this.ship], x: GAME_WIDTH - 40, y: GAME_HEIGHT / 2, scale: 0.3, duration: 1800, ease: 'Quad.easeIn' });
    this.time.delayedCall(2200, () => {
      this.cameras.main.fadeOut(300, 37, 24, 48);
      this.cameras.main.once('camerafadeoutcomplete', () => {
        if (this.flightData.story) this.scene.start('Story', { part: this.flightData.story });
        else this.scene.start('Menu');
      });
    });
  }

  drawHud() {
    this.hud.clear();
    for (let i = 0; i < ASTEROID_HULL; i++) {
      this.hud.fillStyle(i < this.hull ? COLORS.hotPink : COLORS.deepPurple).fillRect(36 + i * 12, 6, 9, 7);
      this.hud.lineStyle(1, COLORS.peach).strokeRect(35.5 + i * 12, 5.5, 10, 8);
    }
    const width = 120;
    const x = GAME_WIDTH / 2 - width / 2;
    const fraction = Math.min(1, this.elapsed / ASTEROID_FLIGHT_SECONDS);
    this.hud.fillStyle(COLORS.deepPurple).fillRect(x, 17, width, 4);
    this.hud.fillStyle(COLORS.salmon).fillRect(x, 17, width * fraction, 4);
    this.hud.lineStyle(1, COLORS.peach).strokeRect(x - 0.5, 16.5, width + 1, 5);
  }

  update(time, delta) {
    const seconds = Math.min(delta, 50) / 1000;
    this.farStars.tilePositionX += 20 * seconds;
    this.nearStars.tilePositionX += 60 * seconds;

    if (!this.done && !this.wrecked) {
      this.elapsed += seconds;
      // Steer
      const k = this.keys;
      const vx = (k.RIGHT.isDown || k.D.isDown ? 1 : 0) - (k.LEFT.isDown || k.A.isDown ? 1 : 0);
      const vy = (k.DOWN.isDown || k.S.isDown ? 1 : 0) - (k.UP.isDown || k.W.isDown ? 1 : 0);
      this.ship.x = Phaser.Math.Clamp(this.ship.x + vx * ASTEROID_SHIP_SPEED * seconds, 40, GAME_WIDTH / 2);
      this.ship.y = Phaser.Math.Clamp(this.ship.y + vy * ASTEROID_SHIP_SPEED * seconds, 24, GAME_HEIGHT - 20);
      this.ship.setAngle(vy * 8);
      this.ship.setAlpha(time < this.safeUntil && Math.floor(time / 80) % 2 ? 0.3 : 1);

      // New rocks, faster and more often as the flight goes on (none in the last few seconds)
      const t = this.elapsed / ASTEROID_FLIGHT_SECONDS;
      if (this.elapsed * 1000 > this.nextRockAt && this.elapsed < ASTEROID_FLIGHT_SECONDS - 3) {
        this.spawnRock();
        this.nextRockAt = this.elapsed * 1000 + Phaser.Math.Linear(ASTEROID_SPAWN_START_MS, ASTEROID_SPAWN_END_MS, t);
      }
      // The planet comes closer near the end
      const near = Phaser.Math.Clamp((this.elapsed - (ASTEROID_FLIGHT_SECONDS - 8)) / 8, 0, 1);
      this.planet.x = GAME_WIDTH + 140 - near * 160;
      this.planetShade.x = this.planet.x + 30;
      if (this.elapsed >= ASTEROID_FLIGHT_SECONDS) this.arrive();
    }

    // Move the rocks, and check for hits
    for (const rock of this.rocks) {
      rock.img.x += rock.vx * seconds;
      rock.img.y += rock.vy * seconds;
      rock.img.rotation += rock.spin * seconds;
      if (!this.done && !this.wrecked && time > this.safeUntil && this.hits(rock)) this.hitShip(time);
    }
    this.rocks = this.rocks.filter((rock) => {
      if (rock.img.x > -40 && rock.img.y > -40 && rock.img.y < GAME_HEIGHT + 40) return true;
      rock.img.destroy();
      return false;
    });

    // The engine flame flickers behind the ship
    this.flame.setPosition(this.ship.x - 28, this.ship.y).setAngle(this.ship.angle).setScale(this.ship.scale);
    this.flame.setSize(8 + Math.random() * 6, 6);
    this.flame.setVisible(this.ship.visible && this.ship.alpha > 0.5);
    this.drawHud();
  }
}

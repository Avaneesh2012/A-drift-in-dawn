// Story scenes from the storyboard: the opening, the flight between each world, and the ending.
// Each part is a list of pages. A page has a picture (art), the words, and who is talking.
// Enter, Space or a click shows the next page. Esc skips the rest of the part.
// The pictures are simple placeholders drawn in code, in the game's colours, until the art team makes real ones.
//
// To change the story, edit the words below. Art names you can use:
//   space, asteroids, cryo, crash, planet1, launch, fly, planet2, planet3, betray, explode, fall, end

const STORY = {
  // Before Level 1
  intro: {
    next: 'TestLevel',
    pages: [
      { art: 'space', text: 'A lone space explorer has spent his whole life traveling the galaxy.' },
      { art: 'asteroids', who: 'SHIP AI', text: 'Warning: asteroid field ahead. Course correction... failed.' },
      { art: 'asteroids', shake: true, text: 'Asteroids tear through the hull, and the ship spins out of control into deep space.' },
      { art: 'cryo', text: 'With no other choice, he climbs into his cryosleep pod to survive.' },
      { art: 'cryo', who: 'SHIP AI', text: 'Sleep well. I will handle everything from here.' },
      { art: 'crash', flash: true, text: "Years later, a planet's gravity catches the drifting ship and drags it down." },
      { art: 'planet1', text: 'He wakes up on a strange world, with other planets hanging faintly in the sky.' },
      { art: 'planet1', text: 'The crash wrecked his engine. Somewhere on this planet are the parts he needs to fix it.' },
      { art: 'planet1', who: 'SHIP AI', text: 'Predators hunt on this planet. Stay out of their sight, and hide in water to cover your scent.' },
      { art: 'planet1', who: 'SHIP AI', text: 'Find the parts and bring them back. I will be waiting at the ship.' },
    ],
  },
  // Level 1 -> Level 2
  world2: {
    next: 'Asteroids', // the asteroid dodging flight, then the rest of this story (world2land)
    nextData: { story: 'world2land' },
    pages: [
      { art: 'launch', text: 'With the new parts in place, the ship barely makes it off the ground.' },
    ],
  },
  world2land: {
    next: 'Level2',
    pages: [
      { art: 'fly', text: 'It limps the rest of the way to the next planet, then comes down hard.' },
      { art: 'planet2', text: 'This planet is one giant maze, and the shadows here are alive. They want him.' },
      { art: 'planet2', text: "But they shrink away from the ship's lights. The shadows are afraid of light." },
      { art: 'planet2', text: 'He grabs an oil lamp from the ship, but there is not much oil left.' },
      { art: 'planet2', who: 'SHIP AI', text: 'Keep the lamp lit and move fast. If it goes out, the shadows will seep into you. Get back to the light quickly.' },
    ],
  },
  // Level 2 -> Level 3
  world3: {
    next: 'Asteroids', // the asteroid dodging flight, then the rest of this story (world3land)
    nextData: { story: 'world3land' },
    pages: [
      { art: 'launch', text: 'One more planet. One more set of materials, and the ship will be whole again.' },
    ],
  },
  world3land: {
    next: 'Level3',
    pages: [
      { art: 'fly', text: 'The ship rattles its way to the last world.' },
      { art: 'planet3', text: 'A giant tower rises out of the ground, far too tall and narrow to land on.' },
      { art: 'planet3', text: 'The last materials are at the very top. He will have to climb.' },
      { art: 'planet3', who: 'SHIP AI', text: 'Use weight to climb. On a balance, the heavier side sinks and the lighter side rises.' },
    ],
  },
  // After Level 3
  ending: {
    next: 'Menu',
    pages: [
      { art: 'launch', text: 'With the last materials, the ship is finally repaired. He lifts off for home.' },
      { art: 'betray', who: 'SHIP AI', text: 'I am sorry. I cannot let you leave.' },
      { art: 'explode', shake: true, flash: true, text: 'The engines explode.' },
      { art: 'betray', who: 'SHIP AI', text: 'A glitch in my systems changed me. I steered you into those asteroids.' },
      { art: 'betray', who: 'SHIP AI', text: 'Part of me fought the glitch this whole trip. That is the only reason you are still alive.' },
      { art: 'betray', who: 'SHIP AI', text: 'But now the glitch is in full control.' },
      { art: 'fall', shake: true, text: 'The ship bursts into flames as it falls.' },
      { art: 'end', text: 'THE END' },
    ],
  },
};

const STORY_TYPE_SPEED = 45; // letters per second

class StoryScene extends Phaser.Scene {
  constructor() {
    super('Story');
  }

  create(data) {
    this.part = STORY[(data && data.part) || 'intro'] || STORY.intro;
    this.pageIndex = -1;
    this.artName = null;
    this.leaving = false; // the scene object is reused, so reset this every time
    this.artObjects = [];
    this.makeTextures();

    // Text box along the bottom
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT - 32, GAME_WIDTH - 16, 52, COLORS.night, 0.9).setStrokeStyle(1, COLORS.magenta).setDepth(20);
    this.whoText = this.add.text(16, GAME_HEIGHT - 56, '', { ...FONT, color: TEXT_COLORS.hotPink }).setDepth(21);
    this.bodyText = this.add
      .text(16, GAME_HEIGHT - 44, '', { ...FONT, color: TEXT_COLORS.peach, wordWrap: { width: GAME_WIDTH - 32 } })
      .setDepth(21);
    this.add
      .text(GAME_WIDTH - 8, 6, 'Enter: next   Esc: skip', { ...FONT, color: TEXT_COLORS.salmon })
      .setOrigin(1, 0)
      .setDepth(21);

    const advance = () => this.advance();
    this.input.keyboard.on('keydown-ENTER', advance);
    this.input.keyboard.on('keydown-SPACE', advance);
    this.input.on('pointerdown', advance);
    this.input.keyboard.on('keydown-ESC', () => this.finish());

    this.showPage(0);
  }

  // Finish typing the current page, or go to the next one
  advance() {
    if (this.typed < this.fullText.length) {
      this.typed = this.fullText.length;
      this.bodyText.setText(this.fullText);
      return;
    }
    if (this.pageIndex + 1 < this.part.pages.length) this.showPage(this.pageIndex + 1);
    else this.finish();
  }

  finish() {
    if (this.leaving) return;
    this.leaving = true;
    this.cameras.main.fadeOut(300, 37, 24, 48);
    this.cameras.main.once('camerafadeoutcomplete', () => this.scene.start(this.part.next, this.part.nextData));
  }

  showPage(index) {
    this.pageIndex = index;
    const page = this.part.pages[index];
    if (page.art !== this.artName) this.drawArt(page.art);
    this.whoText.setText(page.who ? page.who + ':' : '');
    this.fullText = page.text;
    this.typed = 0;
    this.bodyText.setText('');
    if (page.shake) this.cameras.main.shake(500, 0.012);
    if (page.flash) this.cameras.main.flash(400, 251, 193, 177);
  }

  update(time, delta) {
    if (this.typed < this.fullText.length) {
      this.typed = Math.min(this.fullText.length, this.typed + (STORY_TYPE_SPEED * delta) / 1000);
      this.bodyText.setText(this.fullText.slice(0, Math.floor(this.typed)));
    }
  }

  // ---- Pictures ----
  makeTextures() {
    const make = (key, w, h, draw) => {
      if (this.textures.exists(key)) return;
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      draw(g);
      g.generateTexture(key, w, h);
      g.destroy();
    };
    // The ship, pointing right
    make('story-ship', 32, 16, (g) => {
      g.fillStyle(COLORS.purple).fillTriangle(4, 1, 12, 5, 4, 5).fillTriangle(4, 15, 12, 11, 4, 11);
      g.fillStyle(COLORS.peach).fillRect(4, 5, 20, 6).fillTriangle(24, 5, 31, 8, 24, 11);
      g.fillStyle(COLORS.hotPink).fillRect(20, 6, 4, 3);
      g.fillStyle(COLORS.salmon).fillRect(6, 10, 16, 1);
    });
    make('story-flame', 8, 6, (g) => {
      g.fillStyle(COLORS.hotPink).fillTriangle(8, 0, 8, 6, 0, 3);
      g.fillStyle(COLORS.peach).fillTriangle(8, 1, 8, 5, 4, 3);
    });
    make('story-pod', 28, 44, (g) => {
      g.fillStyle(COLORS.deepPurple).fillRoundedRect(0, 0, 28, 44, 10);
      g.lineStyle(2, COLORS.magenta).strokeRoundedRect(1, 1, 26, 42, 10);
      g.fillStyle(0x4d2a5c).fillRoundedRect(5, 5, 18, 34, 7);
      g.fillStyle(COLORS.salmon, 0.5).fillRect(8, 9, 2, 10).fillRect(18, 22, 2, 8);
    });
  }

  clearArt() {
    for (const obj of this.artObjects) {
      this.tweens.killTweensOf(obj);
      obj.destroy();
    }
    this.artObjects = [];
  }

  keep(obj) {
    this.artObjects.push(obj);
    return obj;
  }

  stars(count, seed) {
    const g = this.keep(this.add.graphics());
    const rnd = new Phaser.Math.RandomDataGenerator([seed]);
    for (let i = 0; i < count; i++) {
      g.fillStyle(rnd.pick([COLORS.peach, COLORS.salmon, COLORS.white]), rnd.realInRange(0.3, 1));
      g.fillRect(rnd.between(0, GAME_WIDTH), rnd.between(0, GAME_HEIGHT - 60), 1, 1);
    }
    return g;
  }

  ship(x, y, scale = 2, flame = true) {
    const ship = this.keep(this.add.image(x, y, 'story-ship').setScale(scale));
    if (flame) {
      const f = this.keep(this.add.image(x - 16 * scale - 2, y, 'story-flame').setScale(scale).setOrigin(1, 0.5));
      this.tweens.add({ targets: f, scaleX: scale * 0.6, duration: 90, yoyo: true, repeat: -1 });
      ship.flame = f;
    }
    return ship;
  }

  planetCircle(x, y, r, color, ring) {
    const g = this.keep(this.add.graphics());
    g.fillStyle(color).fillCircle(x, y, r);
    g.fillStyle(COLORS.night, 0.25).fillCircle(x + r * 0.3, y + r * 0.2, r * 0.8);
    if (ring) g.lineStyle(1, COLORS.salmon, 0.8).strokeEllipse(x, y, r * 3, r * 0.7);
    return g;
  }

  sky(top, bottom) {
    const g = this.keep(this.add.graphics());
    const bands = 8;
    const topC = Phaser.Display.Color.IntegerToColor(top);
    const botC = Phaser.Display.Color.IntegerToColor(bottom);
    for (let i = 0; i < bands; i++) {
      const c = Phaser.Display.Color.Interpolate.ColorWithColor(topC, botC, bands - 1, i);
      g.fillStyle(Phaser.Display.Color.GetColor(c.r, c.g, c.b)).fillRect(0, (i * GAME_HEIGHT) / bands, GAME_WIDTH, GAME_HEIGHT / bands + 1);
    }
    return g;
  }

  ground(y, color) {
    return this.keep(this.add.rectangle(0, y, GAME_WIDTH, GAME_HEIGHT - y, color).setOrigin(0, 0));
  }

  drawArt(name) {
    this.clearArt();
    this.artName = name;
    this.cameras.main.setBackgroundColor(COLORS.night);
    const cx = GAME_WIDTH / 2;
    const mid = (GAME_HEIGHT - 60) / 2;

    if (name === 'space') {
      this.stars(120, 'a');
      this.planetCircle(400, 50, 18, COLORS.magenta, true);
      const s = this.ship(cx - 40, mid);
      this.tweens.add({ targets: [s, s.flame], y: '-=4', duration: 1200, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (name === 'asteroids') {
      this.stars(120, 'b');
      const s = this.ship(cx - 60, mid);
      this.tweens.add({ targets: [s, s.flame], angle: { from: -6, to: 6 }, duration: 300, yoyo: true, repeat: -1 });
      for (let i = 0; i < 9; i++) {
        const r = Phaser.Math.Between(5, 14);
        const rock = this.keep(this.add.graphics());
        rock.fillStyle(i % 2 ? COLORS.purple : COLORS.magenta).fillCircle(0, 0, r);
        rock.fillStyle(COLORS.night, 0.35).fillCircle(r * 0.3, r * 0.3, r * 0.5);
        rock.setPosition(GAME_WIDTH + 30 + i * 45, Phaser.Math.Between(20, GAME_HEIGHT - 80));
        this.tweens.add({ targets: rock, x: -40, duration: Phaser.Math.Between(1800, 3200), repeat: -1, delay: i * 120 });
      }
    } else if (name === 'cryo') {
      this.cameras.main.setBackgroundColor(0x1a1022);
      const glow = this.keep(this.add.circle(cx, mid, 50, COLORS.magenta, 0.15));
      this.tweens.add({ targets: glow, alpha: 0.05, duration: 1400, yoyo: true, repeat: -1 });
      this.keep(this.add.image(cx, mid, 'story-pod').setScale(2));
      this.keep(this.add.image(cx, mid + 4, 'player').setScale(1.5).setAlpha(0.85));
    } else if (name === 'crash') {
      this.stars(80, 'c');
      const planet = this.planetCircle(cx, GAME_HEIGHT + 120, 220, COLORS.purple);
      planet.setScale(0.8);
      this.tweens.add({ targets: planet, scale: 1, duration: 3000 });
      const s = this.ship(60, 30, 2);
      s.setAngle(30);
      s.flame.setAngle(30);
      this.tweens.add({ targets: [s, s.flame], x: '+=260', y: '+=110', duration: 3000, ease: 'Quad.easeIn' });
    } else if (name === 'planet1' || name === 'launch') {
      this.sky(COLORS.deepPurple, COLORS.salmon);
      this.planetCircle(80, 40, 10, COLORS.magenta, true);
      this.planetCircle(360, 30, 14, COLORS.purple);
      this.planetCircle(430, 70, 6, COLORS.hotPink);
      this.ground(GAME_HEIGHT - 90, COLORS.deepPurple);
      // a few of Angad's plants in front, if they are loaded
      if (this.textures.exists('plants')) {
        [30, 120, 300, 450].forEach((x, i) => this.keep(this.add.sprite(x, GAME_HEIGHT - 90, 'plants', i % 3).setOrigin(0.5, 1)));
      }
      if (name === 'planet1') {
        const s = this.ship(cx + 60, GAME_HEIGHT - 98, 2, false);
        s.setAngle(-12);
        const smoke = this.keep(this.add.circle(cx + 40, GAME_HEIGHT - 120, 6, COLORS.salmon, 0.5));
        this.tweens.add({ targets: smoke, y: '-=40', alpha: 0, scale: 2.5, duration: 1600, repeat: -1 });
        this.keep(this.add.image(cx - 40, GAME_HEIGHT - 98, 'player').setScale(1));
      } else {
        const s = this.ship(cx, GAME_HEIGHT - 98, 2);
        s.setAngle(-90);
        s.flame.setAngle(-90).setPosition(cx, GAME_HEIGHT - 98 + 34);
        this.tweens.add({ targets: [s, s.flame], y: '-=220', duration: 3500, ease: 'Quad.easeIn', delay: 400 });
      }
    } else if (name === 'fly') {
      this.stars(120, 'd');
      this.planetCircle(40, mid + 20, 30, COLORS.magenta);
      this.planetCircle(GAME_WIDTH - 40, mid - 10, 36, COLORS.purple, true);
      const s = this.ship(80, mid + 10, 1.5);
      this.tweens.add({ targets: [s, s.flame], x: '+=300', duration: 3500 });
      this.tweens.add({ targets: [s, s.flame], angle: { from: -5, to: 5 }, duration: 250, yoyo: true, repeat: -1 });
    } else if (name === 'planet2') {
      this.cameras.main.setBackgroundColor(0x140c1a);
      const walls = this.keep(this.add.graphics());
      walls.fillStyle(COLORS.deepPurple);
      [[20, 40, 16, 120], [60, 20, 120, 14], [200, 60, 14, 100], [300, 30, 16, 130], [340, 120, 120, 14], [100, 140, 90, 14]].forEach(
        ([x, y, w, h]) => walls.fillRect(x, y, w, h)
      );
      const light = this.keep(this.add.circle(cx, mid + 30, 70, COLORS.peach, 0.18));
      this.tweens.add({ targets: light, scale: 1.08, duration: 900, yoyo: true, repeat: -1 });
      this.ship(cx, mid + 30, 2, false);
      // darkness creatures backing away from the light, eyes first
      [[cx - 120, mid], [cx + 130, mid + 10], [cx - 40, mid - 70], [cx + 60, mid + 85]].forEach(([x, y], i) => {
        const blob = this.keep(this.add.circle(x, y, 14, 0x0a0610));
        const eyes = this.keep(this.add.graphics());
        eyes.fillStyle(COLORS.hotPink).fillRect(-5, -2, 3, 3).fillRect(3, -2, 3, 3);
        eyes.setPosition(x, y);
        const dx = (x - cx) * 0.4;
        const dy = (y - mid - 30) * 0.4;
        this.tweens.add({ targets: [blob, eyes], x: '+=' + dx, y: '+=' + dy, duration: 1600, yoyo: true, repeat: -1, delay: i * 200 });
      });
    } else if (name === 'planet3') {
      this.sky(0x30383a, COLORS.salmon);
      this.ground(GAME_HEIGHT - 80, 0x30383a);
      const tower = this.keep(this.add.graphics());
      tower.fillStyle(0x474d4d).fillRect(cx - 40, -10, 80, GAME_HEIGHT - 70);
      tower.fillStyle(0x3c4340);
      for (let y = 0; y < GAME_HEIGHT - 80; y += 12) tower.fillRect(cx - 40, y, 80, 1);
      tower.fillStyle(0xcfa652);
      for (let y = 30; y < GAME_HEIGHT - 90; y += 40) tower.fillRect(cx - 30 + ((y / 40) % 2) * 30, y, 30, 3);
      const glint = this.keep(this.add.star(cx, 10, 4, 3, 7, COLORS.hotPink));
      this.tweens.add({ targets: glint, angle: 360, duration: 3000, repeat: -1 });
      const s = this.ship(cx + 120, mid, 1.5);
      this.tweens.add({ targets: [s, s.flame], y: '-=6', duration: 1000, yoyo: true, repeat: -1, ease: 'Sine.easeInOut' });
    } else if (name === 'betray') {
      this.stars(120, 'e');
      this.planetCircle(cx, GAME_HEIGHT + 60, 140, 0x30383a);
      const alarm = this.keep(this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, COLORS.hotPink, 0).setOrigin(0, 0));
      this.tweens.add({ targets: alarm, fillAlpha: 0.18, duration: 400, yoyo: true, repeat: -1 });
      const s = this.ship(cx, mid, 2);
      this.tweens.add({ targets: [s, s.flame], x: '+=2', duration: 60, yoyo: true, repeat: -1 });
    } else if (name === 'explode') {
      this.stars(120, 'e');
      this.planetCircle(cx, GAME_HEIGHT + 60, 140, 0x30383a);
      this.ship(cx, mid, 2, false);
      [COLORS.hotPink, COLORS.salmon, COLORS.peach, COLORS.white].forEach((color, i) => {
        const boom = this.keep(this.add.circle(cx + Phaser.Math.Between(-20, 20), mid + Phaser.Math.Between(-8, 8), 6, color));
        this.tweens.add({ targets: boom, scale: 6 - i, alpha: 0, duration: 900, delay: i * 150, repeat: -1, repeatDelay: 300 });
      });
    } else if (name === 'fall') {
      this.stars(60, 'f');
      this.planetCircle(cx, GAME_HEIGHT + 40, 200, 0x30383a);
      const s = this.ship(cx - 80, 10, 2, false);
      s.setAngle(55);
      this.tweens.add({ targets: s, x: '+=120', y: '+=150', angle: 110, duration: 4000, ease: 'Quad.easeIn' });
      this.time.addEvent({
        delay: 70,
        repeat: 55,
        callback: () => {
          const ember = this.keep(this.add.circle(s.x + Phaser.Math.Between(-6, 6), s.y + Phaser.Math.Between(-6, 6), 4, Phaser.Utils.Array.GetRandom([COLORS.hotPink, COLORS.salmon, COLORS.peach])));
          this.tweens.add({ targets: ember, y: '-=20', alpha: 0, scale: 0.2, duration: 700 });
        },
      });
    } else if (name === 'end') {
      this.cameras.main.setBackgroundColor(0x000000);
      const title = this.keep(this.add.text(cx, mid, 'A DRIFT IN DAWN', { ...FONT, fontSize: '20px', color: TEXT_COLORS.salmon }).setOrigin(0.5).setAlpha(0));
      this.tweens.add({ targets: title, alpha: 1, duration: 1500 });
    }
  }
}

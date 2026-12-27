// Tutorial: a short level that teaches the controls one at a time.
// It plays like the test level (same rules), but you go back to the last tip instead of
// restarting, and its predators stay close to home.
// Map legend: see TestLevelScene.js.

const TUTORIAL_LEVEL = [
  // (the empty rows at the top keep the tip box from covering you)
  '..................................................................................................................................................................',
  '..................................................................................................................................................................',
  '..................................................................................................................................................................',
  '..................................................................................................................................................................',
  '..................................................................................................................................................................',
  '..................................................................................................................................................................',
  '.......................................########...................................................................................................................',
  '.............................................##.......########..............^...########..........................................................................',
  '.............................................##.............##........................##..........................................................................',
  '.............................................##.............##........................##..........................................................................',
  '.............................................##.............##........##..............##..........................................................................',
  '.............................................##.............##........##..............##..........................................................................',
  '................#............................##.............##........##..............##............C.............................................................',
  '..P.........#...#.....................L......##.....J.......##....C...##....V.........##.......C....C.......S......................................E.........D....',
  '#####################...####.....###########################################....########################..##############.####################~~###################',
  '#####################...####.....#######################################################################.................#########......##########################',
  '#####################...####.....#######################################################################................L#########......##########################',
  '#####################...####.....#################################################################################################......##########################',
  '#####################...####.....#################################################################################################......##########################',
  '#####################...####.....#################################################################################################......##########################',
];

// Each tip shows once the player reaches its column. If you get caught, hurt or fall,
// you go back to the checkpoint [column, row] of the last tip you reached.
const TUTORIAL_TIPS = [
  { column: 0, checkpoint: [2, 13], text: 'Move with the arrow keys or A and D.' },
  { column: 8, checkpoint: [8, 13], text: 'Jump with Up, W, or Space.' },
  { column: 18, checkpoint: [18, 13], text: 'Jump over the gaps. For the long one, hold Shift to sprint, then jump.' },
  { column: 34, checkpoint: [34, 13], text: 'Hold Up to climb the vine, then walk off at the top.' },
  { column: 48, checkpoint: [48, 13], text: 'Land on the spring to bounce up high.' },
  { column: 63, checkpoint: [63, 13], text: 'Push the crate against the wall, then stand on it to climb over.' },
  { column: 73, checkpoint: [73, 13], text: 'Step onto the elevator to ride it, or stand next to it to call it.' },
  { column: 89, checkpoint: [89, 13], text: 'Predators can only see a short way ahead. Hide behind crates to block their view.' },
  { column: 97, checkpoint: [97, 13], text: 'Up close, they can smell you. Hold Down or S to sneak so they notice you less. When it looks away, sneak to the hole.' },
  { column: 104, checkpoint: [106, 16], text: 'Predators cannot see or smell you through the ground. Climb out at the end of the tunnel.' },
  { column: 137, checkpoint: [137, 13], text: "Drop into the water to hide. Predators can't see or smell you there, and they're afraid of water. Watch your OXYGEN bar!" },
  { column: 153, checkpoint: null, text: 'Touch the glowing block to finish!' },
];

class TutorialScene extends TestLevelScene {
  constructor() {
    super('Tutorial');
  }

  levelRows() {
    return TUTORIAL_LEVEL;
  }

  predatorOptions() {
    return { homeRange: 7, turnMs: 3000 }; // stay near home (the last one walks back and forth over the pool), turn a bit slower
  }

  // The tutorial is one area: every predator can wander anywhere near its home
  sections() {
    return [];
  }

  // The tutorial keeps the whole room in view
  cameraZoom() {
    return 1;
  }

  create() {
    super.create();
    this.safeColumns = 0;
    this.respawning = false;
    this.tipIndex = -1;
    this.checkpoint = { x: this.player.x, y: this.player.y };

    // The tip box under the meters
    this.add
      .rectangle(GAME_WIDTH / 2, 60, GAME_WIDTH - 40, 34, COLORS.night, 0.85)
      .setStrokeStyle(1, COLORS.magenta)
      .setScrollFactor(0)
      .setDepth(10);
    this.tipText = this.add
      .text(GAME_WIDTH / 2, 60, '', { ...FONT, color: TEXT_COLORS.peach, align: 'center', wordWrap: { width: GAME_WIDTH - 80 } })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(11);
    this.add
      .text(GAME_WIDTH - 8, GAME_HEIGHT - 4, 'TUTORIAL   Esc: leave', { ...FONT, color: TEXT_COLORS.peach })
      .setOrigin(1, 1)
      .setScrollFactor(0)
      .setDepth(10);
  }

  update(time, delta) {
    super.update(time, delta);
    if (this.ended) return;
    // Show the next tip once you reach it (tips only move forward)
    const column = Math.floor(this.player.x / TILE);
    let index = 0;
    TUTORIAL_TIPS.forEach((tip, i) => {
      if (column >= tip.column) index = i;
    });
    if (index > this.tipIndex) {
      this.tipIndex = index;
      const tip = TUTORIAL_TIPS[index];
      this.tipText.setText(tip.text).setAlpha(0);
      this.tweens.add({ targets: this.tipText, alpha: 1, duration: 300 });
      if (tip.checkpoint) {
        const [c, r] = tip.checkpoint;
        this.checkpoint = { x: c * TILE + TILE / 2, y: r * TILE + TILE / 2 };
      }
    }
  }

  // Caught, fell or drowned: go back to the last checkpoint instead of restarting
  endLevel(message) {
    if (this.respawning || this.ended) return;
    this.respawning = true;
    this.cameras.main.shake(200, 0.008);
    const note = this.add
      .text(GAME_WIDTH / 2, GAME_HEIGHT / 2, message + '\nTry again', {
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

  // The tutorial's door is just a door: no materials and no story scene
  materialName() {
    return null;
  }

  reachDoor() {
    if (this.ended) return;
    this.ended = true;
    this.physics.pause();
    this.predators.forEach((p) => p.alert.setVisible(false));
    this.statusText.setText('');
    const cx = GAME_WIDTH / 2;
    const cy = GAME_HEIGHT / 2;
    this.add.rectangle(cx, cy, GAME_WIDTH, GAME_HEIGHT, COLORS.night, 0.85).setScrollFactor(0).setDepth(30);
    this.add
      .text(cx, cy - 16, 'TUTORIAL COMPLETE', { ...FONT, fontSize: '20px', color: TEXT_COLORS.peach })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(31);
    this.add
      .text(cx, cy + 14, 'Enter: play Level 1      Esc: menu', { ...FONT, color: TEXT_COLORS.salmon })
      .setOrigin(0.5)
      .setScrollFactor(0)
      .setDepth(31);
    this.input.keyboard.once('keydown-ENTER', () => this.scene.start('TestLevel'));
  }
}

// Starts the game. Add new scenes to the list below.
const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_WIDTH,
  height: GAME_HEIGHT,
  backgroundColor: TEXT_COLORS.night,
  pixelArt: true, // keeps pixel art sharp when scaled up
  roundPixels: true,
  physics: {
    default: 'arcade',
    arcade: {
      gravity: { y: GRAVITY },
      debug: false, // set to true to see hitboxes
    },
  },
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH,
  },
  scene: [BootScene, MenuScene, ControlsScene, TestLevelScene, TutorialScene, Level2Scene, Level3Scene, StoryScene, AsteroidScene],
};

const game = new Phaser.Game(config);

// ---- Admin menu (for testing) ----
// Press Ctrl + Shift + A anywhere in the game to open it. Click a choice or press its key.
// It can jump to any level or story part, or move you to the next part / gem or to your ship.
const ADMIN_CHOICES = [
  { group: 'Levels' },
  { key: '1', label: 'Tutorial', go: ['Tutorial'] },
  { key: '2', label: 'Level 1', go: ['TestLevel'] },
  { key: '3', label: 'Level 2', go: ['Level2'] },
  { key: '4', label: 'Level 3', go: ['Level3'] },
  { key: '5', label: 'Asteroid flight', go: ['Asteroids', { story: 'world2land' }] },
  { key: '6', label: 'Main menu', go: ['Menu'] },
  { group: 'Story' },
  { key: 'Q', label: 'Opening', go: ['Story', { part: 'intro' }] },
  { key: 'W', label: 'Leaving World 1', go: ['Story', { part: 'world2' }] },
  { key: 'E', label: 'Landing on World 2', go: ['Story', { part: 'world2land' }] },
  { key: 'R', label: 'Leaving World 2', go: ['Story', { part: 'world3' }] },
  { key: 'T', label: 'Landing on World 3', go: ['Story', { part: 'world3land' }] },
  { key: 'Y', label: 'Ending', go: ['Story', { part: 'ending' }] },
  { group: 'In this level' },
  { key: 'P', label: 'Go to the next part / gem', run: adminNextPart },
  { key: 'S', label: 'Go to your ship', run: adminToShip },
];

let adminPanel = null;
let adminPaused = [];

function adminScene() {
  return game.scene.getScenes(true)[0];
}

function adminOpen() {
  if (adminPanel) return;
  adminPaused = game.scene.getScenes(true);
  adminPaused.forEach((s) => s.scene.pause());

  adminPanel = document.createElement('div');
  adminPanel.style.cssText =
    'position:fixed;inset:0;z-index:10;display:flex;align-items:center;justify-content:center;background:rgba(37,24,48,0.75);font:14px monospace;';
  const box = document.createElement('div');
  box.style.cssText =
    'background:#251830;border:2px solid #C0459A;padding:14px 18px;color:#FBC1B1;max-height:90vh;overflow:auto;min-width:260px;';
  box.innerHTML = '<div style="color:#F25CA2;font-size:16px;margin-bottom:8px">ADMIN</div>';

  ADMIN_CHOICES.forEach((choice) => {
    const row = document.createElement('div');
    if (choice.group) {
      row.textContent = choice.group;
      row.style.cssText = 'color:#F2A67B;margin:10px 0 4px;';
    } else {
      row.textContent = '[' + choice.key + ']  ' + choice.label;
      row.style.cssText = 'padding:3px 6px;cursor:pointer;';
      row.onmouseenter = () => (row.style.background = '#4D2A5C');
      row.onmouseleave = () => (row.style.background = '');
      row.onclick = () => adminChoose(choice);
    }
    box.appendChild(row);
  });

  const hint = document.createElement('div');
  hint.textContent = 'Esc: close';
  hint.style.cssText = 'margin-top:10px;color:#F2A67B;';
  box.appendChild(hint);
  adminPanel.appendChild(box);
  adminPanel.onclick = (e) => e.target === adminPanel && adminClose();
  document.body.appendChild(adminPanel);
}

function adminClose() {
  if (!adminPanel) return;
  adminPanel.remove();
  adminPanel = null;
  adminPaused.forEach((s) => s.scene.isPaused() && s.scene.resume());
  adminPaused = [];
}

function adminChoose(choice) {
  if (choice.go) {
    adminPanel.remove();
    adminPanel = null;
    adminPaused = [];
    game.scene.getScenes(false).forEach((s) => {
      if (s.scene.isActive() || s.scene.isPaused()) s.scene.stop();
    });
    game.scene.start(choice.go[0], choice.go[1]);
  } else {
    const scene = adminPaused.find((s) => s.player) || adminScene(); // the level that was open under the menu
    adminClose();
    const message = choice.run(scene);
    if (message) adminToast(message);
  }
}

// Moves the player onto the next part (Level 1 and 3) or the gem (Level 2)
function adminNextPart(scene) {
  if (!scene || !scene.player) return 'Open a level first';
  let target = null;
  if (scene.crystal) target = scene.crystal.active ? scene.crystal : null; // Level 2's gem
  else if (scene.doors && scene.doors.getChildren) target = scene.doors.getChildren().find((block) => block.active && !block.taken);
  if (!target) return 'No parts left here';
  scene.player.body.reset(target.x, target.y);
  return null;
}

function adminToShip(scene) {
  if (!scene || !scene.player) return 'Open a level first';
  const ship = scene.shipSpot;
  if (!ship) return 'No ship in this level';
  if (scene.crystal) scene.player.body.reset(ship.x, ship.y); // Level 2 (top-down)
  else scene.player.body.reset(ship.x - 40, ship.y); // where you start, next to the ship
  return null;
}

function adminToast(text) {
  const note = document.createElement('div');
  note.textContent = text;
  note.style.cssText =
    'position:fixed;top:12px;left:50%;transform:translateX(-50%);z-index:11;background:#251830;color:#FBC1B1;border:1px solid #C0459A;padding:6px 10px;font:13px monospace;';
  document.body.appendChild(note);
  setTimeout(() => note.remove(), 1800);
}

// Listens before the game does, so keys pressed in the menu don't also move the player
window.addEventListener(
  'keydown',
  (e) => {
    if (e.ctrlKey && e.shiftKey && e.code === 'KeyA') {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (adminPanel) adminClose();
      else adminOpen();
      return;
    }
    if (!adminPanel) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.key === 'Escape') return adminClose();
    const choice = ADMIN_CHOICES.find((c) => c.key && c.key === e.key.toUpperCase());
    if (choice) adminChoose(choice);
  },
  true
);

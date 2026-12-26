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

new Phaser.Game(config);

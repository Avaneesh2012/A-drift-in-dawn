# A Drift in Dawn

TSA Video Game Design, Pennsylvania Region 5. Built with **Phaser 3**.

**Play it:** https://avaneesh2012.github.io/A-drift-in-dawn/ (add `?test` to the end of the link so predators can't smell you while testing). After a push, GitHub Pages can take about 10 minutes to update.

Most things are still colored boxes. Nikolai's crate, ladder and spring sprites are in (see `src/sprites.js`); the rest get replaced as the designers' Aseprite sprites come in.

## How to run it

The game loads Phaser from the internet, so you need to be online.

- **Quick way:** open `index.html` in Chrome.
- **Better way (needed once real sprite files are added):** open the folder in VS Code, install the **Live Server** extension, right-click `index.html` and pick **Open with Live Server**.
  Browsers block image files when a page is opened straight from the disk, so the sprites only load through a server.

## Controls (test level)

| Action | Keys |
| --- | --- |
| Move | Arrows or A / D |
| Jump | Up, W or Space |
| Sneak (predators have to be closer to smell you) | Hold Down or S |
| Hide | Drop into water |
| Sprint (uses stamina) | Hold Shift |
| Climb | Up / Down on a ladder |
| Back to menu | Esc |

Reach the salmon flag without a predator smelling you. Each predator's scent range is the faint circle around it. Drop into a pool of water to hide, let the predator walk over you, then get out behind it. Getting smelled or falling restarts the level.

## Files

```
index.html                 loads Phaser and every script below, in order
src/constants.js           screen size, palette colors, speeds, stamina numbers
src/sprites.js             the designers' sprites, embedded as text so they work anywhere
src/main.js                Phaser settings and the list of scenes
src/scenes/BootScene.js    loads the sprites and makes the placeholder boxes
src/scenes/MenuScene.js    title menu: New Game, Continue, Controls
src/scenes/ControlsScene.js
src/scenes/TestLevelScene.js  test level: walking, jumping, hiding in water, predators, crate, ladder, spring
```

Most balance numbers (speed, jump height, stamina, predator scent range) are in `src/constants.js`, so you can tweak them there.

### Adding a new scene

1. Make `src/scenes/MyScene.js` with `class MyScene extends Phaser.Scene`.
2. Add a `<script>` line for it in `index.html` **before** `src/main.js`.
3. Add `MyScene` to the `scene: [...]` list in `src/main.js`.

## Swapping placeholders for real sprites

The designers export from Aseprite: **File → Export Sprite Sheet**, Layout "Packed", Output "JSON Data" set to **Array**, with **Meta: Tags** turned on. That gives a `.png` and a `.json`.

1. Put both files in `assets/sprites/` (for example `player.png` and `player.json`).
2. In `BootScene.js` `preload()`, add:
   ```js
   this.load.aseprite('player', 'assets/sprites/player.png', 'assets/sprites/player.json');
   ```
3. In `create()`, before starting the menu, add:
   ```js
   this.anims.createFromAseprite('player');
   ```
4. Remove the `makeBox('player', ...)` line. Then play animations by their Aseprite tag name, for example `this.player.play({ key: 'walk', repeat: -1 })`.

Keep sprites 16x16 and use only the 8 palette colors (see GOALS.md).

## Rules to remember (TSA)

- Everything must be E-rated and original. Any outside asset (sound, font) needs its license written down for the copyright checklist.
- The final game has to be playable online at a link, not a download. We use GitHub Pages (link at the top).
- Log your work in the work log every time you code.

See `GOALS.md` and `TASKS.md` for the plan and who does what.

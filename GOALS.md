# A Drift in Dawn: Goals

## Competition
- **Event:** TSA High School Video Game Design, Pennsylvania Region 5
- **Theme:** A deep space-themed RPG where you progress by solving puzzles, not by fighting.
- **Deadline:** TBD. Ask our advisor for the Region 5 date. Last cycle's PA regional early submission was mid-January.

## TSA requirements (must-haves)
- [ ] E-rated: no inappropriate content
- [ ] Playable in a browser from a public URL, with open access for judges
- [ ] No traditional combat. Every obstacle is a puzzle (environmental, logical or social).
- [ ] Core RPG elements: leveling, upgrades and branching dialogue
- [ ] At least Level 1 fully developed, matching the storyboard, with core mechanics tested
- [ ] Documentation: game directions and controls, work log, storyboard
- [ ] All assets original or properly credited

## Story
You are a space voyager who has spent your whole life exploring the galaxy. An unexpected asteroid cluster wrecks your ship, and you put yourself into cryo sleep as it drifts through space. The ship is pulled in by a planet's gravity and crash-lands on World 1. You wake up badly in need of repairs. As a planet expert, you recognize features of World 1 and work out that it has a resource you need. Each world gets you just enough to limp to the next one: World 1, then World 2, then World 3. Your ship's AI, **Cyu**, gives a few quick instructions at the start.

At the end of every world, after you grab the resource, you find a hidden shortcut back to your ship, so it makes sense that you can carry the materials back.

**Ending (always the same):** As you leave World 3 with the last materials, Cyu blows up the ship. A glitch in the ship's system shifted Cyu's personality, and Cyu reveals it caused the asteroid crash by messing up the flight course. Its personality kept switching back and forth during the game, which is why it didn't finish you off sooner. Now it is fully in control, and the game ends with the ship falling in flames.

## Camera
- **Side view** for the crash base, Predator Lands and the Tower
- **Top-down** for the Labyrinth only

## Worlds
| # | World | View | Core mechanic | Character |
|---|-------|------|---------------|-----------|
| 0 | Crash site on World 1 | Side | Tutorial: wake up, learn controls, Cyu's instructions | Cyu |
| 1 | Predator Lands | Side | Stealth: predators smell you if you get too close. Hide in pools of water to mask your scent. | None |
| 2 | Labyrinth World | Top-down | A living darkness that is afraid of light. Your lamp has limited oil (or battery), so you have to move fast. If the darkness touches you, the level restarts. | Moria (boss, not a fight) |
| 3 | Tower Ascension | Side | Climb a huge tower to the materials on top. Push blocks onto scales and use pulleys to raise platforms with you on them. | Caesar (friendly king) |

**Between worlds:** Dodge asteroids while flying the rocket.

## RPG systems (to meet TSA rules)
### Leveling and ship upgrades
- Finishing a world gives you upgrade points.
- Points are mostly spent on **ship upgrades**, plus a few small player stats.
- **Rule: no movement upgrades.** Nothing that changes speed, jump height or dashing, because those would let players skip parts of levels. Every level must still work with every upgrade maxed out.

### Upgrade ideas
- **Sonar scanner:** A sonar pulse shows where predators are, about once a minute. Positions show briefly, then fade until the next pulse. Upgrades could make pulses more frequent or reach farther.
- **Oil capacity:** A bigger lantern tank for the Labyrinth
- **Stamina:** More stamina for sneaking in Predator Lands
- **Ship hull and shields:** Take more asteroid hits before the flight restarts

### Branching dialogue
- Choices when talking to Cyu, Moria and Caesar change how characters respond.
- The ending stays the same no matter what you choose.

## Art direction
- Gloomy and full of purple, for both characters and backgrounds
- Light vs. darkness
- Palette (from the team's reference image):

| Color | Hex | Use |
|-------|-----|-----|
| Night sky | `#251830` | Darkest background, the darkness |
| Deep purple | `#382044` | Shadows, far background |
| Purple | `#662A72` | Main purple, mid-ground |
| Magenta | `#9E3E91` | Highlights on purple |
| Hot pink | `#ED56B1` | Bright accents, important objects |
| Salmon pink | `#F892A0` | Warm light, lantern glow |
| Peach | `#FBC1B1` | Brightest highlights |
| White | `#FFFFFF` | Stars, sparkles, text |

### Art specs
- **Style:** Pixel art, using only the 8 palette colors
- **Tool:** Aseprite (load `A Drift in Dawn palette.gpl` from the Drive folder)
- **Tile and sprite size:** 16x16 pixels. Characters can be taller (for example 16x32).
- **Game screen size:** 480x270 pixels, scaled up 4x to 1920x1080. Backgrounds are drawn at 480x270, or wider for levels that scroll.
- **Export:** File > Export Sprite Sheet, with JSON Data set to Array and Meta: Tags turned on. Save the PNG and JSON with the same name (for example `player.png` and `player.json`).
- **Animations:** Use Aseprite tags to name them (for example `idle`, `walk`, `jump`).
- **Where art goes:** The shared Google Drive folder. Keep the .aseprite source files there too. The coders copy the exports into the repo.

## Tech
- **Engine:** Phaser 3 (JavaScript), with pixel art mode on so sprites stay sharp
- **Platform:** Web browser
- **Saves:** Browser local storage (Continue and level saves)
- **Hosting:** GitHub Pages, at https://avaneesh2012.github.io/A-drift-in-dawn/

## Team
| Name | Role |
|------|------|
| Avaneesh | Main coder |
| Retesh | Coder |
| Angad | Designer |
| Niko | Designer |
| Nihaan | Documentation, side designer |
| Arjun | Documentation |

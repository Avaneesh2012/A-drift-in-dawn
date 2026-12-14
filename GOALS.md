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
You wake from cryo sleep after crashing on Exxon, 142 million light years from Earth and 12 million from your destination. With your AI assistant **Cyu**, you visit nearby planets to collect the resources you need to repair your rocket and cryo pod. Each resource is guarded by a character who makes you solve puzzles to earn it.

**Ending (always the same):** Cyu turns out to be evil, and the resources you took were what each planet's people needed to survive.

## Camera
- **Side view** for the crash base, Predator Lands, the Tower and the Final World
- **Top-down** for the Labyrinth only

## Worlds
| # | World | View | Core mechanic | Character |
|---|-------|------|---------------|-----------|
| 0 | Crash base on Exxon | Side | Tutorial: wake up, learn controls, meet Cyu | Cyu |
| 1 | Predator Lands (Little Valley) | Side | Stealth: sneak between safe zones and bushes using limited stamina | None |
| 2 | Labyrinth World | Top-down | Timed maze: lantern oil holds back the darkness. If the darkness touches you, the level restarts. | Moria (boss, not a fight) |
| 3 | Tower Ascension | Side | Levers, pulleys and sliding blocks to climb the tower | Caesar (friendly king) |
| 4 | Final World | Side | One big level that mixes every mechanic | TBD |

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
- **Hosting:** A public URL for judges. The repo stays private.

## Team
| Name | Role |
|------|------|
| Avaneesh | Main coder |
| Retesh | Coder |
| Angad | Designer |
| Niko | Designer |
| Nihaan | Documentation, side designer |
| Arjun | Documentation |

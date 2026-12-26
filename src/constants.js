// Shared settings for the whole game. Change numbers here to tune the feel.

// Screen: 480x270 pixels, scaled up to fit the window (4x on a 1080p screen).
const GAME_WIDTH = 480;
const GAME_HEIGHT = 270;
const TILE = 16; // every tile and basic sprite is 16x16

// The 8-color palette from GOALS.md
const COLORS = {
  night: 0x251830,
  deepPurple: 0x382044,
  purple: 0x662a72,
  magenta: 0x9e3e91,
  hotPink: 0xed56b1,
  salmon: 0xf892a0,
  peach: 0xfbc1b1,
  white: 0xffffff,
};

// Same colors as text strings, for Phaser text objects
const TEXT_COLORS = {
  night: '#251830',
  deepPurple: '#382044',
  purple: '#662A72',
  magenta: '#9E3E91',
  hotPink: '#ED56B1',
  salmon: '#F892A0',
  peach: '#FBC1B1',
  white: '#FFFFFF',
};

// Placeholder font until the designers make a pixel font
const FONT = { fontFamily: 'monospace', fontSize: '10px', color: TEXT_COLORS.peach, stroke: TEXT_COLORS.night, strokeThickness: 2 }; // dark outline so words show up on any background

// Player movement (pixels per second)
const GRAVITY = 600;
const WALK_SPEED = 80;
const SNEAK_SPEED = 35;
const SPRINT_SPEED = 140;
const JUMP_VELOCITY = -260; // about 3.5 tiles high
const JUMP_BUFFER_MS = 120; // a jump pressed this soon before landing still counts
const CLIMB_SPEED = 60; // on ladders
const PREDATOR_CLIMB_SPEED = 15; // predators climb vines and ladders slowly (a quarter of the player's speed)
const SPRING_VELOCITY = -420; // springs launch about 9 tiles high
const ELEVATOR_SPEED = 40; // px per second
const ELEVATOR_RISE_TILES = 7; // how far up it goes if the map has no ^ marker above it
const ELEVATOR_RETURN_MS = 2000; // left at the top this long with nobody on it, it comes back down
const ELEVATOR_SCALE = 1; // the elevator art is shown at full size (4 tiles wide)
const SHIP_REPAIR_SECONDS = 2; // hold E this long at your ship to repair it (at the end of each level)
const ART_SCALE = 0.5; // the designers' art is drawn at 2x, so show it at half size

// Stamina (used for sprinting)
const STAMINA_MAX = 100;
const STAMINA_DRAIN = 50; // per second while sprinting
const STAMINA_REGEN = 15; // per second otherwise
const STAMINA_REGEN_HIDDEN = 35; // per second while hiding underwater

// Sneaking: you can only sneak for a few seconds at a time
const SNEAK_MAX_SECONDS = 3; // a full sneak meter lasts this long
const SNEAK_REFILL_RATE = 1; // seconds of sneak refilled per second when you're not sneaking
const SNEAK_COOLDOWN_MS = 4000; // if the meter runs out, you can't sneak again for this long

// Oxygen: you can only stay underwater for so long
const OXYGEN_MAX_SECONDS = 6; // run out and you drown
const OXYGEN_REFILL_RATE = 3; // refills 3x faster than it drains once you're out of the water

// Predators
const PREDATOR_SPEED = 20; // walking pace (the player walks at 80)
const SCENT_RANGE = 96; // they smell you if you get this close (pixels), unless ground is in the way
const SCENT_RANGE_SNEAK = 48; // sneaking halves it
const VISION_RANGE = 112; // they see you this far ahead (7 tiles), unless ground or a crate blocks the view
const VISION_RANGE_SNEAK = 56; // sneaking: 3.5 tiles
const VISION_HALF_ANGLE = 22; // degrees above and below where they're facing
const SHOW_VISION_CONES = false; // true draws what each predator can see (handy for testing)
const LOSE_TRACK_MS = 3500; // a chasing predator gives up after this long without seeing or smelling you
const CHASE_SPEED_MULTIPLIER = 2.5; // chasing predators move 2.5x faster than when patrolling
const PREDATOR_JUMP_VELOCITY = -280; // a bit higher than the player's jump, enough to clear a 3-tile pit
const SENTRY_TURN_MS = 2500; // sentries (S on the map) turn to look the other way this often
const SEARCH_LOOK_MS = 2500; // after losing you, a predator looks around where it last noticed you this long
const PACK_CALL_RANGE = 192; // a predator that spots you calls others within 12 tiles to come look
const SAFE_START_COLUMNS = 14; // roaming predators don't wander into the first 14 columns of the level
const ALERT_SCENT_BOOST = 1.25; // while one predator chases you, the others see and smell 1.25x farther

// Level tricks
const CRUMBLE_DELAY_MS = 450; // a crumbling block breaks this long after you step on it
const CRUMBLE_RESPAWN_MS = 3000; // and comes back this long after that

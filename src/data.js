// Overdrive — Cars, Weapons, Upgrades, and 6 Sunlit Miniature RC Tracks

export const UPGRADE_DEFS = [
  { key: "engine", name: "Brushless Engine", desc: "+Top Speed & Acceleration", costs: [150, 300, 500, 800, 1200] },
  { key: "armor",  name: "Roll-Cage Armor",  desc: "+Max HP & Ram Resistance",  costs: [120, 250, 420, 700, 1050] },
  { key: "tires",  name: "Grip Drift Tires", desc: "+Cornering & Drift Control", costs: [130, 260, 450, 720, 1100] },
  { key: "nitro",  name: "LiPo Nitro Pack",  desc: "+Drift Charge & Boost Speed", costs: [140, 280, 480, 760, 1150] },
];

export const CARS = [
  {
    id: "stinger",
    name: "Stinger",
    role: "Starter Buggy",
    tagline: "Balanced all-rounder, easy to drift and recover.",
    bodyType: "buggy",
    cost: 0,
    maxCharges: 1,
    primary: "#facc15",
    secondary: "#dc2626",
    accent: "#1e293b",
    rim: "#ef4444",
    stats: { speed: 74, accel: 76, handling: 80, armor: 70, nitro: 76 },
    phys: { maxSpeed: 430, accel: 370, turnRate: 3.15, driftGrip: 0.93, maxHp: 100, mass: 1.0, nitroCharge: 1.0, length: 44, width: 28 }
  },
  {
    id: "brawler",
    name: "Brawler",
    role: "Monster Truck",
    tagline: "Heavy hull & oversized treads; shrugs off hits and bullies rivals.",
    bodyType: "monster",
    cost: 450,
    maxCharges: 1,
    primary: "#4d6b3c",
    secondary: "#374151",
    accent: "#1f2937",
    rim: "#9ca3af",
    stats: { speed: 72, accel: 70, handling: 68, armor: 96, nitro: 70 },
    phys: { maxSpeed: 425, accel: 345, turnRate: 2.85, driftGrip: 0.92, maxHp: 145, mass: 1.45, nitroCharge: 0.92, length: 48, width: 34 }
  },
  {
    id: "wasp",
    name: "Wasp",
    role: "Street Truggy",
    tagline: "Tightest cornering and fastest drift-to-nitro charge.",
    bodyType: "truggy",
    cost: 700,
    maxCharges: 1,
    primary: "#f97316",
    secondary: "#18181b",
    accent: "#52525b",
    rim: "#f97316",
    stats: { speed: 80, accel: 82, handling: 95, armor: 62, nitro: 94 },
    phys: { maxSpeed: 450, accel: 400, turnRate: 3.55, driftGrip: 0.95, maxHp: 88, mass: 0.88, nitroCharge: 1.32, length: 45, width: 29 }
  },
  {
    id: "sledge",
    name: "Sledge",
    role: "Armored Short-Course Van",
    tagline: "Tough chassis that holds 2 weapon charges per crate!",
    bodyType: "van",
    cost: 1050,
    maxCharges: 2,
    primary: "#4b6584",
    secondary: "#facc15",
    accent: "#1e293b",
    rim: "#cbd5e1",
    stats: { speed: 78, accel: 74, handling: 74, armor: 90, nitro: 78 },
    phys: { maxSpeed: 444, accel: 365, turnRate: 2.95, driftGrip: 0.93, maxHp: 132, mass: 1.32, nitroCharge: 1.0, length: 49, width: 31 }
  },
  {
    id: "apex",
    name: "Apex",
    role: "Carbon Drift Coupe",
    tagline: "Top straight-line speed and long chained drifts for clean racers.",
    bodyType: "coupe",
    cost: 1450,
    maxCharges: 1,
    primary: "#0ea5e9",
    secondary: "#1e293b",
    accent: "#38bdf8",
    rim: "#38bdf8",
    stats: { speed: 94, accel: 86, handling: 88, armor: 72, nitro: 90 },
    phys: { maxSpeed: 478, accel: 415, turnRate: 3.35, driftGrip: 0.955, maxHp: 104, mass: 1.0, nitroCharge: 1.22, length: 46, width: 27 }
  },
  {
    id: "volt",
    name: "Volt",
    role: "Pro Trophy Beast",
    tagline: "Late-game brushless powerhouse with max accel & reinforced cage.",
    bodyType: "trophy",
    cost: 2100,
    maxCharges: 1,
    primary: "#7c3aed",
    secondary: "#eab308",
    accent: "#1e1b4b",
    rim: "#eab308",
    stats: { speed: 96, accel: 98, handling: 92, armor: 88, nitro: 96 },
    phys: { maxSpeed: 492, accel: 455, turnRate: 3.45, driftGrip: 0.95, maxHp: 126, mass: 1.15, nitroCharge: 1.28, length: 46, width: 31 }
  }
];

export const WEAPONS = {
  rockets: {
    id: "rockets",
    name: "HOOD ROCKETS",
    icon: "🚀",
    color: "#f97316",
    weight: 30,
    desc: "Twin forward micro-rockets that spin out rivals ahead."
  },
  oil: {
    id: "oil",
    name: "OIL SLICK",
    icon: "🛢️",
    color: "#1e293b",
    weight: 24,
    desc: "Glossy black puddle dropped behind you."
  },
  mines: {
    id: "mines",
    name: "BUMPER MINES",
    icon: "💣",
    color: "#ef4444",
    weight: 22,
    desc: "Drops 2 blinking proximity mines on the racing line."
  },
  shockwave: {
    id: "shockwave",
    name: "SHOCKWAVE",
    icon: "💥",
    color: "#38bdf8",
    weight: 18,
    desc: "360° blast ring shoves rivals wide & clears rockets."
  },
  turboram: {
    id: "turboram",
    name: "TURBO RAM",
    icon: "🛡️",
    color: "#facc15",
    weight: 10,
    desc: "Rare armored shield + surge to plow through hazards!"
  }
};

export const WEAPON_LIST = Object.values(WEAPONS);

export function rollRandomWeapon() {
  const total = WEAPON_LIST.reduce((s, w) => s + w.weight, 0);
  let r = Math.random() * total;
  for (const w of WEAPON_LIST) {
    r -= w.weight;
    if (r <= 0) return w.id;
  }
  return "rockets";
}

// 6 Miniature Circuits — closed Catmull-Rom spline control points in world coordinates (~2200 x 1500)
export const TRACKS = [
  {
    id: "patio",
    index: 0,
    name: "Patio Hairpin",
    themeLabel: "Concrete Patio",
    theme: "patio",
    desc: "Sunlit concrete tiles, white chalk lines, garden-hose chicanes, orange cones, and a plywood jump.",
    roadWidth: 182,
    laps: 3,
    rivals: 3,
    aiSkill: 0.84,
    unlockCost: 0,
    purse: [300, 180, 110, 60],
    points: [
      { x: 520, y: 1120 },
      { x: 1050, y: 1150 },
      { x: 1620, y: 1100 },
      { x: 1840, y: 840 },
      { x: 1740, y: 470 },
      { x: 1360, y: 340 },
      { x: 1060, y: 540 },
      { x: 760, y: 350 },
      { x: 380, y: 480 },
      { x: 320, y: 860 }
    ],
    ramps: [
      { t: 0.14, length: 95, power: 230 },
      { t: 0.62, length: 90, power: 220 }
    ],
    crateTs: [0.08, 0.25, 0.42, 0.56, 0.74, 0.90],
    hazards: [],
    props: [
      { type: "planter", x: 1060, y: 820 },
      { type: "planter", x: 150, y: 310 },
      { type: "planter", x: 1960, y: 320 },
      { type: "hose", x: 1460, y: 760 },
      { type: "hose", x: 640, y: 740 },
      { type: "bush", x: 2020, y: 1180 },
      { type: "bush", x: 160, y: 1200 },
      { type: "bench", x: 1050, y: 160 }
    ]
  },
  {
    id: "sandbox",
    index: 1,
    name: "Sandbox Scramble",
    themeLabel: "Backyard Dirt & Sand",
    theme: "sandbox",
    desc: "Loose dirt & sand bends, wooden plank bridges over puddle traps, and backyard toy props.",
    roadWidth: 188,
    laps: 3,
    rivals: 3,
    aiSkill: 0.88,
    unlockCost: 0,
    purse: [400, 240, 150, 80],
    points: [
      { x: 480, y: 1060 },
      { x: 980, y: 1180 },
      { x: 1520, y: 1120 },
      { x: 1860, y: 860 },
      { x: 1820, y: 460 },
      { x: 1400, y: 310 },
      { x: 940, y: 360 },
      { x: 520, y: 340 },
      { x: 280, y: 660 }
    ],
    ramps: [
      { t: 0.28, length: 105, power: 210, style: "bridge" },
      { t: 0.72, length: 105, power: 210, style: "bridge" }
    ],
    crateTs: [0.10, 0.22, 0.40, 0.54, 0.68, 0.86],
    hazards: [
      { type: "puddle", t: 0.48, offset: -36, radius: 44 },
      { type: "puddle", t: 0.84, offset: 34, radius: 42 }
    ],
    props: [
      { type: "bucket", x: 780, y: 740 },
      { type: "bucket", x: 1440, y: 730 },
      { type: "crateStack", x: 1120, y: 760 },
      { type: "bush", x: 160, y: 260 },
      { type: "bush", x: 1980, y: 260 },
      { type: "bush", x: 1980, y: 1220 },
      { type: "planter", x: 150, y: 1160 }
    ]
  },
  {
    id: "driveway",
    index: 2,
    name: "Driveway Derby",
    themeLabel: "Asphalt & Speed Bumps",
    theme: "driveway",
    desc: "Fast charcoal asphalt, yellow-and-black speed-bump jumps, concrete curbs, and landscaped corners.",
    roadWidth: 174,
    laps: 3,
    rivals: 4,
    aiSkill: 0.91,
    unlockCost: 350,
    purse: [520, 320, 200, 110, 70],
    points: [
      { x: 460, y: 1140 },
      { x: 1140, y: 1180 },
      { x: 1780, y: 1080 },
      { x: 1880, y: 720 },
      { x: 1560, y: 420 },
      { x: 1180, y: 660 },
      { x: 860, y: 340 },
      { x: 400, y: 380 },
      { x: 280, y: 780 }
    ],
    ramps: [
      { t: 0.12, length: 68, power: 245, style: "speedbump" },
      { t: 0.34, length: 68, power: 245, style: "speedbump" },
      { t: 0.80, length: 68, power: 245, style: "speedbump" }
    ],
    crateTs: [0.06, 0.22, 0.38, 0.54, 0.70, 0.88],
    hazards: [],
    props: [
      { type: "hoop", x: 1140, y: 920 },
      { type: "bush", x: 650, y: 740 },
      { type: "bush", x: 1520, y: 800 },
      { type: "bush", x: 160, y: 240 },
      { type: "bush", x: 1980, y: 300 },
      { type: "planter", x: 1980, y: 1180 }
    ]
  },
  {
    id: "garage",
    index: 3,
    name: "Garage Gauntlet",
    themeLabel: "Concrete Shop Floor",
    theme: "garage",
    desc: "Slick shop concrete with rainbow oil-sheen patches, red toolbox barriers, and a tight floor-jack hairpin.",
    roadWidth: 168,
    laps: 3,
    rivals: 4,
    aiSkill: 0.94,
    unlockCost: 600,
    purse: [680, 420, 260, 150, 90],
    points: [
      { x: 480, y: 1140 },
      { x: 1080, y: 1160 },
      { x: 1720, y: 1120 },
      { x: 1860, y: 780 },
      { x: 1520, y: 660 },
      { x: 1780, y: 380 },
      { x: 1260, y: 280 },
      { x: 760, y: 420 },
      { x: 340, y: 420 },
      { x: 300, y: 840 }
    ],
    ramps: [
      { t: 0.16, length: 90, power: 220 },
      { t: 0.68, length: 90, power: 220 }
    ],
    crateTs: [0.09, 0.24, 0.40, 0.56, 0.74, 0.90],
    hazards: [
      { type: "oil", t: 0.31, offset: 25, radius: 42 },
      { type: "oil", t: 0.52, offset: -22, radius: 44 },
      { type: "oil", t: 0.84, offset: 18, radius: 40 }
    ],
    props: [
      { type: "floorjack", x: 1220, y: 760 },
      { type: "toolbox", x: 760, y: 780 },
      { type: "toolbox", x: 150, y: 260 },
      { type: "toolbox", x: 1960, y: 1180 },
      { type: "crateStack", x: 1960, y: 240 }
    ]
  },
  {
    id: "deck",
    index: 4,
    name: "Deck & Drain",
    themeLabel: "Cedar Deck & Yard",
    theme: "deck",
    desc: "Warm cedar back-deck planks, corrugated drain pipe obstacles, and big wooden jumps over the lawn.",
    roadWidth: 166,
    laps: 3,
    rivals: 4,
    aiSkill: 0.97,
    unlockCost: 900,
    purse: [860, 520, 340, 200, 120],
    points: [
      { x: 460, y: 1120 },
      { x: 1020, y: 1160 },
      { x: 1640, y: 1140 },
      { x: 1880, y: 820 },
      { x: 1700, y: 400 },
      { x: 1220, y: 320 },
      { x: 980, y: 620 },
      { x: 640, y: 320 },
      { x: 300, y: 520 },
      { x: 300, y: 880 }
    ],
    ramps: [
      { t: 0.15, length: 105, power: 265 },
      { t: 0.48, length: 105, power: 265 },
      { t: 0.82, length: 100, power: 255 }
    ],
    crateTs: [0.07, 0.22, 0.36, 0.54, 0.70, 0.89],
    hazards: [],
    props: [
      { type: "drainpipe", x: 1360, y: 780 },
      { type: "drainpipe", x: 660, y: 780 },
      { type: "bench", x: 1060, y: 160 },
      { type: "planter", x: 150, y: 260 },
      { type: "planter", x: 1980, y: 260 },
      { type: "bush", x: 1980, y: 1200 }
    ]
  },
  {
    id: "culdesac",
    index: 5,
    name: "Cul-de-Sac Championship",
    themeLabel: "Golden-Hour Finale",
    theme: "culdesac",
    desc: "Golden-hour street-and-curb championship with twin wooden ramps, sweeping drifts, and the biggest purse!",
    roadWidth: 176,
    laps: 3,
    rivals: 5,
    aiSkill: 1.0,
    unlockCost: 1300,
    purse: [1200, 750, 480, 280, 180, 120],
    points: [
      { x: 520, y: 1180 },
      { x: 1160, y: 1200 },
      { x: 1780, y: 1100 },
      { x: 1920, y: 740 },
      { x: 1740, y: 360 },
      { x: 1320, y: 260 },
      { x: 960, y: 480 },
      { x: 620, y: 280 },
      { x: 280, y: 480 },
      { x: 260, y: 880 }
    ],
    ramps: [
      { t: 0.11, length: 100, power: 265 },
      { t: 0.35, length: 100, power: 265 },
      { t: 0.64, length: 100, power: 265 },
      { t: 0.88, length: 100, power: 265 }
    ],
    crateTs: [0.06, 0.20, 0.32, 0.48, 0.60, 0.76, 0.92],
    hazards: [
      { type: "oil", t: 0.44, offset: 30, radius: 40 }
    ],
    props: [
      { type: "bush", x: 1400, y: 760 },
      { type: "bush", x: 680, y: 780 },
      { type: "hoop", x: 1060, y: 860 },
      { type: "planter", x: 140, y: 240 },
      { type: "bush", x: 2020, y: 240 },
      { type: "bush", x: 2020, y: 1220 },
      { type: "bench", x: 1060, y: 1360 }
    ]
  }
];

export function getCarById(id) {
  return CARS.find((c) => c.id === id) || CARS[0];
}

export function getTrackById(id) {
  return TRACKS.find((t) => t.id === id) || TRACKS[0];
}

export function getEffectiveCarPhys(carDef, carUpgrades = {}) {
  const eng = carUpgrades.engine || 0;
  const arm = carUpgrades.armor || 0;
  const tir = carUpgrades.tires || 0;
  const nit = carUpgrades.nitro || 0;
  return {
    ...carDef.phys,
    maxSpeed: carDef.phys.maxSpeed * (1 + eng * 0.045),
    accel: carDef.phys.accel * (1 + eng * 0.06),
    maxHp: Math.round(carDef.phys.maxHp * (1 + arm * 0.12)),
    turnRate: carDef.phys.turnRate * (1 + tir * 0.035),
    driftGrip: Math.min(0.975, carDef.phys.driftGrip + tir * 0.005),
    nitroCharge: carDef.phys.nitroCharge * (1 + nit * 0.10),
    nitroBoost: 1.38 + nit * 0.04,
  };
}

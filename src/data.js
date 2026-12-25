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
    phys: { maxSpeed: 430, accel: 370, turnRate: 3.05, driftGrip: 0.93, maxHp: 100, mass: 1.0, nitroCharge: 1.0, length: 44, width: 28 }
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
    phys: { maxSpeed: 425, accel: 345, turnRate: 2.72, driftGrip: 0.92, maxHp: 145, mass: 1.45, nitroCharge: 0.92, length: 48, width: 34 }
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
    phys: { maxSpeed: 450, accel: 400, turnRate: 3.45, driftGrip: 0.95, maxHp: 88, mass: 0.88, nitroCharge: 1.32, length: 45, width: 29 }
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
    phys: { maxSpeed: 444, accel: 365, turnRate: 2.82, driftGrip: 0.93, maxHp: 132, mass: 1.32, nitroCharge: 1.0, length: 49, width: 31 }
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
    phys: { maxSpeed: 478, accel: 415, turnRate: 3.22, driftGrip: 0.955, maxHp: 104, mass: 1.0, nitroCharge: 1.22, length: 46, width: 27 }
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
    phys: { maxSpeed: 492, accel: 455, turnRate: 3.32, driftGrip: 0.95, maxHp: 126, mass: 1.15, nitroCharge: 1.28, length: 46, width: 31 }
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

// 6 Expanded Miniature Circuits — closed Catmull-Rom spline control points in world coordinates (~4700 x 3200)
// Each lap is ~2.1x longer than the original layouts, with distinct circuit shapes.
export const WORLD_W = 4700;
export const WORLD_H = 3200;

export const TRACKS = [
  {
    id: "patio",
    index: 0,
    name: "Patio Hairpin",
    themeLabel: "Concrete Patio",
    theme: "patio",
    desc: "Sunlit concrete tiles, white chalk lines, garden-hose chicanes, orange cones, and plywood jumps.",
    roadWidth: 200,
    laps: 3,
    rivals: 3,
    aiSkill: 0.84,
    unlockCost: 0,
    purse: [300, 180, 110, 60],
    points: [
      { x: 847, y: 2573 }, { x: 2011, y: 2631 }, { x: 3175, y: 2592 }, { x: 3902, y: 2282 },
      { x: 4096, y: 1749 }, { x: 3854, y: 1215 }, { x: 3175, y: 973 }, { x: 2399, y: 1021 },
      { x: 1720, y: 924 }, { x: 1138, y: 1070 }, { x: 750, y: 1506 }, { x: 701, y: 2088 }
    ],
    ramps: [
      { t: 0.08, length: 100, power: 230 },
      { t: 0.36, length: 95, power: 225 },
      { t: 0.70, length: 95, power: 225 }
    ],
    crateTs: [0.05, 0.27, 0.50, 0.73, 0.90],
    hazards: [],
    props: [
      { type: "planter", x: 2350, y: 1800 },
      { type: "planter", x: 260, y: 420 },
      { type: "planter", x: 4440, y: 420 },
      { type: "hose", x: 3100, y: 1850 },
      { type: "hose", x: 1500, y: 1850 },
      { type: "bush", x: 4440, y: 2900 },
      { type: "bush", x: 260, y: 2900 },
      { type: "bench", x: 2350, y: 380 }
    ]
  },
  {
    id: "sandbox",
    index: 1,
    name: "Sandbox Scramble",
    themeLabel: "Backyard Dirt & Sand",
    theme: "sandbox",
    desc: "Loose dirt & sand sweepers, wooden plank bridges over puddle traps, and backyard toy props.",
    roadWidth: 206,
    laps: 3,
    rivals: 3,
    aiSkill: 0.88,
    unlockCost: 0,
    purse: [400, 240, 150, 80],
    points: [
      { x: 1103, y: 2517 }, { x: 2221, y: 2603 }, { x: 3339, y: 2474 }, { x: 3898, y: 1958 },
      { x: 3683, y: 1442 }, { x: 3898, y: 1055 }, { x: 3339, y: 754 }, { x: 2565, y: 883 },
      { x: 1963, y: 711 }, { x: 1189, y: 926 }, { x: 845, y: 1614 }, { x: 888, y: 2130 }
    ],
    ramps: [
      { t: 0.20, length: 110, power: 215, style: "bridge" },
      { t: 0.46, length: 110, power: 215, style: "bridge" },
      { t: 0.80, length: 110, power: 215, style: "bridge" }
    ],
    crateTs: [0.06, 0.28, 0.50, 0.68, 0.88],
    hazards: [
      { type: "puddle", t: 0.40, offset: -40, radius: 48 },
      { type: "puddle", t: 0.62, offset: 38, radius: 46 },
      { type: "puddle", t: 0.90, offset: 34, radius: 44 }
    ],
    props: [
      { type: "bucket", x: 1900, y: 1750 },
      { type: "bucket", x: 2900, y: 1750 },
      { type: "crateStack", x: 2400, y: 1800 },
      { type: "bush", x: 260, y: 360 },
      { type: "bush", x: 4440, y: 360 },
      { type: "bush", x: 4440, y: 2920 },
      { type: "planter", x: 260, y: 2900 }
    ]
  },
  {
    id: "driveway",
    index: 2,
    name: "Driveway Derby",
    themeLabel: "Asphalt & Speed Bumps",
    theme: "driveway",
    desc: "Fast charcoal asphalt, yellow-and-black speed-bump jumps, concrete curbs, and a right-side S-chicane.",
    roadWidth: 196,
    laps: 3,
    rivals: 4,
    aiSkill: 0.91,
    unlockCost: 350,
    purse: [520, 320, 200, 110, 70],
    points: [
      { x: 1060, y: 2546 }, { x: 2128, y: 2590 }, { x: 3196, y: 2572 }, { x: 3863, y: 2323 },
      { x: 3952, y: 1878 }, { x: 3596, y: 1611 }, { x: 3908, y: 1300 }, { x: 3730, y: 899 },
      { x: 3107, y: 721 }, { x: 2217, y: 766 }, { x: 1416, y: 721 }, { x: 882, y: 1077 },
      { x: 748, y: 1789 }, { x: 837, y: 2279 }
    ],
    ramps: [
      { t: 0.06, length: 70, power: 245, style: "speedbump" },
      { t: 0.16, length: 70, power: 245, style: "speedbump" },
      { t: 0.56, length: 70, power: 245, style: "speedbump" },
      { t: 0.66, length: 70, power: 245, style: "speedbump" }
    ],
    crateTs: [0.04, 0.24, 0.45, 0.64, 0.86],
    hazards: [],
    props: [
      { type: "hoop", x: 2300, y: 1700 },
      { type: "bush", x: 1600, y: 1650 },
      { type: "bush", x: 3000, y: 1700 },
      { type: "bush", x: 260, y: 340 },
      { type: "bush", x: 4440, y: 340 },
      { type: "planter", x: 4440, y: 2920 }
    ]
  },
  {
    id: "garage",
    index: 3,
    name: "Garage Gauntlet",
    themeLabel: "Concrete Shop Floor",
    theme: "garage",
    desc: "Slick shop concrete with rainbow oil-sheen patches, red toolbox barriers, switchbacks, and a tight floor-jack hairpin.",
    roadWidth: 190,
    laps: 3,
    rivals: 4,
    aiSkill: 0.94,
    unlockCost: 600,
    purse: [680, 420, 260, 150, 90],
    points: [
      { x: 1002, y: 2630 }, { x: 2118, y: 2677 }, { x: 3234, y: 2630 }, { x: 3978, y: 2305 },
      { x: 3885, y: 1840 }, { x: 3327, y: 1700 }, { x: 3745, y: 1282 }, { x: 3420, y: 863 },
      { x: 2769, y: 724 }, { x: 2304, y: 1096 }, { x: 1746, y: 770 }, { x: 1095, y: 910 },
      { x: 723, y: 1514 }, { x: 769, y: 2165 }
    ],
    ramps: [
      { t: 0.10, length: 95, power: 220 },
      { t: 0.52, length: 95, power: 220 },
      { t: 0.84, length: 95, power: 220 }
    ],
    crateTs: [0.05, 0.25, 0.44, 0.62, 0.86],
    hazards: [
      { type: "oil", t: 0.30, offset: 28, radius: 46 },
      { type: "oil", t: 0.47, offset: -26, radius: 46 },
      { type: "oil", t: 0.72, offset: 22, radius: 44 },
      { type: "oil", t: 0.92, offset: -20, radius: 42 }
    ],
    props: [
      { type: "floorjack", x: 2500, y: 1850 },
      { type: "toolbox", x: 1700, y: 1800 },
      { type: "toolbox", x: 260, y: 360 },
      { type: "toolbox", x: 4440, y: 2920 },
      { type: "crateStack", x: 4440, y: 340 }
    ]
  },
  {
    id: "deck",
    index: 4,
    name: "Deck & Drain",
    themeLabel: "Cedar Deck & Yard",
    theme: "deck",
    desc: "Warm cedar back-deck planks, corrugated drain pipe obstacles, a pinched deck-bridge waist, and big wooden jumps over the lawn.",
    roadWidth: 190,
    laps: 3,
    rivals: 4,
    aiSkill: 0.97,
    unlockCost: 900,
    purse: [860, 520, 340, 200, 120],
    points: [
      { x: 958, y: 2660 }, { x: 2110, y: 2708 }, { x: 3262, y: 2679 }, { x: 3982, y: 2372 },
      { x: 4126, y: 1796 }, { x: 3838, y: 1220 }, { x: 3262, y: 980 }, { x: 2878, y: 1364 },
      { x: 2398, y: 1460 }, { x: 2014, y: 1076 }, { x: 1438, y: 884 }, { x: 862, y: 1124 },
      { x: 622, y: 1796 }, { x: 718, y: 2324 }
    ],
    ramps: [
      { t: 0.08, length: 110, power: 265 },
      { t: 0.40, length: 110, power: 265, style: "bridge" },
      { t: 0.60, length: 110, power: 265, style: "bridge" },
      { t: 0.86, length: 105, power: 255 }
    ],
    crateTs: [0.04, 0.24, 0.46, 0.66, 0.88],
    hazards: [],
    props: [
      { type: "drainpipe", x: 3200, y: 1950 },
      { type: "drainpipe", x: 1500, y: 1950 },
      { type: "bench", x: 2350, y: 380 },
      { type: "planter", x: 260, y: 360 },
      { type: "planter", x: 4440, y: 360 },
      { type: "bush", x: 4440, y: 2920 }
    ]
  },
  {
    id: "culdesac",
    index: 5,
    name: "Cul-de-Sac Championship",
    themeLabel: "Golden-Hour Finale",
    theme: "culdesac",
    desc: "Golden-hour street-and-curb championship with a round cul-de-sac bulb, sweeping drifts, wooden ramps, and the biggest purse!",
    roadWidth: 198,
    laps: 3,
    rivals: 5,
    aiSkill: 1.0,
    unlockCost: 1300,
    purse: [1200, 750, 480, 280, 180, 120],
    points: [
      { x: 1074, y: 2580 }, { x: 2130, y: 2633 }, { x: 3186, y: 2598 }, { x: 3802, y: 2360 },
      { x: 4022, y: 1920 }, { x: 3890, y: 1480 }, { x: 4154, y: 1128 }, { x: 3934, y: 776 },
      { x: 3494, y: 732 }, { x: 3318, y: 1084 }, { x: 2834, y: 1216 }, { x: 2306, y: 864 },
      { x: 1602, y: 776 }, { x: 986, y: 1084 }, { x: 766, y: 1788 }, { x: 854, y: 2272 }
    ],
    ramps: [
      { t: 0.06, length: 105, power: 265 },
      { t: 0.30, length: 105, power: 265 },
      { t: 0.62, length: 105, power: 265 },
      { t: 0.86, length: 105, power: 265 }
    ],
    crateTs: [0.04, 0.22, 0.40, 0.58, 0.80],
    hazards: [
      { type: "oil", t: 0.50, offset: 32, radius: 42 }
    ],
    props: [
      { type: "bush", x: 3100, y: 1850 },
      { type: "bush", x: 1600, y: 1850 },
      { type: "hoop", x: 2350, y: 1900 },
      { type: "planter", x: 260, y: 340 },
      { type: "bush", x: 4440, y: 340 },
      { type: "bush", x: 4440, y: 2920 },
      { type: "bench", x: 2350, y: 2980 }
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

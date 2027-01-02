// Overdrive — Cars, Weapons, Upgrades, and 10 Sunlit Miniature RC Tracks

export const UPGRADE_MAX_TIER = 3;
export const UPGRADE_TIER_COSTS = [350, 750, 1350]; // cost to reach Tier 1 / 2 / 3

export const UPGRADE_DEFS = [
  { key: "engine", name: "ENGINE", full: "Brushless Engine", icon: "🏎️", desc: "+4.5% Top Speed & +5% Accel per tier", per: { speed: 4.5, accel: 5 } },
  { key: "tires",  name: "TIRES",  full: "Grip Drift Tires", icon: "🛞", desc: "+5% Grip, +4% Cornering, +10% Rough Traction", per: { grip: 5, corner: 4, rough: 10 } },
  { key: "nitro",  name: "NITRO",  full: "LiPo Nitro Pack",  icon: "⚡", desc: "+9% Nitro Recharge & +6% Boost Thrust", per: { recharge: 9, thrust: 6 } },
  { key: "armor",  name: "ARMOR",  full: "Roll-Cage Armor",  icon: "🛡️", desc: "+12% Durability & Hit/Knockback Resistance", per: { hp: 12, resist: 12 } },
];

// 8 Paint Finishes — unlocked globally once bought, equipped per car.
export const PAINTS = [
  { id: "stock",           name: "Stock Factory",  cost: 0,    color: null,      roughness: null, metalness: null },
  { id: "matte_carbon",    name: "Matte Carbon",   cost: 400,  color: "#22262d", roughness: 0.78, metalness: 0.25 },
  { id: "sunset_orange",   name: "Sunset Orange",  cost: 450,  color: "#ff5a1f", roughness: 0.2,  metalness: 0.55 },
  { id: "electric_cyan",   name: "Electric Cyan",  cost: 450,  color: "#00d4ff", roughness: 0.18, metalness: 0.55 },
  { id: "racing_crimson",  name: "Racing Crimson", cost: 500,  color: "#d91e36", roughness: 0.14, metalness: 0.38, clearcoat: 1.0 },
  { id: "emerald_metallic",name: "Emerald Metallic",cost: 550, color: "#10b981", roughness: 0.2,  metalness: 0.7,  clearcoat: 0.8 },
  { id: "pearl_white",     name: "Pearl White",    cost: 600,  color: "#f4f7fb", roughness: 0.16, metalness: 0.3,  clearcoat: 1.0 },
  { id: "gold_24k",        name: "24K Gold",       cost: 1200, color: "#f5b82e", roughness: 0.22, metalness: 0.85 },
];

// 4 Livery / Stripe styles — unlocked globally once bought, equipped per car.
export const LIVERIES = [
  { id: "stock",        name: "Clean Body",           short: "CLEAN",       cost: 0 },
  { id: "twin_stripes", name: "Twin Racing Stripes",  short: "STRIPES",     cost: 300 },
  { id: "checkered",    name: "Checkered Side Accent",short: "CHECKERS",    cost: 450 },
  { id: "carbon_hood",  name: "Pro Carbon Hood",      short: "CARBON HOOD", cost: 650 },
];

export function getPaintById(id) { return PAINTS.find((p) => p.id === id) || PAINTS[0]; }
export function getLiveryById(id) { return LIVERIES.find((l) => l.id === id) || LIVERIES[0]; }

// 5 Premium Pro Car Skins — $1.99 each (non-consumable IAP), unlocked globally & equippable on any unlocked car.
export const PREMIUM_SKINS = [
  {
    id: "chrome_thunder",
    productId: "skin_chrome_thunder",
    name: "Chrome Thunder",
    short: "CHROME",
    desc: "Mirror-chrome body with electric cyan lightning bolts.",
    fallbackPrice: "$1.99",
    color: "#e2e8f0",
    accent: "#00e5ff",
    secondary: "#0284c7",
    roughness: 0.16,
    metalness: 0.50,
    clearcoat: 1.0,
    liveryMode: 4,
    swatchGradient: "linear-gradient(135deg, #f8fafc 0%, #94a3b8 42%, #00e5ff 55%, #0284c7 100%)",
  },
  {
    id: "inferno_flame",
    productId: "skin_inferno_flame",
    name: "Inferno Flame",
    short: "INFERNO",
    desc: "Deep gloss obsidian with blazing hot-rod flames.",
    fallbackPrice: "$1.99",
    color: "#18181b",
    accent: "#ff5a00",
    secondary: "#facc15",
    roughness: 0.14,
    metalness: 0.55,
    clearcoat: 1.0,
    liveryMode: 5,
    swatchGradient: "linear-gradient(135deg, #18181b 0%, #27272a 40%, #ff5a00 68%, #facc15 100%)",
  },
  {
    id: "hazard_camo",
    productId: "skin_hazard_camo",
    name: "Hazard Digital Camo",
    short: "HAZARD",
    desc: "Tactical olive-slate with digital camo & caution stripes.",
    fallbackPrice: "$1.99",
    color: "#2f3b2c",
    accent: "#f59e0b",
    secondary: "#18181b",
    roughness: 0.62,
    metalness: 0.25,
    clearcoat: 0.0,
    liveryMode: 6,
    swatchGradient: "linear-gradient(135deg, #2f3b2c 0%, #4b5563 45%, #f59e0b 62%, #18181b 100%)",
  },
  {
    id: "cyber_pulse",
    productId: "skin_cyber_pulse",
    name: "Cyber Pulse",
    short: "CYBER",
    desc: "Iridescent midnight violet with neon magenta circuit stripes.",
    fallbackPrice: "$1.99",
    color: "#2e1065",
    accent: "#ec4899",
    secondary: "#38bdf8",
    roughness: 0.18,
    metalness: 0.48,
    clearcoat: 1.0,
    liveryMode: 7,
    swatchGradient: "linear-gradient(135deg, #1e1b4b 0%, #4c1d95 42%, #ec4899 72%, #38bdf8 100%)",
  },
  {
    id: "royal_gold",
    productId: "skin_royal_gold",
    name: "Royal Gold Apex",
    short: "ROYAL GOLD",
    desc: "Championship royal blue metallic with 24K gold chevrons.",
    fallbackPrice: "$1.99",
    color: "#1d4ed8",
    accent: "#fbbf24",
    secondary: "#fef08a",
    roughness: 0.18,
    metalness: 0.50,
    clearcoat: 1.0,
    liveryMode: 8,
    swatchGradient: "linear-gradient(135deg, #1e3a8a 0%, #1d4ed8 48%, #f59e0b 75%, #fef08a 100%)",
  },
];

export function getPremiumSkinById(id) {
  return PREMIUM_SKINS.find((s) => s.id === id) || null;
}

export function getPremiumSkinByProductId(productId) {
  return PREMIUM_SKINS.find((s) => s.productId === productId) || null;
}

// Unified In-App Purchase product catalog (identical IDs across Google Play & App Store Connect)
export const IAP_PRODUCTS = [
  {
    id: "remove_ads",
    kind: "non_consumable",
    category: "featured",
    title: "Remove Ads",
    subtitle: "No more interstitial ads — race nonstop.",
    fallbackPrice: "$6.99",
    badge: "POPULAR",
    icon: "🚫",
  },
  {
    id: "unlock_all_pack",
    kind: "non_consumable",
    category: "featured",
    title: "Unlock All Cars & Tracks",
    subtitle: "Instant access to all 10 RC rigs & all 10 circuits.",
    fallbackPrice: "$2.99",
    badge: "ALL ACCESS",
    icon: "🔓",
  },
  {
    id: "cash_pack_small",
    kind: "consumable",
    category: "cash",
    title: "$2,500 Cash",
    subtitle: "Starter boost for upgrades & paint.",
    fallbackPrice: "$0.99",
    cashAmount: 2500,
    badge: "",
    icon: "💵",
  },
  {
    id: "cash_pack_medium",
    kind: "consumable",
    category: "cash",
    title: "$6,000 Cash",
    subtitle: "Unlock pro rigs & Tier 3 upgrades faster.",
    fallbackPrice: "$1.99",
    cashAmount: 6000,
    badge: "+20% VALUE",
    icon: "💰",
  },
  {
    id: "cash_pack_large",
    kind: "consumable",
    category: "cash",
    title: "$18,000 Cash",
    subtitle: "Build and max out your dream RC fleet.",
    fallbackPrice: "$4.99",
    cashAmount: 18000,
    badge: "BEST VALUE",
    icon: "🏆",
  },
  ...PREMIUM_SKINS.map((s) => ({
    id: s.productId,
    kind: "non_consumable",
    category: "skin",
    skinId: s.id,
    title: s.name,
    subtitle: s.desc,
    fallbackPrice: s.fallbackPrice,
    badge: "PRO SKIN",
    icon: "🎨",
  })),
];

export function getIapProductById(id) {
  return IAP_PRODUCTS.find((p) => p.id === id) || null;
}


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
    cost: 950,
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
    cost: 1350,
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
    cost: 1850,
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
    cost: 2400,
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
    cost: 3100,
    maxCharges: 1,
    primary: "#7c3aed",
    secondary: "#eab308",
    accent: "#1e1b4b",
    rim: "#eab308",
    stats: { speed: 96, accel: 98, handling: 92, armor: 88, nitro: 96 },
    phys: { maxSpeed: 492, accel: 455, turnRate: 3.32, driftGrip: 0.95, maxHp: 126, mass: 1.15, nitroCharge: 1.28, length: 46, width: 31 }
  },
  {
    id: "viper",
    name: "Viper",
    role: "Lime Carbon Touring Coupe",
    tagline: "Low-slung lime & carbon touring coupe: highest top speed and sharp drift control.",
    bodyType: "viper",
    cost: 4750,
    maxCharges: 1,
    primary: "#84cc16",
    secondary: "#1f242b",
    accent: "#d9f99d",
    rim: "#a3e635",
    stats: { speed: 98, accel: 88, handling: 90, armor: 70, nitro: 88 },
    phys: { maxSpeed: 505, accel: 425, turnRate: 3.18, driftGrip: 0.958, maxHp: 100, mass: 0.96, nitroCharge: 1.2, length: 47, width: 27 }
  },
  {
    id: "kodiak",
    name: "Kodiak",
    role: "Desert Trophy Truck",
    tagline: "Lifted burnt-orange rammer that shrugs off rough & slick patches and hits hard.",
    bodyType: "kodiak",
    cost: 3900,
    maxCharges: 1,
    primary: "#ea580c",
    secondary: "#1c1c1f",
    accent: "#fdba74",
    rim: "#292524",
    stats: { speed: 84, accel: 80, handling: 74, armor: 98, nitro: 76 },
    phys: { maxSpeed: 462, accel: 385, turnRate: 2.80, driftGrip: 0.935, maxHp: 156, mass: 1.55, nitroCharge: 0.98, length: 50, width: 35 }
  },
  {
    id: "hornet",
    name: "Hornet",
    role: "Open-Wheel Formula Buggy",
    tagline: "Cobalt & gold open-wheeler: lightning launch and the tightest cornering radius.",
    bodyType: "hornet",
    cost: 5600,
    maxCharges: 1,
    primary: "#1d4ed8",
    secondary: "#facc15",
    accent: "#fde047",
    rim: "#facc15",
    stats: { speed: 90, accel: 99, handling: 99, armor: 66, nitro: 90 },
    phys: { maxSpeed: 484, accel: 480, turnRate: 3.48, driftGrip: 0.95, maxHp: 92, mass: 0.84, nitroCharge: 1.24, length: 48, width: 32 }
  },
  {
    id: "phantom",
    name: "Phantom",
    role: "Twin-Fin Prototype",
    tagline: "Pearl-white & crimson pro all-rounder with the fastest nitro recharge in the field.",
    bodyType: "phantom",
    cost: 6800,
    maxCharges: 1,
    primary: "#f1f5f9",
    secondary: "#be123c",
    accent: "#fb7185",
    rim: "#e11d48",
    stats: { speed: 95, accel: 94, handling: 93, armor: 86, nitro: 100 },
    phys: { maxSpeed: 496, accel: 445, turnRate: 3.26, driftGrip: 0.952, maxHp: 122, mass: 1.05, nitroCharge: 1.5, length: 48, width: 29 }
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

// 10 Expanded Miniature Circuits — closed Catmull-Rom spline control points in world coordinates (~4700 x 3200)
// Each lap is ~2.1x longer than the original layouts, with distinct circuit shapes.
export const WORLD_W = 4700;
export const WORLD_H = 3200;

// Global AI difficulty scale (~+15% pace across all 10 tracks; see _readAIControls in game.js).
export const AI_DIFFICULTY = 1.15;

export const TRACKS = [
  {
    id: "patio",
    difficulty: "AMATEUR",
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
    purse: [220, 155, 110, 80, 65, 50, 35, 30, 25, 20],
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
    difficulty: "AMATEUR",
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
    purse: [230, 165, 115, 85, 70, 50, 35, 30, 25, 20],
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
    difficulty: "CLUB",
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
    purse: [240, 170, 120, 90, 70, 55, 40, 35, 30, 20],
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
    difficulty: "CLUB",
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
    purse: [255, 180, 125, 90, 75, 55, 40, 35, 30, 25],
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
    difficulty: "CLUB",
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
    purse: [265, 185, 130, 95, 80, 60, 40, 35, 30, 25],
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
    difficulty: "CLUB",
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
    purse: [275, 195, 140, 100, 80, 60, 45, 40, 30, 25],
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
  },
  {
    id: "greenhouse",
    index: 6,
    name: "Greenhouse Switchback",
    themeLabel: "Terracotta Brick & Potting Bench",
    theme: "greenhouse",
    difficulty: "PRO",
    desc: "Warm terracotta brick circuit past the potting bench, with tight double hairpins and wet-slate slick corners.",
    roadWidth: 176,
    laps: 3,
    rivals: 9,
    aiSkill: 1.0,
    aiPace: 1.03,
    unlockCost: 1700,
    purse: [295, 210, 150, 110, 90, 70, 45, 40, 35, 25],
    points: [
      { x: 1127, y: 2552 }, { x: 2124, y: 2579 }, { x: 3075, y: 2552 }, { x: 3627, y: 2352 }, { x: 3809, y: 2044 }, { x: 3573, y: 1845 }, { x: 3174, y: 1881 }, { x: 2993, y: 1664 }, { x: 3319, y: 1464 }, { x: 3736, y: 1428 }, { x: 3845, y: 1138 }, { x: 3573, y: 903 }, { x: 3029, y: 848 }, { x: 2667, y: 1120 }, { x: 2259, y: 867 }, { x: 1852, y: 1120 }, { x: 1444, y: 885 }, { x: 1000, y: 1102 }, { x: 837, y: 1573 }, { x: 1000, y: 2026 }, { x: 910, y: 2352 }
    ],
    ramps: [
      { t: 0.05, length: 100, power: 260 },
      { t: 0.36, length: 95, power: 255 },
      { t: 0.62, length: 95, power: 255 },
      { t: 0.86, length: 100, power: 260 }
    ],
    crateTs: [0.04, 0.20, 0.37, 0.54, 0.71, 0.88],
    hazards: [
      { type: "slick", t: 0.27, offset: 18, radius: 50 },
      { type: "slick", t: 0.33, offset: -20, radius: 50 },
      { type: "slick", t: 0.45, offset: 16, radius: 48 },
      { type: "slick", t: 0.70, offset: -18, radius: 46 }
    ],
    props: [
      { type: "greenhouse", x: 2250, y: 1850 },
      { type: "terracottaPot", x: 1560, y: 2330 },
      { type: "wateringCan", x: 2560, y: 2360 },
      { type: "shrub", x: 2980, y: 2350 },
      { type: "terracottaPot", x: 1700, y: 1700 },
      { type: "terracottaPot", x: 2800, y: 1750 },
      { type: "wateringCan", x: 2050, y: 2150 },
      { type: "hose", x: 2650, y: 2150 },
      { type: "shrub", x: 1500, y: 2150 },
      { type: "shrub", x: 3100, y: 2150 },
      { type: "bench", x: 2350, y: 380 },
      { type: "terracottaPot", x: 4440, y: 2920 },
      { type: "shrub", x: 260, y: 2920 }
    ]
  },
  {
    id: "poolside",
    index: 7,
    name: "Poolside Chicane",
    themeLabel: "Travertine Pool Deck",
    theme: "poolside",
    difficulty: "PRO",
    desc: "Sunlit travertine pool-deck speedway with fast S-chicanes, turquoise water-edge borders, and double jump ramps.",
    roadWidth: 172,
    laps: 3,
    rivals: 9,
    aiSkill: 1.0,
    aiPace: 1.05,
    unlockCost: 2200,
    purse: [310, 215, 155, 110, 90, 70, 50, 40, 35, 30],
    points: [
      { x: 1072, y: 2590 }, { x: 2019, y: 2609 }, { x: 2871, y: 2590 }, { x: 3249, y: 2400 }, { x: 3107, y: 2154 }, { x: 3439, y: 1984 }, { x: 3817, y: 2041 }, { x: 3969, y: 1757 }, { x: 3817, y: 1473 }, { x: 3439, y: 1511 }, { x: 3249, y: 1265 }, { x: 3533, y: 1037 }, { x: 3817, y: 905 }, { x: 3439, y: 753 }, { x: 2776, y: 810 }, { x: 2303, y: 1037 }, { x: 1829, y: 791 }, { x: 1261, y: 848 }, { x: 883, y: 1132 }, { x: 788, y: 1605 }, { x: 940, y: 2079 }, { x: 845, y: 2400 }
    ],
    ramps: [
      { t: 0.07, length: 100, power: 265 },
      { t: 0.13, length: 100, power: 265 },
      { t: 0.50, length: 95, power: 255 },
      { t: 0.80, length: 100, power: 260 },
      { t: 0.86, length: 100, power: 260 }
    ],
    crateTs: [0.03, 0.21, 0.38, 0.55, 0.72, 0.90],
    hazards: [
      { type: "slick", t: 0.30, offset: -22, radius: 48 },
      { type: "slick", t: 0.42, offset: 22, radius: 48 },
      { type: "gravel", t: 0.64, offset: 40, radius: 44 },
      { type: "slick", t: 0.74, offset: -18, radius: 46 }
    ],
    props: [
      { type: "pool", x: 2300, y: 1800 },
      { type: "umbrella", x: 1700, y: 1650 },
      { type: "umbrella", x: 1560, y: 2330 },
      { type: "lounger", x: 2560, y: 2360 },
      { type: "poolRing", x: 2980, y: 2370 },
      { type: "umbrella", x: 2950, y: 1650 },
      { type: "lounger", x: 1850, y: 2050 },
      { type: "lounger", x: 2800, y: 2050 },
      { type: "poolRing", x: 2300, y: 2200 },
      { type: "beachBall", x: 2100, y: 1450 },
      { type: "beachBall", x: 2600, y: 2300 },
      { type: "bush", x: 260, y: 2920 },
      { type: "bush", x: 4440, y: 2920 }
    ]
  },
  {
    id: "workshop",
    index: 8,
    name: "Workshop Overpass",
    themeLabel: "Workbench & Loft Planks",
    theme: "workshop",
    difficulty: "PRO",
    desc: "Warm woodgrain workbench circuit with sawdust drift zones, tight C-clamp chicanes, and narrow plank straightaways.",
    roadWidth: 168,
    laps: 3,
    rivals: 9,
    aiSkill: 1.0,
    aiPace: 1.06,
    unlockCost: 2800,
    purse: [320, 225, 160, 115, 95, 70, 50, 45, 35, 30],
    points: [
      { x: 1014, y: 2650 }, { x: 2103, y: 2670 }, { x: 3092, y: 2650 }, { x: 3686, y: 2472 }, { x: 3884, y: 2136 }, { x: 3548, y: 1957 }, { x: 3865, y: 1740 }, { x: 3548, y: 1522 }, { x: 3884, y: 1304 }, { x: 3686, y: 1007 }, { x: 3191, y: 868 }, { x: 2795, y: 1126 }, { x: 2399, y: 868 }, { x: 2004, y: 1126 }, { x: 1608, y: 888 }, { x: 1113, y: 809 }, { x: 776, y: 1106 }, { x: 915, y: 1502 }, { x: 697, y: 1898 }, { x: 855, y: 2294 }, { x: 776, y: 2512 }
    ],
    ramps: [
      { t: 0.06, length: 105, power: 260 },
      { t: 0.30, length: 95, power: 255 },
      { t: 0.58, length: 105, power: 260 },
      { t: 0.84, length: 95, power: 255 }
    ],
    crateTs: [0.04, 0.19, 0.36, 0.52, 0.69, 0.87],
    hazards: [
      { type: "sawdust", t: 0.24, offset: 0, radius: 56 },
      { type: "sawdust", t: 0.40, offset: -14, radius: 52 },
      { type: "sawdust", t: 0.66, offset: 14, radius: 54 },
      { type: "sawdust", t: 0.78, offset: 0, radius: 52 }
    ],
    props: [
      { type: "toolbox", x: 2300, y: 1800 },
      { type: "paintCans", x: 1560, y: 2360 },
      { type: "cClamp", x: 2560, y: 2380 },
      { type: "woodBlocks", x: 2980, y: 2380 },
      { type: "paintCans", x: 1750, y: 1700 },
      { type: "paintCans", x: 2900, y: 1700 },
      { type: "woodBlocks", x: 2000, y: 2150 },
      { type: "woodBlocks", x: 2700, y: 2150 },
      { type: "cClamp", x: 1500, y: 2050 },
      { type: "cClamp", x: 3150, y: 2050 },
      { type: "crateStack", x: 4440, y: 340 },
      { type: "toolbox", x: 260, y: 2920 }
    ]
  },
  {
    id: "hillside",
    index: 9,
    name: "Hillside Grand Prix",
    themeLabel: "Terraced Stone & Backyard",
    theme: "hillside",
    difficulty: "MASTER",
    desc: "The longest, twistiest terraced stone-wall endurance circuit: rapid ramp chains, blind apexes, and split-width hairpins.",
    roadWidth: 166,
    laps: 3,
    rivals: 9,
    aiSkill: 1.0,
    aiPace: 1.08,
    unlockCost: 3500,
    purse: [340, 240, 170, 125, 100, 80, 55, 45, 40, 30],
    points: [
      { x: 1107, y: 2558 }, { x: 1948, y: 2594 }, { x: 2752, y: 2558 }, { x: 3199, y: 2380 }, { x: 3021, y: 2147 }, { x: 3378, y: 2004 }, { x: 3790, y: 2058 }, { x: 3933, y: 1772 }, { x: 3700, y: 1557 }, { x: 3325, y: 1611 }, { x: 3164, y: 1396 }, { x: 3468, y: 1199 }, { x: 3807, y: 1128 }, { x: 3736, y: 877 }, { x: 3289, y: 806 }, { x: 2931, y: 1038 }, { x: 2574, y: 824 }, { x: 2180, y: 1038 }, { x: 1822, y: 824 }, { x: 1411, y: 877 }, { x: 1054, y: 1074 }, { x: 1179, y: 1396 }, { x: 893, y: 1646 }, { x: 1107, y: 1932 }, { x: 875, y: 2201 }, { x: 928, y: 2433 }
    ],
    ramps: [
      { t: 0.05, length: 95, power: 265 },
      { t: 0.10, length: 95, power: 265 },
      { t: 0.15, length: 95, power: 265 },
      { t: 0.44, length: 95, power: 260 },
      { t: 0.49, length: 95, power: 260 },
      { t: 0.76, length: 95, power: 260 },
      { t: 0.81, length: 95, power: 260 }
    ],
    crateTs: [0.03, 0.20, 0.35, 0.52, 0.68, 0.86],
    hazards: [
      { type: "gravel", t: 0.26, offset: 36, radius: 46 },
      { type: "gravel", t: 0.38, offset: -36, radius: 46 },
      { type: "gravel", t: 0.57, offset: 34, radius: 44 },
      { type: "slick", t: 0.70, offset: -12, radius: 44 },
      { type: "gravel", t: 0.90, offset: -34, radius: 44 }
    ],
    props: [
      { type: "stoneWall", x: 2350, y: 1700 },
      { type: "lantern", x: 1800, y: 1650 },
      { type: "lantern", x: 1560, y: 2330 },
      { type: "pine", x: 2560, y: 2330 },
      { type: "flag", x: 2980, y: 2330 },
      { type: "lantern", x: 2900, y: 1650 },
      { type: "pine", x: 1600, y: 2050 },
      { type: "pine", x: 3050, y: 1880 },
      { type: "pine", x: 2350, y: 2200 },
      { type: "champArch", x: 2350, y: 2900 },
      { type: "flag", x: 2050, y: 2900 },
      { type: "flag", x: 2650, y: 2900 },
      { type: "stoneWall", x: 4440, y: 360 }
    ]
  }
];

// Single-race placement payouts are balanced (see TRACKS[].purse) so Championship
// Cup bonus purses feel like a real reward.

// Championship points awarded per race finish, 1st through 10th.
export const POINTS_TABLE = [15, 12, 10, 8, 6, 5, 4, 3, 2, 1];

// 3 Championship Cups. bonus = coins for 1st / 2nd / 3rd in the final Cup standings.
export const CUPS = [
  {
    id: "backyard",
    name: "Backyard Cup",
    tier: "AMATEUR",
    tracks: ["patio", "sandbox", "driveway"],
    bonus: [750, 450, 250],
  },
  {
    id: "neighborhood",
    name: "Neighborhood Cup",
    tier: "CLUB",
    tracks: ["garage", "deck", "culdesac"],
    bonus: [1400, 850, 450],
  },
  {
    id: "pro_circuit",
    name: "Pro Circuit Cup",
    tier: "PRO / MASTER",
    tracks: ["greenhouse", "poolside", "workshop", "hillside"],
    bonus: [2800, 1650, 950],
  },
];

export function getCupById(id) {
  return CUPS.find((c) => c.id === id) || CUPS[0];
}

// Trophy tier for a finishing place: 1st gold, 2nd silver, 3rd bronze, else null.
export function trophyForPlace(place) {
  return place === 1 ? "gold" : place === 2 ? "silver" : place === 3 ? "bronze" : null;
}

export const TROPHY_RANK = { gold: 3, silver: 2, bronze: 1 };

export function getCarById(id) {
  return CARS.find((c) => c.id === id) || CARS[0];
}

export function getTrackById(id) {
  return TRACKS.find((t) => t.id === id) || TRACKS[0];
}

// Player-only upgraded physics. AI cars always spawn with stock base stats,
// so Garage upgrades give the player a real, earned edge.
export function getUpgradedCarStats(carDef, upgrades = {}) {
  const clampTier = (v) => Math.max(0, Math.min(UPGRADE_MAX_TIER, Math.floor(Number(v) || 0)));
  const eng = clampTier(upgrades.engine);
  const arm = clampTier(upgrades.armor);
  const tir = clampTier(upgrades.tires);
  const nit = clampTier(upgrades.nitro);
  const baseBoost = carDef.phys.nitroBoost || 1.38;
  return {
    ...carDef.phys,
    maxSpeed: carDef.phys.maxSpeed * (1 + eng * 0.045),
    accel: carDef.phys.accel * (1 + eng * 0.05),
    turnRate: carDef.phys.turnRate * (1 + tir * 0.04),
    gripBonus: tir * 0.05,          // +5% lateral grip / recovery per tier
    roughTraction: tir * 0.10,      // +10% rough/hazard surface traction per tier
    nitroCharge: carDef.phys.nitroCharge * (1 + nit * 0.09),
    nitroBoost: 1 + (baseBoost - 1) * (1 + nit * 0.06), // +6% boost thrust per tier
    maxHp: Math.round(carDef.phys.maxHp * (1 + arm * 0.12)),
    hitResist: Math.min(0.6, arm * 0.12), // reduced hit slowdown & knockback
    tiers: { engine: eng, tires: tir, nitro: nit, armor: arm },
  };
}

// Back-compat alias
export const getEffectiveCarPhys = getUpgradedCarStats;

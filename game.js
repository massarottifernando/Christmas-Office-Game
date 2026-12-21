// ============================================================================
// 1. FIREBASE CONFIGURATION
// ============================================================================
const firebaseConfig = {
  apiKey: "AIzaSyCG-uGoyk0IDbB52m-y2DuqDA32QF8qLTQ",
  authDomain: "operation-ixp-saves-christmas.firebaseapp.com",
  databaseURL: "https://operation-ixp-saves-christmas-default-rtdb.firebaseio.com",
  projectId: "operation-ixp-saves-christmas",
  storageBucket: "operation-ixp-saves-christmas.firebasestorage.app",
  messagingSenderId: "578681014094",
  appId: "1:578681014094:web:7ef2fb4f43d67a21fe801f",
  measurementId: "G-Q70WDG9YR7"
};

const GM_PASSWORD = "natal2026";

let db = null;
let isFirebaseReady = false;
let gmAuthenticated = false;

try {
  if (firebaseConfig.apiKey && !firebaseConfig.apiKey.includes("COLE_SUA") && typeof firebase !== "undefined") {
    firebase.initializeApp(firebaseConfig);
    db = firebase.database();
    isFirebaseReady = true;
  }
} catch (err) {
  console.warn("Firebase not configured. Running in Local Test Mode.", err);
}

// ============================================================================
// 2. WORLD DIMENSIONS (2558x1600 PSD), CHARACTER PRESETS & SHARED STATE
// ============================================================================
const WORLD_W = 2558;
const WORLD_H = 1600;

const LOBBY_SPAWN = { x: 1334, y: 760 };

const CHARACTER_PRESETS = {
  alex:    { baseFace: "#f3c6a5", hairStyle: "short", defaultHair: "#1c1917", eyeColor: "#0f172a" },
  maya:    { baseFace: "#dfa278", hairStyle: "long",  defaultHair: "#451a03", eyeColor: "#0f172a" },
  sam:     { baseFace: "#844e32", hairStyle: "afro",  defaultHair: "#1c1917", eyeColor: "#0f172a" },
  leo:     { baseFace: "#fde2d2", hairStyle: "quiff", defaultHair: "#b45309", eyeColor: "#1d4ed8" },
  chloe:   { baseFace: "#b97a52", hairStyle: "bun",   defaultHair: "#1c1917", eyeColor: "#0f172a" },
  snowbot: { baseFace: "#e2e8f0", hairStyle: "bot",   defaultHair: "#38bdf8", eyeColor: "#0284c7" }
};

const HAIR_COLORS = ["#1c1917", "#451a03", "#b45309", "#eab308", "#dc2626", "#6366f1"];
const SWEATER_COLORS = ["#dc2626", "#2563eb", "#16a34a", "#d97706", "#9333ea", "#db2777", "#0891b2", "#334155"];

const FUEL_CANDIDATES = ["RED", "BLUE", "GREEN", "GOLD"];
function generateDynamicClues() {
  return {
    safeCode: String(Math.floor(100 + Math.random() * 900)),
    fuelColor: FUEL_CANDIDATES[Math.floor(Math.random() * FUEL_CANDIDATES.length)]
  };
}

const myId = "p_" + Math.random().toString(36).substring(2, 9);
let myPlayer = {
  id: myId,
  name: "Intern",
  preset: "alex",
  hairColor: HAIR_COLORS[0],
  outfit: "sweater",
  color: SWEATER_COLORS[0],
  hat: "santa",
  x: LOBBY_SPAWN.x,
  y: LOBBY_SPAWN.y,
  dir: "down",
  moving: false,
  chat: "",
  chatTime: 0,
  tasksCompleted: 0,
  totalTasksCount: 15
};

let remotePlayers = {};
let lastHandledResetAt = 0;

function createDefaultHallDoorsState() {
  return {
    hall_door_north: false,
    hall_door_south: false
  };
}

const initialClues = generateDynamicClues();

let roomState = {
  started: false,
  endTime: 0,
  totalGoal: 22,
  completedCount: 0,
  resetAt: 0,
  coopSolved: { fridge: false, servers: false },
  cipherSolved: false,
  lettersPrepared: false,
  gmUnlockedDoors: createDefaultHallDoorsState(),
  escape: {
    safeCode: initialClues.safeCode,
    fuelColor: initialClues.fuelColor,
    wiresRevealed: false,
    safeOpened: false,
    goldenKeyCollected: false,
    mainframeUnlocked: false,
    scannerRevealed: false,
    fuelRestored: false,
    sleighLaunched: false
  },
  lastToast: ""
};

// ============================================================================
// 2B. NEW COSTUME, LETTER & LOCKER DOOR SPRITES (assets/)
// ============================================================================
const NEW_TASK_SPRITES = {
  costumes: {
    santa: {
      hat: "assets/Hat_noel.png",
      shirt: "assets/Coat_noel.png",
      pants: "assets/Pants_noel.png",
      shoes: "assets/Shoes_noel.png"
    },
    elf: {
      hat: "assets/Hat_doende.png",
      shirt: "assets/Coat_doende.png",
      pants: "assets/Pants_doende.png",
      shoes: "assets/Shoes_doende.png"
    },
    reindeer: {
      hat: "assets/Hat_rena.png",
      shirt: "assets/Coat_rena.png",
      pants: "assets/Pants_rena.png",
      shoes: "assets/Shoes_rena.png"
    },
    grinch: {
      hat: "assets/Hat_verde.png",
      shirt: "assets/Coat_verde.png",
      pants: "assets/Pants_verde.png",
      shoes: "assets/Shoes_verde.png"
    }
  },
  letters: {
    letter: "assets/carta.png",
    stamp: "assets/selo.png",
    wax: "assets/cera.png"
  },
  locker: {
    panel: "assets/painel_locker.png",
    door: "assets/porta_locker.png"
  }
};

const _newTaskImgCache = {};
function getNewTaskImg(src) {
  if (!_newTaskImgCache[src]) {
    const img = new Image();
    img.src = src;
    _newTaskImgCache[src] = img;
  }
  return _newTaskImgCache[src];
}

(function preloadNewTaskSprites() {
  Object.values(NEW_TASK_SPRITES.costumes).forEach(set => {
    Object.values(set).forEach(src => getNewTaskImg(src));
  });
  Object.values(NEW_TASK_SPRITES.letters).forEach(src => getNewTaskImg(src));
  Object.values(NEW_TASK_SPRITES.locker).forEach(src => getNewTaskImg(src));
})();

function isLockerDoorUnlocked() {
  return Boolean(roomState && roomState.escape && roomState.escape.lockerDoorUnlocked);
}

function drawLockerDoorSprite(g, x, y, w = 64, h = 84) {
  if (isLockerDoorUnlocked()) return false;
  const img = getNewTaskImg(NEW_TASK_SPRITES.locker.door);
  if (img && img.complete && img.naturalWidth > 0) {
    g.drawImage(img, x, y, w, h);
    return true;
  }
  return false;
}

// ============================================================================
// 3. FLOOR PLAN: ZONES, WALLS, DESK BAYS & STATIONS (EXACT 2558x1600 PSD)
// ============================================================================
const ZONES = [
  { name: "☕ BREAK ROOM",               x: 24,   y: 26,   w: 446,  h: 292,  floor: "#d6ccc2", tex: "graniteWarm" },
  { name: "🏥 ENFERMARIA",              x: 1062, y: 26,   w: 224,  h: 256,  floor: "#e2e8f0", tex: "tileSlate" },
  { name: "🛋️ ESPAÇO DE ESPERA",         x: 1286, y: 26,   w: 318,  h: 256,  floor: "#cbd5e1", tex: "carpetSlate" },
  { name: "🚀 LOBBY DE ENTRADA",         x: 1062, y: 392,  w: 542,  h: 642,  floor: "#cbd5e1", tex: "carpetLobby" },
  { name: "📊 SALA DE REUNIÃO GRANDE 1", x: 2050, y: 582,  w: 484,  h: 242,  floor: "#cbd5e1", tex: "carpetNavy" },
  { name: "📊 SALA DE REUNIÃO GRANDE 2", x: 2050, y: 892,  w: 484,  h: 242,  floor: "#cbd5e1", tex: "carpetNavy" },
  { name: "📊 SALA DE REUNIÃO GRANDE 3", x: 24,   y: 1142, w: 454,  h: 432,  floor: "#d6ccc2", tex: "carpetTaupe" },
  { name: "🔧 MANUTENÇÃO",               x: 1084, y: 1138, w: 214,  h: 214,  floor: "#94a3b8", tex: "metalPlate" },
  { name: "💬 SALA DE REUNIÃO PEQUENA",  x: 1084, y: 1352, w: 214,  h: 222,  floor: "#d6ccc2", tex: "carpetTaupe" },
  { name: "BOOTH 1",                     x: 1298, y: 1138, w: 174,  h: 108,  floor: "#e2e8f0", tex: "carpetSlate" },
  { name: "BOOTH 2",                     x: 1298, y: 1246, w: 174,  h: 108,  floor: "#e2e8f0", tex: "carpetSlate" },
  { name: "BOOTH 3",                     x: 1298, y: 1354, w: 174,  h: 110,  floor: "#e2e8f0", tex: "carpetSlate" },
  { name: "BOOTH 4",                     x: 1298, y: 1464, w: 174,  h: 110,  floor: "#e2e8f0", tex: "carpetSlate" },
  { name: "🗄️ LOCKERS DE ESCRITÓRIO",    x: 1586, y: 1138, w: 184,  h: 436,  floor: "#cbd5e1", tex: "tileSlate" },
  { name: "🎤 MINI AUDITÓRIO 1",         x: 1854, y: 1138, w: 342,  h: 238,  floor: "#c4b5fd", tex: "carpetPlum" },
  { name: "🎤 MINI AUDITÓRIO 2",         x: 2196, y: 1138, w: 338,  h: 238,  floor: "#c4b5fd", tex: "carpetPlum" }
];

const STATIC_WALLS = [
  { x: 0,    y: 0,    w: 2558, h: 26 },
  { x: 0,    y: 1574, w: 2558, h: 26 },
  { x: 0,    y: 0,    w: 24,   h: 1600 },
  { x: 2534, y: 0,    w: 24,   h: 1600 },

  { x: 470,  y: 26,   w: 16,   h: 294 },
  { x: 24,   y: 306,  w: 332,  h: 16 },
  { x: 436,  y: 306,  w: 50,   h: 16 },

  { x: 1054, y: 26,   w: 14,   h: 258 },
  { x: 1280, y: 26,   w: 14,   h: 258 },
  { x: 1598, y: 26,   w: 14,   h: 258 },
  { x: 1054, y: 270,  w: 86,   h: 14 },
  { x: 1212, y: 270,  w: 82,   h: 14 },
  { x: 1510, y: 270,  w: 102,  h: 14 },

  { x: 1054, y: 386,  w: 14,   h: 654 },
  { x: 1598, y: 386,  w: 14,   h: 654 },
  { x: 1054, y: 386,  w: 230,  h: 14 },
  { x: 1384, y: 386,  w: 228,  h: 14 },
  { x: 1054, y: 1026, w: 230,  h: 14 },
  { x: 1384, y: 1026, w: 228,  h: 14 },

  { x: 2042, y: 572,  w: 492,  h: 14 },
  { x: 2042, y: 822,  w: 492,  h: 14 },
  { x: 2042, y: 572,  w: 14,   h: 88 },
  { x: 2042, y: 742,  w: 14,   h: 94 },

  { x: 2042, y: 882,  w: 492,  h: 14 },
  { x: 2042, y: 1132, w: 492,  h: 14 },
  { x: 2042, y: 882,  w: 14,   h: 88 },
  { x: 2042, y: 1052, w: 14,   h: 94 },

  { x: 1076, y: 1130, w: 14,   h: 444 },
  { x: 1292, y: 1130, w: 14,   h: 444 },
  { x: 1076, y: 1130, w: 72,   h: 14 },
  { x: 1218, y: 1130, w: 88,   h: 14 },
  { x: 1076, y: 1346, w: 30,   h: 14 },
  { x: 1172, y: 1346, w: 134,  h: 14 },
  { x: 1304, y: 1130, w: 168,  h: 10 },
  { x: 1304, y: 1240, w: 168,  h: 10 },
  { x: 1304, y: 1348, w: 168,  h: 10 },
  { x: 1304, y: 1458, w: 168,  h: 10 },

  { x: 1578, y: 1130, w: 14,   h: 444 },
  { x: 1764, y: 1130, w: 14,   h: 444 },
  { x: 1578, y: 1130, w: 66,   h: 14 },
  { x: 1712, y: 1130, w: 66,   h: 14 },

  { x: 1846, y: 1130, w: 688,  h: 14 },
  { x: 1846, y: 1130, w: 14,   h: 248 },
  { x: 2190, y: 1130, w: 14,   h: 248 },
  { x: 1846, y: 1366, w: 144,  h: 14 },
  { x: 2062, y: 1366, w: 272,  h: 14 },
  { x: 2406, y: 1366, w: 128,  h: 14 }
];

const GLASS_WALLS = [
  { x: 24,  y: 1134, w: 350, h: 14 },
  { x: 446, y: 1134, w: 38,  h: 14 },
  { x: 470, y: 1134, w: 14,  h: 440 }
];

const LOBBY_DOORS = [
  { x: 1284, y: 392,  w: 100, h: 16 },
  { x: 1284, y: 1026, w: 100, h: 16 }
];

const HALL_RED_DOORS = [
  { id: "hall_door_north", hotkey: "1", label: "Hall Norte", x: 1272, y: 376,  w: 124, h: 38 },
  { id: "hall_door_south", hotkey: "2", label: "Hall Sul",   x: 1272, y: 1014, w: 124, h: 38 }
];

function isHallDoorUnlockedByGM(doorId) {
  return Boolean(roomState.gmUnlockedDoors && roomState.gmUnlockedDoors[doorId]);
}

function getActiveRedHallDoors() {
  return HALL_RED_DOORS.filter(d => !isHallDoorUnlockedByGM(d.id));
}

function syncDoorCollisionsNow() {
  if (typeof ASSET_ENGINE !== "undefined" && ASSET_ENGINE.syncHallDoorCollisions) {
    ASSET_ENGINE.syncHallDoorCollisions();
  }
}

function setHallDoorGMAuth(doorId, unlocked) {
  if (!gmAuthenticated) {
    showToast("🔒 Apenas o GM autenticado pode liberar/bloquear as portas do Hall!");
    return false;
  }
  const door = HALL_RED_DOORS.find(d => d.id === doorId);
  if (!door) return false;

  const nextVal = Boolean(unlocked);
  roomState.gmUnlockedDoors = {
    ...createDefaultHallDoorsState(),
    ...roomState.gmUnlockedDoors,
    [doorId]: nextVal
  };

  syncDoorCollisionsNow();

  if (isFirebaseReady) {
    db.ref(`roomState/gmUnlockedDoors/${doorId}`).set(nextVal);
  }

  const statusMsg = nextVal
    ? `🔓 GM abriu/liberou: ${door.label}`
    : `🔒 GM fechou/bloqueou: ${door.label}`;
  showToast(statusMsg);
  pushSystemEvent(statusMsg);
  return true;
}

function unlockAllHallDoorsGM(unlocked = true) {
  if (!gmAuthenticated) {
    showToast("🔒 Apenas o GM autenticado pode liberar/bloquear as portas do Hall!");
    return;
  }
  const nextState = {};
  HALL_RED_DOORS.forEach(d => {
    nextState[d.id] = Boolean(unlocked);
  });
  roomState.gmUnlockedDoors = nextState;

  syncDoorCollisionsNow();

  if (isFirebaseReady) {
    db.ref("roomState/gmUnlockedDoors").set(nextState);
  }
  const msg = unlocked
    ? "🔓 GM abriu/liberou TODAS as portas do Hall!"
    : "🔒 GM fechou/bloqueou TODAS as portas do Hall!";
  showToast(msg);
  pushSystemEvent(msg);
}

const DESK_CLUSTERS = [
  { orientation: "vertical",   x: 1746, y: 62,   slots: 5, faces: ["right"] },
  { orientation: "vertical",   x: 1938, y: 62,   slots: 5, faces: ["left"] },
  { orientation: "horizontal", x: 2088, y: 74,   slots: 5, faces: ["down"] },
  { orientation: "horizontal", x: 2088, y: 242,  slots: 5, faces: ["up"] },
  { orientation: "vertical",   x: 618,  y: 924,  slots: 4, faces: ["right"] },
  { orientation: "vertical",   x: 742,  y: 924,  slots: 4, faces: ["left"] },
  { orientation: "horizontal", x: 520,  y: 1264, slots: 6, faces: ["up"] },
  { orientation: "horizontal", x: 520,  y: 1484, slots: 6, faces: ["down"] }
];

const OFFICE_TABLES = [
  { x: 74,  y: 422, w: 280, h: 86, label: "Mesa de Escritório 1" },
  { x: 74,  y: 672, w: 280, h: 86, label: "Mesa de Escritório 2" },
  { x: 74,  y: 922, w: 280, h: 86, label: "Mesa de Escritório 3" }
];

const FURNITURE_COLLIDERS = [
  { x: 32,   y: 34,   w: 96,  h: 72 },
  { x: 256,  y: 34,   w: 158, h: 52 },
  { x: 404,  y: 92,   w: 56,  h: 112 },
  { x: 42,   y: 154,  w: 186, h: 98 },
  { x: 556,  y: 34,   w: 170, h: 66 },
  { x: 656,  y: 210,  w: 188, h: 224 },
  { x: 598,  y: 454,  w: 92,  h: 188 },
  { x: 774,  y: 454,  w: 68,  h: 64 },
  { x: 862,  y: 506,  w: 54,  h: 54 },
  { x: 960,  y: 552,  w: 54,  h: 54 },
  { x: 1068, y: 40,   w: 120, h: 136 },
  { x: 1412, y: 40,   w: 178, h: 170 },
  { x: 1094, y: 456,  w: 132, h: 64 },
  { x: 1084, y: 920,  w: 44,  h: 72 },
  { x: 1492, y: 912,  w: 76,  h: 72 },
  { x: 2178, y: 374,  w: 224, h: 118 },
  { x: 1938, y: 508,  w: 230, h: 96 },
  { x: 2140, y: 636,  w: 320, h: 118 },
  { x: 2056, y: 842,  w: 472, h: 34 },
  { x: 2140, y: 948,  w: 320, h: 118 },
  { x: 32,   y: 1152, w: 320, h: 52 },
  { x: 132,  y: 1344, w: 244, h: 112 },
  { x: 1094, y: 1144, w: 190, h: 56 },
  { x: 1134, y: 1424, w: 118, h: 74 },
  { x: 1592, y: 1170, w: 36,  h: 370 },
  { x: 1728, y: 1170, w: 36,  h: 370 },
  { x: 1878, y: 1236, w: 288, h: 86 },
  { x: 2216, y: 1236, w: 288, h: 86 }
];

const WARDROBE_TERMINAL = { x: 1160, y: 495, w: 110, h: 54, layerKey: "terminal_aparencia" };
const LAUNCH_CONSOLE    = { x: 2150, y: 288, w: 96,  h: 68, layerKey: "treno_apagado" };

const CHRISTMAS_TREE_ZONE = {
  area: { x: 650, y: 175, w: 210, h: 270 },
  trunk: { x: 716, y: 356, w: 68, h: 38 },
  frontLineY: 368
};

const TASK_STATIONS = [
  { id: "tree_decor",      title: "Decorate Christmas Tree",       room: "Central Hall",     x: 750,  y: 355,  w: 84, h: 84, color: "#16a34a", done: false, layerKey: "task_6_tree" },
  { id: "gingerbread",     title: "Bake Cookies Batch",            room: "Break Room",       x: 335,  y: 65,   w: 64, h: 48, color: "#e11d48", done: false, layerKey: "task_5_cookies" },
  { id: "wires",           title: "Fix Wiring [Chain 1A]",         room: "Maintenance",       x: 1140, y: 1185, w: 54, h: 48, color: "#d97706", done: false, chain: true, layerKey: "task_3_maint" },
  { id: "pod4_safe",       title: "Organizing Christmas Costumes", room: "Lockers",          x: 1676, y: 1230, w: 52, h: 52, color: "#9333ea", done: false, chain: true, layerKey: "task_10_costumes" },
  { id: "mainframe_key",   title: "Keycard Lock [Chain 1C]",       room: "Northeast Bays",   x: 2228, y: 165,  w: 56, h: 52, color: "#eab308", done: false, chain: true, layerKey: "task_1_baia" },
  { id: "who_am_i",        title: "Elf Scanner [Chain 2A]",        room: "Mini Auditório 1", x: 2024, y: 1168, w: 56, h: 48, color: "#ea580c", done: false, chain: true, layerKey: "task_2_aud" },
  { id: "fuel_vault",      title: "Fuel Vault [Chain 2B]",         room: "Maintenance",       x: 1245, y: 1295, w: 52, h: 52, color: "#65a30d", done: false, chain: true, layerKey: "task_3_maint" },
  { id: "letters_prep",    title: "Prepare Letters [1/2]",         room: "Storage Room",     x: 1500, y: 135,  w: 64, h: 52, color: "#0284c7", done: false, chain: true, layerKey: "task_9_letters" },
  { id: "router",          title: "Holiday Trivia Relay",          room: "Meeting Room 1",   x: 2295, y: 695,  w: 64, h: 52, color: "#4f46e5", done: false, chain: true, layerKey: "task_4_reuniao" },
  { id: "gifts",           title: "Secret Santa Riddles",          room: "Meeting Room 3",   x: 252,  y: 1395, w: 64, h: 52, color: "#db2777", done: false, chain: true, layerKey: "task_4_reuniao" },
  { id: "fairy_lights",    title: "Hang Fairy Lights",             room: "Booth 2",          x: 1385, y: 1295, w: 52, h: 52, color: "#c026d3", done: false, layerKey: "task_8_cadeira" },
  { id: "task_12_wrap",    title: "Wrap Gifts  (Task 12)",         room: "Small Room",     x: 1125, y: 1460, w: 56, h: 52, color: "#ca8a04", done: false, layerKey: "task_12" },
  { id: "tech_riddle",     title: "North Pole AI Diagnostic",      room: "Mini-Auditorium 2", x: 2365, y: 1168, w: 56, h: 48, color: "#0d9488", done: false, chain: true, layerKey: "task_2_aud" },
  { id: "letters_dispatch",title: "Send Letters [2/2]",            room: "Letter Terminal",  x: 1740, y: 1185, w: 56, h: 52, color: "#0284c7", done: false, chain: true, layerKey: "task_14_security" },
  { id: "task_13_wrap",    title: "Wrap Gifts (Task 13)",          room: "Left Meeting Table",    x: 195,  y: 715,  w: 60, h: 54, color: "#eab308", done: false, layerKey: "task_13" },
  { id: "locker_door", title: "Unlock Locker Door [Task 15]", room: "Lockers", x: 1605, y: 1146, w: 46, h: 40, color: "#f59e0b", done: false, chain: true, layerKey: "task_15_locker_door" },
];

myPlayer.totalTasksCount = TASK_STATIONS.length;

const CLUE_STATIONS = [];

const CIPHER_TERMINAL = null;

const COOP_ZONES = [
  {
    id: "fridge",
    title: "Catering Fridge Lock (3 Interns)",
    required: 3,
    bonus: 3,
    pads: [
      { x: 520, y: 480, occupied: false },
      { x: 600, y: 480, occupied: false },
      { x: 680, y: 480, occupied: false }
    ]
  },
  {
    id: "servers",
    title: "Lockers Vault Sync (2 Interns)",
    required: 2,
    bonus: 2,
    pads: [
      { x: 1650, y: 1455, occupied: false },
      { x: 1705, y: 1455, occupied: false }
    ]
  }
];

// ============================================================================
// 3B. QUESTION POOLS (EXCLUSIVELY CHRISTMAS RIDDLES & TRIVIA) & VIEW MODES
// ============================================================================
const WHO_AM_I_POOL = [
  {
    clue: "I have a bright red nose that glows in the dark to guide Santa's sleigh through heavy fog. Who am I?",
    answer: "Rudolph the Reindeer",
    options: ["Rudolph the Reindeer", "Frosty the Snowman", "Buddy the Elf", "Jack Frost"]
  },
  {
    clue: "I was brought to life by a magic silk hat, I have a corncob pipe, and I melt when the sun gets too warm. Who am I?",
    answer: "Frosty the Snowman",
    options: ["Frosty the Snowman", "The Grinch", "Ebenezer Scrooge", "The Nutcracker"]
  },
  {
    clue: "I live on Mount Crumpit, my heart was two sizes too small, and I tried to steal Christmas from Whoville. Who am I?",
    answer: "The Grinch",
    options: ["The Grinch", "Krampus", "Ebenezer Scrooge", "Jack Skellington"]
  },
  {
    clue: "You hang me by the fireplace with care on Christmas Eve, hoping Santa fills me with small gifts and candy. What am I?",
    answer: "A Christmas Stocking",
    options: ["A Christmas Stocking", "A Mistletoe Wreath", "A Tinsel Garland", "A Snow Globe"]
  },
  {
    clue: "I am baked with molasses and spices, shaped like a little person, and decorated with icing buttons. What am I?",
    answer: "A Gingerbread Man",
    options: ["A Gingerbread Man", "A Candy Cane", "A Fruitcake", "A Sugar Plum"]
  },
  {
    clue: "I am a red-and-white striped peppermint treat shaped like a shepherd's staff. What am I?",
    answer: "A Candy Cane",
    options: ["A Candy Cane", "A Yule Log", "Peppermint Bark", "A Ribbon Bow"]
  },
  {
    clue: "I sit at the very top of the Christmas tree, shining brightly to guide the way. What am I?",
    answer: "The Tree Topper Star",
    options: ["The Tree Topper Star", "A Pine Cone", "A Silver Bell", "A Wrapping Roll"]
  },
  {
    clue: "I am a grumpy old businessman visited by three ghosts on Christmas Eve in Charles Dickens' classic story. Who am I?",
    answer: "Ebenezer Scrooge",
    options: ["Ebenezer Scrooge", "Bob Cratchit", "Tiny Tim", "Saint Nicholas"]
  },
  {
    clue: "When two people stand underneath my green leaves and white berries during the holidays, tradition says they must kiss. What am I?",
    answer: "Mistletoe",
    options: ["Mistletoe", "Holly Berry", "Poinsettia", "Cedar Branch"]
  },
  {
    clue: "Shake me up and watch a miniature winter blizzard swirl inside my glass dome. What am I?",
    answer: "A Snow Globe",
    options: ["A Snow Globe", "A Crystal Ornament", "An Ice Lantern", "A Kaleidoscope"]
  },
  {
    clue: "I wear a pointy green hat, curly-toed shoes, and work year-round in Santa's workshop building toys. Who am I?",
    answer: "A Christmas Elf",
    options: ["A Christmas Elf", "A Toy Soldier", "A Snow Fairy", "A Polar Bear"]
  },
  {
    clue: "I am a wooden soldier figurine dressed in a bright uniform, famous from Tchaikovsky's holiday ballet. Who am I?",
    answer: "The Nutcracker",
    options: ["The Nutcracker", "The Tin Man", "Pinocchio", "Jack Frost"]
  },
  {
    clue: "I have a long white beard, a crimson coat with white fur trim, and a sack full of gifts. Who am I?",
    answer: "Santa Claus",
    options: ["Santa Claus", "Jack Frost", "The Yeti", "Oliver Twist"]
  },
  {
    clue: "I am a traditional holiday dessert rolled like a log and frosted with chocolate bark. What am I?",
    answer: "A Yule Log Cake",
    options: ["A Yule Log Cake", "Apple Pie", "Churro Roll", "Lemon Tart"]
  },
  {
    clue: "I am a festive red-and-green flowering plant often gifted around the December holidays. What am I?",
    answer: "A Poinsettia",
    options: ["A Poinsettia", "A Sunflower", "A Lavender", "A Cactus"]
  },
  {
    clue: "I am a string of colorful bulbs that blinks on and off along walls, roofs, and pine trees. What am I?",
    answer: "Fairy / String Lights",
    options: ["Fairy / String Lights", "A Neon Sign", "A Flashlight", "A Candle Stick"]
  },
  {
    clue: "I am a ring of evergreen branches, pine cones, and ribbons hung on a door to welcome guests. What am I?",
    answer: "A Holiday Wreath",
    options: ["A Holiday Wreath", "A Garland Chain", "A Stocking", "A Snowshoe"]
  },
  {
    clue: "I am a festive holiday song sung door-to-door or around the tree with friends. What am I?",
    answer: "A Christmas Carol",
    options: ["A Christmas Carol", "A Heavy Metal Riff", "A Jazz Solo", "A Sea Shanty"]
  },
  {
    clue: "I pull Santa's sleigh through the sky and my name starts with D, P, V, C, or B. Who am I?",
    answer: "A Flying Reindeer",
    options: ["A Flying Reindeer", "A Mountain Goat", "A Racing Horse", "A Snowy Owl"]
  },
  {
    clue: "I get wrapped in shiny paper with a bow on top, hiding a surprise inside until opening day. What am I?",
    answer: "A Christmas Present",
    options: ["A Christmas Present", "A Paper Lantern", "A Book Cover", "A Pillowcase"]
  },
  {
    clue: "I am a crisp white hexagon that falls from winter clouds and never looks identical twice. What am I?",
    answer: "A Snowflake",
    options: ["A Snowflake", "A Hailstone", "A Raindrop", "An Icicle"]
  },
  {
    clue: "I am a shiny metallic strand draped around a tree to catch light and sparkle. What am I?",
    answer: "Tinsel",
    options: ["Tinsel", "Sandpaper", "Twine", "Bubble Wrap"]
  }
];

const TECH_RIDDLE_POOL = [
  {
    clue: "Complete the classic holiday lyric: 'Dashing through the snow, in a one-horse open ____'",
    answer: "Sleigh",
    options: ["Sleigh", "Train", "Chimney", "Bell"]
  },
  {
    clue: "In 'The Twelve Days of Christmas', what gift is given on the 5th day?",
    answer: "Five Golden Rings",
    options: ["Five Golden Rings", "Five French Hens", "Five Calling Birds", "Five Turtle Doves"]
  },
  {
    clue: "If Santa travels across time zones from East to West on Christmas Eve, roughly how many hours of night does he experience?",
    answer: "About 31 Hours",
    options: ["About 31 Hours", "Exactly 12 Hours", "Only 8 Hours", "48 Hours"]
  },
  {
    clue: "Complete the carol: 'Silent night, holy night, all is calm, all is ____'",
    answer: "Bright",
    options: ["Bright", "White", "Frosty", "Quiet"]
  },
  {
    clue: "Which traditional Christmas plant has bright red and green leaves and is often called the Christmas Star?",
    answer: "Poinsettia",
    options: ["Poinsettia", "Sunflower", "Tulip", "Hibiscus"]
  },
  {
    clue: "Where does Santa Claus traditionally enter a house to deliver Christmas gifts on Christmas Eve?",
    answer: "Through the Chimney",
    options: ["Through the Chimney", "Through the Basement", "Through the Garage", "Through the Pantry"]
  },
  {
    clue: "Which of Santa's reindeer shares its name with a symbol of love and affection?",
    answer: "Cupid",
    options: ["Cupid", "Comet", "Blitzen", "Dancer"]
  },
  {
    clue: "Which of Santa's reindeer is named after a celestial object with a tail in the night sky?",
    answer: "Comet",
    options: ["Comet", "Vixen", "Donner", "Prancer"]
  },
  {
    clue: "What do people traditionally leave out for Santa Claus on Christmas Eve alongside a glass of milk?",
    answer: "Cookies",
    options: ["Cookies", "Popcorn", "Pancakes", "Pretzels"]
  },
  {
    clue: "In which month is Christmas celebrated around the world?",
    answer: "December",
    options: ["December", "October", "November", "January"]
  },
  {
    clue: "Which Christmas song features the repeated festive greeting 'Fa la la la la, la la la la'?",
    answer: "Deck the Halls",
    options: ["Deck the Halls", "Jingle Bells", "We Wish You a Merry Christmas", "O Holy Night"]
  },
  {
    clue: "What color is the suit Santa Claus is most famously depicted wearing?",
    answer: "Red with White Trim",
    options: ["Red with White Trim", "Purple with Gold Trim", "Black with Silver Trim", "Orange with Blue Trim"]
  },
  {
    clue: "What traditional Christmas ornament is shaped like a shepherd's crook and flavored like peppermint?",
    answer: "Candy Cane",
    options: ["Candy Cane", "Gingerbread House", "Yule Log", "Eggnog"]
  },
  {
    clue: "Which holiday beverage is traditionally spiced with nutmeg and cinnamon during Christmas?",
    answer: "Eggnog",
    options: ["Eggnog", "Lemonade", "Iced Tea", "Root Beer"]
  },
  {
    clue: "In 'A Christmas Carol', how many spirits visit Ebenezer Scrooge on Christmas Eve?",
    answer: "Three Spirits",
    options: ["Three Spirits", "One Spirit", "Five Spirits", "Seven Spirits"]
  },
  {
    clue: "Which reindeer's name comes from the German word for 'thunder'?",
    answer: "Donner",
    options: ["Donner", "Dasher", "Prancer", "Vixen"]
  },
  {
    clue: "Which reindeer's name comes from the German word for 'lightning'?",
    answer: "Blitzen",
    options: ["Blitzen", "Rudolph", "Cupid", "Comet"]
  },
  {
    clue: "What do elves at the North Pole primarily help Santa prepare before Christmas Eve?",
    answer: "Toys and Gifts",
    options: ["Toys and Gifts", "Beach Umbrellas", "Lawn Mowers", "School Textbooks"]
  }
];

let confetti = [];
let activeModalTask = null;
let hasJoinedWorld = false;
let gameLoopStarted = false;
let previewLoopStarted = false;
let showFullMap = false;
let debugCollisions = false;
let overviewZoomMode = false;

// ============================================================================
// 3C. 70% PARTICIPANT QUOTA & SLEIGH ALERT HELPERS (70% SHOWN ONLY TO GM)
// ============================================================================
function getAllParticipantsList() {
  return [myPlayer, ...Object.values(remotePlayers)];
}

function getParticipantCompletionStats() {
  const participants = getAllParticipantsList();
  const totalParticipants = Math.max(1, participants.length);

  let completedParticipants = 0;
  participants.forEach(p => {
    const doneCount = Number(p.tasksCompleted) || 0;
    const reqCount = Math.max(1, Number(p.totalTasksCount) || TASK_STATIONS.length || 1);
    if (doneCount >= reqCount) {
      completedParticipants++;
    }
  });

  const requiredFor70 = Math.max(1, Math.ceil(totalParticipants * 0.7));
  const quotaMet = completedParticipants >= requiredFor70;

  return {
    totalParticipants,
    completedParticipants,
    requiredFor70,
    quotaMet
  };
}

function evaluateChristmasLaunchEligibility() {
  const stats = getParticipantCompletionStats();
  const esc = roomState.escape;
  const minimumMet = stats.quotaMet;
  const canLaunchNormally = esc.mainframeUnlocked && esc.fuelRestored && minimumMet;
  return {
    ...stats,
    minimumMet,
    canLaunchNormally
  };
}

function updateSleighAlertBanner() {
  const banner = document.getElementById("sleigh-alert-banner");
  if (!banner) return;

  const lobbyEl = document.getElementById("lobby-overlay");
  const inLobby = lobbyEl && !lobbyEl.classList.contains("hidden");
  const stats = getParticipantCompletionStats();
  const launched = Boolean(roomState.escape && roomState.escape.sleighLaunched);

  if (!inLobby && hasJoinedWorld && !launched && stats.minimumMet) {
    banner.classList.remove("hidden");
  } else {
    banner.classList.add("hidden");
  }
}

function renderGMQuotaStatus() {
  const box = document.getElementById("gm-quota-status");
  if (!box || !gmAuthenticated) return;

  const stats = getParticipantCompletionStats();
  const pctDone = Math.round((stats.completedParticipants / stats.totalParticipants) * 100);

  box.innerHTML = `
    <div style="font-weight:900;color:#facc15;margin-bottom:4px;">📊 Controle Interno GM — Regra dos 70%</div>
    <div>Participantes com todas as tasks concluídas: <strong>${stats.completedParticipants} / ${stats.totalParticipants}</strong> (${pctDone}%)</div>
    <div>Mínimo exigido (70%): <strong>${stats.requiredFor70} participante(s)</strong> — <strong style="color:${stats.quotaMet ? "#4ade80" : "#fca5a5"}">${stats.quotaMet ? "META ATINGIDA ✅" : "AGUARDANDO ⏳"}</strong></div>
  `;
}

// ============================================================================
// 4. CHARACTER CREATOR, HAIR COLOR & LIVE PREVIEW
// ============================================================================
function buildSwatches(containerId, list, currentVal, onSelect) {
  const box = document.getElementById(containerId);
  if (!box) return;
  box.innerHTML = "";
  list.forEach(hex => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "color-swatch" + (hex === currentVal ? " active" : "");
    btn.style.background = hex;
    btn.onclick = () => {
      box.querySelectorAll(".color-swatch").forEach(el => el.classList.remove("active"));
      btn.classList.add("active");
      onSelect(hex);
    };
    box.appendChild(btn);
  });
}

buildSwatches("hair-color-picker", HAIR_COLORS, myPlayer.hairColor, hex => (myPlayer.hairColor = hex));
buildSwatches("color-picker", SWEATER_COLORS, myPlayer.color, hex => (myPlayer.color = hex));

document.querySelectorAll("#preset-picker .chip").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll("#preset-picker .chip").forEach(el => el.classList.remove("active"));
    btn.classList.add("active");
    myPlayer.preset = btn.dataset.preset;
  };
});

document.querySelectorAll("#outfit-picker .chip").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll("#outfit-picker .chip").forEach(el => el.classList.remove("active"));
    btn.classList.add("active");
    myPlayer.outfit = btn.dataset.outfit;
    const hideColor = myPlayer.outfit === "santa" || myPlayer.outfit === "grinch";
    const group = document.getElementById("sweater-color-group");
    if (group) group.style.opacity = hideColor ? "0.35" : "1";
  };
});

document.querySelectorAll("#hat-picker .chip").forEach(btn => {
  btn.onclick = () => {
    document.querySelectorAll("#hat-picker .chip").forEach(el => el.classList.remove("active"));
    btn.classList.add("active");
    myPlayer.hat = btn.dataset.hat;
  };
});

const previewCanvas = document.getElementById("avatar-preview");
const previewCtx = previewCanvas ? previewCanvas.getContext("2d") : null;
function previewLoop() {
  const lobbyEl = document.getElementById("lobby-overlay");
  if (previewCtx && previewCanvas && lobbyEl && !lobbyEl.classList.contains("hidden")) {
    previewCtx.clearRect(0, 0, previewCanvas.width, previewCanvas.height);
    drawDetailedAvatar(previewCtx, {
      ...myPlayer,
      x: 62,
      y: 78,
      dir: "down",
      moving: true,
      chat: ""
    }, 1.55);
  }
  requestAnimationFrame(previewLoop);
}
if (!previewLoopStarted) {
  previewLoopStarted = true;
  requestAnimationFrame(previewLoop);
}

const connStatusEl = document.getElementById("connection-status");
if (connStatusEl) {
  connStatusEl.textContent = isFirebaseReady
    ? "🟢 Connected to multiplayer server (Firebase)"
    : "🟡 Local Test Mode active";
}

const joinBtn = document.getElementById("btn-join");
if (joinBtn) {
  joinBtn.onclick = () => {
    const rawName = (document.getElementById("player-name")?.value || "").trim();
    myPlayer.name = rawName || "Intern_" + Math.floor(Math.random() * 99);
    myPlayer.totalTasksCount = TASK_STATIONS.length;

    document.getElementById("lobby-overlay")?.classList.add("hidden");
    document.getElementById("hud-top")?.classList.remove("hidden");
    document.getElementById("game-wrapper")?.classList.remove("hidden");
    resizeGameCanvas();

    if (!hasJoinedWorld) {
      hasJoinedWorld = true;
      renderTaskSidebar();
      connectMultiplayer();
      appendChatMessage("System", `${myPlayer.name} joined the office!`, true, "#22c55e");
      if (!gameLoopStarted) {
        gameLoopStarted = true;
        requestAnimationFrame(gameLoop);
      }
    } else {
      syncMyPosition(true);
    }
    updateHudProgress();
    updateSleighAlertBanner();
  };
}

// ============================================================================
// 5. FIREBASE MULTIPLAYER, RESET TELEPORT & FULL-HEIGHT LIVE CHAT
// ============================================================================
function appendChatMessage(sender, text, isSystem = false, senderColor = "#f59e0b", ts = Date.now()) {
  const box = document.getElementById("chat-messages");
  if (!box) return;
  const div = document.createElement("div");
  div.className = "chat-msg" + (isSystem ? " system" : "");

  const timeStr = new Date(ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  if (isSystem) {
    div.innerHTML = `<span class="chat-time">${timeStr}</span>${escapeHtml(text)}`;
  } else {
    div.style.borderLeftColor = senderColor;
    div.innerHTML = `<span class="chat-time">${timeStr}</span><strong style="color:${senderColor}">${escapeHtml(sender)}:</strong> ${escapeHtml(text)}`;
  }

  box.appendChild(div);
  box.scrollTop = box.scrollHeight;
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, m => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[m]));
}

function updateEscapeState(patch) {
  roomState.escape = { ...roomState.escape, ...patch };
  renderTaskSidebar();
  if (isFirebaseReady) {
    db.ref("roomState/escape").update(patch);
  }
}

function triggerChristmasLaunch({ fromGM = false } = {}) {
  if (roomState.escape.sleighLaunched) return;

  updateEscapeState({ sleighLaunched: true });
  spawnConfetti();
  updateSleighAlertBanner();

  const winMsg = fromGM
    ? `🚀👑 FAIL-SAFE ATIVADO POR GM (${myPlayer.name})! O Trenó do Natal foi lançado e o Natal está salvo!`
    : `🎅🚀 CHRISTMAS IS SAVED! ${myPlayer.name} & the iXp Crew launched Santa's Sleigh!`;

  showToast(winMsg);
  pushSystemEvent(winMsg);
  if (isFirebaseReady) {
    db.ref("roomState/lastToast").set(winMsg);
  }
}

function teleportAllToLobby() {
  closeTaskModal();
  showFullMap = false;
  overviewZoomMode = false;
  TASK_STATIONS.forEach(s => (s.done = false));
  myPlayer.tasksCompleted = 0;
  myPlayer.totalTasksCount = TASK_STATIONS.length;
  confetti = [];
  myPlayer.x = LOBBY_SPAWN.x + (Math.random() - 0.5) * 60;
  myPlayer.y = LOBBY_SPAWN.y + (Math.random() - 0.5) * 60;
  myPlayer.moving = false;
  syncMyPosition(true);
  renderTaskSidebar();
  updateHudProgress();
  updateSleighAlertBanner();
}

function connectMultiplayer() {
  if (!isFirebaseReady) return;

  const myRef = db.ref("players/" + myId);
  myRef.set(myPlayer);
  myRef.onDisconnect().remove();

  db.ref("players").on("value", snap => {
    const all = snap.val() || {};
    remotePlayers = {};
    let count = 0;
    Object.keys(all).forEach(id => {
      count++;
      if (id !== myId) remotePlayers[id] = all[id];
    });
    const onlineEl = document.getElementById("online-count");
    const gmCountEl = document.getElementById("gm-players-count");
    if (onlineEl) onlineEl.textContent = `👥 ${count} online`;
    if (gmCountEl) gmCountEl.textContent = count;
    if (gmAuthenticated) renderGMQuotaStatus();
    updateSleighAlertBanner();
  });

  db.ref("chatMessages").limitToLast(60).on("child_added", snap => {
    const m = snap.val();
    if (m && m.sender && m.text) {
      appendChatMessage(m.sender, m.text, !!m.isSystem, m.senderColor || "#f59e0b", m.ts || Date.now());
    }
  });

  db.ref("roomState").on("value", snap => {
    if (snap.exists()) {
      const data = snap.val();
      if (data.lastToast && data.lastToast !== roomState.lastToast) {
        showToast(data.lastToast);
      }
      const nextGoal = data.totalGoal || 22;
      const rawCount = typeof data.completedCount === "number" ? data.completedCount : 0;
      roomState = {
        started: !!data.started,
        endTime: data.endTime || 0,
        totalGoal: nextGoal,
        completedCount: Math.max(0, Math.min(nextGoal, rawCount)),
        resetAt: data.resetAt || 0,
        coopSolved: data.coopSolved || { fridge: false, servers: false },
        cipherSolved: !!data.cipherSolved,
        lettersPrepared: !!data.lettersPrepared,
        gmUnlockedDoors: {
          ...createDefaultHallDoorsState(),
          ...(data.gmUnlockedDoors || {})
        },
        escape: {
          ...roomState.escape,
          ...(data.escape || {})
        },
        lastToast: data.lastToast || ""
      };

      syncDoorCollisionsNow();

      if (roomState.resetAt && roomState.resetAt !== lastHandledResetAt) {
        lastHandledResetAt = roomState.resetAt;
        teleportAllToLobby();
      }

      if (roomState.escape.sleighLaunched && confetti.length === 0) {
        spawnConfetti();
      }
      renderTaskSidebar();
      updateHudProgress();
      updateSleighAlertBanner();
    } else {
      db.ref("roomState").set(roomState);
    }
  });
}

let lastSync = 0;
function syncMyPosition(force = false) {
  if (!isFirebaseReady) return;
  const now = Date.now();
  if (force || now - lastSync > 70) {
    lastSync = now;
    db.ref("players/" + myId).set({
      ...myPlayer,
      x: Math.round(myPlayer.x),
      y: Math.round(myPlayer.y)
    });
  }
}

function pushSystemEvent(msg) {
  if (isFirebaseReady) {
    db.ref("chatMessages").push({
      sender: "System",
      senderColor: "#22c55e",
      text: msg,
      isSystem: true,
      ts: Date.now()
    });
  } else {
    appendChatMessage("System", msg, true, "#22c55e", Date.now());
  }
}

function incrementGlobalProgress(points, toastMsg) {
  if (toastMsg) {
    showToast(toastMsg);
    pushSystemEvent(toastMsg);
  }

  if (isFirebaseReady) {
    db.ref("roomState").transaction(current => {
      if (!current) {
        const goal = Math.max(1, roomState.totalGoal || 22);
        const nextCount = Math.max(0, Math.min(goal, (roomState.completedCount || 0) + points));
        return { ...roomState, totalGoal: goal, completedCount: nextCount, lastToast: toastMsg || roomState.lastToast };
      }
      const goal = Math.max(1, current.totalGoal || roomState.totalGoal || 22);
      const currCount = typeof current.completedCount === "number" ? current.completedCount : 0;
      current.totalGoal = goal;
      current.completedCount = Math.max(0, Math.min(goal, currCount + points));
      if (toastMsg) current.lastToast = toastMsg;
      return current;
    });
  } else {
    const goal = Math.max(1, roomState.totalGoal || 22);
    roomState.completedCount = Math.max(0, Math.min(goal, (roomState.completedCount || 0) + points));
    if (toastMsg) roomState.lastToast = toastMsg;
    updateHudProgress();
  }
}

function updateHudProgress() {
  const personalTotal = Math.max(1, TASK_STATIONS.length);
  const personalDone = TASK_STATIONS.filter(s => s.done).length;
  myPlayer.tasksCompleted = personalDone;
  myPlayer.totalTasksCount = personalTotal;

  const personalPct = Math.max(0, Math.min(100, Math.round((personalDone / personalTotal) * 100)));
  const personalFillEl = document.getElementById("personal-progress-fill");
  const personalTextEl = document.getElementById("personal-progress-text");
  if (personalFillEl) personalFillEl.style.width = personalPct + "%";
  if (personalTextEl) personalTextEl.textContent = `${personalPct}% (${personalDone}/${personalTotal})`;

  const goal = Math.max(1, roomState.totalGoal || 22);
  const clampedCount = Math.max(0, Math.min(goal, Number(roomState.completedCount) || 0));
  roomState.completedCount = clampedCount;
  const pct = Math.max(0, Math.min(100, Math.round((clampedCount / goal) * 100)));
  const fillEl = document.getElementById("progress-fill");
  const textEl = document.getElementById("progress-text");
  if (fillEl) fillEl.style.width = pct + "%";
  if (textEl) textEl.textContent = `${pct}% (${clampedCount}/${goal})`;

  if (gmAuthenticated) renderGMQuotaStatus();
  updateSleighAlertBanner();
}

function showToast(msg) {
  const el = document.getElementById("global-toast");
  if (!el) return;
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(el._timer);
  el._timer = setTimeout(() => el.classList.add("hidden"), 5500);
}

// ============================================================================
// 6. MOVEMENT, COLLISIONS & INTERACTION
// ============================================================================
const keys = {};
window.addEventListener("keydown", e => {
  if (document.activeElement && ["INPUT", "TEXTAREA"].includes(document.activeElement.tagName)) return;

  if (e.key === "Enter") {
    e.preventDefault();
    document.getElementById("live-chat-panel")?.classList.remove("minimized");
    document.getElementById("chat-input")?.focus();
    resizeGameCanvas();
    return;
  }

  if (gmAuthenticated && !activeModalTask) {
    const matchedDoor = HALL_RED_DOORS.find(d => d.hotkey === e.key);
    if (matchedDoor) {
      e.preventDefault();
      setHallDoorGMAuth(matchedDoor.id, !isHallDoorUnlockedByGM(matchedDoor.id));
      renderGMHallDoorsPanel();
      return;
    }
    if (e.key === "0") {
      e.preventDefault();
      const anyLocked = HALL_RED_DOORS.some(d => !isHallDoorUnlockedByGM(d.id));
      unlockAllHallDoorsGM(anyLocked);
      renderGMHallDoorsPanel();
      return;
    }
  }

  if (e.key.toLowerCase() === "m" || e.key === "Tab") {
    e.preventDefault();
    if (!activeModalTask && document.getElementById("lobby-overlay")?.classList.contains("hidden")) {
      showFullMap = !showFullMap;
    }
    return;
  }

  if (e.key === "Escape" && showFullMap) {
    showFullMap = false;
    return;
  }

  if (e.key.toLowerCase() === "p") {
    e.preventDefault();
    overviewZoomMode = !overviewZoomMode;
    showToast(
      overviewZoomMode
        ? "🔭 Visão Panorâmica do Mapa ATIVADA (navegue livremente!)"
        : "🎥 Câmera Normal (Zoom no personagem)"
    );
    return;
  }

  if (e.key.toLowerCase() === "c") {
    debugCollisions = !debugCollisions;
    showToast(debugCollisions ? "🟥 Debug de Colisões ATIVADO" : "✅ Debug de Colisões DESATIVADO");
    return;
  }

  if (showFullMap) return;

  keys[e.key.toLowerCase()] = true;

  if (e.key.toLowerCase() === "e" || e.key === " ") {
    tryInteract();
  }
});
window.addEventListener("keyup", e => {
  keys[e.key.toLowerCase()] = false;
});
window.addEventListener("blur", () => {
  Object.keys(keys).forEach(k => (keys[k] = false));
});

const toggleChatBtn = document.getElementById("btn-toggle-chat");
if (toggleChatBtn) {
  toggleChatBtn.onclick = () => {
    document.getElementById("live-chat-panel")?.classList.toggle("minimized");
    resizeGameCanvas();
  };
}

const chatForm = document.getElementById("chat-form");
if (chatForm) {
  chatForm.onsubmit = e => {
    e.preventDefault();
    const input = document.getElementById("chat-input");
    if (!input) return;
    const msg = input.value.trim();
    if (!msg) return;

    const badgeColor = myPlayer.outfit === "grinch" ? "#65a30d" : myPlayer.outfit === "santa" ? "#dc2626" : myPlayer.color;
    myPlayer.chat = msg;
    myPlayer.chatTime = Date.now();
    input.value = "";
    input.blur();
    syncMyPosition(true);

    if (isFirebaseReady) {
      db.ref("chatMessages").push({
        sender: myPlayer.name,
        senderColor: badgeColor,
        text: msg,
        isSystem: false,
        ts: Date.now()
      });
    } else {
      appendChatMessage(myPlayer.name, msg, false, badgeColor, Date.now());
    }
  };
}

function getDeskColliders() {
  return DESK_CLUSTERS.map(cl => {
    if (cl.orientation === "vertical") {
      return { x: cl.x - 24, y: cl.y, w: 48, h: cl.slots * 56 };
    }
    return { x: cl.x, y: cl.y - 24, w: cl.slots * 56, h: 48 };
  });
}

function getAllActiveColliders() {
  const doors = roomState.started ? [] : LOBBY_DOORS;
  const redDoors = getActiveRedHallDoors();
  if (ASSET_ENGINE.hasCollisionMask()) {
    return [...doors, ...redDoors];
  }
  return [
    ...STATIC_WALLS,
    ...GLASS_WALLS,
    ...getDeskColliders(),
    ...OFFICE_TABLES,
    ...FURNITURE_COLLIDERS,
    ...doors,
    ...redDoors
  ];
}

function rectOverlap(nx, ny, r, rect) {
  return (
    nx + r > rect.x &&
    nx - r < rect.x + rect.w &&
    ny + r > rect.y &&
    ny - r < rect.y + rect.h
  );
}

function collidesWithWalls(nx, ny) {
  const r = 13;

  const closedDoors = getActiveRedHallDoors();
  for (let i = 0; i < closedDoors.length; i++) {
    const d = closedDoors[i];
    const hitBox = {
      x: d.x - 8,
      y: d.y - 8,
      w: d.w + 16,
      h: d.h + 16
    };
    if (
      rectOverlap(nx, ny, r, hitBox) ||
      rectOverlap(nx, ny + 16, r, hitBox) ||
      rectOverlap(nx, ny + 22, r * 0.85, hitBox)
    ) {
      return true;
    }
  }

  if (!roomState.started) {
    if (
      LOBBY_DOORS.some(
        w => rectOverlap(nx, ny, r, w) || rectOverlap(nx, ny + 16, r, w)
      )
    ) {
      return true;
    }
  }

  const tree = CHRISTMAS_TREE_ZONE;
  if (rectOverlap(nx, ny, r, tree.area)) {
    return rectOverlap(nx, ny, r, tree.trunk);
  }

  if (ASSET_ENGINE.hasCollisionMask()) {
    if (ASSET_ENGINE.isBlockedAt(nx, ny, r) || ASSET_ENGINE.isBlockedAt(nx, ny + 16, 9)) {
      return true;
    }
  }

  return getAllActiveColliders().some(w => rectOverlap(nx, ny, r, w));
}

function getStationBox(station) {
  if (station && station.layerKey && ASSET_ENGINE.getLayerBoundsByKey(station.layerKey, 4)) {
    const bounds = ASSET_ENGINE.getLayerBoundsByKey(station.layerKey, 4);
    if (bounds) {
      return {
        x: bounds.x,
        y: bounds.y,
        w: bounds.w,
        h: bounds.h,
        cx: bounds.x + bounds.w / 2,
        cy: bounds.y + bounds.h / 2
      };
    }
  }
  const w = station.w || 48;
  const h = station.h || 48;
  return {
    x: station.x - w / 2,
    y: station.y - h / 2,
    w,
    h,
    cx: station.x,
    cy: station.y
  };
}

function updateMovement() {
  const lobbyEl = document.getElementById("lobby-overlay");
  if (activeModalTask || showFullMap || (lobbyEl && !lobbyEl.classList.contains("hidden"))) return;
  const speed = 5.2;
  let dx = 0, dy = 0;

  if (keys["w"] || keys["arrowup"]) { dy -= 1; myPlayer.dir = "up"; }
  if (keys["s"] || keys["arrowdown"]) { dy += 1; myPlayer.dir = "down"; }
  if (keys["a"] || keys["arrowleft"]) { dx -= 1; myPlayer.dir = "left"; }
  if (keys["d"] || keys["arrowright"]) { dx += 1; myPlayer.dir = "right"; }

  const wasMoving = myPlayer.moving;
  if (dx !== 0 || dy !== 0) {
    myPlayer.moving = true;
    const len = Math.hypot(dx, dy);
    const stepX = (dx / len) * speed;
    const stepY = (dy / len) * speed;

    const tryX = Math.max(24, Math.min(WORLD_W - 24, myPlayer.x + stepX));
    if (!collidesWithWalls(tryX, myPlayer.y)) myPlayer.x = tryX;

    const tryY = Math.max(24, Math.min(WORLD_H - 24, myPlayer.y + stepY));
    if (!collidesWithWalls(myPlayer.x, tryY)) myPlayer.y = tryY;

    syncMyPosition();
  } else {
    myPlayer.moving = false;
    if (wasMoving) syncMyPosition(true);
  }
}

function getNearbyInteractable() {
  const wardrobeBox = ASSET_ENGINE.getLayerBoundsByKey(WARDROBE_TERMINAL.layerKey, 4);
  const wardX = wardrobeBox ? wardrobeBox.x + wardrobeBox.w / 2 : WARDROBE_TERMINAL.x;
  const wardY = wardrobeBox ? wardrobeBox.y + wardrobeBox.h / 2 : WARDROBE_TERMINAL.y;
  if (Math.hypot(myPlayer.x - wardX, myPlayer.y - wardY) < 62) {
    return { type: "wardrobe", x: wardX, y: wardY, box: wardrobeBox };
  }

  const launchBox = getStationBox(LAUNCH_CONSOLE);
  if (Math.hypot(myPlayer.x - launchBox.cx, myPlayer.y - launchBox.cy) < 68) {
    return { type: "launch", box: launchBox };
  }

  if (CIPHER_TERMINAL && !roomState.cipherSolved && Math.hypot(myPlayer.x - CIPHER_TERMINAL.x, myPlayer.y - CIPHER_TERMINAL.y) < 46) {
    return { type: "cipher" };
  }
  const clue = CLUE_STATIONS.find(c => Math.hypot(myPlayer.x - c.x, myPlayer.y - c.y) < 46);
  if (clue) return { type: "clue", clue };

  const st = TASK_STATIONS.find(s => {
    if (s.done) return false;
    const box = getStationBox(s);
    const distX = Math.max(0, Math.abs(myPlayer.x - box.cx) - box.w / 2);
    const distY = Math.max(0, Math.abs(myPlayer.y - box.cy) - box.h / 2);
    return Math.hypot(distX, distY) < 44;
  });
  if (st) return { type: "task", station: st };
  return null;
}

function tryInteract() {
  if (activeModalTask || showFullMap) return;
  const target = getNearbyInteractable();
  if (!target) return;

  if (target.type === "wardrobe") {
    const joinBtnEl = document.getElementById("btn-join");
    if (joinBtnEl) joinBtnEl.textContent = "Save Character & Return 🚀";
    document.getElementById("lobby-overlay")?.classList.remove("hidden");
    updateSleighAlertBanner();
  } else if (target.type === "launch") {
    openLaunchConsoleModal();
  } else if (target.type === "clue") {
    openClueModal(target.clue);
  } else if (target.type === "cipher") {
    openCipherModal();
  } else if (target.type === "task") {
    openTaskModal(target.station);
  }
}

function checkCoopZones() {
  const allPlayers = getAllParticipantsList();
  COOP_ZONES.forEach(zone => {
    if (roomState.coopSolved[zone.id]) return;
    let activePads = 0;
    zone.pads.forEach(pad => {
      const occupied = allPlayers.some(p => Math.hypot(p.x - pad.x, p.y - pad.y) < 28);
      pad.occupied = occupied;
      if (occupied) activePads++;
    });

    if (activePads >= zone.required) {
      roomState.coopSolved[zone.id] = true;
      const msg = `🤝 Co-op Puzzle solved: ${zone.title} (+${zone.bonus} pts)!`;
      if (isFirebaseReady) db.ref("roomState/coopSolved/" + zone.id).set(true);
      incrementGlobalProgress(zone.bonus, msg);
    }
  });
}
// ============================================================================
// 7. AMONG US ESCAPE ROOM TASKS, RIDDLES & CHAINED PUZZLES
// ============================================================================
let activeInterval = null;
let activeMiniGameRaf = null;
let activeEndTimeout = null;

function clearActiveMiniGame() {
  if (activeInterval) {
    clearInterval(activeInterval);
    activeInterval = null;
  }
  if (activeMiniGameRaf) {
    cancelAnimationFrame(activeMiniGameRaf);
    activeMiniGameRaf = null;
  }
  if (activeEndTimeout) {
    clearTimeout(activeEndTimeout);
    activeEndTimeout = null;
  }
  const c = document.querySelector("#modal-body canvas");
  if (c && c._cleanup) {
    c._cleanup();
    c._cleanup = null;
  }
  const bodyEl = document.getElementById("modal-body");
  if (bodyEl && bodyEl._cleanup) {
    bodyEl._cleanup();
    bodyEl._cleanup = null;
  }
}

function getCanvasPointer(canvasEl, evt) {
  const rect = canvasEl.getBoundingClientRect();
  const clientX = evt.touches ? evt.touches[0].clientX : evt.clientX;
  const clientY = evt.touches ? evt.touches[0].clientY : evt.clientY;
  return {
    x: (clientX - rect.left) * (canvasEl.width / Math.max(1, rect.width)),
    y: (clientY - rect.top) * (canvasEl.height / Math.max(1, rect.height))
  };
}

function bindPointerDrag(canvasEl, { onDown, onMove, onUp }) {
  const handleDown = e => {
    if (e.cancelable) e.preventDefault();
    onDown(getCanvasPointer(canvasEl, e));
  };
  const handleMove = e => {
    if (e.touches && e.touches.length === 0) return;
    onMove(getCanvasPointer(canvasEl, e));
  };
  const handleUp = () => onUp();

  canvasEl.addEventListener("mousedown", handleDown);
  window.addEventListener("mousemove", handleMove);
  window.addEventListener("mouseup", handleUp);

  canvasEl.addEventListener("touchstart", handleDown, { passive: false });
  window.addEventListener("touchmove", handleMove, { passive: false });
  window.addEventListener("touchend", handleUp);

  canvasEl._cleanup = () => {
    canvasEl.removeEventListener("mousedown", handleDown);
    canvasEl.removeEventListener("touchstart", handleDown);
    window.removeEventListener("mousemove", handleMove);
    window.removeEventListener("mouseup", handleMove);
    window.removeEventListener("touchmove", handleMove);
    window.removeEventListener("touchend", handleUp);
  };
}

function drawScrew(g, x, y, r = 7) {
  g.save();
  g.fillStyle = "#94a3b8";
  g.strokeStyle = "#090d16";
  g.lineWidth = 2.5;
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
  g.stroke();

  g.beginPath();
  g.moveTo(x - r * 0.55, y - r * 0.55);
  g.lineTo(x + r * 0.55, y + r * 0.55);
  g.stroke();
  g.restore();
}

function drawAmongUsPanel(g, x, y, w, h, fill = "#334155", screws = true) {
  g.save();
  g.fillStyle = fill;
  g.strokeStyle = "#090d16";
  g.lineWidth = 4;
  g.beginPath();
  g.roundRect(x, y, w, h, 14);
  g.fill();
  g.stroke();

  g.strokeStyle = "rgba(255, 255, 255, 0.16)";
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(x + 12, y + 4);
  g.lineTo(x + w - 12, y + 4);
  g.stroke();

  if (screws) {
    drawScrew(g, x + 16, y + 16);
    drawScrew(g, x + w - 16, y + 16);
    drawScrew(g, x + 16, y + h - 16);
    drawScrew(g, x + w - 16, y + h - 16);
  }
  g.restore();
}

function drawCautionSticker(g, x, y, w, h, text = "CAUTION") {
  g.save();
  g.translate(x, y);
  g.fillStyle = "#facc15";
  g.strokeStyle = "#090d16";
  g.lineWidth = 2.5;
  g.beginPath();
  g.roundRect(0, 0, w, h, 5);
  g.fill();
  g.stroke();

  g.fillStyle = "#090d16";
  g.font = "900 10px sans-serif";
  g.textAlign = "center";
  g.fillText(text, w / 2, h / 2 + 3.5);
  g.restore();
}

function drawTaskCompletedBanner(g, w, h, progress) {
  if (progress <= 0) return;
  const ease = Math.min(1, progress * 6);
  const scale = 0.6 + ease * 0.4;

  g.save();
  g.fillStyle = `rgba(9, 13, 22, ${0.55 * ease})`;
  g.fillRect(0, 0, w, h);

  g.translate(w / 2, h / 2);
  g.scale(scale, scale);

  g.fillStyle = "#22c55e";
  g.strokeStyle = "#090d16";
  g.lineWidth = 6;
  g.beginPath();
  g.roundRect(-240, -48, 480, 96, 18);
  g.fill();
  g.stroke();

  g.fillStyle = "#ffffff";
  g.strokeStyle = "#090d16";
  g.lineWidth = 6;
  g.font = "900 38px sans-serif";
  g.textAlign = "center";
  g.strokeText("TASK COMPLETED!", 0, 14);
  g.fillText("TASK COMPLETED!", 0, 14);
  g.restore();
}

function createParticleSystem() {
  const particles = [];
  return {
    burst(x, y, color = "#facc15", count = 22) {
      for (let i = 0; i < count; i++) {
        const ang = (Math.PI * 2 * i) / count + Math.random() * 0.4;
        const spd = 1.8 + Math.random() * 4.5;
        particles.push({
          x, y,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          gravity: 0.08,
          life: 1,
          decay: 0.028,
          size: 3.5 + Math.random() * 4,
          color
        });
      }
    },
    emitSteam(x, y) {
      particles.push({
        x: x + (Math.random() - 0.5) * 70,
        y,
        vx: (Math.random() - 0.5) * 0.4,
        vy: -0.9 - Math.random() * 0.7,
        gravity: -0.01,
        life: 0.85,
        decay: 0.016,
        size: 7 + Math.random() * 8,
        color: "rgba(255, 255, 255, 0.4)"
      });
    },
    updateAndDraw(g) {
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.x += p.vx;
        p.y += p.vy;
        p.vy += p.gravity;
        p.life -= p.decay;
        if (p.life <= 0) {
          particles.splice(i, 1);
          continue;
        }
        g.save();
        g.globalAlpha = Math.max(0, p.life);
        g.fillStyle = p.color;
        g.beginPath();
        g.arc(p.x, p.y, p.size * p.life, 0, Math.PI * 2);
        g.fill();
        g.restore();
      }
    }
  };
}

function drawCelOrnament(g, type, x, y, scale = 1, tilt = 0, lifted = false) {
  g.save();
  g.translate(x, y);
  g.rotate(tilt);
  g.scale(scale, scale);

  if (lifted) {
    g.shadowColor = "rgba(0, 0, 0, 0.7)";
    g.shadowBlur = 16;
    g.shadowOffsetY = 12;
  }

  g.strokeStyle = "#090d16";
  g.lineWidth = 3.2;

  if (type === "star") {
    g.fillStyle = "#facc15";
    g.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? 22 : 10;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      if (i === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.stroke();
  } else if (type === "red" || type === "gold") {
    const isRed = type === "red";
    g.fillStyle = "#cbd5e1";
    g.fillRect(-5, -21, 10, 6);
    g.strokeRect(-5, -21, 10, 6);

    g.fillStyle = isRed ? "#ef4444" : "#eab308";
    g.beginPath();
    g.arc(0, 0, 17, 0, Math.PI * 2);
    g.fill();
    g.stroke();

    g.fillStyle = isRed ? "#b91c1c" : "#ca8a04";
    g.beginPath();
    g.arc(2, 2, 14, 0, Math.PI * 0.85);
    g.fill();

    g.fillStyle = "#ffffff";
    g.beginPath();
    g.ellipse(-6, -6, 5, 2.8, -0.5, 0, Math.PI * 2);
    g.fill();
  } else if (type === "cane") {
    g.lineCap = "round";
    g.lineWidth = 12;
    g.strokeStyle = "#090d16";
    g.beginPath();
    g.moveTo(5, 16);
    g.lineTo(5, -5);
    g.arc(-4, -5, 9, 0, Math.PI, true);
    g.stroke();

    g.lineWidth = 7;
    g.strokeStyle = "#ffffff";
    g.stroke();

    g.setLineDash([5, 6]);
    g.strokeStyle = "#ef4444";
    g.stroke();
    g.setLineDash([]);
  } else if (type === "gift") {
    g.fillStyle = "#dc2626";
    g.beginPath();
    g.ellipse(-9, 0, 11, 7, -0.3, 0, Math.PI * 2);
    g.ellipse(9, 0, 11, 7, 0.3, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = "#facc15";
    g.beginPath();
    g.arc(0, 0, 6, 0, Math.PI * 2);
    g.fill();
    g.stroke();
  } else if (type === "snowman") {
    g.fillStyle = "#ffffff";
    g.beginPath();
    g.arc(0, 7, 11, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.beginPath();
    g.arc(0, -7, 8, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    g.fillStyle = "#ef4444";
    g.fillRect(-7, -1, 14, 4);
  }

  g.restore();
}

function renderTaskSidebar() {
  const ul = document.getElementById("task-list");
  if (!ul) return;
  ul.innerHTML = "";
  TASK_STATIONS.forEach(st => {
    const li = document.createElement("li");
    li.className = (st.done ? "done " : "") + (st.chain ? "chain-item" : "");
    li.textContent = `${st.done ? "✅" : st.chain ? "🔗" : "🔸"} [${st.room}] ${st.title}`;
    ul.appendChild(li);
  });

  const esc = roomState.escape;
  const invBox = document.querySelector(".coop-tip");
  if (invBox) {
    const unlockedHallCount = HALL_RED_DOORS.filter(d => isHallDoorUnlockedByGM(d.id)).length;
    invBox.innerHTML = `
      <strong style="color:#facc15;">🎒 TEAM ESCAPE INVENTORY</strong><br/>
- Lockers Safe PIN: <strong>${esc.wiresRevealed ? esc.safeCode : "??? (Fix Wiring)"}</strong><br/>
- Locker Door: <strong>${esc.lockerDoorUnlocked ? "🔓 OPEN" : "🔒 CLOSED"}</strong><br/>
- Golden Server Key: <strong>${esc.goldenKeyCollected ? "🔑 COLLECTED" : "🔒 Locked in Lockers"}</strong><br/>
- Fuel Tank Color: <strong>${esc.scannerRevealed ? esc.fuelColor : "??? (Auditório 1)"}</strong><br/>
- Holiday Letters: <strong>${roomState.lettersPrepared ? "✉️ READY TO SEND" : "📦 Prep in Storage"}</strong><br/>
- Hall Doors (GM): <strong>${unlockedHallCount}/${HALL_RED_DOORS.length} Open</strong><br/>
- Full Map / Radar: <strong>[P] Overview · [M] Radar</strong>
    `;
  }
}

function openClueModal(clue) {
  clearActiveMiniGame();
  activeModalTask = clue;
  const modal = document.getElementById("task-modal");
  if (!modal) return;
  document.getElementById("modal-title").textContent = `🔍 ${clue.title} (${clue.room})`;
  document.getElementById("modal-desc").textContent = "Share this clue in the Live Chat!";
  document.getElementById("modal-body").innerHTML = `<div class="clue-note">${escapeHtml(clue.clueText)}</div>`;
  modal.classList.remove("hidden");
}

function openCipherModal() {
  clearActiveMiniGame();
  activeModalTask = CIPHER_TERMINAL;
  const modal = document.getElementById("task-modal");
  if (!modal) return;
  document.getElementById("modal-title").textContent = "🔐 Master Holiday Cipher";
  document.getElementById("modal-desc").textContent = "Combine the 3 clues hidden across the office (Word 1 + Word 2 + PIN):";

  const body = document.getElementById("modal-body");
  body.innerHTML = `
    <div class="rack-shell" style="max-width:500px;margin:0 auto;width:100%;display:flex;flex-direction:column;gap:12px;">
      <input type="text" id="cipher-w1" placeholder="Word 1" autocomplete="off" />
      <input type="text" id="cipher-w2" placeholder="Word 2" autocomplete="off" />
      <input type="text" id="cipher-pin" placeholder="4-digit PIN" maxlength="4" autocomplete="off" />
      <button id="btn-submit-cipher" class="btn-primary">Unlock Holiday Mainframe (+4 pts)</button>
    </div>
  `;
  modal.classList.remove("hidden");

  let solved = false;
  document.getElementById("btn-submit-cipher").onclick = () => {
    if (solved) return;
    const w1 = document.getElementById("cipher-w1").value.trim().toUpperCase();
    const w2 = document.getElementById("cipher-w2").value.trim().toUpperCase();
    const pin = document.getElementById("cipher-pin").value.trim();

    if (w1 === "SANTA" && w2 === "SLEIGH" && pin === "2026") {
      solved = true;
      roomState.cipherSolved = true;
      body.innerHTML = `<div class="clue-note" style="background:#14532d;color:#4ade80;">✅ MASTER CIPHER UNLOCKED!<br/><span style="font-size:1rem;color:#fff;">Holiday Mainframe Override Activated (+4 pts)</span></div>`;
      renderTaskSidebar();
      if (isFirebaseReady) db.ref("roomState/cipherSolved").set(true);
      incrementGlobalProgress(4, `🔐 ${myPlayer.name} cracked the Master Holiday Cipher (+4 pts)!`);
      activeEndTimeout = setTimeout(closeTaskModal, 3000);
    } else {
      body.classList.remove("shake-anim");
      void body.offsetWidth;
      body.classList.add("shake-anim");
    }
  };
}

function openLaunchConsoleModal() {
  clearActiveMiniGame();
  activeModalTask = LAUNCH_CONSOLE;
  const modal = document.getElementById("task-modal");
  if (!modal) return;
  document.getElementById("modal-title").textContent = "🚀 North Pole Sleigh Launch Console";
  document.getElementById("modal-desc").textContent = "Complete all Escape Room locks and ensure the crew is ready at the Sleigh Console to launch!";

  const esc = roomState.escape;
  const elig = evaluateChristmasLaunchEligibility();
  const crewTasksOk = elig.minimumMet;
  const allLocksReady = esc.mainframeUnlocked && esc.fuelRestored && crewTasksOk;

  const launchBox = getStationBox(LAUNCH_CONSOLE);
  const allPlayers = getAllParticipantsList();
  const nearbyCount = allPlayers.filter(p => Math.hypot(p.x - launchBox.cx, p.y - launchBox.cy) < 120).length;
  const minRequired = isFirebaseReady && Object.keys(remotePlayers).length > 0 ? 2 : 1;

  const body = document.getElementById("modal-body");
  body.innerHTML = `
    <div class="rack-shell" style="max-width:560px;margin:0 auto;width:100%;display:flex;flex-direction:column;gap:12px;">
      <div style="background:#090d16;padding:14px;border-radius:10px;display:flex;flex-direction:column;gap:8px;font-weight:800;font-size:0.95rem;">
        <div>${esc.mainframeUnlocked ? "✅" : "🔒"} Chain 1: Golden Key & Northeast Bays Mainframe</div>
        <div>${esc.fuelRestored ? "✅" : "🔒"} Chain 2: Elf Scanner & Manutenção Fuel Vault</div>
        <div>${crewTasksOk ? "✅" : "🔒"} Crew Holiday Tasks: ${crewTasksOk ? "Completed" : "In Progress"}</div>
        <div style="color:#38bdf8;">👥 Crew at Sleigh Pad: ${nearbyCount} / ${minRequired} required</div>
      </div>
      <button id="btn-launch-sleigh" class="btn-primary" style="font-size:1.15rem;padding:16px;opacity:${allLocksReady && nearbyCount >= minRequired ? "1" : "0.45"};">
        ${esc.sleighLaunched ? "🎉 SLEIGH ALREADY LAUNCHED!" : "🚀 INITIATE CHRISTMAS LAUNCH!"}
      </button>
    </div>
  `;
  modal.classList.remove("hidden");

  document.getElementById("btn-launch-sleigh").onclick = () => {
    if (roomState.escape.sleighLaunched) return;
    if (!allLocksReady || nearbyCount < minRequired) {
      body.classList.remove("shake-anim");
      void body.offsetWidth;
      body.classList.add("shake-anim");
      return;
    }
    triggerChristmasLaunch({ fromGM: false });
    body.innerHTML = `<div class="clue-note" style="background:#14532d;color:#facc15;font-size:1.45rem;">🎅🚀 CHRISTMAS IS SAVED!<br/><span style="font-size:1.05rem;color:#fff;">Santa's Sleigh has launched into the night sky!</span></div>`;
    activeEndTimeout = setTimeout(closeTaskModal, 3200);
  };
}

function renderGiftWrappingGame(station, desc, body) {
  desc.textContent = "Drag the materials onto the conveyor box in order: 1. Red Foil → 2. Gold Ribbon → 3. Gift Tag:";
  const wrap = document.createElement("div");
  wrap.className = "drag-canvas-stage";
  const c = document.createElement("canvas");
  c.width = 780;
  c.height = 380;
  wrap.appendChild(c);
  body.appendChild(wrap);

  const fx = createParticleSystem();
  const materials = [
    { step: 0, icon: "🟥", label: "1. RED FOIL",    homeX: 150, homeY: 92,  x: 150, y: 92,  scale: 1, used: false },
    { step: 1, icon: "🎀", label: "2. GOLD RIBBON", homeX: 150, homeY: 190, x: 150, y: 190, scale: 1, used: false },
    { step: 2, icon: "🏷️", label: "3. NAME TAG",    homeX: 150, homeY: 288, x: 150, y: 288, scale: 1, used: false }
  ];
  let currentStep = 0;
  let draggingMat = null;
  let pointerPos = { x: 0, y: 0 };
  let boxBounce = 0;
  let winStart = 0;

  bindPointerDrag(c, {
    onDown(pt) {
      if (winStart > 0) return;
      draggingMat = materials.find(m => !m.used && Math.abs(pt.x - m.x) < 95 && Math.abs(pt.y - m.y) < 32) || null;
      if (draggingMat) pointerPos = pt;
    },
    onMove(pt) {
      if (draggingMat) pointerPos = pt;
    },
    onUp() {
      if (!draggingMat) return;
      const onBox = draggingMat.x > 340 && draggingMat.x < 710 && draggingMat.y > 40 && draggingMat.y < 325;
      if (onBox && draggingMat.step === currentStep) {
        draggingMat.used = true;
        currentStep++;
        boxBounce = 1;
        fx.burst(525, 175, "#facc15", 26);
      }
      draggingMat = null;
    }
  });

  function animateWrap() {
    const g = c.getContext("2d");
    const rollerOffset = (Date.now() * 0.05) % 36;
    g.clearRect(0, 0, c.width, c.height);

    drawAmongUsPanel(g, 14, 14, 752, 352, "#1e293b", true);

    g.fillStyle = "#0f172a";
    g.strokeStyle = "#090d16";
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(330, 232, 390, 48, 22);
    g.fill();
    g.stroke();

    for (let rx = 355; rx <= 695; rx += 42) {
      g.fillStyle = "#64748b";
      g.beginPath();
      g.arc(rx, 256, 12, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }
    g.fillStyle = "#facc15";
    for (let mx = 350 + rollerOffset; mx < 690; mx += 36) {
      g.fillRect(mx, 234, 10, 4);
    }

    boxBounce *= 0.85;
    const bScale = 1 + boxBounce * 0.16;
    g.save();
    g.translate(525, 175);
    g.scale(bScale, bScale);

    g.fillStyle = currentStep === 0 ? "#b45309" : "#dc2626";
    g.strokeStyle = "#090d16";
    g.lineWidth = 4;
    g.beginPath();
    g.roundRect(-70, -45, 140, 100, 10);
    g.fill();
    g.stroke();

    g.fillStyle = currentStep === 0 ? "#d97706" : "#ef4444";
    g.beginPath();
    g.roundRect(-78, -64, 156, 26, 6);
    g.fill();
    g.stroke();

    if (currentStep >= 2) {
      g.fillStyle = "#facc15";
      g.fillRect(-14, -64, 28, 119);
      g.strokeRect(-14, -64, 28, 119);
      g.beginPath();
      g.ellipse(-20, -76, 20, 11, -0.3, 0, Math.PI * 2);
      g.ellipse(20, -76, 20, 11, 0.3, 0, Math.PI * 2);
      g.fill();
      g.stroke();
    }

    if (currentStep >= 3) {
      g.save();
      g.translate(42, -44);
      g.rotate(0.25);
      g.fillStyle = "#fef08a";
      g.beginPath();
      g.roundRect(0, 0, 50, 28, 5);
      g.fill();
      g.stroke();
      g.fillStyle = "#090d16";
      g.font = "900 11px sans-serif";
      g.fillText("VIP 🎄", 25, 18);
      g.restore();
    }
    g.restore();

    const statusLabels = [
      "STEP 1: DRAG RED FOIL TO BOX",
      "STEP 2: DRAG GOLD RIBBON TO BOX",
      "STEP 3: DRAG NAME TAG TO BOX",
      "GIFT READY FOR DISPATCH!"
    ];
    g.fillStyle = "#f8fafc";
    g.font = "900 14px sans-serif";
    g.textAlign = "center";
    g.fillText(statusLabels[currentStep], 525, 315);

    materials.forEach(m => {
      if (m.used) return;
      const destX = draggingMat === m ? pointerPos.x : m.homeX;
      const destY = draggingMat === m ? pointerPos.y : m.homeY;
      const destS = draggingMat === m ? 1.12 : 1;
      m.x += (destX - m.x) * 0.32;
      m.y += (destY - m.y) * 0.32;
      m.scale += (destS - m.scale) * 0.25;

      g.save();
      g.translate(m.x, m.y);
      g.scale(m.scale, m.scale);
      g.fillStyle = m.step === currentStep ? "#334155" : "#0f172a";
      g.strokeStyle = "#090d16";
      g.lineWidth = 3.5;
      g.beginPath();
      g.roundRect(-98, -28, 196, 56, 12);
      g.fill();
      g.stroke();
      g.fillStyle = "#fff";
      g.font = "900 14px sans-serif";
      g.fillText(`${m.icon} ${m.label}`, 0, 5);
      g.restore();
    });

    fx.updateAndDraw(g);

    if (currentStep === 3) {
      if (!winStart) winStart = Date.now();
      const elapsed = (Date.now() - winStart) / 3000;
      drawTaskCompletedBanner(g, c.width, c.height, elapsed);
      if (elapsed >= 1) {
        completeTask(station);
        return;
      }
    }
    activeMiniGameRaf = requestAnimationFrame(animateWrap);
  }
  activeMiniGameRaf = requestAnimationFrame(animateWrap);
}

function renderLockerDoorPanelGame(station, desc, body) {
  const esc = roomState.escape || {};
  const expectedPin = String(esc.safeCode || "").trim();
  const alreadyUnlocked = Boolean(esc.lockerDoorUnlocked);

  desc.textContent = alreadyUnlocked
    ? "Locker door is already open! Proceed to Organizing Christmas Costumes."
    : "Type the Lockers Safe PIN using the keypad below.";

  const shell = document.createElement("div");
  shell.style.cssText = "max-width:340px;margin:0 auto;width:100%;display:flex;flex-direction:column;align-items:center;gap:12px;text-align:center;";
  body.appendChild(shell);

  if (alreadyUnlocked) {
    shell.innerHTML = `
      <div class="clue-note" style="background:#14532d;color:#4ade80;width:100%;">
        🔓 LOCKER DOOR UNLOCKED!
      </div>
    `;
    activeEndTimeout = setTimeout(() => completeTask(station), 1200);
    return;
  }

  const pinHint = (!esc.wiresRevealed || !expectedPin)
    ? `<div style="font-size:0.82rem;color:#fca5a5;font-weight:700;">⚠️ Wiring PIN not revealed yet (complete Fix Wiring [Chain 1A] for real code).</div>`
    : `<div style="font-size:0.82rem;color:#86efac;font-weight:700;">✅ Safe PIN revealed from Wiring.</div>`;

  shell.innerHTML = `
    ${pinHint}
    <div id="locker-keypad-display" style="width:100%;padding:10px 12px;border-radius:10px;border:2px solid #facc15;background:#090d16;color:#facc15;font-size:1.5rem;font-weight:900;letter-spacing:8px;">----</div>
    <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:8px;width:100%;">
      ${["1","2","3","4","5","6","7","8","9","CLR","0","OK"].map(k => `
        <button type="button" data-key="${k}" class="sortable-item" style="justify-content:center;padding:12px 0;font-size:1.05rem;font-weight:900;">${k}</button>
      `).join("")}
    </div>
    <div id="locker-door-feedback" style="min-height:20px;font-size:0.9rem;font-weight:800;color:#fca5a5;"></div>
  `;

  const display = shell.querySelector("#locker-keypad-display");
  const feedback = shell.querySelector("#locker-door-feedback");
  let typedPin = "";

  const syncDisplay = () => {
    display.textContent = typedPin || "----";
  };

  shell.querySelectorAll("[data-key]").forEach(btn => {
    btn.onclick = () => {
      const key = btn.getAttribute("data-key");
      if (key === "CLR") {
        typedPin = "";
        feedback.textContent = "";
        syncDisplay();
        return;
      }
      if (key === "OK") {
        if (!expectedPin || typedPin.trim() !== expectedPin) {
          feedback.textContent = "❌ Wrong PIN.";
          typedPin = "";
          syncDisplay();
          return;
        }
        updateEscapeState({ lockerDoorUnlocked: true });
        if (typeof isFirebaseReady !== "undefined" && isFirebaseReady && typeof db !== "undefined") {
          db.ref("roomState/escape/lockerDoorUnlocked").set(true);
        }
        feedback.style.color = "#4ade80";
        feedback.textContent = "🔓 Unlocked!";
        activeEndTimeout = setTimeout(() => completeTask(station), 1200);
        return;
      }
      if (typedPin.length < 8) {
        typedPin += key;
        syncDisplay();
      }
    };
  });
}

function renderCostumeMatchGame(station, desc, body) {
  desc.textContent = "Drag the items from the Locker to the corresponding slot for each outfit (or click on the item and the slot)!";

  const costumes = [
    { id: "santa",    label: "🎅 Santa Claus",   accent: "#ef4444" },
    { id: "elf",      label: "🧝 Christmas Elf", accent: "#22c55e" },
    { id: "reindeer", label: "🦌 Reindeer",      accent: "#f59e0b" },
    { id: "grinch",   label: "💚 Grinch",        accent: "#84cc16" }
  ];

  const slots = [
    { key: "hat",   label: "Hat" },
    { key: "shirt", label: "Coat" },
    { key: "pants", label: "Pants" },
    { key: "shoes", label: "Shoes" }
  ];

  const poolPieces = [];
  costumes.forEach(c => {
    slots.forEach(s => {
      const spriteSrc = NEW_TASK_SPRITES.costumes[c.id][s.key];
      poolPieces.push({
        id: `${c.id}_${s.key}`,
        costumeId: c.id,
        costumeLabel: c.label,
        slotKey: s.key,
        slotLabel: s.label,
        spriteSrc,
        accent: c.accent,
        matched: false
      });
    });
  });
  poolPieces.sort(() => Math.random() - 0.5);

  let selectedPieceId = null;
  let solved = false;
  let activeDrag = null;

  const shell = document.createElement("div");
  shell.className = "rack-shell";
  shell.style.cssText = "max-width:980px;margin:0 auto;width:100%;box-sizing:border-box;display:flex;flex-direction:column;gap:12px;";
  body.appendChild(shell);

  const statusBar = document.createElement("div");
  statusBar.style.cssText = "background:#090d16;color:#facc15;padding:10px 14px;border-radius:10px;font-weight:900;font-size:0.9rem;display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;";
  shell.appendChild(statusBar);

  const groupsGrid = document.createElement("div");
  groupsGrid.style.cssText = "display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;";
  shell.appendChild(groupsGrid);

  const rackTitle = document.createElement("div");
  rackTitle.style.cssText = "font-size:0.84rem;font-weight:800;color:#e2e8f0;";
  rackTitle.textContent = "Items in the Locker (drag to the slot or click to select):";
  shell.appendChild(rackTitle);

  const poolGrid = document.createElement("div");
  poolGrid.style.cssText = "display:grid;grid-template-columns:repeat(auto-fill,minmax(108px,1fr));gap:8px;padding-right:0;";
  shell.appendChild(poolGrid);

  const ghost = document.createElement("div");
  ghost.style.cssText = `
    position:fixed;left:0;top:0;z-index:9999;pointer-events:none;display:none;
    transform:translate(-50%,-50%) scale(1.06);
    background:rgba(15,23,42,0.95);border:3px solid #facc15;border-radius:12px;
    padding:6px 8px;box-shadow:0 12px 28px rgba(0,0,0,0.55);
    flex-direction:column;align-items:center;gap:4px;
  `;
  const ghostImg = document.createElement("img");
  ghostImg.style.cssText = "width:76px;height:76px;object-fit:contain;";
  const ghostLabel = document.createElement("span");
  ghostLabel.style.cssText = "font-size:0.72rem;font-weight:900;color:#facc15;white-space:nowrap;";
  ghost.appendChild(ghostImg);
  ghost.appendChild(ghostLabel);
  document.body.appendChild(ghost);

  function attachSpriteFallback(imgEl, pieceObj) {
    imgEl.onerror = () => {
      if (imgEl.dataset.fallbackApplied) return;
      imgEl.dataset.fallbackApplied = "1";
      const fallbackSvg = encodeURIComponent(
        `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 96 96">
          <rect width="96" height="96" rx="14" fill="#1e293b" stroke="#facc15" stroke-width="3"/>
          <text x="48" y="44" text-anchor="middle" fill="#facc15" font-size="13" font-family="sans-serif" font-weight="900">${pieceObj.costumeId.toUpperCase()}</text>
          <text x="48" y="66" text-anchor="middle" fill="#e2e8f0" font-size="12" font-family="sans-serif" font-weight="700">${pieceObj.slotLabel}</text>
        </svg>`
      );
      imgEl.src = `data:image/svg+xml,${fallbackSvg}`;
    };
  }

  function tryPlacePieceOnSlot(pieceId, costumeId, slotKey) {
    if (solved) return false;
    const piece = poolPieces.find(p => p.id === pieceId);
    if (!piece || piece.matched) return false;

    if (piece.costumeId === costumeId && piece.slotKey === slotKey) {
      piece.matched = true;
      selectedPieceId = null;

      if (poolPieces.every(p => p.matched) && !station.done) {
        updateEscapeState({ safeOpened: true, goldenKeyCollected: true });
        pushSystemEvent(`🎄 ${myPlayer.name} organized all Christmas costumes in the Locker and found the GOLDEN SERVER KEY!`);
      }
      refreshUI();

      if (poolPieces.every(p => p.matched) && !solved) {
        solved = true;
        ghost.style.display = "none";
        shell.innerHTML = `
          <div class="clue-note" style="background:#14532d;color:#facc15;">
            🎄 ORGANIZED COSTUMES & GOLDEN KEY COLLECTED!<br/>
            <span style="font-size:1rem;color:#ffffff;">Santa Claus, Christmas Elf, Reindeer and Grinch Ready!</span>
          </div>
        `;
        activeEndTimeout = setTimeout(() => completeTask(station), 2400);
      }
      return true;
    }

    selectedPieceId = null;
    shell.classList.remove("shake-anim");
    void shell.offsetWidth;
    shell.classList.add("shake-anim");
    refreshUI();
    return false;
  }

  const onWindowPointerMove = e => {
    if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
    const dx = e.clientX - activeDrag.startX;
    const dy = e.clientY - activeDrag.startY;
    if (Math.hypot(dx, dy) > 6) activeDrag.moved = true;
    if (!activeDrag.moved) return;

    ghost.style.display = "flex";
    ghost.style.left = `${e.clientX}px`;
    ghost.style.top = `${e.clientY}px`;
  };

  const onWindowPointerUp = e => {
    if (!activeDrag || e.pointerId !== activeDrag.pointerId) return;
    const dragInfo = activeDrag;
    activeDrag = null;
    ghost.style.display = "none";

    if (!dragInfo.moved) {
      selectedPieceId = selectedPieceId === dragInfo.pieceId ? null : dragInfo.pieceId;
      refreshUI();
      return;
    }

    const targetEl = document.elementFromPoint(e.clientX, e.clientY);
    const slotEl = targetEl ? targetEl.closest("[data-costume-id][data-slot-key]") : null;
    if (slotEl) {
      tryPlacePieceOnSlot(
        dragInfo.pieceId,
        slotEl.getAttribute("data-costume-id"),
        slotEl.getAttribute("data-slot-key")
      );
    }
  };

  window.addEventListener("pointermove", onWindowPointerMove);
  window.addEventListener("pointerup", onWindowPointerUp);
  window.addEventListener("pointercancel", onWindowPointerUp);

  body._cleanup = () => {
    window.removeEventListener("pointermove", onWindowPointerMove);
    window.removeEventListener("pointerup", onWindowPointerUp);
    window.removeEventListener("pointercancel", onWindowPointerUp);
    if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
  };

  function refreshUI() {
    const matchedCount = poolPieces.filter(p => p.matched).length;
    statusBar.innerHTML = `
      <span>${selectedPieceId ? "🎯 Click on the correct slot for Hat, Coat, Pants, or Shoes!" : "🧩 Drag or select an item from the Locker"}</span>
      <span style="color:#4ade80;">ORGANIZED: ${matchedCount} / ${poolPieces.length}</span>
    `;

    groupsGrid.innerHTML = "";
    costumes.forEach(c => {
      const box = document.createElement("div");
      box.style.cssText = "background:#0f172a;border:3px solid #090d16;border-radius:12px;padding:8px;min-width:0;";
      box.innerHTML = `<div style="font-weight:900;font-size:0.9rem;color:${c.accent};margin-bottom:6px;">${c.label}</div>`;

      const miniRow = document.createElement("div");
      miniRow.style.cssText = "display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:6px;";

      slots.forEach(s => {
        const placed = poolPieces.find(p => p.costumeId === c.id && p.slotKey === s.key && p.matched);
        const spriteSrc = NEW_TASK_SPRITES.costumes[c.id][s.key];

        const slotBtn = document.createElement("button");
        slotBtn.type = "button";
        slotBtn.setAttribute("data-costume-id", c.id);
        slotBtn.setAttribute("data-slot-key", s.key);
        slotBtn.style.cssText = `
          padding:6px 4px;
          border-radius:10px;
          border:2.5px solid ${placed ? "#22c55e" : "#1e293b"};
          background:${placed ? "#052e16" : "#1e293b"};
          color:${placed ? "#86efac" : "#cbd5e1"};
          cursor:pointer;
          display:flex;
          flex-direction:column;
          align-items:center;
          gap:4px;
          min-height:98px;
          min-width:0;
        `;

        const img = document.createElement("img");
        img.src = spriteSrc;
        img.alt = `${c.label} - ${s.label}`;
        img.style.cssText = `
          width:60px;
          height:60px;
          object-fit:contain;
          opacity:${placed ? "1" : "0.24"};
          filter:${placed ? "drop-shadow(0 2px 6px rgba(34,197,94,0.45))" : "grayscale(100%)"};
          pointer-events:none;
        `;
        attachSpriteFallback(img, { costumeId: c.id, slotLabel: s.label });

        const lbl = document.createElement("span");
        lbl.style.cssText = "font-size:0.7rem;font-weight:900;line-height:1.1;text-align:center;";
        lbl.textContent = placed ? `✅ ${s.label}` : s.label;

        slotBtn.appendChild(img);
        slotBtn.appendChild(lbl);

        slotBtn.onclick = () => {
          if (solved || placed || !selectedPieceId) return;
          tryPlacePieceOnSlot(selectedPieceId, c.id, s.key);
        };
        miniRow.appendChild(slotBtn);
      });

      box.appendChild(miniRow);
      groupsGrid.appendChild(box);
    });

    poolGrid.innerHTML = "";
    poolPieces.forEach(p => {
      if (p.matched) return;
      const isSel = selectedPieceId === p.id;
      const btn = document.createElement("button");
      btn.type = "button";
      btn.style.cssText = `
        padding:8px 6px;
        border-radius:12px;
        border:3px solid ${isSel ? "#facc15" : "#090d16"};
        background:${isSel ? "#1d4ed8" : "#1e293b"};
        color:#fff;
        cursor:grab;
        touch-action:none;
        display:flex;
        flex-direction:column;
        align-items:center;
        gap:4px;
        min-width:0;
        box-shadow:${isSel ? "0 0 14px rgba(250,204,21,0.55)" : "0 4px 10px rgba(0,0,0,0.35)"};
      `;

      const img = document.createElement("img");
      img.src = p.spriteSrc;
      img.alt = `${p.costumeLabel} ${p.slotLabel}`;
      img.style.cssText = "width:70px;height:70px;object-fit:contain;pointer-events:none;";
      attachSpriteFallback(img, p);

      const tag = document.createElement("span");
      tag.style.cssText = "font-size:0.7rem;font-weight:900;color:#f8fafc;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%;";
      tag.textContent = `${p.costumeLabel.split(" ")[0]} ${p.slotLabel}`;

      btn.appendChild(img);
      btn.appendChild(tag);

      btn.addEventListener("pointerdown", e => {
        if (solved || (e.button !== 0 && e.pointerType === "mouse")) return;
        e.preventDefault();
        activeDrag = {
          pieceId: p.id,
          pointerId: e.pointerId,
          startX: e.clientX,
          startY: e.clientY,
          moved: false
        };
        ghostImg.src = p.spriteSrc;
        attachSpriteFallback(ghostImg, p);
        ghostLabel.textContent = `${p.costumeLabel.split(" ")[0]} ${p.slotLabel}`;
      });

      poolGrid.appendChild(btn);
    });
  }

  refreshUI();
}

function renderLettersPrepGame(station, desc, body) {
  desc.textContent = "Storage Room — Drag the Stamp and Wax Seal onto all 6 Letters, then drop them into the Shipping Box!";

  const wrap = document.createElement("div");
  wrap.className = "drag-canvas-stage";
  const c = document.createElement("canvas");
  c.width = 920;
  c.height = 460;
  wrap.appendChild(c);
  body.appendChild(wrap);

  const fx = createParticleSystem();
  const stampTool = { x: 86, y: 135, r: 52 };
  const waxTool   = { x: 86, y: 310, r: 52 };
  const boxRect   = { x: 645, y: 95, w: 250, h: 315 };

  const colsX = [255, 445];
  const rowsY = [105, 230, 355];
  const letters = Array.from({ length: 6 }, (_, i) => {
    const homeX = colsX[i % 2];
    const homeY = rowsY[Math.floor(i / 2)];
    return {
      id: i + 1,
      label: `Letter #${i + 1}`,
      x: homeX,
      y: homeY,
      homeX,
      homeY,
      stamped: false,
      sealed: false,
      boxed: false
    };
  });

  let draggingMode = null;
  let draggingLetter = null;
  let pointer = { x: 0, y: 0 };
  let boxPulse = 0;
  let winStart = 0;

  const isLetterReady = l => l.stamped && l.sealed;
  const isOverBox = (x, y) =>
    x >= boxRect.x - 16 &&
    x <= boxRect.x + boxRect.w + 16 &&
    y >= boxRect.y - 16 &&
    y <= boxRect.y + boxRect.h + 16;

  bindPointerDrag(c, {
    onDown(pt) {
      if (winStart > 0) return;
      if (Math.hypot(pt.x - stampTool.x, pt.y - stampTool.y) < stampTool.r) {
        draggingMode = "stamp";
        pointer = pt;
        return;
      }
      if (Math.hypot(pt.x - waxTool.x, pt.y - waxTool.y) < waxTool.r) {
        draggingMode = "wax";
        pointer = pt;
        return;
      }
      for (let i = letters.length - 1; i >= 0; i--) {
        const l = letters[i];
        if (!l.boxed && Math.abs(pt.x - l.x) < 72 && Math.abs(pt.y - l.y) < 52) {
          draggingMode = "letter";
          draggingLetter = l;
          pointer = pt;
          return;
        }
      }
    },
    onMove(pt) {
      if (!draggingMode) return;
      pointer = pt;

      if (draggingMode === "stamp") {
        letters.forEach(l => {
          if (!l.boxed && !l.stamped && Math.hypot(pt.x - l.x, pt.y - l.y) < 68) {
            l.stamped = true;
            fx.burst(l.x + 34, l.y - 22, "#38bdf8", 18);
          }
        });
      } else if (draggingMode === "wax") {
        letters.forEach(l => {
          if (!l.boxed && !l.sealed && Math.hypot(pt.x - l.x, pt.y - l.y) < 68) {
            l.sealed = true;
            fx.burst(l.x, l.y + 8, "#ef4444", 20);
          }
        });
      } else if (draggingMode === "letter" && draggingLetter) {
        draggingLetter.x = pt.x;
        draggingLetter.y = pt.y;
      }
    },
    onUp() {
      if (draggingMode === "letter" && draggingLetter) {
        if (isOverBox(draggingLetter.x, draggingLetter.y) && isLetterReady(draggingLetter)) {
          draggingLetter.boxed = true;
          boxPulse = 1;
          fx.burst(boxRect.x + boxRect.w / 2, boxRect.y + 135, "#4ade80", 28);
        } else {
          draggingLetter.x = draggingLetter.homeX;
          draggingLetter.y = draggingLetter.homeY;
        }
      }
      draggingMode = null;
      draggingLetter = null;
    }
  });

  function drawSpriteCentered(g, src, x, y, w, h) {
    const img = getNewTaskImg(src);
    if (img.complete && img.naturalWidth > 0) {
      g.drawImage(img, x - w / 2, y - h / 2, w, h);
      return true;
    }
    return false;
  }

  function drawShippingBox(g, boxedCount, totalCount) {
    const hoveredLetter = draggingMode === "letter" && draggingLetter && isOverBox(draggingLetter.x, draggingLetter.y);
    const hoveredReady = hoveredLetter && isLetterReady(draggingLetter);
    const hoveredBlocked = hoveredLetter && !isLetterReady(draggingLetter);

    boxPulse *= 0.86;
    const scale = 1 + boxPulse * 0.04;

    g.save();
    g.translate(boxRect.x + boxRect.w / 2, boxRect.y + boxRect.h / 2);
    g.scale(scale, scale);
    g.translate(-boxRect.w / 2, -boxRect.h / 2);

    g.fillStyle = "rgba(0,0,0,0.45)";
    g.beginPath();
    g.roundRect(6, 10, boxRect.w, boxRect.h, 20);
    g.fill();

    const grad = g.createLinearGradient(0, 0, 0, boxRect.h);
    grad.addColorStop(0, "#78350f");
    grad.addColorStop(1, "#451a03");
    g.fillStyle = grad;

    let borderColor = "#facc15";
    if (hoveredReady) borderColor = "#4ade80";
    else if (hoveredBlocked) borderColor = "#f87171";

    g.strokeStyle = borderColor;
    g.lineWidth = hoveredLetter ? 5.5 : 4;
    g.beginPath();
    g.roundRect(0, 0, boxRect.w, boxRect.h, 18);
    g.fill();
    g.stroke();

    g.fillStyle = "#991b1b";
    g.fillRect(0, 18, boxRect.w, 12);
    g.fillStyle = "#facc15";
    g.fillRect(boxRect.w / 2 - 14, 0, 28, boxRect.h);

    g.fillStyle = "#090d16";
    g.strokeStyle = "#fde68a";
    g.lineWidth = 2.5;
    g.beginPath();
    g.roundRect(24, 52, boxRect.w - 48, 56, 12);
    g.fill();
    g.stroke();

    g.fillStyle = hoveredReady ? "rgba(74, 222, 128, 0.22)" : "rgba(250, 204, 21, 0.12)";
    g.fillRect(30, 58, boxRect.w - 60, 44);

    g.fillStyle = "#fef08a";
    g.strokeStyle = "#090d16";
    g.lineWidth = 4;
    g.font = "900 18px sans-serif";
    g.textAlign = "center";
    const titleText = `📦 BOX (${boxedCount}/${totalCount})`;
    g.strokeText(titleText, boxRect.w / 2, 86);
    g.fillText(titleText, boxRect.w / 2, 86);

    const stackSlots = Math.min(boxedCount, 6);
    for (let s = 0; s < stackSlots; s++) {
      const sx = 34 + (s % 3) * 64;
      const sy = 148 + Math.floor(s / 3) * 66;
      g.fillStyle = "#fef9c3";
      g.strokeStyle = "#090d16";
      g.lineWidth = 2.5;
      g.beginPath();
      g.roundRect(sx, sy, 54, 40, 6);
      g.fill();
      g.stroke();
      g.fillStyle = "#dc2626";
      g.fillRect(sx + 22, sy + 14, 10, 12);
    }

    g.fillStyle = hoveredBlocked ? "#fca5a5" : hoveredReady ? "#86efac" : "#fde68a";
    g.font = "800 12px sans-serif";
    const helper = hoveredBlocked
      ? "Missing Stamp or Wax!"
      : hoveredReady
        ? "Drop to ship!"
        : "Stamp + Wax → drop here";
    g.fillText(helper, boxRect.w / 2, boxRect.h - 16);

    g.restore();
  }

  function animateLetters() {
    const g = c.getContext("2d");
    g.clearRect(0, 0, c.width, c.height);

    drawAmongUsPanel(g, 14, 14, 892, 432, "#1e293b", true);
    g.fillStyle = "#090d16";
    g.fillRect(30, 34, 860, 392);

    g.fillStyle = "#1e293b";
    g.strokeStyle = draggingMode === "stamp" ? "#facc15" : "#38bdf8";
    g.lineWidth = 3.5;
    g.beginPath();
    g.roundRect(stampTool.x - 48, stampTool.y - 54, 96, 108, 14);
    g.fill();
    g.stroke();
    if (!drawSpriteCentered(g, NEW_TASK_SPRITES.letters.stamp, stampTool.x, stampTool.y - 8, 62, 62)) {
      g.fillStyle = "#fff";
      g.font = "900 13px sans-serif";
      g.textAlign = "center";
      g.fillText("STAMP", stampTool.x, stampTool.y);
    }
    g.fillStyle = "#bae6fd";
    g.font = "900 12px sans-serif";
    g.textAlign = "center";
    g.fillText("STAMP", stampTool.x, stampTool.y + 42);

    g.fillStyle = "#1e293b";
    g.strokeStyle = draggingMode === "wax" ? "#facc15" : "#f87171";
    g.lineWidth = 3.5;
    g.beginPath();
    g.roundRect(waxTool.x - 48, waxTool.y - 54, 96, 108, 14);
    g.fill();
    g.stroke();
    if (!drawSpriteCentered(g, NEW_TASK_SPRITES.letters.wax, waxTool.x, waxTool.y - 8, 62, 62)) {
      g.fillStyle = "#fff";
      g.font = "900 13px sans-serif";
      g.textAlign = "center";
      g.fillText("WAX", waxTool.x, waxTool.y);
    }
    g.fillStyle = "#fecaca";
    g.font = "900 12px sans-serif";
    g.textAlign = "center";
    g.fillText("WAX", waxTool.x, waxTool.y + 42);

    const boxedCount = letters.filter(l => l.boxed).length;
    drawShippingBox(g, boxedCount, letters.length);

    const orderedLetters = [...letters].sort((a, b) => (a === draggingLetter ? 1 : b === draggingLetter ? -1 : 0));
    orderedLetters.forEach(l => {
      if (l.boxed) return;
      const isDragged = draggingLetter === l;
      g.save();
      g.translate(l.x, l.y);
      if (isDragged) g.scale(1.08, 1.08);

      const w = 136;
      const h = 96;
      const drewLetter = drawSpriteCentered(g, NEW_TASK_SPRITES.letters.letter, 0, 0, w, h);
      if (!drewLetter) {
        g.fillStyle = "#f8fafc";
        g.strokeStyle = "#090d16";
        g.lineWidth = 3.5;
        g.beginPath();
        g.roundRect(-w / 2, -h / 2, w, h, 10);
        g.fill();
        g.stroke();
      }

      if (l.stamped) {
        drawSpriteCentered(g, NEW_TASK_SPRITES.letters.stamp, 36, -22, 34, 34);
      }
      if (l.sealed) {
        drawSpriteCentered(g, NEW_TASK_SPRITES.letters.wax, 0, 8, 36, 36);
      }

      g.fillStyle = isLetterReady(l) ? "#4ade80" : "#facc15";
      g.strokeStyle = "#090d16";
      g.lineWidth = 3.5;
      g.font = "900 12px sans-serif";
      g.textAlign = "center";
      const badge = isLetterReady(l)
        ? `✅ ${l.label}`
        : `${l.label} (${l.stamped ? "S✓" : "S?"}/${l.sealed ? "W✓" : "W?"})`;
      g.strokeText(badge, 0, 56);
      g.fillText(badge, 0, 56);

      g.restore();
    });

    if (draggingMode === "stamp") {
      drawSpriteCentered(g, NEW_TASK_SPRITES.letters.stamp, pointer.x, pointer.y, 56, 56);
    } else if (draggingMode === "wax") {
      drawSpriteCentered(g, NEW_TASK_SPRITES.letters.wax, pointer.x, pointer.y, 56, 56);
    }

    fx.updateAndDraw(g);

    if (letters.every(l => l.boxed)) {
      if (!winStart) {
        winStart = Date.now();
        roomState.lettersPrepared = true;
        if (isFirebaseReady) db.ref("roomState/lettersPrepared").set(true);
        pushSystemEvent(`✉️ ${myPlayer.name} stamped, sealed, and boxed all 6 Holiday Letters in Storage Room!`);
      }
      const elapsed = (Date.now() - winStart) / 2600;
      drawTaskCompletedBanner(g, c.width, c.height, elapsed);
      if (elapsed >= 1) {
        completeTask(station);
        return;
      }
    }
    activeMiniGameRaf = requestAnimationFrame(animateLetters);
  }
  activeMiniGameRaf = requestAnimationFrame(animateLetters);
}

function renderLettersDispatchGame(station, desc, body) {
  const ready = Boolean(roomState.lettersPrepared);
  desc.textContent = ready
    ? "Dispatch Computer — Confirm the dispatch of all 6 stamped and sealed letters!"
    : "Locked! First, apply a Stamp + Wax Seal to all 6 letters and place them in the box in the Storage Room.";

  const shell = document.createElement("div");
  shell.className = "rack-shell";
  shell.style.cssText = "max-width:560px;margin:0 auto;width:100%;text-align:center;display:flex;flex-direction:column;gap:14px;";
  body.appendChild(shell);

  if (!ready) {
    shell.innerHTML = `
      <div style="display:flex;justify-content:center;align-items:center;gap:14px;">
        <img src="${NEW_TASK_SPRITES.letters.letter}" alt="Letter" style="width:74px;height:56px;object-fit:contain;" />
        <img src="${NEW_TASK_SPRITES.letters.stamp}" alt="Stamp" style="width:44px;height:44px;object-fit:contain;" />
        <img src="${NEW_TASK_SPRITES.letters.wax}" alt="Wax seal" style="width:44px;height:44px;object-fit:contain;" />
      </div>
      <div style="font-weight:900;font-size:1.1rem;color:#fca5a5;">LETTERS NOT YET PREPARED</div>
      <div style="color:#cbd5e1;font-size:0.9rem;">Go to the Storage Room, affix the stamp and the wax seal to all 6 letters, and place them inside the box before sending them via the computer.</div>
    `;
    return;
  }

  shell.innerHTML = `
    <div style="background:#052e16;border:3px solid #22c55e;border-radius:12px;padding:16px;color:#bbf7d0;font-weight:800;display:flex;flex-direction:column;align-items:center;gap:10px;">
      <div style="display:flex;justify-content:center;align-items:center;gap:12px;">
        <img src="${NEW_TASK_SPRITES.letters.letter}" alt="Ready letter" style="width:68px;height:52px;object-fit:contain;" />
        <img src="${NEW_TASK_SPRITES.letters.stamp}" alt="Stamp" style="width:38px;height:38px;object-fit:contain;" />
        <img src="${NEW_TASK_SPRITES.letters.wax}" alt="Wax" style="width:38px;height:38px;object-fit:contain;" />
      </div>
      <div>✅ Batch of 6 stamped, sealed, and boxed letters detected!</div>
    </div>
    <button id="btn-dispatch-letters" type="button" class="btn-primary" style="font-size:1.05rem;">
      💻 TRANSMIT & SEND HOLIDAY LETTERS
    </button>
  `;

  let sent = false;
  shell.querySelector("#btn-dispatch-letters").onclick = () => {
    if (sent) return;
    sent = true;
    shell.innerHTML = `
      <div class="clue-note" style="background:#14532d;color:#4ade80;">
        📨 HOLIDAY LETTERS DISPATCHED!<br/>
        <span style="font-size:1rem;color:#fff;">Dispatch completed at the terminal!</span>
      </div>
    `;
    activeEndTimeout = setTimeout(() => completeTask(station), 2400);
  };
}

function openTaskModal(station) {
  clearActiveMiniGame();
  activeModalTask = station;
  const modal = document.getElementById("task-modal");
  if (!modal) return;
  const title = document.getElementById("modal-title");
  const desc = document.getElementById("modal-desc");
  const body = document.getElementById("modal-body");

  title.textContent = station.title;
  body.innerHTML = "";
  modal.classList.remove("hidden");

  if (station.id === "tree_decor") {
    desc.textContent = "Drag all 6 ornaments from the storage locker onto the tree slots:";
    const wrap = document.createElement("div");
    wrap.className = "drag-canvas-stage";
    const c = document.createElement("canvas");
    c.width = 780;
    c.height = 420;
    wrap.appendChild(c);
    body.appendChild(wrap);

    const fx = createParticleSystem();
    const stars = Array.from({ length: 32 }, () => ({
      x: 260 + Math.random() * 500,
      y: 25 + Math.random() * 315,
      r: 1 + Math.random() * 2,
      spd: 0.4 + Math.random() * 0.8
    }));

    const items = [
      { id: "star",    label: "TOP STAR",   homeX: 125, homeY: 66,  x: 125, y: 66,  tx: 510, ty: 48,  scale: 1, tilt: 0, placed: false },
      { id: "red",     label: "RUBY ORB",   homeX: 125, homeY: 122, x: 125, y: 122, tx: 465, ty: 145, scale: 1, tilt: 0, placed: false },
      { id: "gold",    label: "GOLD ORB",   homeX: 125, homeY: 178, x: 125, y: 178, tx: 555, ty: 165, scale: 1, tilt: 0, placed: false },
      { id: "cane",    label: "CANDY CANE", homeX: 125, homeY: 234, x: 125, y: 234, tx: 440, ty: 240, scale: 1, tilt: 0, placed: false },
      { id: "gift",    label: "VELVET BOW", homeX: 125, homeY: 290, x: 125, y: 290, tx: 580, ty: 255, scale: 1, tilt: 0, placed: false },
      { id: "snowman", label: "SNOWMAN",    homeX: 125, homeY: 346, x: 125, y: 346, tx: 510, ty: 295, scale: 1, tilt: 0, placed: false }
    ];

    let dragging = null;
    let pointerTarget = { x: 0, y: 0 };
    let winStart = 0;

    bindPointerDrag(c, {
      onDown(pt) {
        if (winStart > 0) return;
        dragging = items.find(it => !it.placed && Math.hypot(pt.x - it.x, pt.y - it.y) < 34) || null;
        if (dragging) pointerTarget = { x: pt.x, y: pt.y };
      },
      onMove(pt) {
        if (dragging) pointerTarget = { x: pt.x, y: pt.y };
      },
      onUp() {
        if (!dragging) return;
        if (Math.hypot(dragging.x - dragging.tx, dragging.y - dragging.ty) < 52) {
          dragging.placed = true;
          fx.burst(dragging.tx, dragging.ty, "#facc15", 24);
        }
        dragging = null;
      }
    });

    function animateTree() {
      const g = c.getContext("2d");
      const now = Date.now() * 0.004;
      g.clearRect(0, 0, c.width, c.height);

      g.fillStyle = "#1e293b";
      g.fillRect(0, 0, c.width, c.height);

      g.save();
      g.fillStyle = "#050811";
      g.strokeStyle = "#090d16";
      g.lineWidth = 5;
      g.beginPath();
      g.roundRect(265, 22, 490, 320, 24);
      g.fill();
      g.stroke();
      g.clip();

      g.fillStyle = "#e2e8f0";
      stars.forEach(s => {
        s.y += s.spd;
        if (s.y > 345) s.y = 22;
        g.beginPath();
        g.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        g.fill();
      });
      g.restore();

      g.fillStyle = "#475569";
      g.fillRect(0, 342, c.width, 78);
      g.fillStyle = "#090d16";
      g.fillRect(0, 340, c.width, 5);
      drawCautionSticker(g, 640, 360, 105, 24, "HOLIDAY ZONE");

      drawAmongUsPanel(g, 18, 20, 226, 380, "#334155", true);

      g.strokeStyle = "#090d16";
      g.lineWidth = 3.5;
      g.fillStyle = "#78350f";
      g.fillRect(492, 315, 36, 35);
      g.strokeRect(492, 315, 36, 35);

      g.fillStyle = "#dc2626";
      g.beginPath();
      g.roundRect(474, 344, 72, 28, 6);
      g.fill();
      g.stroke();

      const tiers = [
        [510, 195, 350, 325, 670, 325],
        [510, 140, 375, 260, 645, 260],
        [510, 88,  402, 198, 618, 198],
        [510, 44,  432, 142, 588, 142]
      ];
      tiers.forEach(([x1, y1, x2, y2, x3, y3]) => {
        g.fillStyle = "#16a34a";
        g.beginPath();
        g.moveTo(x1, y1);
        g.lineTo(x2, y2);
        g.lineTo(x3, y3);
        g.closePath();
        g.fill();
        g.stroke();
      });

      items.forEach(it => {
        if (it.placed) return;
        const near = dragging && Math.hypot(dragging.x - it.tx, dragging.y - it.ty) < 65;
        const pulse = 20 + Math.sin(now * 1.6) * 3 + (near ? 6 : 0);
        g.strokeStyle = near ? "#4ade80" : "#facc15";
        g.fillStyle = near ? "rgba(74, 222, 128, 0.25)" : "rgba(250, 204, 21, 0.14)";
        g.lineWidth = 3;
        g.beginPath();
        g.arc(it.tx, it.ty, pulse, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      });

      items.forEach(it => {
        let destX = it.homeX, destY = it.homeY, destScale = 1, destTilt = 0;
        if (it.placed) {
          destX = it.tx; destY = it.ty; destScale = 1.08;
        } else if (dragging === it) {
          const dTarget = Math.hypot(pointerTarget.x - it.tx, pointerTarget.y - it.ty);
          destX = dTarget < 52 ? it.tx : pointerTarget.x;
          destY = dTarget < 52 ? it.ty : pointerTarget.y;
          destScale = 1.24;
          destTilt = Math.max(-0.28, Math.min(0.28, (destX - it.x) * 0.025));
        }
        it.x += (destX - it.x) * 0.3;
        it.y += (destY - it.y) * 0.3;
        it.scale += (destScale - it.scale) * 0.25;
        it.tilt += (destTilt - it.tilt) * 0.25;

        if (!it.placed) {
          g.fillStyle = "#0f172a";
          g.strokeStyle = "#090d16";
          g.lineWidth = 2.5;
          g.beginPath();
          g.roundRect(38, it.homeY - 22, 186, 44, 10);
          g.fill();
          g.stroke();
          g.fillStyle = "#f8fafc";
          g.font = "800 12px sans-serif";
          g.textAlign = "left";
          g.fillText(it.label, 108, it.homeY + 4);
        }
      });

      items.filter(i => i !== dragging).forEach(it => drawCelOrnament(g, it.id, it.x, it.y, it.scale, it.tilt, false));
      if (dragging) drawCelOrnament(g, dragging.id, dragging.x, dragging.y, dragging.scale, dragging.tilt, true);

      fx.updateAndDraw(g);

      if (items.every(it => it.placed)) {
        if (!winStart) winStart = Date.now();
        const elapsed = (Date.now() - winStart) / 3000;
        drawTaskCompletedBanner(g, c.width, c.height, elapsed);
        if (elapsed >= 1) {
          completeTask(station);
          return;
        }
      }
      activeMiniGameRaf = requestAnimationFrame(animateTree);
    }
    activeMiniGameRaf = requestAnimationFrame(animateTree);

  } else if (station.id === "wires") {
    desc.textContent = "Connect all 4 cables to restore power and reveal the Lockers Safe PIN!";
    const wrap = document.createElement("div");
    wrap.className = "drag-canvas-stage";
    const c = document.createElement("canvas");
    c.width = 780;
    c.height = 380;
    wrap.appendChild(c);
    body.appendChild(wrap);

    const fx = createParticleSystem();
    const baseColors = [
      { name: "RED",   hex: "#ef4444" },
      { name: "GREEN", hex: "#22c55e" },
      { name: "BLUE",  hex: "#3b82f6" },
      { name: "GOLD",  hex: "#eab308" }
    ];
    const leftPlugs = baseColors.map((col, idx) => ({ ...col, x: 115, y: 78 + idx * 74, connected: false }));
    const rightTargets = [...baseColors].sort(() => Math.random() - 0.5).map((col, idx) => ({ ...col, x: 665, y: 78 + idx * 74, connected: false }));

    let activePlug = null;
    let pointerPos = { x: 0, y: 0 };
    let smoothEnd = { x: 0, y: 0 };
    let winStart = 0;

    bindPointerDrag(c, {
      onDown(pt) {
        if (winStart > 0) return;
        activePlug = leftPlugs.find(lp => !lp.connected && Math.abs(pt.x - 105) < 70 && Math.abs(pt.y - lp.y) < 30) || null;
        if (activePlug) {
          pointerPos = { x: pt.x, y: pt.y };
          smoothEnd = { x: 170, y: activePlug.y };
        }
      },
      onMove(pt) {
        if (activePlug) pointerPos = pt;
      },
      onUp() {
        if (!activePlug) return;
        const match = rightTargets.find(rt => rt.name === activePlug.name && Math.hypot(smoothEnd.x - 610, smoothEnd.y - rt.y) < 55);
        if (match) {
          activePlug.connected = true;
          match.connected = true;
          fx.burst(610, match.y, activePlug.hex, 24);
        }
        activePlug = null;
      }
    });

    function animateWires() {
      const g = c.getContext("2d");
      const dashOffset = -(Date.now() * 0.04) % 24;
      g.clearRect(0, 0, c.width, c.height);

      drawAmongUsPanel(g, 14, 14, 752, 352, "#1e293b", true);
      g.fillStyle = "#090d16";
      g.fillRect(165, 36, 450, 308);
      drawCautionSticker(g, 330, 18, 120, 22, "HIGH VOLTAGE");

      leftPlugs.forEach(lp => {
        if (!lp.connected) return;
        const rt = rightTargets.find(r => r.name === lp.name);

        g.lineCap = "round";
        g.strokeStyle = "#090d16";
        g.lineWidth = 18;
        g.beginPath();
        g.moveTo(165, lp.y);
        g.bezierCurveTo(340, lp.y, 440, rt.y, 615, rt.y);
        g.stroke();

        g.strokeStyle = lp.hex;
        g.lineWidth = 11;
        g.stroke();

        g.strokeStyle = "rgba(255,255,255,0.7)";
        g.lineWidth = 3;
        g.setLineDash([8, 16]);
        g.lineDashOffset = dashOffset;
        g.stroke();
        g.setLineDash([]);
      });

      if (activePlug) {
        const target = rightTargets.find(r => r.name === activePlug.name);
        const snapDist = Math.hypot(pointerPos.x - 615, pointerPos.y - target.y);
        const destX = snapDist < 55 ? 615 : pointerPos.x;
        const destY = snapDist < 55 ? target.y : pointerPos.y;

        smoothEnd.x += (destX - smoothEnd.x) * 0.35;
        smoothEnd.y += (destY - smoothEnd.y) * 0.35;

        g.lineCap = "round";
        g.strokeStyle = "#090d16";
        g.lineWidth = 18;
        g.beginPath();
        g.moveTo(165, activePlug.y);
        g.bezierCurveTo(340, activePlug.y, 440, smoothEnd.y, smoothEnd.x, smoothEnd.y);
        g.stroke();

        g.strokeStyle = activePlug.hex;
        g.lineWidth = 11;
        g.stroke();

        g.fillStyle = "#f59e0b";
        g.strokeStyle = "#090d16";
        g.lineWidth = 2.5;
        g.beginPath();
        g.arc(smoothEnd.x, smoothEnd.y, 9, 0, Math.PI * 2);
        g.fill();
        g.stroke();
      }

      leftPlugs.forEach(lp => {
        g.fillStyle = lp.hex;
        g.strokeStyle = "#090d16";
        g.lineWidth = 3.5;
        g.beginPath();
        g.roundRect(42, lp.y - 24, 125, 48, 10);
        g.fill();
        g.stroke();
        g.fillStyle = "#fff";
        g.font = "900 14px sans-serif";
        g.textAlign = "center";
        g.fillText(lp.name, 104, lp.y + 5);
      });

      rightTargets.forEach(rt => {
        g.fillStyle = rt.hex;
        g.strokeStyle = "#090d16";
        g.lineWidth = 3.5;
        g.beginPath();
        g.roundRect(613, rt.y - 24, 125, 48, 10);
        g.fill();
        g.stroke();
        g.fillStyle = "#fff";
        g.font = "900 14px sans-serif";
        g.textAlign = "center";
        g.fillText(rt.connected ? "⚡ OK" : rt.name, 675, rt.y + 5);
      });

      fx.updateAndDraw(g);

      if (leftPlugs.every(lp => lp.connected)) {
        if (!winStart) {
          winStart = Date.now();
          updateEscapeState({ wiresRevealed: true });
          pushSystemEvent(`🔌 ${myPlayer.name} restored power in Manutenção! Lockers Safe PIN: ${roomState.escape.safeCode}`);
        }
        const elapsed = (Date.now() - winStart) / 3000;

        g.fillStyle = "#052e16";
        g.strokeStyle = "#22c55e";
        g.lineWidth = 5;
        g.beginPath();
        g.roundRect(195, 115, 390, 145, 16);
        g.fill();
        g.stroke();

        g.fillStyle = "#4ade80";
        g.font = "900 17px sans-serif";
        g.textAlign = "center";
        g.fillText("✅ TASK COMPLETED! LOCKERS SAFE PIN:", 390, 162);
        g.fillStyle = "#ffffff";
        g.font = "900 44px sans-serif";
        g.fillText(roomState.escape.safeCode, 390, 214);
        g.fillStyle = "#bbf7d0";
        g.font = "700 13px sans-serif";
        g.fillText("Share this PIN in chat to unlock the Locker Door!", 390, 242);

        if (elapsed >= 1) {
          completeTask(station);
          return;
        }
      }
      activeMiniGameRaf = requestAnimationFrame(animateWires);
    }
    activeMiniGameRaf = requestAnimationFrame(animateWires);

  } else if (station.id === "locker_door") {
    renderLockerDoorPanelGame(station, desc, body);

  } else if (station.id === "pod4_safe") {
    if (!isLockerDoorUnlocked()) {
      desc.textContent = "Locker door is closed! Unlock Locker Door [Chain 1B] first using the Wiring PIN.";
      body.innerHTML = `
        <div class="clue-note" style="background:#450a0a;color:#fecaca;text-align:center;">
          🔒 LOCKER DOOR CLOSED<br/>
          <span style="font-size:0.95rem;color:#fff;">Use Unlock Locker Door [Chain 1B] to enter the PIN and remove the door.</span>
        </div>
      `;
      return;
    }
    renderCostumeMatchGame(station, desc, body);

  } else if (station.id === "mainframe_key") {
    const hasKey = roomState.escape.goldenKeyCollected;
    desc.textContent = hasKey
      ? "Turn the Golden Server Key in the ignition slot to unlock the Northeast Mainframe!"
      : "LOCKED! Your team must first organize the Christmas costumes in Lockers to retrieve the Golden Server Key.";

    const shell = document.createElement("div");
    shell.className = "rack-shell";
    shell.style.cssText = "max-width:520px;margin:0 auto;width:100%;text-align:center;display:flex;flex-direction:column;gap:16px;";

    if (!hasKey) {
      shell.innerHTML = `
        <div style="font-size:3.5rem;">🔒</div>
        <div style="font-weight:900;font-size:1.15rem;color:#fca5a5;">MISSING ITEM: GOLDEN SERVER KEY</div>
        <div style="color:#cbd5e1;font-size:0.9rem;">Organize the Christmas costumes in Lockers to retrieve the Golden Server Key!</div>
      `;
      body.appendChild(shell);
    } else {
      shell.innerHTML = `
        <div style="font-size:3.5rem;">🔑</div>
        <div style="font-weight:900;font-size:1.15rem;color:#facc15;">GOLDEN SERVER KEY DETECTED IN TEAM INVENTORY</div>
        <button id="btn-turn-key" type="button" class="btn-primary" style="font-size:1.1rem;">⚡ INSERT & TURN GOLDEN KEY</button>
      `;
      body.appendChild(shell);
      let turned = false;
      shell.querySelector("#btn-turn-key").onclick = () => {
        if (turned) return;
        turned = true;
        updateEscapeState({ mainframeUnlocked: true });
        shell.innerHTML = `
          <div class="clue-note" style="background:#14532d;color:#4ade80;">
            ✅ MAINFRAME KEYCARD LOCK UNLOCKED!<br/>
            <span style="font-size:1rem;color:#ffffff;">Chain 1 Complete! Sleigh Navigation System Online!</span>
          </div>
        `;
        activeEndTimeout = setTimeout(() => completeTask(station), 3000);
      };
    }

  } else if (station.id === "who_am_i") {
    desc.textContent = "Solve 2 Christmas character riddles in a row to uncover which Fuel Tank was sabotaged!";
    renderRiddleTerminal(body, WHO_AM_I_POOL, 2, () => {
      updateEscapeState({ scannerRevealed: true });
      const col = roomState.escape.fuelColor;
      pushSystemEvent(`🕵️ ${myPlayer.name} scanned the Elf logs: Saboteur hid Sleigh Fuel in the ${col} valve (Manutenção)!`);
      activeEndTimeout = setTimeout(() => completeTask(station), 3000);
    }, () => `REPORT DECODED: Sleigh Fuel is in the ${roomState.escape.fuelColor} valve (Manutenção)!`);

  } else if (station.id === "fuel_vault") {
    const targetColor = roomState.escape.fuelColor;
    desc.textContent = "Pull the exact Fuel Valve identified by the Mini Auditório 1 Elf Scanner! Wrong valves reset pressure:";

    const shell = document.createElement("div");
    shell.className = "rack-shell";
    shell.style.cssText = "max-width:600px;margin:0 auto;width:100%;display:flex;flex-direction:column;gap:14px;";

    const statusBox = document.createElement("div");
    statusBox.style.cssText = "background:#090d16;color:#facc15;padding:12px;border-radius:10px;text-align:center;font-weight:900;";
    statusBox.textContent = roomState.escape.scannerRevealed
      ? `INTEL RECEIVED: PULL THE ${targetColor} VALVE`
      : "WARNING: NO INTEL FROM AUDITÓRIO 1 SCANNER YET — GUESSING IS RISKY!";
    shell.appendChild(statusBox);

    const grid = document.createElement("div");
    grid.style.cssText = "display:grid;grid-template-columns:1fr 1fr;gap:12px;";

    const valves = [
      { name: "RED",   bg: "#ef4444" },
      { name: "BLUE",  bg: "#3b82f6" },
      { name: "GREEN", bg: "#22c55e" },
      { name: "GOLD",  bg: "#eab308" }
    ];

    let solved = false;
    valves.forEach(v => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sortable-item";
      btn.style.cssText = `background:${v.bg};justify-content:center;font-size:1.15rem;padding:22px;color:#fff;`;
      btn.textContent = `⛽ ${v.name} FUEL VALVE`;
      btn.onclick = () => {
        if (solved) return;
        if (v.name === targetColor) {
          solved = true;
          updateEscapeState({ fuelRestored: true });
          shell.innerHTML = `
            <div class="clue-note" style="background:#14532d;color:#4ade80;">
              ✅ ${v.name} FUEL LINE CONNECTED!<br/>
              <span style="font-size:1rem;color:#ffffff;">Chain 2 Complete! Sleigh Fuel Tank at 100%!</span>
            </div>
          `;
          activeEndTimeout = setTimeout(() => completeTask(station), 3000);
        } else {
          statusBox.style.color = "#ef4444";
          statusBox.textContent = `🚨 WRONG VALVE (${v.name})! PRESSURE VENTED!`;
          shell.classList.remove("shake-anim");
          void shell.offsetWidth;
          shell.classList.add("shake-anim");
        }
      };
      grid.appendChild(btn);
    });

    shell.appendChild(grid);
    body.appendChild(shell);

  } else if (station.id === "fairy_lights") {
    desc.textContent = "Drag the power cable from anchor 1 through anchor 5 in order:";
    const wrap = document.createElement("div");
    wrap.className = "drag-canvas-stage";
    const c = document.createElement("canvas");
    c.width = 780;
    c.height = 350;
    wrap.appendChild(c);
    body.appendChild(wrap);

    const fx = createParticleSystem();
    const hooks = [
      { x: 100, y: 115 },
      { x: 245, y: 85 },
      { x: 390, y: 120 },
      { x: 535, y: 85 },
      { x: 680, y: 115 }
    ];
    let connectedIdx = 0;
    let isDragging = false;
    let pointerPos = { x: hooks[0].x, y: hooks[0].y };
    let smoothCord = { x: hooks[0].x, y: hooks[0].y };
    let winStart = 0;

    bindPointerDrag(c, {
      onDown(pt) {
        if (winStart > 0 || connectedIdx >= hooks.length - 1) return;
        const curr = hooks[connectedIdx];
        if (Math.hypot(pt.x - curr.x, pt.y - curr.y) < 42) {
          isDragging = true;
          pointerPos = pt;
          smoothCord = { x: curr.x, y: curr.y };
        }
      },
      onMove(pt) {
        if (!isDragging) return;
        pointerPos = pt;
        const nextHook = hooks[connectedIdx + 1];
        if (nextHook && Math.hypot(pt.x - nextHook.x, pt.y - nextHook.y) < 38) {
          connectedIdx++;
          fx.burst(nextHook.x, nextHook.y, "#4ade80", 20);
          if (connectedIdx >= hooks.length - 1) isDragging = false;
        }
      },
      onUp() {
        isDragging = false;
      }
    });

    function animateLights() {
      const g = c.getContext("2d");
      const now = Date.now() * 0.005;
      g.clearRect(0, 0, c.width, c.height);

      drawAmongUsPanel(g, 14, 14, 752, 322, "#1e293b", true);
      g.fillStyle = "#0f172a";
      g.fillRect(36, 40, 708, 230);

      const pct = Math.round((connectedIdx / (hooks.length - 1)) * 100);
      g.fillStyle = "#090d16";
      g.beginPath();
      g.roundRect(210, 282, 360, 32, 8);
      g.fill();
      g.fillStyle = pct === 100 ? "#22c55e" : "#facc15";
      g.beginPath();
      g.roundRect(214, 286, (352 * pct) / 100, 24, 6);
      g.fill();
      g.fillStyle = "#fff";
      g.font = "900 13px sans-serif";
      g.textAlign = "center";
      g.fillText(`LIGHT GRID POWER: ${pct}%`, 390, 303);

      const bulbColors = ["#ef4444", "#facc15", "#38bdf8", "#4ade80", "#f472b6"];
      for (let i = 0; i < connectedIdx; i++) {
        const h1 = hooks[i];
        const h2 = hooks[i + 1];
        const midX = (h1.x + h2.x) / 2;
        const midY = Math.max(h1.y, h2.y) + 58;

        g.strokeStyle = "#090d16";
        g.lineWidth = 10;
        g.beginPath();
        g.moveTo(h1.x, h1.y);
        g.quadraticCurveTo(midX, midY, h2.x, h2.y);
        g.stroke();

        g.strokeStyle = "#16a34a";
        g.lineWidth = 5;
        g.stroke();

        for (let b = 1; b <= 4; b++) {
          const t = b / 5;
          const bx = (1 - t) * (1 - t) * h1.x + 2 * (1 - t) * t * midX + t * t * h2.x;
          const by = (1 - t) * (1 - t) * h1.y + 2 * (1 - t) * t * midY + t * t * h2.y;
          const col = bulbColors[(i * 4 + b) % bulbColors.length];
          const twinkle = 0.85 + 0.15 * Math.sin(now * 2 + b + i);

          g.fillStyle = col;
          g.strokeStyle = "#090d16";
          g.lineWidth = 2.5;
          g.shadowColor = col;
          g.shadowBlur = 16;
          g.beginPath();
          g.ellipse(bx, by + 13, 7 * twinkle, 10 * twinkle, 0, 0, Math.PI * 2);
          g.fill();
          g.stroke();
          g.shadowBlur = 0;
        }
      }

      if (isDragging && connectedIdx < hooks.length - 1) {
        smoothCord.x += (pointerPos.x - smoothCord.x) * 0.35;
        smoothCord.y += (pointerPos.y - smoothCord.y) * 0.35;
        const start = hooks[connectedIdx];
        const sagY = Math.max(start.y, smoothCord.y) + 35;

        g.strokeStyle = "#facc15";
        g.lineWidth = 5;
        g.beginPath();
        g.moveTo(start.x, start.y);
        g.quadraticCurveTo((start.x + smoothCord.x) / 2, sagY, smoothCord.x, smoothCord.y);
        g.stroke();
      }

      hooks.forEach((h, idx) => {
        const isNext = idx === connectedIdx + 1;
        const r = isNext ? 21 + Math.sin(now * 2) * 3 : 19;
        g.fillStyle = idx <= connectedIdx ? "#22c55e" : isNext ? "#facc15" : "#475569";
        g.strokeStyle = "#090d16";
        g.lineWidth = 3.5;
        g.beginPath();
        g.arc(h.x, h.y, r, 0, Math.PI * 2);
        g.fill();
        g.stroke();
        g.fillStyle = "#090d16";
        g.font = "900 15px sans-serif";
        g.textAlign = "center";
        g.fillText(idx + 1, h.x, h.y + 5);
      });

      fx.updateAndDraw(g);

      if (connectedIdx >= hooks.length - 1) {
        if (!winStart) winStart = Date.now();
        const elapsed = (Date.now() - winStart) / 3000;
        drawTaskCompletedBanner(g, c.width, c.height, elapsed);
        if (elapsed >= 1) {
          completeTask(station);
          return;
        }
      }
      activeMiniGameRaf = requestAnimationFrame(animateLights);
    }
    activeMiniGameRaf = requestAnimationFrame(animateLights);

  } else if (station.id === "task_12_wrap" || station.id === "task_13_wrap") {
    renderGiftWrappingGame(station, desc, body);

  } else if (station.id === "gingerbread") {
    desc.textContent = "Click the oven button when the thermal needle hits the green sweet spot!";
    const wrap = document.createElement("div");
    wrap.className = "drag-canvas-stage";
    const c = document.createElement("canvas");
    c.width = 780;
    c.height = 380;
    wrap.appendChild(c);
    body.appendChild(wrap);

    const fx = createParticleSystem();
    let needle = 0;
    let dir = 1.55;
    let traysDone = 0;
    let winStart = 0;

    c.style.cursor = "pointer";
    c.onclick = () => {
      if (winStart > 0) return;
      if (needle >= 62 && needle <= 84) {
        traysDone++;
        fx.burst(390, 295, "#4ade80", 26);
      } else {
        fx.burst(390, 295, "#ef4444", 18);
      }
    };

    function animateOven() {
      const g = c.getContext("2d");
      g.clearRect(0, 0, c.width, c.height);

      drawAmongUsPanel(g, 14, 14, 752, 352, "#334155", true);
      drawCautionSticker(g, 58, 22, 110, 22, "HIGH HEAT");

      g.fillStyle = "#1c1917";
      g.strokeStyle = "#090d16";
      g.lineWidth = 5;
      g.beginPath();
      g.roundRect(120, 52, 540, 155, 16);
      g.fill();
      g.stroke();

      const heatGrad = g.createLinearGradient(0, 52, 0, 205);
      heatGrad.addColorStop(0, "rgba(239, 68, 68, 0.45)");
      heatGrad.addColorStop(0.5, "rgba(245, 158, 11, 0.15)");
      heatGrad.addColorStop(1, "rgba(239, 68, 68, 0.45)");
      g.fillStyle = heatGrad;
      g.fillRect(124, 56, 532, 147);

      g.fillStyle = "#64748b";
      g.fillRect(165, 174, 450, 10);
      for (let i = 0; i < 4; i++) {
        const gx = 230 + i * 105;
        g.font = "44px sans-serif";
        g.textAlign = "center";
        g.fillText("🍪", gx, 164);
      }

      if (Math.random() < 0.25) fx.emitSteam(390, 140);

      if (winStart === 0) {
        needle += dir;
        if (needle >= 98 || needle <= 0) dir *= -1;
      }

      g.fillStyle = "#090d16";
      g.beginPath();
      g.roundRect(120, 222, 540, 34, 10);
      g.fill();

      g.fillStyle = "#22c55e";
      g.fillRect(124 + 532 * 0.62, 226, 532 * 0.22, 26);

      g.fillStyle = "#facc15";
      g.strokeStyle = "#090d16";
      g.lineWidth = 2;
      const nx = 124 + (524 * needle) / 100;
      g.fillRect(nx, 220, 10, 38);
      g.strokeRect(nx, 220, 10, 38);

      g.fillStyle = traysDone >= 3 ? "#22c55e" : "#ef4444";
      g.strokeStyle = "#090d16";
      g.lineWidth = 4;
      g.beginPath();
      g.roundRect(230, 272, 320, 62, 14);
      g.fill();
      g.stroke();

      g.fillStyle = "#ffffff";
      g.font = "900 18px sans-serif";
      g.textAlign = "center";
      g.fillText(`🧤 PULL TRAY (${traysDone} / 3 BAKED)`, 390, 309);

      fx.updateAndDraw(g);

      if (traysDone >= 3) {
        if (!winStart) winStart = Date.now();
        const elapsed = (Date.now() - winStart) / 3000;
        drawTaskCompletedBanner(g, c.width, c.height, elapsed);
        if (elapsed >= 1) {
          completeTask(station);
          return;
        }
      }
      activeMiniGameRaf = requestAnimationFrame(animateOven);
    }
    activeMiniGameRaf = requestAnimationFrame(animateOven);

  } else if (station.id === "router") {
    desc.textContent = "Answer 2 Christmas trivia questions in a row to sync the meeting room stream:";
    renderRiddleTerminal(body, TECH_RIDDLE_POOL, 2, () => {
      activeEndTimeout = setTimeout(() => completeTask(station), 3000);
    });

  } else if (station.id === "gifts") {
    desc.textContent = "Solve 2 Christmas riddles in a row to clear the gift manifest:";
    renderRiddleTerminal(body, WHO_AM_I_POOL, 2, () => {
      activeEndTimeout = setTimeout(() => completeTask(station), 3000);
    });

  } else if (station.id === "letters_prep") {
    renderLettersPrepGame(station, desc, body);

  } else if (station.id === "letters_dispatch") {
    renderLettersDispatchGame(station, desc, body);

  } else if (station.id === "tech_riddle") {
    desc.textContent = "Answer 2 Christmas trivia prompts in a row to calibrate the North Pole mainframe:";
    renderRiddleTerminal(body, TECH_RIDDLE_POOL, 2, () => {
      activeEndTimeout = setTimeout(() => completeTask(station), 3000);
    });
  }
}

function renderRiddleTerminal(container, pool, requiredStreak, onSolved, customWinMsgFn = null) {
  const shell = document.createElement("div");
  shell.className = "rack-shell";
  shell.style.cssText = "max-width:680px;margin:0 auto;width:100%;display:flex;flex-direction:column;gap:14px;";
  container.appendChild(shell);

  let streak = 0;
  let lastIndex = -1;
  let locked = false;

  function pickNextQuestion() {
    let idx = Math.floor(Math.random() * pool.length);
    if (pool.length > 1 && idx === lastIndex) {
      idx = (idx + 1) % pool.length;
    }
    lastIndex = idx;
    return pool[idx];
  }

  function renderQuestion() {
    locked = false;
    const q = pickNextQuestion();
    const shuffledOptions = [...q.options].sort(() => Math.random() - 0.5);

    shell.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;background:#090d16;padding:10px 14px;border-radius:10px;border:3px solid #090d16;">
        <span style="color:#facc15;font-weight:900;font-size:0.85rem;">HOLIDAY SECURITY VERIFICATION</span>
        <span id="riddle-streak" style="color:#4ade80;font-weight:900;font-size:0.9rem;">STREAK: ${streak} / ${requiredStreak}</span>
      </div>
      <div id="riddle-prompt" style="background:#052e16;color:#bbf7d0;border:4px solid #090d16;border-radius:12px;padding:18px;font-size:1.08rem;font-weight:800;line-height:1.45;box-shadow:inset 0 3px 10px rgba(0,0,0,0.75);">
        "${escapeHtml(q.clue)}"
      </div>
      <div id="riddle-options" style="display:grid;grid-template-columns:1fr 1fr;gap:10px;"></div>
    `;

    const optGrid = shell.querySelector("#riddle-options");
    const promptBox = shell.querySelector("#riddle-prompt");

    shuffledOptions.forEach(opt => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "sortable-item";
      btn.style.cssText = "justify-content:center;text-align:center;padding:15px 12px;font-size:0.98rem;";
      btn.textContent = opt;

      btn.onclick = () => {
        if (locked) return;
        locked = true;

        if (opt === q.answer) {
          streak++;
          btn.style.background = "linear-gradient(180deg, #22c55e 0%, #15803d 100%)";
          shell.querySelector("#riddle-streak").textContent = `STREAK: ${streak} / ${requiredStreak}`;

          if (streak >= requiredStreak) {
            promptBox.style.background = "#14532d";
            promptBox.style.color = "#facc15";
            promptBox.style.fontSize = "1.2rem";
            promptBox.textContent = customWinMsgFn
              ? `✅ ${customWinMsgFn()}`
              : "✅ HOLIDAY VERIFICATION COMPLETE! TASK COMPLETED!";
            onSolved();
          } else {
            promptBox.textContent = "✅ CORRECT! Loading next Christmas riddle...";
            setTimeout(renderQuestion, 650);
          }
        } else {
          streak = 0;
          btn.style.background = "linear-gradient(180deg, #ef4444 0%, #991b1b 100%)";
          promptBox.style.background = "#450a0a";
          promptBox.style.color = "#fecaca";
          promptBox.textContent = "❌ WRONG ANSWER! Streak reset — shuffling new Christmas riddle...";
          shell.classList.remove("shake-anim");
          void shell.offsetWidth;
          shell.classList.add("shake-anim");
          setTimeout(renderQuestion, 1050);
        }
      };

      optGrid.appendChild(btn);
    });
  }

  renderQuestion();
}

function completeTask(station) {
  if (station.done) {
    closeTaskModal();
    return;
  }
  station.done = true;
  closeTaskModal();
  renderTaskSidebar();
  updateHudProgress();
  syncMyPosition(true);
  incrementGlobalProgress(1, `✨ ${myPlayer.name} completed: ${station.title}!`);
}

function closeTaskModal() {
  clearActiveMiniGame();
  activeModalTask = null;
  document.getElementById("task-modal")?.classList.add("hidden");
}

const closeModalBtn = document.getElementById("btn-close-modal");
if (closeModalBtn) closeModalBtn.onclick = closeTaskModal;

// ============================================================================
// 8. GAME MASTER PANEL & HALL DOORS AUTHORIZATION
// ============================================================================
function renderGMHallDoorsPanel() {
  const gmControls = document.getElementById("gm-controls");
  if (!gmControls) return;

  let panel = document.getElementById("gm-hall-doors-box");
  if (!panel) {
    panel = document.createElement("div");
    panel.id = "gm-hall-doors-box";
    panel.style.cssText = "margin-top:12px;padding:10px;border-radius:10px;background:#0f172a;border:2px solid #334155;";
    gmControls.appendChild(panel);
  }

  const rowsHtml = HALL_RED_DOORS.map(d => {
    const unlocked = isHallDoorUnlockedByGM(d.id);
    return `
      <div style="display:flex;justify-content:space-between;align-items:center;margin:6px 0;gap:8px;">
        <span style="font-size:12px;color:#e2e8f0;">[${d.hotkey}] ${d.label}: <strong style="color:${unlocked ? "#4ade80" : "#f87171"}">${unlocked ? "ABERTA / LIBERADA" : "FECHADA / TRAVADA"}</strong></span>
        <button type="button" data-door-id="${d.id}" class="gm-door-toggle-btn" style="padding:4px 10px;border-radius:6px;border:none;cursor:pointer;font-weight:700;font-size:11px;background:${unlocked ? "#dc2626" : "#16a34a"};color:#fff;">
          ${unlocked ? "Fechar" : "Abrir"}
        </button>
      </div>
    `;
  }).join("");

  panel.innerHTML = `
    <div style="font-weight:800;font-size:13px;color:#f87171;margin-bottom:6px;">🚪 Portas Hall (Autorização GM)</div>
    ${rowsHtml}
    <div style="display:flex;gap:8px;margin-top:8px;">
      <button type="button" id="btn-gm-unlock-all-hall" style="flex:1;padding:6px;border-radius:6px;border:none;cursor:pointer;font-weight:700;font-size:11px;background:#16a34a;color:#fff;">Abrir Todas [0]</button>
      <button type="button" id="btn-gm-lock-all-hall" style="flex:1;padding:6px;border-radius:6px;border:none;cursor:pointer;font-weight:700;font-size:11px;background:#dc2626;color:#fff;">Fechar Todas</button>
    </div>
  `;

  panel.querySelectorAll(".gm-door-toggle-btn").forEach(btn => {
    btn.onclick = () => {
      const id = btn.getAttribute("data-door-id");
      setHallDoorGMAuth(id, !isHallDoorUnlockedByGM(id));
      renderGMHallDoorsPanel();
      renderTaskSidebar();
    };
  });

  const unlockAllBtn = panel.querySelector("#btn-gm-unlock-all-hall");
  if (unlockAllBtn) {
    unlockAllBtn.onclick = () => {
      unlockAllHallDoorsGM(true);
      renderGMHallDoorsPanel();
      renderTaskSidebar();
    };
  }

  const lockAllBtn = panel.querySelector("#btn-gm-lock-all-hall");
  if (lockAllBtn) {
    lockAllBtn.onclick = () => {
      unlockAllHallDoorsGM(false);
      renderGMHallDoorsPanel();
      renderTaskSidebar();
    };
  }
}

function sanitizeGMLoginModal() {
  const loginBox = document.getElementById("gm-login-box");
  const pwdInput = document.getElementById("gm-password");

  if (pwdInput) {
    pwdInput.type = "password";
    pwdInput.value = "";
    pwdInput.placeholder = "Digite a senha do GM";
    pwdInput.removeAttribute("title");
  }

  if (loginBox) {
    loginBox.querySelectorAll("p, small, span, div, label").forEach(el => {
      if (el.textContent && el.textContent.toLowerCase().includes(GM_PASSWORD.toLowerCase())) {
        el.textContent = "Acesso restrito ao Game Master.";
      }
    });
  }
}

sanitizeGMLoginModal();

const gmOpenBtn = document.getElementById("btn-gm-open");
if (gmOpenBtn) {
  gmOpenBtn.onclick = () => {
    sanitizeGMLoginModal();
    document.getElementById("gm-modal")?.classList.remove("hidden");
    if (gmAuthenticated) {
      renderGMQuotaStatus();
      renderGMHallDoorsPanel();
    }
  };
}

const gmCloseBtn = document.getElementById("btn-close-gm");
if (gmCloseBtn) {
  gmCloseBtn.onclick = () => {
    document.getElementById("gm-modal")?.classList.add("hidden");
  };
}

const gmAuthBtn = document.getElementById("btn-gm-auth");
if (gmAuthBtn) {
  gmAuthBtn.onclick = () => {
    const pwd = document.getElementById("gm-password")?.value || "";
    if (pwd === GM_PASSWORD) {
      gmAuthenticated = true;
      document.getElementById("gm-login-box")?.classList.add("hidden");
      document.getElementById("gm-controls")?.classList.remove("hidden");
      renderGMQuotaStatus();
      renderGMHallDoorsPanel();
      showToast("👑 Autenticado como GM!");
    } else {
      alert("Incorrect password!");
    }
  };
}

const gmForceLaunchBtn = document.getElementById("btn-gm-force-launch");
if (gmForceLaunchBtn) {
  gmForceLaunchBtn.onclick = () => {
    if (!gmAuthenticated) {
      alert("Autentique-se como GM primeiro!");
      return;
    }
    triggerChristmasLaunch({ fromGM: true });
    document.getElementById("gm-modal")?.classList.add("hidden");
  };
}

const gmStartBtn = document.getElementById("btn-gm-start");
if (gmStartBtn) {
  gmStartBtn.onclick = () => {
    if (!gmAuthenticated) {
      alert("Autentique-se como GM primeiro!");
      return;
    }
    const online = 1 + Object.keys(remotePlayers).length;
    const perPlayer = parseInt(document.getElementById("gm-tasks-per-player")?.value, 10) || 5;
    const mins = parseInt(document.getElementById("gm-duration")?.value, 10) || 25;
    const goal = Math.max(10, online * perPlayer);

    roomState.started = true;
    roomState.endTime = Date.now() + mins * 60000;
    roomState.totalGoal = goal;
    roomState.completedCount = Math.min(goal, roomState.completedCount);
    updateHudProgress();

    const msg = `🚨 Lobby doors opened! Target set to ${goal} tasks + Escape Room Locks!`;
    if (isFirebaseReady) {
      db.ref("roomState").update({
        started: true,
        endTime: roomState.endTime,
        totalGoal: goal,
        completedCount: roomState.completedCount,
        lastToast: msg
      });
    } else {
      showToast(msg);
    }
    pushSystemEvent(msg);
    document.getElementById("gm-modal")?.classList.add("hidden");
  };
}

const gmResetBtn = document.getElementById("btn-gm-reset");
if (gmResetBtn) {
  gmResetBtn.onclick = () => {
    if (!gmAuthenticated) {
      alert("Autentique-se como GM primeiro!");
      return;
    }
    const fresh = generateDynamicClues();
    const resetTimestamp = Date.now();
    lastHandledResetAt = resetTimestamp;

    roomState = {
      started: false,
      endTime: 0,
      totalGoal: 22,
      completedCount: 0,
      resetAt: resetTimestamp,
      coopSolved: { fridge: false, servers: false },
      cipherSolved: false,
      lettersPrepared: false,
      gmUnlockedDoors: createDefaultHallDoorsState(),
      escape: {
        safeCode: fresh.safeCode,
        fuelColor: fresh.fuelColor,
        wiresRevealed: false,
        safeOpened: false,
        goldenKeyCollected: false,
        mainframeUnlocked: false,
        scannerRevealed: false,
        fuelRestored: false,
        sleighLaunched: false
      },
      lastToast: "🔄 Room reset by Game Master! Everyone returned to Lobby de Entrada!"
    };

    syncDoorCollisionsNow();
    teleportAllToLobby();
    updateHudProgress();
    renderGMHallDoorsPanel();

    if (isFirebaseReady) {
      db.ref("roomState").set(roomState);
      db.ref("chatMessages").remove();
    } else {
      showToast(roomState.lastToast);
    }
    document.getElementById("gm-modal")?.classList.add("hidden");
  };
}

// ============================================================================
// 9. OPTIMIZED OFFSCREEN PSD LAYER ENGINE (2558x1600) & RESPONSIVE VIEWPORT
// ============================================================================
const canvas = document.getElementById("game-canvas");
const ctx = canvas ? canvas.getContext("2d") : null;

function resizeGameCanvas() {
  if (!canvas) return;
  const wrapper = document.getElementById("game-wrapper");
  if (!wrapper || wrapper.classList.contains("hidden")) return;

  const rect = canvas.getBoundingClientRect();
  const targetW = Math.max(640, Math.round(rect.width || wrapper.clientWidth || 1280));
  const targetH = Math.max(400, Math.round(rect.height || wrapper.clientHeight || 740));

  if (canvas.width !== targetW || canvas.height !== targetH) {
    canvas.width = targetW;
    canvas.height = targetH;
  }
}

window.addEventListener("resize", resizeGameCanvas);
if (typeof ResizeObserver !== "undefined" && canvas) {
  new ResizeObserver(resizeGameCanvas).observe(canvas);
}

if (canvas) {
  canvas.addEventListener("click", e => {
    const pt = getCanvasPointer(canvas, e);

    if (showFullMap) {
      const mapW = Math.min(canvas.width - 120, 1080);
      const mapH = mapW * (WORLD_H / WORLD_W);
      const x0 = (canvas.width - mapW) / 2;
      const y0 = (canvas.height - mapH) / 2 + 16;

      const closeBtnX = x0 + mapW - 115;
      const closeBtnY = y0 - 44;
      if (
        (pt.x >= closeBtnX && pt.x <= closeBtnX + 115 && pt.y >= closeBtnY && pt.y <= closeBtnY + 34) ||
        pt.x < x0 || pt.x > x0 + mapW || pt.y < y0 - 50 || pt.y > y0 + mapH
      ) {
        showFullMap = false;
      }
      return;
    }

    const mmW = 240, mmH = 150, pad = 16;
    const x0 = pad, y0 = canvas.height - mmH - pad;
    if (pt.x >= x0 - 4 && pt.x <= x0 + mmW + 4 && pt.y >= y0 - 4 && pt.y <= y0 + mmH + 4) {
      showFullMap = true;
    }
  });
}

const ASSET_ENGINE = (() => {
  const patterns = {};
  const sprites = {};
  const externalImages = {};
  const boundsCache = {};

  const staticCache = document.createElement("canvas");
  staticCache.width = WORLD_W;
  staticCache.height = WORLD_H;
  const staticCtx = staticCache.getContext("2d", { alpha: false });
  let staticCacheReady = false;

  let rawCollisionMaskData = null;
  let collisionMaskData = null;
  let collisionMaskCanvas = null;
  let collisionMaskW = WORLD_W;
  let collisionMaskH = WORLD_H;

  const ASSET_MANIFEST = {
    background: "assets/Background.png",
    portas_hall: "assets/Portas Hall.png",

    baia_1: "assets/Baia 1.png",
    baia_2: "assets/Baia 2.png",
    baia_3: "assets/Baia 3.png",
    baia_4: "assets/Baia 4.png",
    break_1: "assets/Break Room 1.png",
    break_2: "assets/Break Room 2.png",
    break_3: "assets/Break Room 3.png",
    break_5: "assets/Break Room 5.png",
    break_6: "assets/Break Room 6.png",
    break_7: "assets/Break Room 7.png",
    decor_natal: "assets/Decorações de Natal.png",
    divisao_mesa: "assets/Divisão Mesa Tapete.png",
    hall_1: "assets/Hall 1.png",
    hall_2: "assets/Hall 2.png",
    hall_3: "assets/Hall 3.png",
    hall_4: "assets/Hall 4.png",
    locker_1: "assets/Locker 1.png",
    locker_2: "assets/Locker 2.png",
    locker_3: "assets/Locker 3.png",
    locker_4: "assets/Locker 4.png",
    locker_5: "assets/Locker 5.png",
    locker_6: "assets/Locker 6.png",
    locker_7: "assets/Locker 7.png",
    mesa_tapete: "assets/Mesa Tapete.png",
    mesas_grandes: "assets/Mesas grandes.png",
    aud_a1: "assets/Mini auditório A 1.png",
    aud_a2: "assets/Mini auditório A 2.png",
    aud_a3: "assets/Mini auditório A 3.png",
    aud_a4: "assets/Mini auditório A 4.png",
    aud_a5: "assets/Mini auditório A 5.png",
    aud_a6: "assets/Mini auditório A 6.png",
    aud_a7: "assets/Mini Auditório A 7.png",
    aud_b1: "assets/Mini Auditório B 1.png",
    aud_b2: "assets/Mini Auditório B 2.png",
    aud_b3: "assets/Mini Auditório B 3.png",
    aud_b4: "assets/Mini Auditório B 4.png",
    aud_b5: "assets/Mini Auditório B 5.png",
    aud_b6: "assets/Mini Auditório B 6.png",
    aud_b7: "assets/Mini Auditório B 7.png",
    printer_1: "assets/Printer 1.png",
    printer_2: "assets/Printer 2.png",
    printer_3: "assets/Printer 3.png",
    espera_1: "assets/Sala de Espera.png",
    espera_2: "assets/Sala de Espera 2.png",
    espera_3: "assets/Sala de Espera 3.png",
    manut_1: "assets/Sala de Manutenção 1.png",
    manut_2: "assets/Sala de Manutenção 2.png",
    manut_3: "assets/Sala de Manutenção 3.png",
    manut_4: "assets/Sala de Manutenção 4.png",
    manut_5: "assets/Sala de Manutenção 5.png",
    manut_6: "assets/Sala de Manutenção 6.png",
    manut_7: "assets/Sala de Manutenção 7.png",
    reuniao_g1: "assets/Sala Reunião Grande 1.png",
    reuniao_g2: "assets/Sala Reunião Grande 2.png",
    reuniao_g3: "assets/Sala Reunião Grande 3.png",
    reuniao_g4: "assets/Sala Reunião Grande 4.png",
    reuniao_g5: "assets/Sala Reunião Grande 5.png",
    reuniao_g5_2: "assets/Sala Reunião Grande 5 2.png",
    reuniao_p1: "assets/Sala Reunião pequena 1.png",
    reuniao_p2: "assets/Sala Reunião pequena 2.png",
    security_1: "assets/Security 1.png",
    security_2: "assets/Security 2.png",
    security_3: "assets/Security 3.png",
    storage_1: "assets/Storage Room 1.png",
    storage_2: "assets/Storage Room 2.png",
    storage_3: "assets/Storage Room 3.png",
    storage_4: "assets/Storage Room 4.png",
    terminal_aparencia: "assets/Terminal pra troca de aparencia.png",

    arvore_acesa: "assets/Arvore Acesa.png",
    task_6_tree: "assets/Task 6 - Arvore Apagada.png",
    boneco_aceso: "assets/Boneco Aceso.png",
    boneco_apagado: "assets/Boneco Apagado.png",
    cervo_hall_aceso: "assets/Cervo Hall Aceso.png",
    cervo_hall_apagado: "assets/Cerso Hall Apagado.png",
    cervo_aceso: "assets/Cervo Aceso.png",
    cervo_apagado: "assets/Cervo Apagado.png",
    enfeite_mesa_aceso: "assets/Enfeite de mesa aceso.png",
    enfeite_mesa_apagado: "assets/Enfeite mesa apagado.png",
    luzes_ext_acesas: "assets/Luzes Natal Paredes Externas Acesas.png",
    luzes_ext_apagadas: "assets/Luzes Natal Paredes Externas Apagadas.png",
    presente_aceso: "assets/Presente Aceso.png",
    presente_apagado: "assets/Presente Apagado.png",
    quebra_nozes_aceso: "assets/Quebra Nozes Aceso.png",
    quebra_nozes_apagado: "assets/Quebra Nozes Apagado.png",
    treno_aceso: "assets/Treno Aceso.png",
    treno_apagado: "assets/Treno apagado.png",

    task_1_baia: "assets/Task 1 - Baia.png",
    task_2_aud: "assets/Task 2 - Monitor Auditório.png",
    task_3_maint: "assets/Task 3 - Manutenção.png",
    task_4_reuniao: "assets/Task 4 - Sala de reuniões.png",
    task_5_cookies: "assets/Task 5 - Cookies.png",
    task_7_treno: "assets/Task 7 - Terminal do Trenó.png",
    task_8_cadeira: "assets/Task 8 - Cadeira dobrada.png",
    task_9_letters: "assets/Task 9 - Letters.png",
    task_10_costumes: "assets/Task 10 - Get the costumes.png",
    task_12: "assets/Task 12 - Small Meeting room.png",
    task_13: "assets/Task 13 - Big Meeting Table.png",
    task_14_security: "assets/Task 14 - Security.png"
  };

  const STATIC_LAYER_KEYS = [
    "baia_1", "baia_2", "baia_3", "baia_4",
    "break_1", "break_2", "break_3", "break_5", "break_6", "break_7",
    "divisao_mesa", "mesa_tapete", "mesas_grandes",
    "hall_1", "hall_2", "hall_3", "hall_4",
    "locker_1", "locker_2", "locker_3", "locker_4", "locker_5", "locker_6", "locker_7",
    "aud_a1", "aud_a2", "aud_a3", "aud_a4", "aud_a5", "aud_a6", "aud_a7",
    "aud_b1", "aud_b2", "aud_b3", "aud_b4", "aud_b5", "aud_b6", "aud_b7",
    "printer_1", "printer_2", "printer_3",
    "espera_1", "espera_2", "espera_3",
    "manut_1", "manut_2", "manut_3", "manut_4", "manut_5", "manut_6", "manut_7",
    "reuniao_g1", "reuniao_g2", "reuniao_g3", "reuniao_g4", "reuniao_g5", "reuniao_g5_2",
    "reuniao_p1", "reuniao_p2",
    "security_1", "security_2", "security_3",
    "storage_1", "storage_2", "storage_3", "storage_4",
    "decor_natal", "terminal_aparencia"
  ];

  function isSleighLaunched() {
    return Boolean(roomState && roomState.escape && roomState.escape.sleighLaunched);
  }

  function getStaggeredLitState(phaseOffset, speed, harmonicSpeed) {
    if (!isSleighLaunched()) return false;
    const now = Date.now();
    const wave =
      0.65 * Math.sin(now * speed + phaseOffset) +
      0.35 * Math.cos(now * harmonicSpeed + phaseOffset * 1.7);
    return wave >= -0.15;
  }

  function rebuildStaticCache() {
    const bg = externalImages.background;
    if (!bg || !bg.complete || bg.naturalWidth === 0) return;

    if (staticCache.width !== bg.naturalWidth || staticCache.height !== bg.naturalHeight) {
      staticCache.width = bg.naturalWidth;
      staticCache.height = bg.naturalHeight;
    }

    staticCtx.clearRect(0, 0, staticCache.width, staticCache.height);
    staticCtx.drawImage(bg, 0, 0);

    STATIC_LAYER_KEYS.forEach(key => {
      const img = externalImages[key];
      if (img && img.complete && img.naturalWidth > 0) {
        staticCtx.drawImage(img, 0, 0);
      }
    });

    staticCacheReady = true;
  }

  function makeCanvas(w, h) {
    const c = document.createElement("canvas");
    c.width = w;
    c.height = h;
    return c;
  }

  function loadOptionalPng(key, src) {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      externalImages[key] = img;
      delete boundsCache[key];
      if (key === "background" || STATIC_LAYER_KEYS.includes(key)) {
        rebuildStaticCache();
      }
    };
    img.onerror = () => {
      console.warn("Asset not found:", src);
    };
    img.src = src;
  }

  function getLayerBoundsByKey(key, pad = 4) {
    if (!key) return null;
    const cacheId = `${key}_${pad}`;
    if (cacheId in boundsCache) return boundsCache[cacheId];

    const img = externalImages[key];
    if (!img || !img.complete || img.naturalWidth === 0) return null;

    try {
      const tmp = makeCanvas(img.naturalWidth, img.naturalHeight);
      const tctx = tmp.getContext("2d");
      tctx.drawImage(img, 0, 0);
      const data = tctx.getImageData(0, 0, tmp.width, tmp.height).data;

      let minX = tmp.width, minY = tmp.height, maxX = -1, maxY = -1;
      for (let y = 0; y < tmp.height; y++) {
        for (let x = 0; x < tmp.width; x++) {
          const alpha = data[(y * tmp.width + x) * 4 + 3];
          if (alpha > 20) {
            if (x < minX) minX = x;
            if (y < minY) minY = y;
            if (x > maxX) maxX = x;
            if (y > maxY) maxY = y;
          }
        }
      }

      if (maxX < minX || maxY < minY) {
        boundsCache[cacheId] = null;
        return null;
      }

      const sx = WORLD_W / tmp.width;
      const sy = WORLD_H / tmp.height;

      const box = {
        x: minX * sx - pad,
        y: minY * sy - pad,
        w: (maxX - minX + 1) * sx + pad * 2,
        h: (maxY - minY + 1) * sy + pad * 2
      };
      boundsCache[cacheId] = box;
      return box;
    } catch (err) {
      boundsCache[cacheId] = null;
      return null;
    }
  }

  function applyHallDoorsToCollisionMask() {
    if (!rawCollisionMaskData || !collisionMaskCanvas) return;

    try {
      const g = collisionMaskCanvas.getContext("2d");
      const origCanvas = makeCanvas(collisionMaskW, collisionMaskH);
      origCanvas.getContext("2d").putImageData(
        new ImageData(new Uint8ClampedArray(rawCollisionMaskData), collisionMaskW, collisionMaskH),
        0,
        0
      );

      g.save();
      g.globalCompositeOperation = "source-over";
      g.clearRect(0, 0, collisionMaskW, collisionMaskH);
      g.drawImage(origCanvas, 0, 0);

      g.globalCompositeOperation = "destination-out";
      HALL_RED_DOORS.forEach(door => {
        if (isHallDoorUnlockedByGM(door.id)) {
          g.fillRect(
            Math.floor(door.x - 18),
            Math.floor(door.y - 22),
            Math.ceil(door.w + 36),
            Math.ceil(door.h + 44)
          );
        }
      });
      g.restore();

      collisionMaskData = g.getImageData(0, 0, collisionMaskW, collisionMaskH).data;
    } catch (err) {
      console.warn("Could not sync hall doors into collision mask:", err);
    }
  }

  function loadCollisionMask() {
    const sources = [
      "assets/Colisoes Paredes.png",
      "assets/Colisoes Moveis.png"
    ];

    const c = makeCanvas(WORLD_W, WORLD_H);
    const g = c.getContext("2d");
    let loadedCount = 0;
    let anyLoaded = false;

    const finalizeMask = () => {
      if (!anyLoaded) return;
      collisionMaskW = WORLD_W;
      collisionMaskH = WORLD_H;
      collisionMaskCanvas = c;
      const baseData = g.getImageData(0, 0, WORLD_W, WORLD_H).data;
      rawCollisionMaskData = new Uint8ClampedArray(baseData);
      collisionMaskData = new Uint8ClampedArray(baseData);
      applyHallDoorsToCollisionMask();
    };

    sources.forEach(src => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        try {
          g.drawImage(img, 0, 0, WORLD_W, WORLD_H);
          anyLoaded = true;
        } catch (err) {
          console.error("❌ Erro ao desenhar camada de colisão:", src, err);
        } finally {
          loadedCount++;
          if (loadedCount === sources.length) finalizeMask();
        }
      };
      img.onerror = () => {
        console.warn("⚠️ Não foi possível carregar camada:", src);
        loadedCount++;
        if (loadedCount === sources.length) finalizeMask();
      };
      img.src = src;
    });
  }

  function isBlockedAt(x, y, r = 10) {
    if (!collisionMaskData) return false;
    const pts = [
      [x, y],
      [x - r, y], [x + r, y],
      [x, y - r], [x, y + r],
      [x - r * 0.7, y - r * 0.7], [x + r * 0.7, y - r * 0.7],
      [x - r * 0.7, y + r * 0.7], [x + r * 0.7, y + r * 0.7]
    ];
    for (let i = 0; i < pts.length; i++) {
      const px = Math.floor(pts[i][0]);
      const py = Math.floor(pts[i][1]);
      if (px < 0 || py < 0 || px >= collisionMaskW || py >= collisionMaskH) return true;
      const alpha = collisionMaskData[(py * collisionMaskW + px) * 4 + 3];
      if (alpha > 40) return true;
    }
    return false;
  }

  function buildWoodPattern() {
    if (!ctx) return "#b59d82";
    const c = makeCanvas(256, 256);
    const g = c.getContext("2d");
    const plankH = 32;
    const tones = ["#bfa88e", "#b59d82", "#c7b198", "#ad9479"];
    for (let row = 0; row < 8; row++) {
      const y = row * plankH;
      const offset = (row % 2) * 128;
      for (let col = -1; col < 2; col++) {
        const x = col * 256 + offset;
        g.fillStyle = tones[(row + Math.abs(col)) % tones.length];
        g.fillRect(x, y, 256, plankH);
        g.strokeStyle = "rgba(48, 33, 19, 0.34)";
        g.strokeRect(x, y, 256, plankH);
      }
    }
    return ctx.createPattern(c, "repeat");
  }

  function buildCarpetPattern(baseHex, fleckDark, fleckLight) {
    if (!ctx) return baseHex;
    const c = makeCanvas(96, 96);
    const g = c.getContext("2d");
    g.fillStyle = baseHex;
    g.fillRect(0, 0, 96, 96);
    for (let y = 0; y < 96; y += 3) {
      for (let x = 0; x < 96; x += 3) {
        const n = (x * 17 + y * 31) % 11;
        if (n === 0) { g.fillStyle = fleckDark; g.fillRect(x, y, 2, 2); }
        else if (n === 1) { g.fillStyle = fleckLight; g.fillRect(x, y, 2, 2); }
      }
    }
    return ctx.createPattern(c, "repeat");
  }

  function buildSpeckledTilePattern(c1, c2) {
    if (!ctx) return c1;
    const c = makeCanvas(96, 96);
    const g = c.getContext("2d");
    g.fillStyle = "#64748b";
    g.fillRect(0, 0, 96, 96);
    for (let r = 0; r < 2; r++) {
      for (let col = 0; col < 2; col++) {
        g.fillStyle = (r + col) % 2 === 0 ? c1 : c2;
        g.fillRect(col * 48 + 1.5, r * 48 + 1.5, 45, 45);
      }
    }
    return ctx.createPattern(c, "repeat");
  }

  function buildMetalPlatePattern() {
    if (!ctx) return "#64748b";
    const c = makeCanvas(128, 128);
    const g = c.getContext("2d");
    g.fillStyle = "#64748b";
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "#334155";
    g.lineWidth = 2;
    g.strokeRect(1, 1, 126, 126);
    return ctx.createPattern(c, "repeat");
  }

  function buildErgonomicChairSprite(seatColor) {
    const c = makeCanvas(64, 64);
    const g = c.getContext("2d");
    g.translate(32, 32);
    g.fillStyle = seatColor;
    g.strokeStyle = "#090d16";
    g.lineWidth = 2.5;
    g.beginPath();
    g.roundRect(-15, -14, 30, 26, 8);
    g.fill();
    g.stroke();
    return c;
  }

  function buildWorkstationModuleSprite(screenColor = "#38bdf8") {
    const c = makeCanvas(120, 120);
    const g = c.getContext("2d");
    g.fillStyle = "#e7d3b5";
    g.strokeStyle = "#090d16";
    g.lineWidth = 3;
    g.beginPath();
    g.roundRect(6, 22, 108, 54, 8);
    g.fill();
    g.stroke();
    g.fillStyle = screenColor;
    g.fillRect(24, 15, 72, 6);
    return c;
  }

  function buildPlantSprite() {
    const c = makeCanvas(80, 80);
    const g = c.getContext("2d");
    g.translate(40, 40);
    g.fillStyle = "#16a34a";
    g.strokeStyle = "#090d16";
    g.lineWidth = 3;
    g.beginPath();
    g.arc(0, 0, 22, 0, Math.PI * 2);
    g.fill();
    g.stroke();
    return c;
  }

  function buildChristmasTreeSprite() {
    const c = makeCanvas(190, 210);
    const g = c.getContext("2d");
    g.translate(95, 110);
    g.fillStyle = "#16a34a";
    g.strokeStyle = "#090d16";
    g.lineWidth = 3.5;
    g.beginPath();
    g.moveTo(0, -86);
    g.lineTo(-76, 56);
    g.lineTo(76, 56);
    g.closePath();
    g.fill();
    g.stroke();
    return c;
  }

  function init() {
    patterns.wood = buildWoodPattern();
    patterns.graniteWarm = buildSpeckledTilePattern("#d6ccc2", "#c9ada7");
    patterns.tileSlate = buildSpeckledTilePattern("#cbd5e1", "#94a3b8");
    patterns.carpetSlate = buildCarpetPattern("#94a3b8", "rgba(15,23,42,0.14)", "rgba(255,255,255,0.12)");
    patterns.carpetLobby = buildCarpetPattern("#86a397", "rgba(6,78,59,0.16)", "rgba(255,255,255,0.12)");
    patterns.carpetNavy = buildCarpetPattern("#8c9bb5", "rgba(30,27,75,0.16)", "rgba(255,255,255,0.12)");
    patterns.carpetTaupe = buildCarpetPattern("#b8aba0", "rgba(68,64,60,0.15)", "rgba(255,255,255,0.12)");
    patterns.carpetPlum = buildCarpetPattern("#9d8fb2", "rgba(59,7,100,0.16)", "rgba(255,255,255,0.12)");
    patterns.metalPlate = buildMetalPlatePattern();

    sprites.chairDark = buildErgonomicChairSprite("#334155");
    sprites.chairBlue = buildErgonomicChairSprite("#0369a1");
    sprites.chairRed = buildErgonomicChairSprite("#b91c1c");
    sprites.deskCyan = buildWorkstationModuleSprite("#38bdf8");
    sprites.deskGreen = buildWorkstationModuleSprite("#4ade80");
    sprites.deskGold = buildWorkstationModuleSprite("#facc15");
    sprites.plant = buildPlantSprite();
    sprites.tree = buildChristmasTreeSprite();

    Object.entries(ASSET_MANIFEST).forEach(([key, path]) => {
      loadOptionalPng(key, path);
    });
    loadCollisionMask();
  }

  function drawCroppedLayer(source, camX, camY, viewW, viewH) {
    if (!ctx || !source) return;
    if (source instanceof HTMLImageElement && (!source.complete || source.naturalWidth === 0)) return;
    ctx.drawImage(
      source,
      camX, camY, viewW, viewH,
      camX, camY, viewW, viewH
    );
  }

  const hallDoorsBuffer = makeCanvas(WORLD_W, WORLD_H);
  const hallDoorsBufferCtx = hallDoorsBuffer.getContext("2d");

  function drawFilteredHallDoors(camX, camY, viewW, viewH) {
    const img = externalImages.portas_hall;
    if (!ctx || !img || !img.complete || img.naturalWidth === 0) return;

    if (hallDoorsBuffer.width !== img.naturalWidth || hallDoorsBuffer.height !== img.naturalHeight) {
      hallDoorsBuffer.width = img.naturalWidth;
      hallDoorsBuffer.height = img.naturalHeight;
    }

    const sx = hallDoorsBuffer.width / WORLD_W;
    const sy = hallDoorsBuffer.height / WORLD_H;

    hallDoorsBufferCtx.save();
    hallDoorsBufferCtx.globalCompositeOperation = "source-over";
    hallDoorsBufferCtx.clearRect(0, 0, hallDoorsBuffer.width, hallDoorsBuffer.height);
    hallDoorsBufferCtx.drawImage(img, 0, 0);

    hallDoorsBufferCtx.globalCompositeOperation = "destination-out";
    HALL_RED_DOORS.forEach(door => {
      if (isHallDoorUnlockedByGM(door.id)) {
        hallDoorsBufferCtx.fillRect(
          (door.x - 16) * sx,
          (door.y - 20) * sy,
          (door.w + 32) * sx,
          (door.h + 40) * sy
        );
      }
    });
    hallDoorsBufferCtx.restore();

    drawCroppedLayer(hallDoorsBuffer, camX, camY, viewW, viewH);
  }

  function drawPsdMapWorld(fullWorld = false) {
    if (!staticCacheReady || !canvas) return false;

    const mapW = staticCache.width;
    const mapH = staticCache.height;
    const camX = fullWorld ? 0 : Math.max(0, Math.min(mapW - canvas.width, myPlayer.x - canvas.width / 2));
    const camY = fullWorld ? 0 : Math.max(0, Math.min(mapH - canvas.height, myPlayer.y - canvas.height / 2));
    const viewW = fullWorld ? mapW : Math.min(canvas.width, mapW - camX);
    const viewH = fullWorld ? mapH : Math.min(canvas.height, mapH - camY);

    drawCroppedLayer(staticCache, camX, camY, viewW, viewH);

    const isTaskDone = id => {
      const t = TASK_STATIONS.find(s => s.id === id);
      return !!(t && t.done);
    };

    const drawKey = key => drawCroppedLayer(externalImages[key], camX, camY, viewW, viewH);
    const launched = isSleighLaunched();

    const extLightsLit = getStaggeredLitState(0.0, 0.0085, 0.0031);
    drawKey(extLightsLit ? "luzes_ext_acesas" : "luzes_ext_apagadas");

    const presentLit = getStaggeredLitState(1.3, 0.0029, 0.0067);
    drawKey(presentLit ? "presente_aceso" : "presente_apagado");

    if (launched) {
      const sleighLit = getStaggeredLitState(2.4, 0.0110, 0.0049);
      drawKey(sleighLit ? "treno_aceso" : "treno_apagado");
    } else {
      drawKey("treno_apagado");
      drawKey("task_7_treno");
    }

    const snowmanLit = getStaggeredLitState(0.6, 0.0036, 0.0079);
    drawKey(snowmanLit ? "boneco_aceso" : "boneco_apagado");

    const hallDeerLit = getStaggeredLitState(3.8, 0.0064, 0.0027);
    drawKey(hallDeerLit ? "cervo_hall_aceso" : "cervo_hall_apagado");

    const deerLit = getStaggeredLitState(5.1, 0.0094, 0.0041);
    drawKey(deerLit ? "cervo_aceso" : "cervo_apagado");

    const tableDecorLit = getStaggeredLitState(2.0, 0.0044, 0.0088);
    drawKey(tableDecorLit ? "enfeite_mesa_aceso" : "enfeite_mesa_apagado");

    const nutcrackerLit = getStaggeredLitState(4.4, 0.0072, 0.0033);
    drawKey(nutcrackerLit ? "quebra_nozes_aceso" : "quebra_nozes_apagado");

    drawKey("task_5_cookies");

    if (!isTaskDone("mainframe_key")) drawKey("task_1_baia");
    if (!isTaskDone("who_am_i") || !isTaskDone("tech_riddle")) drawKey("task_2_aud");
    if (!isTaskDone("wires") || !isTaskDone("fuel_vault")) drawKey("task_3_maint");
    if (!isTaskDone("router") || !isTaskDone("gifts")) drawKey("task_4_reuniao");
    if (!isTaskDone("fairy_lights")) drawKey("task_8_cadeira");
    if (!isTaskDone("letters_prep")) drawKey("task_9_letters");
    if (!isTaskDone("pod4_safe")) drawKey("task_10_costumes");
    if (!isTaskDone("task_12_wrap")) drawKey("task_12");
    if (!isTaskDone("task_13_wrap")) drawKey("task_13");
    if (!isTaskDone("letters_dispatch")) drawKey("task_14_security");

    if (getActiveRedHallDoors().length > 0) {
      drawFilteredHallDoors(camX, camY, viewW, viewH);
    }

    return true;
  }

  function drawChristmasTreeOverlay(fullWorld = false) {
    if (!staticCacheReady || !canvas) return;
    const mapW = staticCache.width;
    const mapH = staticCache.height;
    const camX = fullWorld ? 0 : Math.max(0, Math.min(mapW - canvas.width, myPlayer.x - canvas.width / 2));
    const camY = fullWorld ? 0 : Math.max(0, Math.min(mapH - canvas.height, myPlayer.y - canvas.height / 2));
    const viewW = fullWorld ? mapW : Math.min(canvas.width, mapW - camX);
    const viewH = fullWorld ? mapH : Math.min(canvas.height, mapH - camY);

    const isTreeDone = TASK_STATIONS.find(s => s.id === "tree_decor")?.done;
    const key = isTreeDone ? "arvore_acesa" : "task_6_tree";
    drawCroppedLayer(externalImages[key], camX, camY, viewW, viewH);
  }

  return {
    init,
    patterns,
    sprites,
    externalImages,
    staticCache,
    get collisionCanvas() { return collisionMaskCanvas; },
    isCacheReady: () => staticCacheReady,
    hasCollisionMask: () => !!collisionMaskData,
    isBlockedAt,
    getLayerBoundsByKey,
    syncHallDoorCollisions: applyHallDoorsToCollisionMask,
    drawPsdMapWorld,
    drawChristmasTreeOverlay
  };
})();

ASSET_ENGINE.init();

// ============================================================================
// 10. 2.5D RENDERING HELPERS, FURNITURE, GLASS WALLS, LIGHTING & MAPS
// ============================================================================
function spawnConfetti() {
  if (!canvas) return;
  confetti = Array.from({ length: 150 }, () => ({
    x: Math.random() * canvas.width,
    y: Math.random() * -canvas.height,
    r: 5 + Math.random() * 5,
    color: SWEATER_COLORS[Math.floor(Math.random() * SWEATER_COLORS.length)],
    speed: 2 + Math.random() * 3
  }));
}

function draw25DBox(x, y, w, h, depth, topColor, frontColor, radius = 10) {
  if (!ctx) return;
  ctx.save();
  ctx.fillStyle = "rgba(9, 13, 22, 0.28)";
  ctx.beginPath();
  ctx.roundRect(x + 6, y + depth + 4, w, h, radius);
  ctx.fill();

  ctx.fillStyle = frontColor;
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x, y + depth, w, h, radius);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = topColor;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, radius);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

function drawDetailedAvatar(c, p, scale = 0.72) {
  const preset = CHARACTER_PRESETS[p.preset] || CHARACTER_PRESETS.alex;
  const hairCol = p.hairColor || preset.defaultHair;
  const isGrinch = p.outfit === "grinch";
  const isSantaSuit = p.outfit === "santa";
  const isSuit = p.outfit === "suit";

  const faceColor = isGrinch ? "#65a30d" : preset.baseFace;
  const outfitColor = isGrinch ? "#84cc16" : isSantaSuit ? "#dc2626" : (p.color || "#dc2626");

  const t = Date.now() * 0.012;
  const walkSwing = p.moving ? Math.sin(t) * 6 : 0;
  const bob = p.moving ? Math.abs(Math.cos(t)) * -3 : Math.sin(t * 0.25) * 1.2;
  const celebrate = confetti.length > 0 ? Math.abs(Math.sin(t * 0.8)) * -8 : 0;

  c.save();
  c.translate(p.x, p.y + celebrate);
  c.scale(scale, scale);

  c.fillStyle = "rgba(15, 23, 42, 0.34)";
  c.beginPath();
  c.ellipse(0, 24, 17, 7, 0, 0, Math.PI * 2);
  c.fill();

  c.translate(0, bob);
  c.strokeStyle = "#0f172a";
  c.lineWidth = 2.4;

  c.fillStyle = isGrinch ? "#3f6212" : isSantaSuit ? "#0f172a" : "#1e293b";
  c.beginPath();
  c.roundRect(-12, 16 + walkSwing * 0.5, 10, 8, 4);
  c.roundRect(2, 16 - walkSwing * 0.5, 10, 8, 4);
  c.fill();
  c.stroke();

  if (!isGrinch) {
    c.fillStyle = hairCol;
    if (preset.hairStyle === "long") {
      c.beginPath();
      c.roundRect(-16, -24, 32, 35, 14);
      c.fill();
      c.stroke();
    } else if (preset.hairStyle === "bun" && p.dir !== "up") {
      c.beginPath();
      c.arc(0, -31, 8, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    }
  }

  c.fillStyle = outfitColor;
  c.beginPath();
  c.roundRect(-14, -4, 28, 22, 9);
  c.fill();
  c.stroke();

  if (isSuit) {
    c.fillStyle = "#ffffff";
    c.beginPath();
    c.moveTo(-6, -4);
    c.lineTo(0, 8);
    c.lineTo(6, -4);
    c.closePath();
    c.fill();

    c.fillStyle = "#dc2626";
    c.beginPath();
    c.moveTo(-2, -2);
    c.lineTo(2, -2);
    c.lineTo(3, 11);
    c.lineTo(0, 14);
    c.lineTo(-3, 11);
    c.closePath();
    c.fill();

    c.fillStyle = "#38bdf8";
    c.beginPath();
    c.rect(5, 4, 6, 8);
    c.fill();
    c.stroke();
  } else if (isSantaSuit) {
    c.fillStyle = "#ffffff";
    c.fillRect(-3, -4, 6, 22);
    c.fillStyle = "#0f172a";
    c.fillRect(-14, 9, 28, 5);
    c.fillStyle = "#facc15";
    c.beginPath();
    c.rect(-4, 8, 8, 7);
    c.fill();
    c.stroke();
  } else if (isGrinch) {
    c.fillStyle = "#bef264";
    c.beginPath();
    c.moveTo(-6, 0);
    c.lineTo(0, 10);
    c.lineTo(6, 0);
    c.closePath();
    c.fill();
    c.fillStyle = "#dc2626";
    c.fillRect(-13, -4, 26, 4);
  } else {
    c.strokeStyle = "#fef08a";
    c.lineWidth = 2;
    c.beginPath();
    c.moveTo(-10, 4);
    c.lineTo(-5, 0);
    c.lineTo(0, 4);
    c.lineTo(5, 0);
    c.lineTo(10, 4);
    c.stroke();

    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.4;
    c.fillStyle = "rgba(255,255,255,0.28)";
    c.fillRect(-13, 13, 26, 4);
  }

  if (p.hat === "scarf") {
    c.fillStyle = "#16a34a";
    c.beginPath();
    c.roundRect(-15, -5, 30, 7, 3);
    c.fill();
    c.stroke();
    c.fillStyle = "#dc2626";
    c.beginPath();
    c.rect(4, 2, 6, 12);
    c.fill();
    c.stroke();
  }

  c.fillStyle = faceColor;
  c.beginPath();
  c.arc(-17, 6 - walkSwing * 0.6, 4.6, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  c.beginPath();
  c.arc(17, 6 + walkSwing * 0.6, 4.6, 0, Math.PI * 2);
  c.fill();
  c.stroke();

  c.fillStyle = faceColor;
  c.beginPath();
  if (preset.hairStyle === "bot" && !isGrinch) {
    c.roundRect(-14, -29, 28, 25, 8);
  } else {
    c.arc(0, -17, 14.5, 0, Math.PI * 2);
  }
  c.fill();
  c.stroke();

  if (p.dir === "up") {
    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.4;

    if (isGrinch) {
      c.fillStyle = "#65a30d";
      c.beginPath();
      c.arc(0, -17, 14.8, 0, Math.PI * 2);
      c.fill();
      c.stroke();

      c.fillStyle = "#84cc16";
      c.beginPath();
      c.moveTo(-4, -31);
      c.lineTo(0, -39);
      c.lineTo(4, -31);
      c.closePath();
      c.fill();
      c.stroke();
    } else if (preset.hairStyle === "bot") {
      c.fillStyle = "#94a3b8";
      c.beginPath();
      c.roundRect(-14, -29, 28, 25, 8);
      c.fill();
      c.stroke();

      c.beginPath();
      c.moveTo(0, -29);
      c.lineTo(0, -37);
      c.stroke();
      c.fillStyle = hairCol;
      c.beginPath();
      c.arc(0, -38, 3.8, 0, Math.PI * 2);
      c.fill();
      c.stroke();
    } else {
      c.fillStyle = hairCol;
      c.beginPath();
      if (preset.hairStyle === "afro") {
        c.arc(0, -18, 17.5, 0, Math.PI * 2);
      } else if (preset.hairStyle === "long") {
        c.roundRect(-16, -31, 32, 42, 15);
      } else {
        c.arc(0, -17, 15, 0, Math.PI * 2);
      }
      c.fill();
      c.stroke();

      if (preset.hairStyle === "quiff") {
        c.beginPath();
        c.arc(0, -23, 13, Math.PI, 0);
        c.quadraticCurveTo(6, -39, -10, -27);
        c.fill();
        c.stroke();
      } else if (preset.hairStyle === "bun") {
        c.beginPath();
        c.arc(0, -27, 8, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
    }
  } else {
    const lookX = p.dir === "left" ? -3 : p.dir === "right" ? 3 : 0;

    if (isGrinch) {
      c.fillStyle = "#fef08a";
      c.beginPath();
      c.arc(-5 + lookX, -17, 3, 0, Math.PI * 2);
      c.arc(5 + lookX, -17, 3, 0, Math.PI * 2);
      c.fill();
      c.fillStyle = "#dc2626";
      c.beginPath();
      c.arc(-5 + lookX, -17, 1.3, 0, Math.PI * 2);
      c.arc(5 + lookX, -17, 1.3, 0, Math.PI * 2);
      c.fill();

      c.strokeStyle = "#365314";
      c.lineWidth = 2.2;
      c.beginPath();
      c.moveTo(-9 + lookX, -22);
      c.lineTo(-2 + lookX, -19);
      c.moveTo(9 + lookX, -22);
      c.lineTo(2 + lookX, -19);
      c.stroke();

      c.strokeStyle = "#0f172a";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(lookX, -13, 6.5, 0.08 * Math.PI, 0.92 * Math.PI);
      c.stroke();
    } else if (preset.hairStyle === "bot") {
      c.fillStyle = "#0f172a";
      c.beginPath();
      c.roundRect(-10, -23, 20, 10, 4);
      c.fill();
      c.fillStyle = hairCol;
      c.beginPath();
      c.arc(-4 + lookX, -18, 2.3, 0, Math.PI * 2);
      c.arc(4 + lookX, -18, 2.3, 0, Math.PI * 2);
      c.fill();
    } else {
      c.fillStyle = preset.eyeColor;
      c.beginPath();
      c.arc(-5 + lookX, -17, 2.4, 0, Math.PI * 2);
      c.arc(5 + lookX, -17, 2.4, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = "#ffffff";
      c.beginPath();
      c.arc(-5.6 + lookX, -17.8, 0.9, 0, Math.PI * 2);
      c.arc(4.4 + lookX, -17.8, 0.9, 0, Math.PI * 2);
      c.fill();

      c.fillStyle = "rgba(244, 63, 94, 0.28)";
      c.beginPath();
      c.ellipse(-8 + lookX, -13, 2.5, 1.5, 0, 0, Math.PI * 2);
      c.ellipse(8 + lookX, -13, 2.5, 1.5, 0, 0, Math.PI * 2);
      c.fill();

      c.strokeStyle = "#0f172a";
      c.lineWidth = 2;
      c.beginPath();
      c.arc(lookX, -13, 3.6, 0.1 * Math.PI, 0.9 * Math.PI);
      c.stroke();
    }

    c.strokeStyle = "#0f172a";
    c.lineWidth = 2.4;
    if (isGrinch) {
      c.fillStyle = "#84cc16";
      c.beginPath();
      c.moveTo(-4, -31);
      c.lineTo(0, -39);
      c.lineTo(4, -31);
      c.closePath();
      c.fill();
      c.stroke();
    } else {
      c.fillStyle = hairCol;
      if (preset.hairStyle === "short" || preset.hairStyle === "bun") {
        c.beginPath();
        c.arc(0, -20, 15, Math.PI, 0);
        c.fill();
        c.stroke();
      } else if (preset.hairStyle === "quiff") {
        c.beginPath();
        c.arc(0, -20, 15, Math.PI, 0);
        c.quadraticCurveTo(6, -39, -10, -27);
        c.fill();
        c.stroke();
      } else if (preset.hairStyle === "long") {
        c.beginPath();
        c.arc(0, -20, 15, Math.PI, 0);
        c.fill();
        c.stroke();
      } else if (preset.hairStyle === "afro") {
        c.beginPath();
        c.arc(0, -22, 17.5, Math.PI * 0.85, Math.PI * 0.15);
        c.fill();
        c.stroke();
      } else if (preset.hairStyle === "bot") {
        c.beginPath();
        c.moveTo(0, -29);
        c.lineTo(0, -37);
        c.stroke();
        c.fillStyle = hairCol;
        c.beginPath();
        c.arc(0, -38, 3.8, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
    }
  }

  c.strokeStyle = "#0f172a";
  c.lineWidth = 2.4;
  if (p.hat === "santa") {
    c.fillStyle = "#dc2626";
    c.beginPath();
    c.moveTo(-13, -27);
    c.lineTo(2, -45);
    c.lineTo(13, -27);
    c.closePath();
    c.fill();
    c.stroke();
    c.fillStyle = "#fff";
    c.beginPath();
    c.roundRect(-14, -30, 28, 6, 3);
    c.fill();
    c.stroke();
    c.beginPath();
    c.arc(2, -45, 4.5, 0, Math.PI * 2);
    c.fill();
    c.stroke();
  } else if (p.hat === "reindeer") {
    c.strokeStyle = "#78350f";
    c.lineWidth = 3.5;
    c.beginPath();
    c.moveTo(-7, -30);
    c.lineTo(-13, -44);
    c.moveTo(-10, -37);
    c.lineTo(-5, -41);
    c.moveTo(7, -30);
    c.lineTo(13, -44);
    c.moveTo(10, -37);
    c.lineTo(5, -41);
    c.stroke();
  } else if (p.hat === "headset") {
    c.strokeStyle = "#334155";
    c.lineWidth = 3.5;
    c.beginPath();
    c.arc(0, -17, 16.5, Math.PI, 0);
    c.stroke();
    c.fillStyle = "#0ea5e9";
    c.beginPath();
    c.rect(-18, -21, 5, 9);
    c.rect(13, -21, 5, 9);
    c.fill();
  }

  if (scale < 1.2) {
    c.font = "bold 15px sans-serif";
    c.textAlign = "center";
    c.fillStyle = "#ffffff";
    c.strokeStyle = "#090d16";
    c.lineWidth = 3.5;
    c.strokeText(p.name, 0, -52);
    c.fillText(p.name, 0, -52);

    if (p.chat && Date.now() - p.chatTime < 6000) {
      const textW = c.measureText(p.chat).width + 18;
      c.fillStyle = "#ffffff";
      c.strokeStyle = "#0f172a";
      c.lineWidth = 2;
      c.beginPath();
      c.roundRect(-textW / 2, -84, textW, 25, 8);
      c.fill();
      c.stroke();
      c.fillStyle = "#0f172a";
      c.font = "13px sans-serif";
      c.fillText(p.chat, 0, -67);
    }
  }

  c.restore();
}

function drawChairSprite(x, y, angle = 0, variant = "chairDark") {
  if (!ctx) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(ASSET_ENGINE.sprites[variant], -14, -14, 28, 28);
  ctx.restore();
}

function drawWorkstationSprite(x, y, angle = 0, variant = "deskCyan") {
  if (!ctx) return;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.drawImage(ASSET_ENGINE.sprites[variant], -24, -24, 48, 48);
  ctx.restore();
}

function drawDeskCluster(cl) {
  if (cl.orientation === "vertical") {
    for (let i = 0; i < cl.slots; i++) {
      const syPos = cl.y + 28 + i * 56;
      if (cl.faces.includes("left")) {
        drawChairSprite(cl.x + 28, syPos, -Math.PI / 2, "chairDark");
        drawWorkstationSprite(cl.x - 8, syPos, -Math.PI / 2, i % 2 === 0 ? "deskCyan" : "deskGreen");
      }
      if (cl.faces.includes("right")) {
        drawChairSprite(cl.x - 28, syPos, Math.PI / 2, "chairBlue");
        drawWorkstationSprite(cl.x + 8, syPos, Math.PI / 2, i % 2 === 0 ? "deskGreen" : "deskGold");
      }
    }
  } else {
    for (let i = 0; i < cl.slots; i++) {
      const sxPos = cl.x + 28 + i * 56;
      if (cl.faces.includes("up")) {
        drawChairSprite(sxPos, cl.y + 28, 0, "chairDark");
        drawWorkstationSprite(sxPos, cl.y - 8, 0, i % 2 === 0 ? "deskCyan" : "deskGold");
      }
      if (cl.faces.includes("down")) {
        drawChairSprite(sxPos, cl.y - 28, Math.PI, "chairBlue");
        drawWorkstationSprite(sxPos, cl.y + 8, Math.PI, i % 2 === 0 ? "deskGreen" : "deskCyan");
      }
    }
  }
}

function drawTexturedZone(z) {
  if (!ctx) return;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(z.x, z.y, z.w, z.h, 12);
  ctx.fillStyle = ASSET_ENGINE.patterns[z.tex] || z.floor;
  ctx.fill();
  ctx.restore();
}

function draw25DWalls(walls, fillTop = "#334155", fillFront = "#0f172a") {
  if (!ctx) return;
  walls.forEach(w => {
    ctx.fillStyle = fillFront;
    ctx.fillRect(w.x, w.y + w.h, w.w, 6);
    ctx.fillStyle = fillTop;
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 2;
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeRect(w.x, w.y, w.w, w.h);
  });
}

function drawGlassWalls(walls) {
  if (!ctx) return;
  ctx.save();
  walls.forEach(w => {
    ctx.fillStyle = "rgba(186, 230, 253, 0.52)";
    ctx.fillRect(w.x, w.y + w.h, w.w, 6);
    ctx.fillStyle = "#475569";
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 2;
    ctx.fillRect(w.x, w.y, w.w, w.h);
    ctx.strokeRect(w.x, w.y, w.w, w.h);
  });
  ctx.restore();
}

function drawHallRedDoors() {
  // Retângulos vermelhos removidos: o visual das portas vem de assets/Portas Hall.png
}

function drawFallbackProceduralWorld() {
  if (!ctx) return;
  ctx.fillStyle = ASSET_ENGINE.patterns.wood;
  ctx.fillRect(0, 0, WORLD_W, WORLD_H);

  ZONES.forEach(z => {
    drawTexturedZone(z);
    ctx.fillStyle = "rgba(15, 23, 42, 0.82)";
    ctx.font = "900 13px sans-serif";
    ctx.textAlign = "left";
    ctx.fillText(z.name, z.x + 14, z.y + 24);
  });

  OFFICE_TABLES.forEach(t => draw25DBox(t.x, t.y, t.w, t.h - 8, 8, "#f8fafc", "#64748b", 18));
  DESK_CLUSTERS.forEach(drawDeskCluster);
  draw25DWalls(STATIC_WALLS, "#334155", "#0f172a");
  drawGlassWalls(GLASS_WALLS);
}

function drawAtmosphericLighting(camX, camY, fullWorld = false) {
  if (!ctx || !canvas) return;
  ctx.save();
  ctx.globalCompositeOperation = "screen";

  const lights = [
    { x: 256,  y: 160,  r: 210, col: "rgba(254, 240, 138, 0.14)" },
    { x: 1306, y: 150,  r: 230, col: "rgba(186, 230, 253, 0.14)" },
    { x: 1306, y: 710,  r: 300, col: "rgba(167, 243, 208, 0.16)" },
    { x: 2265, y: 695,  r: 220, col: "rgba(199, 210, 254, 0.14)" },
    { x: 2265, y: 990,  r: 220, col: "rgba(199, 210, 254, 0.14)" },
    { x: 256,  y: 1395, r: 220, col: "rgba(254, 215, 170, 0.14)" },
    { x: 1965, y: 1250, r: 190, col: "rgba(56, 189, 248, 0.16)" },
    { x: 2315, y: 1250, r: 190, col: "rgba(56, 189, 248, 0.16)" }
  ];

  lights.forEach(l => {
    if (!fullWorld && (l.x + l.r < camX || l.x - l.r > camX + canvas.width || l.y + l.r < camY || l.y - l.r > camY + canvas.height)) return;
    const grad = ctx.createRadialGradient(l.x, l.y, 8, l.x, l.y, l.r);
    grad.addColorStop(0, l.col);
    grad.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(l.x, l.y, l.r, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.restore();
}

// ============================================================================
// 10B. MINIMAP IN BOTTOM-LEFT CORNER (CLICKABLE TO OPEN FULL MAP)
// ============================================================================
function drawMinimap() {
  if (!ctx || !canvas) return;
  const mmW = 240;
  const mmH = 150;
  const pad = 16;
  const x0 = pad;
  const y0 = canvas.height - mmH - pad;
  const sxMap = mmW / WORLD_W;
  const syMap = mmH / WORLD_H;

  ctx.save();
  ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
  ctx.strokeStyle = "#f59e0b";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.roundRect(x0 - 4, y0 - 4, mmW + 8, mmH + 8, 12);
  ctx.fill();
  ctx.stroke();

  if (ASSET_ENGINE.isCacheReady()) {
    ctx.drawImage(ASSET_ENGINE.staticCache, x0, y0, mmW, mmH);
  } else {
    ctx.fillStyle = "#334155";
    ctx.beginPath();
    ctx.roundRect(x0, y0, mmW, mmH, 8);
    ctx.fill();

    ZONES.forEach(z => {
      ctx.fillStyle = z.floor;
      ctx.globalAlpha = 0.85;
      ctx.fillRect(x0 + z.x * sxMap, y0 + z.y * syMap, z.w * sxMap, z.h * syMap);
    });
    ctx.globalAlpha = 1;
  }

  TASK_STATIONS.forEach(st => {
    if (st.done) return;
    const box = getStationBox(st);
    ctx.fillStyle = st.chain ? "#f97316" : "#38bdf8";
    ctx.beginPath();
    ctx.arc(x0 + box.cx * sxMap, y0 + box.cy * syMap, 2.6, 0, Math.PI * 2);
    ctx.fill();
  });

  CLUE_STATIONS.forEach(cl => {
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(x0 + cl.x * sxMap, y0 + cl.y * syMap, 2.3, 0, Math.PI * 2);
    ctx.fill();
  });

  Object.values(remotePlayers).forEach(rp => {
    ctx.fillStyle = rp.outfit === "grinch" ? "#84cc16" : (rp.color || "#ec4899");
    ctx.beginPath();
    ctx.arc(x0 + rp.x * sxMap, y0 + rp.y * syMap, 3.2, 0, Math.PI * 2);
    ctx.fill();
  });

  const pulse = 4 + Math.sin(Date.now() * 0.01) * 1.2;
  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.arc(x0 + myPlayer.x * sxMap, y0 + myPlayer.y * syMap, pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  if (!overviewZoomMode) {
    const camX = Math.max(0, Math.min(WORLD_W - canvas.width, myPlayer.x - canvas.width / 2));
    const camY = Math.max(0, Math.min(WORLD_H - canvas.height, myPlayer.y - canvas.height / 2));
    ctx.strokeStyle = "rgba(255, 255, 255, 0.55)";
    ctx.lineWidth = 1.2;
    ctx.strokeRect(x0 + camX * sxMap, y0 + camY * syMap, canvas.width * sxMap, canvas.height * syMap);
  }

  ctx.fillStyle = "#facc15";
  ctx.font = "900 10px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText(overviewZoomMode ? "🔭 FULL VIEW [P]" : "🗺️ RADAR [M]", x0 + 6, y0 + 13);

  ctx.restore();
}

// ============================================================================
// 10C. TACTICAL FULL-SCREEN MAP OVERLAY ([M] / [TAB] / CLICK MINIMAP)
// ============================================================================
function drawFullMapOverlay() {
  if (!ctx || !canvas) return;
  const mapW = Math.min(canvas.width - 120, 1080);
  const mapH = mapW * (WORLD_H / WORLD_W);
  const x0 = (canvas.width - mapW) / 2;
  const y0 = (canvas.height - mapH) / 2 + 16;
  const sxMap = mapW / WORLD_W;
  const syMap = mapH / WORLD_H;

  ctx.save();

  ctx.fillStyle = "rgba(9, 13, 22, 0.82)";
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = "#1e293b";
  ctx.strokeStyle = "#f59e0b";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(x0 - 16, y0 - 54, mapW + 32, mapH + 98, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#facc15";
  ctx.font = "900 18px sans-serif";
  ctx.textAlign = "left";
  ctx.fillText("🗺️ SAP iXp OFFICE — TACTICAL MAP  [Press M or Tab to close]", x0, y0 - 22);

  ctx.fillStyle = "#ef4444";
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.roundRect(x0 + mapW - 115, y0 - 44, 115, 32, 8);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = "#ffffff";
  ctx.font = "900 13px sans-serif";
  ctx.textAlign = "center";
  ctx.fillText("✕ CLOSE [M]", x0 + mapW - 57, y0 - 23);

  if (ASSET_ENGINE.isCacheReady()) {
    ctx.drawImage(ASSET_ENGINE.staticCache, x0, y0, mapW, mapH);
  } else {
    ctx.fillStyle = "#8c7a6b";
    ctx.beginPath();
    ctx.roundRect(x0, y0, mapW, mapH, 10);
    ctx.fill();

    ZONES.forEach(z => {
      ctx.fillStyle = z.floor;
      ctx.fillRect(x0 + z.x * sxMap, y0 + z.y * syMap, z.w * sxMap, z.h * syMap);
    });
  }

  TASK_STATIONS.forEach(st => {
    const box = getStationBox(st);
    const px = x0 + box.cx * sxMap;
    const py = y0 + box.cy * syMap;

    ctx.fillStyle = st.done ? "#22c55e" : st.chain ? "#f97316" : "#38bdf8";
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, st.done ? 5 : 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    if (!st.done) {
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#090d16";
      ctx.lineWidth = 2.5;
      ctx.font = "800 9.5px sans-serif";
      ctx.textAlign = "center";
      ctx.strokeText(st.title.split(" [")[0], px, py - 10);
      ctx.fillText(st.title.split(" [")[0], px, py - 10);
    }
  });

  const launchBox = getStationBox(LAUNCH_CONSOLE);
  const lx = x0 + launchBox.cx * sxMap;
  const ly = y0 + launchBox.cy * syMap;
  ctx.fillStyle = "#eab308";
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(lx, ly, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  Object.values(remotePlayers).forEach(rp => {
    const rpx = x0 + rp.x * sxMap;
    const rpy = y0 + rp.y * syMap;
    ctx.fillStyle = rp.outfit === "grinch" ? "#84cc16" : (rp.color || "#ec4899");
    ctx.strokeStyle = "#090d16";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(rpx, rpy, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  });

  const mx = x0 + myPlayer.x * sxMap;
  const my = y0 + myPlayer.y * syMap;
  const ringR = 11 + Math.sin(Date.now() * 0.012) * 3;
  ctx.strokeStyle = "#facc15";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(mx, my, ringR, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = "#ffffff";
  ctx.strokeStyle = "#090d16";
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(mx, my, 6.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#facc15";
  ctx.font = "900 11px sans-serif";
  ctx.textAlign = "center";
  ctx.strokeText("YOU", mx, my - 13);
  ctx.fillText("YOU", mx, my - 13);

  const legY = y0 + mapH + 22;
  ctx.font = "800 12px sans-serif";
  ctx.textAlign = "left";
  ctx.fillStyle = "#f97316";
  ctx.fillText("● Escape Chain Task", x0, legY);
  ctx.fillStyle = "#38bdf8";
  ctx.fillText("● Holiday Task", x0 + 160, legY);
  ctx.fillStyle = "#22c55e";
  ctx.fillText("● Completed", x0 + 285, legY);
  ctx.fillStyle = "#eab308";
  ctx.fillText("● Sleigh Console", x0 + 400, legY);
  ctx.fillStyle = "#ffffff";
  ctx.fillText("● Your Position", x0 + 535, legY);

  ctx.restore();
}

// ============================================================================
// 11. MAIN WORLD RENDER LOOP (DEPTH-SORTED + FULL OVERVIEW SUPPORT)
// ============================================================================
function renderWorld() {
  if (!ctx || !canvas) return;
  resizeGameCanvas();
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  ctx.save();
  let camX = 0;
  let camY = 0;

  if (overviewZoomMode) {
    const scaleX = canvas.width / WORLD_W;
    const scaleY = canvas.height / WORLD_H;
    const scale = Math.min(scaleX, scaleY);
    const offsetX = (canvas.width - WORLD_W * scale) / 2;
    const offsetY = (canvas.height - WORLD_H * scale) / 2;

    ctx.fillStyle = "#090d16";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.translate(offsetX, offsetY);
    ctx.scale(scale, scale);

    if (!ASSET_ENGINE.drawPsdMapWorld(true)) {
      drawFallbackProceduralWorld();
    }

    if (!isLockerDoorUnlocked()) {
      const doorImg = getNewTaskImg(NEW_TASK_SPRITES.locker.door);
      const panelImg = getNewTaskImg(NEW_TASK_SPRITES.locker.panel);
      if (doorImg && doorImg.complete && doorImg.naturalWidth > 0) {
        ctx.drawImage(doorImg, 0, 0, WORLD_W, WORLD_H);
      }
      if (panelImg && panelImg.complete && panelImg.naturalWidth > 0) {
        ctx.drawImage(panelImg, 0, 0, WORLD_W, WORLD_H);
      }
    }
  } else {
    camX = Math.max(0, Math.min(WORLD_W - canvas.width, myPlayer.x - canvas.width / 2));
    camY = Math.max(0, Math.min(WORLD_H - canvas.height, myPlayer.y - canvas.height / 2));
    ctx.translate(-camX, -camY);

    if (!ASSET_ENGINE.drawPsdMapWorld(false)) {
      drawFallbackProceduralWorld();
    }

    if (!isLockerDoorUnlocked()) {
      const doorImg = getNewTaskImg(NEW_TASK_SPRITES.locker.door);
      const panelImg = getNewTaskImg(NEW_TASK_SPRITES.locker.panel);

      if (doorImg && doorImg.complete && doorImg.naturalWidth > 0) {
        ctx.drawImage(doorImg, 0, 0, WORLD_W, WORLD_H);
      }
      if (panelImg && panelImg.complete && panelImg.naturalWidth > 0) {
        ctx.drawImage(panelImg, 0, 0, WORLD_W, WORLD_H);
      }

      // Colisão da porta fechada na entrada dos lockers
      const lockerDoorCollider = { x: 1560, y: 1125, w: 230, h: 65 };
      const r = 16;
      if (
        myPlayer.x + r > lockerDoorCollider.x &&
        myPlayer.x - r < lockerDoorCollider.x + lockerDoorCollider.w &&
        myPlayer.y + r > lockerDoorCollider.y &&
        myPlayer.y - r < lockerDoorCollider.y + lockerDoorCollider.h
      ) {
        if (myPlayer.y < lockerDoorCollider.y + lockerDoorCollider.h / 2) {
          myPlayer.y = lockerDoorCollider.y - r;
        } else {
          myPlayer.y = lockerDoorCollider.y + lockerDoorCollider.h + r;
        }
      }
    }
  }

  // Quadrados amarelos pulsantes nas estações de task ainda pendentes
  const pulsePhase = 0.5 + 0.5 * Math.sin(Date.now() * 0.006);
  TASK_STATIONS.forEach(st => {
    if (st.done) return;
    if (st.id === "locker_door" && isLockerDoorUnlocked()) return;
    const box = st.id === "locker_door"
      ? { x: 1554, y: 1114, w: 30, h: 28 }
      : getStationBox(st);
    const pad = 6 + pulsePhase * 4;
    ctx.save();
    ctx.strokeStyle = `rgba(250, 204, 21, ${0.55 + pulsePhase * 0.45})`;
    ctx.lineWidth = 2.5 + pulsePhase * 1.5;
    ctx.beginPath();
    ctx.roundRect(box.x - pad, box.y - pad, box.w + pad * 2, box.h + pad * 2, 10);
    ctx.stroke();
    ctx.restore();
  });

  const drawables = [];

  Object.values(remotePlayers).forEach(rp => {
    drawables.push({
      sortY: rp.y,
      draw: () => drawDetailedAvatar(ctx, rp, 0.72)
    });
  });

  drawables.push({
    sortY: myPlayer.y,
    draw: () => drawDetailedAvatar(ctx, myPlayer, 0.72)
  });

  drawables.sort((a, b) => a.sortY - b.sortY);
  drawables.forEach(d => d.draw());

  ASSET_ENGINE.drawChristmasTreeOverlay(overviewZoomMode);

  if (debugCollisions) {
    if (ASSET_ENGINE.hasCollisionMask() && ASSET_ENGINE.collisionCanvas) {
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.drawImage(ASSET_ENGINE.collisionCanvas, 0, 0, WORLD_W, WORLD_H);
      ctx.restore();
    } else {
      getAllActiveColliders().forEach(w => {
        ctx.fillStyle = "rgba(239, 68, 68, 0.28)";
        ctx.fillRect(w.x, w.y, w.w, w.h);
      });
    }

    if (!isLockerDoorUnlocked()) {
      ctx.fillStyle = "rgba(239, 68, 68, 0.4)";
      ctx.fillRect(1560, 1125, 230, 65);
    }

    const tree = CHRISTMAS_TREE_ZONE;
    ctx.strokeStyle = "#facc15";
    ctx.lineWidth = 2;
    ctx.strokeRect(tree.area.x, tree.area.y, tree.area.w, tree.area.h);
    ctx.fillStyle = "rgba(239, 68, 68, 0.45)";
    ctx.fillRect(tree.trunk.x, tree.trunk.y, tree.trunk.w, tree.trunk.h);
  }

  const nearby = getNearbyInteractable();
  if (nearby) {
    let px = myPlayer.x;
    let py = myPlayer.y - 44;
    let label = "[E] Interact";

    if (nearby.type === "wardrobe") {
      px = nearby.x;
      py = nearby.y - 26;
      label = "[E] Change Outfit";
    } else if (nearby.type === "launch") {
      px = nearby.box.cx;
      py = nearby.box.y - 12;
      label = "[E] Sleigh Launch Console";
    } else if (nearby.type === "clue") {
      px = nearby.clue.x;
      py = nearby.clue.y - 22;
      label = "[E] Read Clue";
    } else if (nearby.type === "cipher") {
      px = CIPHER_TERMINAL.x;
      py = CIPHER_TERMINAL.y - 22;
      label = "[E] Master Cipher";
    } else if (nearby.type === "task") {
      const stBox = getStationBox(nearby.station);
      px = stBox.cx;
      py = stBox.y - 12;
      label = `[E] ${nearby.station.title}`;
    }

    ctx.font = "900 13px sans-serif";
    ctx.textAlign = "center";
    const w = ctx.measureText(label).width + 20;
    ctx.fillStyle = "#090d16";
    ctx.beginPath();
    ctx.roundRect(px - w / 2, py - 14, w, 26, 8);
    ctx.fill();
    ctx.fillStyle = "#facc15";
    ctx.fillText(label, px, py + 4);
  }

  if (!overviewZoomMode) {
    drawAtmosphericLighting(camX, camY, false);
  }

  ctx.restore();

  if (confetti.length > 0) {
    confetti.forEach(cf => {
      cf.y += cf.speed;
      if (cf.y > canvas.height) cf.y = -10;
      ctx.fillStyle = cf.color;
      ctx.fillRect(cf.x, cf.y, cf.r, cf.r * 0.6);
    });
  }

  drawMinimap();

  if (showFullMap) {
    drawFullMapOverlay();
  }
}

function gameLoop() {
  updateMovement();
  checkCoopZones();
  renderWorld();
  requestAnimationFrame(gameLoop);
}
// ============================================================================
// HUD TIMER LOOP (ATUALIZA #timer-display COM BASE NO roomState)
// ============================================================================
function updateTimerDisplay() {
  const el = document.getElementById("timer-display");
  if (!el) return;

  if (!roomState || !roomState.started || !roomState.endTime) {
    el.textContent = "⏳ Waiting for GM";
    return;
  }

  const remainingMs = Math.max(0, roomState.endTime - Date.now());
  const totalSec = Math.floor(remainingMs / 1000);
  const mins = String(Math.floor(totalSec / 60)).padStart(2, "0");
  const secs = String(totalSec % 60).padStart(2, "0");

  el.textContent = remainingMs > 0 ? `⏳ ${mins}:${secs}` : "⏰ Time's Up!";
}

updateTimerDisplay();
setInterval(updateTimerDisplay, 1000);

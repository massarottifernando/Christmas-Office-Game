// ============================================================================
// SAP iXp — Office Holiday Escape | Módulo 1: map_data.js
// Camadas Assets, Enfeites (Apagado/Aceso), Colisões, Bots e 40 Enigmas
// ============================================================================

const WORLD_W = 2400;
const WORLD_H = 1500;
const ASSET_DIR = "assets/";

// 1. Camadas Estáticas (Cenário Base Cacheado)
const STATIC_LAYER_FILES = [
  "Background.png",
  "Decorações de Natal.png",
  "Mesas grandes.png",
  "Mesa Tapete.png",
  "Divisão Mesa Tapete.png",
  "Baia 1.png", "Baia 2.png", "Baia 3.png", "Baia 4.png",
  "Break Room 1.png", "Break Room 2.png", "Break Room 3.png",
  "Break Room 5.png", "Break Room 6.png", "Break Room 7.png",
  "Storage Room 1.png", "Storage Room 2.png", "Storage Room 3.png", "Storage Room 4.png",
  "Sala de Espera.png", "Sala de Espera 2.png", "Sala de Espera 3.png",
  "Sala Reunião Grande 1.png", "Sala Reunião Grande 2.png", "Sala Reunião Grande 3.png",
  "Sala Reunião Grande 4.png", "Sala Reunião Grande 5.png", "Sala Reunião Grande 5 2.png",
  "Sala Reunião pequena 1.png", "Sala Reunião pequena 2.png",
  "Sala de Manutenção 1.png", "Sala de Manutenção 2.png", "Sala de Manutenção 3.png",
  "Sala de Manutenção 4.png", "Sala de Manutenção 5.png", "Sala de Manutenção 6.png", "Sala de Manutenção 7.png",
  "Mini auditório A 1.png", "Mini auditório A 2.png", "Mini auditório A 3.png",
  "Mini auditório A 4.png", "Mini auditório A 5.png", "Mini auditório A 6.png", "Mini Auditório A 7.png",
  "Mini Auditório B 1.png", "Mini Auditório B 2.png", "Mini Auditório B 3.png",
  "Mini Auditório B 4.png", "Mini Auditório B 5.png", "Mini Auditório B 6.png", "Mini Auditório B 7.png",
  "Security 1.png", "Security 2.png", "Security 3.png",
  "Locker 1.png", "Locker 2.png", "Locker 3.png", "Locker 4.png",
  "Locker 5.png", "Locker 6.png", "Locker 7.png",
  "Hall 1.png", "Hall 2.png", "Hall 3.png", "Hall 4.png",
  "Printer 1.png", "Printer 2.png", "Printer 3.png"
];

// 2. Pares de Enfeites de Natal (Apagado -> Aceso)
const HOLIDAY_PAIRS = [
  { id: "enfeite_mesa", name: "Hallway Table Garlands", taskIds: ["task1"], offFile: "Enfeite mesa apagado.png", onFile: "Enfeite de mesa aceso.png" },
  { id: "boneco",       name: "Lobby Snowman",          taskIds: ["task2"], offFile: "Boneco Apagado.png",       onFile: "Boneco Aceso.png" },
  { id: "luzes_ext",    name: "Perimeter String Lights",taskIds: ["task3"], offFile: "Luzes Natal Paredes Externas Apagadas.png", onFile: "Luzes Natal Paredes Externas Acesas.png" },
  { id: "quebra_nozes", name: "Meeting Nutcracker",     taskIds: ["task4"], offFile: "Quebra Nozes Apagado.png", onFile: "Quebra Nozes Aceso.png" },
  { id: "presente",     name: "Tree Gift Boxes",        taskIds: ["task5"], offFile: "Presente Apagado.png",     onFile: "Presente Aceso.png" },
  { id: "arvore",       name: "Main Holiday Tree",      taskIds: ["task6"], offFile: null,                       onFile: "Arvore Acesa.png" },
  { id: "treno",        name: "Santa's Sleigh",         taskIds: ["task7"], offFile: "Treno apagado.png",        onFile: "Treno Aceso.png" },
  { id: "cervo",        name: "Flying Reindeer Team",   taskIds: ["task8"], offFile: "Cervo Apagado.png",        onFile: "Cervo Aceso.png" },
  { id: "cervo_hall",   name: "Lobby Golden Reindeer",  taskIds: ["task9", "task10"], offFile: "Cerso Hall Apagado.png", onFile: "Cervo Hall Aceso.png" }
];

// 3. 10 Estações de Task + Terminal de Aparência
const INTERACTIVE_STATIONS = [
  { id: "task1",  type: "task", room: "South Workstations", title: "Workstation Cipher",        file: "Task 1 - Baia.png",             fallbackX: 525,  fallbackY: 1280, done: false },
  { id: "task2",  type: "task", room: "Mini Auditorium B",  title: "Auditorium Monitor",        file: "Task 2 - Monitor Auditório.png",  fallbackX: 2055, fallbackY: 1085, done: false },
  { id: "task3",  type: "task", room: "Maintenance Room",   title: "Maintenance Circuit",       file: "Task 3 - Manutenção.png",       fallbackX: 1060, fallbackY: 1140, done: false },
  { id: "task4",  type: "task", room: "Main Meeting Room",  title: "Meeting Room Archive",      file: "Task 4 - Sala de reuniões.png", fallbackX: 210,  fallbackY: 1210, done: false },
  { id: "task5",  type: "task", room: "Break Room",         title: "Break Room Cookie Oven",    file: "Task 5 - Cookies.png",          fallbackX: 350,  fallbackY: 110,  done: false },
  { id: "task6",  type: "task", room: "Northwest Hall",     title: "Holiday Tree Illumination", file: "Task 6 - Arvore Apagada.png",   fallbackX: 705,  fallbackY: 415,  done: false, hideWhenDone: true },
  { id: "task7",  type: "task", room: "Central Lobby",      title: "Sleigh Control Terminal",   file: "Task 7 - Terminal do Trenó.png",  fallbackX: 1125, fallbackY: 445,  done: false },
  { id: "task8",  type: "task", room: "North Lounge",       title: "Lounge Seat Mystery",       file: "Task 8 - Cadeira dobrada.png",  fallbackX: 1280, fallbackY: 160,  done: false },
  { id: "task9",  type: "task", room: "East Meeting Area",  title: "Holiday Mail & Letters",    file: "Task 9 - Letters.png",          fallbackX: 1980, fallbackY: 740,  done: false },
  { id: "task10", type: "task", room: "Locker Corridor",    title: "Costume Vault Riddle",      file: "Task 10 - Get the costumes.png",  fallbackX: 1495, fallbackY: 1240, done: false },
  { id: "wardrobe", type: "wardrobe", room: "Central Lobby", title: "Appearance & Costume Terminal", file: "Terminal pra troca de aparencia.png", fallbackX: 1225, fallbackY: 660 }
];

// 4. Paredes Estruturais e Colisões (2400 x 1500)
const STATIC_WALLS = [
  // Bordas externas
  { x: 0, y: 0, w: 2400, h: 32 },
  { x: 0, y: 1472, w: 2400, h: 28 },
  { x: 0, y: 0, w: 32, h: 1500 },
  { x: 2368, y: 0, w: 32, h: 1500 },

  // Break Room (Superior esquerdo)
  { x: 460, y: 32, w: 22, h: 290 },
  { x: 32, y: 272, w: 295, h: 32 },
  { x: 400, y: 272, w: 82, h: 32 },

  // Sala Reunião Grande (Inferior esquerdo)
  { x: 32, y: 1068, w: 298, h: 32 },
  { x: 402, y: 1068, w: 60, h: 32 },
  { x: 445, y: 1068, w: 22, h: 405 },

  // Lobby Central (Tapete Verde - portas norte e sul)
  { x: 978, y: 352, w: 22, h: 615 },
  { x: 1452, y: 352, w: 22, h: 615 },
  { x: 978, y: 352, w: 182, h: 28 },
  { x: 1292, y: 352, w: 182, h: 28 },
  { x: 978, y: 938, w: 182, h: 30 },
  { x: 1292, y: 938, w: 182, h: 30 },

  // Bloco Central Inferior (4 salas técnicas com portas alinhadas)
  { x: 978, y: 1050, w: 72, h: 22 },
  { x: 1112, y: 1050, w: 238, h: 22 },
  { x: 1170, y: 1050, w: 18, h: 422 },
  { x: 978, y: 1248, w: 245, h: 20 },
  { x: 1285, y: 1248, w: 65, h: 20 },
  { x: 978, y: 1050, w: 20, h: 308 },
  { x: 978, y: 1412, w: 20, h: 60 },
  { x: 1330, y: 1050, w: 20, h: 268 },
  { x: 1330, y: 1378, w: 20, h: 94 },

  // Corredor de Lockers
  { x: 1430, y: 1050, w: 42, h: 422 },
  { x: 1565, y: 1050, w: 42, h: 422 },

  // Mini Auditórios A & B (Inferior direito)
  { x: 1680, y: 1050, w: 688, h: 22 },
  { x: 1680, y: 1050, w: 20, h: 265 },
  { x: 2018, y: 1050, w: 18, h: 265 },
  { x: 1680, y: 1292, w: 132, h: 25 },
  { x: 1885, y: 1292, w: 262, h: 25 },
  { x: 2220, y: 1292, w: 148, h: 25 }
];

// 5. Pool de 40 Enigmas Únicos
const RIDDLE_POOL = [
  { id: "r01", category: "Office Item", clues: ["I have teeth, yet I never eat or bite.", "I live on almost every desk and hold pages together without glue.", "Press me down with a click and I leave a tiny metal bridge."], answer: "STAPLER", aliases: ["STAPLER", "A STAPLER"] },
  { id: "r02", category: "Office Item", clues: ["I am small, square, and usually bright yellow.", "People stick me onto monitors so they won't forget tasks.", "I hold secrets temporarily and peel off without leaving a mark."], answer: "STICKY NOTE", aliases: ["STICKY NOTE", "POST IT", "POST-IT", "STICKY NOTES"] },
  { id: "r03", category: "Office Item", clues: ["I have keys, yet I open no locks.", "I have a space, yet I contain no room.", "You can enter with me, yet never walk outside."], answer: "KEYBOARD", aliases: ["KEYBOARD", "A KEYBOARD"] },
  { id: "r04", category: "Office Item", clues: ["I have a tail and a scroll wheel, but I never eat cheese.", "I live on a pad and move an arrow across your screen.", "Double-click me to open any folder."], answer: "MOUSE", aliases: ["MOUSE", "COMPUTER MOUSE", "A MOUSE"] },
  { id: "r05", category: "Break Room", clues: ["I am black as night, bitter if plain, and wake up the whole office.", "Interns refill my pot before the 9 AM stand-up meeting.", "Add milk, sugar, or cinnamon to give me a holiday twist."], answer: "COFFEE", aliases: ["COFFEE", "ESPRESSO"] },
  { id: "r06", category: "Office Item", clues: ["I hang around your neck or clip to your belt every morning.", "Without me, the lobby turnstiles and elevators stay locked.", "I display your photo, name, and intern title."], answer: "BADGE", aliases: ["BADGE", "ID BADGE", "KEYCARD", "ID CARD"] },
  { id: "r07", category: "Tech & Data", clues: ["I live in the sky, yet I am never made of water vapor.", "Teams upload files, servers, and apps into me every second.", "Rain never falls from me, even when traffic spikes."], answer: "CLOUD", aliases: ["CLOUD", "THE CLOUD"] },
  { id: "r08", category: "Office Life", clues: ["I have a calendar invite, a link, and usually run five minutes late.", "Someone always asks: 'Can everyone see my screen?'", "You are probably muted when you first join me."], answer: "MEETING", aliases: ["MEETING", "VIDEO CALL", "CALL", "ONLINE MEETING"] },
  { id: "r09", category: "Office Item", clues: ["I am a wire twisted into loops of metal.", "I hold papers together without puncturing them.", "I also double as an emergency SIM-card ejector tool."], answer: "PAPERCLIP", aliases: ["PAPERCLIP", "PAPER CLIP"] },
  { id: "r10", category: "Office Item", clues: ["I have a spine, yet I have no bones.", "I hold blank pages or lined thoughts for your daily notes.", "You close my cover when the workday ends."], answer: "NOTEBOOK", aliases: ["NOTEBOOK", "A NOTEBOOK", "JOURNAL"] },
  { id: "r11", category: "Tech & Security", clues: ["I must be kept secret, yet you type me every morning.", "I often demand uppercase letters, numbers, and a symbol.", "Forget me three times and your account locks out."], answer: "PASSWORD", aliases: ["PASSWORD", "PASSCODE"] },
  { id: "r12", category: "Office Item", clues: ["I turn full sheets of confidential reports into tiny strips.", "Feed me too many pages at once and I jam loudly.", "I live next to the recycling bin in the print room."], answer: "SHREDDER", aliases: ["SHREDDER", "PAPER SHREDDER"] },
  { id: "r13", category: "Holiday Mystery", clues: ["I wear a red suit and a white beard, yet I only work one night a year.", "I travel the globe in a sleigh pulled by flying reindeer.", "Leave milk and cookies near the chimney for my visit."], answer: "SANTA", aliases: ["SANTA", "SANTA CLAUS", "FATHER CHRISTMAS"] },
  { id: "r14", category: "Holiday Mystery", clues: ["I am built from winter snow, with pebbles for a smile.", "A carrot serves as my nose and a scarf keeps me stylish.", "Keep me away from the break room heater or I will melt!"], answer: "SNOWMAN", aliases: ["SNOWMAN", "A SNOWMAN", "FROSTY"] },
  { id: "r15", category: "Holiday Mystery", clues: ["I stay green all winter long, even under heavy snow.", "People bring me indoors and wrap me in lights and tinsel.", "A glowing star usually crowns my highest branch."], answer: "CHRISTMAS TREE", aliases: ["CHRISTMAS TREE", "TREE", "PINE TREE"] },
  { id: "r16", category: "Holiday Mystery", clues: ["I am shaped like a little person and baked with spicy warmth.", "I wear icing buttons and smell like cinnamon and molasses.", "Run, run as fast as you can—you can't catch me!"], answer: "GINGERBREAD", aliases: ["GINGERBREAD", "GINGERBREAD MAN", "COOKIE"] },
  { id: "r17", category: "Holiday Mystery", clues: ["I look like a giant striped hook in red and white.", "I taste like cool peppermint and hang from tree branches.", "Turn me upside down and I look like the letter J."], answer: "CANDY CANE", aliases: ["CANDY CANE", "CANDY CANES"] },
  { id: "r18", category: "Holiday Mystery", clues: ["I am a wooden soldier dressed in a bright royal uniform.", "My jaw moves up and down with a lever on my back.", "I am famous for a Tchaikovsky winter ballet."], answer: "NUTCRACKER", aliases: ["NUTCRACKER", "THE NUTCRACKER"] },
  { id: "r19", category: "Holiday Mystery", clues: ["We pull a heavy sleigh through starry December skies.", "One of us leads the team with a glowing red nose.", "Dasher, Dancer, Prancer, and Rudolph are among our names."], answer: "REINDEER", aliases: ["REINDEER", "REINDEERS"] },
  { id: "r20", category: "Holiday Mystery", clues: ["I am hung empty by the fireplace on Christmas Eve.", "I look like an oversized colorful sock.", "By morning, I am stuffed with small treats and surprises."], answer: "STOCKING", aliases: ["STOCKING", "CHRISTMAS STOCKING", "SOCK"] },
  { id: "r21", category: "Holiday Mystery", clues: ["I am wrapped in colorful paper and topped with a ribbon bow.", "Everyone shakes me gently to guess what is inside.", "You cannot open me until the holiday countdown ends."], answer: "PRESENT", aliases: ["PRESENT", "GIFT", "PRESENTS", "GIFTS"] },
  { id: "r22", category: "Holiday Mystery", clues: ["I am a circle of evergreen branches hung on front doors.", "I have no beginning and no end, symbolizing warmth and welcome.", "Red berries and ribbons often decorate my leaves."], answer: "WREATH", aliases: ["WREATH", "CHRISTMAS WREATH"] },
  { id: "r23", category: "Holiday Mystery", clues: ["I am green, grumpy, and live high above Whoville.", "My heart used to be two sizes too small.", "I tried to steal Christmas, only to discover its true spirit."], answer: "GRINCH", aliases: ["GRINCH", "THE GRINCH"] },
  { id: "r24", category: "Holiday Mystery", clues: ["Every single one of me falls from the sky with six delicate points.", "No two of me are ever completely identical.", "Millions of us blanket the streets in white."], answer: "SNOWFLAKE", aliases: ["SNOWFLAKE", "SNOW", "SNOWFLAKES"] },
  { id: "r25", category: "Holiday Mystery", clues: ["I am a tiny helper with pointed ears working at the North Pole.", "I build toys all year long in Santa's workshop.", "I wear green tunics and jingling bells on my shoes."], answer: "ELF", aliases: ["ELF", "ELVES", "SANTA ELF"] },
  { id: "r26", category: "Holiday Mystery", clues: ["I am a spicy, sweet warm drink served in mugs during winter.", "Cinnamon sticks, cloves, and nutmeg give me my aroma.", "Sometimes made with apple juice, cocoa, or spiced milk."], answer: "EGGNOG", aliases: ["EGGNOG", "HOT CHOCOLATE", "COCOA", "CIDER"] },
  { id: "r27", category: "Logic Riddle", clues: ["The more of me you take, the more of me you leave behind.", "You make me every time you walk down the office hallway.", "I disappear as soon as the floor is mopped."], answer: "FOOTSTEPS", aliases: ["FOOTSTEPS", "STEPS", "FOOTSTEP"] },
  { id: "r28", category: "Logic Riddle", clues: ["I speak without a mouth and hear without ears.", "I have no body, yet I come alive with wind or in empty rooms.", "Shout across the auditorium and I will repeat your words."], answer: "ECHO", aliases: ["ECHO", "AN ECHO"] },
  { id: "r29", category: "Logic Riddle", clues: ["I have cities, but no houses; mountains, but no trees.", "I have water, but no fish; and roads, but no cars.", "You look at me to find where every task room is located."], answer: "MAP", aliases: ["MAP", "A MAP"] },
  { id: "r30", category: "Logic Riddle", clues: ["I have hands that wave at you all day, yet I never say hello.", "My face shows twelve numbers and ticks every second.", "Everyone watches me closely at 5:59 PM."], answer: "CLOCK", aliases: ["CLOCK", "WATCH", "A CLOCK"] },
  { id: "r31", category: "Logic Riddle", clues: ["What gets wetter the more it dries?", "You hang me up in the kitchen or bathroom after washing up.", "I soak up spilled water in seconds."], answer: "TOWEL", aliases: ["TOWEL", "PAPER TOWEL", "A TOWEL"] },
  { id: "r32", category: "Logic Riddle", clues: ["I am always in front of you, yet you can never see me.", "Every plan, roadmap, and deadline belongs to me.", "Yesterday is behind you, today is here, and I am next."], answer: "FUTURE", aliases: ["FUTURE", "THE FUTURE", "TOMORROW"] },
  { id: "r33", category: "Tech & Code", clues: ["Programmers hate finding me in production right before holidays.", "I share my name with a tiny crawling insect.", "Fixing me is called debugging."], answer: "BUG", aliases: ["BUG", "A BUG", "SOFTWARE BUG"] },
  { id: "r34", category: "Office Culture", clues: ["I travel around the world while staying in the exact same corner.", "Put me on a holiday postcard and I carry it across borders.", "I have serrated edges and stick to envelopes."], answer: "STAMP", aliases: ["STAMP", "POSTAGE STAMP", "A STAMP"] },
  { id: "r35", category: "Holiday Mystery", clues: ["I stand tall when I am young, and grow shorter as I burn.", "I glow warmly on dinner tables during winter nights.", "Blow gently and my tiny flame vanishes in a wisp of smoke."], answer: "CANDLE", aliases: ["CANDLE", "A CANDLE"] },
  { id: "r36", category: "Logic Riddle", clues: ["Break me and I still work; keep me and I stay unspoken.", "Teams rely on me when collaborating across countries.", "I am something you give when you say 'You can count on me.'"], answer: "PROMISE", aliases: ["PROMISE", "A PROMISE", "TRUST"] },
  { id: "r37", category: "Tech & Office", clues: ["Without me, laptops go dark and wireless mice stop moving.", "I show green bars when full and turn red at 5%.", "Plug me into the wall outlet to recharge my energy."], answer: "BATTERY", aliases: ["BATTERY", "BATTERIES"] },
  { id: "r38", category: "Logic Riddle", clues: ["I belong to you, yet everyone else uses me far more than you do.", "It is written on your desk nameplate and your Slack profile.", "People call me whenever they want your attention."], answer: "NAME", aliases: ["NAME", "YOUR NAME", "MY NAME"] },
  { id: "r39", category: "Holiday Mystery", clues: ["I ring out with festive chimes on sleighs and church towers.", "Silver or gold, I have a clapper swinging inside my hollow cup.", "'Jingle ___' is one of the most famous winter songs ever."], answer: "BELL", aliases: ["BELL", "BELLS", "JINGLE BELL"] },
  { id: "r40", category: "Logic Riddle", clues: ["I have 365 pages when the year begins, and zero when it ends.", "You check me to see holidays, sprints, and team birthdays.", "Flip me to December to find the end-of-year party."], answer: "CALENDAR", aliases: ["CALENDAR", "A CALENDAR"] }
];

// 6. Presets de Personagens & Bots Internacionais
const CHARACTER_PRESETS = [
  { id: "alex",    name: "Alex",    country: "Germany",   colorIndex: 0, hairColor: "#facc15", hairStyle: "spiky",  costume: "sweater" },
  { id: "maya",    name: "Maya",    country: "India",     colorIndex: 4, hairColor: "#1e1b4b", hairStyle: "long",   costume: "exec" },
  { id: "sam",     name: "Sam",     country: "Brazil",    colorIndex: 2, hairColor: "#451a03", hairStyle: "curly",  costume: "santa" },
  { id: "leo",     name: "Leo",     country: "Spain",     colorIndex: 1, hairColor: "#78350f", hairStyle: "side",   costume: "elf" },
  { id: "chloe",   name: "Chloe",   country: "Canada",    colorIndex: 3, hairColor: "#b45309", hairStyle: "bun",    costume: "sweater" },
  { id: "snowbot", name: "Snowbot", country: "NorthPole", colorIndex: 5, hairColor: "#38bdf8", hairStyle: "antenna",costume: "grinch" }
];

const BOT_CHAT_LINES = [
  "Hey team! Let's light up all 10 holiday stations!",
  "Just checked the Break Room—smells like fresh gingerbread!",
  "Anyone solved the Maintenance room riddle yet?",
  "The tree in the northwest hall looks awesome when lit!",
  "Happy Holidays from the SAP iXp cohort!",
  "Check the Central Lobby terminal if you want a Santa hat!",
  "Almost all lights are turning on, keep going!"
];
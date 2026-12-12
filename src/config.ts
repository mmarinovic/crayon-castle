import { startsAt } from "./engine/level-session.ts"
import type { Ladder, LevelRules } from "./engine/level-session.ts"

const defaultLadder = {
  minLevel: 1,
  upAfter: 2,
  downAfter: 2,
  cleanMistakes: 0,
  struggleMistakes: 3
} as const satisfies Partial<LevelRules>

export const AppConfig = {
  canvasSize: 800,
  soundCooldownMs: 150,
  toySynth: { noiseSeconds: 1 },
  tapSound: { cooldownMs: 60, length: 0.09, glide: 1.5, attribute: "sounds" },
  grownUpCheck: {
    sums: [
      [7, 5],
      [6, 8],
      [9, 4],
      [8, 7],
      [5, 9]
    ],
    offsets: [0, 2, -3]
  },
  voice: { tries: 6, waitMs: 250, rate: 0.85, pitch: 1.15 },
  art: {
    folder: "/art/",
    relativeFolder: "art/",
    coversFolder: "pack-covers/",
    examplesFolder: "examples/",
    guidesFolder: "guides/"
  },
  canvasMaxSize: 2048,
  padStage: { minAspect: 0.5, maxAspect: 1.5, inset: 10 },
  undoMemoryBytes: 160_000_000,
  undoMinimum: 4,
  storagePrefix: "crayon-castle:",
  database: { name: "crayon-castle", store: "entries", version: 1 },
  undoLimit: 12,
  autosaveDelayMs: 700,
  tapSlop: 24,
  pen: { width: 7, snapRadius: 26 },
  fill: { snapRadius: 8, tuck: 3, noiseFloor: 18, wallThreshold: 100 },
  zoom: { min: 1, max: 4, wheelSensitivity: 100 },
  gallery: { maxItems: 40, imageSize: 600, imageType: "image/jpeg", imageQuality: 0.85 },
  download: {
    imageType: "image/png",
    fileSuffix: "crayon-castle.png",
    galleryFileSuffix: "crayon-castle.jpg",
    revokeDelayMs: 1000
  },
  confetti: { pieces: 140, durationMs: 2200 },
  mixingLab: { matchDistance: 0.06, closeDistance: 0.14, keptColors: 12, hintLookahead: 6 },
  reveal: { stars: 22, durationMs: 2400, dialogDelayMs: 1600 },
  pictureOfTheDay: { skipPacks: ["alphabet-hr", "alphabet-en"] },
  seasonalPickerShare: 0.6,
  appIconSize: 256,
  serviceWorkerUrl: "/sw.js",
  staleChunkReloadGapMs: 10_000,
  tallMedia: "(max-aspect-ratio: 5/4)",
  rainbowPeriod: 240,
  ombrePeriod: 160,
  neonPeriod: 36,
  tracing: {
    gridSize: 200,
    colors: 6,
    minRegion: 140,
    blurRadius: 2,
    simplify: 0.8,
    smoothing: 2,
    cleanup: 3,
    minThickness: 2.5,
    outputSize: 400
  },
  customPictures: { maxItems: 12, idPrefix: "custom-" },
  queryStaleTimeMs: 60_000,
  search: {
    oneTypoFrom: 4,
    twoTyposFrom: 7,
    subsequenceFrom: 3,
    weights: { exact: 10, prefix: 8, contains: 6, typo: 5, subsequence: 2, tagFactor: 0.45, themeFactor: 0.4 }
  },
  coloringBook: {
    minPages: 2,
    maxPages: 24,
    maxBooks: 20,
    maxTitleLength: 40,
    maxNameLength: 20,
    margin: 15,
    charWidth: 0.5,
    minTextSize: 4,
    imageDpi: 150,
    papers: { a4: { width: 210, height: 297 }, letter: { width: 215.9, height: 279.4 } },
    printPageTrim: 0.6,
    fileSuffix: "page.png"
  },
  symmetryDrawing: {
    undoLimit: 20,
    rainbowPeriod: 420,
    guideDash: 10,
    scratch: {
      tipSizes: [36, 64, 100],
      defaultTip: 64,
      gridSize: 48,
      coverageRadius: 0.4,
      revealAt: 0.3,
      revealMs: 1100,
      stars: 140,
      confetti: 220,
      coverDots: 90,
      seed: 20_241_202
    }
  },
  colorByNumber: {
    size: 800,
    maxColors: 8,
    mergeDistance: 14,
    whiteLightness: 92,
    whiteChroma: 8,
    minPixels: 1400,
    minRadius: 16,
    colorDepth: 3,
    tapRadius: 14,
    labelScale: 0.9,
    labelMin: 2.6,
    labelMax: 4.6,
    hintAlpha: 0.32,
    popMs: 520,
    wiggleMs: 480
  },
  mysteryPicture: {
    minReveals: 3,
    share: 0.15,
    choices: 3,
    recent: 6,
    sparkleMs: 700,
    revealMs: 900,
    largestPieceShare: 0.12
  },
  jigsaw: {
    pieceCounts: [4, 9, 16, 25],
    boardSize: 600,
    trayShare: 0.3,
    edgeShare: 0.07,
    tabDepth: 0.85,
    snapTolerance: 0.32,
    keepAway: 0.6,
    examples: 18,
    ladder: {
      minLevel: 1,
      maxLevel: 4,
      upAfter: 2,
      downAfter: 2,
      cleanMistakes: 0,
      struggleMistakes: 1,
      ages: startsAt({ "3-4": 1, "5-6": 2, "7-8": 3 })
    } satisfies LevelRules
  },
  memory: {
    cardCounts: [6, 8, 12, 16],
    mismatchDelayMs: 1100,
    stickerShare: 0.5,
    cleanShare: 1,
    struggleShare: 2.5,
    ladder: {
      minLevel: 1,
      maxLevel: 4,
      upAfter: 2,
      downAfter: 2,
      ages: startsAt({ "3-4": 2, "5-6": 3, "7-8": 4 })
    } satisfies Ladder
  },
  spotTheDifference: {
    counts: [3, 5, 7],
    size: 400,
    renderSize: 1600,
    examples: 18,
    minArea: 500,
    maxArea: 14_000,
    minSide: 22,
    minGap: 70,
    darkLimit: 60,
    minColorDistance: 170,
    spotPadding: 6,
    minRadius: 22,
    stickerSize: 56,
    tapSlop: 10,
    hintMs: 2400,
    missMs: 900,
    missRadius: 16,
    glowHintAfterMisses: 3,
    ladder: {
      minLevel: 1,
      maxLevel: 3,
      upAfter: 2,
      downAfter: 2,
      cleanMistakes: 0,
      struggleMistakes: 2,
      ages: startsAt({ "3-4": 1, "5-6": 2, "7-8": 3 })
    } satisfies LevelRules
  },
  dotToDot: {
    hitRadius: 0.07,
    easyDots: 10,
    boardSize: 1000,
    padding: 60,
    sceneSize: 200,
    bigLabelsUpTo: 12,
    labelFont: { big: 52, small: 40 },
    labels: {
      reaches: [0.05, 0.062, 0.078, 0.095],
      directions: 16,
      charWidth: 0.58,
      capHeight: 0.74,
      halo: 0.004,
      dotRadius: 0.022,
      lineWidth: 0.012,
      comfort: 0.016,
      edge: 0.05
    },
    hintDelayMs: 5000,
    hintAfterWrongMs: 1200
  },
  traceLetters: {
    tolerance: 0.085,
    lookahead: 0.18,
    backtrack: 0.03,
    step: 0.012,
    finishSlack: 0.035,
    boardSize: 1000,
    laneWidth: 130,
    inkWidth: 62,
    padding: 50,
    sceneSize: 200
  },
  stickerMaker: {
    padSize: 640,
    partSize: 320,
    undoLimit: 24,
    outputSize: 360,
    padding: 34,
    outline: 14,
    shadowBlur: 10,
    shadowOffset: 6,
    alphaThreshold: 12,
    maxStickers: 24,
    idPrefix: "my-sticker-",
    sheet: { width: 1240, height: 1754, margin: 80, gap: 44, columns: 4 }
  },
  gardenBrush: {
    scene: 1000,
    growMs: 1700,
    boostRate: 2.5,
    maxBlades: 160,
    maxStamps: 8,
    grassFlowerEvery: 12,
    surpriseEvery: 3,
    maxSurprises: 10,
    ground: 0.62,
    effectMs: 1300,
    rain: { radius: 110, step: 0.22, max: 0.66, soak: 4 },
    sun: { radius: 120, step: 0.5, max: 1, soak: 3 },
    flutterReach: 60
  },
  spinArt: {
    scene: 1000,
    slow: 2.6,
    fast: 8,
    spinRate: 1.8,
    revealRate: 2.4,
    settleSpeed: 2.2,
    settleMin: 0.5,
    turntable: 0.47,
    card: 0.4,
    dripMs: 55,
    fling: 1,
    drag: 1.7,
    streakSeconds: 0.9,
    steps: 30,
    dripWidth: 15,
    splatWidth: 30,
    splatBlob: 52,
    splatCount: 16,
    splatPush: 340,
    undoLimit: 20
  },
  marbling: {
    scene: 1000,
    vertices: 72,
    maxEdge: 9,
    maxVertices: 700,
    maxBlots: 80,
    tapRadius: [80, 125],
    holdGrowth: 130,
    maxRadius: 300,
    spreadMs: 280,
    swirlAfter: 30,
    stylus: { strength: 0.9, falloff: 22 },
    rake: { tines: 5, spacing: 95, strength: 0.65, falloff: 12 },
    undoLimit: 20,
    paperDownMs: 900,
    paperHoldMs: 500,
    paperUpMs: 1000
  },
  bubblePrint: {
    scene: 1000,
    startRadius: 34,
    maxRadius: 150,
    growPerSecond: 95,
    streamGap: 46,
    streamRadius: [16, 40],
    foamCount: 9,
    foamSpread: 80,
    foamRadius: [12, 30],
    lifeMs: [1100, 2400],
    rise: 70,
    wobble: 14,
    maxBubbles: 70,
    popMs: 320,
    tint: 0.22,
    undoLimit: 20
  },
  splatter: {
    scene: 1000,
    minPull: 22,
    maxPull: 280,
    reach: 640,
    flightMs: 240,
    dabRadius: 70,
    brushes: {
      mist: { count: 70, size: [2.5, 7], spread: 0.42, dab: 26 },
      flick: { count: 24, size: [6, 18], spread: 0.26, dab: 12 },
      blob: { count: 7, size: [18, 38], spread: 0.16, dab: 4 }
    },
    undoLimit: 20
  },
  stampPrints: {
    scene: 1000,
    size: 92,
    tilt: 0.4,
    inkStep: 0.14,
    minInk: 0.38,
    spacing: 1.7,
    grain: 340,
    roughness: 0.05,
    undoLimit: 20
  },
  watercolor: {
    scene: 1000,
    cells: 320,
    dryMs: 7000,
    spread: 90,
    edge: 16,
    deposit: 0.45,
    creep: 0.55,
    creepRate: 14,
    rimDrying: 0,
    granulation: 0.6,
    substeps: 5,
    maxDensity: 4.5,
    strength: 1.1,
    brush: { paint: 30, water: 60, drop: 78 },
    wobble: 0.22,
    pressLoad: 0.55,
    strokeLoad: 0.24,
    fadeLength: 900,
    fadeFloor: 0.35,
    dropLoad: 2.4,
    paintWater: 0.62,
    paintDab: { ragged: 0.35, bloom: 0, lift: 0 },
    waterDab: { ragged: 0.4, bloom: 0.14, lift: 0.08 },
    dropDab: { ragged: 0.5, bloom: 0.3, lift: 0 },
    undoLimit: 16
  },
  colorHunt: {
    rounds: 3,
    toddlerRounds: 2,
    minPerColor: 3,
    maxPerColor: 6,
    wide: { width: 1200, height: 800 },
    tall: { width: 800, height: 1200 },
    tallScale: 0.94,
    toddlerSize: 230,
    toddlerTilt: 6,
    hitRadius: 60,
    hintAfterMisses: 3,
    glowAfterMisses: 2,
    thumbSeed: 11,
    nextColorDelayMs: 1600,
    stairs: { upAfter: 2, downAfter: 2, cleanMistakes: 1, struggleMistakes: 5 }
  },
  colorSteps: {
    dragSlop: 10,
    rippleStepMs: 45,
    stairs: { upAfter: 2, downAfter: 2, cleanMistakes: 0, struggleMistakes: 2 }
  },
  colorWords: {
    ladder: {
      ...defaultLadder,
      maxLevel: 6,
      struggleMistakes: 2,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 4 })
    } satisfies LevelRules,
    levels: [
      { choices: 2, pool: 8 },
      { choices: 3, pool: 8 },
      { choices: 4, pool: 8 },
      { choices: 4, pool: 10 },
      { choices: 6, pool: 10 },
      { choices: 8, pool: 10 }
    ],
    avoidRecent: 3,
    roundsPerSession: 6,
    nextRoundDelayMs: 1700,
    speakDelayMs: 250
  },
  letterPaint: {
    ladder: {
      ...defaultLadder,
      maxLevel: 4,
      struggleMistakes: 2,
      ages: startsAt({ "3-4": 1, "5-6": 2, "7-8": 3 })
    } satisfies LevelRules,
    levels: [
      { crayons: 3, lowercase: false },
      { crayons: 4, lowercase: false },
      { crayons: 3, lowercase: true },
      { crayons: 4, lowercase: true }
    ],
    avoidRecent: 4,
    roundsPerSession: 5,
    nextRoundDelayMs: 1900,
    speakDelayMs: 250
  },
  opposites: {
    ladder: {
      ...defaultLadder,
      maxLevel: 6,
      struggleMistakes: 2,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 4 })
    } satisfies LevelRules,
    levels: [
      { kinds: ["size", "fill"], gap: 1 },
      { kinds: ["size", "fill", "count", "shade"], gap: 0.92 },
      { kinds: ["size", "fill", "count", "shade", "length", "width"], gap: 0.84 },
      { kinds: ["size", "fill", "count", "shade", "length", "width"], gap: 0.76 },
      { kinds: ["size", "fill", "count", "shade", "length", "width"], gap: 0.68 },
      { kinds: ["size", "fill", "count", "shade", "length", "width"], gap: 0.6 }
    ],
    art: {
      size: [0.38, 1],
      fill: [0, 0.92],
      count: [1, 12],
      length: [0.28, 1],
      width: [3, 26],
      shade: { light: 0.82, dark: 0.62 }
    },
    avoidRecent: 2,
    roundsPerSession: 6,
    nextRoundDelayMs: 1500,
    speakDelayMs: 250
  },
  magicBrushes: {
    undoLimit: 20,
    maxSide: 2400,
    sizeScale: 0.78,
    minAspect: 0.5,
    maxAspect: 1.7,
    rainbowPeriod: 380,
    grainTile: 96,
    grainCell: 1.3,
    crayonCoverage: 0.74,
    chalkCoverage: 0.52,
    glitterCount: 4,
    glintChance: 0.3,
    glintMs: 620,
    twinkleMs: 3800,
    twinkleEveryMs: 90,
    twinkleSpots: 400,
    sprayCount: 12,
    sprayPerMs: 0.35,
    fireworkRays: 16,
    fireworkRadius: 3.4,
    fireworkTrailRadius: 1.9,
    fireworkMs: 680,
    bloomMs: 760,
    markerAlpha: 0.86,
    watercolorAlpha: 0.66,
    previewWidth: 9.5,
    previewSteps: 28,
    dotSpacing: 22
  },
  musicPainting: {
    columns: 16,
    maxPerColumn: 5,
    root: 261.63,
    slowBeatMs: 380,
    fastBeatMs: 250,
    songReveal: 1100,
    maxSide: 2000,
    minAspect: 0.5,
    maxAspect: 1.7,
    lineWidth: 18,
    columnFill: 0.78,
    laneFill: 0.72,
    paintNoteGapMs: 170,
    glowMs: 520,
    noteVolume: 0.22,
    paintVolume: 0.13,
    masterVolume: 0.8,
    drumNoiseSeconds: 0.4
  },
  stainedGlass: {
    scene: { width: 800, height: 1100 },
    window: { x: 180, y: 196, width: 440, height: 580 },
    sky: { left: 92, right: 708, low: 150, high: 66 },
    light: {
      floorY: 800,
      centerX: 400,
      minElevation: 0.32,
      maxElevation: 1.2,
      depth: 290,
      falloff: 520,
      spread: 0.7,
      shear: 210
    },
    sunRadius: 44,
    grabRadius: 96,
    skyBottom: 186,
    startSun: 0.32,
    minLead: 36,
    leadMargin: 10,
    undoLimit: 40,
    patchOpacity: { day: 0.62, night: 0.34 },
    imageSize: 1000,
    sparkleMs: 900
  },
  foldAndSnip: {
    sceneSize: 1000,
    foldMs: 2600,
    unfoldMs: 3400,
    zoomShare: 0.22,
    wedgePadding: 0.1,
    sheetPadding: 0.05,
    closeGap: 0.05,
    edgeGap: 0.035,
    strokeGap: 0.004,
    samples: 44,
    minPaper: 0.1,
    minBite: 0.002,
    maxFrameMs: 64,
    punchSize: 0.2,
    fallDelayMs: 950,
    imageSize: 1000
  },
  colorWheel: {
    drag: { slop: 8, settleMs: 80, returnMs: 560 },
    geometry: { center: 200, inner: 74, outer: 192, gap: 1.6 },
    hintAfter: 2,
    friendPauseMs: 1700,
    spinMs: 2600
  },
  lightAndDark: {
    baseParts: 2,
    maxDrops: 8,
    pourLimit: 7,
    ladderGoal: 5,
    sameDistance: 0.02,
    range: { lightest: 0.94, darkest: 0.36 },
    orderCounts: [3, 4, 5, 6, 7],
    matchDistance: 0.012,
    closeDistance: 0.06,
    hintAfter: 2
  },
  warmAndCool: {
    bounds: { warmBelow: 70, coolFrom: 100, coolBelow: 300, warmFrom: 335, minSaturation: 0.25 },
    roundSize: 8,
    pictureCrayons: 6,
    basketShows: 3,
    hintAfter: 2
  },
  tintScale: {
    rounds: 5,
    ladder: {
      minLevel: 1,
      maxLevel: 9,
      upAfter: 2,
      downAfter: 2,
      cleanMistakes: 0,
      struggleMistakes: 2,
      afterOkay: "keepWins",
      atEdge: "count",
      ages: startsAt({ "3-4": 1, "5-6": 4, "7-8": 7 })
    } satisfies LevelRules,
    nextRoundDelayMs: 1800,
    jarShare: 64,
    unitCap: 15,
    demoUntilLevel: 2,
    plopLength: 0.32,
    chordLength: 0.9,
    toneVolume: 0.16
  },
  colorMarket: {
    rounds: 5,
    ladder: {
      minLevel: 1,
      maxLevel: 9,
      upAfter: 2,
      downAfter: 2,
      cleanMistakes: 0,
      struggleMistakes: 3,
      afterOkay: "keepWins",
      atEdge: "count",
      ages: startsAt({ "3-4": 1, "5-6": 4, "7-8": 7 })
    } satisfies LevelRules,
    hintAfter: 2,
    nextRoundDelayMs: 1500,
    shelf: { wideTwoRowsUpTo: 8, tallTwoColumnsUpTo: 6 }
  },
  loomWeaver: {
    ladder: {
      ...defaultLadder,
      maxLevel: 9,
      cleanMistakes: 1,
      ages: startsAt({ "3-4": 1, "5-6": 4, "7-8": 7 })
    } satisfies LevelRules,
    roundsPerTapestry: 5,
    hintCost: 1,
    showHintUpTo: 2,
    noteGapMs: 230,
    noteLength: 0.55,
    volume: 0.22
  },
  neighborQuilt: {
    ladder: {
      ...defaultLadder,
      maxLevel: 9,
      cleanMistakes: 1,
      struggleMistakes: 4,
      ages: startsAt({ "3-4": 1, "5-6": 4, "7-8": 7 })
    } satisfies LevelRules,
    quiltsPerSession: 4,
    hintCost: 1,
    showHintUpTo: 1
  },
  sunbeamSplit: {
    ladder: {
      minLevel: 1,
      maxLevel: 11,
      upAfter: 2,
      downAfter: 2,
      ages: startsAt({ "3-4": 1, "5-6": 5, "7-8": 9 })
    } satisfies Ladder,
    effort: { spareTaps: 2, struggleTaps: 8 },
    hintAfterTaps: 6,
    idleGemOpacity: 0.4
  },
  inkPress: {
    ladder: {
      minLevel: 1,
      maxLevel: 12,
      upAfter: 2,
      downAfter: 2,
      ages: startsAt({ "3-4": 1, "5-6": 5, "7-8": 9 })
    } satisfies Ladder,
    effort: { spareTaps: 2, struggleTaps: 8 },
    grid: 8,
    samples: 5,
    matchScore: 0.985,
    magnet: 1.6,
    edgeSlack: 0.3,
    dragSlop: 6,
    pullDelayMs: 1200
  },
  sneakyShades: {
    ladder: {
      minLevel: 1,
      maxLevel: 12,
      upAfter: 2,
      downAfter: 2,
      afterOkay: "keepAll",
      atEdge: "reset",
      ages: { by: "range", ranges: { "3-4": [1, 4], "5-6": [4, 8], "7-8": [7, 12] }, resume: "belowBest" }
    } satisfies Ladder,
    sessionRounds: 8,
    spotDelta: [0.14, 0.115, 0.095, 0.078, 0.064, 0.053, 0.044, 0.037, 0.031, 0.026, 0.022, 0.019],
    spotTiles: [4, 4, 6, 6, 9, 9, 9, 12, 12, 16, 16, 16],
    vanishTolerance: [0.075, 0.064, 0.055, 0.047, 0.041, 0.036, 0.032, 0.028, 0.025, 0.022, 0.02, 0.018],
    vanishSpan: 0.5,
    vanishCleanTries: 3,
    twinsFrom: 4,
    twinsDelta: [0.05, 0.054, 0.058, 0.062, 0.066, 0.07, 0.074, 0.078, 0.082],
    contrastPull: 0.22,
    lampFrom: 7,
    lampChoices: [2, 2, 3, 3, 4, 4],
    craftFrom: 9,
    craftGoal: [0.1, 0.12, 0.14, 0.16],
    craftCleanTries: 4,
    roundSeedStep: 7919,
    hintAfter: 2,
    nextDelayMs: 1500,
    demoMs: 2200
  },
  moodStage: {
    ladder: {
      minLevel: 1,
      maxLevel: 5,
      upAfter: 2,
      downAfter: 2,
      afterOkay: "keepAll",
      atEdge: "reset",
      ages: { by: "range", ranges: { "3-4": [1, 2], "5-6": [2, 3], "7-8": [4, 5] }, resume: "belowBest" }
    } satisfies Ladder,
    minChanges: 2,
    imageSize: 1000,
    depthMix: { far: 0.45, mid: 0.2 },
    harmonySpread: { analogous: 32, triadic: 120, complementary: 180 },
    scriptPanels: 3,
    scriptStepMs: 2200,
    sceneTimes: { harbor: 0.15, mountain: 0.85, rooftops: 0.5, deepSea: 0.3 },
    music: { masterVolume: 0.32, lookahead: 0.25, tickMs: 90, rainVolume: 0.12, phraseVolume: 0.5, rainSeconds: 2 }
  },
  switchTrack: {
    ladder: {
      minLevel: 1,
      maxLevel: 8,
      upAfter: 1,
      downAfter: 1,
      atEdge: "count",
      cleanMistakes: 0,
      struggleMistakes: 3,
      ages: { by: "range", ranges: { "3-4": [1, 2], "5-6": [3, 5], "7-8": [6, 8] }, resume: "bestInBand" }
    } satisfies LevelRules,
    slack: 1,
    deal: { conflictShare: 0.85, switchShare: 0.4, maxRun: 3, featureCount: 3 },
    pace: { min: 0.6, max: 1.4, faster: 0.85, slower: 1.15, quickShare: 0.7, slowShare: 0.3 },
    levels: [
      { tunnels: 2, rules: ["color"], distract: [], schedule: "fixed", blocks: [], cars: 6, banShare: 0, rollMs: 1500 },
      {
        tunnels: 2,
        rules: ["color"],
        distract: ["shape"],
        schedule: "fixed",
        blocks: [],
        cars: 7,
        banShare: 0,
        rollMs: 1400
      },
      {
        tunnels: 2,
        rules: ["color", "shape"],
        distract: [],
        schedule: "blocks",
        blocks: [4, 4],
        cars: 8,
        banShare: 0,
        rollMs: 1300
      },
      {
        tunnels: 2,
        rules: ["color", "shape"],
        distract: [],
        schedule: "blocks",
        blocks: [3, 3, 3],
        cars: 9,
        banShare: 0,
        rollMs: 1200
      },
      {
        tunnels: 2,
        rules: ["color", "shape"],
        distract: [],
        schedule: "mixed",
        blocks: [],
        cars: 10,
        banShare: 0,
        rollMs: 1100
      },
      {
        tunnels: 3,
        rules: ["color", "shape"],
        distract: [],
        schedule: "mixed",
        blocks: [],
        cars: 10,
        banShare: 0,
        rollMs: 1050
      },
      {
        tunnels: 3,
        rules: ["color", "shape", "pattern"],
        distract: [],
        schedule: "mixed",
        blocks: [],
        cars: 10,
        banShare: 0,
        rollMs: 1000
      },
      {
        tunnels: 3,
        rules: ["color", "shape", "pattern"],
        distract: [],
        schedule: "mixed",
        blocks: [],
        cars: 12,
        banShare: 0.3,
        rollMs: 850
      }
    ],
    spawnDelayMs: 60,
    rideMs: 900,
    bumpMs: 520,
    flipMs: 1500,
    blockFlipMs: 2400,
    quickMs: 1800,
    hintAfterMs: 4500,
    toddlerHintLevels: 2,
    starMistakes: { three: 1, two: 3 }
  },
  lanternRipple: {
    ladder: {
      minLevel: 1,
      maxLevel: 10,
      upAfter: 2,
      downAfter: 1,
      atEdge: "count",
      cleanMistakes: 0,
      struggleMistakes: 2,
      ages: { by: "range", ranges: { "3-4": [1, 3], "5-6": [4, 6], "7-8": [7, 10] }, resume: "bestInBand" }
    } satisfies LevelRules,
    trials: 4,
    colorCount: 6,
    levels: [
      { mode: "forward", rows: 2, cols: 2, span: 2, tray: 0 },
      { mode: "forward", rows: 2, cols: 3, span: 3, tray: 0 },
      { mode: "forward", rows: 3, cols: 3, span: 4, tray: 0 },
      { mode: "binding", rows: 2, cols: 3, span: 2, tray: 3 },
      { mode: "binding", rows: 3, cols: 3, span: 3, tray: 4 },
      { mode: "binding", rows: 3, cols: 3, span: 4, tray: 5 },
      { mode: "backward", rows: 3, cols: 3, span: 3, tray: 0 },
      { mode: "backward", rows: 3, cols: 3, span: 4, tray: 0 },
      { mode: "shift", rows: 3, cols: 3, span: 2, tray: 3 },
      { mode: "shift", rows: 3, cols: 3, span: 3, tray: 4 }
    ],
    startDelayMs: 500,
    stepMs: 850,
    gapMs: 300,
    holdBaseMs: 1400,
    holdPerLanternMs: 450,
    rewindMs: 1700,
    turnMs: 1600,
    litPauseMs: 1500,
    hintAfter: 2,
    trialSeedStep: 7919,
    spotScale: 0.92,
    starMistakes: [1, 4]
  },
  colorConveyor: {
    ladder: {
      ...defaultLadder,
      maxLevel: 9,
      downAfter: 1,
      cleanMistakes: 1,
      ages: startsAt({ "3-4": 1, "5-6": 4, "7-8": 8 })
    } satisfies LevelRules,
    roundsPerSession: 5,
    stepDelayMs: 460,
    nextRoundDelayMs: 1500,
    hintAfter: 2,
    handUntilLevel: 2
  },
  beadPatterns: {
    ladder: {
      ...defaultLadder,
      maxLevel: 9,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 6 })
    } satisfies LevelRules,
    levels: [
      { unit: "AB", blanks: 1, middle: false, spare: 0 },
      { unit: "AB", blanks: 2, middle: false, spare: 1 },
      { unit: "AAB", blanks: 2, middle: false, spare: 1 },
      { unit: "ABB", blanks: 3, middle: false, spare: 1 },
      { unit: "ABC", blanks: 3, middle: false, spare: 1 },
      { unit: "AABB", blanks: 3, middle: false, spare: 1 },
      { unit: "ABC", blanks: 3, middle: true, spare: 2 },
      { unit: "ABCD", blanks: 4, middle: false, spare: 2 },
      { unit: "AABC", blanks: 4, middle: true, spare: 2 }
    ],
    repeats: 3,
    beadsPerLine: 5,
    roundsPerSession: 5,
    nextRoundDelayMs: 1400,
    hintAfter: 2
  },
  echoBells: {
    ladder: {
      ...defaultLadder,
      maxLevel: 9,
      downAfter: 1,
      struggleMistakes: 2,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 6 })
    } satisfies LevelRules,
    levels: [
      { bells: 3, length: 2 },
      { bells: 3, length: 3 },
      { bells: 4, length: 3 },
      { bells: 4, length: 4 },
      { bells: 5, length: 4 },
      { bells: 5, length: 5 },
      { bells: 5, length: 6 },
      { bells: 6, length: 6 },
      { bells: 6, length: 7 }
    ],
    roundsPerSession: 5,
    noteDelayMs: 620,
    startDelayMs: 700,
    nextRoundDelayMs: 1300,
    replayDelayMs: 900,
    litForMs: 380
  },
  colorSort: {
    ladder: {
      ...defaultLadder,
      maxLevel: 7,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      { mode: "hue", baskets: 2, toys: 6, hues: 1 },
      { mode: "hue", baskets: 3, toys: 6, hues: 1 },
      { mode: "hue", baskets: 4, toys: 8, hues: 1 },
      { mode: "shade", baskets: 2, toys: 6, hues: 1 },
      { mode: "shade", baskets: 2, toys: 8, hues: 3 },
      { mode: "shade", baskets: 3, toys: 8, hues: 1 },
      { mode: "shade", baskets: 3, toys: 9, hues: 3 }
    ],
    roundsPerSession: 4,
    dropDelayMs: 450,
    nextRoundDelayMs: 1300
  },
  paintedTowers: {
    ladder: {
      ...defaultLadder,
      maxLevel: 9,
      downAfter: 1,
      cleanMistakes: 1,
      struggleMistakes: 4,
      ages: startsAt({ "3-4": 1, "5-6": 4, "7-8": 7 })
    } satisfies LevelRules,
    roundsPerSession: 5,
    nextRoundDelayMs: 1600,
    foldDelayMs: 1500,
    hintAfter: 2,
    undoLimit: 40,
    eraseCost: 0.5,
    undoCost: 0.5,
    fold: { done: 90, hint: 38 },
    yaw: -32,
    pitch: -24,
    dragDegreesPerPixel: 0.45,
    dragSlop: 8
  },
  beatPainter: {
    levels: [
      { bpm: 92, window: 190 },
      { bpm: 100, window: 170 },
      { bpm: 108, window: 150 },
      { bpm: 84, window: 140 },
      { bpm: 116, window: 125 },
      { bpm: 76, window: 120 },
      { bpm: 124, window: 105 },
      { bpm: 70, window: 100 }
    ],
    ladder: {
      minLevel: 1,
      maxLevel: 8,
      upAfter: 2,
      downAfter: 2,
      afterOkay: "keepAll",
      atEdge: "count",
      ages: { by: "range", ranges: { "3-4": [1, 3], "5-6": [3, 5], "7-8": [5, 8] }, resume: "bestInBand" }
    } satisfies Ladder,
    phrase: { bloomShare: 0.5, hitShare: 0.6 },
    maxWindowShare: 0.4,
    tapLag: 35,
    countIn: 4,
    beatsPerBar: 4,
    beatsPerPhrase: 8,
    phrases: 6,
    lead: 700,
    bloomMs: 520,
    bloomSize: 0.085,
    dotSize: 0.018,
    accentScale: 1.25,
    fastBpm: 100,
    speakDelayMs: 250,
    music: { lookahead: 0.14, tickMs: 25, masterVolume: 0.5, chimeVolume: 0.22, shakerSeconds: 0.25 }
  },
  freezePaint: {
    levels: [
      { cues: ["paint"], paintMs: [6000, 8000], freezeMs: [3000, 4000], graceMs: 900 },
      { cues: ["paint"], paintMs: [4500, 7500], freezeMs: [3000, 5000], graceMs: 750 },
      { cues: ["paint", "slow"], paintMs: [5000, 7500], freezeMs: [3000, 4500], graceMs: 700 },
      { cues: ["paint", "slow", "blue"], paintMs: [5500, 8000], freezeMs: [3000, 4500], graceMs: 650 },
      { cues: ["slow", "blue", "paint"], paintMs: [4500, 7000], freezeMs: [3500, 5500], graceMs: 550 }
    ],
    ladder: {
      minLevel: 1,
      maxLevel: 5,
      upAfter: 2,
      downAfter: 2,
      afterOkay: "keepAll",
      atEdge: "count",
      ages: { by: "range", ranges: { "3-4": [1, 2], "5-6": [2, 4], "7-8": [3, 5] }, resume: "bestInBand" }
    } satisfies Ladder,
    freezes: 5,
    allowedSlips: 0,
    slowSpeed: 0.0007,
    speedWindowMs: 160,
    slipGapMs: 700,
    brushSize: 0.034,
    sparkleMs: 1600,
    speakDelayMs: 150,
    music: { tickMs: 25, lookahead: 0.14, masterVolume: 0.5, livelyBpm: 116, slowBpm: 62, sparkleVolume: 0.18 }
  },
  shapeMosaic: {
    ladder: {
      ...defaultLadder,
      maxLevel: 6,
      cleanMistakes: 2,
      struggleMistakes: 6,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      {
        lines: "all",
        preturned: true,
        tray: "exact",
        step: 30,
        flips: false,
        snap: 1.4,
        designs: ["sun", "house", "tree", "boat", "cat"]
      },
      {
        lines: "all",
        preturned: false,
        tray: "exact",
        step: 30,
        flips: false,
        snap: 1,
        designs: ["rocket", "castle", "fish", "boat", "tree"]
      },
      {
        lines: "some",
        preturned: false,
        tray: "exact",
        step: 30,
        flips: false,
        snap: 0.9,
        designs: ["flower", "castle", "rocket", "house", "sun"]
      },
      {
        lines: "none",
        preturned: false,
        tray: "bins",
        step: 30,
        flips: false,
        snap: 0.55,
        designs: ["sun", "house", "tree", "castle", "boat", "fish", "flower"]
      },
      {
        lines: "some",
        preturned: false,
        tray: "exact",
        step: 45,
        flips: false,
        snap: 1.6,
        designs: ["square", "kite", "mountain"]
      },
      {
        lines: "none",
        preturned: false,
        tray: "exact",
        step: 45,
        flips: true,
        snap: 1.3,
        designs: ["square", "kite", "mountain", "sailboat"]
      }
    ],
    roundsPerSession: 3,
    trayFill: 0.78,
    freeBoard: { w: 9, h: 6.5 },
    freeStep: 30,
    freeSnap: 0.45,
    freeLimit: 48,
    windowPad: 0.09,
    nudgeReach: 1.2,
    turnSnap: 0.6,
    trayDropPad: 0.25,
    offBoardPad: 0.5,
    dragLift: 0.35,
    dragSlop: 6,
    hintAfterMisses: 2,
    speakDelayMs: 200,
    imageSize: 1200
  },
  copyCatMosaic: {
    ladder: {
      ...defaultLadder,
      maxLevel: 10,
      cleanMistakes: 1,
      struggleMistakes: 4,
      ages: startsAt({ "3-4": 1, "5-6": 4, "7-8": 7 })
    } satisfies LevelRules,
    levels: [
      { size: 2, colors: 2, twist: "copy", instant: true },
      { size: 3, colors: 2, twist: "copy", instant: true },
      { size: 3, colors: 3, twist: "copy", instant: true },
      { size: 4, colors: 3, twist: "copy", instant: false },
      { size: 4, colors: 3, twist: "mirror", instant: false },
      { size: 4, colors: 4, twist: "memory", instant: false },
      { size: 5, colors: 4, twist: "mirror", instant: false },
      { size: 5, colors: 4, twist: "memory", instant: false },
      { size: 6, colors: 4, twist: "turn", instant: false },
      { size: 6, colors: 5, twist: "memory", instant: false }
    ],
    roundsPerSession: 5,
    clump: 0.55,
    lookBaseMs: 2500,
    lookPerCellMs: 170,
    peekMs: 2000,
    designSizes: { min: 3, max: 5 },
    designColors: 3,
    fullCheckMistakes: 2,
    speakDelayMs: 200
  },
  squiggleTogether: {
    undoLimit: 30,
    traceMs: 1400,
    squiggleBrush: 16,
    squiggleSizes: { "3-4": 4, "5-6": 5, "7-8": 7 },
    squiggleMargin: 0.16,
    squiggleSamples: 14,
    prompts: 3,
    challengeThings: 3,
    challengeSeedOffset: 7,
    captionLimit: 40,
    captionScale: 0.05,
    speakDelayMs: 300,
    ladder: {
      minLevel: 1,
      maxLevel: 3,
      upAfter: 1,
      downAfter: 1,
      ages: { by: "range", ranges: { "3-4": [1, 1], "5-6": [2, 2], "7-8": [3, 3] }, resume: "bestInBand" }
    } satisfies Ladder
  },
  storyStrips: {
    levels: [
      { panels: 3, missing: "next", kinds: ["everyday", "cause"] },
      { panels: 3, missing: "next", kinds: ["cause"] },
      { panels: 4, missing: "next", kinds: ["everyday"] },
      { panels: 4, missing: "next", kinds: ["feelings"] },
      { panels: 5, missing: "middle", kinds: ["cause"] },
      { panels: 5, missing: "middle", kinds: ["feelings"] }
    ],
    ladder: {
      minLevel: 1,
      maxLevel: 6,
      upAfter: 2,
      downAfter: 2,
      atEdge: "count",
      ages: { by: "range", ranges: { "3-4": [1, 2], "5-6": [3, 4], "7-8": [5, 6] }, resume: "bestInBand" }
    } satisfies Ladder,
    rules: { cleanMisses: 1, struggleMisses: 3 },
    hintAfterMisses: 2,
    guidedLevels: 1,
    dragSlop: 8,
    placeDelayMs: 700,
    wrongMs: 600,
    speakDelayMs: 250,
    panelPixels: 360,
    stripGap: 24
  },
  treasureMap: {
    ladder: {
      ...defaultLadder,
      maxLevel: 9,
      cleanMistakes: 1,
      ages: startsAt({ "3-4": 1, "5-6": 4, "7-8": 7 })
    } satisfies LevelRules,
    levels: [
      { cols: 3, rows: 3, things: 3, map: "picture", turns: [0], task: "find" },
      { cols: 3, rows: 3, things: 4, map: "picture", turns: [0], task: "path" },
      { cols: 4, rows: 3, things: 5, map: "picture", turns: [0], task: "find" },
      { cols: 4, rows: 3, things: 5, map: "symbol", turns: [0], task: "find" },
      { cols: 4, rows: 4, things: 6, map: "symbol", turns: [0], task: "path" },
      { cols: 4, rows: 4, things: 6, map: "picture", turns: [2], task: "find" },
      { cols: 4, rows: 4, things: 6, map: "symbol", turns: [2], task: "path" },
      { cols: 5, rows: 4, things: 7, map: "symbol", turns: [1, 3], task: "find" },
      { cols: 5, rows: 4, things: 7, map: "symbol", turns: [1, 2, 3], task: "path" }
    ],
    roundsPerSession: 5,
    speakDelayMs: 250,
    nextRoundDelayMs: 2200,
    hintAfter: 2,
    maxHints: 2
  },
  shadowPuppets: {
    ladder: {
      ...defaultLadder,
      maxLevel: 9,
      struggleMistakes: 1,
      ages: startsAt({ "3-4": 1, "5-6": 4, "7-8": 7 })
    } satisfies LevelRules,
    levels: [
      { kind: "giant", move: "all", tolerance: 0, lamps: 1 },
      { kind: "tiny", move: "all", tolerance: 0, lamps: 1 },
      { kind: "side", move: "all", tolerance: 0, lamps: 1 },
      { kind: "size", move: "all", tolerance: 0, lamps: 1 },
      { kind: "match", move: "lampSide", tolerance: 0.11, lamps: 1 },
      { kind: "match", move: "lamp", tolerance: 0.1, lamps: 1 },
      { kind: "color", move: "all", tolerance: 0, lamps: 2 },
      { kind: "match", move: "all", tolerance: 0.1, lamps: 1 },
      { kind: "color", move: "all", tolerance: 0, lamps: 3 }
    ],
    challengesPerSession: 5,
    stages: {
      wide: { width: 1000, height: 680, wallBase: 430, lampDepth: 240 },
      tall: { width: 600, height: 900, wallBase: 500, lampDepth: 320 }
    },
    limits: {
      wide: { lampLow: 30, lampHigh: 600, near: 40, far: 175, side: 120 },
      tall: { lampLow: 30, lampHigh: 700, near: 40, far: 235, side: 80 }
    },
    puppetScale: { wide: 1, tall: 1 },
    outlineStep: 6,
    giantDepth: 0.75,
    tinyHeight: 1.3,
    grabRadius: 90,
    grabPad: 24,
    seenMargin: 0.08,
    mark: { top: 70, drop: 0.3 },
    challenges: {
      giant: { lamp: { x: 0.5, height: 0.07 }, pose: { x: 0.5, depth: 0.05 } },
      tiny: { lamp: { x: 0.42, height: 0.07 }, pose: { x: 0.55, depth: 0.95 } },
      sidePose: { x: 0.5, depth: 0.5 },
      size: { spots: [0.25, 0.75], height: 0.12 },
      match: { spots: [0.2, 0.8], height: 0.15, poseX: 0.5, depthAll: 0.15, depth: 0.45 },
      color: {
        pairs: [
          [1, 2],
          [1, 4],
          [2, 4]
        ],
        trio: [1, 2, 4],
        pairSpots: [0.12, 0.88],
        trioSpots: [0.08, 0.5, 0.92],
        height: 0.14,
        pairPose: { x: 0.5, depth: 0.45 },
        trioPose: { x: 0.36, depth: 0.45 }
      }
    },
    show: {
      spots: [[0.28], [0.2, 0.8], [0.12, 0.5, 0.88]],
      height: 0.14,
      pose: { x: 0.6, depth: 0.45 }
    },
    frames: 14,
    frameMs: 60,
    speakDelayMs: 250,
    nextDelayMs: 2600,
    slowAfterMs: 14_000
  },
  rainbowRoad: {
    ladder: {
      ...defaultLadder,
      maxLevel: 6,
      cleanMistakes: 1,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      {
        squares: 10,
        dice: 1,
        faces: 2,
        face: "spinner",
        pots: [
          { square: 4, pigment: "yellow" },
          { square: 8, pigment: "red" }
        ],
        jumps: [],
        jumpBy: 10
      },
      {
        squares: 10,
        dice: 1,
        faces: 3,
        face: "spinner",
        pots: [
          { square: 3, pigment: "yellow" },
          { square: 7, pigment: "white" }
        ],
        jumps: [],
        jumpBy: 10
      },
      {
        squares: 20,
        dice: 1,
        faces: 6,
        face: "dots",
        pots: [
          { square: 5, pigment: "yellow" },
          { square: 12, pigment: "red" },
          { square: 17, pigment: "white" }
        ],
        jumps: [],
        jumpBy: 10
      },
      {
        squares: 20,
        dice: 1,
        faces: 6,
        face: "numerals",
        pots: [
          { square: 6, pigment: "red" },
          { square: 13, pigment: "yellow" },
          { square: 18, pigment: "blue" }
        ],
        jumps: [],
        jumpBy: 10
      },
      {
        squares: 50,
        dice: 2,
        faces: 6,
        face: "numerals",
        pots: [
          { square: 9, pigment: "yellow" },
          { square: 22, pigment: "red" },
          { square: 34, pigment: "white" },
          { square: 45, pigment: "blue" }
        ],
        jumps: [],
        jumpBy: 10
      },
      {
        squares: 100,
        dice: 2,
        faces: 6,
        face: "numerals",
        pots: [
          { square: 15, pigment: "yellow" },
          { square: 38, pigment: "red" },
          { square: 62, pigment: "white" },
          { square: 87, pigment: "blue" }
        ],
        jumps: [7, 24, 41, 53, 76],
        jumpBy: 10
      }
    ],
    perLine: 10,
    spinTurns: 3,
    spinMs: 1400,
    rollMs: 900,
    knightThinkMs: 900,
    knightHopMs: 620,
    landMs: 900,
    jumpMs: 1100,
    hintAfterMs: 6000,
    speakDelayMs: 120,
    glowNextUpTo: 2,
    jumpHintFrom: 20,
    dock: { wideAboveLines: 5, tallUpToLines: 2 }
  },
  paintDrops: {
    ladder: {
      ...defaultLadder,
      maxLevel: 8,
      struggleMistakes: 2,
      ages: startsAt({ "3-4": 1, "5-6": 4, "7-8": 7 })
    } satisfies LevelRules,
    levels: [
      {
        kinds: ["fill"],
        fill: [1, 3],
        snap: [1, 3],
        flashMs: 0,
        scattered: 0,
        compare: [1, 4],
        compareGap: 2,
        fewer: false,
        whole: 10,
        sum: 5
      },
      {
        kinds: ["fill", "compare", "fill"],
        fill: [2, 5],
        snap: [1, 4],
        flashMs: 0,
        scattered: 0,
        compare: [1, 5],
        compareGap: 2,
        fewer: false,
        whole: 10,
        sum: 5
      },
      {
        kinds: ["fill", "snapshot", "compare"],
        fill: [3, 6],
        snap: [1, 4],
        flashMs: 2200,
        scattered: 0,
        compare: [1, 6],
        compareGap: 2,
        fewer: false,
        whole: 10,
        sum: 6
      },
      {
        kinds: ["fill", "snapshot", "compare"],
        fill: [4, 10],
        snap: [1, 5],
        flashMs: 1600,
        scattered: 0.3,
        compare: [2, 10],
        compareGap: 2,
        fewer: false,
        whole: 10,
        sum: 8
      },
      {
        kinds: ["fill", "snapshot", "partner", "compare"],
        fill: [5, 10],
        snap: [2, 6],
        flashMs: 1300,
        scattered: 0.4,
        compare: [3, 10],
        compareGap: 1,
        fewer: true,
        whole: 10,
        sum: 10
      },
      {
        kinds: ["partner", "snapshot", "add", "compare"],
        fill: [5, 10],
        snap: [3, 7],
        flashMs: 1100,
        scattered: 0.5,
        compare: [4, 10],
        compareGap: 1,
        fewer: true,
        whole: 10,
        sum: 10
      },
      {
        kinds: ["partner", "takeAway", "snapshot", "add"],
        fill: [6, 10],
        snap: [3, 8],
        flashMs: 1000,
        scattered: 0.5,
        compare: [5, 10],
        compareGap: 1,
        fewer: true,
        whole: 10,
        sum: 10
      },
      {
        kinds: ["partner", "add", "takeAway", "snapshot"],
        fill: [8, 20],
        snap: [4, 9],
        flashMs: 900,
        scattered: 0.6,
        compare: [6, 20],
        compareGap: 1,
        fewer: true,
        whole: 20,
        sum: 20
      }
    ],
    roundsPerSession: 5,
    roundDelayMs: 2200,
    speakDelayMs: 120
  },
  realColors: {
    ladder: {
      ...defaultLadder,
      maxLevel: 6,
      struggleMistakes: 2,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [{ crayons: 2 }, { crayons: 3 }, { crayons: 4 }, { crayons: 5 }, { crayons: 6 }, { crayons: 8 }],
    roundsPerSession: 6,
    nextRoundDelayMs: 1300
  },
  rainbowMaker: {
    ladder: {
      ...defaultLadder,
      maxLevel: 7,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      { given: 3, hint: true, extra: 0 },
      { given: 2, hint: true, extra: 0 },
      { given: 1, hint: true, extra: 1 },
      { given: 2, hint: false, extra: 1 },
      { given: 0, hint: true, extra: 2 },
      { given: 1, hint: false, extra: 2 },
      { given: 0, hint: false, extra: 2 }
    ],
    roundsPerSession: 3,
    nextRoundDelayMs: 1800
  },
  butterflyWings: {
    ladder: {
      ...defaultLadder,
      maxLevel: 7,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      { areas: 2, crayons: 2 },
      { areas: 3, crayons: 3 },
      { areas: 4, crayons: 3 },
      { areas: 4, crayons: 4 },
      { areas: 5, crayons: 4 },
      { areas: 6, crayons: 5 },
      { areas: 7, crayons: 6 }
    ],
    roundsPerSession: 4,
    nextRoundDelayMs: 1800
  },
  listenAndColor: {
    ladder: {
      ...defaultLadder,
      maxLevel: 6,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      { steps: 2, crayons: 4, cue: "both" },
      { steps: 3, crayons: 4, cue: "both" },
      { steps: 3, crayons: 6, cue: "color" },
      { steps: 4, crayons: 6, cue: "part" },
      { steps: 4, crayons: 8, cue: "none" },
      { steps: 5, crayons: 8, cue: "none" }
    ],
    roundsPerSession: 3,
    nextRoundDelayMs: 1800,
    speakDelayMs: 250
  },
  mandala: {
    ladder: {
      ...defaultLadder,
      maxLevel: 7,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      { folds: 4, rings: 1 },
      { folds: 6, rings: 2 },
      { folds: 6, rings: 3 },
      { folds: 8, rings: 3 },
      { folds: 8, rings: 4 },
      { folds: 10, rings: 4 },
      { folds: 12, rings: 5 }
    ],
    radius: 96,
    centerRadius: 15,
    revealMs: 1800,
    imageSize: 800
  },
  dayAndNight: {
    ladder: {
      ...defaultLadder,
      maxLevel: 7,
      struggleMistakes: 2,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      { parts: 4, crayons: 4, decoys: 0 },
      { parts: 5, crayons: 4, decoys: 0 },
      { parts: 6, crayons: 5, decoys: 0 },
      { parts: 6, crayons: 5, decoys: 1 },
      { parts: 7, crayons: 6, decoys: 1 },
      { parts: 8, crayons: 6, decoys: 2 },
      { parts: 9, crayons: 6, decoys: 2 }
    ],
    nightfallMs: 1400,
    imageSize: 800
  },
  copyTheColors: {
    ladder: {
      ...defaultLadder,
      maxLevel: 7,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      { areas: 3, crayons: 3, near: 0 },
      { areas: 4, crayons: 3, near: 0 },
      { areas: 5, crayons: 4, near: 0 },
      { areas: 6, crayons: 4, near: 1 },
      { areas: 7, crayons: 5, near: 2 },
      { areas: 8, crayons: 6, near: 2 },
      { areas: 8, crayons: 6, near: 3 }
    ],
    roundsPerSession: 3,
    nextRoundDelayMs: 1800
  },
  sunsetSky: {
    ladder: {
      ...defaultLadder,
      maxLevel: 5,
      ages: startsAt({ "3-4": 1, "5-6": 2, "7-8": 4 })
    } satisfies LevelRules,
    levels: [{ bands: 3 }, { bands: 4 }, { bands: 4 }, { bands: 5 }, { bands: 6 }],
    revealMs: 2200,
    imageSize: 800
  },
  cakeBakery: {
    ladder: {
      ...defaultLadder,
      maxLevel: 7,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      { layers: 1, candles: [1, 3], flavors: 3, number: false },
      { layers: 2, candles: [2, 4], flavors: 3, number: false },
      { layers: 2, candles: [3, 5], flavors: 4, number: false },
      { layers: 3, candles: [3, 6], flavors: 4, number: false },
      { layers: 3, candles: [4, 7], flavors: 5, number: true },
      { layers: 4, candles: [5, 9], flavors: 6, number: true },
      { layers: 4, candles: [6, 10], flavors: 6, number: true }
    ],
    roundsPerSession: 4,
    nextRoundDelayMs: 1900
  },
  robotWorkshop: {
    ladder: {
      ...defaultLadder,
      maxLevel: 7,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      { slots: 2, choices: 2, colors: false },
      { slots: 3, choices: 3, colors: false },
      { slots: 4, choices: 3, colors: false },
      { slots: 4, choices: 4, colors: false },
      { slots: 3, choices: 4, colors: true },
      { slots: 4, choices: 5, colors: true },
      { slots: 4, choices: 6, colors: true }
    ],
    roundsPerSession: 4,
    nextRoundDelayMs: 1900
  },
  snowmanStack: {
    ladder: {
      ...defaultLadder,
      maxLevel: 6,
      struggleMistakes: 2,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 4 })
    } satisfies LevelRules,
    levels: [
      { balls: 2, step: 0.4 },
      { balls: 3, step: 0.3 },
      { balls: 3, step: 0.2 },
      { balls: 4, step: 0.18 },
      { balls: 4, step: 0.12 },
      { balls: 5, step: 0.1 }
    ],
    biggest: 1,
    roundsPerSession: 4,
    scarves: 5,
    nextRoundDelayMs: 2000
  },
  kiteMaker: {
    maxBows: 6,
    gusts: 6,
    gustMs: 1100,
    imageSize: 800
  },
  pizzaMaker: {
    ladder: {
      ...defaultLadder,
      maxLevel: 7,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      { kinds: 1, counts: [1, 3], halves: false, extra: 1, digits: false },
      { kinds: 2, counts: [1, 3], halves: false, extra: 1, digits: false },
      { kinds: 2, counts: [2, 5], halves: false, extra: 2, digits: false },
      { kinds: 3, counts: [1, 5], halves: false, extra: 2, digits: true },
      { kinds: 1, counts: [2, 4], halves: true, extra: 2, digits: true },
      { kinds: 2, counts: [1, 4], halves: true, extra: 2, digits: true },
      { kinds: 2, counts: [2, 6], halves: true, extra: 3, digits: true }
    ],
    spotsPerHalf: 12,
    spotsWhole: 18,
    roundsPerSession: 4,
    nextRoundDelayMs: 2000
  },
  puppetMaker: {
    talkMs: 1400,
    speakDelayMs: 150,
    imageSize: 800
  },
  flowerbed: {
    ladder: {
      ...defaultLadder,
      maxLevel: 7,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      { slots: 3, choices: 2, heights: false, unit: null, shown: 3 },
      { slots: 4, choices: 3, heights: false, unit: null, shown: 4 },
      { slots: 4, choices: 3, heights: true, unit: null, shown: 4 },
      { slots: 5, choices: 4, heights: true, unit: null, shown: 5 },
      { slots: 6, choices: 3, heights: false, unit: [2, 2], shown: 4 },
      { slots: 6, choices: 4, heights: true, unit: [2, 3], shown: 4 },
      { slots: 6, choices: 5, heights: true, unit: [3, 3], shown: 4 }
    ],
    roundsPerSession: 4,
    nextRoundDelayMs: 2600
  },
  fishPond: {
    ghostFill: 0.25,
    ladder: {
      ...defaultLadder,
      maxLevel: 7,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      { pond: 5, groups: 1, count: [2, 3], color: false, number: false },
      { pond: 6, groups: 1, count: [1, 3], color: true, number: false },
      { pond: 8, groups: 1, count: [2, 4], color: true, number: false },
      { pond: 8, groups: 2, count: [1, 2], color: true, number: false },
      { pond: 10, groups: 1, count: [3, 5], color: true, number: true },
      { pond: 10, groups: 2, count: [1, 3], color: true, number: true },
      { pond: 12, groups: 2, count: [2, 4], color: true, number: true }
    ],
    roundsPerSession: 5,
    nextRoundDelayMs: 1500
  },
  oddOneOut: {
    ladder: {
      ...defaultLadder,
      maxLevel: 7,
      struggleMistakes: 2,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      { count: 3, traits: ["color"], noise: false },
      { count: 4, traits: ["color"], noise: false },
      { count: 3, traits: ["shape"], noise: false },
      { count: 4, traits: ["color", "shape"], noise: false },
      { count: 4, traits: ["size", "shape", "color"], noise: false },
      { count: 5, traits: ["color", "shape", "size"], noise: true },
      { count: 6, traits: ["color", "shape", "size"], noise: true }
    ],
    roundsPerSession: 6,
    nextRoundDelayMs: 1300
  },
  colorBingo: {
    ladder: {
      ...defaultLadder,
      maxLevel: 5,
      struggleMistakes: 2,
      ages: startsAt({ "3-4": 1, "5-6": 2, "7-8": 4 })
    } satisfies LevelRules,
    levels: [
      { size: 3, twins: 0, swatch: true },
      { size: 3, twins: 2, swatch: true },
      { size: 4, twins: 3, swatch: true },
      { size: 4, twins: 6, swatch: true },
      { size: 4, twins: 6, swatch: false }
    ],
    lineBias: 0.6,
    roundsPerSession: 3,
    speakDelayMs: 350,
    nextRoundDelayMs: 2200
  },
  paintPipes: {
    ladder: {
      ...defaultLadder,
      maxLevel: 7,
      struggleMistakes: 3,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      { columns: 3, rows: 3, bends: 0.25, colors: 1 },
      { columns: 4, rows: 3, bends: 0.35, colors: 1 },
      { columns: 4, rows: 4, bends: 0.5, colors: 1 },
      { columns: 5, rows: 4, bends: 0.6, colors: 1 },
      { columns: 5, rows: 5, bends: 0.7, colors: 1 },
      { columns: 5, rows: 6, bends: 0.5, colors: 2 },
      { columns: 6, rows: 6, bends: 0.7, colors: 2 }
    ],
    spareTaps: 4,
    roundsPerSession: 4,
    nextRoundDelayMs: 1800
  },
  bubblePop: {
    ladder: {
      ...defaultLadder,
      maxLevel: 6,
      struggleMistakes: 3,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 4 })
    } satisfies LevelRules,
    levels: [
      { bubbles: 7, count: [2, 3], riseSeconds: 14, colors: 3, similar: false },
      { bubbles: 9, count: [3, 4], riseSeconds: 12, colors: 4, similar: false },
      { bubbles: 10, count: [3, 5], riseSeconds: 10, colors: 5, similar: false },
      { bubbles: 11, count: [3, 5], riseSeconds: 9, colors: 4, similar: true },
      { bubbles: 12, count: [4, 6], riseSeconds: 7.5, colors: 5, similar: true },
      { bubbles: 13, count: [4, 6], riseSeconds: 6.5, colors: 6, similar: true }
    ],
    spares: 2,
    roundsPerSession: 5,
    nextRoundDelayMs: 1500
  },
  hideAndSeek: {
    ladder: {
      ...defaultLadder,
      maxLevel: 6,
      struggleMistakes: 3,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 4 })
    } satisfies LevelRules,
    levels: [
      { critters: 2, spots: 5, peek: 0.55, scale: 1.25 },
      { critters: 3, spots: 6, peek: 0.5, scale: 1.15 },
      { critters: 3, spots: 8, peek: 0.42, scale: 1 },
      { critters: 4, spots: 9, peek: 0.36, scale: 0.92 },
      { critters: 5, spots: 10, peek: 0.3, scale: 0.84 },
      { critters: 6, spots: 12, peek: 0.24, scale: 0.76 }
    ],
    ghostFill: 0.25,
    roundsPerSession: 4,
    nextRoundDelayMs: 1700
  },
  linePictures: {
    ladder: {
      ...defaultLadder,
      maxLevel: 6,
      cleanMistakes: 1,
      struggleMistakes: 4,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 4 })
    } satisfies LevelRules,
    tolerance: 0.075,
    lookahead: 0.16,
    backtrack: 0.03,
    step: 0.01,
    finishSlack: 0.04,
    startReach: 0.1,
    boardSize: 1000,
    laneWidth: 90,
    inkWidth: 34,
    sceneSize: 200,
    roundsPerSession: 3,
    nextRoundDelayMs: 1900
  },
  maze: {
    ladder: {
      ...defaultLadder,
      maxLevel: 8,
      cleanMistakes: 1,
      struggleMistakes: 5,
      ages: startsAt({ "3-4": 1, "5-6": 3, "7-8": 5 })
    } satisfies LevelRules,
    levels: [
      { columns: 3, rows: 3, loops: 0 },
      { columns: 4, rows: 3, loops: 0 },
      { columns: 4, rows: 4, loops: 1 },
      { columns: 5, rows: 4, loops: 1 },
      { columns: 6, rows: 5, loops: 2 },
      { columns: 7, rows: 6, loops: 2 },
      { columns: 9, rows: 7, loops: 3 },
      { columns: 11, rows: 8, loops: 4 }
    ],
    sampleStep: 0.2,
    boardSize: 1000,
    sceneSize: 200,
    margin: 0.06,
    roundsPerSession: 4,
    nextRoundDelayMs: 1700
  },
  finishPicture: {
    ladder: {
      ...defaultLadder,
      maxLevel: 6,
      cleanMistakes: 1,
      struggleMistakes: 4,
      ages: startsAt({ "3-4": 1, "5-6": 2, "7-8": 4 })
    } satisfies LevelRules,
    levels: [
      { pool: "simple", guide: "dashes", guideOpacity: 0.9, tolerance: 0.07 },
      { pool: "simple", guide: "dots", guideOpacity: 0.65, tolerance: 0.065 },
      { pool: "detailed", guide: "dots", guideOpacity: 0.5, tolerance: 0.06 },
      { pool: "detailed", guide: "dots", guideOpacity: 0.28, tolerance: 0.055 },
      { pool: "detailed", guide: "anchors", guideOpacity: 0.6, tolerance: 0.05 },
      { pool: "detailed", guide: "none", guideOpacity: 0, tolerance: 0.05 }
    ],
    sampleSpacing: 0.012,
    inkSpacing: 0.008,
    coverage: 0.86,
    strayShare: 0.5,
    strayReach: 2.2,
    anchorEvery: 6,
    maxInkPoints: 4000,
    boardSize: 1000,
    sceneSize: 200,
    inkWidth: 16,
    roundsPerSession: 3,
    nextRoundDelayMs: 2600,
    avoidRecent: 3,
    rememberRecent: 6
  },
  gridCopy: {
    ladder: {
      ...defaultLadder,
      maxLevel: 6,
      cleanMistakes: 1,
      struggleMistakes: 4,
      ages: startsAt({ "3-4": 1, "5-6": 2, "7-8": 3 })
    } satisfies LevelRules,
    levels: [
      { size: 4, guided: true },
      { size: 4, guided: false },
      { size: 5, guided: true },
      { size: 5, guided: false },
      { size: 6, guided: true },
      { size: 6, guided: false }
    ],
    snap: 0.38,
    boardSize: 1000,
    sceneSize: 200,
    roundsPerSession: 3,
    nextRoundDelayMs: 2200,
    avoidRecent: 3,
    rememberRecent: 6
  },
  drawIt: {
    ladder: {
      ...defaultLadder,
      maxLevel: 4,
      ages: startsAt({ "3-4": 1, "5-6": 2, "7-8": 3 })
    } satisfies LevelRules,
    roundsPerSession: 3,
    speakDelayMs: 400,
    avoidRecent: 2,
    rememberRecent: 4
  }
} as const

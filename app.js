(() => {
  "use strict";

  // =========================================================================
  // Constants & Theme Palettes
  // =========================================================================
  const ALGO_META = {
    bfs: {
      id: "bfs",
      name: "BFS 廣度優先",
      fullName: "BFS 廣度優先搜尋",
      dsName: "佇列 (先進先出)",
      dotClass: "algo-bfs",
      exploredFill: "rgba(56, 189, 248, 0.26)",
      frontierFill: "rgba(251, 191, 36, 0.78)",
      headColor: "#fbbf24",
      pathColor: "#facc15",
      pathGlow: "rgba(250, 204, 21, 0.75)"
    },
    dfs: {
      id: "dfs",
      name: "DFS 深度優先",
      fullName: "DFS 深度優先搜尋",
      dsName: "堆疊 (後進先出)",
      dotClass: "algo-dfs",
      exploredFill: "rgba(251, 113, 133, 0.25)",
      frontierFill: "rgba(251, 191, 36, 0.78)",
      headColor: "#fbbf24",
      pathColor: "#f472b6",
      pathGlow: "rgba(244, 114, 182, 0.75)"
    },
    astar: {
      id: "astar",
      name: "A* 搜尋演算法",
      fullName: "A* 搜尋演算法",
      dsName: "優先佇列 (成本+估距)",
      dotClass: "algo-astar",
      exploredFill: "rgba(52, 211, 153, 0.25)",
      frontierFill: "rgba(56, 189, 248, 0.78)",
      headColor: "#38bdf8",
      pathColor: "#facc15",
      pathGlow: "rgba(250, 204, 21, 0.8)"
    }
  };

  const DIRS = [
    { key: "top", dr: -1, dc: 0, opp: "bottom" },
    { key: "right", dr: 0, dc: 1, opp: "left" },
    { key: "bottom", dr: 1, dc: 0, opp: "top" },
    { key: "left", dr: 0, dc: -1, opp: "right" }
  ];

  const TERRAIN_META = {
    normal: { cost: 1, label: "一般道路" },
    ice: {
      cost: 2,
      label: "冰面",
      fill: "rgba(34, 211, 238, 0.28)",
      border: "rgba(103, 232, 249, 0.8)",
      text: "#cffafe",
      badge: "×2"
    },
    sand: {
      cost: 3,
      label: "沙地",
      fill: "rgba(202, 138, 4, 0.34)",
      border: "rgba(234, 179, 8, 0.55)",
      text: "rgba(254, 240, 138, 0.88)",
      badge: "×3"
    },
    swamp: {
      cost: 5,
      label: "泥沼",
      fill: "rgba(194, 65, 12, 0.45)",
      border: "rgba(249, 115, 22, 0.6)",
      text: "rgba(253, 186, 116, 0.9)",
      badge: "×5"
    },
    water: {
      cost: 8,
      label: "水域",
      fill: "rgba(37, 99, 235, 0.48)",
      border: "rgba(96, 165, 250, 0.65)",
      text: "rgba(191, 219, 254, 0.92)",
      badge: "×8"
    }
  };
  const RECORD_KEY = "maze_level_records_v2"; // 每一關各自的最佳紀錄

  const ALGO_IDS = ["bfs", "dfs", "astar"];
  const FULL_VIEW = { scale: 1, cx: 0, cy: 0 };
  const MAX_ZOOM = 5;
  const SPEED_PRESETS = [15, 50, 70, 92];
  const compactMq = window.matchMedia("(max-width: 1020px), (max-height: 560px)");
  const touchMq = window.matchMedia("(pointer: coarse)");

  // =========================================================================
  // Application State
  // =========================================================================
  const state = {
    mode: "ai", // "ai" | "manual"
    size: 20,
    preset: "random", // "random" | "obstacles" | "swamp"
    seed: 2026,
    grid: [],
    start: { r: 0, c: 0 },
    goal: { r: 19, c: 19 },

    selectedAlgo: "astar",
    speed: 50,
    brush: "none", // "none" | "wall" | 地形名稱 | "clear" | "start" | "goal"
    hasCustomEdits: false,
    undoStack: [],

    // 主畫布的縮放：cx / cy 是畫面中心對應的格子座標
    view: { scale: 1, cx: 0, cy: 0 },

    viewMode: "single", // "single" | "race"
    animStatus: "idle", // "idle" | "running" | "paused" | "finished"
    isRacing: false,
    raceResults: [],
    selectedLeaderboardAlgo: null,

    activeAlgoId: "astar",
    activeResult: null,
    singleTrack: null,
    raceTracks: null,

    stepAccumulator: 0,
    lastFrameTime: 0,
    rafId: null,

    manual: {
      r: 0,
      c: 0,
      steps: 0,
      cost: 0,
      trail: [{ r: 0, c: 0 }],
      visitedSet: new Set(["0,0"]),
      started: false,
      startTime: 0,
      elapsedMs: 0,
      finished: false,
      bumpAlpha: 0,
      optimalResult: null,
      showOptimal: false
    }
  };

  // =========================================================================
  // DOM References
  // =========================================================================
  const $ = (id) => document.getElementById(id);
  const dom = { appShell: $("appShell"), canvas: $("mazeCanvas") };
  [
    "canvasWrapper", "loupe", "zoomBtn", "zoomLabel", "raceGrid", "raceBoard", "raceViewSwitch", "raceMainBtn",
    "raceSkipBarBtn", "raceSpeedSlider", "raceSpeedBadge", "backToSingleBtn", "statusPill", "statusText",
    "mazeMeta", "mazeSeedMeta", "levelChipCode", "levelChipSize", "insightText", "undoBtn", "randomTerrainBtn",
    "clearCustomBtn", "editDoneBtn", "modeAiBtn", "modeManualBtn", "aiHud", "manualHud", "hudAlgo",
    "hudExplored", "hudPath", "hudTime", "manualSteps", "manualTimer", "manualDist", "manualOptimalHint",
    "seedInput", "loadSeedBtn", "copyShareBtn", "generateMazeBtn", "aiControlsPanel", "manualControlsPanel",
    "leaderboardPanel", "startBtn", "stepBtn", "resetBtn", "speedSlider", "speedValue", "raceBtn",
    "raceStatusBadge", "leaderboardBody", "bestRecordSize", "bestRecordText", "manualResetBtn",
    "manualResultCard", "manualGradeText", "resPlayerSteps", "resOptimalSteps", "resPlayerTime", "resAiTime",
    "resEfficiency", "resEfficiencyBar", "toggleOptimalPathBtn", "resultRetryBtn", "resultNextBtn", "tabNew",
    "tabEdit", "backdrop", "toast", "toastText", "toastAction"
  ].forEach((id) => {
    dom[id] = $(id);
  });
  Object.assign(dom, {
    raceCanvases: { bfs: $("raceCanvasBfs"), dfs: $("raceCanvasDfs"), astar: $("raceCanvasAstar") },
    raceStats: { bfs: $("raceStatBfs"), dfs: $("raceStatDfs"), astar: $("raceStatAstar") },
    raceFoots: { bfs: $("raceFootBfs"), dfs: $("raceFootDfs"), astar: $("raceFootAstar") },
    raceCards: document.querySelectorAll(".race-card"),
    brushBtns: document.querySelectorAll(".brush-btn"),
    sizeBtns: document.querySelectorAll(".seg-btn"),
    presetBtns: document.querySelectorAll(".preset-btn"),
    algoBtns: document.querySelectorAll(".algo-option"),
    dpadBtns: document.querySelectorAll(".dpad-btn"),
    speedChips: document.querySelectorAll("[data-speed-chip]")
  });

  // =========================================================================
  // Seeded PRNG & Utilities
  // =========================================================================
  const cellKey = (r, c) => `${r},${c}`;

  function createRng(seed) {
    let a = (seed >>> 0) || 1;
    return function () {
      a |= 0;
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function parseSeedNumber(raw) {
    const cleaned = String(raw || "").trim().toUpperCase().replace(/^#/, "");
    if (!/^\d+$/.test(cleaned)) return null;
    return Math.min(9999, Math.max(0, Number(cleaned)));
  }

  function randomSeed() {
    return 1 + Math.floor(Math.random() * 9999);
  }

  function formatSeedCode(seed) {
    return String(Math.min(9999, Math.max(0, seed))).padStart(4, "0");
  }

  function shuffle(arr, rng) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  function formatMs(ms) {
    if (ms < 0.01) return "< 0.01 ms";
    return `${ms.toFixed(2)} ms`;
  }

  // =========================================================================
  // Maze & Preset Generation
  // =========================================================================
  function createEmptyGrid(n, openAll = false) {
    const grid = [];
    for (let r = 0; r < n; r++) {
      const row = [];
      for (let c = 0; c < n; c++) {
        row.push({
          r,
          c,
          type: "normal", // "normal" | "wall" | "swamp"
          walls: {
            top: openAll ? r === 0 : true,
            right: openAll ? c === n - 1 : true,
            bottom: openAll ? r === n - 1 : true,
            left: openAll ? c === 0 : true
          }
        });
      }
      grid.push(row);
    }
    return grid;
  }

  function generateRandomMaze(n, seed) {
    if (seed === 0) {
      return createEmptyGrid(n, true);
    }
    const rng = createRng(seed);
    const grid = createEmptyGrid(n, false);
    const visited = Array.from({ length: n }, () => Array(n).fill(false));
    const stack = [{ r: 0, c: 0 }];
    visited[0][0] = true;

    while (stack.length > 0) {
      const curr = stack[stack.length - 1];
      const neighbors = [];

      for (const dir of DIRS) {
        const nr = curr.r + dir.dr;
        const nc = curr.c + dir.dc;
        if (nr >= 0 && nr < n && nc >= 0 && nc < n && !visited[nr][nc]) {
          neighbors.push({ nr, nc, dir });
        }
      }

      if (neighbors.length === 0) {
        stack.pop();
      } else {
        const chosen = neighbors[Math.floor(rng() * neighbors.length)];
        grid[curr.r][curr.c].walls[chosen.dir.key] = false;
        grid[chosen.nr][chosen.nc].walls[chosen.dir.opp] = false;
        visited[chosen.nr][chosen.nc] = true;
        stack.push({ r: chosen.nr, c: chosen.nc });
      }
    }

    // Controlled braiding (~10%) so multiple paths exist
    const candidates = [];
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (r + 1 < n && grid[r][c].walls.bottom) candidates.push({ r, c, dir: DIRS[2] });
        if (c + 1 < n && grid[r][c].walls.right) candidates.push({ r, c, dir: DIRS[1] });
      }
    }
    shuffle(candidates, rng);
    const extraOpenings = Math.max(1, Math.floor(n * n * 0.1));
    for (let i = 0; i < Math.min(extraOpenings, candidates.length); i++) {
      const { r, c, dir } = candidates[i];
      grid[r][c].walls[dir.key] = false;
      grid[r + dir.dr][c + dir.dc].walls[dir.opp] = false;
    }

    if (!verifyPathExists(grid, n)) {
      return generateRandomMaze(n, seed + 1);
    }
    return grid;
  }

  function generateObstaclesPreset() {
    const n = 20;
    const grid = createEmptyGrid(n, true);

    // Scattered island walls in an open arena so A* navigates like a guided beam
    for (let r = 2; r <= 7; r++) grid[r][6].type = "wall";
    for (let c = 2; c <= 6; c++) grid[7][c].type = "wall";
    for (let c = 9; c <= 14; c++) grid[4][c].type = "wall";
    for (let r = 8; r <= 13; r++) grid[r][10].type = "wall";
    for (let c = 10; c <= 15; c++) grid[10][c].type = "wall";
    for (let r = 13; r <= 17; r++) grid[r][15].type = "wall";
    for (let c = 0; c <= 4; c++) grid[12][c].type = "wall";
    for (let r = 15; r <= 19; r++) grid[r][11].type = "wall";
    for (let r = 0; r <= 2; r++) grid[r][10].type = "wall";
    for (let c = 16; c <= 19; c++) grid[7][c].type = "wall";

    return grid;
  }

  function generateSwampPreset() {
    const n = 20;
    const grid = createEmptyGrid(n, true);

    // Start with all wall blocks, then carve a trunk + swamp shortcut + clean detour + dead-end
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        grid[r][c].type = "wall";
      }
    }

    const carve = (r, c, type = "normal") => {
      grid[r][c].type = type;
    };

    // 1. Trunk from Start (0,0) -> down c=0 to (8,0) -> right r=8 to Fork (8,8) [16 steps]
    for (let r = 0; r <= 8; r++) carve(r, 0);
    for (let c = 1; c <= 8; c++) carve(8, c);

    // 2. Swamp Shortcut from Fork (8,8) -> down c=8 through 6 swamp tiles -> (17,8) -> (17,17) [18 steps, cost 42]
    for (let r = 9; r <= 17; r++) {
      const isSwamp = r >= 10 && r <= 15;
      carve(r, 8, isSwamp ? "swamp" : "normal");
    }
    for (let c = 9; c <= 17; c++) carve(17, c);

    // 3. Clean Detour from Fork (8,8) -> up c=8 to (2,8) -> right r=2 to (2,17) -> down c=17 to (17,17) [30 steps, cost 30]
    for (let r = 2; r <= 7; r++) carve(r, 8);
    for (let c = 9; c <= 17; c++) carve(2, c);
    for (let r = 3; r <= 16; r++) carve(r, 17);

    // 4. Tail from (17,17) -> (17,19) -> Goal (19,19) [4 steps]
    carve(17, 18);
    carve(17, 19);
    carve(18, 19);
    carve(19, 19);

    // 5. Left-branching dead-end off the swamp corridor so DFS explores it & hits a wall while A* avoids the swamp entirely
    for (let c = 3; c <= 7; c++) carve(12, c);
    for (let r = 12; r <= 15; r++) carve(r, 3);
    for (let c = 1; c <= 4; c++) carve(4, c);
    for (let r = 1; r <= 4; r++) carve(r, 4);

    return grid;
  }

  function canPass(grid, n, r, c, dir) {
    if (grid[r][c].type === "wall") return false;
    if (grid[r][c].walls[dir.key]) return false;
    const nr = r + dir.dr;
    const nc = c + dir.dc;
    if (nr < 0 || nr >= n || nc < 0 || nc >= n) return false;
    return grid[nr][nc].type !== "wall";
  }

  function getEnterCost(grid, r, c) {
    const t = TERRAIN_META[grid[r][c].type];
    return t ? t.cost : 1;
  }

  function verifyPathExists(grid, n, start = { r: 0, c: 0 }, goal = { r: n - 1, c: n - 1 }) {
    if (grid[start.r][start.c].type === "wall" || grid[goal.r][goal.c].type === "wall") return false;
    const seen = Array.from({ length: n }, () => Array(n).fill(false));
    const queue = [{ r: start.r, c: start.c }];
    seen[start.r][start.c] = true;
    let head = 0;

    while (head < queue.length) {
      const { r, c } = queue[head++];
      if (r === goal.r && c === goal.c) return true;
      for (const dir of DIRS) {
        if (canPass(grid, n, r, c, dir)) {
          const nr = r + dir.dr;
          const nc = c + dir.dc;
          if (!seen[nr][nc]) {
            seen[nr][nc] = true;
            queue.push({ r: nr, c: nc });
          }
        }
      }
    }
    return false;
  }

  // =========================================================================
  // Min-Heap Priority Queue for A*
  // =========================================================================
  class MinHeap {
    constructor(compareFn) {
      this.data = [];
      this.compare = compareFn;
    }

    get size() {
      return this.data.length;
    }

    push(item) {
      this.data.push(item);
      this._bubbleUp(this.data.length - 1);
    }

    pop() {
      if (this.data.length === 0) return null;
      const top = this.data[0];
      const last = this.data.pop();
      if (this.data.length > 0) {
        this.data[0] = last;
        this._sinkDown(0);
      }
      return top;
    }

    _bubbleUp(idx) {
      while (idx > 0) {
        const parent = (idx - 1) >> 1;
        if (this.compare(this.data[idx], this.data[parent]) < 0) {
          [this.data[idx], this.data[parent]] = [this.data[parent], this.data[idx]];
          idx = parent;
        } else break;
      }
    }

    _sinkDown(idx) {
      const len = this.data.length;
      while (true) {
        const left = (idx << 1) + 1;
        const right = left + 1;
        let smallest = idx;
        if (left < len && this.compare(this.data[left], this.data[smallest]) < 0) smallest = left;
        if (right < len && this.compare(this.data[right], this.data[smallest]) < 0) smallest = right;
        if (smallest === idx) break;
        [this.data[idx], this.data[smallest]] = [this.data[smallest], this.data[idx]];
        idx = smallest;
      }
    }
  }

  // =========================================================================
  // Pathfinding Solvers (BFS, DFS, A*)
  // =========================================================================
  function reconstructPath(parentMap, goalR, goalC) {
    const path = [];
    let curr = cellKey(goalR, goalC);
    while (curr) {
      const [rStr, cStr] = curr.split(",");
      path.push({ r: Number(rStr), c: Number(cStr) });
      curr = parentMap.get(curr) || null;
    }
    path.reverse();
    return path;
  }

  function computePathCost(grid, path) {
    let cost = 0;
    for (let i = 1; i < path.length; i++) {
      cost += getEnterCost(grid, path[i].r, path[i].c);
    }
    return cost;
  }

  function runBFS(grid, n, recordTrace = true, start = { r: 0, c: 0 }, goal = { r: n - 1, c: n - 1 }) {
    const startR = start.r;
    const startC = start.c;
    const goalR = goal.r;
    const goalC = goal.c;
    const visited = Array.from({ length: n }, () => Array(n).fill(false));
    const parent = new Map();
    const queue = [{ r: startR, c: startC }];
    let head = 0;

    visited[startR][startC] = true;
    const steps = recordTrace ? [] : null;
    let exploredCount = 0;
    let found = false;

    while (head < queue.length) {
      const curr = queue[head++];
      exploredCount++;
      const discovered = recordTrace ? [] : null;

      if (curr.r === goalR && curr.c === goalC) {
        if (recordTrace) {
          steps.push({
            current: curr,
            discovered: [],
            dsCount: queue.length - head
          });
        }
        found = true;
        break;
      }

      for (const dir of DIRS) {
        if (canPass(grid, n, curr.r, curr.c, dir)) {
          const nr = curr.r + dir.dr;
          const nc = curr.c + dir.dc;
          if (!visited[nr][nc]) {
            visited[nr][nc] = true;
            parent.set(cellKey(nr, nc), cellKey(curr.r, curr.c));
            queue.push({ r: nr, c: nc });
            if (recordTrace) discovered.push({ r: nr, c: nc });
          }
        }
      }

      if (recordTrace) {
        steps.push({
          current: curr,
          discovered,
          dsCount: queue.length - head
        });
      }
    }

    const path = found ? reconstructPath(parent, goalR, goalC) : [];
    const totalCost = found ? computePathCost(grid, path) : 0;
    return {
      algo: "bfs",
      found,
      steps: steps || [],
      path,
      exploredCount,
      pathLength: found ? path.length - 1 : 0,
      totalCost
    };
  }

  function runDFS(grid, n, recordTrace = true, start = { r: 0, c: 0 }, goal = { r: n - 1, c: n - 1 }) {
    const goalR = goal.r;
    const goalC = goal.c;
    const visited = Array.from({ length: n }, () => Array(n).fill(false));
    const parent = new Map();
    const stack = [{ r: start.r, c: start.c }];

    const steps = recordTrace ? [] : null;
    let exploredCount = 0;
    let found = false;

    while (stack.length > 0) {
      const curr = stack.pop();
      if (visited[curr.r][curr.c]) continue;
      visited[curr.r][curr.c] = true;
      exploredCount++;

      const discovered = recordTrace ? [] : null;

      if (curr.r === goalR && curr.c === goalC) {
        if (recordTrace) {
          steps.push({
            current: curr,
            discovered: [],
            dsCount: stack.length
          });
        }
        found = true;
        break;
      }

      for (const dir of DIRS) {
        if (canPass(grid, n, curr.r, curr.c, dir)) {
          const nr = curr.r + dir.dr;
          const nc = curr.c + dir.dc;
          if (!visited[nr][nc]) {
            parent.set(cellKey(nr, nc), cellKey(curr.r, curr.c));
            stack.push({ r: nr, c: nc });
            if (recordTrace) discovered.push({ r: nr, c: nc });
          }
        }
      }

      if (recordTrace) {
        steps.push({
          current: curr,
          discovered,
          dsCount: stack.length
        });
      }
    }

    const path = found ? reconstructPath(parent, goalR, goalC) : [];
    const totalCost = found ? computePathCost(grid, path) : 0;
    return {
      algo: "dfs",
      found,
      steps: steps || [],
      path,
      exploredCount,
      pathLength: found ? path.length - 1 : 0,
      totalCost
    };
  }

  function runAStar(grid, n, recordTrace = true, start = { r: 0, c: 0 }, goal = { r: n - 1, c: n - 1 }) {
    const startR = start.r;
    const startC = start.c;
    const goalR = goal.r;
    const goalC = goal.c;
    const heuristic = (r, c) => Math.abs(goalR - r) + Math.abs(goalC - c);

    const gScore = Array.from({ length: n }, () => Array(n).fill(Infinity));
    const closed = Array.from({ length: n }, () => Array(n).fill(false));
    const parent = new Map();

    const pq = new MinHeap((a, b) => {
      if (a.f !== b.f) return a.f - b.f;
      return a.h - b.h;
    });

    gScore[startR][startC] = 0;
    const h0 = heuristic(startR, startC);
    pq.push({ r: startR, c: startC, g: 0, h: h0, f: h0 });

    const steps = recordTrace ? [] : null;
    let exploredCount = 0;
    let found = false;

    while (pq.size > 0) {
      const curr = pq.pop();
      if (closed[curr.r][curr.c]) continue;
      closed[curr.r][curr.c] = true;
      exploredCount++;

      const discovered = recordTrace ? [] : null;

      if (curr.r === goalR && curr.c === goalC) {
        if (recordTrace) {
          steps.push({
            current: { r: curr.r, c: curr.c },
            discovered: [],
            dsCount: pq.size,
            g: curr.g,
            h: curr.h,
            f: curr.f
          });
        }
        found = true;
        break;
      }

      for (const dir of DIRS) {
        if (canPass(grid, n, curr.r, curr.c, dir)) {
          const nr = curr.r + dir.dr;
          const nc = curr.c + dir.dc;
          if (closed[nr][nc]) continue;

          const tentativeG = curr.g + getEnterCost(grid, nr, nc);
          if (tentativeG < gScore[nr][nc]) {
            gScore[nr][nc] = tentativeG;
            parent.set(cellKey(nr, nc), cellKey(curr.r, curr.c));
            const h = heuristic(nr, nc);
            pq.push({ r: nr, c: nc, g: tentativeG, h, f: tentativeG + h });
            if (recordTrace) discovered.push({ r: nr, c: nc });
          }
        }
      }

      if (recordTrace) {
        steps.push({
          current: { r: curr.r, c: curr.c },
          discovered,
          dsCount: pq.size,
          g: curr.g,
          h: curr.h,
          f: curr.f
        });
      }
    }

    const path = found ? reconstructPath(parent, goalR, goalC) : [];
    const totalCost = found ? computePathCost(grid, path) : 0;
    return {
      algo: "astar",
      found,
      steps: steps || [],
      path,
      exploredCount,
      pathLength: found ? path.length - 1 : 0,
      totalCost
    };
  }

  function executeAlgorithmTimed(algoId) {
    const runner = algoId === "bfs" ? runBFS : algoId === "dfs" ? runDFS : runAStar;
    const t0 = performance.now();
    const result = runner(state.grid, state.size, true, state.start, state.goal);
    const t1 = performance.now();
    let elapsedMs = t1 - t0;

    if (elapsedMs < 0.08) {
      const iterations = 25;
      const bt0 = performance.now();
      for (let i = 0; i < iterations; i++) {
        runner(state.grid, state.size, false, state.start, state.goal);
      }
      const bt1 = performance.now();
      elapsedMs = (bt1 - bt0) / iterations;
    }

    result.elapsedMs = elapsedMs;
    return result;
  }

  // =========================================================================
  // Trace Track Factory & Shared Canvas Renderer
  // =========================================================================
  function createTrack(result, prefillComplete = false) {
    const track = {
      algo: result.algo,
      result,
      exploredCells: [],
      exploredSet: new Set(),
      frontierSet: new Set(),
      currentHeadKey: null,
      exploredCursor: 0,
      pathCursor: 0,
      lastStepInfo: null
    };

    if (prefillComplete) {
      for (const s of result.steps) {
        track.exploredCells.push(s.current);
        track.exploredSet.add(cellKey(s.current.r, s.current.c));
      }
      track.exploredCursor = result.steps.length;
      track.pathCursor = result.path.length;
      track.lastStepInfo = result.steps[result.steps.length - 1] || null;
    }
    return track;
  }

  function advanceTrack(track, stepsToAdvance) {
    const { result } = track;
    const totalExplored = result.steps.length;
    const totalPath = result.path.length;

    while (stepsToAdvance > 0) {
      if (track.exploredCursor < totalExplored) {
        const step = result.steps[track.exploredCursor++];
        const key = cellKey(step.current.r, step.current.c);
        track.frontierSet.delete(key);
        track.exploredSet.add(key);
        track.exploredCells.push(step.current);
        track.currentHeadKey = key;
        track.lastStepInfo = step;

        for (const d of step.discovered) {
          const dk = cellKey(d.r, d.c);
          if (!track.exploredSet.has(dk)) {
            track.frontierSet.add(dk);
          }
        }
        stepsToAdvance--;
      } else if (result.found && track.pathCursor < totalPath) {
        track.currentHeadKey = null;
        track.frontierSet.clear();
        track.pathCursor = Math.min(totalPath, track.pathCursor + Math.max(1, Math.ceil(stepsToAdvance * 0.6)));
        stepsToAdvance = 0;
      } else {
        track.currentHeadKey = null;
        track.frontierSet.clear();
        break;
      }
    }

    const done = track.exploredCursor >= totalExplored && (!result.found || track.pathCursor >= totalPath);
    if (done) {
      track.currentHeadKey = null;
      track.frontierSet.clear();
    }
    return done;
  }

  function syncCanvasSize(canvasEl) {
    const parent = canvasEl.parentElement;
    if (!parent) return 0;
    const innerW = parent.clientWidth;
    const innerH = parent.clientHeight || innerW;
    if (innerW <= 0) return 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const side = Math.max(60, Math.floor(Math.min(innerW, innerH)));
    if (canvasEl._lastSide === side && canvasEl._lastDpr === dpr) return side;
    canvasEl.style.width = `${side}px`;
    canvasEl.style.height = `${side}px`;
    canvasEl._lastSide = side;
    canvasEl._lastDpr = dpr;
    canvasEl.width = side * dpr;
    canvasEl.height = side * dpr;
    canvasEl.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0);
    return side;
  }

  function isRaceView() {
    return state.viewMode === "race" && state.mode === "ai";
  }

  function resizeAllCanvases() {
    if (isRaceView()) Object.values(dom.raceCanvases).forEach((c) => syncCanvasSize(c));
    else syncCanvasSize(dom.canvas);
    renderCurrentView();
  }

  function renderCurrentView() {
    if (isRaceView() && state.raceTracks) {
      for (const algoId of ALGO_IDS) {
        drawScene(dom.raceCanvases[algoId], "ai", state.raceTracks[algoId], algoId);
      }
    } else {
      drawScene(dom.canvas, state.mode, state.singleTrack, state.activeAlgoId);
    }
  }

  // 迷宮在畫布上的位置；繪圖與手指座標換算共用同一份計算，縮放後才不會點歪
  function getLayout(width, view) {
    const n = state.size;
    const padding = Math.max(4, Math.floor(width * 0.02));
    const cell = ((width - padding * 2) / n) * view.scale;
    const board = cell * n;
    const place = (center) => {
      const min = width - padding - board;
      return Math.min(padding, Math.max(min, width / 2 - center * cell));
    };
    return { padding, cell, ox: place(view.cx), oy: place(view.cy) };
  }

  function drawScene(canvasEl, renderMode, track, algoId) {
    const c = canvasEl.getContext("2d");
    const width = canvasEl._lastSide;
    if (!width) return;
    const n = state.size;
    const { padding, cell, ox, oy } = getLayout(width, canvasEl === dom.canvas ? state.view : FULL_VIEW);

    c.fillStyle = "#080c14";
    c.fillRect(0, 0, width, width);
    c.save();
    c.translate(ox - padding, oy - padding);
    c.fillStyle = "#0b111d";
    c.fillRect(padding, padding, cell * n, cell * n);

    drawTerrainCells(c, padding, cell, n);
    if (renderMode === "ai" && track) drawAiOverlay(c, padding, cell, track, algoId);
    drawTerminalCell(c, padding, cell, state.start.r, state.start.c, "#38bdf8", "起");
    drawTerminalCell(c, padding, cell, state.goal.r, state.goal.c, "#34d399", "終");
    drawWalls(c, padding, cell, n);
    // 玩家畫在最上層，小格子裡也不會被牆線或起點蓋住
    if (renderMode === "manual") drawManualOverlay(c, padding, cell);
    c.restore();
  }

  function drawTerrainCells(c, padding, cellSize, n) {
    for (let r = 0; r < n; r++) {
      for (let col = 0; col < n; col++) {
        const type = state.grid[r][col].type;
        if (type === "normal") continue;

        const x = padding + col * cellSize;
        const y = padding + r * cellSize;

        if (type === "wall") {
          c.fillStyle = "#475569";
          c.fillRect(x + 0.5, y + 0.5, cellSize - 1, cellSize - 1);
          if (cellSize >= 12) {
            c.save();
            c.strokeStyle = "rgba(15, 23, 42, 0.55)";
            c.lineWidth = Math.max(1, cellSize * 0.08);
            c.beginPath();
            const pad = 2;
            const half = cellSize * 0.5;
            c.moveTo(x + pad, y + half);
            c.lineTo(x + half, y + pad);
            c.moveTo(x + pad, y + cellSize - pad);
            c.lineTo(x + cellSize - pad, y + pad);
            c.moveTo(x + half, y + cellSize - pad);
            c.lineTo(x + cellSize - pad, y + half);
            c.stroke();
            c.restore();
          }
          c.strokeStyle = "#94a3b8";
          c.lineWidth = 1.1;
          c.strokeRect(x + 1, y + 1, cellSize - 2, cellSize - 2);
        } else if (TERRAIN_META[type] && TERRAIN_META[type].badge) {
          const meta = TERRAIN_META[type];
          c.fillStyle = meta.fill;
          c.fillRect(x + 0.5, y + 0.5, cellSize - 1, cellSize - 1);
          c.strokeStyle = meta.border;
          c.lineWidth = 0.7;
          c.strokeRect(x + 0.8, y + 0.8, cellSize - 1.6, cellSize - 1.6);
          if (cellSize >= 14) {
            c.fillStyle = meta.text;
            c.font = `700 ${Math.max(8, Math.floor(cellSize * 0.34))}px sans-serif`;
            c.textAlign = "center";
            c.textBaseline = "middle";
            c.fillText(meta.badge, x + cellSize / 2, y + cellSize / 2);
          }
        }
      }
    }
  }

  function drawTerminalCell(c, padding, cellSize, r, col, color, label) {
    const x = padding + col * cellSize;
    const y = padding + r * cellSize;
    const inset = Math.max(1.2, cellSize * 0.12);

    c.save();
    c.fillStyle = color;
    // 格子太小放不下文字時改用實心色塊，手機上才看得清楚
    c.globalAlpha = cellSize >= 22 ? 0.28 : 0.95;
    c.fillRect(x + inset, y + inset, cellSize - inset * 2, cellSize - inset * 2);

    c.globalAlpha = 1;
    c.strokeStyle = color;
    c.lineWidth = Math.max(1, cellSize * 0.06);
    c.strokeRect(x + inset, y + inset, cellSize - inset * 2, cellSize - inset * 2);

    if (cellSize >= 22) {
      c.fillStyle = "#f8fafc";
      c.font = `700 ${Math.floor(cellSize * 0.42)}px "Noto Sans TC", sans-serif`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(label, x + cellSize / 2, y + cellSize / 2 + 0.5);
    }
    c.restore();
  }

  function drawAiOverlay(c, padding, cellSize, track, algoId) {
    const theme = ALGO_META[algoId] || ALGO_META.astar;
    const inset = Math.max(0.6, cellSize * 0.08);

    if (track.exploredCells.length > 0) {
      c.save();
      c.fillStyle = theme.exploredFill;
      for (const cell of track.exploredCells) {
        c.fillRect(
          padding + cell.c * cellSize + inset,
          padding + cell.r * cellSize + inset,
          cellSize - inset * 2,
          cellSize - inset * 2
        );
      }
      c.restore();
    }

    if (track.frontierSet.size > 0) {
      c.save();
      c.fillStyle = theme.frontierFill;
      const fInset = Math.max(1, cellSize * 0.2);
      for (const key of track.frontierSet) {
        const [rStr, cStr] = key.split(",");
        c.fillRect(
          padding + Number(cStr) * cellSize + fInset,
          padding + Number(rStr) * cellSize + fInset,
          cellSize - fInset * 2,
          cellSize - fInset * 2
        );
      }
      c.restore();
    }

    if (track.currentHeadKey && state.animStatus !== "finished") {
      const [rStr, cStr] = track.currentHeadKey.split(",");
      const cx = padding + (Number(cStr) + 0.5) * cellSize;
      const cy = padding + (Number(rStr) + 0.5) * cellSize;
      c.save();
      c.fillStyle = theme.headColor;
      c.beginPath();
      c.arc(cx, cy, Math.max(2, cellSize * 0.28), 0, Math.PI * 2);
      c.fill();
      c.restore();
    }

    if (track.result.found && track.pathCursor > 0) {
      drawPathRibbon(
        c,
        padding,
        cellSize,
        track.result.path,
        Math.min(track.pathCursor, track.result.path.length),
        theme.pathColor,
        theme.pathGlow
      );
    }
  }

  function drawManualOverlay(c, padding, cellSize) {
    const m = state.manual;

    c.save();
    c.fillStyle = "rgba(251, 191, 36, 0.14)";
    const inset = Math.max(1, cellSize * 0.12);
    for (const key of m.visitedSet) {
      const [rStr, cStr] = key.split(",");
      c.fillRect(
        padding + Number(cStr) * cellSize + inset,
        padding + Number(rStr) * cellSize + inset,
        cellSize - inset * 2,
        cellSize - inset * 2
      );
    }
    c.restore();

    if (m.trail.length > 1) {
      drawPathRibbon(c, padding, cellSize, m.trail, m.trail.length, "#fbbf24", "rgba(251, 191, 36, 0.45)", 0.72);
    }

    // Draw optimal AI path ON TOP as a high-contrast dashed neon-pink line so overlapping paths stay distinct
    if (m.showOptimal && m.optimalResult && m.optimalResult.found) {
      drawPathRibbon(
        c,
        padding,
        cellSize,
        m.optimalResult.path,
        m.optimalResult.path.length,
        "#f472b6",
        "rgba(244, 114, 182, 0.8)",
        1,
        { dashed: true, widthScale: 0.56 }
      );
    }

    const px = padding + (m.c + 0.5) * cellSize;
    const py = padding + (m.r + 0.5) * cellSize;
    const radius = Math.max(3.5, cellSize * 0.3);

    c.save();
    const isBumping = m.bumpAlpha > 0.02;
    const orbColor = isBumping ? "#fb7185" : "#fbbf24";
    c.fillStyle = orbColor;
    c.shadowColor = orbColor;
    c.shadowBlur = isBumping ? 14 : 10;
    c.beginPath();
    c.arc(px, py, radius, 0, Math.PI * 2);
    c.fill();

    c.fillStyle = "#fffbeb";
    c.shadowBlur = 0;
    c.beginPath();
    c.arc(px, py, radius * 0.4, 0, Math.PI * 2);
    c.fill();
    c.restore();
  }

  function drawPathRibbon(c, padding, cellSize, path, count, color, glowColor, alpha = 1, options = {}) {
    if (count < 1) return;
    c.save();
    c.globalAlpha = alpha;
    c.strokeStyle = color;
    c.shadowColor = glowColor;
    c.shadowBlur = Math.max(4, cellSize * 0.28);
    c.lineWidth = Math.max(2, cellSize * 0.25 * (options.widthScale || 1));
    c.lineCap = "round";
    c.lineJoin = "round";
    if (options.dashed) {
      c.setLineDash([Math.max(4, cellSize * 0.36), Math.max(3, cellSize * 0.26)]);
    }

    c.beginPath();
    for (let i = 0; i < count; i++) {
      const pt = path[i];
      const x = padding + (pt.c + 0.5) * cellSize;
      const y = padding + (pt.r + 0.5) * cellSize;
      if (i === 0) c.moveTo(x, y);
      else c.lineTo(x, y);
    }
    c.stroke();
    c.restore();
  }

  function drawWalls(c, padding, cellSize, n) {
    c.save();
    c.strokeStyle = "rgba(226, 232, 240, 0.92)";
    c.lineWidth = Math.min(3.4, Math.max(0.8, cellSize * 0.09));
    c.lineCap = "square";

    c.beginPath();
    for (let r = 0; r < n; r++) {
      for (let col = 0; col < n; col++) {
        const w = state.grid[r][col].walls;
        const x1 = padding + col * cellSize;
        const y1 = padding + r * cellSize;
        const x2 = x1 + cellSize;
        const y2 = y1 + cellSize;

        if (w.top) {
          c.moveTo(x1, y1);
          c.lineTo(x2, y1);
        }
        if (w.left) {
          c.moveTo(x1, y1);
          c.lineTo(x1, y2);
        }
        if (r === n - 1 && w.bottom) {
          c.moveTo(x1, y2);
          c.lineTo(x2, y2);
        }
        if (col === n - 1 && w.right) {
          c.moveTo(x2, y1);
          c.lineTo(x2, y2);
        }
      }
    }
    c.stroke();

    c.strokeStyle = "rgba(56, 189, 248, 0.85)";
    c.lineWidth += 0.8;
    c.strokeRect(padding, padding, n * cellSize, n * cellSize);
    c.restore();
  }

  // =========================================================================
  // Feedback: status, insight, toast, bottom sheets
  // =========================================================================
  function setStatus(text, visualState = "idle") {
    dom.statusText.textContent = text;
    dom.statusPill.classList.toggle("running", visualState === "running");
    dom.statusPill.classList.toggle("paused", visualState === "paused");
  }

  function setInsight(text) {
    dom.insightText.textContent = text;
  }

  let toastTimer = null;
  function toast(text, withUndo = false) {
    dom.toastText.textContent = text;
    dom.toastAction.classList.toggle("hidden", !withUndo);
    dom.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, withUndo ? 5000 : 2800);
  }

  function hideToast() {
    clearTimeout(toastTimer);
    dom.toast.classList.remove("show");
  }

  function setButton(btn, icon, label) {
    btn.querySelector("use").setAttribute("href", `#i-${icon}`);
    btn.querySelector("span").textContent = label;
  }

  function setPressed(btns, isActive) {
    btns.forEach((b) => {
      const on = isActive(b);
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }

  let openSheetEl = null;
  let sheetReturnFocus = null;
  function openSheet(id) {
    const el = $(id);
    if (openSheetEl === el) return;
    closeSheet(false);
    hideToast();
    sheetReturnFocus = document.activeElement;
    openSheetEl = el;
    el.setAttribute("role", "dialog");
    el.setAttribute("aria-modal", "true");
    el.classList.add("open");
    dom.backdrop.classList.add("show");
    el.scrollTop = 0;
    const closeBtn = el.querySelector("[data-close-sheet]");
    if (closeBtn) closeBtn.focus({ preventScroll: true });
  }

  function closeSheet(restoreFocus = true) {
    if (!openSheetEl) return;
    openSheetEl.classList.remove("open");
    openSheetEl.style.transform = "";
    openSheetEl.removeAttribute("role");
    openSheetEl.removeAttribute("aria-modal");
    openSheetEl = null;
    dom.backdrop.classList.remove("show");
    if (restoreFocus && sheetReturnFocus && sheetReturnFocus.isConnected) {
      sheetReturnFocus.focus({ preventScroll: true });
    }
  }

  function bindSheets() {
    document.querySelectorAll("[data-open-sheet]").forEach((b) => {
      b.addEventListener("click", () => openSheet(b.dataset.openSheet));
    });
    document.querySelectorAll("[data-close-sheet]").forEach((b) => b.addEventListener("click", () => closeSheet()));
    dom.backdrop.addEventListener("click", () => closeSheet());
    compactMq.addEventListener("change", () => {
      closeSheet(false);
      setEditing(false);
    });

    window.addEventListener("keydown", (e) => {
      if (!openSheetEl) return;
      if (e.key === "Escape") {
        e.preventDefault();
        closeSheet();
      } else if (e.key === "Tab") {
        const items = [...openSheetEl.querySelectorAll("button, input, a[href]")].filter(
          (x) => !x.disabled && x.offsetParent !== null
        );
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    });

    // 從標題列往下拉可以收起面板
    document.querySelectorAll(".sheet > .card-header").forEach((header) => {
      const sheet = header.parentElement;
      let startY = null;
      header.addEventListener("pointerdown", (e) => {
        if (openSheetEl !== sheet || !compactMq.matches || e.target.closest("button")) return;
        startY = e.clientY;
        header.setPointerCapture(e.pointerId);
        sheet.classList.add("dragging");
      });
      header.addEventListener("pointermove", (e) => {
        if (startY !== null) sheet.style.transform = `translateY(${Math.max(0, e.clientY - startY)}px)`;
      });
      const end = (e) => {
        if (startY === null) return;
        const dy = e.clientY - startY;
        startY = null;
        sheet.classList.remove("dragging");
        if (e.type === "pointerup" && dy > 70) closeSheet();
        else sheet.style.transform = "";
      };
      header.addEventListener("pointerup", end);
      header.addEventListener("pointercancel", end);
      blockNativeGesture(header);
    });
  }

  // =========================================================================
  // Zoom & Pan
  // =========================================================================
  function clampView() {
    const v = state.view;
    v.scale = Math.min(MAX_ZOOM, Math.max(1, v.scale));
    const half = state.size / (2 * v.scale);
    v.cx = Math.min(state.size - half, Math.max(half, v.cx));
    v.cy = Math.min(state.size - half, Math.max(half, v.cy));
  }

  function updateZoomButton() {
    const zoomed = state.view.scale > 1.01;
    dom.zoomBtn.setAttribute("aria-pressed", String(zoomed));
    dom.zoomBtn.setAttribute("aria-label", zoomed ? "顯示整張迷宮" : "放大迷宮");
    dom.zoomLabel.textContent = zoomed ? "全圖" : "放大";
  }

  function resetView() {
    state.view.scale = 1;
    clampView();
    updateZoomButton();
  }

  function toggleZoom() {
    const v = state.view;
    if (v.scale > 1.01) {
      resetView();
    } else {
      const cell = (dom.canvas._lastSide || 360) / state.size;
      v.scale = Math.min(MAX_ZOOM, Math.max(1.8, 34 / cell));
      const focus = state.mode === "manual" ? state.manual : state.start;
      v.cx = focus.c + 0.5;
      v.cy = focus.r + 0.5;
      clampView();
      updateZoomButton();
    }
    renderCurrentView();
  }

  // 放大後鏡頭平順跟著玩家走
  let followRaf = null;
  function followPlayer() {
    if (state.view.scale <= 1.01 || followRaf !== null) return;
    const tick = () => {
      followRaf = null;
      if (state.mode !== "manual" || state.view.scale <= 1.01) return;
      const v = state.view;
      const px = v.cx;
      const py = v.cy;
      v.cx += (state.manual.c + 0.5 - v.cx) * 0.22;
      v.cy += (state.manual.r + 0.5 - v.cy) * 0.22;
      clampView();
      renderCurrentView();
      if (Math.abs(v.cx - px) + Math.abs(v.cy - py) > 0.004) followRaf = requestAnimationFrame(tick);
    };
    followRaf = requestAnimationFrame(tick);
  }

  // =========================================================================
  // View Switching & Playback Engine
  // =========================================================================
  function getStepsPerSecond(speedVal) {
    return 2.5 * Math.pow(1.0715, speedVal);
  }

  function stopLoop() {
    if (state.rafId !== null) {
      cancelAnimationFrame(state.rafId);
      state.rafId = null;
    }
  }

  function setArenaView(viewMode) {
    const changed = state.viewMode !== viewMode;
    state.viewMode = viewMode;
    const isRace = isRaceView();
    dom.appShell.classList.toggle("race-theatre", isRace);
    dom.canvasWrapper.classList.toggle("hidden", isRace);
    dom.raceGrid.classList.toggle("hidden", !isRace);
    dom.raceViewSwitch.classList.toggle("hidden", !isRace);
    if (changed) resizeAllCanvases();
  }

  function resetAiState(keepLeaderboard = true) {
    stopLoop();
    state.animStatus = "idle";
    state.isRacing = false;
    state.activeResult = null;
    state.singleTrack = null;
    state.raceTracks = null;
    state.activeAlgoId = state.selectedAlgo;
    state.stepAccumulator = 0;

    if (state.mode === "ai") setArenaView("single");

    if (!keepLeaderboard) {
      state.raceResults = [];
      state.selectedLeaderboardAlgo = null;
      renderLeaderboard();
      dom.raceStatusBadge.textContent = "尚未競賽";
      dom.raceStatusBadge.className = "badge";
    }

    updatePlaybackButtons();
    updateAiHud();
    if (state.mode === "ai") {
      setStatus("準備好了", "idle");
      setInsight("按「開始」看它怎麼找路，或按「競速」比較三種演算法。起點、終點可以直接拖曳。");
    }
    renderCurrentView();
  }

  function updatePlaybackButtons() {
    const s = state.animStatus;
    if (state.isRacing) dom.raceMainBtn.textContent = s === "paused" ? "繼續" : "暫停";
    else dom.raceMainBtn.textContent = "再跑一次";
    dom.raceSkipBarBtn.classList.toggle("hidden", !state.isRacing);

    if (s === "running") setButton(dom.startBtn, "pause", "暫停");
    else if (s === "paused") setButton(dom.startBtn, "play", "繼續");
    else if (s === "finished") setButton(dom.startBtn, "play", "重播");
    else setButton(dom.startBtn, "play", "開始");
    dom.resetBtn.disabled = s === "idle";
  }

  function updateAiHud() {
    const meta = ALGO_META[state.activeAlgoId] || ALGO_META[state.selectedAlgo];
    dom.hudAlgo.textContent = meta.fullName;

    if (!state.activeResult || !state.singleTrack) {
      dom.hudExplored.textContent = "0 格";
      dom.hudPath.textContent = "--";
      dom.hudTime.textContent = "-- ms";
      return;
    }

    dom.hudExplored.textContent = `${state.singleTrack.exploredCells.length} 格`;
    dom.hudTime.textContent = formatMs(state.activeResult.elapsedMs);
    if (state.animStatus === "finished") {
      dom.hudPath.textContent = state.activeResult.found
        ? `${state.activeResult.pathLength} / ${state.activeResult.totalCost}`
        : "走不到";
    } else {
      dom.hudPath.textContent = "搜尋中…";
    }
  }

  function updateSingleInsight() {
    const track = state.singleTrack;
    if (!track || !track.lastStepInfo) return;
    const info = track.lastStepInfo;
    if (track.exploredCursor >= track.result.steps.length && track.result.found) {
      setInsight("找到終點了，正在把走過的路連回起點。");
    } else if (track.algo === "bfs") {
      setInsight(`還有 ${info.dsCount} 格排隊等檢查。先發現的先看，所以像水波一樣一圈圈往外擴。`);
    } else if (track.algo === "dfs") {
      setInsight(`還有 ${info.dsCount} 個岔路沒走。先沿著這條路走到底，碰壁再回頭。`);
    } else {
      setInsight(`已走成本 ${info.g} + 估計剩餘 ${info.h} = ${info.f}，是 ${info.dsCount + 1} 個候選格裡最小的，先走它。`);
    }
  }

  function prepareSingleTrack() {
    stopLoop();
    state.isRacing = false;
    setArenaView("single");
    state.activeAlgoId = state.selectedAlgo;
    state.activeResult = executeAlgorithmTimed(state.selectedAlgo);
    state.singleTrack = createTrack(state.activeResult, false);
    state.stepAccumulator = 0;
  }

  function handleMainButton() {
    if (state.animStatus === "running" || state.animStatus === "paused") {
      togglePauseAnimation();
      return;
    }
    prepareSingleTrack();
    state.animStatus = "running";
    state.lastFrameTime = performance.now();
    updatePlaybackButtons();
    updateAiHud();
    setStatus(`正在執行：${ALGO_META[state.selectedAlgo].fullName}`, "running");
    state.rafId = requestAnimationFrame(tickSingleAnimation);
  }

  function stepOnce() {
    if (state.animStatus === "idle" || state.animStatus === "finished") prepareSingleTrack();
    stopLoop();
    state.animStatus = "paused";
    const done = advanceTrack(state.singleTrack, 1);
    updateSingleInsight();
    if (done) {
      finishSingleRun();
      return;
    }
    updatePlaybackButtons();
    updateAiHud();
    setStatus(`單步觀察：第 ${state.singleTrack.exploredCursor} 格`, "paused");
    renderCurrentView();
  }

  function startRace() {
    stopLoop();
    setEditing(false);
    state.isRacing = true;
    state.raceResults = [];
    state.selectedLeaderboardAlgo = null;
    state.raceTracks = {};
    for (const id of ALGO_IDS) state.raceTracks[id] = createTrack(executeAlgorithmTimed(id), false);
    state.stepAccumulator = 0;
    state.animStatus = "running";
    state.lastFrameTime = performance.now();

    setArenaView("race");
    resizeAllCanvases();
    renderLeaderboard();
    updateRaceMiniCards();
    dom.raceStatusBadge.textContent = "競速中";
    dom.raceStatusBadge.className = "badge badge-cyan";
    setStatus("三種演算法同時開跑！", "running");
    setInsight("注意顏色範圍：BFS 一圈圈擴散、DFS 一路鑽到底、A* 會往終點的方向靠。");
    updatePlaybackButtons();
    state.rafId = requestAnimationFrame(tickRaceAnimation);
  }

  function isTrackDone(t) {
    return t.exploredCursor >= t.result.steps.length && (!t.result.found || t.pathCursor >= t.result.path.length);
  }

  function updateRaceMiniCards() {
    if (!state.raceTracks) return;
    for (const id of ALGO_IDS) {
      const t = state.raceTracks[id];
      const done = isTrackDone(t);
      const statEl = dom.raceStats[id];
      statEl.classList.toggle("done", done);
      statEl.textContent = done ? (t.result.found ? "抵達" : "走不到") : "探索中";
      dom.raceFoots[id].textContent =
        done && t.result.found
          ? `探索 ${t.result.exploredCount} 格・成本 ${t.result.totalCost}`
          : `探索 ${t.exploredCells.length} 格`;
    }

    // 名次板：先到的依總成本排序，還在找的排後面
    const sorted = getSortedRaceResults().map((r) => r.algo);
    const order = [...sorted, ...ALGO_IDS.filter((id) => !sorted.includes(id))];
    const rows = order
      .map((id, i) => {
        const t = state.raceTracks[id];
        const done = sorted.includes(id);
        const label = !done ? "探索中" : t.result.found ? `成本 ${t.result.totalCost}` : "走不到";
        return `<li><span class="rank-pill ${done && t.result.found ? `rank-${i + 1}` : ""}">${done ? i + 1 : "–"}</span><span class="algo-dot ${ALGO_META[id].dotClass}"></span><b>${id === "astar" ? "A*" : id.toUpperCase()}</b><span class="board-val">${label}</span></li>`;
      })
      .join("");
    dom.raceBoard.innerHTML = `<p>名次（成本低者勝）</p><ol>${rows}</ol>${
      state.isRacing ? "" : '<button type="button" class="btn btn-ghost btn-sm" data-full-rank>完整數據</button>'
    }`;
  }

  function frameSteps(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - state.lastFrameTime) / 1000));
    state.lastFrameTime = now;
    state.stepAccumulator += getStepsPerSecond(state.speed) * dt;
    const steps = Math.floor(state.stepAccumulator);
    state.stepAccumulator -= steps;
    return steps;
  }

  function tickSingleAnimation(now) {
    if (state.animStatus !== "running" || !state.singleTrack) return;
    const steps = frameSteps(now);
    if (steps > 0) {
      const done = advanceTrack(state.singleTrack, steps);
      updateSingleInsight();
      updateAiHud();
      if (done) {
        finishSingleRun();
        return;
      }
      renderCurrentView();
    }
    state.rafId = requestAnimationFrame(tickSingleAnimation);
  }

  function describeResult(res) {
    if (!res.found) return "被牆完全擋住了，走不到終點。用「擦除」打開一條路再試一次。";
    return `${ALGO_META[res.algo].name}：探索 ${res.exploredCount} 格，找到 ${res.pathLength} 步的路，總成本 ${res.totalCost}。`;
  }

  function finishSingleRun() {
    const res = state.activeResult;
    stopLoop();
    state.animStatus = "finished";
    upsertSingleResultIntoLeaderboard(res);
    state.selectedLeaderboardAlgo = res.algo;
    renderLeaderboard();
    updatePlaybackButtons();
    updateAiHud();
    renderCurrentView();
    setStatus(res.found ? `完成：${ALGO_META[res.algo].name}` : "走不到終點", "idle");
    setInsight(describeResult(res));
  }

  function tickRaceAnimation(now) {
    if (state.animStatus !== "running" || !state.raceTracks) return;
    const steps = frameSteps(now);
    if (steps > 0) {
      const prevCount = state.raceResults.length;
      let allDone = true;
      for (const id of ALGO_IDS) {
        const track = state.raceTracks[id];
        if (advanceTrack(track, steps)) upsertSingleResultIntoLeaderboard(track.result);
        else allDone = false;
      }
      if (allDone) {
        finishRaceRun();
        return;
      }
      updateRaceMiniCards();
      if (state.raceResults.length !== prevCount) renderLeaderboard();
      renderCurrentView();
    }
    state.rafId = requestAnimationFrame(tickRaceAnimation);
  }

  function skipRaceAnimation() {
    if (!state.isRacing || !state.raceTracks) return;
    for (const id of ALGO_IDS) {
      const res = state.raceTracks[id].result;
      state.raceTracks[id] = createTrack(res, true);
      upsertSingleResultIntoLeaderboard(res);
    }
    finishRaceRun();
  }

  function finishRaceRun() {
    stopLoop();
    state.isRacing = false;
    state.animStatus = "finished";
    updateRaceMiniCards();
    renderLeaderboard();
    updatePlaybackButtons();
    renderCurrentView();
    dom.raceStatusBadge.textContent = "競速完成";
    dom.raceStatusBadge.className = "badge badge-emerald";

    const winner = getSortedRaceResults()[0];
    if (!winner || !winner.found) {
      setStatus("起點與終點之間沒有路", "idle");
      setInsight("被牆完全擋住了。返回後用「擦除」打開一條路再試一次。");
      return;
    }
    const bfs = state.raceResults.find((r) => r.algo === "bfs");
    const astar = state.raceResults.find((r) => r.algo === "astar");
    const diff = bfs.exploredCount - astar.exploredCount;
    const explored =
      diff > 0 ? `還少探索 ${diff} 格` : diff < 0 ? `代價是多探索 ${-diff} 格` : "探索的格數一樣多";
    setStatus(`競速完成，第一名：${ALGO_META[winner.algo].name}`, "idle");
    setInsight(
      astar.totalCost < bfs.totalCost
        ? `A* 繞開高成本地形，成本 ${astar.totalCost}，比 BFS 的 ${bfs.totalCost} 省；${explored}。點小圖可放大。`
        : `A* 和 BFS 成本都是 ${astar.totalCost}；A* ${explored.replace("還", "").replace("代價是", "")}。點小圖可放大。`
    );
  }

  function togglePauseAnimation() {
    if (state.animStatus === "running") {
      stopLoop();
      state.animStatus = "paused";
      setStatus("已暫停", "paused");
      updatePlaybackButtons();
    } else if (state.animStatus === "paused") {
      state.animStatus = "running";
      state.lastFrameTime = performance.now();
      updatePlaybackButtons();
      setStatus("繼續執行", "running");
      state.rafId = requestAnimationFrame(state.isRacing ? tickRaceAnimation : tickSingleAnimation);
    }
  }

  function selectAlgo(algoId) {
    state.selectedAlgo = algoId;
    setPressed(dom.algoBtns, (b) => b.dataset.algo === algoId);
  }

  function inspectAlgorithmOnSingleCanvas(algoId) {
    if (state.isRacing || state.animStatus === "running") return;
    const target = state.raceResults.find((r) => r.algo === algoId);
    if (!target) return;
    closeSheet(false);
    state.selectedLeaderboardAlgo = algoId;
    selectAlgo(algoId);
    state.activeAlgoId = algoId;
    state.activeResult = target;
    state.singleTrack = createTrack(target, true);
    state.animStatus = "finished";
    setArenaView("single");
    renderLeaderboard();
    updatePlaybackButtons();
    updateAiHud();
    renderCurrentView();
    setStatus(`大圖檢視：${ALGO_META[algoId].fullName}`, "idle");
    setInsight(describeResult(target));
  }

  // =========================================================================
  // Leaderboard
  // =========================================================================
  function upsertSingleResultIntoLeaderboard(result) {
    const idx = state.raceResults.findIndex((r) => r.algo === result.algo);
    if (idx >= 0) state.raceResults[idx] = result;
    else state.raceResults.push(result);
  }

  function getSortedRaceResults() {
    return [...state.raceResults].sort((a, b) => {
      if (a.found !== b.found) return a.found ? -1 : 1;
      if (a.totalCost !== b.totalCost) return a.totalCost - b.totalCost;
      if (a.pathLength !== b.pathLength) return a.pathLength - b.pathLength;
      if (a.exploredCount !== b.exploredCount) return a.exploredCount - b.exploredCount;
      return a.elapsedMs - b.elapsedMs;
    });
  }

  function renderLeaderboard() {
    const results = getSortedRaceResults();
    if (results.length === 0) {
      dom.leaderboardBody.innerHTML =
        '<tr class="empty-row"><td colspan="6">還沒有成績。按「競速」一次比完三種，或先跑其中一種。</td></tr>';
      return;
    }
    dom.leaderboardBody.innerHTML = results
      .map((res, idx) => {
        const meta = ALGO_META[res.algo];
        const selected = state.selectedLeaderboardAlgo === res.algo ? "selected-row" : "";
        return `
          <tr class="result-row ${selected}" data-algo="${res.algo}">
            <td><span class="rank-pill ${res.found ? `rank-${idx + 1}` : ""}">${idx + 1}</span></td>
            <td><button type="button" class="algo-cell row-btn"><span class="algo-dot ${meta.dotClass}"></span>${meta.name}</button></td>
            <td data-label="探索">${res.exploredCount} 格</td>
            <td data-label="步數">${res.found ? `${res.pathLength} 步` : "走不到"}</td>
            <td data-label="總成本">${res.found ? res.totalCost : "--"}</td>
            <td data-label="運算">${formatMs(res.elapsedMs)}</td>
          </tr>`;
      })
      .join("");
  }

  // =========================================================================
  // Undo
  // =========================================================================
  function takeSnapshot() {
    return {
      size: state.size,
      seed: state.seed,
      preset: state.preset,
      hasCustomEdits: state.hasCustomEdits,
      start: { ...state.start },
      goal: { ...state.goal },
      grid: state.grid.map((row) => row.map((cell) => ({ ...cell, walls: { ...cell.walls } })))
    };
  }

  function pushUndo(snapshot = takeSnapshot()) {
    state.undoStack.push(snapshot);
    if (state.undoStack.length > 30) state.undoStack.shift();
    dom.undoBtn.disabled = false;
  }

  function undo() {
    const snap = state.undoStack.pop();
    if (!snap) return;
    const sizeChanged = snap.size !== state.size;
    Object.assign(state, snap);
    dom.undoBtn.disabled = state.undoStack.length === 0;
    if (sizeChanged) resetView();
    updateLevelLabels();
    afterMazeChange();
    toast("已復原");
  }

  // =========================================================================
  // Terrain Editor
  // =========================================================================
  function afterMazeChange() {
    resetAiState(false);
    resetManualChallenge();
  }

  function setEndpoint(which, r, c) {
    const other = which === "start" ? state.goal : state.start;
    const self = state[which];
    if ((r === other.r && c === other.c) || (r === self.r && c === self.c)) return false;
    state.grid[r][c].type = "normal";
    state[which] = { r, c };
    return true;
  }

  // 只改資料、不重畫；一筆畫過很多格時最後再一起更新
  function paintCell(r, c) {
    const brush = state.brush;
    if (brush === "start" || brush === "goal") return setEndpoint(brush, r, c);
    if ((r === state.start.r && c === state.start.c) || (r === state.goal.r && c === state.goal.c)) return false;
    const cell = state.grid[r][c];
    if (brush !== "clear") {
      if (cell.type === brush) return false;
      cell.type = brush;
      return true;
    }
    let changed = cell.type !== "normal";
    cell.type = "normal";
    for (const dir of DIRS) {
      const next = state.grid[r + dir.dr] && state.grid[r + dir.dr][c + dir.dc];
      if (next && cell.walls[dir.key]) {
        cell.walls[dir.key] = false;
        next.walls[dir.opp] = false;
        changed = true;
      }
    }
    return changed;
  }

  // 手指移動很快時，補上兩個取樣點之間漏掉的格子
  function cellsBetween(a, b) {
    const cells = [];
    let { r, c } = a;
    while (r !== b.r || c !== b.c) {
      const dr = b.r - r;
      const dc = b.c - c;
      if (Math.abs(dr) >= Math.abs(dc)) r += Math.sign(dr);
      else c += Math.sign(dc);
      cells.push({ r, c });
    }
    return cells;
  }

  function paintCells(cells) {
    let changed = false;
    for (const { r, c } of cells) changed = paintCell(r, c) || changed;
    if (!changed) return false;
    if (state.brush !== "start" && state.brush !== "goal") state.hasCustomEdits = true;
    updateLevelLabels();
    afterMazeChange();
    return true;
  }

  function setBrush(brush) {
    state.brush = brush;
    setPressed(dom.brushBtns, (b) => b.dataset.brush === brush);
    dom.canvasWrapper.classList.toggle("editing", brush !== "none");
  }

  // 手機的編輯狀態：畫筆面板取代下方操作區
  function setEditing(on) {
    if (on && isRaceView()) resetAiState(true);
    dom.appShell.classList.toggle("editing", on);
    setBrush(on ? "wall" : "none");
    if (on) setInsight("選一種畫筆，直接用手指在迷宮上畫。兩指可以縮放。");
    else if (state.mode === "manual") setInsight(manualHint());
    resizeAllCanvases();
  }

  // =========================================================================
  // Manual Challenge
  // =========================================================================
  function levelKey() {
    return `${state.size}-${state.preset === "random" ? state.seed : state.preset}`;
  }

  function hasDefaultEndpoints() {
    const last = state.size - 1;
    return state.start.r === 0 && state.start.c === 0 && state.goal.r === last && state.goal.c === last;
  }

  function loadRecords() {
    try {
      return JSON.parse(localStorage.getItem(RECORD_KEY)) || {};
    } catch {
      return {};
    }
  }

  function saveRecord(cost, steps, sec) {
    if (state.hasCustomEdits || !hasDefaultEndpoints()) return false;
    const records = loadRecords();
    const key = levelKey();
    const prev = records[key];
    if (prev && (prev.cost < cost || (prev.cost === cost && prev.sec <= sec))) return false;
    delete records[key];
    records[key] = { cost, steps, sec: Number(sec.toFixed(2)) };
    const keys = Object.keys(records);
    if (keys.length > 200) delete records[keys[0]];
    try {
      localStorage.setItem(RECORD_KEY, JSON.stringify(records));
    } catch {
      return false; // 無痕模式等情況不能儲存，不影響遊玩
    }
    return Boolean(prev);
  }

  function renderBestRecord() {
    dom.bestRecordSize.textContent = state.hasCustomEdits || !hasDefaultEndpoints() ? "已編輯" : "這一關";
    const rec = !state.hasCustomEdits && hasDefaultEndpoints() ? loadRecords()[levelKey()] : null;
    dom.bestRecordText.textContent = rec
      ? `成本 ${rec.cost}・${rec.sec.toFixed(1)} 秒`
      : state.hasCustomEdits || !hasDefaultEndpoints()
        ? "不列入紀錄"
        : "尚無紀錄";
  }

  function manualHint() {
    return touchMq.matches
      ? "在迷宮上滑一下就會走到下一個岔路；滑出去後按住，會一直往前走。"
      : "用方向鍵或 WASD 移動，試著找出總成本最低的路。";
  }

  function resetManualChallenge() {
    if (state.mode === "manual") stopLoop();
    stopWalking();
    clearTimeout(resultTimer);
    Object.assign(state.manual, {
      r: state.start.r,
      c: state.start.c,
      steps: 0,
      cost: 0,
      trail: [{ ...state.start }],
      visitedSet: new Set([cellKey(state.start.r, state.start.c)]),
      started: false,
      startTime: 0,
      elapsedMs: 0,
      finished: false,
      bumpAlpha: 0,
      optimalResult: null,
      showOptimal: false
    });
    if (openSheetEl === dom.manualResultCard) closeSheet(false);
    dom.manualResultCard.classList.add("hidden");
    dom.toggleOptimalPathBtn.textContent = "看最佳路線";
    dom.manualOptimalHint.textContent = "抵達後揭曉";
    renderBestRecord();
    updateManualHud();
    if (state.mode === "manual") {
      setArenaView("single");
      setStatus("準備好了，移動第一步就開始計時", "idle");
      if (!dom.appShell.classList.contains("editing")) setInsight(manualHint());
      followPlayer();
    }
    renderCurrentView();
  }

  function updateManualHud() {
    const m = state.manual;
    dom.manualSteps.textContent = `${m.steps} / ${m.cost}`;
    dom.manualTimer.textContent = `${(m.elapsedMs / 1000).toFixed(1)} 秒`;
    dom.manualDist.textContent = `${Math.abs(state.goal.r - m.r) + Math.abs(state.goal.c - m.c)} 格`;
  }

  function tickManualLoop(now) {
    state.rafId = null;
    if (state.mode !== "manual") return;
    const m = state.manual;
    let again = false;
    if (m.started && !m.finished) {
      m.elapsedMs = Math.max(0, now - m.startTime);
      updateManualHud();
      again = true;
    }
    if (m.bumpAlpha > 0) {
      m.bumpAlpha = m.bumpAlpha > 0.02 ? m.bumpAlpha * 0.82 : 0;
      renderCurrentView();
      again = true;
    }
    if (again) state.rafId = requestAnimationFrame(tickManualLoop);
  }

  function ensureManualLoop() {
    if (state.rafId === null) state.rafId = requestAnimationFrame(tickManualLoop);
  }

  function movePlayer(dirKey, { quiet = false } = {}) {
    if (state.mode !== "manual") return false;
    const m = state.manual;
    if (m.finished) {
      if (!quiet) showResult();
      return false;
    }
    const dir = DIRS.find((d) => d.key === dirKey);
    if (!canPass(state.grid, state.size, m.r, m.c, dir)) {
      if (!quiet) {
        m.bumpAlpha = 1;
        if (navigator.vibrate) navigator.vibrate(12);
        renderCurrentView();
        ensureManualLoop();
      }
      return false;
    }

    if (!m.started) {
      m.started = true;
      m.startTime = performance.now();
      setStatus("挑戰計時中", "running");
      ensureManualLoop();
    }
    m.r += dir.dr;
    m.c += dir.dc;
    m.steps += 1;
    m.cost += getEnterCost(state.grid, m.r, m.c);
    m.trail.push({ r: m.r, c: m.c });
    m.visitedSet.add(cellKey(m.r, m.c));
    updateManualHud();
    renderCurrentView();
    followPlayer();
    if (m.r === state.goal.r && m.c === state.goal.c) completeManualChallenge();
    return true;
  }

  // 滑動：沿同一方向走到岔路、牆、地形變化或終點
  const walk = { dir: null, pending: null, timer: null };

  function stopWalking() {
    clearTimeout(walk.timer);
    walk.dir = walk.pending = walk.timer = null;
  }

  function passable(dirKey) {
    const m = state.manual;
    return canPass(state.grid, state.size, m.r, m.c, DIRS.find((d) => d.key === dirKey));
  }

  function shouldKeepWalking() {
    const m = state.manual;
    const dir = DIRS.find((d) => d.key === walk.dir);
    if (m.finished || !passable(walk.dir)) return false;
    if (DIRS.some((d) => d !== dir && d.key !== dir.opp && passable(d.key))) return false;
    return getEnterCost(state.grid, m.r + dir.dr, m.c + dir.dc) === getEnterCost(state.grid, m.r, m.c);
  }

  function walkStep() {
    if (walk.pending && passable(walk.pending)) {
      walk.dir = walk.pending;
      walk.pending = null;
    }
    const moved = movePlayer(walk.dir);
    if (moved && (shouldKeepWalking() || (walk.pending && passable(walk.pending)))) {
      walk.timer = setTimeout(walkStep, 32);
    } else {
      stopWalking();
    }
  }

  function walkTo(dirKey) {
    if (walk.dir && !passable(dirKey)) {
      walk.pending = dirKey; // 提早轉彎：先記住，走到能轉的地方再轉
      return;
    }
    stopWalking();
    walk.dir = dirKey;
    walkStep();
  }

  let resultTimer = null;
  function showResult() {
    dom.manualResultCard.classList.remove("hidden");
    if (compactMq.matches) openSheet("manualResultCard");
    else dom.manualResultCard.scrollIntoView({ block: "nearest" });
  }

  function completeManualChallenge() {
    const m = state.manual;
    m.finished = true;
    m.elapsedMs = performance.now() - m.startTime;
    stopLoop();

    const best = executeAlgorithmTimed("astar");
    m.optimalResult = best;
    const diff = m.cost - best.totalCost;
    const efficiency = Math.min(100, Math.floor((best.totalCost / m.cost) * 100));
    const sec = m.elapsedMs / 1000;
    const isNewRecord = saveRecord(m.cost, m.steps, sec);
    renderBestRecord();

    dom.manualOptimalHint.textContent = String(best.totalCost);
    dom.resPlayerSteps.textContent = `${m.steps} / ${m.cost}`;
    dom.resOptimalSteps.textContent = `${best.pathLength} / ${best.totalCost}`;
    dom.resPlayerTime.textContent = `${sec.toFixed(2)} 秒`;
    dom.resAiTime.textContent = formatMs(best.elapsedMs);
    dom.resEfficiency.textContent = `${efficiency}%`;
    dom.resEfficiencyBar.style.width = `${efficiency}%`;
    const grade = diff === 0 ? "你走的就是總成本最低的路線！" : `比最佳路線多花 ${diff} 點成本。`;
    dom.manualGradeText.textContent = isNewRecord ? `刷新這一關的紀錄！${grade}` : grade;
    if (navigator.vibrate) navigator.vibrate([30, 60, 30]);
    updateManualHud();
    setStatus("挑戰完成", "idle");
    setInsight(grade);
    renderCurrentView();
    resultTimer = setTimeout(showResult, compactMq.matches ? 450 : 0);
  }

  // =========================================================================
  // Modes, Levels & Sharing
  // =========================================================================
  function switchMode(newMode) {
    if (state.mode === newMode) return;
    resetAiState(true);
    stopLoop();
    stopWalking();
    closeSheet(false);
    state.mode = newMode;
    const isAi = newMode === "ai";
    dom.appShell.dataset.mode = newMode;
    dom.appShell.classList.remove("editing");
    setBrush("none");
    setPressed([dom.modeAiBtn, dom.modeManualBtn], (b) => b.dataset.mode === newMode);
    dom.aiHud.classList.toggle("hidden", !isAi);
    dom.manualHud.classList.toggle("hidden", isAi);
    dom.aiControlsPanel.classList.toggle("hidden", !isAi);
    dom.leaderboardPanel.classList.toggle("hidden", !isAi);
    dom.manualControlsPanel.classList.toggle("hidden", isAi);
    resetManualChallenge();
    if (isAi) resetAiState(true);
    resizeAllCanvases();
  }

  function levelName() {
    if (state.preset === "obstacles") return "散落障礙";
    if (state.preset === "swamp") return "泥沼捷徑";
    return state.seed === 0 ? "空白地圖" : `#${formatSeedCode(state.seed)}`;
  }

  function updateLevelLabels() {
    const edited = state.hasCustomEdits ? "（已改）" : "";
    dom.mazeMeta.textContent = `尺寸：${state.size} × ${state.size}`;
    dom.mazeSeedMeta.textContent = `關卡 ${levelName()}${edited}`;
    dom.levelChipCode.textContent = `${levelName()}${state.hasCustomEdits ? "＊" : ""}`;
    dom.levelChipSize.textContent = `${state.size}×${state.size}`;
    dom.seedInput.value =
      state.preset === "obstacles" ? "ISLAND" : state.preset === "swamp" ? "SWAMP" : formatSeedCode(state.seed);
    setPressed(dom.presetBtns, (b) => b.dataset.preset === state.preset);
    setPressed(dom.sizeBtns, (b) => Number(b.dataset.size) === state.size);
  }

  function buildMazeFromState({ preserveEndpoints = false } = {}) {
    if (state.preset === "obstacles") {
      state.size = 20;
      state.grid = generateObstaclesPreset();
    } else if (state.preset === "swamp") {
      state.size = 20;
      state.grid = generateSwampPreset();
    } else {
      state.grid = generateRandomMaze(state.size, state.seed);
    }
    state.hasCustomEdits = false;
    if (preserveEndpoints) {
      state.grid[state.start.r][state.start.c].type = "normal";
      state.grid[state.goal.r][state.goal.c].type = "normal";
    } else {
      state.start = { r: 0, c: 0 };
      state.goal = { r: state.size - 1, c: state.size - 1 };
      resetView();
    }
    updateLevelLabels();
    afterMazeChange();
    if (state.mode === "ai") {
      if (state.preset === "obstacles") {
        setInsight("看點：按「競速」，比比看 A* 和 BFS 誰需要探索的格子比較少。");
      } else if (state.preset === "swamp") {
        setInsight("看點：近路要踩過 6 格泥沼（每格成本 5）。按「競速」看誰會繞開。");
      } else if (state.seed === 0) {
        setInsight("這是空白地圖：自己畫牆、鋪地形，再看演算法怎麼走。");
      }
    }
  }

  function changeLevel(changes, message) {
    pushUndo();
    Object.assign(state, changes);
    closeSheet(false);
    buildMazeFromState();
    toast(message || `已換成 ${levelName()}（${state.size}×${state.size}）`, true);
  }

  function newRandomMaze() {
    changeLevel({ preset: "random", seed: randomSeed() });
  }

  function randomizeTerrain() {
    pushUndo();
    const table = [
      [0.1, "ice"],
      [0.19, "sand"],
      [0.25, "swamp"],
      [0.3, "water"]
    ];
    for (const row of state.grid) {
      for (const cell of row) {
        if (cell.type === "wall") continue;
        const isEnd =
          (cell.r === state.start.r && cell.c === state.start.c) || (cell.r === state.goal.r && cell.c === state.goal.c);
        const roll = Math.random();
        const hit = table.find(([p]) => roll < p);
        cell.type = isEnd || !hit ? "normal" : hit[1];
      }
    }
    state.hasCustomEdits = true;
    updateLevelLabels();
    afterMazeChange();
    toast("已隨機鋪上地形", true);
  }

  // 自訂地圖：每格一個字元（地形 3 bits＋右牆＋下牆）
  const MAP_CHARS = "0123456789abcdefghijklmnopqrstuv";
  const MAP_TYPES = ["normal", "wall", "ice", "sand", "swamp", "water"];

  function encodeMap() {
    return state.grid
      .flat()
      .map((x) => MAP_CHARS[MAP_TYPES.indexOf(x.type) | (x.walls.right ? 8 : 0) | (x.walls.bottom ? 16 : 0)])
      .join("");
  }

  function decodeMap(text, n) {
    if (!text || text.length !== n * n) return null;
    const grid = createEmptyGrid(n, true);
    for (let i = 0; i < text.length; i++) {
      const v = MAP_CHARS.indexOf(text[i]);
      const type = MAP_TYPES[v & 7];
      if (v < 0 || !type) return null;
      const r = Math.floor(i / n);
      const c = i % n;
      grid[r][c].type = type;
      if (v & 8) {
        grid[r][c].walls.right = true;
        if (c + 1 < n) grid[r][c + 1].walls.left = true;
      }
      if (v & 16) {
        grid[r][c].walls.bottom = true;
        if (r + 1 < n) grid[r + 1][c].walls.top = true;
      }
    }
    return grid;
  }

  function buildShareUrl() {
    const p = new URLSearchParams({ size: state.size, preset: state.preset, seed: state.seed });
    if (!hasDefaultEndpoints()) {
      p.set("s", `${state.start.r}.${state.start.c}`);
      p.set("g", `${state.goal.r}.${state.goal.c}`);
    }
    if (state.hasCustomEdits) p.set("map", encodeMap());
    return `${location.href.split("#")[0]}#${p}`;
  }

  async function shareLevel() {
    const url = buildShareUrl();
    try {
      history.replaceState(null, "", url);
    } catch {
      /* 某些內嵌環境不允許改網址，仍可複製 */
    }
    if (touchMq.matches && navigator.share) {
      try {
        await navigator.share({ title: "迷宮挑戰", text: `來走這張迷宮：${levelName()}`, url });
        return;
      } catch (err) {
        if (err && err.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      toast("已複製分享連結");
    } catch {
      toast("無法自動複製，請直接複製網址列的網址");
    }
  }

  function parsePoint(text, n) {
    const m = /^(\d+)\.(\d+)$/.exec(text || "");
    if (!m) return null;
    const r = Number(m[1]);
    const c = Number(m[2]);
    return r < n && c < n ? { r, c } : null;
  }

  function loadFromHash() {
    const params = new URLSearchParams(location.hash.slice(1));
    const size = Number(params.get("size"));
    const seed = parseSeedNumber(params.get("seed"));
    const preset = params.get("preset");
    if (!params.has("size") && !params.has("seed") && !params.has("preset")) return false;
    if ([10, 20, 40].includes(size)) state.size = size;
    state.preset = ["random", "obstacles", "swamp"].includes(preset) ? preset : "random";
    if (seed !== null) state.seed = seed;
    buildMazeFromState();

    const grid = decodeMap(params.get("map"), state.size);
    const start = parsePoint(params.get("s"), state.size);
    const goal = parsePoint(params.get("g"), state.size);
    if (grid) {
      state.grid = grid;
      state.hasCustomEdits = true;
    }
    if (start && goal && (start.r !== goal.r || start.c !== goal.c)) {
      state.start = start;
      state.goal = goal;
    }
    if (grid || start) {
      state.grid[state.start.r][state.start.c].type = "normal";
      state.grid[state.goal.r][state.goal.c].type = "normal";
      updateLevelLabels();
      afterMazeChange();
    }
    return true;
  }

  function loadSeedFromInput() {
    const val = dom.seedInput.value.trim().toUpperCase();
    if (val === "ISLAND") return changeLevel({ preset: "obstacles" });
    if (val === "SWAMP") return changeLevel({ preset: "swamp" });
    const seed = parseSeedNumber(val);
    if (seed === null) {
      toast("請輸入 0000～9999 的數字代碼");
      dom.seedInput.select();
      return undefined;
    }
    dom.seedInput.blur();
    return changeLevel({ preset: "random", seed });
  }

  function setSpeed(value) {
    const v = Number(value);
    state.speed = v;
    dom.speedSlider.value = dom.raceSpeedSlider.value = String(v);
    const label = v < 25 ? "慢速" : v >= 80 ? "極速" : v >= 60 ? "快速" : "標準";
    dom.speedValue.textContent = dom.raceSpeedBadge.textContent = label;
    dom.speedChips.forEach((b) => {
      b.textContent = label;
      b.setAttribute("aria-label", `速度：${label}，點一下切換`);
    });
  }

  // =========================================================================
  // Canvas Gestures: 滑動、畫地形、拖曳起終點、平移、兩指縮放
  // =========================================================================
  // 不讓瀏覽器把快速滑動當成慣性捲動，否則滑動後的第一次點按會被吃掉
  function blockNativeGesture(el) {
    const block = (e) => {
      if (e.cancelable && !e.target.closest("button")) e.preventDefault();
    };
    el.addEventListener("touchstart", block, { passive: false });
    el.addEventListener("touchmove", block, { passive: false });
  }

  function bindCanvasGestures() {
    const el = dom.canvas;
    const pointers = new Map();
    let gesture = null;

    const localPoint = (e) => {
      const rect = el.getBoundingClientRect();
      return { x: e.clientX - rect.left, y: e.clientY - rect.top };
    };

    const cellAt = (p, clamp = false) => {
      const { cell, ox, oy } = getLayout(el._lastSide, state.view);
      let r = Math.floor((p.y - oy) / cell);
      let c = Math.floor((p.x - ox) / cell);
      const max = state.size - 1;
      if (clamp) {
        r = Math.min(max, Math.max(0, r));
        c = Math.min(max, Math.max(0, c));
      }
      return r < 0 || c < 0 || r > max || c > max ? null : { r, c };
    };

    // 手指有寬度，點在起終點附近也算抓到
    const endpointNear = (p, isTouch) => {
      const { cell, ox, oy } = getLayout(el._lastSide, state.view);
      const reach = Math.max(cell * 0.6, isTouch ? 24 : 0);
      const dist = (q) => Math.hypot(ox + (q.c + 0.5) * cell - p.x, oy + (q.r + 0.5) * cell - p.y);
      const ds = dist(state.start);
      const dg = dist(state.goal);
      if (Math.min(ds, dg) > reach) return null;
      return ds <= dg ? "start" : "goal";
    };

    const updateLoupe = (p, cellPos) => {
      const { cell, ox, oy } = getLayout(el._lastSide, state.view);
      if (!gesture || !gesture.isTouch || cell >= 26 || !cellPos) {
        dom.loupe.classList.remove("show");
        return;
      }
      const c = dom.loupe.getContext("2d");
      const size = dom.loupe.width;
      const span = cell * 5;
      const k = el.width / el._lastSide;
      const cx = ox + (cellPos.c + 0.5) * cell;
      const cy = oy + (cellPos.r + 0.5) * cell;
      c.fillStyle = "#080c14";
      c.fillRect(0, 0, size, size);
      c.drawImage(el, (cx - span / 2) * k, (cy - span / 2) * k, span * k, span * k, 0, 0, size, size);
      c.strokeStyle = "#fff";
      c.lineWidth = 3;
      c.strokeRect(size * 0.4, size * 0.4, size * 0.2, size * 0.2);
      dom.loupe.classList.toggle("on-right", p.x < el._lastSide / 2);
      dom.loupe.classList.add("show");
    };

    const startPinch = () => {
      const [a, b] = [...pointers.values()];
      const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const { cell, ox, oy } = getLayout(el._lastSide, state.view);
      gesture = {
        type: "pinch",
        dist: Math.max(20, Math.hypot(a.x - b.x, a.y - b.y)),
        scale: state.view.scale,
        anchor: { c: (mid.x - ox) / cell, r: (mid.y - oy) / cell }
      };
    };

    const cancelGesture = () => {
      if (!gesture) return;
      if (gesture.type === "swipe") clearInterval(gesture.holdTimer);
      // 第二根手指放下代表想縮放，把第一根手指誤畫的取消
      if (gesture.changed) undoSilently();
      dom.loupe.classList.remove("show");
      gesture = null;
    };

    const undoSilently = () => {
      undo();
      hideToast();
    };

    el.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "mouse" && e.button !== 0) return;
      e.preventDefault();
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* 指標已離開 */
      }
      const p = localPoint(e);
      pointers.set(e.pointerId, p);
      if (pointers.size === 2) {
        cancelGesture();
        stopWalking();
        startPinch();
        return;
      }
      if (pointers.size > 2 || gesture) return;

      const isTouch = e.pointerType !== "mouse";
      const cell = cellAt(p);
      if (state.brush !== "none") {
        if (!cell) return;
        const snapshot = takeSnapshot();
        gesture = { type: "paint", isTouch, last: cell, changed: false, snapshot };
        applyPaint([cell]);
        updateLoupe(p, cell);
      } else if (state.mode === "manual") {
        gesture = { type: "swipe", anchor: p, dir: null, lastEmit: 0, holdTimer: null };
        gesture.holdTimer = setInterval(holdTick, 85);
      } else {
        const which = endpointNear(p, isTouch);
        if (which) {
          const live = state.animStatus === "finished" ? state.activeAlgoId : null;
          gesture = { type: "endpoint", isTouch, which, live, changed: false, snapshot: takeSnapshot() };
          updateLoupe(p, state[which]);
        } else if (state.view.scale > 1.01) {
          gesture = { type: "pan", last: p };
        }
      }
    });

    const applyPaint = (cells) => {
      if (!paintCells(cells)) return;
      if (!gesture.changed) {
        gesture.changed = true;
        pushUndo(gesture.snapshot);
      }
    };

    const holdTick = () => {
      if (!gesture || gesture.type !== "swipe" || !gesture.dir || walk.dir) return;
      if (performance.now() - gesture.lastEmit > 320) movePlayer(gesture.dir, { quiet: true });
    };

    el.addEventListener("pointermove", (e) => {
      if (!pointers.has(e.pointerId)) return;
      const p = localPoint(e);
      pointers.set(e.pointerId, p);
      if (!gesture) return;

      if (gesture.type === "pinch") {
        if (pointers.size < 2) return;
        const [a, b] = [...pointers.values()];
        const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
        const v = state.view;
        v.scale = Math.min(MAX_ZOOM, Math.max(1, (gesture.scale * Math.hypot(a.x - b.x, a.y - b.y)) / gesture.dist));
        const { cell } = getLayout(el._lastSide, v);
        v.cx = gesture.anchor.c + (el._lastSide / 2 - mid.x) / cell;
        v.cy = gesture.anchor.r + (el._lastSide / 2 - mid.y) / cell;
        clampView();
        updateZoomButton();
        renderCurrentView();
      } else if (gesture.type === "swipe") {
        const dx = p.x - gesture.anchor.x;
        const dy = p.y - gesture.anchor.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 18) return;
        const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : dy > 0 ? "bottom" : "top";
        gesture.anchor = p;
        if (dir === gesture.dir) return;
        gesture.dir = dir;
        gesture.lastEmit = performance.now();
        walkTo(dir);
      } else if (gesture.type === "paint") {
        const cell = cellAt(p, true);
        if (cell.r !== gesture.last.r || cell.c !== gesture.last.c) {
          const isPoint = state.brush === "start" || state.brush === "goal";
          applyPaint(isPoint ? [cell] : cellsBetween(gesture.last, cell));
          gesture.last = cell;
        }
        updateLoupe(p, cell);
      } else if (gesture.type === "endpoint") {
        const cell = cellAt(p, true);
        if (setEndpoint(gesture.which, cell.r, cell.c)) {
          if (!gesture.changed) {
            gesture.changed = true;
            pushUndo(gesture.snapshot);
          }
          afterMazeChange();
          // 已經有結果時，拖到哪就即時重算到哪
          if (gesture.live) {
            upsertSingleResultIntoLeaderboard(executeAlgorithmTimed(gesture.live));
            inspectAlgorithmOnSingleCanvas(gesture.live);
          }
        }
        updateLoupe(p, state[gesture.which]);
      } else if (gesture.type === "pan") {
        const { cell } = getLayout(el._lastSide, state.view);
        state.view.cx -= (p.x - gesture.last.x) / cell;
        state.view.cy -= (p.y - gesture.last.y) / cell;
        gesture.last = p;
        clampView();
        renderCurrentView();
      }
    });

    const end = (e) => {
      if (!pointers.delete(e.pointerId)) return;
      if (pointers.size > 0) return; // 等手指全部離開，避免縮放結束時誤觸
      if (gesture && gesture.type === "swipe") clearInterval(gesture.holdTimer);
      if (gesture && gesture.type === "pinch" && state.view.scale < 1.12) {
        resetView();
        renderCurrentView();
      }
      dom.loupe.classList.remove("show");
      gesture = null;
      if (state.mode === "manual") followPlayer();
    };
    el.addEventListener("pointerup", end);
    el.addEventListener("pointercancel", end);
    el.addEventListener("contextmenu", (e) => e.preventDefault());
    blockNativeGesture(el);

    el.addEventListener("mousemove", (e) => {
      if (gesture || state.brush !== "none") return;
      el.style.cursor = state.mode === "ai" && endpointNear(localPoint(e), false) ? "grab" : "";
    });
  }

  function bindDpad() {
    dom.dpadBtns.forEach((btn) => {
      let delay = null;
      let repeat = null;
      const stop = () => {
        clearTimeout(delay);
        clearInterval(repeat);
        btn.classList.remove("pressed");
      };
      btn.addEventListener("pointerdown", (e) => {
        if (e.button !== 0) return;
        stop();
        stopWalking();
        btn.classList.add("pressed");
        movePlayer(btn.dataset.dir);
        delay = setTimeout(() => {
          repeat = setInterval(() => movePlayer(btn.dataset.dir, { quiet: true }), 90);
        }, 260);
      });
      ["pointerup", "pointercancel", "pointerleave"].forEach((t) => btn.addEventListener(t, stop));
      btn.addEventListener("contextmenu", (e) => e.preventDefault());
      // detail 為 0 代表由鍵盤或輔助工具觸發，不是指標
      btn.addEventListener("click", (e) => {
        if (e.detail === 0) movePlayer(btn.dataset.dir);
      });
    });
  }

  function bindKeyboard() {
    const keyMap = {
      arrowup: "top", w: "top",
      arrowright: "right", d: "right",
      arrowdown: "bottom", s: "bottom",
      arrowleft: "left", a: "left"
    };
    window.addEventListener("keydown", (e) => {
      if (openSheetEl || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement) return;
      if (state.mode === "manual") {
        const dir = keyMap[e.key.toLowerCase()];
        if (!dir) return;
        e.preventDefault();
        stopWalking();
        movePlayer(dir);
      } else if (e.key === " " && document.activeElement === document.body) {
        e.preventDefault();
        if (isRaceView()) dom.raceMainBtn.click();
        else handleMainButton();
      }
    });
    window.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && !e.shiftKey && e.key.toLowerCase() === "z" && !(e.target instanceof HTMLInputElement)) {
        e.preventDefault();
        undo();
      }
    });
  }

  // =========================================================================
  // Event Listeners
  // =========================================================================
  function bindEvents() {
    window.addEventListener("resize", resizeAllCanvases);
    if (typeof ResizeObserver !== "undefined") {
      let raf = null;
      const ro = new ResizeObserver(() => {
        if (raf === null) {
          raf = requestAnimationFrame(() => {
            raf = null;
            resizeAllCanvases();
          });
        }
      });
      ro.observe(dom.canvasWrapper);
      ro.observe(dom.raceGrid);
    }
    window.addEventListener("hashchange", loadFromHash);

    // 切到別的 App 或接電話時，挑戰計時跟著暫停
    let hiddenAt = null;
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        hiddenAt = performance.now();
      } else if (hiddenAt !== null) {
        if (state.manual.started && !state.manual.finished) state.manual.startTime += performance.now() - hiddenAt;
        hiddenAt = null;
      }
    });

    bindSheets();
    bindCanvasGestures();
    bindDpad();
    bindKeyboard();

    dom.modeAiBtn.addEventListener("click", () => switchMode("ai"));
    dom.modeManualBtn.addEventListener("click", () => switchMode("manual"));
    dom.zoomBtn.addEventListener("click", toggleZoom);

    // 關卡
    dom.sizeBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const keepBlank = state.preset === "random" && state.seed === 0;
        changeLevel({ size: Number(btn.dataset.size), preset: "random", seed: keepBlank ? 0 : randomSeed() });
      });
    });
    dom.presetBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const preset = btn.dataset.preset;
        changeLevel(preset === "random" ? { preset, seed: randomSeed() } : { preset });
      });
    });
    dom.generateMazeBtn.addEventListener("click", newRandomMaze);
    dom.tabNew.addEventListener("click", newRandomMaze);
    dom.seedInput.addEventListener("focus", () => dom.seedInput.select());
    dom.seedInput.addEventListener("input", () => {
      const raw = dom.seedInput.value;
      if (/^#?\d+$/.test(raw)) dom.seedInput.value = raw.replace(/\D/g, "").slice(0, 4);
    });
    dom.seedInput.addEventListener("keydown", (e) => {
      if (e.key !== "Enter") return;
      e.preventDefault();
      loadSeedFromInput();
    });
    dom.loadSeedBtn.addEventListener("click", loadSeedFromInput);
    dom.copyShareBtn.addEventListener("click", shareLevel);

    // 編輯
    dom.brushBtns.forEach((btn) => btn.addEventListener("click", () => setBrush(btn.dataset.brush)));
    dom.tabEdit.addEventListener("click", () => setEditing(true));
    dom.editDoneBtn.addEventListener("click", () => {
      setEditing(false);
      if (state.mode === "ai") setInsight("改好了，按「開始」或「競速」看看路線怎麼變。");
    });
    dom.undoBtn.addEventListener("click", undo);
    dom.toastAction.addEventListener("click", undo);
    dom.randomTerrainBtn.addEventListener("click", randomizeTerrain);
    dom.clearCustomBtn.addEventListener("click", () => {
      pushUndo();
      buildMazeFromState({ preserveEndpoints: true });
      toast("已還原這一關的地形", true);
    });

    // 演算法
    dom.algoBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        selectAlgo(btn.dataset.algo);
        resetAiState(true);
        setInsight(btn.querySelector(".algo-desc").textContent);
      });
    });
    dom.startBtn.addEventListener("click", handleMainButton);
    dom.stepBtn.addEventListener("click", stepOnce);
    dom.resetBtn.addEventListener("click", () => resetAiState(true));
    dom.speedSlider.addEventListener("input", () => setSpeed(dom.speedSlider.value));
    dom.raceSpeedSlider.addEventListener("input", () => setSpeed(dom.raceSpeedSlider.value));
    dom.speedChips.forEach((b) => {
      b.addEventListener("click", () => setSpeed(SPEED_PRESETS.find((v) => v > state.speed) || SPEED_PRESETS[0]));
    });

    // 競速
    dom.raceBtn.addEventListener("click", startRace);
    dom.raceMainBtn.addEventListener("click", () => (state.isRacing ? togglePauseAnimation() : startRace()));
    dom.raceSkipBarBtn.addEventListener("click", skipRaceAnimation);
    dom.backToSingleBtn.addEventListener("click", () => resetAiState(true));
    dom.raceBoard.addEventListener("click", (e) => {
      if (e.target.closest("[data-full-rank]")) openSheet("leaderboardPanel");
    });
    dom.raceCards.forEach((card) => {
      card.addEventListener("click", () => {
        if (state.isRacing) toast("跑完後點小圖可以放大看");
        else inspectAlgorithmOnSingleCanvas(card.dataset.raceAlgo);
      });
    });
    dom.leaderboardBody.addEventListener("click", (e) => {
      const row = e.target.closest(".result-row");
      if (row) inspectAlgorithmOnSingleCanvas(row.dataset.algo);
    });

    // 手動挑戰
    dom.manualResetBtn.addEventListener("click", resetManualChallenge);
    dom.resultRetryBtn.addEventListener("click", resetManualChallenge);
    dom.resultNextBtn.addEventListener("click", newRandomMaze);
    dom.toggleOptimalPathBtn.addEventListener("click", () => {
      const m = state.manual;
      m.showOptimal = !m.showOptimal;
      dom.toggleOptimalPathBtn.textContent = m.showOptimal ? "隱藏最佳路線" : "看最佳路線";
      closeSheet(false);
      if (m.showOptimal) {
        resetView();
        setInsight("黃線是你走的，粉紅虛線是電腦找到的最佳路線。在迷宮上滑一下可再看成績。");
      }
      renderCurrentView();
    });
  }

  // =========================================================================
  // Initialization
  // =========================================================================
  function init() {
    bindEvents();
    setSpeed(50);
    if (!loadFromHash()) {
      state.seed = randomSeed();
      buildMazeFromState();
    }
    resizeAllCanvases();
  }

  init();
})();

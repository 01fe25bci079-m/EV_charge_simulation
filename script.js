/**
 * ============================================================================
 * File          : script.js
 * Purpose       : Powers the interactive Smart EV Charging Station Simulation.
 *
 * What this file does:
 *   1. Manages EV charging requests (add, remove, preset scenarios).
 *   2. Automatically detects if our Node.js + Native C++17 server (server.js)
 *      is running. If yes, sends requests to the REAL compiled C++ program!
 *      If opened directly as index.html, uses an identical JavaScript Min-Heap
 *      mirror of the C++ Greedy Interval Partitioning algorithm.
 *   3. Animates every algorithm decision step-by-step:
 *        - Chronological Sorting (std::sort)
 *        - Live Min-Heap Binary Tree state (priority_queue)
 *        - Charging Station Gantt Timeline (New Station vs. Reused Station)
 *        - Live C++ Source Code line highlighting
 *   4. Includes interactive Unit Tests (all 7 cases) and Empirical Benchmark
 *      graphing for viva demonstrations.
 * ============================================================================
 */

// ----------------------------------------------------------------------------
// 1. MIN-HEAP DATA STRUCTURE (Exact mirror of C++ std::priority_queue<..., greater>)
// Keeps the charging station with the SMALLEST endTime always at index 0.
// Push: O(log k), Pop: O(log k), Peek Top: O(1)
// ----------------------------------------------------------------------------
class MinHeap {
  constructor() {
    this.heap = [];
  }

  size() {
    return this.heap.length;
  }

  isEmpty() {
    return this.heap.length === 0;
  }

  // Returns the earliest-finishing station without removing it -> O(1)
  peek() {
    return this.heap[0] || null;
  }

  // Inserts a new { endTime, stationId } item and restores heap order -> O(log k)
  push(item) {
    this.heap.push(item);
    this._bubbleUp(this.heap.length - 1);
  }

  // Removes and returns the earliest-finishing station -> O(log k)
  pop() {
    if (this.heap.length === 0) return null;
    const min = this.heap[0];
    const last = this.heap.pop();
    if (this.heap.length > 0) {
      this.heap[0] = last;
      this._sinkDown(0);
    }
    return min;
  }

  // Moves a newly inserted element upward until parent.endTime <= child.endTime
  _bubbleUp(idx) {
    while (idx > 0) {
      const parent = Math.floor((idx - 1) / 2);
      if (this._compare(this.heap[idx], this.heap[parent]) < 0) {
        [this.heap[idx], this.heap[parent]] = [this.heap[parent], this.heap[idx]];
        idx = parent;
      } else {
        break;
      }
    }
  }

  // Moves the root element downward to restore the Min-Heap invariant
  _sinkDown(idx) {
    const n = this.heap.length;
    while (true) {
      let smallest = idx;
      const left = 2 * idx + 1;
      const right = 2 * idx + 2;

      if (left < n && this._compare(this.heap[left], this.heap[smallest]) < 0) {
        smallest = left;
      }
      if (right < n && this._compare(this.heap[right], this.heap[smallest]) < 0) {
        smallest = right;
      }
      if (smallest !== idx) {
        [this.heap[idx], this.heap[smallest]] = [this.heap[smallest], this.heap[idx]];
        idx = smallest;
      } else {
        break;
      }
    }
  }

  // Compare primarily by endTime, tie-break by stationId
  _compare(a, b) {
    if (a.endTime !== b.endTime) return a.endTime - b.endTime;
    return a.stationId - b.stationId;
  }

  // Returns a snapshot copy of the heap array for step-by-step visualization
  snapshot() {
    return this.heap.map((item) => ({ ...item }));
  }
}

// ----------------------------------------------------------------------------
// 2. CORE GREEDY INTERVAL PARTITIONING SOLVER (JS Mirror of ev_scheduler.cpp)
// Used automatically if index.html is opened standalone without Node.js.
// Also reconstructs heap snapshots for every trace step returned by C++.
// ----------------------------------------------------------------------------
function solveGreedyInBrowser(requests) {
  const t0 = performance.now();

  // Validate intervals (same rule as validateRequests() in ev_scheduler.cpp)
  for (const r of requests) {
    if (r.start < 0 || r.end <= r.start) {
      throw new Error(`Invalid interval for ${r.id}: endTime must be > startTime.`);
    }
  }

  // Step 1: Sort by startTime ascending, tie-break by endTime -> O(n log n)
  const sortedRequests = [...requests].sort((a, b) =>
    a.start !== b.start ? a.start - b.start : a.end - b.end
  );

  const minHeap = new MinHeap();
  const trace = [];
  let totalStations = 0;

  // Step 2: Greedily process each arriving EV
  for (const req of sortedRequests) {
    const top = minHeap.peek();
    const checkedMinEnd = top ? top.endTime : -1;
    const checkedStation = top ? top.stationId : -1;

    if (top && top.endTime <= req.start) {
      // Earliest station is free -> REUSE it!
      const reused = minHeap.pop();
      minHeap.push({ endTime: req.end, stationId: reused.stationId });

      trace.push({
        action: "REUSE",
        id: req.id,
        start: req.start,
        end: req.end,
        assignedStation: reused.stationId,
        checkedMinEnd,
        checkedStation,
        heapAfter: minHeap.snapshot(),
      });
    } else {
      // All active stations are busy -> OPEN A NEW STATION!
      totalStations += 1;
      minHeap.push({ endTime: req.end, stationId: totalStations });

      trace.push({
        action: "NEW_STATION",
        id: req.id,
        start: req.start,
        end: req.end,
        assignedStation: totalStations,
        checkedMinEnd,
        checkedStation,
        heapAfter: minHeap.snapshot(),
      });
    }
  }

  const elapsedMs = performance.now() - t0;

  return {
    engine: "Browser Engine (C++ Mirror)",
    totalStations,
    elapsedMs,
    sortedRequests,
    trace,
  };
}

/**
 * Attaches Min-Heap visual snapshots to trace steps coming from the native C++ binary
 * so the Min-Heap tree renders identically in both C++ mode and Browser mode.
 */
function enrichTraceWithHeapSnapshots(result) {
  const heap = new MinHeap();
  result.trace = result.trace.map((step) => {
    if (step.action === "REUSE") {
      heap.pop();
      heap.push({ endTime: step.end, stationId: step.assignedStation });
    } else {
      heap.push({ endTime: step.end, stationId: step.assignedStation });
    }
    return { ...step, heapAfter: heap.snapshot() };
  });
  return result;
}

// ----------------------------------------------------------------------------
// 3. APPLICATION STATE & PRESET DATASETS
// ----------------------------------------------------------------------------
const PRESETS = {
  mixed: [
    { id: "EV1", start: 11, end: 14 },
    { id: "EV2", start: 9, end: 11 },
    { id: "EV3", start: 10, end: 12 },
    { id: "EV4", start: 13, end: 15 },
    { id: "EV5", start: 9, end: 10 },
    { id: "EV6", start: 12, end: 13 },
  ],
  boundary: [
    { id: "EV1", start: 8, end: 10 },
    { id: "EV2", start: 10, end: 12 },
    { id: "EV3", start: 12, end: 15 },
    { id: "EV4", start: 15, end: 17 },
  ],
  peak: [
    { id: "EV1", start: 9, end: 13 },
    { id: "EV2", start: 9, end: 12 },
    { id: "EV3", start: 10, end: 14 },
    { id: "EV4", start: 10, end: 12 },
  ],
};

// Highlightable C++ core snippet shown in Tab 2 ("C++ Code Live Trace")
const CPP_SNIPPET_LINES = [
  { tag: "header", text: "// Core Greedy Interval Partitioning in ev_scheduler.cpp" },
  { tag: "sort", text: "sort(requests.begin(), requests.end(), [](auto& a, auto& b) {" },
  { tag: "sort", text: "    return (a.startTime != b.startTime) ? a.startTime < b.startTime : a.endTime < b.endTime;" },
  { tag: "sort", text: "}); // Step 1: Sort all EVs by arrival time -> O(n log n)" },
  { tag: "none", text: "" },
  { tag: "heap", text: "priority_queue<pair<int,int>, vector<pair<int,int>>, greater<>> minHeap;" },
  { tag: "none", text: "for (const auto& req : requests) {" },
  { tag: "reuse", text: "    if (!minHeap.empty() && minHeap.top().first <= req.startTime) {" },
  { tag: "reuse", text: "        // Earliest station is FREE -> REUSE it in O(log k)" },
  { tag: "reuse", text: "        int reusedStation = minHeap.top().second;" },
  { tag: "reuse", text: "        minHeap.pop();" },
  { tag: "reuse", text: "        stationSchedules[reusedStation].push_back(req);" },
  { tag: "reuse", text: "        minHeap.push({req.endTime, reusedStation});" },
  { tag: "new", text: "    } else {" },
  { tag: "new", text: "        // All stations BUSY -> OPEN a new station in O(log k)" },
  { tag: "new", text: "        int newStation = totalStations++;" },
  { tag: "new", text: "        stationSchedules.push_back({req});" },
  { tag: "new", text: "        minHeap.push({req.endTime, newStation});" },
  { tag: "new", text: "    }" },
  { tag: "none", text: "}" },
];

// Global UI state object
const state = {
  requests: [...PRESETS.mixed],
  solution: null,
  currentStep: 0,       // 0 = before allocating any EV; trace.length = completed
  isPlaying: false,
  timerId: null,
  cppServerReady: false,
};

// ----------------------------------------------------------------------------
// 4. DOM ELEMENT REFERENCES
// ----------------------------------------------------------------------------
const dom = {
  engineBadge: document.getElementById("engineBadge"),
  engineText: document.getElementById("engineText"),
  requestCountBadge: document.getElementById("requestCountBadge"),
  requestList: document.getElementById("requestList"),
  addRequestForm: document.getElementById("addRequestForm"),
  evIdInput: document.getElementById("evIdInput"),
  startInput: document.getElementById("startInput"),
  endInput: document.getElementById("endInput"),
  formError: document.getElementById("formError"),
  clearAllBtn: document.getElementById("clearAllBtn"),

  metricTotalEvs: document.getElementById("metricTotalEvs"),
  metricStations: document.getElementById("metricStations"),
  metricReuses: document.getElementById("metricReuses"),
  metricRuntime: document.getElementById("metricRuntime"),

  playPauseBtn: document.getElementById("playPauseBtn"),
  prevStepBtn: document.getElementById("prevStepBtn"),
  nextStepBtn: document.getElementById("nextStepBtn"),
  instantSolveBtn: document.getElementById("instantSolveBtn"),
  resetSimBtn: document.getElementById("resetSimBtn"),
  speedSlider: document.getElementById("speedSlider"),
  stepCounter: document.getElementById("stepCounter"),

  decisionBanner: document.getElementById("decisionBanner"),
  decisionBadge: document.getElementById("decisionBadge"),
  decisionText: document.getElementById("decisionText"),

  sortedChipsContainer: document.getElementById("sortedChipsContainer"),
  timeAxis: document.getElementById("timeAxis"),
  stationBays: document.getElementById("stationBays"),
  heapVisual: document.getElementById("heapVisual"),
  proofText: document.getElementById("proofText"),
  cppCodeInner: document.getElementById("cppCodeInner"),

  runUnitTestsBtn: document.getElementById("runUnitTestsBtn"),
  unitTestResults: document.getElementById("unitTestResults"),
  runBenchmarkBtn: document.getElementById("runBenchmarkBtn"),
  benchmarkCanvas: document.getElementById("benchmarkCanvas"),
  benchmarkTableBody: document.querySelector("#benchmarkTable tbody"),
};

// ----------------------------------------------------------------------------
// 5. UTILITY FORMATTERS
// ----------------------------------------------------------------------------
function formatHour(hourNum) {
  const padded = String(hourNum).padStart(2, "0");
  return `${padded}:00`;
}

// ----------------------------------------------------------------------------
// 6. BACKEND DETECTION & SOLVER DISPATCHER
// Checks whether server.js + compiled C++ binary is available.
// ----------------------------------------------------------------------------
async function checkCppBackendStatus() {
  // If opened via file:// protocol, skip fetch and stay in standalone mode
  if (window.location.protocol === "file:") return;

  try {
    const res = await fetch("/api/status");
    if (res.ok) {
      const info = await res.json();
      if (info.cppReady) {
        state.cppServerReady = true;
        dom.engineBadge.classList.remove("standalone");
        dom.engineBadge.classList.add("cpp-live");
        dom.engineText.textContent = `Native C++17 Active (${info.binary})`;
      }
    }
  } catch (_) {
    // Server not running — standalone mirror works automatically
  }
}

/**
 * Recomputes the optimal schedule whenever requests change.
 * Uses Native C++ if server.js is running; otherwise uses JS mirror.
 */
async function recomputeSolution() {
  stopPlayback();

  if (state.cppServerReady) {
    try {
      const response = await fetch("/api/schedule", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requests: state.requests }),
      });
      const data = await response.json();
      if (!data.error) {
        state.solution = enrichTraceWithHeapSnapshots(data);
        state.currentStep = 0;
        renderAll();
        return;
      }
    } catch (_) {
      // Fallback safely to browser engine if server disconnects
    }
  }

  state.solution = solveGreedyInBrowser(state.requests);
  state.currentStep = 0;
  renderAll();
}

// ----------------------------------------------------------------------------
// 7. RENDERING FUNCTIONS (UI, Timeline Gantt, Min-Heap Tree, C++ Sync)
// ----------------------------------------------------------------------------
function renderAll() {
  renderInputList();
  renderMetrics();
  renderSortedChips();
  renderTimeline();
  renderMinHeap();
  renderDecisionBanner();
  renderCppCodeSync();
  updateControlButtons();
}

// Renders the editable list of EVs in the left sidebar
function renderInputList() {
  dom.requestCountBadge.textContent = `${state.requests.length} EVs`;
  dom.requestList.innerHTML = "";

  if (state.requests.length === 0) {
    dom.requestList.innerHTML = `<li class="test-placeholder">No EV requests yet. Add one above or pick a preset.</li>`;
    return;
  }

  state.requests.forEach((req, idx) => {
    const li = document.createElement("li");
    li.className = "request-item";
    li.innerHTML = `
      <div>
        <span class="ev-tag">${req.id}</span>
        <span class="time-range">&nbsp; ${formatHour(req.start)} &ndash; ${formatHour(req.end)}</span>
      </div>
      <button class="delete-btn" title="Remove ${req.id}" data-idx="${idx}">&times;</button>
    `;
    dom.requestList.appendChild(li);
  });
}

// Updates the top 4 KPI summary cards dynamically as steps progress
function renderMetrics() {
  const sol = state.solution;
  const completedSteps = sol ? sol.trace.slice(0, state.currentStep) : [];
  const activeStations = completedSteps.reduce(
    (maxS, st) => Math.max(maxS, st.assignedStation),
    0
  );
  const reusesSoFar = completedSteps.filter((st) => st.action === "REUSE").length;

  dom.metricTotalEvs.textContent = state.requests.length;
  dom.metricStations.textContent = activeStations;
  dom.metricReuses.textContent = reusesSoFar;
  dom.metricRuntime.textContent = sol ? `${Number(sol.elapsedMs).toFixed(3)} ms` : "0.000 ms";

  const totalSteps = sol ? sol.trace.length : 0;
  dom.stepCounter.textContent = `Step ${state.currentStep} / ${totalSteps}`;
}

// Renders the sorted horizontal strip showing Step 1 (std::sort)
function renderSortedChips() {
  dom.sortedChipsContainer.innerHTML = "";
  const sorted = state.solution ? state.solution.sortedRequests : [];

  if (sorted.length === 0) {
    dom.sortedChipsContainer.innerHTML = `<span class="hint-text">Add EV bookings to see sorted arrival order.</span>`;
    return;
  }

  sorted.forEach((ev, index) => {
    const chip = document.createElement("span");
    chip.className = "ev-chip";
    if (index < state.currentStep - 1) {
      chip.classList.add("done");
    } else if (index === state.currentStep - 1) {
      chip.classList.add("current");
    }
    chip.textContent = `${ev.id} [${formatHour(ev.start)}–${formatHour(ev.end)}]`;
    dom.sortedChipsContainer.appendChild(chip);
  });
}

// Renders the animated Charging Station Gantt Timeline
function renderTimeline() {
  const sol = state.solution;
  dom.timeAxis.innerHTML = "";
  dom.stationBays.innerHTML = "";

  if (!sol || sol.sortedRequests.length === 0) {
    dom.stationBays.innerHTML = `<div class="empty-state">Add EV bookings or choose a preset to visualize charging allocation.</div>`;
    return;
  }

  // Compute clean horizontal axis range (minStart to maxEnd)
  const minTime = Math.min(...sol.sortedRequests.map((r) => r.start));
  const maxTime = Math.max(...sol.sortedRequests.map((r) => r.end));
  const span = Math.max(1, maxTime - minTime);

  // Draw hour tick markers on the top ruler
  const tickStep = span > 14 ? 2 : 1;
  for (let t = minTime; t <= maxTime; t += tickStep) {
    const pct = ((t - minTime) / span) * 100;
    const tick = document.createElement("span");
    tick.className = "time-tick";
    tick.style.left = `${pct}%`;
    tick.textContent = formatHour(t);
    dom.timeAxis.appendChild(tick);
  }

  if (state.currentStep === 0) {
    dom.stationBays.innerHTML = `<div class="empty-state">EVs are sorted and ready! Press <strong>Play Simulation</strong> or <strong>Next</strong> to allocate bays.</div>`;
    return;
  }

  // Build station-wise blocks up to currentStep
  const activeSteps = sol.trace.slice(0, state.currentStep);
  const stationMap = new Map();

  activeSteps.forEach((step, idx) => {
    if (!stationMap.has(step.assignedStation)) {
      stationMap.set(step.assignedStation, []);
    }
    stationMap.get(step.assignedStation).push({
      ...step,
      isLatest: idx === activeSteps.length - 1,
    });
  });

  // Render one row per active charging station
  const sortedStationIds = Array.from(stationMap.keys()).sort((a, b) => a - b);
  sortedStationIds.forEach((stationId) => {
    const row = document.createElement("div");
    row.className = "station-row";

    const label = document.createElement("div");
    label.className = "station-label";
    label.textContent = `Station ${stationId}`;

    const track = document.createElement("div");
    track.className = "station-track";

    stationMap.get(stationId).forEach((item) => {
      const leftPct = ((item.start - minTime) / span) * 100;
      const widthPct = ((item.end - item.start) / span) * 100;

      const block = document.createElement("div");
      block.className = `ev-block ${item.action === "REUSE" ? "action-reuse" : "action-new"}`;
      if (item.isLatest) block.classList.add("latest");

      block.style.left = `${leftPct}%`;
      block.style.width = `${widthPct}%`;
      block.title = `${item.id}: ${formatHour(item.start)} to ${formatHour(item.end)} (${
        item.action === "REUSE" ? "Reused Station" : "Opened New Station"
      })`;
      block.textContent = `${item.id} (${item.start}–${item.end})`;

      track.appendChild(block);
    });

    row.appendChild(label);
    row.appendChild(track);
    dom.stationBays.appendChild(row);
  });
}

// Renders the live Binary Min-Heap structure level by level
function renderMinHeap() {
  dom.heapVisual.innerHTML = "";
  const sol = state.solution;

  if (!sol || state.currentStep === 0) {
    dom.heapVisual.innerHTML = `<div class="empty-state small">Min-Heap is empty before scheduling starts.</div>`;
    return;
  }

  const heapArr = sol.trace[state.currentStep - 1].heapAfter || [];
  if (heapArr.length === 0) {
    dom.heapVisual.innerHTML = `<div class="empty-state small">Min-Heap is empty.</div>`;
    return;
  }

  // Group binary heap nodes into levels: 1 node, 2 nodes, 4 nodes, ...
  let idx = 0;
  let levelSize = 1;
  while (idx < heapArr.length) {
    const levelDiv = document.createElement("div");
    levelDiv.className = "heap-level";

    for (let i = 0; i < levelSize && idx < heapArr.length; i++, idx++) {
      const item = heapArr[idx];
      const node = document.createElement("div");
      node.className = `heap-node ${idx === 0 ? "root-node" : ""}`;
      node.innerHTML = `
        ${idx === 0 ? '<span class="heap-tag">MIN TOP</span>' : ""}
        <span class="heap-end">Free @ ${formatHour(item.endTime)}</span>
        <span class="heap-stn">Station ${item.stationId}</span>
      `;
      levelDiv.appendChild(node);
    }

    dom.heapVisual.appendChild(levelDiv);
    levelSize *= 2;
  }
}

// Updates the plain-English narration banner at the top of the visual stage
function renderDecisionBanner() {
  const sol = state.solution;
  dom.decisionBanner.className = "decision-banner";

  if (!sol || sol.trace.length === 0) {
    dom.decisionBadge.textContent = "EMPTY";
    dom.decisionText.textContent = "Add at least one EV booking to start the simulation.";
    return;
  }

  if (state.currentStep === 0) {
    dom.decisionBadge.textContent = "STEP 0 : SORTED";
    dom.decisionText.innerHTML = `Sorted <strong>${sol.sortedRequests.length} EVs</strong> by arrival time in <strong>O(n log n)</strong>. Press <strong>Play Simulation</strong> or <strong>Next</strong> to inspect the Min-Heap decisions.`;
    return;
  }

  const step = sol.trace[state.currentStep - 1];
  const isFinal = state.currentStep === sol.trace.length;

  if (step.action === "REUSE") {
    dom.decisionBanner.classList.add("reuse");
    dom.decisionBadge.textContent = `REUSED STATION ${step.assignedStation}`;
    dom.decisionText.innerHTML =
      `Arriving <strong>${step.id} [${formatHour(step.start)}–${formatHour(step.end)}]</strong>: ` +
      `Min-Heap top is <strong>Station ${step.checkedStation}</strong> (free at ${formatHour(step.checkedMinEnd)}). ` +
      `Since <strong>${formatHour(step.checkedMinEnd)} &le; ${formatHour(step.start)}</strong>, we <strong>REUSE Station ${step.assignedStation}</strong> and update its finish time to ${formatHour(step.end)}.`;
  } else {
    dom.decisionBanner.classList.add("new-station");
    dom.decisionBadge.textContent = `NEW STATION ${step.assignedStation}`;
    const heapReason =
      step.checkedMinEnd === -1
        ? "Min-Heap is empty"
        : `earliest free station (Station ${step.checkedStation}) finishes at <strong>${formatHour(step.checkedMinEnd)} &gt; ${formatHour(step.start)}</strong>`;
    dom.decisionText.innerHTML =
      `Arriving <strong>${step.id} [${formatHour(step.start)}–${formatHour(step.end)}]</strong>: ` +
      `${heapReason}, so all existing bays are busy. <strong>Open Station ${step.assignedStation}</strong> and push (${formatHour(step.end)}, S${step.assignedStation}) into Min-Heap.`;
  }

  if (isFinal) {
    dom.proofText.innerHTML =
      `<strong>Optimal Result Verified:</strong> All ${sol.sortedRequests.length} EVs scheduled across <strong>${sol.totalStations} charging station(s)</strong> with zero overlap. Peak simultaneous demand equals ${sol.totalStations}, proving no fewer stations can work.`;
  }
}

// Highlights the exact C++ code block corresponding to the current simulation step
function renderCppCodeSync() {
  let activeTag = "sort";
  if (state.solution && state.currentStep > 0) {
    const step = state.solution.trace[state.currentStep - 1];
    activeTag = step.action === "REUSE" ? "reuse" : "new";
  }

  dom.cppCodeInner.innerHTML = CPP_SNIPPET_LINES.map((line) => {
    const isHighlighted = line.tag === activeTag ? "active-line" : "";
    const escaped = line.text
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
    return `<span class="code-line ${isHighlighted}">${escaped || " "}</span>`;
  }).join("");
}

function updateControlButtons() {
  const total = state.solution ? state.solution.trace.length : 0;
  dom.prevStepBtn.disabled = state.currentStep <= 0;
  dom.nextStepBtn.disabled = state.currentStep >= total;
  dom.playPauseBtn.textContent = state.isPlaying ? "⏸ Pause" : "▶ Play Simulation";
}

// ----------------------------------------------------------------------------
// 8. PLAYBACK CONTROLLER (Play / Pause / Step Forward / Step Backward / Reset)
// ----------------------------------------------------------------------------
function stopPlayback() {
  state.isPlaying = false;
  if (state.timerId) {
    clearInterval(state.timerId);
    state.timerId = null;
  }
  updateControlButtons();
}

function startPlayback() {
  if (!state.solution || state.solution.trace.length === 0) return;

  // If already at the end, restart cleanly from step 0
  if (state.currentStep >= state.solution.trace.length) {
    state.currentStep = 0;
    renderAll();
  }

  state.isPlaying = true;
  updateControlButtons();

  // Invert slider so moving right = faster animation
  const delayMs = 2300 - Number(dom.speedSlider.value);

  state.timerId = setInterval(() => {
    if (state.currentStep < state.solution.trace.length) {
      state.currentStep += 1;
      renderAll();
    } else {
      stopPlayback();
    }
  }, delayMs);
}

// ----------------------------------------------------------------------------
// 9. TAB 3: AUTOMATED UNIT TESTS & EMPIRICAL BENCHMARK GRAPH
// ----------------------------------------------------------------------------
function verifyNoOverlapsJs(result) {
  const byStation = new Map();
  for (const st of result.trace) {
    if (!byStation.has(st.assignedStation)) byStation.set(st.assignedStation, []);
    byStation.get(st.assignedStation).push(st);
  }
  for (const list of byStation.values()) {
    for (let i = 1; i < list.length; i++) {
      if (list[i - 1].end > list[i].start) return false;
    }
  }
  return true;
}

function runAllUnitTestsUI() {
  const tests = [
    {
      name: "Test 1: Empty input (0 EVs -> 0 stations)",
      fn: () => solveGreedyInBrowser([]).totalStations === 0,
    },
    {
      name: "Test 2: Single EV request (1 EV -> 1 station)",
      fn: () => {
        const r = solveGreedyInBrowser([{ id: "EV1", start: 10, end: 20 }]);
        return r.totalStations === 1 && verifyNoOverlapsJs(r);
      },
    },
    {
      name: "Test 3: Back-to-back boundary reuse (end == next start -> 1 station)",
      fn: () => {
        const r = solveGreedyInBrowser(PRESETS.boundary);
        return r.totalStations === 1 && verifyNoOverlapsJs(r);
      },
    },
    {
      name: "Test 4: Worst-case all overlapping (4 EVs -> 4 stations)",
      fn: () => {
        const r = solveGreedyInBrowser(PRESETS.peak);
        return r.totalStations === 4 && verifyNoOverlapsJs(r);
      },
    },
    {
      name: "Test 5: Unsorted mixed real-world schedule (6 EVs -> 2 stations)",
      fn: () => {
        const r = solveGreedyInBrowser(PRESETS.mixed);
        return r.totalStations === 2 && verifyNoOverlapsJs(r);
      },
    },
    {
      name: "Test 6: Identical duplicate intervals (3 identical -> 3 stations)",
      fn: () => {
        const r = solveGreedyInBrowser([
          { id: "EV1", start: 14, end: 16 },
          { id: "EV2", start: 14, end: 16 },
          { id: "EV3", start: 14, end: 16 },
        ]);
        return r.totalStations === 3 && verifyNoOverlapsJs(r);
      },
    },
    {
      name: "Test 7: Invalid interval safely rejected (start >= end)",
      fn: () => {
        try {
          solveGreedyInBrowser([{ id: "BAD", start: 15, end: 12 }]);
          return false;
        } catch {
          return true;
        }
      },
    },
  ];

  dom.unitTestResults.innerHTML = "";
  tests.forEach((t) => {
    const passed = t.fn();
    const li = document.createElement("li");
    li.className = "test-row";
    li.innerHTML = `<span>${t.name}</span><span class="pass-pill">${passed ? "PASS" : "FAIL"}</span>`;
    dom.unitTestResults.appendChild(li);
  });
}

// Runs live growing-input benchmarks and plots the curve on HTML5 Canvas
function runLiveBenchmarkUI() {
  const sizes = [1000, 3000, 6000, 12000, 25000, 40000];
  const points = [];
  dom.benchmarkTableBody.innerHTML = "";

  sizes.forEach((n) => {
    const dataset = [];
    for (let i = 0; i < n; i++) {
      const s = Math.floor(Math.random() * 1320);
      const e = s + 15 + Math.floor(Math.random() * 105);
      dataset.push({ id: `E${i}`, start: s, end: e });
    }
    const res = solveGreedyInBrowser(dataset);
    points.push({ n, k: res.totalStations, ms: res.elapsedMs });

    const tr = document.createElement("tr");
    tr.innerHTML = `<td>${n.toLocaleString()}</td><td>${res.totalStations}</td><td>${res.elapsedMs.toFixed(3)} ms</td>`;
    dom.benchmarkTableBody.appendChild(tr);
  });

  drawBenchmarkChart(points);
}

// Draws a clean soft-aesthetic line chart on <canvas>
function drawBenchmarkChart(points) {
  const canvas = dom.benchmarkCanvas;
  const ctx = canvas.getContext("2d");
  const W = canvas.width;
  const H = canvas.height;
  const pad = { top: 22, right: 24, bottom: 36, left: 54 };

  ctx.clearRect(0, 0, W, H);
  const maxN = Math.max(...points.map((p) => p.n));
  const maxMs = Math.max(...points.map((p) => p.ms), 1);

  const plotW = W - pad.left - pad.right;
  const plotH = H - pad.top - pad.bottom;

  // Draw light horizontal gridlines
  ctx.strokeStyle = "#e3dfd5";
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const y = pad.top + (plotH * i) / 4;
    ctx.beginPath();
    ctx.moveTo(pad.left, y);
    ctx.lineTo(W - pad.right, y);
    ctx.stroke();

    const labelVal = (maxMs * (1 - i / 4)).toFixed(1);
    ctx.fillStyle = "#647080";
    ctx.font = "11px Inter, sans-serif";
    ctx.fillText(`${labelVal}ms`, 6, y + 4);
  }

  // Draw Axes
  ctx.strokeStyle = "#94a3b8";
  ctx.beginPath();
  ctx.moveTo(pad.left, pad.top);
  ctx.lineTo(pad.left, H - pad.bottom);
  ctx.lineTo(W - pad.right, H - pad.bottom);
  ctx.stroke();

  // Plot smooth Sage Green empirical line
  ctx.strokeStyle = "#527e68";
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  points.forEach((p, idx) => {
    const x = pad.left + (p.n / maxN) * plotW;
    const y = pad.top + plotH - (p.ms / maxMs) * plotH;
    if (idx === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.stroke();

  // Draw data points + X-axis labels
  points.forEach((p) => {
    const x = pad.left + (p.n / maxN) * plotW;
    const y = pad.top + plotH - (p.ms / maxMs) * plotH;

    ctx.fillStyle = "#ffffff";
    ctx.beginPath();
    ctx.arc(x, y, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#527e68";
    ctx.lineWidth = 2.2;
    ctx.stroke();

    ctx.fillStyle = "#647080";
    ctx.font = "10.5px Inter, sans-serif";
    ctx.fillText(`${p.n / 1000}k`, x - 10, H - 14);
  });
}

// ----------------------------------------------------------------------------
// 10. EVENT LISTENERS (Form, Presets, Playback, Tabs)
// ----------------------------------------------------------------------------
dom.addRequestForm.addEventListener("submit", (e) => {
  e.preventDefault();
  dom.formError.hidden = true;

  const id = dom.evIdInput.value.trim() || `EV${state.requests.length + 1}`;
  const start = Number(dom.startInput.value);
  const end = Number(dom.endInput.value);

  if (Number.isNaN(start) || Number.isNaN(end) || start < 0 || end > 24 || end <= start) {
    dom.formError.textContent = "Please ensure 0 <= Start Time < End Time <= 24.";
    dom.formError.hidden = false;
    return;
  }

  state.requests.push({ id, start, end });
  dom.evIdInput.value = `EV${state.requests.length + 1}`;
  dom.startInput.value = "";
  dom.endInput.value = "";
  recomputeSolution();
});

dom.requestList.addEventListener("click", (e) => {
  const btn = e.target.closest(".delete-btn");
  if (!btn) return;
  const idx = Number(btn.dataset.idx);
  state.requests.splice(idx, 1);
  recomputeSolution();
});

dom.clearAllBtn.addEventListener("click", () => {
  state.requests = [];
  recomputeSolution();
});

// Preset Scenario Buttons
document.querySelectorAll("[data-preset]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const key = btn.dataset.preset;
    if (key === "random") {
      const randomList = [];
      for (let i = 1; i <= 8; i++) {
        const s = 8 + Math.floor(Math.random() * 9); // 08:00 - 16:00
        const dur = 1 + Math.floor(Math.random() * 4); // 1 - 4 hours
        randomList.push({ id: `EV${i}`, start: s, end: Math.min(22, s + dur) });
      }
      state.requests = randomList;
    } else {
      state.requests = PRESETS[key].map((item) => ({ ...item }));
    }
    dom.evIdInput.value = `EV${state.requests.length + 1}`;
    recomputeSolution();
  });
});

// Playback Controls
dom.playPauseBtn.addEventListener("click", () => {
  if (state.isPlaying) stopPlayback();
  else startPlayback();
});

dom.nextStepBtn.addEventListener("click", () => {
  stopPlayback();
  if (state.solution && state.currentStep < state.solution.trace.length) {
    state.currentStep += 1;
    renderAll();
  }
});

dom.prevStepBtn.addEventListener("click", () => {
  stopPlayback();
  if (state.currentStep > 0) {
    state.currentStep -= 1;
    renderAll();
  }
});

dom.instantSolveBtn.addEventListener("click", () => {
  stopPlayback();
  if (state.solution) {
    state.currentStep = state.solution.trace.length;
    renderAll();
  }
});

dom.resetSimBtn.addEventListener("click", () => {
  stopPlayback();
  state.currentStep = 0;
  renderAll();
});

dom.speedSlider.addEventListener("input", () => {
  if (state.isPlaying) {
    stopPlayback();
    startPlayback();
  }
});

// Tab Switcher
document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
    document.querySelectorAll(".tab-content").forEach((c) => c.classList.remove("active"));
    btn.classList.add("active");
    document.getElementById(btn.dataset.tab).classList.add("active");
  });
});

// Unit Tests & Benchmarks
dom.runUnitTestsBtn.addEventListener("click", runAllUnitTestsUI);
dom.runBenchmarkBtn.addEventListener("click", runLiveBenchmarkUI);

// ----------------------------------------------------------------------------
// 11. INITIALIZE SIMULATION ON PAGE LOAD
// ----------------------------------------------------------------------------
(async function initApp() {
  dom.evIdInput.value = `EV${state.requests.length + 1}`;
  await checkCppBackendStatus();
  await recomputeSolution();
})();

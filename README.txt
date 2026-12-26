===============================================================================
 SMART EV CHARGING STATION SLOT ALLOCATION — DAA OPEN-ENDED EXPERIMENT
 Algorithm : Greedy Interval Partitioning with Min-Heap (Priority Queue)
 Complexity: Time = Theta(n log n) | Space = O(n)
===============================================================================

FILES INCLUDED IN THIS FOLDER:
1. ev_scheduler.cpp  -> Complete, modular C++17 program (Core algorithm +
                        7 Automated Unit Tests + <chrono> Benchmarks + JSON API)
2. index.html        -> Clean interactive simulation web page
3. style.css         -> Soft aesthetic stylesheet & smooth animations
4. script.js         -> Timeline Gantt chart, Min-Heap visualizer, C++ live sync
5. server.js         -> Optional zero-dependency Node.js bridge that runs the
                        ACTUAL compiled C++ executable behind the web UI

-------------------------------------------------------------------------------
HOW TO RUN (3 WAYS)
-------------------------------------------------------------------------------

OPTION 1: Instant Visual Simulation (Easiest — Zero Setup)
  - Simply double-click "index.html" to open it in Chrome/Edge.
  - Press "Play Simulation" or "Next" to watch the step-by-step Greedy
    allocation, Min-Heap updates, and live C++ code highlighting.

OPTION 2: Connect the Web Simulation to the REAL Compiled C++ Program
  1. Open a terminal inside this folder and compile the C++ code:
       g++ -std=c++17 -O2 ev_scheduler.cpp -o ev_scheduler
  2. Start the local bridge server (no npm install needed!):
       node server.js
  3. Open http://localhost:3000 in your browser.
  4. Notice the top-right badge turns green: "Native C++17 Active"!

OPTION 3: Run Standalone C++ Program in Terminal (For Lab Evaluation / Report)
  1. Compile:
       g++ -std=c++17 -O2 ev_scheduler.cpp -o ev_scheduler
  2. Run:
       ./ev_scheduler       (on Linux/Ubuntu/WSL)
       ev_scheduler.exe     (on Windows Command Prompt / PowerShell)
  3. Choose Option 1 (Custom Demo), Option 2 (7 Unit Tests), or Option 3
     (Performance Benchmarks for your report table).

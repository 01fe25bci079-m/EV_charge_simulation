/**
 * ============================================================================
 * File          : server.js
 * Purpose       : Optional local Node.js web server that connects the browser
 *                 simulation (index.html) directly to the compiled C++ program
 *                 (ev_scheduler / ev_scheduler.exe).
 *
 * What this file does:
 *   1. Serves index.html, style.css, script.js, and ev_scheduler.cpp on
 *      http://localhost:3000
 *   2. Exposes POST /api/schedule which spawns the compiled C++ executable
 *      with the "--json" flag, feeds the EV requests to C++ via stdin, and
 *      returns the exact C++ JSON result back to the browser.
 *   3. Requires ZERO external npm packages (uses built-in Node modules only).
 *
 * How to run:
 *   Step 1: Compile C++ ->  g++ -std=c++17 -O2 ev_scheduler.cpp -o ev_scheduler
 *   Step 2: Start server -> node server.js
 *   Step 3: Open browser -> http://localhost:3000
 * ============================================================================
 */

const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const PORT = 3000;
const ROOT_DIR = __dirname;

// Detect compiled C++ binary name based on Operating System (Windows vs Linux/Mac)
const BINARY_NAME = process.platform === "win32" ? "ev_scheduler.exe" : "ev_scheduler";
const BINARY_PATH = path.join(ROOT_DIR, BINARY_NAME);

// Map file extensions to HTTP Content-Type headers so the browser loads files cleanly
const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".cpp": "text/plain; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

/**
 * Helper: Run the compiled C++ executable with "--json" mode
 * Sends the list of EV requests into C++ standard input (stdin)
 * and resolves with the parsed JSON output from C++ standard output (stdout).
 */
function runCppSolver(requests) {
  return new Promise((resolve, reject) => {
    // Check if the user compiled ev_scheduler.cpp first
    if (!fs.existsSync(BINARY_PATH)) {
      return reject(
        new Error(
          `Compiled C++ binary (${BINARY_NAME}) not found. Run: g++ -std=c++17 -O2 ev_scheduler.cpp -o ev_scheduler`
        )
      );
    }

    // Spawn the native C++ process in JSON bridge mode
    const child = spawn(BINARY_PATH, ["--json"]);
    let stdoutData = "";
    let stderrData = "";

    child.stdout.on("data", (chunk) => {
      stdoutData += chunk.toString();
    });

    child.stderr.on("data", (chunk) => {
      stderrData += chunk.toString();
    });

    child.on("error", (err) => reject(err));

    child.on("close", (code) => {
      if (code !== 0) {
        return reject(new Error(`C++ exited with code ${code}: ${stderrData}`));
      }
      try {
        const parsed = JSON.parse(stdoutData);
        resolve(parsed);
      } catch (parseErr) {
        reject(new Error(`Failed to parse C++ JSON output: ${stdoutData}`));
      }
    });

    // Build standard input format expected by ev_scheduler.cpp:
    // First line: number of requests (n)
    // Next n lines: VehicleID StartTime EndTime
    let stdinPayload = `${requests.length}\n`;
    for (const req of requests) {
      const safeId = String(req.id).replace(/\s+/g, "_");
      stdinPayload += `${safeId} ${req.start} ${req.end}\n`;
    }

    // Write input to C++ stdin and close stdin stream
    child.stdin.write(stdinPayload);
    child.stdin.end();
  });
}

/**
 * Create the HTTP Server
 */
const server = http.createServer((req, res) => {
  // API Endpoint 1: Health check to see if compiled C++ binary is available
  if (req.method === "GET" && req.url === "/api/status") {
    const cppReady = fs.existsSync(BINARY_PATH);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ cppReady, binary: BINARY_NAME }));
    return;
  }

  // API Endpoint 2: Execute the compiled C++ Greedy Interval Partitioning solver
  if (req.method === "POST" && req.url === "/api/schedule") {
    let body = "";
    req.on("data", (chunk) => {
      body += chunk.toString();
    });

    req.on("end", async () => {
      try {
        const payload = JSON.parse(body);
        const requests = Array.isArray(payload.requests) ? payload.requests : [];
        const cppResult = await runCppSolver(requests);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify(cppResult));
      } catch (err) {
        res.writeHead(500, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: err.message }));
      }
    });
    return;
  }

  // Static File Server: Serve index.html, style.css, script.js, etc.
  const cleanUrl = req.url === "/" ? "/index.html" : req.url.split("?")[0];
  const filePath = path.join(ROOT_DIR, cleanUrl);

  // Prevent directory traversal attacks
  if (!filePath.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (err, content) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("404 Not Found");
      return;
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, { "Content-Type": MIME_TYPES[ext] || "application/octet-stream" });
    res.end(content);
  });
});

// Start listening on port 3000
server.listen(PORT, () => {
  console.log("========================================================");
  console.log(` Smart EV Charging DAA Simulation Server is LIVE!`);
  console.log(` Open in Browser : http://localhost:${PORT}`);
  console.log(
    ` Native C++ Core : ${
      fs.existsSync(BINARY_PATH)
        ? "DETECTED (" + BINARY_NAME + ")"
        : "NOT COMPILED YET (will use browser fallback until compiled)"
    }`
  );
  console.log("========================================================");
});

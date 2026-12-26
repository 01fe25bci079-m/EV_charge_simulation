/*
 * ============================================================================
 * Project Title : Smart EV Charging Station Slot Allocation
 * Algorithm     : Greedy Interval Partitioning with Min-Heap (Priority Queue)
 * Course        : Design and Analysis of Algorithms Lab (26ECSC205 / 26ECAC204)
 * Language      : C++17
 *
 * What this program does:
 *   Given 'n' Electric Vehicle (EV) charging requests, where each request has
 *   an arrival (start) time and a departure (end) time, this program finds the
 *   MINIMUM number of charging stations needed so that NO two vehicles overlap
 *   at the same station, and outputs the exact schedule for every station.
 *
 * Time Complexity  : Theta(n log n)  [Sorting: O(n log n), Min-Heap: O(n log k)]
 * Space Complexity : O(n)            [Stores n requests and at most n stations]
 *
 * How to compile:
 *   g++ -std=c++17 -O2 ev_scheduler.cpp -o ev_scheduler
 *
 * How to run:
 *   ./ev_scheduler          (Interactive menu: Demo, Unit Tests, Benchmarks)
 *   ./ev_scheduler --json   (Used by server.js to power the web simulation)
 * ============================================================================
 */

#include <algorithm>  // For std::sort
#include <cassert>    // For assert() in unit tests
#include <chrono>     // For measuring exact execution time in benchmarks
#include <iomanip>    // For formatted table output (setw, setprecision)
#include <iostream>   // For standard input/output (cin, cout)
#include <queue>      // For std::priority_queue (Min-Heap)
#include <random>     // For generating random datasets during benchmarking
#include <stdexcept>  // For throwing invalid_argument exceptions on bad inputs
#include <string>     // For std::string (Vehicle IDs)
#include <utility>    // For std::pair
#include <vector>     // For std::vector (Dynamic arrays)

using namespace std;

// ----------------------------------------------------------------------------
// DATA STRUCTURE 1: ChargingRequest
// Stores one EV's booking details: ID, arrival time, and departure time.
// ----------------------------------------------------------------------------
struct ChargingRequest {
    string vehicleId; // Unique label for the EV (e.g., "EV1", "EV2")
    int startTime;    // Arrival time (e.g., minutes from midnight or hours)
    int endTime;      // Departure time (must be strictly greater than startTime)
};

// ----------------------------------------------------------------------------
// DATA STRUCTURE 2: TraceStep
// Records each step of the Greedy algorithm so the web simulation can animate
// the exact C++ decisions one by one.
// ----------------------------------------------------------------------------
struct TraceStep {
    string action;         // "REUSE" or "NEW_STATION"
    ChargingRequest req;   // The EV currently being scheduled
    int assignedStation;   // 1-based station number assigned to this EV
    int checkedMinEnd;     // Earliest finish time at top of Min-Heap (-1 if empty)
    int checkedStation;    // Station ID at top of Min-Heap (-1 if empty)
};

// ----------------------------------------------------------------------------
// DATA STRUCTURE 3: AllocationResult
// Holds the complete output returned by the Greedy Interval Partitioning solver.
// ----------------------------------------------------------------------------
struct AllocationResult {
    int totalStations = 0;                          // Minimum stations needed (k)
    vector<vector<ChargingRequest>> stationSchedules; // Schedule per station
    vector<ChargingRequest> sortedRequests;         // Requests after sorting
    vector<TraceStep> trace;                        // Step-by-step decision log
};

// ----------------------------------------------------------------------------
// HELPER FUNCTION: validateRequests
// Checks every EV request to ensure arrival time >= 0 and departure > arrival.
// Throws an exception if invalid data is detected (important for edge-case testing).
// ----------------------------------------------------------------------------
void validateRequests(const vector<ChargingRequest>& requests) {
    for (const auto& req : requests) {
        if (req.startTime < 0 || req.endTime <= req.startTime) {
            throw invalid_argument(
                "Invalid time interval for " + req.vehicleId +
                ": startTime must be >= 0 and endTime must be > startTime."
            );
        }
    }
}

// ----------------------------------------------------------------------------
// CORE ALGORITHM: allocateChargingStations
// Implements Greedy Interval Partitioning using Sorting + Min-Heap.
//
// Step 1: Sort all requests in ascending order of startTime.
// Step 2: Maintain a Min-Heap storing {endTime, stationIndex}.
//         The top of the Min-Heap ALWAYS holds the station that finishes earliest.
// Step 3: For each arriving EV:
//         - If Min-Heap is not empty AND earliestEnd <= current EV's startTime:
//             Reuse that station! Pop it and push {newEndTime, stationIndex}.
//         - Otherwise:
//             All existing stations are busy -> Open a new station!
// ----------------------------------------------------------------------------
AllocationResult allocateChargingStations(vector<ChargingRequest> requests) {
    AllocationResult result;

    // Edge Case: If there are 0 requests, 0 stations are needed.
    if (requests.empty()) {
        return result;
    }

    // Step 0: Validate all input intervals before processing.
    validateRequests(requests);

    // Step 1: Sort EV requests by arrival time (startTime ascending).
    // If two EVs arrive at the same time, sort by earlier departure time.
    // Time complexity of std::sort: O(n log n)
    sort(requests.begin(), requests.end(),
         [](const ChargingRequest& a, const ChargingRequest& b) {
             if (a.startTime != b.startTime) {
                 return a.startTime < b.startTime;
             }
             return a.endTime < b.endTime;
         });

    // Save the sorted list for display/tracing purposes.
    result.sortedRequests = requests;

    // Step 2: Create a Min-Heap (priority_queue with std::greater).
    // Each element is a pair: {finishTime, stationIndex (0-based)}.
    // std::greater ensures the smallest finishTime stays at minHeap.top().
    using StationSlot = pair<int, int>;
    priority_queue<StationSlot, vector<StationSlot>, greater<StationSlot>> minHeap;

    // Step 3: Process every EV in chronological order of arrival.
    for (const auto& req : requests) {
        // Inspect the earliest-finishing station currently in the Min-Heap.
        int topEnd = minHeap.empty() ? -1 : minHeap.top().first;
        int topStation = minHeap.empty() ? -1 : (minHeap.top().second + 1);

        // GREEDY CHECK: Is the earliest-finishing station already free?
        if (!minHeap.empty() && minHeap.top().first <= req.startTime) {
            // YES -> Reuse this charging station!
            int reusedStationIdx = minHeap.top().second;
            minHeap.pop(); // O(log k)

            // Assign the EV to this station's schedule list.
            result.stationSchedules[reusedStationIdx].push_back(req);

            // Push the station back into the Min-Heap with its updated end time.
            minHeap.push({req.endTime, reusedStationIdx}); // O(log k)

            // Record this step for trace/visualization.
            result.trace.push_back({
                "REUSE", req, reusedStationIdx + 1, topEnd, topStation
            });
        } else {
            // NO -> Every active station is busy. Open a brand-new station.
            int newStationIdx = result.totalStations++;

            // Create a new schedule list starting with this EV.
            result.stationSchedules.push_back({req});

            // Push the new station into the Min-Heap.
            minHeap.push({req.endTime, newStationIdx}); // O(log k)

            // Record this step for trace/visualization.
            result.trace.push_back({
                "NEW_STATION", req, newStationIdx + 1, topEnd, topStation
            });
        }
    }

    return result;
}

// ----------------------------------------------------------------------------
// VERIFICATION HELPER: verifyNoOverlaps
// Scans every station's schedule to prove that no two vehicles overlap in time.
// Used inside our automated unit tests to guarantee schedule correctness.
// ----------------------------------------------------------------------------
bool verifyNoOverlaps(const AllocationResult& result) {
    for (const auto& station : result.stationSchedules) {
        for (size_t i = 1; i < station.size(); ++i) {
            // Previous EV must finish on or before the next EV starts.
            if (station[i - 1].endTime > station[i].startTime) {
                return false;
            }
        }
    }
    return true;
}

// ----------------------------------------------------------------------------
// DISPLAY HELPER: printSchedule
// Prints the minimum station count and station-by-station schedule neatly.
// ----------------------------------------------------------------------------
void printSchedule(const AllocationResult& result) {
    cout << "\n=============================================\n";
    cout << " Minimum Charging Stations Required: " << result.totalStations << "\n";
    cout << "=============================================\n";

    for (int i = 0; i < result.totalStations; ++i) {
        cout << " Station " << (i + 1) << " : ";
        for (size_t j = 0; j < result.stationSchedules[i].size(); ++j) {
            const auto& req = result.stationSchedules[i][j];
            cout << req.vehicleId << " [" << req.startTime << " - " << req.endTime << "]";
            if (j + 1 < result.stationSchedules[i].size()) {
                cout << "  -->  ";
            }
        }
        cout << "\n";
    }
}

// ----------------------------------------------------------------------------
// AUTOMATED UNIT TEST SUITE (7 Normal + Edge Cases)
// Verifies correctness across empty input, single EV, exact boundary reuse,
// worst-case full overlap, unsorted inputs, duplicate intervals, and bad input.
// ----------------------------------------------------------------------------
void runUnitTests() {
    cout << "\n================ RUNNING UNIT TESTS ================\n";

    // Test 1: Empty input -> Expect 0 stations
    {
        auto res = allocateChargingStations({});
        assert(res.totalStations == 0);
        cout << "[PASS] Test 1: Empty input (0 requests -> 0 stations)\n";
    }

    // Test 2: Single EV -> Expect 1 station
    {
        auto res = allocateChargingStations({{"EV1", 10, 20}});
        assert(res.totalStations == 1 && verifyNoOverlaps(res));
        cout << "[PASS] Test 2: Single request (1 request -> 1 station)\n";
    }

    // Test 3: Back-to-back boundary (endTime == next startTime) -> Expect 1 station
    {
        auto res = allocateChargingStations({
            {"EV1", 8, 10}, {"EV2", 10, 12}, {"EV3", 12, 15}
        });
        assert(res.totalStations == 1 && verifyNoOverlaps(res));
        cout << "[PASS] Test 3: Back-to-back boundary reuse (3 EVs -> 1 station)\n";
    }

    // Test 4: Worst-case all overlapping -> Expect 4 stations
    {
        auto res = allocateChargingStations({
            {"EV1", 9, 12}, {"EV2", 9, 11}, {"EV3", 10, 13}, {"EV4", 10, 12}
        });
        assert(res.totalStations == 4 && verifyNoOverlaps(res));
        cout << "[PASS] Test 4: All overlapping worst case (4 EVs -> 4 stations)\n";
    }

    // Test 5: Unsorted mixed real-world schedule -> Expect 2 stations
    {
        auto res = allocateChargingStations({
            {"EV1", 11, 14}, {"EV2", 9, 11}, {"EV3", 10, 12},
            {"EV4", 13, 15}, {"EV5", 9, 10}, {"EV6", 12, 13}
        });
        assert(res.totalStations == 2 && verifyNoOverlaps(res));
        cout << "[PASS] Test 5: Unsorted mixed schedule (6 EVs -> 2 stations)\n";
    }

    // Test 6: Identical duplicate time slots -> Expect 3 stations
    {
        auto res = allocateChargingStations({
            {"EV1", 14, 16}, {"EV2", 14, 16}, {"EV3", 14, 16}
        });
        assert(res.totalStations == 3 && verifyNoOverlaps(res));
        cout << "[PASS] Test 6: Identical duplicate intervals (3 EVs -> 3 stations)\n";
    }

    // Test 7: Invalid interval (start >= end) -> Expect exception caught
    {
        bool exceptionCaught = false;
        try {
            allocateChargingStations({{"EV_BAD", 15, 12}});
        } catch (const invalid_argument&) {
            exceptionCaught = true;
        }
        assert(exceptionCaught);
        cout << "[PASS] Test 7: Invalid interval safely rejected\n";
    }

    cout << "----------------------------------------------------\n";
    cout << "Result: ALL 7 UNIT TESTS PASSED SUCCESSFULLY!\n";
}

// ----------------------------------------------------------------------------
// EMPIRICAL PERFORMANCE BENCHMARK
// Measures actual execution time using <chrono> across growing input sizes (n)
// so we can compare real runtime against theoretical Theta(n log n) complexity.
// ----------------------------------------------------------------------------
void runBenchmarks() {
    cout << "\n============= PERFORMANCE BENCHMARK =============\n";
    vector<int> inputSizes = {1000, 5000, 10000, 50000, 100000, 200000};

    // Fixed random seed (42) ensures reproducible benchmark data.
    mt19937 rng(42);
    uniform_int_distribution<int> startDist(0, 1320); // Arrival: 00:00 to 22:00
    uniform_int_distribution<int> durDist(15, 120);   // Charge duration: 15-120 min

    cout << left << setw(15) << "Input Size (n)"
         << setw(18) << "Stations Used"
         << setw(20) << "Execution Time (ms)" << "\n";
    cout << string(53, '-') << "\n";

    for (int n : inputSizes) {
        vector<ChargingRequest> dataset;
        dataset.reserve(n);

        // Generate 'n' random EV charging bookings.
        for (int i = 0; i < n; ++i) {
            int s = startDist(rng);
            int e = s + durDist(rng);
            dataset.push_back({"EV" + to_string(i + 1), s, e});
        }

        // Measure only the core algorithm execution time.
        auto startClock = chrono::high_resolution_clock::now();
        AllocationResult res = allocateChargingStations(dataset);
        auto endClock = chrono::high_resolution_clock::now();

        chrono::duration<double, milli> elapsedMs = endClock - startClock;

        cout << left << setw(15) << n
             << setw(18) << res.totalStations
             << fixed << setprecision(3) << elapsedMs.count() << "\n";
    }
}

// ----------------------------------------------------------------------------
// INTERACTIVE DEMO MODE
// Lets the user type custom EV bookings in the terminal and see the schedule.
// ----------------------------------------------------------------------------
void runCustomDemo() {
    int n;
    cout << "\nEnter number of EV charging requests: ";
    if (!(cin >> n) || n < 0) {
        cerr << "Invalid input.\n";
        return;
    }

    vector<ChargingRequest> requests;
    requests.reserve(n);
    cout << "Enter VehicleID StartTime EndTime (example: EV1 9 11):\n";
    for (int i = 0; i < n; ++i) {
        ChargingRequest req;
        cin >> req.vehicleId >> req.startTime >> req.endTime;
        requests.push_back(req);
    }

    try {
        AllocationResult res = allocateChargingStations(requests);
        printSchedule(res);
    } catch (const exception& ex) {
        cerr << "Error: " << ex.what() << "\n";
    }
}

// ----------------------------------------------------------------------------
// JSON CLI MODE (--json)
// Allows server.js to invoke this compiled C++ executable directly and receive
// structured JSON containing the exact schedule, trace steps, and runtime.
// ----------------------------------------------------------------------------
string escapeJson(const string& s) {
    string out;
    for (char c : s) {
        if (c == '"') out += "\\\"";
        else if (c == '\\') out += "\\\\";
        else out += c;
    }
    return out;
}

void runJsonBridgeMode() {
    int n;
    if (!(cin >> n)) {
        cout << "{\"error\":\"Invalid input count\"}\n";
        return;
    }

    vector<ChargingRequest> requests;
    requests.reserve(n);
    for (int i = 0; i < n; ++i) {
        ChargingRequest req;
        cin >> req.vehicleId >> req.startTime >> req.endTime;
        requests.push_back(req);
    }

    try {
        auto t0 = chrono::high_resolution_clock::now();
        AllocationResult res = allocateChargingStations(requests);
        auto t1 = chrono::high_resolution_clock::now();
        double elapsedMs = chrono::duration<double, milli>(t1 - t0).count();

        cout << "{\n";
        cout << "  \"engine\": \"Native C++17 (ev_scheduler.cpp)\",\n";
        cout << "  \"totalStations\": " << res.totalStations << ",\n";
        cout << "  \"elapsedMs\": " << fixed << setprecision(4) << elapsedMs << ",\n";

        // Output sorted requests
        cout << "  \"sortedRequests\": [";
        for (size_t i = 0; i < res.sortedRequests.size(); ++i) {
            const auto& r = res.sortedRequests[i];
            cout << "{\"id\":\"" << escapeJson(r.vehicleId)
                 << "\",\"start\":" << r.startTime
                 << ",\"end\":" << r.endTime << "}";
            if (i + 1 < res.sortedRequests.size()) cout << ",";
        }
        cout << "],\n";

        // Output step-by-step trace
        cout << "  \"trace\": [";
        for (size_t i = 0; i < res.trace.size(); ++i) {
            const auto& st = res.trace[i];
            cout << "{\"action\":\"" << st.action
                 << "\",\"id\":\"" << escapeJson(st.req.vehicleId)
                 << "\",\"start\":" << st.req.startTime
                 << ",\"end\":" << st.req.endTime
                 << ",\"assignedStation\":" << st.assignedStation
                 << ",\"checkedMinEnd\":" << st.checkedMinEnd
                 << ",\"checkedStation\":" << st.checkedStation << "}";
            if (i + 1 < res.trace.size()) cout << ",";
        }
        cout << "]\n}\n";
    } catch (const exception& ex) {
        cout << "{\"error\":\"" << escapeJson(ex.what()) << "\"}\n";
    }
}

// ----------------------------------------------------------------------------
// MAIN ENTRY POINT
// Supports both "--json" (for web server integration) and interactive menu mode.
// ----------------------------------------------------------------------------
int main(int argc, char* argv[]) {
    if (argc > 1 && string(argv[1]) == "--json") {
        runJsonBridgeMode();
        return 0;
    }

    int choice;
    cout << "====================================================\n";
    cout << " Smart EV Charging Station Slot Allocation (C++17)  \n";
    cout << " Algorithm: Greedy Interval Partitioning + Min-Heap \n";
    cout << "====================================================\n";
    cout << "1. Run Custom Input Demo\n";
    cout << "2. Run Automated Unit Tests (7 Cases)\n";
    cout << "3. Run Execution Time Benchmarks\n";
    cout << "4. Run Both Unit Tests & Benchmarks\n";
    cout << "Enter your choice (1-4): ";

    if (!(cin >> choice)) return 0;

    switch (choice) {
        case 1: runCustomDemo(); break;
        case 2: runUnitTests(); break;
        case 3: runBenchmarks(); break;
        case 4:
            runUnitTests();
            runBenchmarks();
            break;
        default:
            cout << "Invalid choice. Please run again and select 1-4.\n";
    }
    return 0;
}

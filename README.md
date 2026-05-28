# HandCursor - Real-Time Webcam Hand Gesture Controller & Virtual Mouse System

HandCursor is an interactive, hands-free computer-vision gesture controller and virtual mouse simulator. Utilizing low-latency hand tracking, computer-vision skeletal mapping, and advanced signal processing, HandCursor translates physical hand gestures directly into cursor movements, finger clicks, scroll streams, and draw controls right inside the browser.

Ideal for accessibility integration, human-computer interaction (HCI) research, and touchless interfaces, HandCursor combines precision signal-filtering algorithms with real-time feedback widgets inside a responsive, modern dashboard.

---

## 🌟 Key Features

### 1. 21-Node Skeletal Hand Tracker
*   **MediaPipe Integration**: Utilizes CPU/GPU-accelerated landmark estimation to capture a live 21-node hand skeleton, tracking wrist coordinates, knuckles, and individual fingertip coordinates.
*   **Interactive Hand Simulator fallback**: If you disable the camera or don't have webcam access, a fully reactive SVG skeletal hand simulator instantly takes over, showing bone pathways, knuckle movements, active state transitions, and live pinch calculations.
*   **Unified Gesture Engine**: Detects several natural hand postures:
    *   `MOVE` / `HOVER`: Relaxed open palm to hover and control pointer positions.
    *   `LEFT_CLICK`: Precise pinching of the thumb and index finger to execute select events.
    *   `DRAG`: Holding active pinches to draw on the interactive whiteboard canvas or drag desktop target nodes.
    *   `FIST`: Clenched fist pose to perform system macros or special interactions.

### 2. Dual-Stage Signal Smoothing & Calibration
*   **Tremor Filtering**: Coordinates stream through an **Exponential Moving Average (EMA)** stabilizer and a multi-dimensional **Kalman Filter** to damp high-frequency hand tremors.
*   **Velocity-Adaptive Smoothing**:
    *   *Low hand speeds*: Decreases the filter coefficient to deliver smooth, calligraphy-like ink output on the canvas and pixel-perfect pointing.
    *   *High hand swipes*: Dynamically scales the alpha coefficient up to `0.85` for zero-lag high-speed cursor tracking across the monitor bounds.
*   **Dynamic Pointer Acceleration**: Measures hand swipe velocity to intelligently scale custom multiplier ratios from `0.75x` damping to `1.70x` amplification, simulating native operability curves of professional desktop operating systems.

### 3. Stability Monitors & Telemetry Insights
*   **Real-time Waveform Charts**: Plots X-axis coordinates, Y-axis coordinates, and peak-to-peak variance profiles on a rolling chart to audit tracking stability.
*   **Detailed Metrics Breakdown**: Live displays of tracking confidence, finger pinch metrics, coordinate stream logs, frame rendering times, and operational presets (Smooth, Fast, Ultra Tracking).

### 4. Interactive Training Exercises
*   An interactive calibration and validation clinic measuring drag accuracy, target tap times, average pinch distance, and response latencies to hone user movement mechanics.

---

## 📂 Codebase Architecture

The application is highly modular and written in clean TypeScript:

*   `src/App.tsx`: Central coordinator managing global configurations, state machines, gesture events, coordinates mapping, and main workspace containers.
*   `src/components/MainOverlay.tsx`: Interactive dashboard displaying control sliders, telemetry console logs, and coordinate monitors.
*   `src/components/WebcamTracker.tsx`: Embeds MediaPipe webcam loops with fallback 21-node flat SVG tracker components.
*   `src/components/SimulatorFace.tsx`: Direct SVG bone-link drawer rendering knuckles, curled fingers, and active pinches automatically.
*   `src/components/GazeCursor.tsx`: Renders the high-performance dynamic cursor with click rings and dragging pulses.
*   `src/components/GazeStabilityChart.tsx`: Stability waveform displaying raw vs. smoothed vector feeds.
*   `src/components/BlinkTraining.tsx`: Interactive hand control calibration target practice.
*   `src/utils/filter.ts`: Math engine including the Kalman tracking filter and velocity controllers.
*   `src/types.ts`: Structured schemas for settings, coordinate vectors, and gesture states.

---

## 🚀 Getting Started

### Prerequisites
Make sure you have [Node.js](https://nodejs.org/) (v18 or higher) installed on your system.

1.  **Install Dependencies**:
    ```bash
    npm install
    ```

2.  **Start Dev Server**:
    ```bash
    npm run dev
    ```
    Once started, open your container or browser tab at `http://localhost:3000`.

3.  **Run Code Linter**:
    ```bash
    npm run lint
    ```

4.  **Create Production Build**:
    ```bash
    npm run build
    ```

---

## ⚡ Netlify Deployment Config

The repository is built out-of-the-box for high-performance CDN deployment on Netlify.

### Configuration (`netlify.toml`)
Includes a preconfigured routing fallback configuration to preserve SPA navigation, clickjacking protections, and asset cache-control headers:

```toml
[build]
  command = "npm run build"
  publish = "dist"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200

[[headers]]
  for = "/*"
  [headers.values]
    X-Content-Type-Options = "nosniff"
    X-XSS-Protection = "1; mode=block"
    Referrer-Policy = "strict-origin-when-cross-origin"

[[headers]]
  for = "/assets/*"
  [headers.values]
    Cache-Control = "public, max-age=31536000, immutable"
```

### Option A: Deployment via Netlify CLI-driven CLI
1. Install globally:
   ```bash
   npm install -g netlify-cli
   ```
2. Log in to your account:
   ```bash
   netlify login
   ```
3. Initialize the directory structure:
   ```bash
   netlify init
   ```
4. Build and push production version live:
   ```bash
   netlify deploy --prod
   ```

### Option B: Web Dashboard manual deploy
1. Compile your app by executing `npm run build`. This generates the compiled web client inside the `/dist` directory.
2. Sign in at the [Netlify App Dashboard](https://app.netlify.com/).
3. Drag the local compiled `/dist` folder onto the browser interface to instantly launch your hands-free hand gesture tracking interface.

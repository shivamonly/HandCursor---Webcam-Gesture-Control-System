import { useState, useEffect, useRef } from 'react';
import { HandCursorConfig, HandCursorState, GestureEvent, GestureType, Point3D } from './types';
import { GazeSmoother } from './utils/filter';
import { MainOverlay } from './components/MainOverlay';
import { GazeCursor } from './components/GazeCursor';
import { Eye, Hand, Sparkles, Github, AppWindow } from 'lucide-react';

const DEFAULT_CONFIG: HandCursorConfig = {
  camera: {
    index: 0,
    width: 640,
    height: 480,
    fps: 30,
    flipHorizontal: true
  },
  tracking: {
    emaAlpha: 0.06,
    kalmanProcessNoise: 0.01,
    kalmanMeasurementNoise: 2.5,
    sensitivity: 1.3,
    velocityThreshold: 15
  },
  gestures: {
    leftClickThreshold: 0.15,
    rightClickHoldMs: 400,
    dragHoldMs: 400,
    scrollSensitivity: 1.2,
    cooldownMs: 250
  },
  ui: {
    showOverlay: true,
    showSkeleton: true,
    showFps: true,
    audioFeedback: true,
    speedPreset: 'normal'
  }
};

export default function App() {
  const [config, setConfig] = useState<HandCursorConfig>(DEFAULT_CONFIG);
  const [useSimMode, setUseSimMode] = useState<boolean>(true);

  const [gazeState, setGazeState] = useState<HandCursorState>({
    x: window.innerWidth / 2,
    y: window.innerHeight / 2,
    rawX: window.innerWidth / 2,
    rawY: window.innerHeight / 2,
    confidence: 1.0,
    isTracking: true,
    handPresent: true,
    gesture: 'MOVE',
    landmarks: Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 })),
    fps: 30,
    pinchDistance: 1.0,
    isDraggingState: false
  });

  const [events, setEvents] = useState<GestureEvent[]>([]);
  
  // Filters and math references
  const smootherRef = useRef(new GazeSmoother());
  const fpsFrameCountRef = useRef(0);
  const fpsLastTimeRef = useRef(Date.now());
  const [currentFps, setCurrentFps] = useState(30);

  const prevGxRef = useRef<number | null>(null);
  const prevGyRef = useRef<number | null>(null);

  // Add system telemetry console log helper
  const addEvent = (type: GestureEvent['type'], message: string) => {
    const timestamp = new Date().toLocaleTimeString('en-US', {
      hour12: false,
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    const newEvent: GestureEvent = {
      id: `${Date.now()}-${Math.random()}`,
      type,
      message,
      timestamp,
    };
    setEvents((prev) => [newEvent, ...prev].slice(0, 80)); // limit logs to 80 records
  };

  // Setup initial notifications
  useEffect(() => {
    addEvent('INFO', 'HandCursor HCI gesture recognition pipeline active.');
    addEvent('INFO', 'Ready to map fingertip vectors. Move mouse or enable Webcam.');
  }, []);

  // Update dynamic FPS metrics
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      const elapsed = now - fpsLastTimeRef.current;
      if (elapsed >= 1000) {
        const measuredFps = (fpsFrameCountRef.current / elapsed) * 1000;
        setCurrentFps(Math.round(measuredFps));
        fpsFrameCountRef.current = 0;
        fpsLastTimeRef.current = now;

        setGazeState((prev) => ({ ...prev, fps: Math.round(measuredFps) }));
      }
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  // Sync filter parameters to the GazeSmoother instance
  useEffect(() => {
    smootherRef.current.setParams(
      config.tracking.emaAlpha,
      config.tracking.kalmanProcessNoise,
      config.tracking.kalmanMeasurementNoise
    );
  }, [config.tracking]);

  // Handle dwell progress feedback animations emitted from MainOverlay triggers
  useEffect(() => {
    const handleDwellUpdate = (e: any) => {
      const { progress, isActive } = e.detail;
      // You can implement custom animation scaling inside custom cursors here
    };
    window.addEventListener('gazeui-dwell-update', handleDwellUpdate);
    return () => window.removeEventListener('gazeui-dwell-update', handleDwellUpdate);
  }, []);

  // Callback mapping real hand tracker telemetry outputs.
  // Called by WebcamTracker on Results.
  const handleWebcamUpdate = (
    gx: number, 
    gy: number, 
    ear: number, // left click simulated float
    gesture: GestureType,
    landmarks: Point3D[],
    pinchVal: number
  ) => {
    setUseSimMode(false); // webcam active override
    fpsFrameCountRef.current++;

    // Calculate instantaneous raw hand movement speed (in screen pixel units)
    const prevGx = prevGxRef.current !== null ? prevGxRef.current : gx;
    const prevGy = prevGyRef.current !== null ? prevGyRef.current : gy;
    prevGxRef.current = gx;
    prevGyRef.current = gy;

    const dx = gx - prevGx;
    const dy = gy - prevGy;
    const rawSpeed = Math.sqrt(dx * dx + dy * dy);

    // Pointer acceleration multiplier: scales from 0.75x (slow, precise hand movement) up to 1.70x (fast swipe)
    const speedFactor = Math.min(1.0, rawSpeed / 40); // saturate at 40px of screen movement per frame
    const accelMultiplier = 0.75 + speedFactor * 0.95; // 0.75x (precise) to 1.70x (accel)

    const isDrawingOrClicking = gesture === 'LEFT_CLICK' || gesture === 'DRAG' || gesture === 'FIST';
    
    // Dynamic sensitivity scaling
    const baseSens = config.tracking.sensitivity;
    const sens = isDrawingOrClicking 
      ? Math.max(1.1, baseSens * 0.65) * (0.90 + speedFactor * 0.30) // narrow scale range for consistent drawing stroke lines
      : baseSens * accelMultiplier;

    let targetX = (gx - window.innerWidth / 2) * sens + window.innerWidth / 2;
    let targetY = (gy - window.innerHeight / 2) * sens + window.innerHeight / 2;

    // Boundary constraints
    targetX = Math.max(10, Math.min(window.innerWidth - 10, targetX));
    targetY = Math.max(10, Math.min(window.innerHeight - 10, targetY));

    // Dynamic smoothing filter parameter adjustments
    if (isDrawingOrClicking) {
      // Extremely responsive calligraphy stabilizer:
      // Lower speed -> smaller alpha (0.035) for incredible fluid curvature and zero ripple jitter.
      // Higher speed -> larger alpha (0.24) to track rapid strokes with zero lag.
      const drawingAlpha = 0.035 + speedFactor * 0.205;
      smootherRef.current.setParams(drawingAlpha, 0.003, 3.0);
    } else {
      // Standard pointer navigation adjustments
      const movingAlpha = config.tracking.emaAlpha + (0.75 - config.tracking.emaAlpha) * speedFactor;
      const kalmanNoise = config.tracking.kalmanProcessNoise + (0.08 - config.tracking.kalmanProcessNoise) * speedFactor;
      smootherRef.current.setParams(
        movingAlpha,
        kalmanNoise,
        config.tracking.kalmanMeasurementNoise
      );
    }

    // Spatial filtering
    const [smoothX, smoothY] = smootherRef.current.update(targetX, targetY);

    setGazeState((prev) => {
      const state: HandCursorState = {
        ...prev,
        rawX: targetX,
        rawY: targetY,
        x: smoothX,
        y: smoothY,
        gesture,
        landmarks,
        pinchDistance: pinchVal,
        handPresent: true,
        isDraggingState: gesture === 'DRAG' || gesture === 'FIST'
      };
      return state;
    });

    // Fire log events
    if (gesture !== gazeState.gesture && gesture !== 'UNKNOWN') {
      addEvent(
        gesture === 'LEFT_CLICK' ? 'LEFT_CLICK' : 
        gesture === 'RIGHT_CLICK' ? 'RIGHT_CLICK' : 
        gesture === 'SCROLL' ? 'SCROLL' : 'MOVE',
        `Acquired gesture: ${gesture}`
      );
    }
  };

  // Simulated Mouse to Hand mappings when useSimMode is active.
  // This turns standard trackpads and mouse coordinates into seamless gestures.
  useEffect(() => {
    if (!useSimMode) return;

    const handleMouseMove = (e: MouseEvent) => {
      fpsFrameCountRef.current++;

      const mouseX = e.clientX;
      const mouseY = e.clientY;

      // Map coordinates through smoothers
      const [smoothX, smoothY] = smootherRef.current.update(mouseX, mouseY);

      setGazeState((prev) => ({
        ...prev,
        rawX: mouseX,
        rawY: mouseY,
        x: smoothX,
        y: smoothY,
        handPresent: true,
        isTracking: true
      }));
    };

    // Simulate clicking as Pinch actions
    const handleMouseDown = () => {
      setGazeState((prev) => ({
        ...prev,
        gesture: 'LEFT_CLICK',
        pinchDistance: 0.08,
        isDraggingState: true
      }));
      addEvent('LEFT_CLICK', 'Sim: Pinch-Click (Left) gesture triggered via mouse press');
    };

    const handleMouseUp = () => {
      setGazeState((prev) => ({
        ...prev,
        gesture: 'MOVE',
        pinchDistance: 1.0,
        isDraggingState: false
      }));
    };

    const handleWheel = (e: WheelEvent) => {
      setGazeState((prev) => ({
        ...prev,
        gesture: 'SCROLL'
      }));
      // Auto return to MOVE state after scroll cooldown pulse
      setTimeout(() => {
        setGazeState((prev) => ({ ...prev, gesture: 'MOVE' }));
      }, 400);
    };

    window.addEventListener('mousemove', handleMouseMove);
    window.addEventListener('mousedown', handleMouseDown);
    window.addEventListener('mouseup', handleMouseUp);
    window.addEventListener('wheel', handleWheel);

    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mousedown', handleMouseDown);
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('wheel', handleWheel);
    };
  }, [useSimMode, gazeState.gesture]);

  return (
    <main className="min-h-screen relative bg-[#F5F5F3] text-[#121212] flex flex-col font-sans selection:bg-black/10 select-none pb-12">
      
      {/* Structural subtle grids decoration */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,rgba(18,18,18,0.02)_1px,transparent_1px),linear-gradient(to_bottom,rgba(18,18,18,0.02)_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />
      <div className="absolute left-1/2 top-0 bottom-0 w-[1px] bg-black/5 pointer-events-none" />

      {/* Modern, elegant neubrutalist header */}
      <header className="relative w-full border-b border-black bg-white px-6 py-4 flex items-center justify-between z-40 shadow-sm pointer-events-auto">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded bg-black text-white flex items-center justify-center border border-black shadow-[2px_2px_0px_0px_rgba(34,211,238,1)]">
            <Hand className="w-4 h-4 text-cyan-400 rotate-12" />
          </div>
          <div className="space-y-0.5 select-none">
            <h1 className="text-xs font-mono font-black tracking-widest text-black leading-none uppercase">
              HandCursor Systems
            </h1>
            <p className="text-[9px] font-mono text-slate-400 uppercase font-bold">Webcam Hand Gesture HCI Controller</p>
          </div>
        </div>

        {/* Ambient telemetry light guides */}
        <div className="flex items-center gap-6 text-[10px] font-mono select-none">
          <div className="hidden sm:flex items-center gap-1.5 border-b border-black/15 pb-0.5">
            <span className="w-2 h-2 rounded-full bg-cyan-500 animate-pulse" />
            <span className="text-cyan-600 font-extrabold font-mono uppercase">GESTURE_BUS: RUNNING</span>
          </div>
          <div className="hidden sm:flex items-center gap-1.5 border-b border-black/15 pb-0.5 font-bold text-black uppercase">
            <span>INPUT: {useSimMode ? 'MOUSE SIM DISPATCH' : 'MEDIA_PIPE CV STREAM'}</span>
          </div>
        </div>
      </header>

      {/* Main Orchestrated OS Panel */}
      <div className="flex-1 w-full max-w-7xl mx-auto px-6 py-8 relative z-20 pointer-events-auto">
        <MainOverlay
          gazeState={{ ...gazeState, fps: currentFps }}
          config={config}
          setConfig={setConfig}
          events={events}
          addEvent={addEvent}
          useSimMode={useSimMode}
          setUseSimMode={setUseSimMode}
          clearLogs={() => setEvents([])}
          onGazeUpdate={handleWebcamUpdate}
        />
      </div>

      {/* Custom responsive hovering gaze cursor pointer indicator */}
      <GazeCursor
        x={gazeState.x}
        y={gazeState.y}
        gesture={gazeState.gesture}
        isDragging={gazeState.isDraggingState}
        handPresent={gazeState.handPresent}
        isTracking={gazeState.isTracking}
      />

      {/* Helper guide modal panel if simulated mode is active */}
      {useSimMode && (
        <div className="fixed bottom-6 left-6 bg-white p-4 max-w-[320px] z-30 border border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] pointer-events-auto select-none">
          <div className="flex gap-1.5 items-center text-black font-black uppercase text-xs tracking-widest mb-1 pb-1 border-b border-black/10 font-mono">
            <AppWindow className="w-4 h-4 text-cyan-600 animate-pulse" />
            <span>MOCK GESTURE DRIVER</span>
          </div>
          <p className="text-[9px] font-mono leading-relaxed text-slate-500 uppercase">
            Move your trackpad or mouse to navigate the cursor with inertia. Click to emit a pinch click (`LEFT_CLICK`). Scroll your wheel to inject vertical wave (`SCROLL`) events during training stages.
          </p>
        </div>
      )}

      {/* Progressive Developer Footer */}
      <footer className="w-full max-w-7xl mx-auto px-6 mt-12 py-5 border-t border-black/10 flex flex-col sm:flex-row items-center justify-between gap-4 relative z-20 font-mono text-[9.5px] text-slate-400 uppercase select-none">
        <div className="font-bold text-zinc-500">
          <span>© {new Date().getFullYear()} HANDCURSOR HCI SYSTEMS</span>
        </div>
        <div className="flex items-center gap-2">
          <span>GITHUB:</span>
          <a
            href="https://github.com/shivamonly"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-2 py-0.5 bg-white border border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:shadow-none hover:translate-x-[1px] hover:translate-y-[1px] text-black font-black transition-all group"
          >
            <Github className="w-3.5 h-3.5 text-black" />
            <span>developer</span>
          </a>
        </div>
      </footer>

    </main>
  );
}
export type { HandCursorConfig, HandCursorState, GestureEvent, GestureType, Point3D };

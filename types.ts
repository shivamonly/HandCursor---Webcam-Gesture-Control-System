export type GestureType = 
  | 'UNKNOWN'
  | 'MOVE' 
  | 'LEFT_CLICK' 
  | 'RIGHT_CLICK' 
  | 'DOUBLE_CLICK' 
  | 'SCROLL' 
  | 'FIST' 
  | 'DRAG' 
  | 'OPEN_PALM' 
  | 'ZOOM_IN' 
  | 'ZOOM_OUT';

export interface HandCursorConfig {
  camera: {
    index: number;
    width: number;
    height: number;
    fps: number;
    flipHorizontal: boolean;
  };
  tracking: {
    emaAlpha: number;               // Smoothing weight for general coordinates
    kalmanProcessNoise: number;     // Kalman state process noise multiplier
    kalmanMeasurementNoise: number; // Kalman sensor variance representation
    sensitivity: number;            // Vector scaling to screen boundary mappings
    velocityThreshold: number;      // Thresh boundary separating slow/fast tracking speeds
  };
  gestures: {
    leftClickThreshold: number;     // Normalized thumb-to-index distance ratio for pinch
    rightClickHoldMs: number;
    dragHoldMs: number;
    scrollSensitivity: number;
    cooldownMs: number;
  };
  ui: {
    showOverlay: boolean;           // Show translucent floating tracker
    showSkeleton: boolean;          // Draw index nodes and connection joints
    showFps: boolean;
    audioFeedback: boolean;
    speedPreset: 'precise' | 'normal' | 'fast';
  };
}

export interface Point3D {
  x: number;
  y: number;
  z: number;
}

export interface HandCursorState {
  x: number;                        // Stabilized screen cursor X coordinate
  y: number;                        // Stabilized screen cursor Y coordinate
  rawX: number;                     // Raw camera-mapped cursor X coordinate
  rawY: number;                     // Raw camera-mapped cursor Y coordinate
  confidence: number;               // MediaPipe model tracking confidence limit [0-1]
  isTracking: boolean;              // Core tracker operational active session state
  handPresent: boolean;             // Webcam frame hand acquisition flag
  gesture: GestureType;             // Active classified gesture event designation
  landmarks: Point3D[];             // Array of 21 relative coordinate landmark joints
  fps: number;                      // Real-time calculation loop tickrate (Hz)
  pinchDistance: number;            // Current dynamic thumb-to-index pinch distance
  isDraggingState: boolean;         // Hold lock for physical drag operations
}

export interface GestureEvent {
  id: string;
  type: 'MOVE' | 'LEFT_CLICK' | 'RIGHT_CLICK' | 'DOUBLE_CLICK' | 'SCROLL' | 'DRAG' | 'ZOOM' | 'INFO' | 'WARNING';
  message: string;
  timestamp: string;
}

export interface InteractiveWidget {
  id: string;
  label: string;
  x: number;                        // Positioning layout percentages on grid sandbox
  y: number;
  w: number;
  h: number;
  color: string;
  action: () => void;
}

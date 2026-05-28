import React, { useEffect, useRef, useState } from 'react';
import { Camera, RefreshCw, Eye, EyeOff, AlertTriangle, CheckCircle, Info, Sliders, Settings } from 'lucide-react';
import { GestureType, Point3D } from '../types';
import { SimulatorFace } from './SimulatorFace';

interface WebcamTrackerProps {
  onGazeUpdate: (gx: number, gy: number, ear: number, gesture: GestureType, landmarks: Point3D[], pinchVal: number) => void;
  isActive: boolean;
  useSimMode: boolean;
  leftClickThreshold: number;
  currentGesture?: GestureType;
  pinchDistance?: number;
}

export const WebcamTracker: React.FC<WebcamTrackerProps> = ({ 
  onGazeUpdate, 
  isActive,
  useSimMode,
  leftClickThreshold,
  currentGesture = 'MOVE',
  pinchDistance = 1.0,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [mediaPipeStatus, setMediaPipeStatus] = useState<'unloaded' | 'loading' | 'loaded' | 'failed'>('unloaded');
  const [diagnosticText, setDiagnosticText] = useState<string>('Align hand in front of camera to target trackers');

  // Tracking details
  const [frameFps, setFrameFps] = useState(30);
  const [useRealCamera, setUseRealCamera] = useState(false);
  const [blinkThreshold, setBlinkThreshold] = useState(130);

  // References for animation frames
  const frameCountRef = useRef(0);
  const lastTimeRef = useRef(Date.now());
  const activeSessionIdRef = useRef(0);
  const mediaPipeHandsRef = useRef<any>(null);
  const cameraHelperRef = useRef<any>(null);
  const useRealCameraRef = useRef(useRealCamera);

  // Sync state values to refs
  useEffect(() => {
    useRealCameraRef.current = useRealCamera;
    if (useRealCamera && isActive) {
      startCamera();
    } else {
      stopCamera();
    }
  }, [useRealCamera, isActive]);

  // Load MediaPipe Hands dynamically from CDN
  const loadScript = (src: string) => {
    return new Promise<void>((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) {
        resolve();
        return;
      }
      const script = document.createElement('script');
      script.src = src;
      script.async = true;
      script.crossOrigin = 'anonymous';
      script.onload = () => resolve();
      script.onerror = () => reject(new Error(`Script fail: ${src}`));
      document.head.appendChild(script);
    });
  };

  const initMediaPipe = async () => {
    if (mediaPipeStatus === 'loaded') return;
    setMediaPipeStatus('loading');
    setDiagnosticText('Sourcing AI model scripts from jsDelivr CDN...');
    try {
      // Load standard mediaPipe dependencies
      await loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/camera_utils/camera_utils.js');
      await loadScript('https://cdn.jsdelivr.net/npm/@mediapipe/hands/hands.js');

      const handsConstructor = (window as any).Hands;
      if (!handsConstructor) {
        throw new Error('MediaPipe Hands constructor omitted from global scope.');
      }

      const hands = new handsConstructor({
        locateFile: (file: string) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`
      });

      hands.setOptions({
        maxNumHands: 1,
        modelComplexity: 1,
        minDetectionConfidence: 0.55,
        minTrackingConfidence: 0.55
      });

      hands.onResults(handleMediaPipeResults);
      mediaPipeHandsRef.current = hands;
      setMediaPipeStatus('loaded');
      setDiagnosticText('MediaPipe successfully initialized. Press Enable Live Camera above!');
    } catch (err: any) {
      console.warn('MediaPipe loading failed, falling back to fully functional simulation layer:', err);
      setMediaPipeStatus('failed');
      setDiagnosticText('Model CDN restricted or blocked. Seamlessly running simulation layer.');
    }
  };

  useEffect(() => {
    initMediaPipe();
    return () => {
      stopCamera();
    };
  }, []);

  // Stop camera stream helpers
  const stopCamera = () => {
    if (cameraHelperRef.current) {
      try { cameraHelperRef.current.stop(); } catch(e) {}
      cameraHelperRef.current = null;
    }
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
    }
    setDiagnosticText('Video feed stream stopped.');
  };

  const startCamera = async () => {
    setErrorMsg(null);
    const sessionId = ++activeSessionIdRef.current;
    try {
      if (mediaPipeStatus === 'unloaded' || mediaPipeStatus === 'loading') {
        await initMediaPipe();
      }

      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          width: { ideal: 640 },
          height: { ideal: 480 },
          frameRate: { ideal: 30 },
        },
        audio: false,
      });

      if (sessionId !== activeSessionIdRef.current || !useRealCameraRef.current) {
        mediaStream.getTracks().forEach((track) => track.stop());
        return;
      }

      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
        videoRef.current.play()
          .then(() => {
            if (mediaPipeHandsRef.current) {
              const cameraUtils = (window as any).Camera;
              if (cameraUtils) {
                const cam = new cameraUtils(videoRef.current, {
                  onFrame: async () => {
                    if (videoRef.current) {
                      await mediaPipeHandsRef.current.send({ image: videoRef.current });
                    }
                  },
                  width: 640,
                  height: 480
                });
                cam.start();
                cameraHelperRef.current = cam;
                setDiagnosticText('Active! Hand tracking camera acquisition established.');
              }
            }
          })
          .catch((err) => {
            console.warn('Minor play() warning inside preview frame stream:', err);
          });
      }
    } catch (err: any) {
      console.error('Webcam stream error', err);
      setErrorMsg('Camera access blocked. Please enable permissions or test with the Simulated Hand mode.');
      setUseRealCamera(false);
    }
  };

  // Callback mapping real hand tracking landmarks
  const handleMediaPipeResults = (results: any) => {
    if (!canvasRef.current || !useRealCameraRef.current) return;
    
    // Track FPS metrics
    frameCountRef.current++;
    const now = Date.now();
    if (now - lastTimeRef.current >= 1000) {
      setFrameFps(frameCountRef.current);
      frameCountRef.current = 0;
      lastTimeRef.current = now;
    }

    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Render original camera frame
    if (results.image) {
      ctx.save();
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1); // Mirror horizontally
      ctx.drawImage(results.image, 0, 0, canvas.width, canvas.height);
      ctx.restore();
    }

    if (results.multiHandLandmarks && results.multiHandLandmarks.length > 0) {
      const landmarks = results.multiHandLandmarks[0];
      
      // Calculate screen pixel mapping coordinates (based on index finger tip, node 8)
      const indexTip = landmarks[8];
      
      // Mirror X coordinates for direct natural visual representation
      const gx = 1 - indexTip.x;
      const gy = indexTip.y;

      // Extract details
      const thumbTip = landmarks[4];
      const middleTip = landmarks[12];
      const ringTip = landmarks[16];
      const pinkyTip = landmarks[20];

      const indexPip = landmarks[6];
      const middlePip = landmarks[10];
      const ringPip = landmarks[14];
      const pinkyPip = landmarks[18];

      // Normalized Pinch Distance calculation
      // Normalized thumb to index tip distance relative to palm scale
      const palmW = Math.sqrt(
        Math.pow(landmarks[5].x - landmarks[17].x, 2) + 
        Math.pow(landmarks[5].y - landmarks[17].y, 2)
      );
      
      const thumbIndexTipDist = Math.sqrt(
        Math.pow(thumbTip.x - indexTip.x, 2) + 
        Math.pow(thumbTip.y - indexTip.y, 2)
      );

      const pinchVal = palmW > 0 ? thumbIndexTipDist / palmW : 1.0;

      // Verify individual fingers bent/extended states
      const indexExtended = indexTip.y < indexPip.y;
      const middleExtended = middleTip.y < middlePip.y;
      const ringExtended = ringTip.y < ringPip.y;
      const pinkyExtended = pinkyTip.y < pinkyPip.y;
      const thumbExtended = Math.sqrt(Math.pow(thumbTip.x - indexPip.x, 2)) > 0.08;

      // Classify gestures matching Appendix A truth tables
      let classifiedGesture: GestureType = 'UNKNOWN';

      if (pinchVal < leftClickThreshold) {
        classifiedGesture = 'LEFT_CLICK';
      } else if (indexExtended && middleExtended && !ringExtended && !pinkyExtended) {
        classifiedGesture = 'SCROLL';
      } else if (indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
        classifiedGesture = 'MOVE';
      } else if (thumbExtended && indexExtended && middleExtended && ringExtended && pinkyExtended) {
        classifiedGesture = 'OPEN_PALM';
      } else if (!indexExtended && !middleExtended && !ringExtended && !pinkyExtended) {
        classifiedGesture = 'DRAG'; // Treat fist as DRAG
      } else if (indexExtended && middleExtended && ringExtended && pinkyExtended) {
        classifiedGesture = 'OPEN_PALM';
      } else {
        classifiedGesture = 'MOVE';
      }

      // Format point locations
      const pointLandmarks: Point3D[] = landmarks.map((lm: any) => ({
        x: lm.x * window.innerWidth,
        y: lm.y * window.innerHeight,
        z: lm.z
      }));

      // Bubble up coordinate metrics to main coordinator
      // (Mapping gaze coordinates to full screen borders)
      const scrX = gx * window.innerWidth;
      const scrY = gy * window.innerHeight;
      onGazeUpdate(scrX, scrY, classifiedGesture === 'LEFT_CLICK' ? 0.05 : 0.40, classifiedGesture, pointLandmarks, pinchVal);

      // Render hand joint circles and bones connection overlay on top
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#22d3ee'; // Cyan connections
      ctx.fillStyle = '#ffffff';

      // Drawing helper
      const drawLine = (p1Idx: number, p2Idx: number) => {
        const p1 = landmarks[p1Idx];
        const p2 = landmarks[p2Idx];
        ctx.beginPath();
        ctx.moveTo((1 - p1.x) * canvas.width, p1.y * canvas.height);
        ctx.lineTo((1 - p2.x) * canvas.width, p2.y * canvas.height);
        ctx.stroke();
      };

      // Draw standard bone links
      // Thumb
      drawLine(0, 1); drawLine(1, 2); drawLine(2, 3); drawLine(3, 4);
      // Index
      drawLine(0, 5); drawLine(5, 6); drawLine(6, 7); drawLine(7, 8);
      // Middle
      drawLine(5, 9); drawLine(9, 10); drawLine(10, 11); drawLine(11, 12);
      // Ring
      drawLine(9, 13); drawLine(13, 14); drawLine(14, 15); drawLine(15, 16);
      // Pinky
      drawLine(13, 17); drawLine(17, 18); drawLine(18, 19); drawLine(19, 20);
      drawLine(0, 17);

      // Draw landmark nodes
      landmarks.forEach((lm: any, idx: number) => {
        ctx.beginPath();
        ctx.arc((1 - lm.x) * canvas.width, lm.y * canvas.height, idx === 8 ? 5.5 : 3.5, 0, 2 * Math.PI);
        ctx.fillStyle = idx === 8 ? '#22d3ee' : idx === 4 ? '#e11d48' : '#ffffff';
        ctx.strokeStyle = '#000000';
        ctx.lineWidth = 1;
        ctx.fill();
        ctx.stroke();
      });

      // Write text label info on overlay bottom margin
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(5, canvas.height - 24, canvas.width - 10, 20);
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 8.5px monospace';
      ctx.fillText(
        `GESTURE: ${classifiedGesture} | PINCH: ${pinchVal.toFixed(2)} | FPS: ${frameFps}`, 
        12, 
        canvas.height - 11
      );
    } else {
      ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.fillStyle = '#ffffff';
      ctx.font = '10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('AWAITING HAND ACQUISITION...', canvas.width / 2, canvas.height / 2);
    }
  };

  // Safe Simulated Hand loop fallback when useSimMode or no camera is active
  useEffect(() => {
    if (useRealCamera) return; // Keep real webcam loop active

    let frameId: number;
    let simPinchDistance = 1.0;
    const mockLandmarks: Point3D[] = Array.from({ length: 21 }, () => ({ x: 0, y: 0, z: 0 }));

    const simulateHandLoop = () => {
      if (!canvasRef.current) return;
      const canvas = canvasRef.current;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Fill rich futuristic background grids matching calibration specs
      ctx.fillStyle = '#1e1e1e';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Overlay simple dashboard crosshairs
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(canvas.width / 2, 0); ctx.lineTo(canvas.width / 2, canvas.height);
      ctx.moveTo(0, canvas.height / 2); ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();

      // Track mock cursor details to draw a reactive simulated hand inside the tracking widget
      ctx.fillStyle = '#ffffff';
      ctx.font = '9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('⚡ SIMULATED HAND MODE ACTIVE', canvas.width / 2, 35);
      ctx.fillStyle = 'rgba(34, 211, 238, 0.2)';
      ctx.fillText('Move mouse inside sandbox to simulate gestures', canvas.width / 2, 50);

      // Map simulated bone skeleton moving towards active coordinate coordinates
      ctx.beginPath();
      ctx.arc(canvas.width / 2, canvas.height / 2, 35, 0, 2 * Math.PI);
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
      ctx.stroke();

      frameId = requestAnimationFrame(simulateHandLoop);
    };

    simulateHandLoop();
    return () => cancelAnimationFrame(frameId);
  }, [useRealCamera]);

  return (
    <div className="bg-white p-5 border border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col gap-4">
      {/* Header telemetry toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-black pb-2 px-1">
        <div className="flex items-center gap-2">
          <Camera className="w-4 h-4 text-cyan-500 animate-pulse" />
          <h3 className="text-xs font-mono font-black tracking-widest text-black uppercase">
            Computer Vision Capture Feed
          </h3>
        </div>
        <div className="text-[9px] font-mono text-slate-500">
          STATUS: <span className="font-extrabold uppercase text-cyan-600 font-mono">{mediaPipeStatus}</span>
        </div>
      </div>

      {/* Main video element wrapper with canvas overlay drawing joints inside */}
      <div className="relative w-full aspect-[4/3] bg-zinc-900 border border-black overflow-hidden group">
        
        {/* Real hidden video stream source element */}
        <video
          ref={videoRef}
          playsInline
          muted
          className="absolute inset-0 w-full h-full object-cover hidden"
        />

        {/* Dynamic Canvas drawing skeletal frameworks */}
        <canvas
          ref={canvasRef}
          width={320}
          height={240}
          className={`absolute inset-0 w-full h-full object-cover image-render-pixelated bg-[#18181b] ${
            !useRealCamera ? 'hidden' : ''
          }`}
        />

        {/* If camera is disabled, show high-fidelity responsive hand visualizer */}
        {!useRealCamera && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#1c1c1e] p-3 text-white">
            <SimulatorFace 
              isTracking={isActive} 
              gesture={currentGesture} 
              pinchDistance={pinchDistance}
              width={200}
              height={155}
              flat={true}
            />
          </div>
        )}

        {/* Display alert indicators if webcam failure occurrences */}
        {errorMsg && (
          <div className="absolute inset-x-4 bottom-4 bg-amber-500 text-black p-2 text-[9px] font-mono font-bold flex items-start gap-2 border border-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] select-none">
            <AlertTriangle className="w-4.5 h-4.5 shrink-0" />
            <div>
              <span>{errorMsg}</span>
            </div>
          </div>
        )}
      </div>

      {/* Controller Buttons to Toggle Webcam vs Simulation layer */}
      <div className="flex flex-col gap-2.5">
        <div className="flex gap-2">
          {/* Real camera toggle */}
          <button
            onClick={() => {
              if (mediaPipeStatus === 'failed') return;
              setUseRealCamera(!useRealCamera);
            }}
            disabled={mediaPipeStatus === 'loading' || mediaPipeStatus === 'failed'}
            className={`flex-1 py-1.5 border text-[9px] font-mono font-black tracking-widest uppercase transition-all flex items-center justify-center gap-1.5 ${
              useRealCamera
                ? 'bg-cyan-600 text-white border-cyan-600 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]'
                : 'bg-white text-black border-black hover:bg-slate-50'
            }`}
          >
            {useRealCamera ? (
              <>
                <Eye className="w-3.5 h-3.5" />
                DISABLE REAL CAMERA
              </>
            ) : (
              <>
                <EyeOff className="w-3.5 h-3.5" />
                ENABLE WEBCAM FEED
              </>
            )}
          </button>

          {/* Fallback to model load */}
          {mediaPipeStatus === 'failed' && (
            <div className="flex-1 py-1 px-2 border border-black bg-amber-50 text-amber-900 text-[8.5px] font-mono flex items-center gap-1">
              <Info className="w-3.5 h-3.5" />
              <span>Offline Sim Active</span>
            </div>
          )}
        </div>

        {/* Diagnostic notification strip */}
        <div className="flex items-start gap-2 text-[8.5px] font-mono uppercase text-slate-500 mt-1 select-none leading-relaxed border-t border-black/5 pt-2">
          <Info className="w-3.5 h-3.5 text-cyan-600 shrink-0 mt-px" />
          <p>{diagnosticText}</p>
        </div>
      </div>

    </div>
  );
};

import React from 'react';
import { GestureType } from '../types';

interface SimulatorHandProps {
  isTracking: boolean;
  gesture: GestureType;
  pinchDistance: number;
  width?: number;
  height?: number;
  flat?: boolean;
}

export const SimulatorFace: React.FC<SimulatorHandProps> = ({
  isTracking,
  gesture,
  pinchDistance,
  width = 185,
  height = 145,
  flat = false,
}) => {
  // Determine finger bend states depending on the gesture to render a modular hand skeleton
  const getFingerState = () => {
    switch (gesture) {
      case 'MOVE':
        return { thumb: false, index: true, middle: false, ring: false, pinky: false };
      case 'LEFT_CLICK':
      case 'DOUBLE_CLICK':
        return { thumb: true, index: true, middle: false, ring: false, pinky: false, pinch: true };
      case 'RIGHT_CLICK':
        return { thumb: false, index: true, middle: true, ring: false, pinky: false };
      case 'SCROLL':
        return { thumb: false, index: true, middle: true, ring: false, pinky: false, scroll: true };
      case 'FIST':
      case 'DRAG':
        return { thumb: false, index: false, middle: false, ring: false, pinky: false, fist: true };
      case 'OPEN_PALM':
        return { thumb: true, index: true, middle: true, ring: true, pinky: true };
      case 'ZOOM_IN':
        return { thumb: true, index: true, middle: false, ring: false, pinky: false, zoom: true };
      case 'ZOOM_OUT':
        return { thumb: true, index: true, middle: false, ring: false, pinky: false, pinch: true };
      default:
        // Default to a resting open hand
        return { thumb: true, index: true, middle: true, ring: true, pinky: true };
    }
  };

  const fingers = getFingerState();

  // Draw joints relative to wrist base [90, 125]
  const wristY = 120;
  const wristX = 90;

  // Compute knuckle levels
  const kY = 85;

  const strokeColor = flat ? '#ffffff' : 'black';
  const jointColor = flat ? '#ffffff' : 'black';
  const palmFill = fingers.fist ? (flat ? 'rgba(34, 211, 238, 0.15)' : 'rgba(0,0,0,0.06)') : 'none';

  return (
    <div className={flat ? "relative flex flex-col items-center justify-center w-full" : "relative flex flex-col items-center justify-center p-3 border border-black bg-white shadow-[4px_4px_0px_0px_rgba(0,0,0,1)]"}>
      <div className="absolute top-1.5 right-2 flex items-center gap-1.5">
        <span className={`w-1.5 h-1.5 rounded-full ${isTracking ? 'bg-cyan-400 animate-ping' : 'bg-slate-400'}`} />
        <span className={`text-[8px] font-mono tracking-wider font-black uppercase ${flat ? 'text-cyan-400' : 'text-black'}`}>
          {isTracking ? 'SKELETON_SYNC' : 'SKELETON_OFF'}
        </span>
      </div>

      <svg
        width={width}
        height={height}
        viewBox="0 0 180 140"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="transition-all duration-300"
      >
        {/* Palm Area Poly Outline */}
        <polygon
          points="55,85 125,85 115,120 65,120"
          stroke={strokeColor}
          strokeWidth="1.5"
          fill={palmFill}
          className="transition-colors duration-150"
        />

        {/* --- WRIST BASE JOINT --- */}
        <circle cx={wristX} cy={wristY} r="4" fill={jointColor} />

        {/* --- THUMB SKELETON BRANCH --- */}
        {fingers.thumb ? (
          <g>
            {/* Extended thumb lines */}
            <line 
              x1="55" y1="88" 
              x2={fingers.pinch ? "65" : "30"} 
              y2={fingers.pinch ? "75" : "75"} 
              stroke={strokeColor} strokeWidth="2" 
            />
            <line 
              x1={fingers.pinch ? "65" : "30"} 
              y1={fingers.pinch ? "75" : "75"} 
              x2={fingers.pinch ? "76" : "25"} 
              y2={fingers.pinch ? "62" : "55"} 
              stroke="cyan" strokeWidth="2" 
            />
            {/* Joints */}
            <circle cx="55" cy="88" r="3" fill={jointColor} />
            <circle cx={fingers.pinch ? 65 : 30} cy={fingers.pinch ? 75 : 75} r="3.5" fill={jointColor} />
            <circle cx={fingers.pinch ? 76 : 25} cy={fingers.pinch ? 62 : 55} r="4.5" fill="cyan" />
          </g>
        ) : (
          <g>
            {/* Curled thumb lines */}
            <line x1="55" y1="88" x2="52" y2="92" stroke={strokeColor} strokeWidth="2" />
            <line x1="52" y1="92" x2="62" y2="94" stroke={strokeColor} strokeWidth="2" />
            <circle cx="55" cy="88" r="3" fill={jointColor} />
            <circle cx="52" cy="92" r="3.5" fill={jointColor} />
            <circle cx="62" cy="94" r="3.5" fill={jointColor} />
          </g>
        )}

        {/* --- INDEX INDEX SKELETON BRANCH --- */}
        {fingers.index ? (
          <g>
            {/* Extended index lines */}
            <line 
              x1="65" y1={kY} 
              x2={fingers.pinch ? "75" : "65"} 
              y2={fingers.pinch ? "60" : "50"} 
              stroke={strokeColor} strokeWidth="2" 
            />
            <line 
              x1={fingers.pinch ? "75" : "65"} 
              y1={fingers.pinch ? "60" : "50"} 
              x2={fingers.pinch ? "76" : "65"} 
              y2={fingers.pinch ? "46" : "25"} 
              stroke="cyan" strokeWidth="2" 
            />
            {/* joints */}
            <circle cx="65" cy={kY} r="3" fill={jointColor} />
            <circle cx={fingers.pinch ? 75 : 65} cy={fingers.pinch ? 60 : 50} r="3" fill={jointColor} />
            <circle cx={fingers.pinch ? 76 : 65} cy={fingers.pinch ? 46 : 25} r="4.5" fill="cyan" />
          </g>
        ) : (
          <g>
            {/* Bent/Curled index lines */}
            <line x1="65" y1={kY} x2="65" y2="98" stroke={strokeColor} strokeWidth="2" />
            <line x1="65" y1="98" x2="70" y2="101" stroke={strokeColor} strokeWidth="2" />
            <circle cx="65" cy={kY} r="3" fill={jointColor} />
            <circle cx="65" cy="98" r="3.5" fill={jointColor} />
            <circle cx="70" cy="101" r="3" fill={jointColor} />
          </g>
        )}

        {/* --- MIDDLE FINGER SKELETON BRANCH --- */}
        {fingers.middle ? (
          <g>
            {/* Extended lines */}
            <line x1="82" y1={kY} x2="82" y2="45" stroke={strokeColor} strokeWidth="2" />
            <line x1="82" y1="45" x2="82" y2="20" stroke="cyan" strokeWidth="2" />
            {/* joints */}
            <circle cx="82" cy={kY} r="3" fill={jointColor} />
            <circle cx="82" cy="45" r="3" fill={jointColor} />
            <circle cx="82" cy="20" r="4" fill="cyan" />
          </g>
        ) : (
          <g>
            {/* Bent lines */}
            <line x1="82" y1={kY} x2="82" y2="100" stroke={strokeColor} strokeWidth="2" />
            <line x1="82" y1="100" x2="82" y2="104" stroke={strokeColor} strokeWidth="2" />
            <circle cx="82" cy={kY} r="3" fill={jointColor} />
            <circle cx="82" cy="100" r="3" fill={jointColor} />
            <circle cx="82" cy="104" r="3" fill={jointColor} />
          </g>
        )}

        {/* --- RING FINGER SKELETON BRANCH --- */}
        {fingers.ring ? (
          <g>
            <line x1="100" y1={kY} x2="100" y2="50" stroke={strokeColor} strokeWidth="2" />
            <line x1="100" y1="50" x2="100" y2="25" stroke="cyan" strokeWidth="2" />
            <circle cx="100" cy={kY} r="3" fill={jointColor} />
            <circle cx="100" cy="50" r="3" fill={jointColor} />
            <circle cx="100" cy="25" r="4" fill="cyan" />
          </g>
        ) : (
          <g>
            <line x1="100" y1={kY} x2="100" y2="100" stroke={strokeColor} strokeWidth="2" />
            <line x1="100" y1="100" x2="98" y2="104" stroke={strokeColor} strokeWidth="2" />
            <circle cx="100" cy={kY} r="3" fill={jointColor} />
            <circle cx="100" cy="100" r="3" fill={jointColor} />
            <circle cx="98" cy="104" r="3" fill={jointColor} />
          </g>
        )}

        {/* --- PINKY FINGER SKELETON BRANCH --- */}
        {fingers.pinky ? (
          <g>
            <line x1="118" y1={kY} x2="118" y2="60" stroke={strokeColor} strokeWidth="2" />
            <line x1="118" y1="60" x2="118" y2="35" stroke="cyan" strokeWidth="2" />
            <circle cx="118" cy={kY} r="3" fill={jointColor} />
            <circle cx="118" cy="60" r="3" fill={jointColor} />
            <circle cx="118" cy="35" r="4" fill="cyan" />
          </g>
        ) : (
          <g>
            <line x1="118" y1={kY} x2="118" y2="98" stroke={strokeColor} strokeWidth="2" />
            <line x1="118" y1="98" x2="112" y2="101" stroke={strokeColor} strokeWidth="2" />
            <circle cx="118" cy={kY} r="3" fill={jointColor} />
            <circle cx="118" cy="98" r="3" fill={jointColor} />
            <circle cx="112" cy="101" r="3" fill={jointColor} />
          </g>
        )}

        {/* Grid metrics overlay mapping relative coordinates */}
        {isTracking && (
          <g opacity={flat ? "0.2" : "0.15"} stroke={strokeColor} strokeWidth="0.8" strokeDasharray="1,2">
            <line x1="55" y1="85" x2="90" y2="120" />
            <line x1="125" y1="85" x2="90" y2="120" />
            <line x1="65" y1={kY} x2="90" y2={kY} />
            <line x1="118" y1={kY} x2="90" y2={kY} />
          </g>
        )}
      </svg>

      {/* Reactive Text Indicator Panel */}
      <div className="w-full mt-2 grid grid-cols-2 gap-2 text-center select-none font-mono">
        <div className={flat ? "bg-black/40 p-1.5 border border-white/10" : "bg-[#F5F5F3] p-1.5 border border-black"}>
          <p className="text-[7.5px] text-slate-400 uppercase tracking-widest font-black">ACTIVE_GESTURE</p>
          <p className={`text-[10px] font-black ${flat ? 'text-cyan-400' : 'text-cyan-700'}`}>
            {isTracking ? gesture : 'IDLE'}
          </p>
        </div>
        <div className={flat ? "bg-black/40 p-1.5 border border-white/10" : "bg-[#F5F5F3] p-1.5 border border-black"}>
          <p className="text-[7.5px] text-slate-400 uppercase tracking-widest font-black">PINCH_RATIO</p>
          <p className={`text-[10px] font-black ${flat ? 'text-white' : 'text-black'}`}>
            {isTracking ? pinchDistance.toFixed(2) : '0.00'}
          </p>
        </div>
      </div>
    </div>
  );
};

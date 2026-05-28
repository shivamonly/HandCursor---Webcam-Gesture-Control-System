import React, { useEffect, useState } from 'react';
import { motion, useMotionValue, useSpring } from 'motion/react';
import { GestureType } from '../types';
import { MousePointer, ArrowUpDown, Move, ZoomIn, ZoomOut, Hourglass } from 'lucide-react';

interface GazeCursorProps {
  x: number;
  y: number;
  gesture: GestureType;
  isDragging: boolean;
  handPresent: boolean;
  isTracking: boolean;
  cursorColor?: string;
}

export const GazeCursor: React.FC<GazeCursorProps> = ({
  x,
  y,
  gesture,
  isDragging,
  handPresent,
  isTracking,
  cursorColor = '#06b6d4', // Neon Cyan
}) => {
  const mX = useMotionValue(x);
  const mY = useMotionValue(y);

  // Snappy yet fluid spring motion parameters
  const springConfig = { stiffness: 350, damping: 28, mass: 0.4 };
  const sX = useSpring(mX, springConfig);
  const sY = useSpring(mY, springConfig);

  // Maintain click trail triggers
  const [clickPulses, setClickPulses] = useState<{ id: number; x: number; y: number; type: 'left' | 'right' | 'double' }[]>([]);
  const [trail, setTrail] = useState<{ x: number; y: number }[]>([]);

  useEffect(() => {
    mX.set(x);
    mY.set(y);

    // Keep trailing pointer metrics for drag / move trail lines
    if (handPresent) {
      setTrail((prev) => [{ x, y }, ...prev].slice(0, 10));
    } else {
      setTrail([]);
    }
  }, [x, y, handPresent, mX, mY]);

  // Handle flash triggers on click recognition
  useEffect(() => {
    if (gesture === 'LEFT_CLICK') {
      const newPulse = { id: Date.now(), x, y, type: 'left' as const };
      setClickPulses((prev) => [...prev, newPulse]);
      setTimeout(() => {
        setClickPulses((prev) => prev.filter((p) => p.id !== newPulse.id));
      }, 700);
    } else if (gesture === 'RIGHT_CLICK') {
      const newPulse = { id: Date.now(), x, y, type: 'right' as const };
      setClickPulses((prev) => [...prev, newPulse]);
      setTimeout(() => {
        setClickPulses((prev) => prev.filter((p) => p.id !== newPulse.id));
      }, 700);
    } else if (gesture === 'DOUBLE_CLICK') {
      const newPulse = { id: Date.now(), x, y, type: 'double' as const };
      setClickPulses((prev) => [...prev, newPulse]);
      setTimeout(() => {
        setClickPulses((prev) => prev.filter((p) => p.id !== newPulse.id));
      }, 700);
    }
  }, [gesture]);

  if (!isTracking) return null;

  // Change cursor icon and styling dependent on active state gesture
  const getGestureIcon = () => {
    switch (gesture) {
      case 'SCROLL':
        return <ArrowUpDown className="w-5 h-5 text-amber-500 animate-bounce" />;
      case 'FIST':
      case 'DRAG':
        return <Move className="w-5 h-5 text-rose-500 scale-110" />;
      case 'ZOOM_IN':
        return <ZoomIn className="w-5 h-5 text-indigo-500 scale-125" />;
      case 'ZOOM_OUT':
        return <ZoomOut className="w-5 h-5 text-indigo-500 scale-95" />;
      case 'OPEN_PALM':
        return <Hourglass className="w-4 h-4 text-emerald-500 animate-spin" />;
      default:
        return <MousePointer className="w-5 h-5 text-cyan-500 fill-cyan-500/20 translate-x-[-1px] translate-y-[-1px]" />;
    }
  };

  return (
    <>
      {/* Click flash animations mapped directly to coordinate trigger origins */}
      {clickPulses.map((pulse) => (
        <div
          key={pulse.id}
          className="fixed pointer-events-none z-[99999]"
          style={{
            left: pulse.x,
            top: pulse.y,
            transform: 'translate(-50%, -50%)',
          }}
        >
          {pulse.type === 'left' && (
            <div className="w-16 h-16 rounded-full border-2 border-emerald-500 bg-emerald-500/10 animate-ping opacity-75" />
          )}
          {pulse.type === 'right' && (
            <div className="w-16 h-16 rounded-full border-2 border-orange-500 bg-orange-500/10 animate-ping opacity-75" />
          )}
          {pulse.type === 'double' && (
            <div className="w-20 h-20 rounded-full border-4 border-emerald-400 bg-emerald-500/20 animate-ping opacity-90" />
          )}
        </div>
      ))}

      {/* Render movement trail trails if drag or moves are active */}
      {(gesture === 'DRAG' || gesture === 'FIST' || isDragging) && trail.map((pt, idx) => (
        <div
          key={idx}
          className="fixed rounded-full pointer-events-none z-[9998] transition-all bg-rose-500"
          style={{
            left: pt.x,
            top: pt.y,
            width: 12 - idx * 1.2,
            height: 12 - idx * 1.2,
            opacity: (10 - idx) / 25,
            transform: 'translate(-50%, -50%)',
          }}
        />
      ))}

      {/* Standard cyan hovering point indicators */}
      {trail.slice(0, 4).map((pt, idx) => (
        <div
          key={`trail-${idx}`}
          className="fixed rounded-full pointer-events-none z-[9998] bg-cyan-400"
          style={{
            left: pt.x,
            top: pt.y,
            width: 6 - idx * 1.2,
            height: 6 - idx * 1.2,
            opacity: (5 - idx) / 10,
            transform: 'translate(-50%, -50%)',
          }}
        />
      ))}

      {/* Main Cursor Anchor Frame */}
      <motion.div
        className="fixed pointer-events-none z-[9999]"
        style={{
          x: sX,
          y: sY,
          translateX: -20,
          translateY: -20,
          willChange: 'transform',
        }}
      >
        <div className="relative w-10 h-10 flex items-center justify-center">
          
          {/* Outer glow target borders */}
          <div 
            className={`absolute inset-0 rounded-full border border-dashed transition-all duration-200 ${
              !handPresent ? 'border-red-500/40 animate-pulse scale-90' :
              gesture === 'LEFT_CLICK' ? 'border-emerald-500/80 scale-125' :
              gesture === 'RIGHT_CLICK' ? 'border-orange-500/80 scale-125' :
              gesture === 'SCROLL' ? 'border-amber-500/80 scale-110' :
              isDragging ? 'border-rose-500/80 scale-110' :
              'border-cyan-500/40 scale-100'
            }`}
          />

          {/* Central responsive SVG icon wrapper */}
          <div 
            className={`w-8 h-8 rounded-full border bg-white flex items-center justify-center shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] transition-transform duration-100 ${
              gesture === 'LEFT_CLICK' || gesture === 'DOUBLE_CLICK' ? 'scale-75 bg-emerald-50 border-emerald-500' :
              gesture === 'RIGHT_CLICK' ? 'scale-75 bg-orange-50 border-orange-500' :
              isDragging ? 'scale-110 bg-rose-50 border-rose-500' :
              'scale-100 border-black'
            }`}
          >
            {getGestureIcon()}
          </div>

          {/* Precision feedback vector coordinate badge */}
          {handPresent && (
            <div className="absolute top-8 left-8 bg-black px-1.5 py-0.5 border border-white text-[7px] font-mono text-white tracking-widest uppercase font-black whitespace-nowrap shadow-sm select-none">
              {gesture === 'UNKNOWN' ? 'CALIBRATING' : gesture} {Math.round(x)},{Math.round(y)}
            </div>
          )}

          {!handPresent && (
            <div className="absolute top-8 left-8 bg-red-600 px-1.5 py-0.5 border border-white text-[7px] font-mono text-white tracking-widest uppercase font-black whitespace-nowrap shadow-sm select-none animate-pulse">
              HAND_ABSENT
            </div>
          )}
        </div>
      </motion.div>
    </>
  );
};

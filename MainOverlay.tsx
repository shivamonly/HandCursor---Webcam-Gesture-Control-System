import React, { useState, useEffect, useRef } from 'react';
import { motion } from 'motion/react';
import { 
  Settings, 
  Terminal, 
  Sliders, 
  ShieldCheck, 
  Grid, 
  Activity, 
  Volume2, 
  Plus, 
  Trash2, 
  HelpCircle,
  ToggleLeft,
  ToggleRight,
  Target,
  FileText,
  Home,
  Palette,
  Eye,
  Camera,
  Layers,
  Sparkles,
  RefreshCw,
  FolderOpen
} from 'lucide-react';
import { HandCursorConfig, HandCursorState, GestureEvent, GestureType } from '../types';
import { WebcamTracker } from './WebcamTracker';
import { GazeStabilityChart } from './GazeStabilityChart';
import { BlinkTraining } from './BlinkTraining';

interface MainOverlayProps {
  gazeState: HandCursorState;
  config: HandCursorConfig;
  setConfig: React.Dispatch<React.SetStateAction<HandCursorConfig>>;
  events: GestureEvent[];
  addEvent: (type: GestureEvent['type'], message: string) => void;
  useSimMode: boolean;
  setUseSimMode: (u: boolean) => void;
  clearLogs: () => void;
  onGazeUpdate: (gx: number, gy: number, ear: number, gesture: GestureType, landmarks: any[], pinchVal: number) => void;
}

export const MainOverlay: React.FC<MainOverlayProps> = ({
  gazeState,
  config,
  setConfig,
  events,
  addEvent,
  useSimMode,
  setUseSimMode,
  clearLogs,
  onGazeUpdate,
}) => {
  // Navigation tab selections for widgets
  const [activeTab, setActiveTab] = useState<'creative' | 'smarthome' | 'files' | 'aac'>('creative');
  
  // AAC Sentences compose state
  const [typedText, setTypedText] = useState('');
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const hoverStartTimeRef = useRef<number | null>(null);

  // Smart Home IOE node states
  const [smartLivingLight, setSmartLivingLight] = useState(true);
  const [smartKitchenFan, setSmartKitchenFan] = useState(false);
  const [livingTemp, setLivingTemp] = useState(22);

  // Creative Board Paint states
  const creativeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const [paintColor, setPaintColor] = useState('#06b6d4'); // Cyan
  const [brushSize, setBrushSize] = useState(6);
  const lastDrawPosRef = useRef<{ x: number; y: number } | null>(null);

  // Folder Explorer state
  const [folders, setFolders] = useState([
    { id: 'usr-docs', name: 'User Documents', fileCount: 14, size: '2.4 MB', x: 20, y: 30 },
    { id: 'img-assets', name: 'Camera Assets', fileCount: 48, size: '114 MB', x: 180, y: 30 },
    { id: 'sys-bin', name: 'System Libraries', fileCount: 125, size: '840 KB', x: 340, y: 30 }
  ]);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);

  // Keyboard elements (A list of characters for assistive board)
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'Space', 'Clear ⌫', 'Speak 🔊'];

  // Speech Helper sound synthesizer
  const speakText = (text: string) => {
    if (!text) return;
    try {
      if ('speechSynthesis' in window) {
        const utterance = new SpeechSynthesisUtterance(text);
        window.speechSynthesis.speak(utterance);
        addEvent('INFO', `Voice synthesis compiled and output: "${text}"`);
      } else {
        addEvent('WARNING', 'Text-to-speech API not supported in this frame context.');
      }
    } catch (e) {
      console.warn('Speech synthesis failed', e);
    }
  };

  // Sound feedback on interactions
  const playClickSound = (freq = 880, type: 'sine' | 'triangle' = 'sine') => {
    if (!config.ui.audioFeedback) return;
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(0.04, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.08);
      osc.start();
      osc.stop(ctx.currentTime + 0.1);
    } catch (e) {}
  };

  // Perform draw canvas functions based on cursor positions
  useEffect(() => {
    if (activeTab !== 'creative' || !creativeCanvasRef.current) return;
    const canvas = creativeCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { x, y, gesture } = gazeState;
    const rect = canvas.getBoundingClientRect();

    // Map global screen coordinates down to local canvas space, scaling to match internal dimensions
    const rawLocalX = x - rect.left;
    const rawLocalY = y - rect.top;

    const scaleX = rect.width > 0 ? canvas.width / rect.width : 1;
    const scaleY = rect.height > 0 ? canvas.height / rect.height : 1;

    const localX = rawLocalX * scaleX;
    const localY = rawLocalY * scaleY;

    const isCursorInside = rawLocalX >= 0 && rawLocalX <= rect.width && rawLocalY >= 0 && rawLocalY <= rect.height;

    // We paint if user is pinching/clicking or has fist grab (DRAG or LEFT_CLICK gestures)
    const isDrawingGesture = gesture === 'LEFT_CLICK' || gesture === 'DRAG' || gesture === 'FIST';

    if (isCursorInside && isDrawingGesture && gazeState.handPresent) {
      ctx.strokeStyle = paintColor;
      ctx.lineWidth = brushSize;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (lastDrawPosRef.current) {
        // High-precision calligraphy stroke low-pass interpolator to filter out jitter and paint perfectly smooth curves
        const smoothStrokeX = lastDrawPosRef.current.x + (localX - lastDrawPosRef.current.x) * 0.28;
        const smoothStrokeY = lastDrawPosRef.current.y + (localY - lastDrawPosRef.current.y) * 0.28;

        ctx.beginPath();
        ctx.moveTo(lastDrawPosRef.current.x, lastDrawPosRef.current.y);
        ctx.lineTo(smoothStrokeX, smoothStrokeY);
        ctx.stroke();

        lastDrawPosRef.current = { x: smoothStrokeX, y: smoothStrokeY };
      } else {
        lastDrawPosRef.current = { x: localX, y: localY };
      }
    } else {
      lastDrawPosRef.current = null;
    }
  }, [gazeState.x, gazeState.y, gazeState.gesture, activeTab, paintColor, brushSize, gazeState.handPresent]);

  const clearPaintCanvas = () => {
    if (!creativeCanvasRef.current) return;
    const canvas = creativeCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    playClickSound(300, 'triangle');
    addEvent('INFO', 'Creative whiteboard cleared and re-buffered.');
  };

  // Generic Grid interaction hit-testing
  useEffect(() => {
    const { x, y } = gazeState;
    if (!gazeState.isTracking || !gazeState.handPresent) return;

    // Detect clickable target elements
    const clickables = [
      'btn-creative',
      'btn-smarthome',
      'btn-files',
      'btn-aac',
      'btn-smart-light',
      'btn-smart-fan',
      'btn-paint-clear',
      ...letters.map(l => `btn-key-${l}`),
    ];

    let currentHover: string | null = null;
    for (const id of clickables) {
      const el = document.getElementById(id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (x >= rect.left && x <= rect.right && y >= rect.top && y <= rect.bottom) {
        currentHover = id;
        break;
      }
    }

    if (currentHover !== hoveredId) {
      if (currentHover) {
        setHoveredId(currentHover);
        hoverStartTimeRef.current = Date.now();
        playClickSound(440); // Soft cursor enters widget tick
      } else {
        setHoveredId(null);
        hoverStartTimeRef.current = null;
        updateDwellProgress(0, false);
      }
    } else if (currentHover && hoverStartTimeRef.current) {
      // Continuing hover! Compute dwell progress
      const elapsed = Date.now() - hoverStartTimeRef.current;
      const required = config.selection?.dwellDurationMs || 800; // default to 800
      const progress = Math.min(1.0, elapsed / required);

      updateDwellProgress(progress, true);

      if (progress >= 1.0) {
        // Trigger select on 100% dwell hold
        handleSelection(currentHover);
        setHoveredId(null);
        hoverStartTimeRef.current = null;
        updateDwellProgress(0, false);
      }
    }
  }, [gazeState.x, gazeState.y, hoveredId, gazeState.isTracking, gazeState.handPresent]);

  // Handle sudden edge trigger clicks from explicit hand gesture classifications
  useEffect(() => {
    if (gazeState.gesture === 'LEFT_CLICK' && hoveredId) {
      handleSelection(hoveredId);
      setHoveredId(null);
      hoverStartTimeRef.current = null;
      updateDwellProgress(0, false);
    }
  }, [gazeState.gesture]);

  const updateDwellProgress = (pct: number, active: boolean) => {
    const event = new CustomEvent('gazeui-dwell-update', {
      detail: { progress: pct, isActive: active },
    });
    window.dispatchEvent(event);
  };

  const handleSelection = (id: string) => {
    playClickSound(1000); // Selection chime
    
    if (id === 'btn-creative') {
      setActiveTab('creative');
      addEvent('INFO', 'Dwell Selection: Shifted environment to Creative Paint Whiteboard.');
    } else if (id === 'btn-smarthome') {
      setActiveTab('smarthome');
      addEvent('INFO', 'Dwell Selection: Opened Smart Home IoT Controls.');
    } else if (id === 'btn-files') {
      setActiveTab('files');
      addEvent('INFO', 'Dwell Selection: Active Directory file structure view.');
    } else if (id === 'btn-aac') {
      setActiveTab('aac');
      addEvent('INFO', 'Dwell Selection: Assistive AAC Phraseboard compiler.');
    } else if (id === 'btn-smart-light') {
      setSmartLivingLight((p) => !p);
      addEvent('INFO', `IoT Command: Living Area Light toggled ${!smartLivingLight ? 'ON' : 'OFF'}`);
    } else if (id === 'btn-smart-fan') {
      setSmartKitchenFan((p) => !p);
      addEvent('INFO', `IoT Command: Ventilation fan toggled ${!smartKitchenFan ? 'ON' : 'OFF'}`);
    } else if (id === 'btn-paint-clear') {
      clearPaintCanvas();
    } else if (id.startsWith('btn-key-')) {
      const letter = id.replace('btn-key-', '');
      if (letter === 'Space') {
        setTypedText((prev) => prev + ' ');
      } else if (letter === 'Clear ⌫') {
        setTypedText((prev) => prev.slice(0, -1));
      } else if (letter === 'Speak 🔊') {
        speakText(typedText);
      } else {
        setTypedText((prev) => prev + letter);
      }
    }
  };

  const getDwellProgressPercent = (id: string) => {
    if (hoveredId === id && hoverStartTimeRef.current) {
      const elapsed = Date.now() - hoverStartTimeRef.current;
      const required = config.selection?.dwellDurationMs || 800;
      return Math.min(100, Math.round((elapsed / required) * 100));
    }
    return 0;
  };

  // Speed Presets updater helper
  const handleSpeedPresetChange = (preset: 'precise' | 'normal' | 'fast') => {
    let emaAlpha = 0.15;
    let kalmanProcessNoise = 0.04;
    let kalmanMeasurementNoise = 1.0;

    if (preset === 'precise') {
      emaAlpha = 0.08;
      kalmanProcessNoise = 0.01;
      kalmanMeasurementNoise = 3.0;
    } else if (preset === 'fast') {
      emaAlpha = 0.35;
      kalmanProcessNoise = 0.12;
      kalmanMeasurementNoise = 0.4;
    }

    setConfig((prev) => ({
      ...prev,
      ui: { ...prev.ui, speedPreset: preset },
      tracking: {
        ...prev.tracking,
        emaAlpha,
        kalmanProcessNoise,
        kalmanMeasurementNoise
      }
    }));

    playClickSound(500, 'triangle');
    addEvent('INFO', `Preset synced to: ${preset.toUpperCase()}`);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start w-full">
      
      {/* LEFT COLUMN: System Panel, Controls & Web Camera Feed */}
      <div className="lg:col-span-4 flex flex-col gap-6 w-full">
        
        {/* Model Webcam Frame */}
        <WebcamTracker 
          onGazeUpdate={onGazeUpdate}
          isActive={gazeState.isTracking}
          useSimMode={useSimMode}
          leftClickThreshold={config.gestures.leftClickThreshold}
          currentGesture={gazeState.gesture}
          pinchDistance={gazeState.pinchDistance}
        />

        {/* Operating System Settings panel */}
        <div className="bg-white p-6 border border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col gap-5">
          <div className="flex items-center gap-2 border-b border-black pb-2 px-1">
            <Sliders className="w-4.5 h-4.5 text-black" />
            <h3 className="text-xs font-mono font-black tracking-widest text-[#121212] uppercase">
              System Tracking Parameters
            </h3>
          </div>

          {/* Speed Presets Buttons */}
          <div className="flex flex-col gap-2">
            <span className="text-[8px] font-mono font-black text-slate-400 uppercase tracking-widest">Tracking Preset Profile</span>
            <div className="grid grid-cols-3 gap-2">
              {(['precise', 'normal', 'fast'] as const).map((pr) => (
                <button
                  key={pr}
                  onClick={() => handleSpeedPresetChange(pr)}
                  className={`py-1 text-[8.5px] font-mono font-black border uppercase tracking-wider transition-colors ${
                    config.ui.speedPreset === pr
                      ? 'bg-black text-white border-black'
                      : 'bg-[#F2F2F0] hover:bg-black/5 text-black border-black/30'
                  }`}
                >
                  {pr}
                </button>
              ))}
            </div>
          </div>

          {/* Fine Tuning sliders */}
          <div className="flex flex-col gap-4 pt-1.5 border-t border-black/5">
            
            {/* Sensitivity */}
            <div className="flex flex-col gap-1 text-[9px] font-mono">
              <div className="flex justify-between text-slate-500 font-bold uppercase">
                <span>Vector Cursor Sensitivity</span>
                <span className="text-black font-black">{config.tracking.sensitivity}x</span>
              </div>
              <input
                type="range" min="1.0" max="4.0" step="0.1"
                value={config.tracking.sensitivity}
                onChange={(e) => setConfig(prev => ({ ...prev, tracking: { ...prev.tracking, sensitivity: parseFloat(e.target.value) } }))}
                className="w-full h-1 bg-slate-100 rounded appearance-none cursor-pointer accent-black"
              />
            </div>

            {/* EMA Alpha */}
            <div className="flex flex-col gap-1 text-[9px] font-mono">
              <div className="flex justify-between text-slate-500 font-bold uppercase">
                <span>EMA Smoothing Alpha</span>
                <span className="text-black font-black">{config.tracking.emaAlpha}</span>
              </div>
              <input
                type="range" min="0.05" max="0.5" step="0.01"
                value={config.tracking.emaAlpha}
                onChange={(e) => setConfig(prev => ({ ...prev, tracking: { ...prev.tracking, emaAlpha: parseFloat(e.target.value) } }))}
                className="w-full h-1 bg-slate-100 rounded appearance-none cursor-pointer accent-black"
              />
            </div>

            {/* Audio Toggle */}
            <div className="flex items-center justify-between text-[9px] font-mono border-t border-black/5 pt-3 select-none">
              <div className="flex items-center gap-1.5 font-bold text-slate-500 uppercase">
                <Volume2 className="w-3.5 h-3.5" />
                <span>Audio Synthesis triggers</span>
              </div>
              <button
                onClick={() => setConfig(p => ({ ...p, ui: { ...p.ui, audioFeedback: !p.ui.audioFeedback } }))}
                className="text-black hover:opacity-85"
              >
                {config.ui.audioFeedback ? (
                  <ToggleRight className="w-7 h-7 text-cyan-500" />
                ) : (
                  <ToggleLeft className="w-7 h-7 text-slate-300" />
                )}
              </button>
            </div>

          </div>
        </div>

      </div>

      {/* RIGHT COLUMN: Interactive OS Workspace and Training */}
      <div className="lg:col-span-8 flex flex-col gap-6 w-full">
        
        {/* Workspace Toolbar Tabs */}
        <div className="bg-white border border-black shadow-[4px_4px_0px_0px_rgba(0,0,0,1)] flex flex-col w-full">
          <div className="bg-black text-white p-3 flex flex-col sm:flex-row items-center justify-between gap-3 select-none">
            <span className="text-[10px] font-mono font-black tracking-widest uppercase flex items-center gap-1.5">
              <Layers className="w-4 h-4 text-cyan-400" />
              Interactive OS Sandbox Environment
            </span>
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              <span className="text-[8px] font-mono font-bold tracking-widest uppercase">GazeUI Workspace Online</span>
            </div>
          </div>

          {/* Desktop App Navigation headers */}
          <div className="grid grid-cols-4 border-b border-black font-mono text-[9.5px]">
            <button
              id="btn-creative"
              onClick={() => { setActiveTab('creative'); playClickSound(600); }}
              className={`py-3 border-r border-black font-black uppercase text-center flex flex-col sm:flex-row items-center justify-center gap-2 relative ${
                activeTab === 'creative' ? 'bg-[#F5F5F3]' : 'bg-white hover:bg-slate-50'
              }`}
            >
              <Palette className="w-4 h-4 text-[#121212]" />
              <span className="hidden sm:inline">Creative Paint</span>
              
              {/* Radial dwell hover filler indicator */}
              {getDwellProgressPercent('btn-creative') > 0 && (
                <div className="absolute bottom-0 left-0 h-1 bg-cyan-500 transition-all" style={{ width: `${getDwellProgressPercent('btn-creative')}%` }} />
              )}
            </button>

            <button
              id="btn-smarthome"
              onClick={() => { setActiveTab('smarthome'); playClickSound(600); }}
              className={`py-3 border-r border-black font-black uppercase text-center flex flex-col sm:flex-row items-center justify-center gap-2 relative ${
                activeTab === 'smarthome' ? 'bg-[#F5F5F3]' : 'bg-white hover:bg-slate-50'
              }`}
            >
              <Home className="w-4 h-4 text-[#121212]" />
              <span className="hidden sm:inline">Smart IoE Hub</span>
              {getDwellProgressPercent('btn-smarthome') > 0 && (
                <div className="absolute bottom-0 left-0 h-1 bg-cyan-500 transition-all" style={{ width: `${getDwellProgressPercent('btn-smarthome')}%` }} />
              )}
            </button>

            <button
              id="btn-files"
              onClick={() => { setActiveTab('files'); playClickSound(600); }}
              className={`py-3 border-r border-black font-black uppercase text-center flex flex-col sm:flex-row items-center justify-center gap-2 relative ${
                activeTab === 'files' ? 'bg-[#F5F5F3]' : 'bg-white hover:bg-slate-50'
              }`}
            >
              <FolderOpen className="w-4 h-4 text-[#121212]" />
              <span className="hidden sm:inline">File Workspace</span>
              {getDwellProgressPercent('btn-files') > 0 && (
                <div className="absolute bottom-0 left-0 h-1 bg-cyan-500 transition-all" style={{ width: `${getDwellProgressPercent('btn-files')}%` }} />
              )}
            </button>

            <button
              id="btn-aac"
              onClick={() => { setActiveTab('aac'); playClickSound(600); }}
              className={`py-3 font-black uppercase text-center flex flex-col sm:flex-row items-center justify-center gap-2 relative ${
                activeTab === 'aac' ? 'bg-[#F5F5F3]' : 'bg-white hover:bg-slate-50'
              }`}
            >
              <Volume2 className="w-4 h-4 text-[#121212]" />
              <span className="hidden sm:inline">Voice Synthesizer</span>
              {getDwellProgressPercent('btn-aac') > 0 && (
                <div className="absolute bottom-0 left-0 h-1 bg-cyan-500 transition-all" style={{ width: `${getDwellProgressPercent('btn-aac')}%` }} />
              )}
            </button>
          </div>

          {/* Active Sandbox Workspace displays */}
          <div className="p-6 bg-[#FAF9F6] h-[320px] relative overflow-hidden">
            
            {/* TAB 1: Paint Board */}
            {activeTab === 'creative' && (
              <div className="h-full flex flex-col gap-3 relative">
                <div className="flex justify-between items-center gap-4">
                  <div className="flex flex-col gap-0.5 font-mono select-none">
                    <span className="text-[10px] font-black text-black uppercase">Creative Whiteboard Canvas (UC-5)</span>
                    <span className="text-[8px] text-slate-400 capitalize">Hold Pinch-Click (`LEFT_CLICK` / `DRAG`) gestures to draw lines</span>
                  </div>
                  <button
                    id="btn-paint-clear"
                    className="py-1 px-3 border border-black hover:bg-slate-100 text-[8.5px] font-mono font-black uppercase relative shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-y-px"
                  >
                    Clear Board
                    {getDwellProgressPercent('btn-paint-clear') > 0 && (
                      <div className="absolute left-0 bottom-0 top-0 bg-red-500/10 transition-all" style={{ width: `${getDwellProgressPercent('btn-paint-clear')}%` }} />
                    )}
                  </button>
                </div>

                {/* Color swatches */}
                <div className="flex gap-2.5 font-mono select-none">
                  {['#06b6d4', '#e11d48', '#10b981', '#000000'].map((color) => (
                    <div
                      key={color}
                      onClick={() => setPaintColor(color)}
                      className="w-5 h-5 rounded-full border border-black cursor-pointer flex items-center justify-center relative hover:scale-105"
                      style={{ backgroundColor: color }}
                    >
                      {paintColor === color && (
                        <div className="w-2 h-2 rounded-full bg-white border border-black" />
                      )}
                    </div>
                  ))}
                  <div className="flex items-center gap-1.5 text-[8.5px] font-bold text-slate-400 uppercase">
                    <span>Brush Size:</span>
                    <input
                      type="range" min="3" max="15" step="1"
                      value={brushSize}
                      onChange={(e) => setBrushSize(parseInt(e.target.value))}
                      className="w-16 h-1 bg-slate-200 rounded appearance-none cursor-pointer accent-black"
                    />
                  </div>
                </div>

                <div className="flex-1 bg-white border-2 border-dashed border-black/15 rounded relative overflow-hidden shadow-inner">
                  <canvas
                    ref={creativeCanvasRef}
                    width={560}
                    height={190}
                    className="absolute inset-0 w-full h-full pointer-events-none"
                  />
                  {/* Grid canvas guides */}
                  <div className="absolute inset-0 pointer-events-none opacity-5 bg-[radial-gradient(#000000_1px,transparent_1px)] [background-size:16px_16px]" />
                </div>
              </div>
            )}

            {/* TAB 2: Smart IoT Controls */}
            {activeTab === 'smarthome' && (
              <div className="h-full flex flex-col gap-6">
                <div className="flex flex-col gap-0.5 font-mono select-none">
                  <span className="text-[10px] font-black text-black uppercase">IoT Smart Living Automation hub (UC-6)</span>
                  <span className="text-[8px] text-slate-400">Pinch over targets to instantly command home devices</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 flex-1">
                  {/* Living Room Light (Click card toggler) */}
                  <div 
                    id="btn-smart-light"
                    className={`border border-black p-4 flex flex-col justify-between shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] rounded cursor-pointer relative select-none ${
                      smartLivingLight ? 'bg-amber-100/35 border-amber-500' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[9px] font-extrabold text-slate-400 uppercase">LIVING_LIGHT_A</span>
                      <span className={`w-2.5 h-2.5 rounded-full ${smartLivingLight ? 'bg-amber-500 animate-pulse' : 'bg-slate-300'}`} />
                    </div>
                    
                    <div>
                      <h4 className="font-mono text-[11px] font-black uppercase text-black">Living Room Chandelier</h4>
                      <p className="font-mono text-[8px] text-slate-400 uppercase">Command State: {smartLivingLight ? 'EMITTING' : 'DARK'}</p>
                    </div>

                    {getDwellProgressPercent('btn-smart-light') > 0 && (
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-amber-500 transition-all" style={{ width: `${getDwellProgressPercent('btn-smart-light')}%` }} />
                    )}
                  </div>

                  {/* Smart fan ventilation */}
                  <div 
                    id="btn-smart-fan"
                    className={`border border-black p-4 flex flex-col justify-between shadow-[3px_3px_0px_0px_rgba(0,0,0,1)] rounded cursor-pointer relative select-none ${
                      smartKitchenFan ? 'bg-cyan-100/35 border-cyan-500' : 'bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[9px] font-extrabold text-slate-400 uppercase">EXHAUST_FAN_B</span>
                      <span className={`w-2.5 h-2.5 rounded-full ${smartKitchenFan ? 'bg-cyan-500 animate-spin' : 'bg-slate-300'}`} />
                    </div>

                    <div>
                      <h4 className="font-mono text-[11px] font-black uppercase text-black">Kitchen Ventilation Fan</h4>
                      <p className="font-mono text-[8px] text-slate-400 uppercase">Command State: {smartKitchenFan ? 'SPINNING' : 'STOPPED'}</p>
                    </div>

                    {getDwellProgressPercent('btn-smart-fan') > 0 && (
                      <div className="absolute inset-x-0 bottom-0 h-1 bg-cyan-500 transition-all" style={{ width: `${getDwellProgressPercent('btn-smart-fan')}%` }} />
                    )}
                  </div>
                </div>

                {/* Living Area Temp (Hold gesture range slider representation) */}
                <div className="bg-[#F5F5F3] p-4 border border-black/10 flex flex-col sm:flex-row items-center justify-between gap-5 font-mono select-none">
                  <div className="w-full flex flex-col gap-1.5 text-[9px]">
                    <div className="flex justify-between items-center font-bold text-slate-500 uppercase">
                      <span>Thermostat Air Temperature</span>
                      <span className="text-black font-black bg-black text-white px-1 font-mono">
                        {livingTemp}°C
                      </span>
                    </div>
                    <input
                      type="range" min="16" max="30" step="1"
                      value={livingTemp}
                      onChange={(e) => setLivingTemp(parseInt(e.target.value))}
                      className="w-full h-1 bg-slate-200 appearance-none cursor-pointer accent-black"
                    />
                    <div className="flex justify-between text-[7px] text-slate-400">
                      <span>16°C [COLD]</span>
                      <span>22°C [COMFORT]</span>
                      <span>30°C [HEAT]</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: Directory Management */}
            {activeTab === 'files' && (
              <div className="h-full flex flex-col gap-4">
                <div className="flex flex-col gap-0.5 font-mono select-none">
                  <span className="text-[10px] font-black text-black uppercase">Logical Directory File Explorer</span>
                  <span className="text-[8px] text-slate-400 uppercase">Point over items to highlight details. Holds the directory framework.</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 flex-1">
                  {folders.map((f) => (
                    <div
                      key={f.id}
                      onClick={() => {
                        setSelectedFolderId(f.id);
                        playClickSound(750);
                      }}
                      className={`border border-black p-4 flex flex-col justify-between rounded shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] hover:shadow-none transition-all cursor-pointer relative select-none ${
                        selectedFolderId === f.id ? 'bg-zinc-100 border-black ring-1 ring-black/10' : 'bg-white'
                      }`}
                    >
                      <div className="w-10 h-10 bg-amber-100 rounded border border-amber-300 flex items-center justify-center">
                        <FolderOpen className="w-5 h-5 text-amber-600" />
                      </div>

                      <div className="space-y-0.5 pt-2 font-mono">
                        <h4 className="text-[10px] font-black text-black uppercase whitespace-nowrap overflow-hidden text-ellipsis">{f.name}</h4>
                        <p className="text-[8px] text-slate-400 uppercase">{f.fileCount} Nodes | {f.size}</p>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Selection details readout */}
                <div className="bg-white p-3 border border-black text-[9px] font-mono select-none">
                  <p className="text-slate-400 font-bold uppercase">Active Path Details:</p>
                  <p className="text-black font-black uppercase">
                    {selectedFolderId 
                      ? `Root/usr/workspace/home/${folders.find((f)=>f.id === selectedFolderId)?.name.toLowerCase().replace(' ', '_')}` 
                      : 'None selected'
                    }
                  </p>
                </div>
              </div>
            )}

            {/* TAB 4: Voice Keyboard Compiler Board */}
            {activeTab === 'aac' && (
              <div className="h-full flex flex-col gap-4">
                <div className="flex flex-col gap-0.5 font-mono select-none">
                  <span className="text-[10px] font-black text-black uppercase">Phrase Compiler & Assistive Voice Synthesizer</span>
                  <span className="text-[8px] text-slate-400 uppercase">Input characters via cursor dwell targeting, then chooseSpeak to vocalize</span>
                </div>

                {/* Compiler read-out text strip */}
                <div className="bg-white border-2 border-black p-3.5 min-h-[50px] font-mono text-sm font-bold flex items-center uppercase justify-between shadow-inner">
                  <span>{typedText || 'Awaiting phrase input letters...'}</span>
                  {typedText && (
                    <button
                      onClick={() => setTypedText('')}
                      className="text-[9px] font-mono uppercase bg-[#121212] hover:bg-zinc-800 text-white px-2 py-0.5"
                    >
                      Clear
                    </button>
                  )}
                </div>

                {/* Matrix characters board */}
                <div className="grid grid-cols-3 gap-2 flex-1">
                  {letters.map((letter) => {
                    const btnId = `btn-key-${letter}`;
                    const dwellPct = getDwellProgressPercent(btnId);
                    return (
                      <button
                        key={letter}
                        id={btnId}
                        className="py-1.5 border border-black bg-white hover:bg-[#F5F5F3] font-mono text-[10px] uppercase font-black tracking-widest relative shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] active:translate-y-px"
                      >
                        {letter}
                        
                        {/* Progressive target overlay indicator */}
                        {dwellPct > 0 && (
                          <div 
                            className="absolute inset-y-0 left-0 bg-cyan-600/10 transition-all pointer-events-none" 
                            style={{ width: `${dwellPct}%` }}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

          </div>
        </div>

        {/* Telemetry charts, tutorials and diagnostics */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 w-full">
          {/* Stability signal waveform */}
          <GazeStabilityChart gazeState={gazeState} />

          {/* Gesture Training Station card */}
          <BlinkTraining 
            gazeState={gazeState}
            config={config}
            setConfig={setConfig}
            addEvent={addEvent}
          />
        </div>

      </div>

    </div>
  );
};

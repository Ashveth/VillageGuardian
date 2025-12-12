import React, { useState, useRef, useEffect } from 'react';
import { Upload, Camera, X, Zap, ZapOff, Grid3X3, ScanLine, Aperture, AlertTriangle, Eye, Leaf, Tractor, Video, Radio, Activity } from 'lucide-react';

interface InputSectionProps {
  onAnalyze: (text: string, image: File | null) => void;
  isLoading: boolean;
}

// Rural Context Detections
const RURAL_DETECTIONS = [
  { label: 'Cattle Detected', color: 'border-amber-500 text-amber-100', bg: 'bg-amber-600/80', icon: '🐄' },
  { label: 'Uneven Path', color: 'border-stone-400 text-stone-100', bg: 'bg-stone-600/80', icon: '🪨' },
  { label: 'Waterlogging', color: 'border-sky-400 text-sky-100', bg: 'bg-sky-600/80', icon: '💧' },
  { label: 'Low Light', color: 'border-yellow-400 text-yellow-100', bg: 'bg-yellow-600/80', icon: '🌙' },
  { label: 'Muddy Road', color: 'border-orange-800 text-orange-100', bg: 'bg-orange-900/80', icon: '🌧️' },
  { label: 'Fallen Tree', color: 'border-amber-700 text-amber-100', bg: 'bg-amber-800/80', icon: '🪵' },
  { label: 'Livestock Herd', color: 'border-yellow-600 text-yellow-100', bg: 'bg-yellow-700/80', icon: '🐐' },
  { label: 'Tractor Xing', color: 'border-red-500 text-red-100', bg: 'bg-red-600/80', icon: '🚜' },
  { label: 'Open Well', color: 'border-blue-700 text-blue-100', bg: 'bg-blue-800/80', icon: '🕳️' },
  { label: 'Dense Fog', color: 'border-gray-400 text-gray-100', bg: 'bg-gray-500/80', icon: '🌫️' },
  { label: 'Landslide Area', color: 'border-stone-600 text-stone-100', bg: 'bg-stone-700/80', icon: '⛰️' },
  { label: 'Wildfire Risk', color: 'border-orange-600 text-orange-100', bg: 'bg-orange-700/80', icon: '🔥' },
];

const InputSection: React.FC<InputSectionProps> = ({ onAnalyze, isLoading }) => {
  const [text, setText] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  
  // Camera State
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [isCCTVMode, setIsCCTVMode] = useState(false); // New CCTV Mode
  const [cctvRisk, setCctvRisk] = useState(20); // Simulated live risk
  const [currentTime, setCurrentTime] = useState('');

  const [cameraError, setCameraError] = useState<string | null>(null);
  const [hasFlash, setHasFlash] = useState(false);
  const [isFlashOn, setIsFlashOn] = useState(false);
  const [showGrid, setShowGrid] = useState(true);
  
  // Zoom State
  const [zoomSupported, setZoomSupported] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [zoomRange, setZoomRange] = useState({ min: 1, max: 1 });
  const pinchStartDistRef = useRef<number>(0);
  const pinchStartZoomRef = useRef<number>(1);

  // Smart Assist State
  const [detections, setDetections] = useState<Array<{id: number, top: number, left: number, label: string, color: string, bg: string, icon: string}>>([]);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const handleImageChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setImage(file);
      const url = URL.createObjectURL(file);
      setPreviewUrl(url);
    }
  };

  const clearImage = () => {
    setImage(null);
    setPreviewUrl(null);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const startCamera = async (mode: 'standard' | 'cctv' = 'standard') => {
    setCameraError(null);
    setIsCCTVMode(mode === 'cctv');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ 
        video: { facingMode: 'environment', zoom: true } as any
      });
      streamRef.current = stream;
      setIsCameraOpen(true);

      const track = stream.getVideoTracks()[0];
      const capabilities = (track.getCapabilities ? track.getCapabilities() : {}) as any;
      const settings = (track.getSettings ? track.getSettings() : {}) as any;

      // Flash Setup
      setHasFlash(!!capabilities.torch);
      setIsFlashOn(false);

      // Zoom Setup
      if ('zoom' in capabilities) {
        setZoomSupported(true);
        setZoomRange({
          min: capabilities.zoom.min,
          max: capabilities.zoom.max
        });
        setZoom(settings.zoom || capabilities.zoom.min);
      } else {
        setZoomSupported(false);
      }

    } catch (err) {
      console.error("Camera access denied:", err);
      setCameraError("Enable camera to scan village roads.");
    }
  };

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
    setIsCCTVMode(false);
    setIsFlashOn(false);
    setZoom(1);
    setDetections([]);
  };

  const toggleFlash = async () => {
    if (!streamRef.current) return;
    const track = streamRef.current.getVideoTracks()[0];
    const newFlashState = !isFlashOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: newFlashState }] as any });
      setIsFlashOn(newFlashState);
    } catch (err) { console.error("Failed to toggle flash", err); }
  };

  // Pinch to Zoom Handlers
  const getPinchDistance = (touches: React.TouchList) => {
    return Math.hypot(
      touches[0].clientX - touches[1].clientX,
      touches[0].clientY - touches[1].clientY
    );
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length === 2) {
      pinchStartDistRef.current = getPinchDistance(e.touches);
      pinchStartZoomRef.current = zoom;
    }
  };

  const handleTouchMove = async (e: React.TouchEvent) => {
    if (e.touches.length === 2 && zoomSupported && streamRef.current) {
      const dist = getPinchDistance(e.touches);
      const scale = dist / pinchStartDistRef.current;
      
      let newZoom = pinchStartZoomRef.current * scale;
      newZoom = Math.min(Math.max(newZoom, zoomRange.min), zoomRange.max);
      
      setZoom(newZoom);

      const track = streamRef.current.getVideoTracks()[0];
      try {
        await track.applyConstraints({
          advanced: [{ zoom: newZoom }] as any
        });
      } catch (err) {
        // Silently fail
      }
    }
  };

  const capturePhoto = () => {
    if (videoRef.current) {
      const canvas = document.createElement('canvas');
      canvas.width = videoRef.current.videoWidth;
      canvas.height = videoRef.current.videoHeight;
      const ctx = canvas.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0);
        canvas.toBlob((blob) => {
          if (blob) {
            const file = new File([blob], "village_scan.jpg", { type: "image/jpeg" });
            setImage(file);
            setPreviewUrl(URL.createObjectURL(file));
            stopCamera();
          }
        }, 'image/jpeg', 0.8);
      }
    }
  };

  // Simulate Rural Detections & CCTV Risk
  useEffect(() => {
    if (!isCameraOpen) return;

    // Detection Simulation
    const detectionInterval = setInterval(() => {
      if (Math.random() > 0.6) {
        const type = RURAL_DETECTIONS[Math.floor(Math.random() * RURAL_DETECTIONS.length)];
        const newDetection = {
          id: Date.now(),
          top: 20 + Math.random() * 60,
          left: 10 + Math.random() * 80,
          label: type.label,
          color: type.color,
          bg: type.bg,
          icon: type.icon
        };
        setDetections(prev => [...prev.slice(-2), newDetection]); 
      }
      if (Math.random() > 0.5) {
        setDetections(prev => prev.slice(1));
      }
    }, 1500);

    // CCTV Risk Simulation
    const riskInterval = setInterval(() => {
        if (isCCTVMode) {
            setCurrentTime(new Date().toLocaleTimeString('en-US', {hour12: false}));
            // Fluctuate risk
            setCctvRisk(prev => {
                const change = Math.floor(Math.random() * 20) - 8; // Tendency to increase slightly or stay
                let next = prev + change;
                if (Math.random() > 0.9) next = 85; // Random spike
                if (Math.random() > 0.9) next = 20; // Random drop
                return Math.max(5, Math.min(95, next));
            });
        }
    }, 1000);

    return () => {
        clearInterval(detectionInterval);
        clearInterval(riskInterval);
    };
  }, [isCameraOpen, isCCTVMode]);

  useEffect(() => {
    if (isCameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(e => console.error("Error playing video:", e));
    }
  }, [isCameraOpen]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!text && !image) return;
    onAnalyze(text, image);
  };

  const isHighRisk = cctvRisk > 75;

  return (
    <div className={`w-full bg-[#F5DEB3] bg-opacity-30 backdrop-blur-sm border-2 rounded-[2rem] shadow-[0_4px_20px_rgba(139,69,19,0.15)] mb-8 overflow-hidden transition-all duration-500 relative group ${isCCTVMode && isHighRisk ? 'border-red-600 shadow-[0_0_30px_rgba(220,38,38,0.5)] animate-pulse' : 'border-[#D2B48C]'}`}>
      
      {/* Texture Overlay */}
      <div className="absolute inset-0 bg-grain opacity-30 pointer-events-none"></div>

      {/* Camera View Overlay */}
      {isCameraOpen ? (
        <div 
          className={`relative aspect-[4/3] sm:aspect-video flex flex-col items-center justify-center animate-in fade-in duration-700 touch-none overflow-hidden ${isCCTVMode ? 'bg-black' : 'bg-[#2C1A0E]'}`}
          onTouchStart={handleTouchStart}
          onTouchMove={handleTouchMove}
        >
          <video 
            ref={videoRef} 
            className={`absolute inset-0 w-full h-full object-cover transition-all duration-500 ${isCCTVMode ? 'opacity-80 contrast-125 saturate-50' : 'opacity-90 sepia-[0.2]'}`}
            muted
            playsInline
          />

          {/* CCTV Scanline & Noise Overlay */}
          {isCCTVMode && (
            <div className="absolute inset-0 pointer-events-none z-10" style={{
                background: 'repeating-linear-gradient(0deg, rgba(0,0,0,0.15) 0px, rgba(0,0,0,0.15) 1px, transparent 1px, transparent 3px)',
                boxShadow: 'inset 0 0 50px rgba(0,0,0,0.6)'
            }}></div>
          )}

          {/* Detections - Style changes based on mode */}
          {detections.map(d => (
            <div 
              key={d.id}
              className={`absolute border-2 ${isCCTVMode ? 'border-red-500 border-dashed' : 'border-dashed ' + d.color} opacity-80 rounded-lg pointer-events-none transition-all duration-500 animate-in zoom-in-75 z-20`}
              style={{
                top: `${d.top}%`,
                left: `${d.left}%`,
                width: '18%',
                height: '18%',
              }}
            >
              <span className={`absolute -top-7 left-0 text-xs px-2 py-1 rounded shadow-md font-medium flex items-center gap-1 ${isCCTVMode ? 'bg-red-600 text-white' : d.bg + ' ' + d.color.split(' ')[1]}`}>
                <span className="text-sm">{d.icon}</span> {d.label}
              </span>
            </div>
          ))}

          {/* MODE: STANDARD AR HUD */}
          {!isCCTVMode && (
            <div className="absolute inset-0 pointer-events-none">
                {/* Bamboo Corners */}
                <div className="absolute top-4 left-4 w-12 h-12 border-t-4 border-l-4 border-[#8B4513] rounded-tl-xl opacity-80"></div>
                <div className="absolute top-4 right-4 w-12 h-12 border-t-4 border-r-4 border-[#8B4513] rounded-tr-xl opacity-80"></div>
                <div className="absolute bottom-4 left-4 w-12 h-12 border-b-4 border-l-4 border-[#8B4513] rounded-bl-xl opacity-80"></div>
                <div className="absolute bottom-4 right-4 w-12 h-12 border-b-4 border-r-4 border-[#8B4513] rounded-br-xl opacity-80"></div>
                
                {/* Center Focus */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-24 h-24 border-2 border-[#D2B48C]/50 rounded-full flex items-center justify-center">
                <div className="w-2 h-2 bg-amber-400 rounded-full animate-pulse shadow-[0_0_10px_#FFA500]"></div>
                </div>

                {/* Status Text */}
                <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-[#3E2723]/80 px-4 py-1.5 rounded-full text-[11px] tracking-widest text-amber-100 font-medium backdrop-blur-sm border border-amber-900/50 flex items-center gap-2 shadow-lg">
                <Leaf className="w-3 h-3 text-green-400 animate-wind" />
                NATURE SCAN ACTIVE
                </div>
            </div>
          )}

          {/* MODE: CCTV HUD */}
          {isCCTVMode && (
             <div className="absolute inset-0 pointer-events-none font-mono z-30">
                 {/* Top Info Bar */}
                 <div className="absolute top-4 left-4 flex flex-col gap-1">
                     <div className="flex items-center gap-2 bg-black/60 px-2 py-1 rounded">
                         <div className="w-3 h-3 bg-red-600 rounded-full animate-pulse"></div>
                         <span className="text-red-500 text-xs font-bold tracking-widest">REC</span>
                     </div>
                     <span className="text-white/80 text-[10px]">{currentTime}</span>
                 </div>
                 
                 <div className="absolute top-4 right-4">
                     <span className="text-green-500/80 text-xs font-bold tracking-widest">CAM-04 [LIVE]</span>
                 </div>

                 {/* Real-time Risk Sliding Bar (Right) */}
                 <div className="absolute right-4 top-1/2 -translate-y-1/2 h-48 w-4 bg-black/50 border border-white/20 rounded-full overflow-hidden flex flex-col justify-end p-0.5">
                     <div 
                        className={`w-full rounded-full transition-all duration-500 ${isHighRisk ? 'bg-red-500 animate-pulse' : 'bg-gradient-to-t from-green-500 via-yellow-500 to-red-500'}`}
                        style={{ height: `${cctvRisk}%` }}
                     ></div>
                 </div>
                 <div className="absolute right-10 top-1/2 -translate-y-1/2 text-[10px] text-white/70 rotate-90 origin-right">
                     RISK LEVEL
                 </div>

                 {/* High Risk Alert Center */}
                 {isHighRisk && (
                     <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 bg-red-600/90 text-white px-6 py-4 border-2 border-red-400 shadow-[0_0_30px_rgba(220,38,38,0.8)] animate-bounce text-center">
                         <AlertTriangle className="w-8 h-8 mx-auto mb-2" />
                         <div className="text-xl font-bold tracking-widest">HIGH RISK</div>
                         <div className="text-xs uppercase">Unsafe Conditions</div>
                     </div>
                 )}
                 
                 {/* Crosshair */}
                 <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-8 h-8 border border-white/30"></div>
                 <div className="absolute top-1/2 left-0 w-full h-[1px] bg-white/10"></div>
                 <div className="absolute top-0 left-1/2 h-full w-[1px] bg-white/10"></div>
             </div>
          )}

          {/* Grid Overlay (Standard only) */}
          {showGrid && !isCCTVMode && (
            <div className="absolute inset-0 grid grid-cols-3 grid-rows-3 pointer-events-none z-10 opacity-20">
               {[...Array(9)].map((_, i) => (
                 <div key={i} className="border border-[#F5DEB3]" />
               ))}
            </div>
          )}

          {/* Top Controls */}
          <div className="absolute top-0 left-0 right-0 p-4 flex justify-between items-center z-40">
             <div className="flex gap-3">
                {hasFlash && (
                  <button onClick={toggleFlash} className={`p-3 rounded-full backdrop-blur-md transition-all active:scale-95 border-2 ${isFlashOn ? 'bg-amber-500 text-white border-amber-600 shadow-lg' : 'bg-black/30 text-white border-white/20'}`}>
                    {isFlashOn ? <Zap className="w-5 h-5 fill-current" /> : <ZapOff className="w-5 h-5" />}
                  </button>
                )}
                {!isCCTVMode && (
                    <button onClick={() => setShowGrid(!showGrid)} className={`p-3 rounded-full backdrop-blur-md transition-all active:scale-95 border-2 ${showGrid ? 'bg-green-700/80 text-white border-green-800' : 'bg-black/30 text-white border-white/20'}`}>
                    <Grid3X3 className="w-5 h-5" />
                    </button>
                )}
             </div>

             <button onClick={stopCamera} className="p-3 rounded-full bg-red-800/80 hover:bg-red-900 text-white backdrop-blur-md transition-all active:scale-95 shadow-lg border-2 border-red-900/50">
                <X className="w-5 h-5" />
              </button>
          </div>

          {/* Bottom Capture Button (Standard Only) or CCTV Stop */}
          <div className="absolute bottom-8 flex items-center justify-center w-full z-40 pointer-events-none">
            {!isCCTVMode ? (
                <button onClick={capturePhoto} className="pointer-events-auto group relative p-1 rounded-full transition-all active:scale-90">
                <div className="absolute inset-0 bg-white/20 rounded-full animate-ping group-hover:animate-none"></div>
                <div className="w-20 h-20 bg-white rounded-full border-4 border-[#D2B48C] shadow-[0_0_20px_rgba(210,180,140,0.5)] flex items-center justify-center">
                    <div className="w-16 h-16 bg-[#F5DEB3] rounded-full group-hover:bg-amber-100 transition-colors"></div>
                </div>
                </button>
            ) : (
                <div className="bg-black/60 px-4 py-2 rounded-full border border-white/20 backdrop-blur pointer-events-auto">
                     <div className="flex items-center gap-3">
                        <Activity className="w-5 h-5 text-green-400 animate-pulse" />
                        <span className="text-xs text-white font-mono">LIVE ANALYSIS RUNNING...</span>
                     </div>
                </div>
            )}
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col relative">
          
          {/* Main Input Area */}
          <div className="p-4 sm:p-6 space-y-4">
            <div className="relative">
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="Describe the village road, weather, or crowd..."
                className="w-full bg-[#FFFBF0] border-2 border-[#D2B48C] rounded-2xl p-5 text-[#5C4033] placeholder-[#A08870] focus:outline-none focus:ring-4 focus:ring-[#D2B48C]/30 focus:border-[#8B4513] resize-none h-32 text-base transition-all shadow-inner font-medium"
                disabled={isLoading}
              />
            </div>

            {/* Selected Image Card */}
            {previewUrl && (
              <div className="animate-in slide-in-from-left-4 duration-700 ease-out">
                <div className="relative flex flex-row items-center gap-4 bg-[#FFF8E7] border border-[#D2B48C] rounded-xl p-3 pr-12 overflow-hidden shadow-sm hover:shadow-md transition-all">
                  <div className="relative h-16 w-16 flex-shrink-0">
                     <img src={previewUrl} alt="Preview" className="h-full w-full rounded-lg object-cover shadow-sm sepia-[0.3]" />
                  </div>
                  
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-bold text-[#8B4513] uppercase tracking-wider mb-0.5 flex items-center gap-1">
                      <Tractor className="w-3 h-3" /> Image Added
                    </span>
                    <span className="text-sm text-[#5C4033] truncate font-medium">{image?.name || "Village Photo"}</span>
                    <span className="text-[10px] text-[#8D6E63]">{(image?.size ? (image.size / 1024 / 1024).toFixed(2) : 0)} MB</span>
                  </div>

                  <button
                    type="button"
                    onClick={clearImage}
                    className="absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-full bg-[#EFEBE9] text-[#8D6E63] hover:bg-red-100 hover:text-red-600 transition-colors"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {cameraError && (
             <div className="mx-5 bg-amber-100 text-amber-800 text-xs py-3 px-4 rounded-xl border border-amber-200 mb-2 flex items-center gap-2 shadow-sm">
                <AlertTriangle className="w-4 h-4 text-amber-600" />
                {cameraError}
             </div>
          )}

          {/* Footer Toolbar - Wood/Clay Aesthetics */}
          <div className="bg-[#E8D5B5]/40 border-t border-[#D2B48C]/50 p-4 sm:p-5 flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
            
            {/* Input Actions */}
            <div className="grid grid-cols-3 gap-3 w-full md:w-auto">
              <input type="file" ref={fileInputRef} onChange={handleImageChange} accept="image/*" className="hidden" disabled={isLoading} />
              
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isLoading}
                className="flex flex-col items-center justify-center gap-1 px-2 py-3 bg-[#FFFBF0] hover:bg-white text-[#5C4033] border border-[#D2B48C] rounded-xl text-xs font-bold transition-all hover:-translate-y-0.5 shadow-sm hover:shadow-md active:scale-95 active:shadow-inner"
              >
                <Upload className="w-4 h-4" />
                <span>Upload</span>
              </button>

              <button
                type="button"
                onClick={() => startCamera('standard')}
                disabled={isLoading}
                className="flex flex-col items-center justify-center gap-1 px-2 py-3 bg-[#FFFBF0] hover:bg-white text-[#5C4033] border border-[#D2B48C] rounded-xl text-xs font-bold transition-all hover:-translate-y-0.5 shadow-sm hover:shadow-md active:scale-95 active:shadow-inner"
              >
                <Camera className="w-4 h-4" />
                <span>Camera</span>
              </button>

              <button
                type="button"
                onClick={() => startCamera('cctv')}
                disabled={isLoading}
                className="flex flex-col items-center justify-center gap-1 px-2 py-3 bg-[#3E2723] hover:bg-[#5D4037] text-white border border-[#3E2723] rounded-xl text-xs font-bold transition-all hover:-translate-y-0.5 shadow-sm hover:shadow-md active:scale-95 active:shadow-inner"
              >
                <Video className="w-4 h-4 text-red-400" />
                <span>Live CCTV</span>
              </button>
            </div>

            {/* Submit Button - Clay Button */}
            <button
              type="submit"
              disabled={isLoading || (!text && !image)}
              className={`flex items-center justify-center gap-3 px-8 py-3 rounded-xl font-bold text-sm tracking-wide transition-all transform active:scale-95 shadow-lg w-full md:w-auto md:min-w-[200px] border-b-4 ${
                isLoading || (!text && !image)
                  ? 'bg-stone-200 text-stone-400 border-stone-300 cursor-not-allowed'
                  : 'bg-[#8B4513] hover:bg-[#A0522D] text-amber-50 border-[#5D4037] shadow-amber-900/20'
              }`}
            >
              {isLoading ? (
                <>
                  <Aperture className="w-5 h-5 animate-spin" />
                  <span>ANALYZING...</span>
                </>
              ) : (
                <>
                  <span>DETECT RISKS</span>
                  <ScanLine className="w-5 h-5" />
                </>
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default InputSection;
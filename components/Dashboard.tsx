import React, { useState, useEffect, useRef } from 'react';
import { GuardianResponse, CommunityReport, SmartNotification } from '../types';
import L from 'leaflet';
import { jsPDF } from 'jspdf';
import { 
  AlertTriangle, 
  MapPin, 
  Shield, 
  Info, 
  Zap,
  Users,
  ThermometerSun,
  Siren,
  ChevronDown,
  Navigation,
  Volume2,
  Phone,
  Ambulance,
  TrendingUp,
  Clock,
  Sun,
  Sprout,
  Droplets,
  Maximize2,
  Plus,
  X,
  Eye,
  Megaphone,
  CheckCircle,
  BellRing,
  Download
} from 'lucide-react';

interface DashboardProps {
  data: GuardianResponse;
  reports: CommunityReport[];
  onAddReport: (type: string, description: string) => Promise<boolean>;
  analyzedImage?: string | null;
}

// --- Helper Components ---

const GlowingLine = ({ colorClass = "bg-amber-500", width="w-full" }: { colorClass?: string, width?: string }) => (
  <div className={`h-[2px] ${width} bg-black/5 mt-1 relative overflow-hidden rounded-full opacity-80`}>
    <div className={`absolute top-0 left-0 w-full h-full ${colorClass} blur-[2px] animate-neon-scan`}></div>
    <div className={`absolute top-0 left-0 w-full h-full ${colorClass} opacity-60 animate-neon-scan`}></div>
  </div>
);

const NotificationToast = ({ notification, onClose }: { notification: SmartNotification; onClose: () => void }) => {
  useEffect(() => {
    const timer = setTimeout(onClose, 8000); // Auto dismiss after 8s
    return () => clearTimeout(timer);
  }, [onClose]);

  let bgClass = 'bg-[#FFF3E0]/80 border-white/60';
  let iconClass = 'text-amber-600';
  let Icon = AlertTriangle;

  if (notification.priority === 'high') {
    bgClass = 'bg-[#FFEBEE]/80 border-white/60';
    iconClass = 'text-red-600';
  } else if (notification.type === 'weather') {
    bgClass = 'bg-[#E1F5FE]/80 border-white/60';
    iconClass = 'text-sky-600';
    Icon = ThermometerSun;
  } else if (notification.type === 'crowd') {
    bgClass = 'bg-[#E8F5E9]/80 border-white/60';
    iconClass = 'text-green-600';
    Icon = Users;
  }

  return (
    <div className={`pointer-events-auto flex items-start gap-3 p-4 rounded-xl border shadow-[0_8px_32px_0_rgba(31,38,135,0.07)] backdrop-blur-md mb-3 animate-in slide-in-from-right-full duration-500 relative overflow-hidden ${bgClass} max-w-sm w-full`}>
      <div className={`p-2 rounded-full bg-white/50 ${iconClass} shadow-sm`}>
        <Icon className="w-5 h-5" />
      </div>
      <div className="flex-1 pr-6">
        <h4 className={`text-xs font-bold uppercase tracking-wider mb-1 ${iconClass}`}>
          {notification.priority === 'high' ? 'Urgent Alert' : 'Smart Notice'}
        </h4>
        <p className="text-sm font-medium text-[#3E2723] leading-snug">
          {notification.message}
        </p>
      </div>
      <button 
        onClick={onClose}
        className="absolute top-2 right-2 p-1 text-[#8D6E63] hover:text-[#5D4037] hover:bg-black/5 rounded-full transition-colors"
      >
        <X className="w-4 h-4" />
      </button>
      
      {/* ProgressBar (optional visual) */}
      <div className={`absolute bottom-0 left-0 h-1 ${iconClass.replace('text', 'bg')} opacity-30 animate-[width_8s_linear_forwards]`} style={{ width: '0%' }}></div>
    </div>
  );
};

const AnimatedNumber = ({ value }: { value: number }) => {
  const [displayValue, setDisplayValue] = useState(0);

  useEffect(() => {
    let start = 0;
    const end = value;
    const duration = 2000;
    const incrementTime = duration / (end || 1);
    if (end === 0) { setDisplayValue(0); return; }
    const timer = setInterval(() => {
      start += 1;
      setDisplayValue(start);
      if (start >= end) clearInterval(timer);
    }, incrementTime > 0 ? incrementTime : 10);
    return () => clearInterval(timer);
  }, [value]);

  return <span>{displayValue}</span>;
};

const WaterRiskGauge = ({ percentage, color }: { percentage: number; color: string }) => {
  return (
    <div className="relative w-20 h-24 bg-[#EFEBE9]/50 border-2 border-[#D7CCC8]/60 rounded-b-3xl rounded-t-lg overflow-hidden shadow-inner mx-auto group backdrop-blur-sm">
      {/* Water Level */}
      <div 
        className={`absolute bottom-0 left-0 right-0 transition-all duration-[2s] ease-[cubic-bezier(0.25,0.1,0.25,1)] opacity-80 ${color === 'red' ? 'bg-red-500' : color === 'amber' ? 'bg-amber-500' : 'bg-emerald-500'}`}
        style={{ height: `${percentage}%` }}
      >
        <div className="absolute top-0 left-0 right-0 h-2 bg-white/30 animate-pulse"></div>
        {/* Bubbles */}
        <div className="absolute bottom-2 left-2 w-1 h-1 bg-white/40 rounded-full animate-ping"></div>
        <div className="absolute bottom-6 right-4 w-1.5 h-1.5 bg-white/40 rounded-full animate-bounce"></div>
      </div>
      
      {/* Percentage Text */}
      <div className="absolute inset-0 flex items-center justify-center z-10">
        <span className="text-xl font-bold text-[#3E2723] drop-shadow-sm bg-white/40 px-1 rounded backdrop-blur-[2px]">
          <AnimatedNumber value={percentage} />%
        </span>
      </div>
    </div>
  );
};

const LeafletMapWidget = ({ reports }: { reports: CommunityReport[] }) => {
  const mapContainer = useRef<HTMLDivElement>(null);
  const mapInstance = useRef<L.Map | null>(null);
  const markersRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (mapContainer.current && !mapInstance.current) {
      // Default to a central location (e.g. Nagpur/Central India) if geo fails
      const defaultLat = 20.5937;
      const defaultLng = 78.9629;

      const map = L.map(mapContainer.current, {
        zoomControl: false,
        attributionControl: false,
        dragging: true,
        scrollWheelZoom: false 
      }).setView([defaultLat, defaultLng], 13);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        className: 'village-map-tiles'
      }).addTo(map);

      // Village Center
      L.circleMarker([defaultLat, defaultLng], {
        color: '#8B4513',
        fillColor: '#E65100',
        fillOpacity: 0.9,
        radius: 8,
        weight: 3
      }).addTo(map);

      // Risk Zone
      L.circle([defaultLat + 0.005, defaultLng + 0.005], {
        color: '#B71C1C',
        fillColor: '#EF5350',
        fillOpacity: 0.3,
        radius: 500,
        weight: 1,
        dashArray: '5, 5'
      }).addTo(map);

      // Layer group for reports
      markersRef.current = L.layerGroup().addTo(map);

      mapInstance.current = map;

      // Geolocation
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            if (mapInstance.current) {
              const { latitude, longitude } = position.coords;
              mapInstance.current.setView([latitude, longitude], 14);
            }
          },
          (err) => console.log("Geo access denied, using default"),
          { enableHighAccuracy: true }
        );
      }
    }
  }, []);

  // Update markers when reports change
  useEffect(() => {
    if (mapInstance.current && markersRef.current) {
      markersRef.current.clearLayers();

      reports.forEach(report => {
        let color = '#757575';
        let iconHtml = '<div style="background:gray; width:100%; height:100%; border-radius:50%"></div>';
        
        // Marker styling based on type/severity
        if (report.severity === 'high') color = '#D32F2F';
        else if (report.severity === 'medium') color = '#F57C00';
        else color = '#388E3C';

        if (report.type === 'pothole') iconHtml = '🪨';
        if (report.type === 'flooding') iconHtml = '💧';
        if (report.type === 'suspicious') iconHtml = '👁️';
        if (report.type === 'roadblock') iconHtml = '🛑';

        const customIcon = L.divIcon({
          className: 'custom-div-icon',
          html: `<div style="background-color: ${color}; width: 30px; height: 30px; border-radius: 50%; display: flex; align-items: center; justify-content: center; border: 2px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.3); font-size: 16px;">${iconHtml}</div>`,
          iconSize: [30, 30],
          iconAnchor: [15, 15]
        });

        const marker = L.marker([report.location.lat, report.location.lng], { icon: customIcon })
          .bindPopup(`
            <div style="font-family: sans-serif; min-width: 150px;">
              <strong style="color:${color}; text-transform: uppercase; font-size: 11px;">${report.type}</strong>
              <p style="margin: 4px 0; font-size: 13px;">${report.summary}</p>
              <span style="font-size: 10px; color: #666;">${report.timestamp}</span>
            </div>
          `);
        
        markersRef.current?.addLayer(marker);
      });
    }
  }, [reports]);

  return <div ref={mapContainer} className="w-full h-full z-0 bg-[#E0E0E0]" />;
};

const RiskCard = ({ title, scoreStr, icon: Icon }: { title: string; scoreStr: string; icon: any }) => {
  const score = parseInt(scoreStr.replace('%', '')) || 0;
  const [isExpanded, setIsExpanded] = useState(false);

  // Rural Color Palette
  let colorClass = "text-[#33691E]"; // Dark Green
  let bgClass = "bg-[#DCEDC8]"; // Light Green
  let gaugeColor = "emerald";
  let neonColor = "bg-emerald-400";

  if (score > 30 && score <= 70) {
    colorClass = "text-[#E65100]"; // Deep Orange
    bgClass = "bg-[#FFE0B2]"; // Light Orange
    gaugeColor = "amber";
    neonColor = "bg-amber-400";
  } else if (score > 70) {
    colorClass = "text-[#B71C1C]"; // Dark Red
    bgClass = "bg-[#FFCDD2]"; // Light Red
    gaugeColor = "red";
    neonColor = "bg-red-500";
  }

  return (
    <div 
      onClick={() => setIsExpanded(!isExpanded)}
      className={`relative overflow-hidden transition-all duration-500 cursor-pointer group rounded-2xl border border-white/40 bg-[#FFF8E1]/60 backdrop-blur-md shadow-lg hover:shadow-xl hover:-translate-y-1 ${isExpanded ? 'row-span-2 ring-2 ring-[#8D6E63]/30' : ''}`}
    >
      <div className="p-4 flex flex-col h-full relative z-10">
        <div className="flex justify-between items-start mb-2">
          <div className={`p-2.5 rounded-xl ${bgClass}/80 border border-white/50 shadow-sm backdrop-blur-sm`}>
            <Icon className={`w-6 h-6 ${colorClass}`} />
          </div>
          <div className={`transition-transform duration-500 text-[#8D6E63] ${isExpanded ? 'rotate-180' : ''}`}>
            <ChevronDown className="w-5 h-5" />
          </div>
        </div>
        
        <div className="flex-1 flex flex-row items-center justify-between mt-2">
          <div>
            <div className="mb-1">
              <h4 className="text-[#8D6E63] text-xs font-bold uppercase tracking-widest opacity-90">{title}</h4>
              <GlowingLine colorClass={neonColor} width="w-20" />
            </div>
            <div className={`text-xl font-bold ${colorClass} tracking-tight font-serif drop-shadow-sm`}>
              {score < 30 ? 'Safe' : score < 70 ? 'Caution' : 'Danger'}
            </div>
          </div>
          <div className="transform scale-75 origin-right">
             <WaterRiskGauge percentage={score} color={gaugeColor} />
          </div>
        </div>
        
        <div className={`transition-all duration-700 ease-in-out overflow-hidden ${isExpanded ? 'max-h-40 mt-3 pt-3 border-t border-[#D7CCC8]/50 opacity-100' : 'max-h-0 opacity-0'}`}>
             <p className="text-xs text-[#5D4037] font-medium leading-relaxed italic">
               "Keep alert. Conditions suggest {title.toLowerCase()} levels are {score}%."
             </p>
        </div>
      </div>
      
      {/* Paper texture overlay - maintained for aesthetic but transparent */}
      <div className="absolute inset-0 bg-grain opacity-10 pointer-events-none"></div>
    </div>
  );
};

// --- Report Modal ---
const ReportModal = ({ isOpen, onClose, onSubmit }: { isOpen: boolean; onClose: () => void; onSubmit: (type: string, desc: string) => Promise<boolean> }) => {
  const [type, setType] = useState('pothole');
  const [desc, setDesc] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    const success = await onSubmit(type, desc);
    setIsSubmitting(false);
    if (success) {
      setDesc('');
      onClose();
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={onClose}></div>
      <div className="relative bg-[#FFF3E0]/90 backdrop-blur-xl w-full max-w-md rounded-xl shadow-2xl border border-white/50 overflow-hidden animate-in zoom-in-95 duration-200">
        
        {/* Notice Board Header */}
        <div className="bg-[#5D4037]/90 p-4 text-center border-b border-[#8D6E63] relative backdrop-blur-md">
           <h3 className="text-amber-100 font-bold text-lg uppercase tracking-widest flex items-center justify-center gap-2">
             <Megaphone className="w-5 h-5" />
             Report Hazard
           </h3>
           <div className="absolute top-1/2 -translate-y-1/2 right-4 w-3 h-3 bg-[#A1887F] rounded-full border border-black/20 shadow-inner"></div>
           <div className="absolute top-1/2 -translate-y-1/2 left-4 w-3 h-3 bg-[#A1887F] rounded-full border border-black/20 shadow-inner"></div>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-xs font-bold text-[#5D4037] uppercase mb-2">Issue Type</label>
            <div className="grid grid-cols-2 gap-2">
               {['pothole', 'flooding', 'suspicious', 'roadblock'].map(t => (
                 <button
                   key={t}
                   type="button"
                   onClick={() => setType(t)}
                   className={`p-2 rounded-lg text-xs font-bold border transition-all ${type === t ? 'bg-[#8D6E63] text-white border-[#5D4037] shadow-md' : 'bg-white/50 text-[#8D6E63] border-[#D7CCC8] hover:bg-white'}`}
                 >
                   {t.toUpperCase()}
                 </button>
               ))}
            </div>
          </div>
          
          <div>
             <label className="block text-xs font-bold text-[#5D4037] uppercase mb-2">Description</label>
             <textarea 
               value={desc}
               onChange={(e) => setDesc(e.target.value)}
               className="w-full bg-white/60 border border-[#D7CCC8] rounded-lg p-3 text-[#5D4037] placeholder-stone-400 focus:outline-none focus:border-[#8D6E63] focus:bg-white/80 resize-none h-24 font-serif text-sm backdrop-blur-sm transition-all"
               placeholder="Describe the location and severity..."
               required
             />
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="flex-1 py-3 text-[#5D4037] font-bold text-sm bg-transparent hover:bg-[#D7CCC8]/30 rounded-lg">Cancel</button>
            <button 
              type="submit" 
              disabled={isSubmitting}
              className="flex-1 py-3 bg-[#E65100] text-white font-bold text-sm rounded-lg shadow-lg border-b-4 border-[#BF360C] hover:bg-[#EF6C00] active:translate-y-0.5 active:shadow-md disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {isSubmitting ? 'Verifying...' : 'Submit Report'}
              {!isSubmitting && <CheckCircle className="w-4 h-4" />}
            </button>
          </div>
        </form>
        
        {/* Paper texture */}
        <div className="absolute inset-0 bg-grain opacity-10 pointer-events-none"></div>
      </div>
    </div>
  );
};

// --- Main Dashboard Component ---

const Dashboard: React.FC<DashboardProps> = ({ data, reports, onAddReport, analyzedImage }) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [activeToasts, setActiveToasts] = useState<SmartNotification[]>([]);
  
  // Effect to trigger toasts when new notifications arrive
  useEffect(() => {
    if (data.smart_notifications && data.smart_notifications.length > 0) {
      setActiveToasts(data.smart_notifications);
    }
  }, [data.smart_notifications]);

  const removeToast = (index: number) => {
    setActiveToasts(prev => prev.filter((_, i) => i !== index));
  };
  
  const speakSummary = () => {
    if ('speechSynthesis' in window) {
      const utterance = new SpeechSynthesisUtterance(data.public_friendly_summary);
      window.speechSynthesis.speak(utterance);
    }
  };

  const generatePDF = () => {
    const doc = new jsPDF();
    const primaryColor = '#8B4513'; // SaddleBrown
    const secondaryColor = '#556B2F'; // DarkOliveGreen

    // 1. Header
    doc.setFillColor(253, 246, 227); // Soft paper background color approximation rect
    doc.rect(0, 0, 210, 297, 'F');
    
    doc.setFont("helvetica", "bold");
    doc.setFontSize(22);
    doc.setTextColor(primaryColor);
    doc.text("VillageGuardian Safety Report", 105, 20, { align: "center" });
    
    doc.setFontSize(10);
    doc.setTextColor(100, 100, 100);
    doc.text(`Generated: ${new Date().toLocaleString()}`, 105, 28, { align: "center" });

    let yPos = 40;

    // 2. Analyzed Image (if available)
    if (analyzedImage) {
        try {
            // Keep aspect ratio roughly 16:9 or similar within bounds
            const imgProps = doc.getImageProperties(analyzedImage);
            const imgWidth = 100;
            const imgHeight = (imgProps.height * imgWidth) / imgProps.width;
            
            doc.addImage(analyzedImage, 'JPEG', 55, yPos, imgWidth, imgHeight);
            yPos += imgHeight + 10;
        } catch (e) {
            console.error("Error adding image to PDF", e);
        }
    }

    // 3. Executive Summary
    doc.setFontSize(14);
    doc.setTextColor(primaryColor);
    doc.text("Risk Assessment Summary", 20, yPos);
    yPos += 8;
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(60, 60, 60);
    const splitSummary = doc.splitTextToSize(data.public_friendly_summary, 170);
    doc.text(splitSummary, 20, yPos);
    yPos += (splitSummary.length * 5) + 10;

    // 4. Risk Scores Table
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(primaryColor);
    doc.text("Detailed Risk Metrics", 20, yPos);
    yPos += 10;

    const risks = [
        { label: "Road Accident Risk", value: data.risk_scores.accident_risk },
        { label: "Crime/Theft Risk", value: data.risk_scores.crime_risk },
        { label: "Crowd Anomaly", value: data.risk_scores.crowd_anomaly },
        { label: "Environmental Risk", value: data.risk_scores.environmental_risk },
    ];

    risks.forEach(risk => {
        doc.setFont("helvetica", "normal");
        doc.setTextColor(0, 0, 0);
        doc.text(risk.label, 30, yPos);
        
        doc.setFont("helvetica", "bold");
        const val = parseInt(risk.value);
        if (val > 70) doc.setTextColor(220, 53, 69); // Red
        else if (val > 30) doc.setTextColor(255, 193, 7); // Orange/Amber
        else doc.setTextColor(40, 167, 69); // Green
        
        doc.text(risk.value, 160, yPos, { align: 'right' });
        yPos += 7;
    });
    yPos += 10;

    // 5. Safety Advice
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(secondaryColor);
    doc.text("Recommended Actions", 20, yPos);
    yPos += 8;
    
    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.setTextColor(0, 0, 0);
    doc.text(`Safe Route: ${data.safe_route_suggestion}`, 20, yPos);
    yPos += 8;

    data.preventive_actions.forEach(action => {
        doc.text(`• ${action}`, 25, yPos);
        yPos += 6;
    });

    // Save
    doc.save("village_guardian_report.pdf");
  };

  return (
    <div className="animate-in fade-in slide-in-from-bottom-8 duration-1000 space-y-6 pb-24 relative">
      <ReportModal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} onSubmit={onAddReport} />

      {/* --- Smart Notifications Container (Toast Layer) --- */}
      <div className="fixed top-24 right-4 z-50 flex flex-col gap-2 items-end pointer-events-none">
        {activeToasts.map((note, idx) => (
          <NotificationToast 
            key={idx + note.message} // simple key
            notification={note}
            onClose={() => removeToast(idx)}
          />
        ))}
      </div>

      {/* 1. Daily Digest (News Ticker Style - Rural) */}
      <div className="bg-[#FFF3E0]/70 backdrop-blur-md border border-white/50 rounded-xl p-3 flex items-center gap-3 overflow-hidden shadow-lg">
        <div className="flex-shrink-0 bg-orange-100/80 text-orange-600 p-1.5 rounded-lg border border-orange-200">
           <Sun className="w-4 h-4" />
        </div>
        <div className="flex-1 overflow-hidden">
          <p className="text-xs md:text-sm text-[#5D4037] whitespace-nowrap animate-[marquee_20s_linear_infinite] font-medium">
            <span className="font-bold text-[#E65100]">VILLAGE UPDATE: </span>
            {data.daily_digest}
          </p>
        </div>
      </div>

      {/* 2. Hero Summary Card - Clay Tablet Style */}
      <div className="relative overflow-hidden rounded-3xl bg-[#EFEBE9]/60 backdrop-blur-xl border border-white/40 p-6 shadow-2xl group">
        {/* Decorative Corner */}
        <div className="absolute top-0 right-0 w-24 h-24 bg-[#D7CCC8]/30 rounded-bl-[4rem] pointer-events-none"></div>
        
        <div className="relative z-10 flex flex-col gap-6">
          <div className="flex flex-col md:flex-row gap-6 justify-between items-start md:items-center">
            <div className="space-y-3 max-w-2xl">
              <div className="mb-1">
                <div className="flex items-center gap-2 text-[#8D6E63]">
                  <Info className="w-4 h-4" />
                  <span className="text-xs font-bold uppercase tracking-widest">Village Status Report</span>
                </div>
                <GlowingLine colorClass="bg-amber-500" width="w-48" />
              </div>
              <p className="text-lg md:text-2xl text-[#3E2723] font-serif leading-relaxed drop-shadow-sm">
                "{data.public_friendly_summary}"
              </p>
            </div>
            
            <div className="flex gap-3 self-start md:self-center">
               <button onClick={speakSummary} className="p-3 rounded-xl bg-[#D7CCC8]/60 hover:bg-[#D7CCC8] backdrop-blur-sm text-[#3E2723] transition-colors border border-white/40 shadow-sm active:translate-y-0.5">
                 <Volume2 className="w-5 h-5" />
               </button>
               <button 
                  onClick={generatePDF}
                  className="flex items-center gap-2 px-5 py-3 rounded-xl bg-[#5D4037]/90 hover:bg-[#4E342E] backdrop-blur-sm text-[#EFEBE9] font-bold shadow-lg shadow-[#5D4037]/20 transition-all hover:scale-105 active:scale-95 border-b-4 border-[#3E2723]"
               >
                  <Download className="w-5 h-5" />
                  <span>Save Report</span>
               </button>
            </div>
          </div>

          {/* Timeline Visualizer - Pathway Style */}
          {data.timeline && data.timeline.length > 0 && (
            <div className="mt-2 pt-6 border-t border-[#D7CCC8]/50 relative">
              <div className="flex items-center gap-2 mb-4 text-[#8D6E63]">
                <Clock className="w-4 h-4" />
                <span className="text-xs font-bold uppercase tracking-widest">Next Hour Path</span>
              </div>
              
              {/* Connected Dots/Path */}
              <div className="relative h-24 flex justify-between items-end px-4">
                 {/* Line connecting points */}
                 <div className="absolute bottom-6 left-4 right-4 h-1 bg-[#D7CCC8] rounded-full -z-0"></div>

                 {data.timeline.map((item, i) => (
                  <div key={i} className="flex flex-col items-center gap-3 z-10 group cursor-pointer w-1/4">
                    <div 
                         className={`w-4 h-4 rounded-full border-2 border-white shadow-md transition-all duration-500 group-hover:scale-125 ${
                           item.risk_score > 50 ? 'bg-red-500' : item.risk_score > 20 ? 'bg-amber-500' : 'bg-emerald-500'
                         }`}
                         style={{ marginBottom: `${item.risk_score / 3}px` }} 
                    ></div>
                    <div className="text-center">
                        <span className="block text-xs font-bold text-[#5D4037]">{item.time}</span>
                        <span className="block text-[10px] text-[#8D6E63]">{item.risk_score}% Risk</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Risk Grid System - Organic Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <RiskCard title="Road Safety" scoreStr={data.risk_scores.accident_risk} icon={Zap} />
        <RiskCard title="Theft Alert" scoreStr={data.risk_scores.crime_risk} icon={Siren} />
        <RiskCard title="Crowd/Bazaar" scoreStr={data.risk_scores.crowd_anomaly} icon={Users} />
        <RiskCard title="Nature/Agri" scoreStr={data.risk_scores.environmental_risk} icon={Sprout} />
      </div>

      {/* 4. Functional Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        
        {/* Real Leaflet Map Widget */}
        <div className="bg-[#EFEBE9]/60 backdrop-blur-md border border-white/50 rounded-2xl p-4 flex flex-col shadow-xl relative group">
          <div className="flex items-center justify-between mb-3 text-[#558B2F]">
            <div className="flex items-center gap-2">
              <MapPin className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-widest">Live Village Map</span>
            </div>
            <Maximize2 className="w-3 h-3 cursor-pointer hover:scale-110" />
          </div>
          <GlowingLine colorClass="bg-green-500" width="w-32" />
          <div className="mt-2 flex-1 bg-[#D7CCC8]/30 rounded-xl overflow-hidden relative border-4 border-white/40 shadow-inner min-h-[200px]">
             {/* Interactive Map Component */}
             <LeafletMapWidget reports={reports} />
             
             {/* Report Button overlay on map */}
             <button 
                onClick={() => setIsModalOpen(true)}
                className="absolute bottom-3 right-3 z-[400] bg-[#E65100] hover:bg-[#EF6C00] text-white p-3 rounded-full shadow-lg border-2 border-white transition-all active:scale-95 group"
             >
               <Plus className="w-5 h-5" />
               <span className="absolute right-full mr-2 top-1/2 -translate-y-1/2 bg-black/70 text-white text-xs px-2 py-1 rounded opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">Report Hazard</span>
             </button>

             {/* Live Data Badge */}
             <div className="absolute top-2 right-2 z-[400] bg-white/70 px-2 py-0.5 text-[10px] rounded text-[#5D4037] pointer-events-none font-bold backdrop-blur-sm border border-white/40">
               {reports.length} Reports Active
             </div>
          </div>
        </div>

        {/* Emergency Panel - Urgent Red Clay */}
        <div className="bg-[#FFEBEE]/70 backdrop-blur-md border border-white/50 rounded-2xl p-5 flex flex-col justify-center gap-3 shadow-lg shadow-red-900/5">
          <div className="flex flex-col">
            <div className="flex items-center gap-2 mb-1 text-red-700">
              <AlertTriangle className="w-4 h-4" />
              <span className="text-xs font-bold uppercase tracking-widest">Help Needed?</span>
            </div>
            <GlowingLine colorClass="bg-red-500" width="w-24" />
          </div>
          
          <button className="flex items-center gap-3 w-full p-3 bg-white/80 hover:bg-red-50/90 border border-red-100 rounded-xl text-red-800 transition-colors shadow-sm active:translate-y-0.5 backdrop-blur-sm">
            <div className="p-2 bg-red-100 rounded-full"><Phone className="w-4 h-4 text-red-600" /></div>
            <span className="text-sm font-bold">Call Sarpanch / Police</span>
          </button>
          
          <button className="flex items-center gap-3 w-full p-3 bg-white/80 hover:bg-red-50/90 border border-red-100 rounded-xl text-red-800 transition-colors shadow-sm active:translate-y-0.5 backdrop-blur-sm">
            <div className="p-2 bg-red-100 rounded-full"><Ambulance className="w-4 h-4 text-red-600" /></div>
            <span className="text-sm font-bold">Ambulance</span>
          </button>
        </div>

        {/* Safe Path */}
        <div className="bg-[#E8F5E9]/70 backdrop-blur-md border border-white/50 rounded-2xl p-6 relative overflow-hidden group shadow-lg shadow-green-900/5">
          <div className="absolute inset-0 bg-grain opacity-10"></div>
          <div className="relative z-10 h-full flex flex-col">
            <div className="mb-4">
               <div className="flex items-center gap-3 mb-1">
                <div className="p-2 bg-green-100/80 rounded-xl text-green-700 border border-green-200">
                  <Navigation className="w-5 h-5" />
                </div>
                <h3 className="text-sm font-bold text-[#1B5E20] uppercase tracking-wider">Safest Path</h3>
              </div>
              <GlowingLine colorClass="bg-green-500" width="w-32" />
            </div>
            <div className="flex-1 flex items-center justify-center bg-white/60 rounded-xl border border-green-100/50 p-4 mb-4 shadow-inner backdrop-blur-sm">
              <p className="text-center text-[#2E7D32] text-md font-serif italic">"{data.safe_route_suggestion}"</p>
            </div>
            <button className="w-full py-3 rounded-xl bg-[#2E7D32] text-white hover:bg-[#1B5E20] transition-colors text-xs font-bold uppercase tracking-wider shadow-md active:translate-y-0.5">
              Start Walking
            </button>
          </div>
        </div>
      </div>

      {/* 5. Preventive Actions - Leaf List */}
      <div className="bg-[#FFF8E1]/60 backdrop-blur-md border border-white/50 rounded-3xl p-6 shadow-2xl relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-32 h-32 bg-yellow-200 rounded-full opacity-20 blur-2xl pointer-events-none"></div>
          <div className="mb-6">
             <h3 className="text-lg font-bold text-[#5D4037] mb-1 flex items-center gap-2 font-serif">
               <Sprout className="w-5 h-5 text-green-600 animate-float-leaf" />
               <span>Village Safety Tips</span>
             </h3>
             <GlowingLine colorClass="bg-amber-400" width="w-40" />
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {data.preventive_actions.map((action, idx) => (
              <div key={idx} className="flex gap-4 p-4 rounded-2xl bg-white/50 border border-white/60 hover:border-amber-400 hover:bg-white/80 transition-all group shadow-sm hover:shadow-md backdrop-blur-sm">
                <div className="flex-shrink-0 w-8 h-8 rounded-full bg-[#EFEBE9]/80 flex items-center justify-center text-[#5D4037] font-bold text-sm group-hover:bg-amber-100 group-hover:text-amber-800 transition-colors border border-[#D7CCC8]">
                  {idx + 1}
                </div>
                <p className="text-sm text-[#5D4037] leading-relaxed pt-1 font-medium">{action}</p>
              </div>
            ))}
          </div>
      </div>
    </div>
  );
};

export default Dashboard;
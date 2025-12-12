import React, { useState } from 'react';
import Header from './components/Header';
import InputSection from './components/InputSection';
import Dashboard from './components/Dashboard';
import { analyzeRisk, verifyCommunityReport } from './services/geminiService';
import { GuardianResponse, INITIAL_DATA, CommunityReport } from './types';
import { Home, Scan, Map, Bell, User, X } from 'lucide-react';

function App() {
  const [data, setData] = useState<GuardianResponse>(INITIAL_DATA);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reports, setReports] = useState<CommunityReport[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [analyzedImage, setAnalyzedImage] = useState<string | null>(null);

  const handleAnalyze = async (text: string, image: File | null) => {
    setIsLoading(true);
    setError(null);
    
    // Store image for PDF report
    if (image) {
      const reader = new FileReader();
      reader.onload = (e) => {
        setAnalyzedImage(e.target?.result as string);
      };
      reader.readAsDataURL(image);
    } else {
      setAnalyzedImage(null);
    }
    
    // Get basic context details
    const now = new Date();
    const context = {
      time: now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      weather: 'User local context',
    };

    try {
      const result = await analyzeRisk(text, image, context);
      setData(result);
    } catch (err: any) {
      setError("Failed to analyze data. Please check connection.");
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleReportSubmit = async (type: string, description: string) => {
    try {
      const verification = await verifyCommunityReport(type, description);
      if (verification.valid) {
        const newReport: CommunityReport = {
          id: Date.now().toString(),
          type: type as any,
          description,
          // Simulate a nearby location offset for the demo
          location: { 
             lat: 20.5937 + (Math.random() - 0.5) * 0.01, 
             lng: 78.9629 + (Math.random() - 0.5) * 0.01 
          },
          timestamp: new Date().toLocaleTimeString(),
          severity: verification.severity,
          verified: true,
          summary: verification.summary
        };
        setReports(prev => [newReport, ...prev]);
        return true;
      } else {
        setError("Report rejected by AI validation.");
        return false;
      }
    } catch (e) {
      console.error(e);
      setError("Failed to submit report.");
      return false;
    }
  };

  return (
    <div className="min-h-screen font-sans selection:bg-amber-200 selection:text-amber-900 pb-24 relative">
      
      {/* --- Parallax Nature Background --- */}
      <div className="fixed inset-0 pointer-events-none z-[-1] overflow-hidden">
        {/* Sky Gradient */}
        <div className="absolute inset-0 bg-gradient-to-b from-[#87CEEB] via-[#E0F7FA] to-[#FDF6E3] opacity-60"></div>
        
        {/* Distant Hills (Slow Parallax) */}
        <div className="absolute bottom-0 left-[-20%] right-[-20%] h-[30vh] bg-[#C5E1A5] rounded-[50%_50%_0_0] blur-xl opacity-40 animate-wind"></div>
        
        {/* Foreground Grass/Fields (Subtle) */}
        <div className="absolute bottom-0 w-full h-[15vh] bg-gradient-to-t from-[#DCEDC8] to-transparent opacity-30"></div>
        
        {/* Grain Overlay Global */}
        <div className="absolute inset-0 bg-grain opacity-40"></div>
      </div>

      <Header weather={data.weather_context} />
      
      <main className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-24 pb-12 z-10">
        <div className="max-w-4xl mx-auto">
          <InputSection onAnalyze={handleAnalyze} isLoading={isLoading} />
        </div>

        {error && (
          <div className="max-w-3xl mx-auto mb-8 p-4 bg-red-100 border-l-4 border-red-500 text-red-800 text-center text-sm shadow-md animate-in fade-in slide-in-from-top-2 rounded-r-lg">
            {error}
          </div>
        )}

        <div className="mt-4">
          <Dashboard 
             data={data} 
             reports={reports} 
             onAddReport={handleReportSubmit} 
             analyzedImage={analyzedImage}
          />
        </div>
      </main>

      {/* Notification Center Modal */}
      {showNotifications && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-4">
           <div className="absolute inset-0 bg-black/40 backdrop-blur-sm" onClick={() => setShowNotifications(false)}></div>
           <div className="bg-[#FFF8E1] w-full max-w-sm rounded-t-2xl sm:rounded-2xl shadow-2xl relative z-10 overflow-hidden max-h-[80vh] flex flex-col animate-in slide-in-from-bottom duration-300">
              <div className="bg-[#5D4037] p-4 text-amber-100 flex justify-between items-center">
                 <h3 className="font-bold tracking-widest uppercase text-sm">Notifications</h3>
                 <button onClick={() => setShowNotifications(false)} className="hover:bg-white/10 p-1 rounded-full"><X className="w-5 h-5"/></button>
              </div>
              <div className="p-4 space-y-3 overflow-y-auto">
                 {data.smart_notifications && data.smart_notifications.length > 0 ? (
                   data.smart_notifications.map((note, idx) => (
                     <div key={idx} className="bg-white border border-[#D7CCC8] p-3 rounded-xl shadow-sm">
                        <div className="flex items-start justify-between mb-1">
                           <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded uppercase ${note.priority === 'high' ? 'bg-red-100 text-red-700' : 'bg-amber-100 text-amber-800'}`}>{note.priority}</span>
                           <span className="text-[10px] text-gray-500">{note.type}</span>
                        </div>
                        <p className="text-sm text-[#3E2723] font-medium">{note.message}</p>
                     </div>
                   ))
                 ) : (
                   <p className="text-center text-gray-500 py-8 text-sm italic">No recent alerts.</p>
                 )}
              </div>
           </div>
        </div>
      )}

      {/* Floating Bottom Navigation Bar - Wooden Style */}
      <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 w-full max-w-xs sm:max-w-sm px-4">
        <div className="flex items-center justify-between bg-[#5D4037] backdrop-blur-md border border-[#8D6E63] rounded-full p-1.5 shadow-[0_10px_30px_rgba(62,39,35,0.4)] relative">
           {/* Wood Texture on Nav */}
           <div className="absolute inset-0 rounded-full opacity-20 pointer-events-none" style={{ backgroundImage: 'repeating-linear-gradient(90deg, transparent, transparent 2px, rgba(0,0,0,0.2) 2px, rgba(0,0,0,0.2) 4px)' }}></div>
           
           <button className="p-3 rounded-full text-amber-100 hover:bg-white/10 transition-colors relative z-10">
             <Home className="w-5 h-5" />
           </button>
           <button className="p-3 rounded-full text-amber-200/70 hover:text-amber-100 hover:bg-white/10 transition-colors relative z-10">
             <Map className="w-5 h-5" />
           </button>
           
           {/* Center FAB (Floating Action Button) */}
           <div className="relative -top-6">
             <button 
               onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
               className="p-4 rounded-full bg-[#E65100] text-white shadow-lg border-4 border-[#FDF6E3] hover:scale-110 active:scale-95 transition-all transform flex items-center justify-center"
             >
               <Scan className="w-6 h-6" />
             </button>
           </div>
           
           <button 
              onClick={() => setShowNotifications(true)}
              className={`p-3 rounded-full hover:bg-white/10 transition-colors relative z-10 ${showNotifications ? 'text-amber-100 bg-white/10' : 'text-amber-200/70 hover:text-amber-100'}`}
           >
             <Bell className="w-5 h-5" />
             {data.smart_notifications && data.smart_notifications.length > 0 && (
               <span className="absolute top-3 right-3 w-1.5 h-1.5 bg-red-500 rounded-full border border-[#5D4037] animate-pulse"></span>
             )}
           </button>
           <button className="p-3 rounded-full text-amber-200/70 hover:text-amber-100 hover:bg-white/10 transition-colors relative z-10">
             <User className="w-5 h-5" />
           </button>
        </div>
      </div>

    </div>
  );
}

export default App;
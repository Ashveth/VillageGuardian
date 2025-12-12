import React from 'react';
import { Shield, Activity, CloudSun, CloudRain, Sun, Wind, Sprout } from 'lucide-react';

interface HeaderProps {
  weather?: {
    temp: string;
    condition: string;
  };
}

const Header: React.FC<HeaderProps> = ({ weather }) => {
  
  // Helper to pick weather icon - Earthy colors
  const getWeatherIcon = (condition: string = '') => {
    const c = condition.toLowerCase();
    if (c.includes('rain')) return <CloudRain className="w-5 h-5 text-sky-600" />;
    if (c.includes('cloud')) return <CloudSun className="w-5 h-5 text-stone-500" />;
    if (c.includes('wind')) return <Wind className="w-5 h-5 text-stone-400" />;
    return <Sun className="w-5 h-5 text-amber-500" />;
  };

  return (
    <header className="fixed top-0 left-0 right-0 z-50 transition-all duration-300">
      {/* Wood Texture Background */}
      <div className="absolute inset-0 bg-[#8B4513] shadow-md opacity-95" style={{ backgroundImage: 'repeating-linear-gradient(45deg, transparent, transparent 10px, rgba(0,0,0,0.05) 10px, rgba(0,0,0,0.05) 20px)' }}></div>
      
      {/* Thatched Roof Detail (Visual) */}
      <div className="absolute -bottom-1 left-0 right-0 h-1 bg-amber-900/30 blur-[1px]"></div>

      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        
        {/* Logo Section */}
        <div className="flex items-center gap-3 group cursor-pointer">
          <div className="relative">
            <div className="bg-amber-100 p-2 rounded-xl border-2 border-amber-200 shadow-sm group-hover:scale-105 transition-transform duration-300">
              <Sprout className="w-6 h-6 text-green-700" />
            </div>
          </div>
          <div className="flex flex-col">
            <h1 className="text-xl font-bold tracking-tight text-amber-50 leading-none drop-shadow-md">
              Village<span className="text-amber-300 font-serif italic">Guardian</span>
            </h1>
            <span className="text-[10px] uppercase tracking-widest text-amber-200/80 font-medium">
              Rural Safety Net
            </span>
          </div>
        </div>
        
        {/* Right Side Widgets */}
        <div className="flex items-center gap-4">
          
          {/* Weather Widget */}
          <div className="hidden md:flex items-center gap-3 px-4 py-1.5 rounded-full bg-amber-50/10 border border-amber-200/20 backdrop-blur-sm">
            {getWeatherIcon(weather?.condition)}
            <div className="flex flex-col leading-none">
               <span className="text-sm font-bold text-amber-50">{weather?.temp || "--°C"}</span>
               <span className="text-[10px] text-amber-200">{weather?.condition || "Scanning..."}</span>
            </div>
          </div>

          {/* System Status - Lantern Effect */}
          <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#5C3A21] border border-[#A0522D] shadow-inner">
            <span className="relative flex h-2.5 w-2.5">
              <span className="animate-lantern absolute inline-flex h-full w-full rounded-full bg-orange-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-orange-500"></span>
            </span>
            <span className="text-xs font-medium text-amber-200 tracking-wide">ONLINE</span>
          </div>
          
          <button className="p-2 rounded-full hover:bg-black/10 text-amber-200 hover:text-white transition-colors relative">
            <Shield className="w-5 h-5" />
          </button>
        </div>
      </div>
    </header>
  );
};

export default Header;
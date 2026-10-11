import React from 'react';
import { Compass, Map as MapIcon, ShieldAlert, Ship, Settings as SettingsIcon, Navigation, Users, Layers } from 'lucide-react';

export type NavTab = 'COCKPIT' | 'MAP' | 'SOS' | 'PROFILE' | 'SETTINGS';

interface BottomNavBarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  isNightVision?: boolean;
}

export const BottomNavBar: React.FC<BottomNavBarProps> = ({
  activeTab,
  onSelectTab
}) => {
  const tabs = [
    { id: 'COCKPIT' as NavTab, label: 'Map', icon: Navigation },
    { id: 'SOS' as NavTab, label: 'SOS Alert', icon: ShieldAlert, isEmergency: true },
    { id: 'PROFILE' as NavTab, label: 'Crew', icon: Users },
    { id: 'SETTINGS' as NavTab, label: 'Settings', icon: Layers }
  ];

  return (
    <nav className="fixed bottom-4 left-4 right-4 z-50 h-16 bg-white/90 backdrop-blur-2xl border border-slate-200/80 rounded-2xl shadow-[0_10px_35px_rgba(0,0,0,0.08)] px-3 flex items-center justify-around pointer-events-auto">
      {tabs.map((tab) => {
        const isActive = activeTab === tab.id;
        const Icon = tab.icon;

        if (tab.isEmergency) {
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-black transition-all cursor-pointer text-rose-600 hover:bg-rose-50 active:scale-95"
            >
              <Icon size={18} className="text-rose-600" />
              <span>{tab.label}</span>
            </button>
          );
        }

        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            className={`flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer active:scale-95 ${
              isActive
                ? 'text-blue-600 bg-blue-50/70 shadow-sm border border-blue-100/50 font-black'
                : 'text-slate-500 hover:text-slate-800 hover:bg-slate-50'
            }`}
          >
            <Icon size={18} className={isActive ? 'text-blue-600' : 'text-slate-400'} />
            <span>{tab.label}</span>
          </button>
        );
      })}
    </nav>
  );
};

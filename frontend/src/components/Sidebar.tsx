import React from 'react';
import {
  LayoutDashboard,
  FolderOpen,
  Terminal,
  Eye,
  Settings,
} from 'lucide-react';
import type { SidebarItem } from '../types';

interface SidebarProps {
  active: SidebarItem;
  onSelect: (item: SidebarItem) => void;
}

const items: { id: SidebarItem; icon: React.ElementType; label: string }[] = [
  { id: 'workspace', icon: LayoutDashboard, label: 'Workspace' },
  { id: 'files', icon: FolderOpen, label: 'Files' },
  { id: 'terminal', icon: Terminal, label: 'Terminal' },
  { id: 'preview', icon: Eye, label: 'Preview' },
  { id: 'settings', icon: Settings, label: 'Settings' },
];

export const Sidebar: React.FC<SidebarProps> = ({ active, onSelect }) => {
  return (
    <aside className="flex flex-col items-center w-[68px] bg-[#111827] py-3.5 gap-2 shrink-0 select-none z-20">
      {/* Top Logo / App Icon */}
      <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-[#3b82f6] to-[#6366f1] flex items-center justify-center mb-3 shadow-md shadow-blue-500/20 cursor-pointer hover:scale-105 transition-transform">
        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 2L2 7l10 5 10-5-10-5z" />
          <path d="M2 17l10 5 10-5" />
          <path d="M2 12l10 5 10-5" />
        </svg>
      </div>

      {/* Nav items */}
      <div className="flex flex-col items-center gap-1.5 w-full px-1.5">
        {items.map(({ id, icon: Icon, label }) => {
          const isActive = active === id;
          return (
            <button
              key={id}
              onClick={() => onSelect(id)}
              className={`
                w-full py-2 px-1 rounded-xl flex flex-col items-center justify-center gap-1 transition-all duration-150 relative
                ${isActive
                  ? 'bg-[#1e293b] text-white shadow-sm'
                  : 'text-gray-400 hover:text-gray-200 hover:bg-[#1f2937]/60'
                }
              `}
              title={label}
            >
              {isActive && (
                <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-[#3b82f6] rounded-r-full" />
              )}
              <Icon size={19} strokeWidth={isActive ? 2.2 : 1.8} />
              <span className="text-[10px] font-medium tracking-tight">
                {label}
              </span>
            </button>
          );
        })}
      </div>
    </aside>
  );
};

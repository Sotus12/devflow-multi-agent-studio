import React from 'react';
import type { Agent } from '../../types';
import {
  ClipboardList,
  Network,
  Code2,
  ShieldCheck,
  FlaskConical,
  Bug,
  BookOpen,
} from 'lucide-react';

interface AgentCardProps {
  agent: Agent;
  isSelected: boolean;
  onSelect: () => void;
}

const statusLabel: Record<string, string> = {
  working: 'Working',
  idle: 'Idle',
  blocked: 'Blocked',
  completed: 'Completed',
  failed: 'Failed',
};

const statusDotColor: Record<string, string> = {
  working: 'bg-emerald-500',
  idle: 'bg-gray-400',
  blocked: 'bg-amber-500',
  completed: 'bg-blue-500',
  failed: 'bg-red-500',
};

const statusBadgeBg: Record<string, string> = {
  working: 'bg-emerald-50 text-emerald-700 border-emerald-200/60',
  idle: 'bg-gray-50 text-gray-600 border-gray-200/60',
  blocked: 'bg-amber-50 text-amber-700 border-amber-200/60',
  completed: 'bg-blue-50 text-blue-700 border-blue-200/60',
  failed: 'bg-red-50 text-red-700 border-red-200/60',
};

const roleIconMap: Record<string, React.ElementType> = {
  planning: ClipboardList,
  architecture: Network,
  coding: Code2,
  review: ShieldCheck,
  testing: FlaskConical,
  debugging: Bug,
  docs: BookOpen,
};

export const AgentCard: React.FC<AgentCardProps> = ({ agent, isSelected, onSelect }) => {
  const Icon = roleIconMap[agent.role] || Code2;

  return (
    <button
      onClick={onSelect}
      className={`
        flex-1 min-w-[170px] bg-white rounded-xl border p-3 text-left transition-all duration-200 cursor-pointer
        hover:shadow-md hover:-translate-y-0.5
        ${isSelected
          ? 'border-[#4f6ef7] shadow-md ring-2 ring-[#4f6ef7]/20 bg-blue-50/20'
          : 'border-gray-200/90 hover:border-gray-300'
        }
      `}
    >
      <div className="flex items-center gap-2.5 mb-2">
        <div
          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0 shadow-xs"
          style={{ backgroundColor: `${agent.color}15`, color: agent.color }}
        >
          <Icon size={18} strokeWidth={2.2} />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-[12px] font-bold text-gray-900 truncate leading-tight">
            {agent.name}
          </p>
          <div className="flex items-center gap-1.5 mt-0.5">
            <span className={`w-1.5 h-1.5 rounded-full ${statusDotColor[agent.status]} ${agent.status === 'working' ? 'animate-pulse' : ''}`} />
            <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded-full border ${statusBadgeBg[agent.status]} leading-none`}>
              {statusLabel[agent.status]}
            </span>
          </div>
        </div>
      </div>

      <p className="text-[11px] text-gray-500 font-medium truncate mb-2.5" title={agent.currentTask}>
        {agent.currentTask}
      </p>

      {/* Progress bar */}
      <div className="flex items-center gap-2">
        <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full rounded-full transition-all duration-500"
            style={{
              width: `${agent.progress}%`,
              backgroundColor: agent.color,
            }}
          />
        </div>
        <span className="text-[10px] font-bold text-gray-600 tabular-nums">
          {agent.progress}%
        </span>
      </div>
    </button>
  );
};

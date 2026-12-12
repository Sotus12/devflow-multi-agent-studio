import React from 'react';
import {
  ArrowRightLeft,
  AlertTriangle,
  Info,
  TestTube,
  Search,
  ClipboardList,
} from 'lucide-react';
import type { ActivityEvent, AgentRole } from '../../types';

interface ActivityTabProps {
  events: ActivityEvent[];
}

const roleColors: Record<AgentRole, string> = {
  orchestrator: '#d97706',
  planning: '#3b82f6',
  architecture: '#6366f1',
  coding: '#10b981',
  review: '#8b5cf6',
  testing: '#f59e0b',
  debugging: '#ef4444',
  docs: '#14b8a6',
};

const typeIcons: Record<string, React.ElementType> = {
  task: ClipboardList,
  handoff: ArrowRightLeft,
  review: Search,
  test: TestTube,
  error: AlertTriangle,
  info: Info,
};

const typeBgColors: Record<string, string> = {
  task: 'bg-blue-50 text-blue-600',
  handoff: 'bg-purple-50 text-purple-600',
  review: 'bg-violet-50 text-violet-600',
  test: 'bg-amber-50 text-amber-600',
  error: 'bg-red-50 text-red-600',
  info: 'bg-gray-50 text-gray-500',
};

export const ActivityTab: React.FC<ActivityTabProps> = ({ events }) => {
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center px-3 py-2 border-b border-[var(--color-border-subtle)]">
        <span className="text-[12px] font-semibold text-[var(--color-text-primary)]">
          Activity Feed
        </span>
        <span className="ml-auto text-[10px] text-[var(--color-text-muted)]">
          {events.length} events
        </span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {events.map((event, index) => {
          const Icon = typeIcons[event.type] || Info;
          return (
            <div
              key={event.id}
              className={`
                flex items-start gap-2.5 px-3 py-2.5 border-b border-[var(--color-border-subtle)] last:border-b-0
                hover:bg-[var(--color-surface-sunken)] transition-colors
                ${index === 0 ? 'animate-slide-up' : ''}
              `}
            >
              <div className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 mt-0.5 ${typeBgColors[event.type]}`}>
                <Icon size={12} />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-1.5">
                  <span
                    className="text-[11px] font-semibold"
                    style={{ color: roleColors[event.agentRole] }}
                  >
                    {event.agentName}
                  </span>
                  <span className="text-[10px] text-[var(--color-text-muted)]">
                    {event.timestamp}
                  </span>
                </div>
                <p className="text-[11px] text-[var(--color-text-secondary)] leading-relaxed mt-0.5">
                  {event.action}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

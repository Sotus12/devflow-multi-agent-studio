import React from 'react';
import type { Agent } from '../../types';
import { AgentCard } from './AgentCard';

interface AgentDockProps {
  agents: Agent[];
  selectedAgentId: string | null;
  onSelectAgent: (id: string) => void;
}

export const AgentDock: React.FC<AgentDockProps> = ({
  agents,
  selectedAgentId,
  onSelectAgent,
}) => {
  const activeCount = agents.filter((a) => a.status === 'working').length;

  return (
    <div className="bg-white border-t border-[var(--color-border)] px-4 py-3 shrink-0">
      <div className="flex items-center gap-3 mb-2.5">
        <h3 className="text-[13px] font-semibold text-[var(--color-text-primary)]">
          AI Agent Team
        </h3>
        <div className="flex items-center gap-1.5">
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse-dot" />
          <span className="text-[11px] text-[var(--color-text-muted)]">
            {activeCount} agents active
          </span>
        </div>
      </div>
      <div className="flex gap-2.5 overflow-x-auto pb-1">
        {agents.map((agent) => (
          <AgentCard
            key={agent.id}
            agent={agent}
            isSelected={selectedAgentId === agent.id}
            onSelect={() => onSelectAgent(agent.id)}
          />
        ))}
      </div>
    </div>
  );
};

import React from 'react';
import {
  CheckCircle2,
  XCircle,
  Wrench,
  Terminal,
} from 'lucide-react';
import type { RunLogEntry } from '../../types';

interface RunLogTabProps {
  entries: RunLogEntry[];
}

const typeConfig: Record<string, { icon: React.ElementType; color: string; bg: string }> = {
  test: { icon: Terminal, color: 'text-amber-600', bg: 'bg-amber-50' },
  build: { icon: Wrench, color: 'text-blue-600', bg: 'bg-blue-50' },
  lint: { icon: CheckCircle2, color: 'text-green-600', bg: 'bg-green-50' },
  error: { icon: XCircle, color: 'text-red-600', bg: 'bg-red-50' },
  success: { icon: CheckCircle2, color: 'text-emerald-600', bg: 'bg-emerald-50' },
};

export const RunLogTab: React.FC<RunLogTabProps> = ({ entries }) => {
  const [expandedId, setExpandedId] = React.useState<string | null>(null);

  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center px-3 py-2 border-b border-[var(--color-border-subtle)]">
        <span className="text-[12px] font-semibold text-[var(--color-text-primary)]">
          Run Log
        </span>
        <span className="ml-auto text-[10px] text-[var(--color-text-muted)]">
          {entries.length} entries
        </span>
      </div>
      <div className="flex-1 overflow-y-auto">
        {entries.map((entry) => {
          const config = typeConfig[entry.type] || typeConfig.success;
          const Icon = config.icon;
          const isExpanded = expandedId === entry.id;

          return (
            <div key={entry.id}>
              <button
                className="w-full flex items-start gap-2.5 px-3 py-2.5 border-b border-[var(--color-border-subtle)] hover:bg-[var(--color-surface-sunken)] transition-colors text-left"
                onClick={() => setExpandedId(isExpanded ? null : entry.id)}
              >
                <div className={`w-6 h-6 rounded-md flex items-center justify-center shrink-0 ${config.bg} ${config.color}`}>
                  <Icon size={12} />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[12px] font-medium text-[var(--color-text-primary)]">
                      {entry.message}
                    </span>
                    <span className="text-[10px] text-[var(--color-text-muted)] shrink-0">
                      {entry.timestamp}
                    </span>
                  </div>
                  {entry.passed != null && (
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-[10px] text-emerald-600 font-medium">✓ {entry.passed} passed</span>
                      <span className="text-[10px] text-red-500 font-medium">✗ {entry.failed} failed</span>
                      <span className="text-[10px] text-[var(--color-text-muted)]">/ {entry.total} total</span>
                    </div>
                  )}
                </div>
              </button>
              {isExpanded && entry.details && (
                <div className="px-3 py-2 bg-[#1e293b] text-[11px] font-mono text-green-300 leading-relaxed whitespace-pre-wrap border-b border-[var(--color-border-subtle)]">
                  {entry.details}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

import React, { useState } from 'react';
import type { Agent } from '../../types';
import {
  ClipboardList,
  Code2,
  ShieldCheck,
  FlaskConical,
  Bug,
  BookOpen,
  Sparkles,
  Info,
} from 'lucide-react';

interface VirtualOfficeProps {
  orchestrator: Agent;
  agents: Agent[];
  selectedAgentId: string | null;
  onSelectAgent: (id: string) => void;
  workflowStatus: 'running' | 'paused' | 'stopped' | 'completed';
}

const roleIconMap: Record<string, React.ElementType> = {
  orchestrator: Sparkles,
  planning: ClipboardList,
  coding: Code2,
  review: ShieldCheck,
  testing: FlaskConical,
  debugging: Bug,
  docs: BookOpen,
};

export const VirtualOffice: React.FC<VirtualOfficeProps> = ({
  orchestrator,
  agents,
  selectedAgentId,
  onSelectAgent,
  workflowStatus,
}) => {
  const [hoveredAgentId, setHoveredAgentId] = useState<string | null>(null);

  // Exact coordinates matching the background image's elements
  const agentPositions: Record<
    string,
    {
      deskX: string;
      deskY: string;
      deskW: string;
      deskH: string;
      badgeX: string;
      badgeY: string;
      bubbleX: string;
      bubbleY: string;
    }
  > = {
    orchestrator: {
      deskX: '18%',
      deskY: '17%',
      deskW: '24%',
      deskH: '19%',
      badgeX: '24.0%',
      badgeY: '35.0%',
      bubbleX: '35.5%',
      bubbleY: '15.2%',
    },
    planning: {
      deskX: '8.5%',
      deskY: '48%',
      deskW: '18%',
      deskH: '19%',
      badgeX: '17.2%',
      badgeY: '43.4%',
      bubbleX: '25.9%',
      bubbleY: '49.3%',
    },
    coding: {
      deskX: '37.5%',
      deskY: '48%',
      deskW: '18%',
      deskH: '19%',
      badgeX: '46.6%',
      badgeY: '43.4%',
      bubbleX: '55.4%',
      bubbleY: '49.2%',
    },
    review: {
      deskX: '67.5%',
      deskY: '48%',
      deskW: '18%',
      deskH: '19%',
      badgeX: '76.3%',
      badgeY: '43.4%',
      bubbleX: '86.8%',
      bubbleY: '49.3%',
    },
    testing: {
      deskX: '8.5%',
      deskY: '74%',
      deskW: '18%',
      deskH: '19%',
      badgeX: '16.0%',
      badgeY: '72.5%',
      bubbleX: '26.2%',
      bubbleY: '78.3%',
    },
    debugging: {
      deskX: '37.5%',
      deskY: '74%',
      deskW: '18%',
      deskH: '19%',
      badgeX: '46.6%',
      badgeY: '72.5%',
      bubbleX: '56.4%',
      bubbleY: '78.5%',
    },
    docs: {
      deskX: '67.5%',
      deskY: '74%',
      deskW: '18%',
      deskH: '19%',
      badgeX: '77.8%',
      badgeY: '72.5%',
      bubbleX: '85.9%',
      bubbleY: '78.4%',
    },
  };

  const allAgents = [orchestrator, ...agents];

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#151922] rounded-2xl p-2 sm:p-3 overflow-hidden shadow-xl border border-gray-800">
      {/* Top command bar overlay */}
      <div className="absolute top-3 left-4 right-4 z-20 flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-2 bg-[#1e2330]/90 backdrop-blur-md px-3 py-1 rounded-full border border-gray-700/60 shadow-md pointer-events-auto">
          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[11px] font-medium text-gray-200">
            Virtual Office &bull; 7 AI Agents Active
          </span>
        </div>
        <div className="flex items-center gap-2 bg-[#1e2330]/90 backdrop-blur-md px-2.5 py-1 rounded-full border border-gray-700/60 text-[11px] text-gray-300 pointer-events-auto">
          <Info size={12} className="text-blue-400" />
          <span>Click any agent to inspect</span>
        </div>
      </div>

      {/* Office Viewport Frame */}
      <div className="relative w-full h-full flex items-center justify-center max-h-full">
        <div
          className="relative max-w-full max-h-full rounded-xl overflow-hidden shadow-2xl border-4 border-[#252c3c]"
          style={{
            aspectRatio: '612 / 440',
            width: '100%',
            maxHeight: '100%',
          }}
        >
          {/* Base Pixel-Art Office Image */}
          <img
            src="/office_ref.png"
            alt="Virtual Office"
            className="w-full h-full object-fill pixel-art select-none pointer-events-none"
            style={{ imageRendering: 'pixelated' }}
          />

          {/* Interactive Agent Hotspots & Glowing Selection Overlays */}
          {allAgents.map((agent) => {
            const pos = agentPositions[agent.id];
            if (!pos) return null;
            const isSelected = selectedAgentId === agent.id;
            const isHovered = hoveredAgentId === agent.id;
            const RoleIcon = roleIconMap[agent.role] || Sparkles;

            return (
              <React.Fragment key={agent.id}>
                {/* Desk Clickable Hotspot */}
                <div
                  onClick={() => onSelectAgent(agent.id)}
                  onMouseEnter={() => setHoveredAgentId(agent.id)}
                  onMouseLeave={() => setHoveredAgentId(null)}
                  style={{
                    left: pos.deskX,
                    top: pos.deskY,
                    width: pos.deskW,
                    height: pos.deskH,
                  }}
                  className={`
                    absolute cursor-pointer rounded-xl transition-all duration-200 z-10
                    ${isSelected
                      ? 'ring-2 ring-blue-400 ring-offset-2 ring-offset-black/50 bg-blue-500/15 shadow-[0_0_15px_rgba(59,130,246,0.5)]'
                      : isHovered
                        ? 'ring-1 ring-white/60 bg-white/10'
                        : ''
                    }
                  `}
                  title={`Click to inspect ${agent.name}`}
                >
                  {/* Subtle active working pulse on screen */}
                  {workflowStatus === 'running' && (
                    <div className="absolute top-2 left-1/2 -translate-x-1/2 w-3 h-2 bg-blue-400/30 rounded-xs blur-[2px] animate-pulse pointer-events-none" />
                  )}
                </div>

                {/* Live Floating Speech Bubble positioned directly over the reference bubble */}
                <div
                  style={{
                    left: pos.bubbleX,
                    top: pos.bubbleY,
                  }}
                  onClick={() => onSelectAgent(agent.id)}
                  className={`
                    absolute -translate-x-1/2 -translate-y-1/2 z-20 cursor-pointer pointer-events-auto select-none
                    transition-transform duration-150 hover:scale-105
                  `}
                >
                  <div className="relative bg-white rounded-lg px-2.5 py-1.5 shadow-md border border-gray-300 text-left min-w-[105px] max-w-[155px]">
                    <div className="flex items-center gap-1 mb-0.5">
                      <span
                        className="w-1.5 h-1.5 rounded-full animate-pulse"
                        style={{ backgroundColor: agent.color }}
                      />
                      <span className="text-[9px] font-bold text-gray-800 truncate">
                        {agent.name}
                      </span>
                    </div>
                    <p className="text-[9.5px] text-gray-700 leading-tight font-sans whitespace-pre-line font-medium">
                      {workflowStatus === 'paused'
                        ? '⏸️ Paused...'
                        : workflowStatus === 'stopped'
                          ? '⏹️ Task stopped'
                          : agent.speechBubble}
                    </p>
                    {/* Speech bubble tail */}
                    <div className="absolute -bottom-1 left-4 w-2 h-2 bg-white rotate-45 border-r border-b border-gray-300" />
                  </div>
                </div>

                {/* Agent Role Badge positioned directly over the reference badge */}
                <div
                  onClick={() => onSelectAgent(agent.id)}
                  className={`
                    absolute -translate-x-1/2 -translate-y-1/2 z-20 cursor-pointer select-none
                    flex items-center gap-1 px-2 py-0.5 rounded-full shadow-md text-white text-[9px] font-bold
                    transition-all duration-150 hover:scale-105
                    ${isSelected ? 'scale-105 ring-2 ring-white' : ''}
                  `}
                  style={{
                    backgroundColor: agent.color,
                    left: pos.badgeX,
                    top: pos.badgeY,
                  }}
                >
                  <RoleIcon size={10} className="text-white" />
                  <span className="leading-none whitespace-nowrap">{agent.name}</span>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Subtle bottom frame ventilation glass reflection */}
      <div className="w-full flex justify-center gap-2 mt-1 opacity-70 pointer-events-none">
        <div className="w-16 h-1 bg-blue-500/20 rounded-full" />
        <div className="w-32 h-1 bg-cyan-400/30 rounded-full" />
        <div className="w-16 h-1 bg-blue-500/20 rounded-full" />
      </div>
    </div>
  );
};

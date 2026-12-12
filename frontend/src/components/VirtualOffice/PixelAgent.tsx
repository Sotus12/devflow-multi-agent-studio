import React from 'react';
import type { Agent, AgentRole } from '../../types';

interface PixelAgentProps {
  agent: Agent;
  size?: number;
  showDesk?: boolean;
}

/*
  A CSS-only pixel-art character. Each agent has a unique
  hair color / shirt color derived from their role color.
  The character is built from absolutely positioned divs.
*/

const roleHairColors: Record<AgentRole, string> = {
  orchestrator: '#92400e',
  planning: '#1e40af',
  architecture: '#312e81',
  coding: '#065f46',
  review: '#5b21b6',
  testing: '#92400e',
  debugging: '#991b1b',
  docs: '#115e59',
};

const roleShirtColors: Record<AgentRole, string> = {
  orchestrator: '#d97706',
  planning: '#3b82f6',
  architecture: '#6366f1',
  coding: '#10b981',
  review: '#8b5cf6',
  testing: '#f59e0b',
  debugging: '#ef4444',
  docs: '#14b8a6',
};

const roleSkinTones: Record<AgentRole, string> = {
  orchestrator: '#e8b88a',
  planning: '#f0c8a0',
  architecture: '#fde68a',
  coding: '#d4956a',
  review: '#f0c8a0',
  testing: '#c68e5c',
  debugging: '#e8b88a',
  docs: '#f0c8a0',
};

export const PixelAgent: React.FC<PixelAgentProps> = ({ agent, size = 48, showDesk = true }) => {
  const scale = size / 48;
  const hair = roleHairColors[agent.role];
  const shirt = roleShirtColors[agent.role];
  const skin = roleSkinTones[agent.role];

  return (
    <div className="relative pixel-art" style={{ width: size, height: showDesk ? size + 20 * scale : size }}>
      {/* Character container */}
      <div
        className={`absolute bottom-0 left-1/2 -translate-x-1/2 ${agent.status === 'working' ? 'animate-float' : ''}`}
        style={{
          width: 32 * scale,
          height: 40 * scale,
          bottom: showDesk ? 18 * scale : 0,
        }}
      >
        {/* Hair */}
        <div
          className="absolute rounded-t-sm"
          style={{
            width: 18 * scale,
            height: 8 * scale,
            top: 0,
            left: 7 * scale,
            backgroundColor: hair,
          }}
        />
        {/* Head */}
        <div
          className="absolute rounded-sm"
          style={{
            width: 14 * scale,
            height: 12 * scale,
            top: 5 * scale,
            left: 9 * scale,
            backgroundColor: skin,
          }}
        />
        {/* Eyes */}
        <div
          className="absolute"
          style={{
            width: 2 * scale,
            height: 2 * scale,
            top: 9 * scale,
            left: 12 * scale,
            backgroundColor: '#1a1a2e',
            borderRadius: '50%',
          }}
        />
        <div
          className="absolute"
          style={{
            width: 2 * scale,
            height: 2 * scale,
            top: 9 * scale,
            left: 18 * scale,
            backgroundColor: '#1a1a2e',
            borderRadius: '50%',
          }}
        />
        {/* Body / Shirt */}
        <div
          className="absolute rounded-b-sm"
          style={{
            width: 20 * scale,
            height: 14 * scale,
            top: 17 * scale,
            left: 6 * scale,
            backgroundColor: shirt,
          }}
        />
        {/* Arms */}
        <div
          className="absolute"
          style={{
            width: 5 * scale,
            height: 10 * scale,
            top: 18 * scale,
            left: 2 * scale,
            backgroundColor: shirt,
            borderRadius: `0 0 ${2 * scale}px ${2 * scale}px`,
          }}
        />
        <div
          className="absolute"
          style={{
            width: 5 * scale,
            height: 10 * scale,
            top: 18 * scale,
            right: 2 * scale,
            backgroundColor: shirt,
            borderRadius: `0 0 ${2 * scale}px ${2 * scale}px`,
          }}
        />
        {/* Hands */}
        <div
          className="absolute"
          style={{
            width: 4 * scale,
            height: 4 * scale,
            top: 27 * scale,
            left: 2.5 * scale,
            backgroundColor: skin,
            borderRadius: `${2 * scale}px`,
          }}
        />
        <div
          className="absolute"
          style={{
            width: 4 * scale,
            height: 4 * scale,
            top: 27 * scale,
            right: 2.5 * scale,
            backgroundColor: skin,
            borderRadius: `${2 * scale}px`,
          }}
        />
        {/* Pants */}
        <div
          className="absolute"
          style={{
            width: 18 * scale,
            height: 8 * scale,
            top: 30 * scale,
            left: 7 * scale,
            backgroundColor: '#374151',
            borderRadius: `0 0 ${2 * scale}px ${2 * scale}px`,
          }}
        />
      </div>

      {/* Desk */}
      {showDesk && (
        <div className="absolute bottom-0 left-1/2 -translate-x-1/2"
          style={{
            width: 40 * scale,
            height: 16 * scale,
          }}
        >
          {/* Desk top surface */}
          <div
            className="absolute top-0 left-0 w-full rounded-t-sm"
            style={{
              height: 5 * scale,
              backgroundColor: '#a78b6b',
            }}
          />
          {/* Monitor */}
          <div
            className="absolute"
            style={{
              width: 14 * scale,
              height: 10 * scale,
              bottom: 5 * scale,
              left: '50%',
              transform: 'translateX(-50%)',
              backgroundColor: '#1e293b',
              borderRadius: `${1 * scale}px`,
              border: `${1 * scale}px solid #334155`,
            }}
          >
            {/* Screen glow */}
            <div
              className="w-full h-full rounded-sm"
              style={{
                backgroundColor: agent.status === 'working' ? '#0f766e22' : '#00000022',
              }}
            />
          </div>
          {/* Desk legs */}
          <div
            className="absolute"
            style={{
              width: 3 * scale,
              height: 10 * scale,
              bottom: 0,
              left: 3 * scale,
              backgroundColor: '#8b7355',
            }}
          />
          <div
            className="absolute"
            style={{
              width: 3 * scale,
              height: 10 * scale,
              bottom: 0,
              right: 3 * scale,
              backgroundColor: '#8b7355',
            }}
          />
        </div>
      )}
    </div>
  );
};

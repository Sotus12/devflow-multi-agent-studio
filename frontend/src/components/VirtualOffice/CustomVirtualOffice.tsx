import React, { useState } from 'react';
import type { Agent } from '../../types';
import {
  Sparkles,
  ClipboardList,
  Network,
  Code2,
  ShieldCheck,
  FlaskConical,
  Bug,
  BookOpen,
  Info,
} from 'lucide-react';

interface CustomVirtualOfficeProps {
  orchestrator: Agent;
  agents: Agent[];
  selectedAgentId: string | null;
  onSelectAgent: (id: string) => void;
  workflowStatus: 'running' | 'paused' | 'stopped' | 'completed';
}

const roleIconMap: Record<string, React.ElementType> = {
  orchestrator: Sparkles,
  planning: ClipboardList,
  architecture: Network,
  coding: Code2,
  review: ShieldCheck,
  testing: FlaskConical,
  debugging: Bug,
  docs: BookOpen,
};

export const CustomVirtualOffice: React.FC<CustomVirtualOfficeProps> = ({
  orchestrator,
  agents,
  selectedAgentId,
  onSelectAgent,
  workflowStatus,
}) => {
  const [hoveredAgentId, setHoveredAgentId] = useState<string | null>(null);

  const allAgents = [orchestrator, ...agents];

  // Precision coordinates in SVG 1000 x 680 space
  const workstationConfigs: Record<
    string,
    {
      deskX: number;
      deskY: number;
      chairX: number;
      chairY: number;
      monitorX: number;
      monitorY: number;
      badgeX: number;
      badgeY: number;
      bubbleX: number;
      bubbleY: number;
      hairColor: string;
      shirtColor: string;
      skinColor: string;
      screenColor: string;
    }
  > = {
    orchestrator: {
      deskX: 180,
      deskY: 135,
      chairX: 250,
      chairY: 105,
      monitorX: 220,
      monitorY: 125,
      badgeX: 250,
      badgeY: 200,
      bubbleX: 375,
      bubbleY: 85,
      hairColor: '#451a03',
      shirtColor: '#d97706',
      skinColor: '#fed7aa',
      screenColor: '#38bdf8',
    },
    planning: {
      deskX: 110,
      deskY: 345,
      chairX: 170,
      chairY: 380,
      monitorX: 150,
      monitorY: 335,
      badgeX: 170,
      badgeY: 295,
      bubbleX: 255,
      bubbleY: 370,
      hairColor: '#1e3a8a',
      shirtColor: '#3b82f6',
      skinColor: '#fde68a',
      screenColor: '#60a5fa',
    },
    architecture: {
      deskX: 425,
      deskY: 540,
      chairX: 485,
      chairY: 575,
      monitorX: 465,
      monitorY: 530,
      badgeX: 485,
      badgeY: 490,
      bubbleX: 570,
      bubbleY: 565,
      hairColor: '#312e81',
      shirtColor: '#6366f1',
      skinColor: '#fde68a',
      screenColor: '#818cf8',
    },
    coding: {
      deskX: 425,
      deskY: 345,
      chairX: 485,
      chairY: 380,
      monitorX: 465,
      monitorY: 335,
      badgeX: 485,
      badgeY: 295,
      bubbleX: 570,
      bubbleY: 370,
      hairColor: '#064e3b',
      shirtColor: '#10b981',
      skinColor: '#fed7aa',
      screenColor: '#34d399',
    },
    review: {
      deskX: 740,
      deskY: 345,
      chairX: 800,
      chairY: 380,
      monitorX: 780,
      monitorY: 335,
      badgeX: 800,
      badgeY: 295,
      bubbleX: 885,
      bubbleY: 370,
      hairColor: '#4c1d95',
      shirtColor: '#8b5cf6',
      skinColor: '#fde68a',
      screenColor: '#a78bfa',
    },
    testing: {
      deskX: 110,
      deskY: 540,
      chairX: 170,
      chairY: 575,
      monitorX: 150,
      monitorY: 530,
      badgeX: 170,
      badgeY: 490,
      bubbleX: 255,
      bubbleY: 565,
      hairColor: '#78350f',
      shirtColor: '#f59e0b',
      skinColor: '#fed7aa',
      screenColor: '#fbbf24',
    },
    debugging: {
      deskX: 425,
      deskY: 540,
      chairX: 485,
      chairY: 575,
      monitorX: 465,
      monitorY: 530,
      badgeX: 485,
      badgeY: 490,
      bubbleX: 570,
      bubbleY: 565,
      hairColor: '#7f1d1d',
      shirtColor: '#ef4444',
      skinColor: '#fde68a',
      screenColor: '#f87171',
    },
    docs: {
      deskX: 740,
      deskY: 540,
      chairX: 800,
      chairY: 575,
      monitorX: 780,
      monitorY: 530,
      badgeX: 800,
      badgeY: 490,
      bubbleX: 885,
      bubbleY: 565,
      hairColor: '#134e4a',
      shirtColor: '#14b8a6',
      skinColor: '#fed7aa',
      screenColor: '#2dd4bf',
    },
  };

  return (
    <div className="relative w-full h-full flex flex-col items-center justify-center bg-[#0d121a] rounded-2xl p-2 sm:p-3 overflow-hidden shadow-2xl border border-gray-800">
      {/* Top Header Information Overlay */}
      <div className="absolute top-3.5 left-4 right-4 z-30 flex items-center justify-between pointer-events-none">
        <div className="flex items-center gap-2 bg-[#161c28]/95 backdrop-blur-md px-3.5 py-1.5 rounded-full border border-gray-700/80 shadow-lg pointer-events-auto">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
          <span className="text-[12px] font-semibold text-gray-100 tracking-wide">
            Custom Pixel Office &bull; {agents.length} specialists &bull; {workflowStatus}
          </span>
        </div>
        <div className="flex items-center gap-2 bg-[#161c28]/95 backdrop-blur-md px-3 py-1.5 rounded-full border border-gray-700/80 text-[11px] text-gray-300 pointer-events-auto">
          <Info size={13} className="text-blue-400" />
          <span>Click any desk or badge to inspect agent</span>
        </div>
      </div>

      {/* Main SVG Scene Container */}
      <div className="relative w-full h-full flex items-center justify-center">
        <div
          className="relative max-w-full max-h-full rounded-xl overflow-hidden shadow-2xl border-4 border-[#242b38] bg-[#ede8e1]"
          style={{
            aspectRatio: '1000 / 680',
            width: '100%',
            maxHeight: '100%',
          }}
        >
          <svg
            viewBox="0 0 1000 680"
            className="w-full h-full select-none"
            style={{ shapeRendering: 'crispEdges' }}
          >
            <defs>
              {/* Floor tile pattern */}
              <pattern id="officeTile" width="40" height="40" patternUnits="userSpaceOnUse">
                <rect width="40" height="40" fill="#ede7dc" />
                <rect width="40" height="40" fill="none" stroke="#ded6c7" strokeWidth="1" />
                <rect x="0" y="0" width="2" height="2" fill="#c9bfae" />
              </pattern>

              {/* Wooden floor for command room */}
              <pattern id="woodTile" width="60" height="20" patternUnits="userSpaceOnUse">
                <rect width="60" height="20" fill="#c69f6e" />
                <rect width="60" height="20" fill="none" stroke="#aa8150" strokeWidth="1" />
                <line x1="30" y1="0" x2="30" y2="20" stroke="#aa8150" strokeWidth="1" />
              </pattern>

              {/* Conference room carpet */}
              <pattern id="confCarpet" width="20" height="20" patternUnits="userSpaceOnUse">
                <rect width="20" height="20" fill="#e2e8f0" />
                <circle cx="10" cy="10" r="2" fill="#cbd5e1" />
              </pattern>

              {/* Screen glow filter */}
              <filter id="screenGlow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* ── Floor Background ────────────────────────────── */}
            <rect width="1000" height="680" fill="url(#officeTile)" />

            {/* ── Top Office Walls ─────────────────────────────── */}
            <rect x="0" y="0" width="1000" height="225" fill="#cbd5e1" />
            <rect x="0" y="0" width="1000" height="30" fill="#94a3b8" />
            <rect x="0" y="220" width="1000" height="6" fill="#64748b" />

            {/* ── Room 1: Orchestrator Command Room (Top-Left) ─── */}
            <rect x="20" y="20" width="470" height="200" fill="url(#woodTile)" />
            <rect x="20" y="20" width="470" height="200" fill="none" stroke="#475569" strokeWidth="6" />

            {/* Wall Telemetry Dashboard screen */}
            <rect x="150" y="38" width="190" height="65" rx="3" fill="#0b1120" stroke="#334155" strokeWidth="3" />
            <line x1="150" y1="70" x2="340" y2="70" stroke="#1e293b" strokeWidth="1" />
            <line x1="245" y1="38" x2="245" y2="103" stroke="#1e293b" strokeWidth="1" />
            <circle cx="180" cy="55" r="3" fill="#38bdf8" />
            <circle cx="210" cy="62" r="3" fill="#38bdf8" />
            <circle cx="280" cy="58" r="3" fill="#38bdf8" />
            <circle cx="310" cy="75" r="3" fill="#38bdf8" />
            <polyline points="160,90 190,82 220,85 250,72 280,78 310,65 330,68" fill="none" stroke="#34d399" strokeWidth="2" />
            <text x="160" y="50" fill="#94a3b8" fontSize="8" fontFamily="monospace">CLUSTER STATUS: OK</text>
            <text x="260" y="98" fill="#38bdf8" fontSize="7" fontFamily="monospace">NODE: 7/7 ACTIVE</text>

            {/* Wall Clock */}
            <g transform="translate(75, 58)">
              <circle cx="15" cy="15" r="15" fill="#f8fafc" stroke="#475569" strokeWidth="3" />
              <line x1="15" y1="15" x2="15" y2="6" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
              <line x1="15" y1="15" x2="22" y2="15" stroke="#0f172a" strokeWidth="2" strokeLinecap="round" />
              <circle cx="15" cy="15" r="2" fill="#ef4444" />
            </g>

            {/* Bookshelf */}
            <g transform="translate(35, 45)">
              <rect x="0" y="0" width="32" height="150" fill="#854d0e" stroke="#583101" strokeWidth="2" />
              <line x1="0" y1="40" x2="32" y2="40" stroke="#583101" strokeWidth="2" />
              <line x1="0" y1="80" x2="32" y2="80" stroke="#583101" strokeWidth="2" />
              <line x1="0" y1="120" x2="32" y2="120" stroke="#583101" strokeWidth="2" />
              <rect x="4" y="15" width="5" height="25" fill="#3b82f6" />
              <rect x="10" y="10" width="6" height="30" fill="#ef4444" />
              <rect x="17" y="18" width="5" height="22" fill="#10b981" />
              <rect x="23" y="12" width="6" height="28" fill="#f59e0b" />
              <rect x="4" y="55" width="7" height="25" fill="#8b5cf6" />
              <rect x="12" y="50" width="5" height="30" fill="#06b6d4" />
              <rect x="18" y="58" width="8" height="22" fill="#ec4899" />
              <rect x="10" y="130" width="12" height="10" fill="#b45309" />
              <circle cx="16" cy="127" r="7" fill="#15803d" />
            </g>

            {/* Plant in orchestrator room */}
            <g transform="translate(435, 145)">
              <rect x="4" y="18" width="16" height="18" fill="#b45309" rx="2" />
              <circle cx="12" cy="12" r="10" fill="#16a34a" />
              <circle cx="8" cy="8" r="8" fill="#22c55e" />
              <circle cx="16" cy="6" r="7" fill="#15803d" />
            </g>

            {/* Orchestrator Executive Desk Setup */}
            <rect x="234" y="96" width="32" height="32" rx="4" fill="#78350f" stroke="#451a03" strokeWidth="2" />
            {/* Orchestrator Character */}
            <g transform="translate(236, 94)">
              <rect x="5" y="0" width="18" height="11" rx="2" fill="#451a03" />
              <rect x="6" y="5" width="16" height="12" rx="2" fill="#fed7aa" />
              <rect x="10" y="10" width="2" height="2" fill="#0f172a" />
              <rect x="16" y="10" width="2" height="2" fill="#0f172a" />
              <rect x="12" y="14" width="4" height="1" fill="#b45309" />
              <rect x="4" y="17" width="20" height="15" rx="3" fill="#d97706" />
              <polygon points="14,17 12,25 14,28 16,25" fill="#1e293b" />
            </g>
            <rect x="180" y="125" width="140" height="42" rx="3" fill="#92400e" stroke="#713f12" strokeWidth="2" />
            <rect x="215" y="132" width="70" height="26" fill="#78350f" rx="1" />
            {/* Dual Monitors */}
            <rect x="195" y="120" width="34" height="22" rx="2" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
            <rect x="198" y="123" width="28" height="16" fill="#0284c7" />
            <line x1="200" y1="128" x2="215" y2="128" stroke="#ffffff" strokeWidth="1" />
            <line x1="200" y1="132" x2="222" y2="132" stroke="#ffffff" strokeWidth="1" />
            <rect x="270" y="120" width="34" height="22" rx="2" fill="#1e293b" stroke="#334155" strokeWidth="1.5" />
            <rect x="273" y="123" width="28" height="16" fill="#0369a1" />
            <line x1="275" y1="127" x2="295" y2="127" stroke="#38bdf8" strokeWidth="1" />
            <line x1="275" y1="131" x2="290" y2="131" stroke="#38bdf8" strokeWidth="1" />
            <rect x="236" y="142" width="26" height="8" rx="1" fill="#334155" />
            <circle cx="282" cy="148" r="4" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="1" />

            {/* ── Room 2: Conference / Meeting Room (Top-Right) ── */}
            <rect x="510" y="20" width="470" height="200" fill="url(#confCarpet)" />
            <rect x="510" y="20" width="470" height="200" fill="none" stroke="#475569" strokeWidth="6" />

            {/* Whiteboard with diagrams */}
            <rect x="580" y="35" width="140" height="55" rx="2" fill="#ffffff" stroke="#94a3b8" strokeWidth="3" />
            <rect x="592" y="44" width="32" height="20" fill="none" stroke="#3b82f6" strokeWidth="1.5" />
            <line x1="624" y1="54" x2="640" y2="54" stroke="#64748b" strokeWidth="1.5" />
            <rect x="640" y="44" width="32" height="20" fill="none" stroke="#10b981" strokeWidth="1.5" />
            <rect x="685" y="42" width="10" height="10" fill="#fef08a" stroke="#ca8a04" strokeWidth="0.5" />
            <rect x="700" y="42" width="10" height="10" fill="#fed7aa" stroke="#ea580c" strokeWidth="0.5" />
            <rect x="685" y="56" width="10" height="10" fill="#bbf7d0" stroke="#16a34a" strokeWidth="0.5" />

            {/* Conference Table Setup */}
            <rect x="570" y="125" width="165" height="55" rx="10" fill="#a16207" stroke="#713f12" strokeWidth="2.5" />
            <circle cx="652" cy="152" r="7" fill="#15803d" />
            {/* Conference Chairs */}
            <rect x="585" y="103" width="22" height="18" rx="3" fill="#2563eb" stroke="#1d4ed8" strokeWidth="1.5" />
            <rect x="642" y="103" width="22" height="18" rx="3" fill="#2563eb" stroke="#1d4ed8" strokeWidth="1.5" />
            <rect x="698" y="103" width="22" height="18" rx="3" fill="#2563eb" stroke="#1d4ed8" strokeWidth="1.5" />
            <rect x="585" y="184" width="22" height="18" rx="3" fill="#2563eb" stroke="#1d4ed8" strokeWidth="1.5" />
            <rect x="642" y="184" width="22" height="18" rx="3" fill="#2563eb" stroke="#1d4ed8" strokeWidth="1.5" />
            <rect x="698" y="184" width="22" height="18" rx="3" fill="#2563eb" stroke="#1d4ed8" strokeWidth="1.5" />

            {/* Green Sofa */}
            <g transform="translate(805, 55)">
              <rect x="0" y="0" width="70" height="16" rx="4" fill="#15803d" stroke="#14532d" strokeWidth="1.5" />
              <rect x="2" y="14" width="66" height="32" rx="3" fill="#22c55e" stroke="#15803d" strokeWidth="1.5" />
              <rect x="-4" y="8" width="10" height="40" rx="3" fill="#16a34a" />
              <rect x="64" y="8" width="10" height="40" rx="3" fill="#16a34a" />
            </g>

            {/* Coffee Table */}
            <g transform="translate(815, 130)">
              <rect x="0" y="0" width="50" height="30" rx="4" fill="#d97706" stroke="#b45309" strokeWidth="1.5" />
              <circle cx="25" cy="15" r="5" fill="#f8fafc" stroke="#94a3b8" strokeWidth="1" />
            </g>

            {/* Water Cooler */}
            <g transform="translate(930, 90)">
              <rect x="8" y="0" width="18" height="24" rx="4" fill="#38bdf8" opacity="0.85" stroke="#0284c7" strokeWidth="1" />
              <circle cx="17" cy="12" r="5" fill="#bae6fd" opacity="0.6" />
              <rect x="5" y="24" width="24" height="55" rx="3" fill="#e2e8f0" stroke="#94a3b8" strokeWidth="2" />
              <rect x="10" y="38" width="5" height="4" fill="#3b82f6" />
              <rect x="19" y="38" width="5" height="4" fill="#ef4444" />
            </g>

            {/* ── Main Floor Dividers ───────────────────────────── */}
            <rect x="330" y="275" width="10" height="140" rx="3" fill="#64748b" stroke="#334155" strokeWidth="1.5" />
            <rect x="330" y="475" width="10" height="140" rx="3" fill="#64748b" stroke="#334155" strokeWidth="1.5" />
            <rect x="645" y="275" width="10" height="140" rx="3" fill="#64748b" stroke="#334155" strokeWidth="1.5" />
            <rect x="645" y="475" width="10" height="140" rx="3" fill="#64748b" stroke="#334155" strokeWidth="1.5" />

            {/* Plants */}
            <g transform="translate(30, 275)"><circle cx="11" cy="7" r="9" fill="#15803d" /><rect x="4" y="12" width="14" height="16" fill="#b45309" rx="2" /></g>
            <g transform="translate(30, 480)"><circle cx="11" cy="7" r="9" fill="#15803d" /><rect x="4" y="12" width="14" height="16" fill="#b45309" rx="2" /></g>
            <g transform="translate(950, 275)"><circle cx="11" cy="7" r="9" fill="#15803d" /><rect x="4" y="12" width="14" height="16" fill="#b45309" rx="2" /></g>
            <g transform="translate(950, 480)"><circle cx="11" cy="7" r="9" fill="#15803d" /><rect x="4" y="12" width="14" height="16" fill="#b45309" rx="2" /></g>

            {/* Wastebaskets */}
            <rect x="65" y="375" width="14" height="18" rx="2" fill="#94a3b8" stroke="#64748b" strokeWidth="1" />
            <rect x="380" y="375" width="14" height="18" rx="2" fill="#94a3b8" stroke="#64748b" strokeWidth="1" />
            <rect x="695" y="375" width="14" height="18" rx="2" fill="#94a3b8" stroke="#64748b" strokeWidth="1" />
            <rect x="65" y="570" width="14" height="18" rx="2" fill="#94a3b8" stroke="#64748b" strokeWidth="1" />
            <rect x="380" y="570" width="14" height="18" rx="2" fill="#94a3b8" stroke="#64748b" strokeWidth="1" />
            <rect x="695" y="570" width="14" height="18" rx="2" fill="#94a3b8" stroke="#64748b" strokeWidth="1" />

            {/* ── 6 Specialist Agent Workstations ────────────────── */}
            {agents.map((agent) => {
              const cfg = workstationConfigs[agent.id];
              if (!cfg) return null;
              const isSelected = selectedAgentId === agent.id;
              const isHovered = hoveredAgentId === agent.id;

              return (
                <g key={agent.id} className="cursor-pointer" onClick={() => onSelectAgent(agent.id)}>
                  {/* Selection / Hover Glow ring on floor */}
                  {(isSelected || isHovered) && (
                    <ellipse
                      cx={cfg.deskX + 60}
                      cy={cfg.deskY + 25}
                      rx="75"
                      ry="48"
                      fill={isSelected ? `${agent.color}25` : '#ffffff30'}
                      stroke={agent.color}
                      strokeWidth={isSelected ? '3' : '1.5'}
                      strokeDasharray={isSelected ? 'none' : '4,4'}
                    />
                  )}

                  {/* Office Desk */}
                  <rect
                    x={cfg.deskX}
                    y={cfg.deskY}
                    width="120"
                    height="40"
                    rx="3"
                    fill="#b45309"
                    stroke="#78350f"
                    strokeWidth="2"
                  />
                  <rect x={cfg.deskX + 30} y={cfg.deskY + 5} width="60" height="28" rx="2" fill="#92400e" />

                  {/* Computer Monitor */}
                  <rect
                    x={cfg.monitorX}
                    y={cfg.monitorY}
                    width="40"
                    height="26"
                    rx="2"
                    fill="#1e293b"
                    stroke="#334155"
                    strokeWidth="1.5"
                  />
                  {/* Monitor Screen */}
                  <rect x={cfg.monitorX + 3} y={cfg.monitorY + 3} width="34" height="20" rx="1" fill="#0f172a" />
                  <line x1={cfg.monitorX + 6} y1={cfg.monitorY + 7} x2={cfg.monitorX + 22} y2={cfg.monitorY + 7} stroke={cfg.screenColor} strokeWidth="1.5" />
                  <line x1={cfg.monitorX + 6} y1={cfg.monitorY + 11} x2={cfg.monitorX + 32} y2={cfg.monitorY + 11} stroke="#ffffff" strokeWidth="1" />
                  <line x1={cfg.monitorX + 6} y1={cfg.monitorY + 15} x2={cfg.monitorX + 28} y2={cfg.monitorY + 15} stroke={cfg.screenColor} strokeWidth="1" />
                  <line x1={cfg.monitorX + 6} y1={cfg.monitorY + 19} x2={cfg.monitorX + 18} y2={cfg.monitorY + 19} stroke="#e2e8f0" strokeWidth="1" />

                  {/* Keyboard on desk */}
                  <rect x={cfg.monitorX + 6} y={cfg.deskY + 16} width="28" height="9" rx="1" fill="#334155" />
                  <circle cx={cfg.monitorX + 42} cy={cfg.deskY + 20} r="3" fill="#cbd5e1" />

                  {/* Desk Accessories */}
                  <circle cx={cfg.deskX + 16} cy={cfg.deskY + 16} r="5" fill="#15803d" />
                  <circle cx={cfg.deskX + 104} cy={cfg.deskY + 16} r="4" fill="#f8fafc" stroke="#cbd5e1" strokeWidth="1" />
                  <circle cx={cfg.deskX + 104} cy={cfg.deskY + 16} r="2.5" fill="#451a03" />

                  {/* Ergonomic Office Swivel Chair */}
                  <rect
                    x={cfg.chairX - 16}
                    y={cfg.chairY - 14}
                    width="32"
                    height="32"
                    rx="5"
                    fill="#1e293b"
                    stroke="#0f172a"
                    strokeWidth="1.5"
                  />

                  {/* Seated Agent Character */}
                  <g transform={`translate(${cfg.chairX - 12}, ${cfg.chairY - 20})`}>
                    <rect x="3" y="0" width="18" height="11" rx="3" fill={cfg.hairColor} />
                    <rect x="4" y="4" width="16" height="12" rx="2" fill={cfg.skinColor} />
                    <rect x="7" y="9" width="2" height="2" fill="#0f172a" />
                    <rect x="15" y="9" width="2" height="2" fill="#0f172a" />
                    <rect x="9" y="13" width="6" height="1" fill="#92400e" />
                    <rect x="2" y="16" width="20" height="15" rx="3" fill={cfg.shirtColor} />
                    <circle cx="4" cy="22" r="2.5" fill={cfg.skinColor} />
                    <circle cx="20" cy="22" r="2.5" fill={cfg.skinColor} />
                  </g>
                </g>
              );
            })}
          </svg>

          {/* ── React Interactive Floating Overlays (Zero-Overlap Precision) ── */}
          {allAgents.map((agent) => {
            const cfg = workstationConfigs[agent.id];
            if (!cfg) return null;
            const isSelected = selectedAgentId === agent.id;
            const RoleIcon = roleIconMap[agent.role] || Sparkles;

            const badgeLeft = `${(cfg.badgeX / 1000) * 100}%`;
            const badgeTop = `${(cfg.badgeY / 680) * 100}%`;
            const bubbleLeft = `${(cfg.bubbleX / 1000) * 100}%`;
            const bubbleTop = `${(cfg.bubbleY / 680) * 100}%`;

            return (
              <React.Fragment key={`overlay-${agent.id}`}>
                {/* Agent Role Badge */}
                <button
                  type="button"
                  onClick={() => onSelectAgent(agent.id)}
                  onMouseEnter={() => setHoveredAgentId(agent.id)}
                  onMouseLeave={() => setHoveredAgentId(null)}
                  className={`
                    absolute -translate-x-1/2 -translate-y-1/2 z-20 cursor-pointer select-none
                    flex items-center gap-1.5 px-3 py-1 rounded-full shadow-md text-white text-[10px] font-bold tracking-tight
                    transition-all duration-200 hover:scale-105 active:scale-95
                    ${isSelected ? 'ring-2 ring-white scale-105 shadow-xl' : 'hover:ring-1 hover:ring-white/80'}
                  `}
                  style={{
                    backgroundColor: agent.color,
                    left: badgeLeft,
                    top: badgeTop,
                  }}
                >
                  <RoleIcon size={12} className="text-white shrink-0" />
                  <span className="leading-none whitespace-nowrap">{agent.name}</span>
                </button>

                {/* Floating Interactive Speech Bubble */}
                <div
                  style={{
                    left: bubbleLeft,
                    top: bubbleTop,
                  }}
                  onClick={() => onSelectAgent(agent.id)}
                  onMouseEnter={() => setHoveredAgentId(agent.id)}
                  onMouseLeave={() => setHoveredAgentId(null)}
                  className={`
                    absolute -translate-x-1/2 -translate-y-1/2 z-30 cursor-pointer select-none
                    transition-all duration-200 hover:scale-105 active:scale-95
                  `}
                >
                  <div className="relative bg-white/95 backdrop-blur-md rounded-xl px-3 py-2 shadow-lg border border-gray-200 text-left min-w-[120px] max-w-[165px]">
                    <div className="flex items-center gap-1.5 mb-1">
                      <span
                        className="w-2 h-2 rounded-full animate-pulse"
                        style={{ backgroundColor: agent.color }}
                      />
                      <span className="text-[10px] font-bold text-gray-800 truncate">
                        {agent.name}
                      </span>
                    </div>
                    <p className="text-[10px] text-gray-700 leading-snug font-medium whitespace-pre-line">
                      {workflowStatus === 'paused'
                        ? '⏸️ Workflow paused...'
                        : workflowStatus === 'stopped'
                          ? '⏹️ Execution stopped'
                          : agent.speechBubble}
                    </p>
                    {/* Speech bubble tail pointer */}
                    <div className="absolute -bottom-1 left-5 w-2.5 h-2.5 bg-white/95 rotate-45 border-r border-b border-gray-200" />
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      </div>

      {/* Frame Bottom Light Bars */}
      <div className="w-full flex justify-center gap-3 mt-1 opacity-60 pointer-events-none">
        <div className="w-20 h-1 bg-blue-500/30 rounded-full" />
        <div className="w-48 h-1 bg-cyan-400/40 rounded-full" />
        <div className="w-20 h-1 bg-blue-500/30 rounded-full" />
      </div>
    </div>
  );
};

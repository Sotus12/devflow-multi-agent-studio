import React from 'react';
import type { Agent, ActivityEvent, ChatMessage } from '../types';
import {
  X,
  Sparkles,
  ClipboardList,
  Network,
  Code2,
  ShieldCheck,
  FlaskConical,
  Bug,
  BookOpen,
  Cpu,
  Zap,
  CheckCircle,
  MessageSquare,
} from 'lucide-react';

interface AgentModalProps {
  agent: Agent;
  onClose: () => void;
  activities: ActivityEvent[];
  messages: ChatMessage[];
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

const roleDescriptionMap: Record<string, string> = {
  orchestrator: 'Coordinates handoffs and reports workflow progress.',
  planning: 'Turns the project brief into requirements and architecture.',
  architecture: 'Chooses the technology stack, structure, and interfaces.',
  coding: 'Creates and updates the project source files.',
  review: 'Reviews generated code and reports quality issues.',
  testing: 'Runs the project test suite and reports its results.',
  debugging: 'Helps interpret failures and identify code changes.',
  docs: 'Documents project setup and generated features.',
};

export const AgentModal: React.FC<AgentModalProps> = ({
  agent,
  onClose,
  activities,
  messages,
}) => {
  const Icon = roleIconMap[agent.role] || Sparkles;
  const agentActivities = activities.filter((a) => a.agentId === agent.id);
  const agentMessages = messages.filter((m) => m.agentId === agent.id);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-xs p-4 animate-fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-gray-200 w-full max-w-lg overflow-hidden flex flex-col max-h-[85vh]">
        {/* Modal Header with Agent Role Color */}
        <div
          className="p-5 text-white flex items-center justify-between"
          style={{ backgroundColor: agent.color }}
        >
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-xl bg-white/20 backdrop-blur-md flex items-center justify-center">
              <Icon size={24} className="text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-[17px] font-bold leading-tight">{agent.name}</h2>
                <span className="text-[10px] uppercase tracking-wider font-semibold bg-white/25 px-2 py-0.5 rounded-full">
                  {agent.status}
                </span>
              </div>
              <p className="text-[12px] text-white/85 mt-0.5">{agent.currentTask}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 overflow-y-auto space-y-4">
          {/* Progress & Model Specs */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
              <div className="flex items-center gap-1.5 text-gray-500 text-[11px] font-medium mb-1">
                <Cpu size={14} className="text-blue-500" />
                <span>Agent responsibility</span>
              </div>
              <p className="text-[12px] font-semibold text-gray-800">
                {roleDescriptionMap[agent.role] || 'Supports the project workflow.'}
              </p>
            </div>
            <div className="bg-gray-50 rounded-xl p-3 border border-gray-100">
              <div className="flex items-center justify-between text-gray-500 text-[11px] font-medium mb-1">
                <div className="flex items-center gap-1.5">
                  <Zap size={14} className="text-amber-500" />
                  <span>Task Progress</span>
                </div>
                <span className="font-bold text-gray-700">{agent.progress}%</span>
              </div>
              <div className="w-full h-2 bg-gray-200 rounded-full overflow-hidden mt-2">
                <div
                  className="h-full rounded-full transition-all duration-500"
                  style={{ width: `${agent.progress}%`, backgroundColor: agent.color }}
                />
              </div>
            </div>
          </div>

          {/* Current Speech Bubble / Task Status */}
          <div className="bg-blue-50/60 border border-blue-100 rounded-xl p-3.5">
            <h4 className="text-[11px] font-bold text-blue-900 uppercase tracking-wider mb-1">
              Current Live Status
            </h4>
            <p className="text-[13px] text-blue-950 font-medium whitespace-pre-line leading-relaxed">
              "{agent.speechBubble}"
            </p>
          </div>

          {/* Recent Agent Activities */}
          <div>
            <h4 className="text-[12px] font-bold text-gray-800 mb-2 flex items-center gap-1.5">
              <CheckCircle size={14} className="text-emerald-500" />
              <span>Recent Actions ({agentActivities.length})</span>
            </h4>
            {agentActivities.length > 0 ? (
              <div className="space-y-1.5">
                {agentActivities.map((act) => (
                  <div
                    key={act.id}
                    className="flex items-center justify-between text-[11px] bg-gray-50 p-2 rounded-lg border border-gray-100"
                  >
                    <span className="text-gray-700 font-medium">{act.action}</span>
                    <span className="text-gray-400 font-mono text-[10px]">{act.timestamp}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-gray-400 italic">No recent logged actions.</p>
            )}
          </div>

          {/* Recent Chat Messages */}
          <div>
            <h4 className="text-[12px] font-bold text-gray-800 mb-2 flex items-center gap-1.5">
              <MessageSquare size={14} className="text-indigo-500" />
              <span>Team Communications</span>
            </h4>
            {agentMessages.length > 0 ? (
              <div className="space-y-1.5">
                {agentMessages.map((msg) => (
                  <div
                    key={msg.id}
                    className="text-[11px] bg-indigo-50/50 p-2.5 rounded-lg border border-indigo-100"
                  >
                    <p className="text-gray-800 font-medium">{msg.content}</p>
                    <span className="text-gray-400 text-[10px] mt-1 block">{msg.timestamp}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="text-[11px] text-gray-400 italic">No messages sent yet.</p>
            )}
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 bg-gray-50 border-t border-gray-100 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-gray-900 hover:bg-gray-800 text-white text-[12px] font-semibold rounded-lg transition-colors cursor-pointer"
          >
            Close Inspector
          </button>
        </div>
      </div>
    </div>
  );
};

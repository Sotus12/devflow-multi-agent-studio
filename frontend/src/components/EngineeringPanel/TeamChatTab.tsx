import React, { useState, useRef, useEffect } from 'react';
import { Send, User } from 'lucide-react';
import type { ChatMessage, AgentRole } from '../../types';

interface TeamChatTabProps {
  messages: ChatMessage[];
  onSendMessage?: (content: string) => Promise<void>;
  isSending: boolean;
}

const roleColors: Record<AgentRole, { bg: string; text: string; lightBg: string }> = {
  orchestrator: { bg: '#d97706', text: '#b45309', lightBg: '#fef3c7' },
  planning: { bg: '#3b82f6', text: '#2563eb', lightBg: '#eff6ff' },
  architecture: { bg: '#6366f1', text: '#4f46e5', lightBg: '#eef2ff' },
  coding: { bg: '#10b981', text: '#059669', lightBg: '#ecfdf5' },
  review: { bg: '#8b5cf6', text: '#7c3aed', lightBg: '#f5f3ff' },
  testing: { bg: '#f59e0b', text: '#d97706', lightBg: '#fffbeb' },
  debugging: { bg: '#ef4444', text: '#dc2626', lightBg: '#fef2f2' },
  docs: { bg: '#14b8a6', text: '#0d9488', lightBg: '#f0fdfa' },
};

export const TeamChatTab: React.FC<TeamChatTabProps> = ({ messages, onSendMessage, isSending }) => {
  const [input, setInput] = useState('');
  const [filterAgent, setFilterAgent] = useState('All Agents');
  const [sendError, setSendError] = useState<string | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!input.trim()) return;
    if (!onSendMessage) return;

    const content = input.trim();
    setSendError(null);
    setInput('');
    try {
      await onSendMessage(content);
    } catch (error) {
      setInput(content);
      setSendError(error instanceof Error ? error.message : String(error));
    }
  };

  const filtered = filterAgent === 'All Agents'
    ? messages
    : messages.filter((m) => m.agentName.toLowerCase().includes(filterAgent.toLowerCase()) || m.agentId === 'user');

  return (
    <div className="flex flex-col h-full bg-white select-none">
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-gray-200 bg-white">
        <div className="flex items-center gap-1.5">
          <span className="text-[13px] font-bold text-gray-900">
            Agent chat
          </span>
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        </div>
        <select
          value={filterAgent}
          onChange={(e) => setFilterAgent(e.target.value)}
          aria-label="Filter chat messages"
          className="text-[11px] font-medium text-gray-600 bg-gray-50 border border-gray-200 rounded-md px-2 py-1 outline-none hover:bg-gray-100 transition-colors cursor-pointer"
        >
          <option>All Agents</option>
          <option>Planning Agent</option>
          <option>Architecture Agent</option>
          <option>Coding Agent</option>
          <option>Code Review Agent</option>
          <option>Testing Agent</option>
          <option>Orchestrator</option>
        </select>
      </div>

      {/* Messages Feed */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-3.5 py-3 space-y-3.5">
        {filtered.map((msg) => {
          const isUser = msg.agentId === 'user';
          const roleCfg = roleColors[msg.agentRole] || roleColors.planning;

          return (
            <div key={msg.id} className="animate-fade-in group">
              <div className="flex items-start gap-2.5">
                {/* Avatar Icon */}
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-white text-[11px] font-bold shrink-0 mt-0.5 shadow-xs"
                  style={{ backgroundColor: isUser ? '#4f6ef7' : roleCfg.bg }}
                >
                  {isUser ? <User size={14} /> : msg.agentName.charAt(0)}
                </div>

                {/* Message Content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2">
                    <span
                      className="text-[12px] font-bold"
                      style={{ color: isUser ? '#4f6ef7' : roleCfg.text }}
                    >
                      {msg.agentName}
                    </span>
                    <span className="text-[10px] text-gray-400 font-medium">
                      {msg.timestamp}
                    </span>
                  </div>
                  <p className="text-[12px] text-gray-700 leading-relaxed mt-0.5 whitespace-pre-wrap font-normal">
                    {msg.content}
                  </p>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Input Form */}
      {sendError && (
        <p role="alert" className="mx-3 rounded-lg bg-red-50 px-3 py-2 text-[11px] text-red-700">
          {sendError}
        </p>
      )}
      <form onSubmit={handleSend} className="p-3 border-t border-gray-200 bg-white">
        {onSendMessage && (
          <p className="mb-2 text-[10px] text-gray-500">
            Send a follow-up task to the project team
          </p>
        )}
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={onSendMessage ? 'Describe the next task...' : 'Open a live project to send a task'}
            disabled={!onSendMessage || isSending}
            className="flex-1 text-[12px] px-3.5 py-2 rounded-xl border border-gray-200 bg-gray-50/80 outline-none focus:border-[#4f6ef7] focus:bg-white focus:ring-2 focus:ring-[#4f6ef7]/10 transition-all placeholder:text-gray-400"
          />
          <button
            type="submit"
            disabled={!input.trim() || !onSendMessage || isSending}
            className="w-9 h-9 rounded-xl bg-[#4f6ef7] hover:bg-[#3d5ce5] disabled:opacity-40 disabled:hover:bg-[#4f6ef7] text-white flex items-center justify-center transition-all shrink-0 shadow-sm shadow-blue-500/20 cursor-pointer"
            title="Send message"
          >
            {isSending ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/50 border-t-white" /> : <Send size={15} />}
          </button>
        </div>
      </form>
    </div>
  );
};

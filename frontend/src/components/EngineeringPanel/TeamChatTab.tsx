import React, { useState, useRef, useEffect } from 'react';
import { Send, User } from 'lucide-react';
import type { ChatMessage, AgentRole } from '../../types';

interface TeamChatTabProps {
  messages: ChatMessage[];
  onSendMessage?: (content: string, recipient: string) => void;
}

const roleColors: Record<AgentRole, { bg: string; text: string; lightBg: string }> = {
  orchestrator: { bg: '#d97706', text: '#b45309', lightBg: '#fef3c7' },
  planning: { bg: '#3b82f6', text: '#2563eb', lightBg: '#eff6ff' },
  coding: { bg: '#10b981', text: '#059669', lightBg: '#ecfdf5' },
  review: { bg: '#8b5cf6', text: '#7c3aed', lightBg: '#f5f3ff' },
  testing: { bg: '#f59e0b', text: '#d97706', lightBg: '#fffbeb' },
  debugging: { bg: '#ef4444', text: '#dc2626', lightBg: '#fef2f2' },
  docs: { bg: '#14b8a6', text: '#0d9488', lightBg: '#f0fdfa' },
};

export const TeamChatTab: React.FC<TeamChatTabProps> = ({ messages, onSendMessage }) => {
  const [input, setInput] = useState('');
  const [filterAgent, setFilterAgent] = useState('All Agents');
  const [chatList, setChatList] = useState<ChatMessage[]>(messages);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Sync with prop messages
  useEffect(() => {
    setChatList(messages);
  }, [messages]);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [chatList]);

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!input.trim()) return;

    const newMsg: ChatMessage = {
      id: `user-${Date.now()}`,
      agentId: 'user',
      agentName: 'You (Manager)',
      agentRole: 'orchestrator',
      content: input.trim(),
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      emoji: '💬',
    };

    setChatList((prev) => [...prev, newMsg]);
    if (onSendMessage) onSendMessage(input.trim(), filterAgent);
    setInput('');

    // Simulated orchestrator response after 1 second
    setTimeout(() => {
      const responseMsg: ChatMessage = {
        id: `orch-${Date.now()}`,
        agentId: 'orchestrator',
        agentName: 'Orchestrator',
        agentRole: 'orchestrator',
        content: `Acknowledged: "${newMsg.content}". Relaying instructions to the team. 🚀`,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        emoji: '🎯',
      };
      setChatList((prev) => [...prev, responseMsg]);
    }, 1200);
  };

  const filtered = filterAgent === 'All Agents'
    ? chatList
    : chatList.filter((m) => m.agentName.toLowerCase().includes(filterAgent.toLowerCase()) || m.agentId === 'user');

  return (
    <div className="flex flex-col h-full bg-white select-none">
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 border-b border-gray-200 bg-white">
        <div className="flex items-center gap-1.5">
          <span className="text-[13px] font-bold text-gray-900">
            Team Chat
          </span>
          <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
        </div>
        <select
          value={filterAgent}
          onChange={(e) => setFilterAgent(e.target.value)}
          className="text-[11px] font-medium text-gray-600 bg-gray-50 border border-gray-200 rounded-md px-2 py-1 outline-none hover:bg-gray-100 transition-colors cursor-pointer"
        >
          <option>All Agents</option>
          <option>Planning Agent</option>
          <option>Coding Agent</option>
          <option>Code Review Agent</option>
          <option>Testing Agent</option>
          <option>Debugging Agent</option>
          <option>Documentation Agent</option>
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
      <form onSubmit={handleSend} className="p-3 border-t border-gray-200 bg-white">
        <div className="flex items-center gap-2">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Message ${filterAgent === 'All Agents' ? 'the team' : filterAgent}...`}
            className="flex-1 text-[12px] px-3.5 py-2 rounded-xl border border-gray-200 bg-gray-50/80 outline-none focus:border-[#4f6ef7] focus:bg-white focus:ring-2 focus:ring-[#4f6ef7]/10 transition-all placeholder:text-gray-400"
          />
          <button
            type="submit"
            disabled={!input.trim()}
            className="w-9 h-9 rounded-xl bg-[#4f6ef7] hover:bg-[#3d5ce5] disabled:opacity-40 disabled:hover:bg-[#4f6ef7] text-white flex items-center justify-center transition-all shrink-0 shadow-sm shadow-blue-500/20 cursor-pointer"
            title="Send message"
          >
            <Send size={15} />
          </button>
        </div>
      </form>
    </div>
  );
};

import React, { useState } from 'react';
import {
  Pause,
  Play,
  Square,
  Sun,
  Moon,
  Maximize2,
  Clock,
  Sparkles,
  Plus,
  Server,
  X,
  Loader2,
} from 'lucide-react';
import type { WorkflowState } from '../types';

interface TopNavProps {
  projectName: string;
  status: WorkflowState['status'];
  elapsedTime: string;
  backendOnline: boolean;
  isLiveMode: boolean;
  isStarting: boolean;
  onPause: () => void;
  onStop: () => void;
  onStartProject: (userInput: string) => Promise<void>;
  onSwitchToDemo: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  projectName,
  status,
  elapsedTime,
  backendOnline,
  isLiveMode,
  isStarting,
  onPause,
  onStop,
  onStartProject,
  onSwitchToDemo,
}) => {
  const [isDark, setIsDark] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [prompt, setPrompt] = useState('');
  const [submitError, setSubmitError] = useState<string | null>(null);

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const handleLaunch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    setSubmitError(null);
    try {
      await onStartProject(prompt.trim());
      setIsModalOpen(false);
      setPrompt('');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setSubmitError(msg);
    }
  };

  const samplePrompts = [
    'Build a REST API for task management with pytest suite',
    'Create a weather CLI application with unit tests and error handling',
    'Implement a Markdown to HTML converter tool with test coverage',
  ];

  return (
    <>
      <header className="h-[56px] bg-white border-b border-gray-200/80 flex items-center justify-between px-5 shrink-0 z-20 shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
        {/* Left - branding */}
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[#4f6ef7] flex items-center justify-center text-white shadow-sm shadow-blue-500/30">
            <Sparkles size={20} className="text-white" />
          </div>
          <div className="flex flex-col">
            <div className="flex items-center gap-1.5">
              <h1 className="text-[16px] font-bold text-gray-900 tracking-tight leading-none">
                DevFlow AI
              </h1>
            </div>
            <p className="text-[11px] text-gray-500 font-normal leading-tight mt-0.5">
              AI-Powered Multi-Agent Software Engineering Workspace
            </p>
          </div>
        </div>

        {/* Center - controls & status */}
        <div className="flex items-center gap-2.5">
          {/* New Project Button */}
          <button
            onClick={() => setIsModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#4f6ef7] hover:bg-blue-600 text-white text-[13px] font-medium transition-all shadow-sm cursor-pointer"
          >
            <Plus size={15} />
            <span>New Task</span>
          </button>

          {/* Backend Status Badge */}
          <div
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-medium border transition-colors ${
              backendOnline
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200/80'
                : 'bg-amber-50 text-amber-700 border-amber-200/80'
            }`}
            title={backendOnline ? 'FastAPI backend connected on :8000' : 'Backend offline. Running in deterministic demo mode.'}
          >
            <Server size={12} className={backendOnline ? 'text-emerald-500' : 'text-amber-500'} />
            <span>{backendOnline ? 'API Connected' : 'Demo Mode'}</span>
          </div>

          {/* Project Details */}
          <div className="flex items-center gap-2 bg-[#f8fafc] border border-gray-200/90 rounded-full px-3.5 py-1.5 shadow-xs">
            <span className="text-[13px] font-semibold text-gray-800 max-w-[200px] truncate">
              {projectName}
            </span>
            <div className="flex items-center gap-1.5 bg-blue-50 text-blue-700 border border-blue-200/80 rounded-full px-2 py-0.5">
              <span className={`w-2 h-2 rounded-full bg-blue-500 ${status === 'running' ? 'animate-pulse' : ''}`} />
              <span className="text-[11px] font-semibold capitalize">
                {status}
              </span>
            </div>
            <div className="flex items-center gap-1.5 text-gray-500 pl-1 border-l border-gray-200">
              <Clock size={13} className="text-gray-400" />
              <span className="text-[12px] font-mono font-medium text-gray-700 tracking-wider">
                {elapsedTime}
              </span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-1.5 ml-1">
            <button
              onClick={onPause}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[13px] font-medium transition-all shadow-xs cursor-pointer ${
                status === 'paused'
                  ? 'bg-amber-500 text-white border-amber-600 hover:bg-amber-600'
                  : 'bg-white text-gray-700 border-gray-300 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              {status === 'paused' ? (
                <>
                  <Play size={13} fill="currentColor" />
                  Resume
                </>
              ) : (
                <>
                  <Pause size={13} fill="currentColor" />
                  Pause
                </>
              )}
            </button>
            <button
              onClick={onStop}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 text-[13px] font-medium transition-all shadow-xs cursor-pointer"
            >
              <Square size={12} fill="currentColor" />
              Stop
            </button>

            {isLiveMode && (
              <button
                onClick={onSwitchToDemo}
                className="text-[11px] text-gray-500 hover:text-gray-800 underline px-1 cursor-pointer"
              >
                Reset Demo
              </button>
            )}
          </div>
        </div>

        {/* Right - controls & user */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setIsDark(!isDark)}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            title="Toggle theme"
          >
            {isDark ? <Moon size={17} /> : <Sun size={17} />}
          </button>
          <button
            onClick={toggleFullscreen}
            className="w-8 h-8 rounded-lg flex items-center justify-center text-gray-500 hover:text-gray-700 hover:bg-gray-100 transition-colors cursor-pointer"
            title="Fullscreen"
          >
            <Maximize2 size={16} />
          </button>
          <div
            className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#6366f1] to-[#8b5cf6] text-white flex items-center justify-center text-[13px] font-semibold shadow-xs cursor-pointer hover:opacity-90 transition-opacity ml-1"
            title="User Lomesh"
          >
            L
          </div>
        </div>
      </header>

      {/* New Project Prompt Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl shadow-xl border border-gray-200 max-w-lg w-full overflow-hidden">
            <div className="flex items-center justify-between px-5 py-4 border-b border-gray-100">
              <div className="flex items-center gap-2">
                <div className="w-7 h-7 rounded-lg bg-blue-50 text-[#4f6ef7] flex items-center justify-center">
                  <Sparkles size={16} />
                </div>
                <h3 className="text-[15px] font-bold text-gray-900">Launch Multi-Agent Workflow</h3>
              </div>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-7 h-7 rounded-lg flex items-center justify-center text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleLaunch} className="p-5 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-semibold text-gray-800">
                  Project Requirement
                </label>
                <p className="text-[12px] text-gray-500">
                  Describe the software you want your 5 agents (Requirements, Architecture, Developer, Testing, Review) to build:
                </p>
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  placeholder="e.g. Build a task management REST API with sqlite storage and automated pytest test suite"
                  rows={4}
                  className="w-full p-3 text-[13px] border border-gray-300 rounded-xl focus:outline-hidden focus:ring-2 focus:ring-[#4f6ef7]/20 focus:border-[#4f6ef7] transition-all resize-none font-sans text-gray-800 placeholder-gray-400"
                  required
                />
              </div>

              {/* Sample Prompts */}
              <div className="flex flex-col gap-1.5">
                <span className="text-[11px] font-medium text-gray-400 uppercase tracking-wider">
                  Quick Suggestions
                </span>
                <div className="flex flex-col gap-1">
                  {samplePrompts.map((sPrompt, i) => (
                    <button
                      key={i}
                      type="button"
                      onClick={() => setPrompt(sPrompt)}
                      className="text-left text-[12px] text-gray-600 hover:text-blue-600 hover:bg-blue-50/60 p-2 rounded-lg border border-gray-100 transition-colors truncate cursor-pointer"
                    >
                      💡 {sPrompt}
                    </button>
                  ))}
                </div>
              </div>

              {submitError && (
                <div className="p-3 bg-red-50 text-red-700 rounded-xl text-[12px] border border-red-200/60">
                  {submitError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-100 mt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-3.5 py-2 rounded-xl text-[13px] font-medium text-gray-600 hover:bg-gray-100 transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isStarting || !prompt.trim()}
                  className="flex items-center gap-2 px-4 py-2 rounded-xl bg-[#4f6ef7] hover:bg-blue-600 disabled:opacity-50 text-white text-[13px] font-semibold transition-all shadow-sm shadow-blue-500/20 cursor-pointer"
                >
                  {isStarting ? (
                    <>
                      <Loader2 size={14} className="animate-spin" />
                      <span>Starting Run...</span>
                    </>
                  ) : (
                    <>
                      <Sparkles size={14} />
                      <span>Start Workflow</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

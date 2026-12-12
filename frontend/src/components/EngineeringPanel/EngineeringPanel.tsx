import React, { useState } from 'react';
import {
  FolderOpen,
  MessageSquare,
  Activity,
  ScrollText,
  Eye,
  ExternalLink,
  Play,
  Square,
  LoaderCircle,
} from 'lucide-react';
import type { EngineeringTab, FileNode, ChatMessage, ActivityEvent, RunLogEntry, ProjectRuntime } from '../../types';
import { API_BASE_URL } from '../../services/backendApi';
import { ProjectFilesTab } from './ProjectFilesTab';
import { TeamChatTab } from './TeamChatTab';
import { ActivityTab } from './ActivityTab';
import { RunLogTab } from './RunLogTab';
import { FileViewer } from './FileViewer';

interface EngineeringPanelProps {
  activeTab: EngineeringTab;
  onTabChange: (tab: EngineeringTab) => void;
  fileTree: FileNode[];
  chatMessages: ChatMessage[];
  activityLog: ActivityEvent[];
  runLog: RunLogEntry[];
  onToggleFolder: (id: string) => void;
  projectId: string | null;
  previewAvailable: boolean;
  runtime?: ProjectRuntime;
  onRunProject?: () => Promise<void>;
  onStopProject?: () => Promise<void>;
  onSendTask?: (content: string) => Promise<void>;
  isSendingTask: boolean;
}

const tabs: { id: EngineeringTab; label: string; icon: React.ElementType }[] = [
  { id: 'files', label: 'Project Files', icon: FolderOpen },
  { id: 'chat', label: 'Team Chat', icon: MessageSquare },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'runlog', label: 'Run Log', icon: ScrollText },
  { id: 'preview', label: 'Output', icon: Eye },
];

export const EngineeringPanel: React.FC<EngineeringPanelProps> = ({
  activeTab,
  onTabChange,
  fileTree,
  chatMessages,
  activityLog,
  runLog,
  onToggleFolder,
  projectId,
  previewAvailable,
  runtime,
  onRunProject,
  onStopProject,
  onSendTask,
  isSendingTask,
}) => {
  const [viewingFile, setViewingFile] = useState<FileNode | null>(null);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [runtimeBusy, setRuntimeBusy] = useState(false);
  const isRunning = runtime?.status === 'starting' || runtime?.status === 'ready';

  const handleRuntimeAction = async (action?: () => Promise<void>) => {
    if (!action) return;
    setRuntimeBusy(true);
    setRuntimeError(null);
    try {
      await action();
    } catch (error) {
      setRuntimeError(error instanceof Error ? error.message : String(error));
    } finally {
      setRuntimeBusy(false);
    }
  };

  return (
    <aside className="w-[440px] xl:w-[480px] bg-white border-l border-gray-200/90 flex flex-col shrink-0 z-10 shadow-[-1px_0_3px_rgba(0,0,0,0.02)]">
      {/* Top Tab Bar matching screenshot */}
      <div className="flex border-b border-gray-200 bg-[#fafafa]">
        {tabs.map(({ id, label, icon: Icon }) => {
          const isActive = activeTab === id;
          return (
            <button
              key={id}
              onClick={() => {
                onTabChange(id);
                if (id !== 'files') setViewingFile(null);
              }}
              className={`
                flex-1 flex items-center justify-center gap-1.5 py-3 px-2 text-[12px] font-semibold transition-all relative border-b-2 cursor-pointer
                ${isActive
                  ? 'text-[#4f6ef7] border-[#4f6ef7] bg-white shadow-xs'
                  : 'text-gray-500 border-transparent hover:text-gray-800 hover:bg-gray-100/60'
                }
              `}
            >
              <Icon size={15} strokeWidth={isActive ? 2.3 : 1.8} />
              <span className="whitespace-nowrap">{label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Sub-column: Folder Tree always visible like in reference screenshot */}
        <div className="w-[180px] border-r border-gray-200/90 flex flex-col shrink-0 bg-[#fafbfc]">
          <ProjectFilesTab
            fileTree={fileTree}
            onToggleFolder={onToggleFolder}
            onSelectFile={(file) => setViewingFile(file)}
          />
        </div>

        {/* Right Sub-column: Active Tab Content or Code File Viewer */}
        <div className="flex-1 flex flex-col min-w-0 bg-white overflow-hidden">
          {viewingFile ? (
            <FileViewer
              file={viewingFile}
              projectId={projectId}
              onClose={() => setViewingFile(null)}
            />
          ) : (
            <>
              {activeTab === 'chat' && (
                <TeamChatTab
                  messages={chatMessages}
                  onSendMessage={onSendTask}
                  isSending={isSendingTask}
                />
              )}
              {activeTab === 'files' && (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-gray-400">
                  <FolderOpen size={40} className="text-gray-300 mb-2 stroke-[1.5]" />
                  <p className="text-[13px] font-medium text-gray-600">Select a file to inspect</p>
                  <p className="text-[11px] text-gray-400 mt-1 max-w-[200px]">
                    Click any file in the project tree to view its source code and artifacts.
                  </p>
                </div>
              )}
              {activeTab === 'activity' && <ActivityTab events={activityLog} />}
              {activeTab === 'runlog' && <RunLogTab entries={runLog} />}
              {activeTab === 'preview' && (
                <div className="flex min-h-0 flex-1 flex-col">
                  <div className="flex items-center justify-between border-b border-gray-200 px-3 py-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="text-[12px] font-semibold text-gray-800">Application Output</span>
                      <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        runtime?.status === 'ready' ? 'bg-emerald-50 text-emerald-700'
                          : runtime?.status === 'failed' ? 'bg-red-50 text-red-700'
                            : runtime?.status === 'starting' ? 'bg-amber-50 text-amber-700'
                              : 'bg-gray-100 text-gray-500'
                      }`}>
                        {runtime?.status || 'stopped'}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {onRunProject && (
                        <button
                          type="button"
                          disabled={runtimeBusy || isRunning || fileTree.length === 0}
                          onClick={() => void handleRuntimeAction(onRunProject)}
                          className="inline-flex items-center gap-1 rounded-md bg-emerald-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
                          title={fileTree.length === 0 ? "No project files were generated yet" : "Run generated project services on this computer"}
                        >
                          {runtimeBusy || runtime?.status === 'starting'
                            ? <LoaderCircle size={12} className="animate-spin" />
                            : <Play size={12} />}
                          Run
                        </button>
                      )}
                      {onStopProject && isRunning && (
                        <button
                          type="button"
                          disabled={runtimeBusy}
                          onClick={() => void handleRuntimeAction(onStopProject)}
                          className="inline-flex items-center gap-1 rounded-md border border-gray-300 px-2 py-1 text-[11px] font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                        >
                          <Square size={11} /> Stop
                        </button>
                      )}
                    </div>
                  </div>
                  {runtimeError && <p role="alert" className="border-b border-red-100 bg-red-50 px-3 py-2 text-[11px] text-red-700">{runtimeError}</p>}
                  {runtime?.message && runtime.status !== 'ready' && (
                    <p className="border-b border-gray-100 px-3 py-2 text-[11px] text-gray-600">{runtime.message}</p>
                  )}
                  {runtime?.logs && runtime.status === 'failed' && (
                    <pre className="max-h-32 overflow-auto whitespace-pre-wrap bg-slate-950 p-2 text-[10px] text-slate-100">{runtime.logs}</pre>
                  )}
                  {runtime?.services.some((service) => service.ready) ? (
                    <>
                      <div className="flex flex-wrap gap-2 border-b border-gray-100 px-3 py-2">
                        {runtime.services.filter((service) => service.ready).map((service) => {
                          const href = service.url.startsWith('/')
                            ? `${API_BASE_URL}${service.url}`
                            : service.url;
                          return (
                            <a
                              key={`${service.label}:${service.url}`}
                              href={href}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 rounded-md bg-blue-50 px-2 py-1 text-[11px] font-medium text-blue-700 hover:bg-blue-100"
                            >
                              Open {service.label} <ExternalLink size={11} />
                            </a>
                          );
                        })}
                      </div>
                      {runtime.services.some((service) => service.label === 'Application preview' && service.ready) ? (
                        <iframe
                          title="Generated application output"
                          src={`${API_BASE_URL}${runtime.services.find((service) => service.label === 'Application preview')?.url}`}
                          sandbox="allow-scripts allow-same-origin allow-forms allow-modals"
                          className="min-h-0 flex-1 border-0 bg-white"
                        />
                      ) : runtime.services.some((service) => service.label === 'Frontend' && service.ready) ? (
                        <iframe
                          title="Running generated application"
                          src={runtime.services.find((service) => service.label === 'Frontend')?.url}
                          className="min-h-0 flex-1 border-0 bg-white"
                        />
                      ) : (
                        <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                          <ExternalLink size={30} className="mb-2 text-gray-300" />
                          <p className="text-[13px] font-medium text-gray-700">Backend is running</p>
                          <p className="mt-1 text-[11px] text-gray-500">Open the backend URL above to view its API documentation.</p>
                        </div>
                      )}
                    </>
                  ) : runtime?.status === 'starting' ? (
                    <div className="flex flex-1 items-center justify-center gap-2 text-[12px] text-gray-500">
                      <LoaderCircle size={16} className="animate-spin" /> Starting project services...
                    </div>
                  ) : (
                    <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                      <Eye size={32} className="mb-2 text-gray-300" />
                      <p className="text-[13px] font-medium text-gray-700">Run your generated project</p>
                      <p className="mt-1 max-w-[230px] text-[11px] text-gray-500">
                        {fileTree.length === 0
                          ? 'No generated project files exist yet. Check Team Chat or Run Log for workflow details.'
                          : 'Start is manual. Supported projects launch local Vite/npm or FastAPI services, or open a static HTML preview. Generated code runs on your computer.'}
                      </p>
                      {projectId && previewAvailable && !onRunProject && (
                        <a
                          href={`${API_BASE_URL}/api/project/${encodeURIComponent(projectId)}/preview`}
                          target="_blank"
                          rel="noreferrer"
                          className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-blue-600"
                        >
                          Open static preview <ExternalLink size={12} />
                        </a>
                      )}
                      {runtime?.logs && (
                        <pre className="mt-4 max-h-32 w-full overflow-auto whitespace-pre-wrap rounded bg-slate-950 p-2 text-left text-[10px] text-slate-100">{runtime.logs}</pre>
                      )}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </aside>
  );
};

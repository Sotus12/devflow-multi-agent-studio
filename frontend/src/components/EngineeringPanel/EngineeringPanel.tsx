import React, { useState } from 'react';
import {
  FolderOpen,
  MessageSquare,
  Activity,
  ScrollText,
} from 'lucide-react';
import type { EngineeringTab, FileNode, ChatMessage, ActivityEvent, RunLogEntry } from '../../types';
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
}

const tabs: { id: EngineeringTab; label: string; icon: React.ElementType }[] = [
  { id: 'files', label: 'Project Files', icon: FolderOpen },
  { id: 'chat', label: 'Team Chat', icon: MessageSquare },
  { id: 'activity', label: 'Activity', icon: Activity },
  { id: 'runlog', label: 'Run Log', icon: ScrollText },
];

export const EngineeringPanel: React.FC<EngineeringPanelProps> = ({
  activeTab,
  onTabChange,
  fileTree,
  chatMessages,
  activityLog,
  runLog,
  onToggleFolder,
}) => {
  const [viewingFile, setViewingFile] = useState<FileNode | null>(null);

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
            <FileViewer file={viewingFile} onClose={() => setViewingFile(null)} />
          ) : (
            <>
              {activeTab === 'chat' && <TeamChatTab messages={chatMessages} />}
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
            </>
          )}
        </div>
      </div>
    </aside>
  );
};

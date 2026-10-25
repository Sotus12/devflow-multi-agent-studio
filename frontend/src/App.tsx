import { useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { TopNav } from './components/TopNav';
import { CustomVirtualOffice } from './components/VirtualOffice/CustomVirtualOffice';
import { EngineeringPanel } from './components/EngineeringPanel/EngineeringPanel';
import { AgentDock } from './components/AgentDock/AgentDock';
import { AgentModal } from './components/AgentModal';
import { useWorkflow } from './hooks/useWorkflow';
import type { SidebarItem } from './types';

function App() {
  const {
    state,
    activeTab,
    setActiveTab,
    selectedAgentId,
    selectAgent,
    pause,
    stop,
    toggleFolder,
    formatTime,
    getAgent,
    orchestrator,
    specialistAgents,
    backendOnline,
    isLiveMode,
    isStarting,
    startLiveProject,
    switchToDemo,
  } = useWorkflow();

  const [sidebarActive, setSidebarActive] = useState<SidebarItem>('workspace');
  const [inspectingAgentId, setInspectingAgentId] = useState<string | null>(null);

  const handleSelectAgent = (id: string) => {
    selectAgent(id);
    setInspectingAgentId(id);
  };

  const inspectedAgent = inspectingAgentId ? getAgent(inspectingAgentId) : null;

  return (
    <div className="flex flex-col h-screen bg-[#f1f5f9] font-sans overflow-hidden">
      {/* Top Navigation */}
      <TopNav
        projectName={state.projectName}
        status={state.status}
        elapsedTime={formatTime(state.elapsedTime)}
        backendOnline={backendOnline}
        isLiveMode={isLiveMode}
        isStarting={isStarting}
        onPause={pause}
        onStop={stop}
        onStartProject={startLiveProject}
        onSwitchToDemo={switchToDemo}
      />

      {/* Main Content Area */}
      <div className="flex flex-1 overflow-hidden min-h-0">
        {/* Left Sidebar */}
        <Sidebar active={sidebarActive} onSelect={setSidebarActive} />

        {/* Center - Custom Pixel-Art Virtual Office */}
        <main className="flex-1 p-3 overflow-hidden flex flex-col min-w-0">
          <CustomVirtualOffice
            orchestrator={orchestrator}
            agents={specialistAgents}
            selectedAgentId={selectedAgentId}
            onSelectAgent={handleSelectAgent}
            workflowStatus={state.status}
          />
        </main>

        {/* Right - Engineering Panel */}
        <EngineeringPanel
          activeTab={activeTab}
          onTabChange={setActiveTab}
          fileTree={state.fileTree}
          chatMessages={state.chatMessages}
          activityLog={state.activityLog}
          runLog={state.runLog}
          onToggleFolder={toggleFolder}
        />
      </div>

      {/* Bottom Agent Dock */}
      <AgentDock
        agents={specialistAgents}
        selectedAgentId={selectedAgentId}
        onSelectAgent={handleSelectAgent}
      />

      {/* Agent Detail Inspector Modal */}
      {inspectedAgent && (
        <AgentModal
          agent={inspectedAgent}
          onClose={() => setInspectingAgentId(null)}
          activities={state.activityLog}
          messages={state.chatMessages}
        />
      )}
    </div>
  );
}

export default App;

import { useState, useEffect, useCallback, useRef } from 'react';
import type { WorkflowState, EngineeringTab, Agent, SidebarItem } from '../types';
import { agents, initialWorkflowState } from '../data/mockData';
import {
  checkBackendHealth,
  createBackendProject,
  createFollowUpTask,
  fetchProjects,
  fetchProjectStatus,
  fetchProjectRuntime,
  mapBackendToWorkflowState,
  startProjectRuntime,
  stopProjectRuntime,
  type BackendProjectSummary,
} from '../services/backendApi';

const liveRoles = new Set(['orchestrator', 'planning', 'coding', 'testing', 'review']);

function emptyLiveState(projectName: string): WorkflowState {
  return {
    projectName,
    status: 'running',
    elapsedTime: 0,
    agents: [
      ...agents.filter((agent) => liveRoles.has(agent.role)),
      {
        id: 'architecture',
        name: 'Architecture Agent',
        role: 'architecture' as const,
        status: 'idle' as const,
        color: '#6366f1',
        currentTask: 'Designing the project structure',
        progress: 0,
        speechBubble: 'Waiting for requirements...',
        avatar: '🏗️',
      },
    ].map((agent) => ({
      ...agent,
      status: 'idle' as const,
      progress: 0,
      currentTask: 'Waiting for workflow updates',
      speechBubble: 'Waiting for work...',
    })),
    chatMessages: [],
    activityLog: [],
    fileTree: [],
    runLog: [],
  };
}

export function useWorkflow() {
  const [state, setState] = useState<WorkflowState>(initialWorkflowState);
  const [activeTab, setActiveTab] = useState<EngineeringTab>('chat');
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [backendOnline, setBackendOnline] = useState(false);
  const [llmConfigured, setLlmConfigured] = useState(false);
  const [llmProvider, setLlmProvider] = useState<string | null>(null);
  const [isLiveMode, setIsLiveMode] = useState(false);
  const [showDashboard, setShowDashboard] = useState(false);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [projects, setProjects] = useState<BackendProjectSummary[]>([]);
  const [isStarting, setIsStarting] = useState(false);
  const [isSendingTask, setIsSendingTask] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const runtimePollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const refreshProjects = useCallback(async () => {
    try {
      setProjects(await fetchProjects());
    } catch {
      if (backendOnline) console.warn('Unable to refresh recent projects.');
    }
  }, [backendOnline]);

  useEffect(() => {
    let mounted = true;
    const verifyHealth = async () => {
      const health = await checkBackendHealth();
      if (!mounted) return;
      setBackendOnline(health.online);
      setLlmConfigured(health.llmConfigured);
      setLlmProvider(health.provider);
      if (health.online) {
        try {
          const recentProjects = await fetchProjects();
          if (mounted) setProjects(recentProjects);
        } catch {
          console.warn('Unable to load recent projects.');
        }
      }
    };

    void verifyHealth();
    const healthInterval = setInterval(verifyHealth, 4000);
    return () => {
      mounted = false;
      clearInterval(healthInterval);
    };
  }, []);

  useEffect(() => {
    if (state.status === 'running') {
      timerRef.current = setInterval(() => {
        setState((prev) => ({ ...prev, elapsedTime: prev.elapsedTime + 1 }));
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [state.status]);

  useEffect(() => {
    if (!isLiveMode || !currentProjectId || state.status !== 'running') {
      if (pollRef.current) clearInterval(pollRef.current);
      return;
    }

    let active = true;
    const poll = async () => {
      try {
        const backendState = await fetchProjectStatus(currentProjectId);
        if (active) {
          setState((prev) => mapBackendToWorkflowState(backendState, prev));
        }
      } catch (err) {
        if (active) console.warn('Backend polling error:', err);
      }
    };

    void poll();
    pollRef.current = setInterval(() => void poll(), 1200);

    return () => {
      active = false;
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [isLiveMode, currentProjectId, state.status]);

  useEffect(() => {
    if (!isLiveMode || !currentProjectId) {
      if (runtimePollRef.current) clearInterval(runtimePollRef.current);
      return;
    }

    let active = true;
    const pollRuntime = async () => {
      try {
        const runtime = await fetchProjectRuntime(currentProjectId);
        if (active) setState((prev) => ({ ...prev, runtime }));
      } catch (err) {
        if (active) console.warn('Project runtime polling error:', err);
      }
    };

    void pollRuntime();
    runtimePollRef.current = setInterval(() => void pollRuntime(), 1500);
    return () => {
      active = false;
      if (runtimePollRef.current) clearInterval(runtimePollRef.current);
    };
  }, [isLiveMode, currentProjectId]);

  const startLiveProject = useCallback(async (userInput: string) => {
    setIsStarting(true);
    setErrorMessage(null);
    try {
      const result = await createBackendProject(userInput);
      setCurrentProjectId(result.project_id);
      setIsLiveMode(true);
      setShowDashboard(true);
      setActiveTab('chat');
      setState(emptyLiveState(userInput.slice(0, 48)));
      void refreshProjects();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setErrorMessage(message);
      throw err;
    } finally {
      setIsStarting(false);
    }
  }, [refreshProjects]);

  const openLiveProject = useCallback(async (projectId: string) => {
    setErrorMessage(null);
    try {
      const backendState = await fetchProjectStatus(projectId);
      setCurrentProjectId(projectId);
      setIsLiveMode(true);
      setShowDashboard(true);
      setActiveTab('chat');
      setState(mapBackendToWorkflowState(
        backendState,
        emptyLiveState(backendState.project_name || backendState.user_input.slice(0, 48))
      ));
    } catch (err: unknown) {
      setErrorMessage(err instanceof Error ? err.message : String(err));
    }
  }, []);

  const sendFollowUpTask = useCallback(async (userInput: string) => {
    if (!currentProjectId) throw new Error('Open a project before sending a task.');
    setIsSendingTask(true);
    setErrorMessage(null);
    try {
      await createFollowUpTask(currentProjectId, userInput);
      setState((prev) => ({ ...prev, status: 'running', elapsedTime: 0 }));
      void refreshProjects();
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setErrorMessage(message);
      throw err;
    } finally {
      setIsSendingTask(false);
    }
  }, [currentProjectId, refreshProjects]);

  const runProject = useCallback(async () => {
    if (!currentProjectId) throw new Error('Open a generated project before running it.');
    setErrorMessage(null);
    try {
      const runtime = await startProjectRuntime(currentProjectId);
      setState((prev) => ({ ...prev, runtime }));
      setActiveTab('preview');
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setErrorMessage(message);
      throw err;
    }
  }, [currentProjectId]);

  const stopProject = useCallback(async () => {
    if (!currentProjectId) return;
    try {
      const runtime = await stopProjectRuntime(currentProjectId);
      setState((prev) => ({ ...prev, runtime }));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setErrorMessage(message);
      throw err;
    }
  }, [currentProjectId]);

  const switchToDemo = useCallback(() => {
    setIsLiveMode(false);
    setCurrentProjectId(null);
    setShowDashboard(true);
    setState(initialWorkflowState);
  }, []);

  const backToProjects = useCallback(() => {
    setIsLiveMode(false);
    setCurrentProjectId(null);
    setShowDashboard(false);
    setErrorMessage(null);
  }, []);

  const selectSidebarItem = useCallback((item: SidebarItem) => {
    if (item === 'files') setActiveTab('files');
    else if (item === 'terminal') setActiveTab('runlog');
    else if (item === 'activity') setActiveTab('activity');
    else if (item === 'workspace') setActiveTab('chat');
  }, []);

  const selectAgent = useCallback((id: string | null) => {
    setSelectedAgentId(id);
  }, []);

  const toggleFolder = useCallback((folderId: string) => {
    setState((prev) => {
      const toggleInTree = (nodes: typeof prev.fileTree): typeof prev.fileTree =>
        nodes.map((node) => {
          if (node.id === folderId) return { ...node, isExpanded: !node.isExpanded };
          if (node.children) return { ...node, children: toggleInTree(node.children) };
          return node;
        });
      return { ...prev, fileTree: toggleInTree(prev.fileTree) };
    });
  }, []);

  const formatTime = useCallback((seconds: number): string => {
    const h = Math.floor(seconds / 3600).toString().padStart(2, '0');
    const m = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
  }, []);

  const getAgent = useCallback(
    (id: string): Agent | undefined => state.agents.find((agent) => agent.id === id),
    [state.agents]
  );
  const orchestrator = state.agents.find((agent) => agent.role === 'orchestrator')!;
  const specialistAgents = state.agents.filter((agent) => agent.role !== 'orchestrator');

  return {
    state,
    activeTab,
    setActiveTab,
    selectedAgentId,
    selectAgent,
    toggleFolder,
    formatTime,
    getAgent,
    orchestrator,
    specialistAgents,
    backendOnline,
    llmConfigured,
    llmProvider,
    isLiveMode,
    showDashboard,
    currentProjectId,
    projects,
    isStarting,
    isSendingTask,
    errorMessage,
    runProject,
    stopProject,
    startLiveProject,
    openLiveProject,
    sendFollowUpTask,
    switchToDemo,
    backToProjects,
    selectSidebarItem,
    refreshProjects,
  };
}

import { useState, useEffect, useCallback, useRef } from 'react';
import type { WorkflowState, EngineeringTab, Agent } from '../types';
import { initialWorkflowState } from '../data/mockData';
import {
  checkBackendHealth,
  createBackendProject,
  fetchProjectStatus,
  mapBackendToWorkflowState,
} from '../services/backendApi';

export function useWorkflow() {
  const [state, setState] = useState<WorkflowState>(initialWorkflowState);
  const [activeTab, setActiveTab] = useState<EngineeringTab>('chat');
  const [selectedAgentId, setSelectedAgentId] = useState<string | null>(null);
  const [backendOnline, setBackendOnline] = useState<boolean>(false);
  const [isLiveMode, setIsLiveMode] = useState<boolean>(false);
  const [currentProjectId, setCurrentProjectId] = useState<string | null>(null);
  const [isStarting, setIsStarting] = useState<boolean>(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    let mounted = true;
    const verifyHealth = async () => {
      const online = await checkBackendHealth();
      if (mounted) setBackendOnline(online);
    };

    verifyHealth();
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

    const poll = async () => {
      try {
        const backendState = await fetchProjectStatus(currentProjectId);
        setState((prev) => mapBackendToWorkflowState(backendState, prev));
      } catch (err) {
        console.warn('Backend polling error:', err);
      }
    };

    poll();
    pollRef.current = setInterval(poll, 1500);

    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [isLiveMode, currentProjectId, state.status]);

  const startLiveProject = useCallback(async (userInput: string) => {
    setIsStarting(true);
    setErrorMessage(null);
    try {
      const res = await createBackendProject(userInput);
      setCurrentProjectId(res.project_id);
      setIsLiveMode(true);
      setState((prev) => ({
        ...prev,
        projectName: userInput.slice(0, 32),
        status: 'running',
        elapsedTime: 0,
      }));
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(msg);
      throw err;
    } finally {
      setIsStarting(false);
    }
  }, []);

  const switchToDemo = useCallback(() => {
    setIsLiveMode(false);
    setCurrentProjectId(null);
    setState(initialWorkflowState);
  }, []);

  const pause = useCallback(() => {
    setState((prev) => ({ ...prev, status: prev.status === 'paused' ? 'running' : 'paused' }));
  }, []);

  const stop = useCallback(() => {
    setState((prev) => ({ ...prev, status: 'stopped' }));
  }, []);

  const selectAgent = useCallback((id: string | null) => {
    setSelectedAgentId(id);
  }, []);

  const toggleFolder = useCallback((folderId: string) => {
    setState((prev) => {
      const toggleInTree = (nodes: typeof prev.fileTree): typeof prev.fileTree =>
        nodes.map((node) => {
          if (node.id === folderId) {
            return { ...node, isExpanded: !node.isExpanded };
          }
          if (node.children) {
            return { ...node, children: toggleInTree(node.children) };
          }
          return node;
        });
      return { ...prev, fileTree: toggleInTree(prev.fileTree) };
    });
  }, []);

  const formatTime = useCallback((seconds: number): string => {
    const h = Math.floor(seconds / 3600)
      .toString()
      .padStart(2, '0');
    const m = Math.floor((seconds % 3600) / 60)
      .toString()
      .padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
  }, []);

  const getAgent = useCallback(
    (id: string): Agent | undefined => state.agents.find((a) => a.id === id),
    [state.agents]
  );

  const orchestrator = state.agents.find((a) => a.role === 'orchestrator')!;
  const specialistAgents = state.agents.filter((a) => a.role !== 'orchestrator');

  return {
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
    errorMessage,
    startLiveProject,
    switchToDemo,
  };
}

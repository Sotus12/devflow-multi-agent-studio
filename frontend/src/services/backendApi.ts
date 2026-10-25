import type { WorkflowState, Agent, ChatMessage, ActivityEvent, FileNode, RunLogEntry } from '../types';

export const API_BASE_URL = 'http://localhost:8000';

export interface BackendProjectState {
  project_id: string;
  user_input: string;
  requirements?: {
    title?: string;
    description?: string;
    user_stories?: string[];
    functional_requirements?: string[];
    non_functional_requirements?: string[];
  };
  architecture?: {
    tech_stack?: string;
    database?: string;
    api_design?: string;
    project_structure?: string[];
  };
  tasks?: Array<{
    id: number | string;
    task: string;
    status: string;
  }>;
  project_path?: string;
  generated_files?: string[];
  test_results?: {
    passed?: boolean;
    summary?: string;
    stdout?: string;
    failed_tests?: string[];
    exit_code?: number;
  };
  review_results?: {
    summary?: string;
    score?: number;
    issues?: Array<{
      file?: string;
      line?: number;
      severity?: string;
      message?: string;
    }>;
  };
  retry_count?: number;
  max_retries?: number;
  status: string;
  logs?: Array<{
    agent: string;
    message: string;
  }>;
  error_message?: string | null;
}

export async function checkBackendHealth(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 2000);
    const res = await fetch(`${API_BASE_URL}/`, { signal: controller.signal });
    clearTimeout(timeout);
    return res.ok;
  } catch {
    return false;
  }
}

export async function createBackendProject(
  userInput: string,
  maxRetries = 3
): Promise<{ project_id: string; status: string; message: string }> {
  const res = await fetch(`${API_BASE_URL}/api/project/create`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ user_input: userInput, max_retries: maxRetries }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Failed to create project: ${errText || res.statusText}`);
  }
  return res.json();
}

export async function fetchProjectStatus(projectId: string): Promise<BackendProjectState> {
  const res = await fetch(`${API_BASE_URL}/api/project/${encodeURIComponent(projectId)}/status`);
  if (!res.ok) {
    throw new Error(`Failed to fetch project status: ${res.statusText}`);
  }
  return res.json();
}

export function mapBackendToWorkflowState(
  backend: BackendProjectState,
  prevState: WorkflowState
): WorkflowState {
  const rawStatus = (backend.status || '').toUpperCase();

  let workflowStatus: WorkflowState['status'] = 'running';
  if (rawStatus === 'COMPLETED') {
    workflowStatus = 'completed';
  } else if (rawStatus === 'FAILED') {
    workflowStatus = 'stopped';
  }

  const updatedAgents: Agent[] = prevState.agents.map((agent) => {
    if (agent.role === 'orchestrator') {
      const isDone = workflowStatus === 'completed';
      return {
        ...agent,
        status: isDone ? 'completed' : 'working',
        progress: isDone ? 100 : 80,
        currentTask: isDone
          ? 'Workflow completed successfully'
          : `Coordinating: ${rawStatus.replace(/_/g, ' ')}`,
        speechBubble: isDone
          ? 'All agents finished tasks!'
          : `Phase: ${rawStatus.replace(/_/g, ' ')}`,
      };
    }

    if (agent.role === 'planning') {
      const isDone = [
        'REQUIREMENTS_COMPLETED',
        'ARCHITECTURE_COMPLETED',
        'DEVELOPER_COMPLETED',
        'TESTING_COMPLETED',
        'COMPLETED',
      ].includes(rawStatus);
      const isCurrent = rawStatus === 'INITIALIZED';
      const taskCount = backend.tasks?.length || 0;
      return {
        ...agent,
        status: isDone ? 'completed' : isCurrent ? 'working' : 'idle',
        progress: isDone ? 100 : isCurrent ? 50 : 0,
        currentTask: isDone
          ? `Defined ${taskCount} tasks`
          : isCurrent
          ? 'Analyzing requirements...'
          : 'Waiting for handoff',
        speechBubble: isDone
          ? `Plan ready: ${taskCount} tasks`
          : isCurrent
          ? 'Drafting requirements...'
          : 'Standing by',
      };
    }

    if (agent.role === 'coding') {
      const isDone = ['DEVELOPER_COMPLETED', 'TESTING_COMPLETED', 'COMPLETED'].includes(rawStatus);
      const isCurrent = ['REQUIREMENTS_COMPLETED', 'ARCHITECTURE_COMPLETED'].includes(rawStatus);
      const fileCount = backend.generated_files?.length || 0;
      return {
        ...agent,
        status: isDone ? 'completed' : isCurrent ? 'working' : 'idle',
        progress: isDone ? 100 : isCurrent ? 60 : 0,
        currentTask: isDone
          ? `Created ${fileCount} files`
          : isCurrent
          ? 'Writing code & architecture'
          : 'Waiting for requirements',
        speechBubble: isDone
          ? `Files generated (${fileCount})`
          : isCurrent
          ? 'Coding components...'
          : 'Standing by',
      };
    }

    if (agent.role === 'testing') {
      const isDone = ['TESTING_COMPLETED', 'COMPLETED'].includes(rawStatus);
      const isCurrent = rawStatus === 'DEVELOPER_COMPLETED';
      const passed = backend.test_results?.passed ?? true;
      return {
        ...agent,
        status: isDone ? (passed ? 'completed' : 'failed') : isCurrent ? 'working' : 'idle',
        progress: isDone ? 100 : isCurrent ? 50 : 0,
        currentTask: isDone
          ? (passed ? 'All test suites passed' : 'Test failures detected')
          : isCurrent
          ? 'Running pytest suites...'
          : 'Waiting for code',
        speechBubble: isDone
          ? (passed ? 'Tests passed!' : 'Tests failed, retrying')
          : isCurrent
          ? 'Executing tests...'
          : 'Standing by',
      };
    }

    if (agent.role === 'review') {
      const isDone = rawStatus === 'COMPLETED';
      const isCurrent = rawStatus === 'TESTING_COMPLETED';
      const score = backend.review_results?.score ?? 9;
      return {
        ...agent,
        status: isDone ? 'completed' : isCurrent ? 'working' : 'idle',
        progress: isDone ? 100 : isCurrent ? 70 : 0,
        currentTask: isDone
          ? `Review complete (Score: ${score}/10)`
          : isCurrent
          ? 'Auditing code quality & AST...'
          : 'Waiting for test pass',
        speechBubble: isDone
          ? `Review score: ${score}/10`
          : isCurrent
          ? 'Inspecting code...'
          : 'Standing by',
      };
    }

    return agent;
  });

  let fileTree: FileNode[] = prevState.fileTree;
  if (backend.generated_files && backend.generated_files.length > 0) {
    const fileNodes: FileNode[] = backend.generated_files.map((fp, idx) => {
      const fileName = fp.replace(/\\/g, '/').split('/').pop() || fp;
      const ext = fileName.split('.').pop() || 'py';
      return {
        id: `gen-file-${idx}`,
        name: fileName,
        type: 'file',
        language: ext === 'py' ? 'python' : ext === 'json' ? 'json' : 'text',
        content: `# File generated by Developer Agent\n# Path: ${fp}`,
      };
    });

    fileTree = [
      {
        id: 'root-gen-folder',
        name: backend.project_path
          ? backend.project_path.replace(/\\/g, '/').split('/').pop() || 'project'
          : 'generated_project',
        type: 'folder',
        isExpanded: true,
        children: fileNodes,
      },
    ];
  }

  const runLog: RunLogEntry[] = [];
  if (backend.logs && backend.logs.length > 0) {
    backend.logs.forEach((logItem, idx) => {
      runLog.push({
        id: `log-${idx}`,
        type: logItem.message.toLowerCase().includes('error') ? 'error' : 'success',
        message: `[${logItem.agent}] ${logItem.message}`,
        timestamp: new Date().toLocaleTimeString(),
      });
    });
  }

  if (backend.test_results) {
    runLog.push({
      id: 'test-summary',
      type: backend.test_results.passed ? 'success' : 'error',
      message: `Test Runner: ${backend.test_results.summary || 'Pytest execution finished.'}`,
      timestamp: new Date().toLocaleTimeString(),
      details: backend.test_results.stdout,
      passed: backend.test_results.passed ? 1 : 0,
      failed: backend.test_results.passed ? 0 : 1,
      total: 1,
    });
  }

  const chatMessages: ChatMessage[] = [];
  if (backend.logs && backend.logs.length > 0) {
    backend.logs.forEach((logItem, idx) => {
      const name = logItem.agent.toLowerCase();
      const agentRole = name.includes('requirement') || name.includes('architect')
        ? 'planning'
        : name.includes('developer')
        ? 'coding'
        : name.includes('test')
        ? 'testing'
        : name.includes('review')
        ? 'review'
        : 'orchestrator';

      chatMessages.push({
        id: `chat-${idx}`,
        agentId: agentRole,
        agentName: logItem.agent,
        agentRole,
        content: logItem.message,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        emoji:
          agentRole === 'planning'
            ? '📋'
            : agentRole === 'coding'
            ? '💻'
            : agentRole === 'testing'
            ? '🧪'
            : agentRole === 'review'
            ? '🔍'
            : '🎯',
      });
    });
  }

  const activityLog: ActivityEvent[] = [];
  if (backend.logs && backend.logs.length > 0) {
    backend.logs.forEach((logItem, idx) => {
      const name = logItem.agent.toLowerCase();
      const agentRole = name.includes('developer')
        ? 'coding'
        : name.includes('test')
        ? 'testing'
        : name.includes('review')
        ? 'review'
        : 'planning';

      activityLog.push({
        id: `act-${idx}`,
        agentId: agentRole,
        agentName: logItem.agent,
        agentRole,
        action: logItem.message,
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        type: logItem.message.toLowerCase().includes('test')
          ? 'test'
          : logItem.message.toLowerCase().includes('review')
          ? 'review'
          : 'task',
      });
    });
  }

  return {
    ...prevState,
    projectName:
      backend.requirements?.title ||
      (backend.user_input ? backend.user_input.slice(0, 32) : prevState.projectName),
    status: workflowStatus,
    agents: updatedAgents,
    fileTree: fileTree.length > 0 ? fileTree : prevState.fileTree,
    runLog: runLog.length > 0 ? runLog : prevState.runLog,
    chatMessages: chatMessages.length > 0 ? chatMessages : prevState.chatMessages,
    activityLog: activityLog.length > 0 ? activityLog : prevState.activityLog,
  };
}

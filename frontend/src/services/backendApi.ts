import type { WorkflowState, Agent, ChatMessage, ActivityEvent, FileNode, RunLogEntry, ProjectRuntime } from '../types';

export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000';

export interface BackendProjectSummary {
  project_id: string;
  project_name: string;
  status: string;
  user_input: string;
  updated_at?: string;
  generated_file_count: number;
}

export interface BackendProjectState {
  project_id: string;
  project_name?: string;
  user_input: string;
  current_task?: string;
  requirements?: {
    title?: string;
    description?: string;
    user_stories?: string[];
    functional_requirements?: string[];
    non_functional_requirements?: string[];
  };
  architecture?: {
    stack?: Record<string, string>;
    tech_stack?: string;
    database?: string;
    apis?: Array<{ method?: string; path?: string; summary?: string }>;
    structure?: string[];
    project_structure?: string[];
  };
  tasks?: Array<{
    id: number | string;
    task: string;
    status: string;
  }>;
  generated_files?: string[];
  preview_available?: boolean;
  runtime?: ProjectRuntime;
  test_results?: {
    passed?: boolean;
    command_passed?: boolean;
    kind?: 'test' | 'build';
    summary?: string;
    stdout?: string;
    stderr?: string;
    failed_tests?: string[];
    exit_code?: number;
  };
  review_results?: {
    summary?: string;
    score?: number;
    status?: string;
    issues?: Array<{
      file?: string;
      line?: number;
      severity?: string;
      message?: string;
      recommendation?: string;
    }>;
  };
  retry_count?: number;
  max_retries?: number;
  status: string;
  degraded?: boolean;
  development_failed?: boolean;
  logs?: Array<{
    agent: string;
    message: string;
    timestamp?: string;
  }>;
  error_message?: string | null;
}

interface CreateProjectResponse {
  project_id: string;
  status: string;
  message: string;
}

async function checkedJson<T>(res: Response, action: string): Promise<T> {
  if (!res.ok) {
    const body = await res.text();
    throw new Error(`${action}: ${body || res.statusText}`);
  }
  return res.json() as Promise<T>;
}

export async function checkBackendHealth(): Promise<{
  online: boolean;
  llmConfigured: boolean;
  provider: string | null;
}> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 2000);
  try {
    const res = await fetch(`${API_BASE_URL}/`, { signal: controller.signal });
    if (!res.ok) return { online: false, llmConfigured: false, provider: null };
    const result = await res.json() as {
      llm_configured?: boolean;
      llm_provider?: string | null;
    };
    return {
      online: true,
      llmConfigured: result.llm_configured ?? false,
      provider: result.llm_provider ?? null,
    };
  } catch {
    return { online: false, llmConfigured: false, provider: null };
  } finally {
    clearTimeout(timeout);
  }
}

export async function fetchProjects(): Promise<BackendProjectSummary[]> {
  return checkedJson(
    await fetch(`${API_BASE_URL}/api/projects`),
    'Failed to load recent projects'
  );
}

export async function createBackendProject(
  userInput: string,
  maxRetries = 2
): Promise<CreateProjectResponse> {
  return checkedJson(
    await fetch(`${API_BASE_URL}/api/project/create`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_input: userInput, max_retries: maxRetries }),
    }),
    'Failed to create project'
  );
}

export async function createFollowUpTask(
  projectId: string,
  userInput: string
): Promise<CreateProjectResponse> {
  return checkedJson(
    await fetch(`${API_BASE_URL}/api/project/${encodeURIComponent(projectId)}/task`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_input: userInput }),
    }),
    'Failed to start follow-up task'
  );
}

export async function fetchProjectStatus(projectId: string): Promise<BackendProjectState> {
  return checkedJson(
    await fetch(`${API_BASE_URL}/api/project/${encodeURIComponent(projectId)}/status`),
    'Failed to fetch project status'
  );
}

export async function fetchProjectRuntime(projectId: string): Promise<ProjectRuntime> {
  return checkedJson(
    await fetch(`${API_BASE_URL}/api/project/${encodeURIComponent(projectId)}/run`),
    'Failed to fetch project runtime'
  );
}

export async function startProjectRuntime(projectId: string): Promise<ProjectRuntime> {
  return checkedJson(
    await fetch(`${API_BASE_URL}/api/project/${encodeURIComponent(projectId)}/run`, { method: 'POST' }),
    'Failed to run generated project'
  );
}

export async function stopProjectRuntime(projectId: string): Promise<ProjectRuntime> {
  return checkedJson(
    await fetch(`${API_BASE_URL}/api/project/${encodeURIComponent(projectId)}/stop`, { method: 'POST' }),
    'Failed to stop generated project'
  );
}

export async function fetchProjectFile(projectId: string, path: string): Promise<string> {
  const url = new URL(`${API_BASE_URL}/api/project/${encodeURIComponent(projectId)}/file`);
  url.searchParams.set('path', path);
  const result = await checkedJson<{ content: string }>(
    await fetch(url),
    'Failed to fetch project file'
  );
  return result.content;
}

function buildFileTree(paths: string[], projectName: string): FileNode[] {
  const root: FileNode = {
    id: 'root-generated-project',
    name: projectName,
    type: 'folder',
    isExpanded: true,
    children: [],
  };

  for (const rawPath of paths) {
    const path = rawPath.replace(/\\/g, '/').replace(/^\/+/, '');
    const segments = path.split('/').filter(Boolean);
    let parent = root;
    let currentPath = '';
    segments.forEach((segment, index) => {
      currentPath = currentPath ? `${currentPath}/${segment}` : segment;
      const isFile = index === segments.length - 1;
      let node = parent.children?.find((child) => child.name === segment);
      if (!node) {
        const extension = segment.includes('.') ? segment.split('.').pop() || '' : '';
        node = {
          id: `${isFile ? 'file' : 'folder'}:${currentPath}`,
          name: segment,
          type: isFile ? 'file' : 'folder',
          path: isFile ? path : undefined,
          language: isFile ? extension : undefined,
          isExpanded: !isFile,
          children: isFile ? undefined : [],
        };
        parent.children ??= [];
        parent.children.push(node);
      }
      parent = node;
    });
  }

  return paths.length ? [root] : [];
}

const workflowRoles = ['orchestrator', 'planning', 'architecture', 'coding', 'testing', 'review'];

function currentRole(status: string): string | null {
  if (status.startsWith('REQUIREMENT')) return 'planning';
  if (status.startsWith('ARCHITECTURE')) return 'architecture';
  if (status.startsWith('DEVELOPER') || status.startsWith('DEVELOPMENT')) return 'coding';
  if (status.startsWith('TESTING')) return 'testing';
  if (status.startsWith('REVIEW')) return 'review';
  return status === 'INITIALIZED' ? 'planning' : null;
}

export function mapBackendToWorkflowState(
  backend: BackendProjectState,
  prevState: WorkflowState
): WorkflowState {
  const rawStatus = (backend.status || '').toUpperCase();
  const isCompleted = rawStatus === 'COMPLETED';
  const isFailed = rawStatus === 'FAILED' || rawStatus === 'COMPLETED_WITH_ERRORS';
  const terminal = isCompleted || isFailed;
  const workflowStatus: WorkflowState['status'] = isCompleted
    ? 'completed'
    : isFailed
      ? 'stopped'
      : 'running';
  const activeRole = currentRole(rawStatus);
  const allowedRoles = new Set(workflowRoles);

  const updatedAgents: Agent[] = prevState.agents
    .filter((agent) => allowedRoles.has(agent.role))
    .map((agent) => {
      if (agent.role === 'orchestrator') {
        return {
          ...agent,
          status: terminal ? (isCompleted ? 'completed' : 'failed') : 'working',
          progress: terminal ? 100 : 20,
          currentTask: terminal ? 'Workflow finished' : `Coordinating ${rawStatus.replace(/_/g, ' ').toLowerCase()}`,
          speechBubble: terminal ? 'Workflow finished.' : 'Coordinating the agent team...',
        };
      }

      const isCurrent = agent.role === activeRole && !terminal;
      const phaseOrder: Record<string, number> = {
        REQUIREMENT_RUNNING: 0,
        REQUIREMENTS_COMPLETED: 1,
        ARCHITECTURE_RUNNING: 2,
        ARCHITECTURE_COMPLETED: 3,
        DEVELOPER_RUNNING: 4,
        DEVELOPMENT_COMPLETED: 5,
        TESTING_RUNNING: 6,
        TESTING_COMPLETED: 7,
        REVIEW_RUNNING: 8,
        REVIEW_COMPLETED: 9,
      };
      const completedAt: Partial<Record<Agent['role'], number>> = {
        planning: 1,
        architecture: 3,
        coding: 5,
        testing: 7,
        review: 9,
      };
      const isDone = terminal || (
        phaseOrder[rawStatus] !== undefined &&
        phaseOrder[rawStatus] >= (completedAt[agent.role] ?? Number.POSITIVE_INFINITY)
      );
      const roleLogText = (backend.logs || [])
        .filter((log) => {
          const name = (log.agent || '').toLowerCase();
          if (agent.role === 'planning') return name.includes('planning') || name.includes('requirement');
          if (agent.role === 'architecture') return name.includes('architect');
          if (agent.role === 'coding') return name.includes('coding') || name.includes('developer');
          return false;
        })
        .map((log) => (log.message || '').toLowerCase());
      const latestRoleFailed = roleLogText.length > 0 && roleLogText[roleLogText.length - 1].includes('failed');

      const failed = (
        agent.role === 'planning' && !isCurrent && (latestRoleFailed || (terminal && (backend.tasks?.length ?? 0) === 0))
      ) || (
        agent.role === 'architecture' && !isCurrent && (latestRoleFailed || (terminal && !(backend.architecture?.structure?.length)))
      ) || (
        agent.role === 'coding' && !isCurrent && (latestRoleFailed || Boolean(backend.development_failed))
      ) || (
        agent.role === 'testing' &&
        backend.test_results?.passed === false &&
        !isCurrent
      ) || (
          agent.role === 'review' &&
          terminal &&
          (backend.review_results?.status === 'NEEDS_WORK' || Boolean(backend.error_message))
        );
      const fileCount = backend.generated_files?.length ?? 0;
      const taskCount = backend.tasks?.length ?? 0;
      const description = {
        planning: isDone ? `Defined ${taskCount} tasks` : 'Analyzing project requirements',
        architecture: isDone ? 'Designed project structure' : 'Choosing stack and designing architecture',
        coding: isDone ? `Generated ${fileCount} project files` : 'Implementing project files',
        testing: isDone
          ? backend.test_results?.summary || 'Tests completed'
          : 'Running project tests',
        review: isDone
          ? backend.review_results?.summary || 'Review completed'
          : 'Reviewing generated code',
      }[agent.role as 'planning' | 'architecture' | 'coding' | 'testing' | 'review'];

      return {
        ...agent,
        status: failed ? 'failed' : isCurrent ? 'working' : isDone ? 'completed' : 'idle',
        progress: isCurrent ? 55 : isDone ? 100 : 0,
        currentTask: description,
        speechBubble: isCurrent ? `${description}...` : isDone ? 'Task complete.' : 'Waiting for handoff.',
      };
    });

  const projectName = backend.project_name || backend.requirements?.title || prevState.projectName;
  const fileTree = buildFileTree(backend.generated_files || [], projectName);
  const logs = backend.logs || [];
  const runLog: RunLogEntry[] = logs.map((log, idx) => {
    const lower = log.message.toLowerCase();
    return {
      id: `log-${idx}-${log.timestamp || ''}`,
      type: lower.includes('error') || lower.includes('failed')
        ? 'error'
        : lower.includes('build')
          ? 'build'
          : lower.includes('test')
            ? 'test'
            : 'success',
      message: `[${log.agent}] ${log.message}`,
      timestamp: log.timestamp || '',
    };
  });
  if (backend.test_results) {
    const validationPassed = backend.test_results.kind === 'build'
      ? backend.test_results.command_passed ?? backend.test_results.passed
      : backend.test_results.passed;
    runLog.push({
      id: 'test-summary',
      type: validationPassed ? (backend.test_results.kind === 'build' ? 'build' : 'test') : 'error',
      message: `${backend.test_results.kind === 'build' ? 'Build' : 'Testing Agent'}: ${backend.test_results.summary || 'Validation finished.'}`,
      timestamp: '',
      details: [backend.test_results.stdout, backend.test_results.stderr].filter(Boolean).join('\n'),
    });
  }

  const chatMessages: ChatMessage[] = logs.map((log, idx) => {
    const name = log.agent.toLowerCase();
    const agentRole = name.includes('manager')
      ? 'orchestrator'
      : name.includes('requirement') || name.includes('planning')
        ? 'planning'
        : name.includes('architect')
          ? 'architecture'
          : name.includes('developer') || name.includes('coding')
            ? 'coding'
            : name.includes('test')
              ? 'testing'
              : name.includes('review')
                ? 'review'
                : 'orchestrator';
    return {
      id: `chat-${idx}`,
      agentId: name.includes('manager') ? 'user' : agentRole,
      agentName: log.agent,
      agentRole,
      content: log.message,
      timestamp: log.timestamp
        ? new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })
        : '',
      emoji: agentRole === 'planning'
        ? '📋'
        : agentRole === 'coding'
          ? '💻'
          : agentRole === 'testing'
            ? '🧪'
            : agentRole === 'review'
              ? '🔍'
              : '🎯',
    };
  });

  const activityLog: ActivityEvent[] = logs.map((log, idx) => {
    const name = log.agent.toLowerCase();
    const agentRole = name.includes('developer') || name.includes('coding')
      ? 'coding'
      : name.includes('test')
        ? 'testing'
        : name.includes('review')
          ? 'review'
          : name.includes('architect')
            ? 'architecture'
            : name.includes('orchestrator') || name.includes('manager')
              ? 'orchestrator'
              : 'planning';
    const message = log.message.toLowerCase();
    return {
      id: `activity-${idx}`,
      agentId: agentRole,
      agentName: log.agent,
      agentRole,
      action: log.message,
      timestamp: log.timestamp
        ? new Date(log.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })
        : '',
      type: message.includes('error') || message.includes('failed')
        ? 'error'
        : message.includes('test')
          ? 'test'
          : message.includes('review')
            ? 'review'
            : 'task',
    };
  });

  return {
    ...prevState,
    projectName,
    previewAvailable: backend.preview_available ?? false,
    runtime: backend.runtime ?? prevState.runtime,
    status: workflowStatus,
    agents: updatedAgents,
    fileTree: fileTree.length ? fileTree : [],
    runLog,
    chatMessages,
    activityLog,
  };
}

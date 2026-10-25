/* ── Agent & workflow types ─────────────────────────────────── */

export type AgentStatus = 'working' | 'idle' | 'blocked' | 'completed' | 'failed';

export type AgentRole =
  | 'planning'
  | 'coding'
  | 'review'
  | 'testing'
  | 'debugging'
  | 'docs'
  | 'orchestrator';

export interface Agent {
  id: string;
  name: string;
  role: AgentRole;
  status: AgentStatus;
  color: string;
  currentTask: string;
  progress: number;
  speechBubble: string;
  avatar: string; // emoji placeholder for pixel art
}

export interface ChatMessage {
  id: string;
  agentId: string;
  agentName: string;
  agentRole: AgentRole;
  content: string;
  timestamp: string;
  emoji: string;
}

export interface ActivityEvent {
  id: string;
  agentId: string;
  agentName: string;
  agentRole: AgentRole;
  action: string;
  timestamp: string;
  type: 'task' | 'handoff' | 'review' | 'test' | 'error' | 'info';
}

export interface FileNode {
  id: string;
  name: string;
  type: 'file' | 'folder';
  children?: FileNode[];
  language?: string;
  content?: string;
  isExpanded?: boolean;
}

export interface RunLogEntry {
  id: string;
  type: 'test' | 'build' | 'lint' | 'error' | 'success';
  message: string;
  timestamp: string;
  details?: string;
  passed?: number;
  failed?: number;
  total?: number;
}

export interface WorkflowState {
  projectName: string;
  status: 'running' | 'paused' | 'stopped' | 'completed';
  elapsedTime: number; // seconds
  agents: Agent[];
  chatMessages: ChatMessage[];
  activityLog: ActivityEvent[];
  fileTree: FileNode[];
  runLog: RunLogEntry[];
}

export type EngineeringTab = 'files' | 'chat' | 'activity' | 'runlog';
export type SidebarItem = 'workspace' | 'files' | 'terminal' | 'preview' | 'settings';

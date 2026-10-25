import type {
  Agent,
  ChatMessage,
  ActivityEvent,
  FileNode,
  RunLogEntry,
  WorkflowState,
} from '../types';

/* ── Agents ───────────────────────────────────────────────────── */

export const agents: Agent[] = [
  {
    id: 'orchestrator',
    name: 'Orchestrator',
    role: 'orchestrator',
    status: 'working',
    color: '#d97706',
    currentTask: 'Coordinating all agents',
    progress: 100,
    speechBubble: 'Monitoring progress…\nAll agents are working…',
    avatar: '🎯',
  },
  {
    id: 'planning',
    name: 'Planning Agent',
    role: 'planning',
    status: 'working',
    color: '#3b82f6',
    currentTask: 'Requirements and task breakdown',
    progress: 70,
    speechBubble: 'Breaking requirements\ninto tasks…',
    avatar: '📋',
  },
  {
    id: 'coding',
    name: 'Coding Agent',
    role: 'coding',
    status: 'working',
    color: '#10b981',
    currentTask: 'Generating application components',
    progress: 55,
    speechBubble: 'Generating\ncomponents…',
    avatar: '💻',
  },
  {
    id: 'review',
    name: 'Code Review Agent',
    role: 'review',
    status: 'working',
    color: '#8b5cf6',
    currentTask: 'Reviewing generated code',
    progress: 40,
    speechBubble: 'Reviewing generated\ncode…',
    avatar: '🔍',
  },
  {
    id: 'testing',
    name: 'Testing Agent',
    role: 'testing',
    status: 'working',
    color: '#f59e0b',
    currentTask: 'Running test cases',
    progress: 60,
    speechBubble: 'Running test cases…\n12/14 passed',
    avatar: '🧪',
  },
  {
    id: 'debugging',
    name: 'Debugging Agent',
    role: 'debugging',
    status: 'working',
    color: '#ef4444',
    currentTask: 'Fixing issues found in tests',
    progress: 35,
    speechBubble: 'Investigating\nfailed test…',
    avatar: '🐛',
  },
  {
    id: 'docs',
    name: 'Documentation Agent',
    role: 'docs',
    status: 'working',
    color: '#14b8a6',
    currentTask: 'Generating documentation',
    progress: 50,
    speechBubble: 'Updating\nREADME.md…',
    avatar: '📝',
  },
];

/* ── Chat messages ────────────────────────────────────────────── */

export const chatMessages: ChatMessage[] = [
  {
    id: 'c1',
    agentId: 'planning',
    agentName: 'Planning Agent',
    agentRole: 'planning',
    content: 'I have created the task breakdown. Sending it to Coding Agent. 📋',
    timestamp: '10:12 AM',
    emoji: '📋',
  },
  {
    id: 'c2',
    agentId: 'coding',
    agentName: 'Coding Agent',
    agentRole: 'coding',
    content: 'Working on the main components and API integration. ⚙️',
    timestamp: '10:13 AM',
    emoji: '⚙️',
  },
  {
    id: 'c3',
    agentId: 'review',
    agentName: 'Code Review Agent',
    agentRole: 'review',
    content: 'Received the code. Starting review for quality and best practices. 🔍',
    timestamp: '10:14 AM',
    emoji: '🔍',
  },
  {
    id: 'c4',
    agentId: 'testing',
    agentName: 'Testing Agent',
    agentRole: 'testing',
    content: 'Running unit tests on the new components. 🧪',
    timestamp: '10:15 AM',
    emoji: '🧪',
  },
  {
    id: 'c5',
    agentId: 'debugging',
    agentName: 'Debugging Agent',
    agentRole: 'debugging',
    content: 'Checking the failed test cases related to API response. 🐞',
    timestamp: '10:15 AM',
    emoji: '🐞',
  },
  {
    id: 'c6',
    agentId: 'docs',
    agentName: 'Documentation Agent',
    agentRole: 'docs',
    content: 'Updating the README with setup instructions. 📄',
    timestamp: '10:16 AM',
    emoji: '📄',
  },
];

/* ── Activity log ─────────────────────────────────────────────── */

export const activityLog: ActivityEvent[] = [
  {
    id: 'a1',
    agentId: 'orchestrator',
    agentName: 'Orchestrator',
    agentRole: 'orchestrator',
    action: 'Workflow started — Weather Forecast App',
    timestamp: '10:10 AM',
    type: 'info',
  },
  {
    id: 'a2',
    agentId: 'planning',
    agentName: 'Planning Agent',
    agentRole: 'planning',
    action: 'Created task breakdown with 8 subtasks',
    timestamp: '10:12 AM',
    type: 'task',
  },
  {
    id: 'a3',
    agentId: 'planning',
    agentName: 'Planning Agent',
    agentRole: 'planning',
    action: 'Handed off tasks to Coding Agent',
    timestamp: '10:12 AM',
    type: 'handoff',
  },
  {
    id: 'a4',
    agentId: 'coding',
    agentName: 'Coding Agent',
    agentRole: 'coding',
    action: 'Generated WeatherCard.tsx component',
    timestamp: '10:13 AM',
    type: 'task',
  },
  {
    id: 'a5',
    agentId: 'coding',
    agentName: 'Coding Agent',
    agentRole: 'coding',
    action: 'Generated SearchBar.tsx component',
    timestamp: '10:13 AM',
    type: 'task',
  },
  {
    id: 'a6',
    agentId: 'review',
    agentName: 'Code Review Agent',
    agentRole: 'review',
    action: 'Started code review for 3 components',
    timestamp: '10:14 AM',
    type: 'review',
  },
  {
    id: 'a7',
    agentId: 'testing',
    agentName: 'Testing Agent',
    agentRole: 'testing',
    action: 'Running test suite — 12/14 passing',
    timestamp: '10:15 AM',
    type: 'test',
  },
  {
    id: 'a8',
    agentId: 'debugging',
    agentName: 'Debugging Agent',
    agentRole: 'debugging',
    action: 'Investigating 2 failed test cases',
    timestamp: '10:15 AM',
    type: 'error',
  },
  {
    id: 'a9',
    agentId: 'docs',
    agentName: 'Documentation Agent',
    agentRole: 'docs',
    action: 'Generating README.md with project docs',
    timestamp: '10:16 AM',
    type: 'task',
  },
];

/* ── File tree ────────────────────────────────────────────────── */

export const fileTree: FileNode[] = [
  {
    id: 'root',
    name: 'Weather Forecast App',
    type: 'folder',
    isExpanded: true,
    children: [
      {
        id: 'src',
        name: 'src',
        type: 'folder',
        isExpanded: true,
        children: [
          {
            id: 'components',
            name: 'components',
            type: 'folder',
            isExpanded: true,
            children: [
              { id: 'f-wc', name: 'WeatherCard.tsx', type: 'file', language: 'tsx', content: 'import React from "react";\n\ninterface WeatherCardProps {\n  city: string;\n  temp: number;\n  condition: string;\n}\n\nexport const WeatherCard: React.FC<WeatherCardProps> = ({ city, temp, condition }) => {\n  return (\n    <div className="weather-card">\n      <h2>{city}</h2>\n      <p className="temp">{temp}°C</p>\n      <p className="condition">{condition}</p>\n    </div>\n  );\n};' },
              { id: 'f-sb', name: 'SearchBar.tsx', type: 'file', language: 'tsx', content: 'import React, { useState } from "react";\n\ninterface SearchBarProps {\n  onSearch: (query: string) => void;\n}\n\nexport const SearchBar: React.FC<SearchBarProps> = ({ onSearch }) => {\n  const [query, setQuery] = useState("");\n  return (\n    <form onSubmit={(e) => { e.preventDefault(); onSearch(query); }}>\n      <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search city..." />\n      <button type="submit">Search</button>\n    </form>\n  );\n};' },
              { id: 'f-app', name: 'App.tsx', type: 'file', language: 'tsx', content: 'import React from "react";\nimport { SearchBar } from "./SearchBar";\nimport { WeatherCard } from "./WeatherCard";\n\nfunction App() {\n  return (\n    <div className="app">\n      <h1>Weather Forecast</h1>\n      <SearchBar onSearch={(q) => console.log(q)} />\n      <WeatherCard city="London" temp={18} condition="Cloudy" />\n    </div>\n  );\n}\n\nexport default App;' },
            ],
          },
          {
            id: 'pages',
            name: 'pages',
            type: 'folder',
            isExpanded: false,
            children: [
              { id: 'f-home', name: 'Home.tsx', type: 'file', language: 'tsx' },
            ],
          },
          {
            id: 'services',
            name: 'services',
            type: 'folder',
            isExpanded: false,
            children: [
              { id: 'f-api', name: 'weatherApi.ts', type: 'file', language: 'ts' },
            ],
          },
          {
            id: 'tests',
            name: 'tests',
            type: 'folder',
            isExpanded: false,
            children: [
              { id: 'f-test', name: 'weather.test.ts', type: 'file', language: 'ts' },
            ],
          },
        ],
      },
      { id: 'f-readme', name: 'README.md', type: 'file', language: 'md', content: '# Weather Forecast App\n\nA simple weather forecast application built with React and TypeScript.\n\n## Getting Started\n\n```bash\nnpm install\nnpm run dev\n```\n\n## Features\n- Search for weather by city\n- Display current temperature and conditions\n- Responsive design' },
      { id: 'f-pkg', name: 'package.json', type: 'file', language: 'json' },
      { id: 'f-tsconfig', name: 'tsconfig.json', type: 'file', language: 'json' },
    ],
  },
];

/* ── Run log ──────────────────────────────────────────────────── */

export const runLog: RunLogEntry[] = [
  {
    id: 'r1',
    type: 'build',
    message: 'Build started',
    timestamp: '10:13 AM',
  },
  {
    id: 'r2',
    type: 'success',
    message: 'Build completed successfully',
    timestamp: '10:13 AM',
    details: 'Compiled 5 files in 1.2s',
  },
  {
    id: 'r3',
    type: 'lint',
    message: 'Linting passed with 0 warnings',
    timestamp: '10:14 AM',
  },
  {
    id: 'r4',
    type: 'test',
    message: 'Test suite: weather.test.ts',
    timestamp: '10:15 AM',
    passed: 12,
    failed: 2,
    total: 14,
    details: '✓ renders WeatherCard\n✓ displays temperature\n✓ handles search input\n✗ API response parsing\n✗ error handling for network timeout',
  },
  {
    id: 'r5',
    type: 'error',
    message: 'Test failed: API response parsing',
    timestamp: '10:15 AM',
    details: 'Expected object with "temp" key but received undefined.\nStack: at weatherApi.ts:23',
  },
  {
    id: 'r6',
    type: 'test',
    message: 'Debugging Agent investigating failures',
    timestamp: '10:15 AM',
  },
];

/* ── Full initial state ──────────────────────────────────────── */

export const initialWorkflowState: WorkflowState = {
  projectName: 'Weather Forecast App',
  status: 'running',
  elapsedTime: 754, // ~12:34
  agents,
  chatMessages,
  activityLog,
  fileTree,
  runLog,
};

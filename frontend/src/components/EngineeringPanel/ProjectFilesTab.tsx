import React from 'react';
import {
  ChevronRight,
  ChevronDown,
  File,
  Folder,
  FolderOpen,
  Plus,
} from 'lucide-react';
import type { FileNode } from '../../types';

interface ProjectFilesTabProps {
  fileTree: FileNode[];
  onToggleFolder: (id: string) => void;
  onSelectFile: (file: FileNode) => void;
}

const fileIcons: Record<string, string> = {
  tsx: '⚛️',
  ts: '🟦',
  json: '📦',
  md: '📄',
  css: '🎨',
};

export const ProjectFilesTab: React.FC<ProjectFilesTabProps> = ({
  fileTree,
  onToggleFolder,
  onSelectFile,
}) => {
  return (
    <div className="flex flex-col h-full">
      <div className="flex items-center justify-between px-3 py-2 border-b border-[var(--color-border-subtle)]">
        <span className="text-[12px] font-semibold text-[var(--color-text-primary)]">
          {fileTree[0]?.name || 'Project'}
        </span>
        <button className="w-5 h-5 rounded flex items-center justify-center text-[var(--color-text-muted)] hover:bg-[var(--color-surface-sunken)] transition-colors">
          <Plus size={13} />
        </button>
      </div>
      <div className="flex-1 overflow-y-auto py-1">
        {fileTree.map((node) => (
          <FileTreeNode
            key={node.id}
            node={node}
            depth={0}
            onToggle={onToggleFolder}
            onSelect={onSelectFile}
          />
        ))}
      </div>
    </div>
  );
};

/* ── Recursive file tree node ─────────────────────────────────── */

interface FileTreeNodeProps {
  node: FileNode;
  depth: number;
  onToggle: (id: string) => void;
  onSelect: (file: FileNode) => void;
}

const FileTreeNode: React.FC<FileTreeNodeProps> = ({ node, depth, onToggle, onSelect }) => {
  const isFolder = node.type === 'folder';
  const icon = isFolder
    ? node.isExpanded
      ? FolderOpen
      : Folder
    : File;

  const fileIcon = node.language ? fileIcons[node.language] || '📄' : undefined;

  return (
    <>
      <button
        className="w-full flex items-center gap-1 px-2 py-[3px] hover:bg-[var(--color-surface-sunken)] transition-colors text-left group"
        style={{ paddingLeft: `${8 + depth * 14}px` }}
        onClick={() => {
          if (isFolder) onToggle(node.id);
          else onSelect(node);
        }}
      >
        {isFolder ? (
          <span className="w-3.5 flex items-center justify-center text-[var(--color-text-muted)]">
            {node.isExpanded ? <ChevronDown size={12} /> : <ChevronRight size={12} />}
          </span>
        ) : (
          <span className="w-3.5" />
        )}
        {isFolder ? (
          <span className="text-[var(--color-text-muted)]">
            {React.createElement(icon, { size: 14 })}
          </span>
        ) : (
          <span className="text-[11px] leading-none">{fileIcon}</span>
        )}
        <span className={`text-[12px] ${isFolder ? 'font-medium text-[var(--color-text-primary)]' : 'text-[var(--color-text-secondary)]'}`}>
          {node.name}
        </span>
      </button>
      {isFolder && node.isExpanded && node.children?.map((child) => (
        <FileTreeNode
          key={child.id}
          node={child}
          depth={depth + 1}
          onToggle={onToggle}
          onSelect={onSelect}
        />
      ))}
    </>
  );
};

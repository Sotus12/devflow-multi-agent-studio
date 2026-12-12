import React, { useEffect, useState } from 'react';
import type { FileNode } from '../../types';
import { X, Copy, Check, FileCode } from 'lucide-react';
import { fetchProjectFile } from '../../services/backendApi';

interface FileViewerProps {
  file: FileNode;
  projectId: string | null;
  onClose: () => void;
}

export const FileViewer: React.FC<FileViewerProps> = ({ file, projectId, onClose }) => {
  const [copied, setCopied] = useState(false);
  const [loadedFile, setLoadedFile] = useState<{ key: string; content: string } | null>(null);
  const [failedFile, setFailedFile] = useState<{ key: string; error: string } | null>(null);
  const fileKey = `${projectId || 'demo'}:${file.path || file.id}`;

  useEffect(() => {
    let active = true;
    if (!projectId || !file.path) return () => { active = false; };
    fetchProjectFile(projectId, file.path)
      .then((text) => {
        if (active) setLoadedFile({ key: fileKey, content: text });
      })
      .catch((error: unknown) => {
        if (active) {
          setFailedFile({
            key: fileKey,
            error: error instanceof Error ? error.message : String(error),
          });
        }
      });
    return () => { active = false; };
  }, [file.path, fileKey, projectId]);

  const content = loadedFile?.key === fileKey
    ? loadedFile.content
    : file.content || 'File contents are not available in this demo.';
  const loadError = failedFile?.key === fileKey ? failedFile.error : null;
  const loading = Boolean(projectId && file.path && loadedFile?.key !== fileKey && !loadError);
  const lines = content.split('\n');

  const handleCopy = () => {
    navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex flex-col h-full bg-[#1e2330] text-gray-200 animate-fade-in select-none">
      {/* Header */}
      <div className="flex items-center justify-between px-3.5 py-2.5 bg-[#171b26] border-b border-gray-800">
        <div className="flex items-center gap-2 min-w-0">
          <FileCode size={15} className="text-blue-400 shrink-0" />
          <span className="text-[12px] font-mono font-semibold text-gray-200 truncate">
            {file.name}
          </span>
          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 font-medium">
            {file.language?.toUpperCase() || 'CODE'}
          </span>
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            onClick={handleCopy}
            className="p-1 rounded hover:bg-gray-800 text-gray-400 hover:text-gray-200 transition-colors"
            title="Copy code"
          >
            {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
          </button>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-gray-800 text-gray-400 hover:text-gray-200 transition-colors"
            title="Close viewer"
          >
            <X size={14} />
          </button>
        </div>
      </div>

      {/* Code Editor Body */}
      <div className="flex-1 overflow-auto p-2 font-mono text-[11px] leading-relaxed">
        {loading ? (
          <p className="p-3 text-gray-400">Loading project file...</p>
        ) : loadError ? (
          <p role="alert" className="p-3 text-red-300">{loadError}</p>
        ) : <table className="w-full border-collapse">
          <tbody>
            {lines.map((line, idx) => (
              <tr key={idx} className="hover:bg-gray-800/40">
                <td className="w-8 pr-3 text-right text-gray-600 select-none text-[10px] align-top">
                  {idx + 1}
                </td>
                <td className="text-gray-300 font-mono whitespace-pre select-text">
                  {line}
                </td>
              </tr>
            ))}
          </tbody>
        </table>}
      </div>
    </div>
  );
};

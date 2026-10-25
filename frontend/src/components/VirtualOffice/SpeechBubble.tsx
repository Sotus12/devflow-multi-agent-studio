import React from 'react';

interface SpeechBubbleProps {
  text: string;
  position?: 'above' | 'below';
  maxWidth?: number;
}

export const SpeechBubble: React.FC<SpeechBubbleProps> = ({
  text,
  position = 'above',
  maxWidth = 160,
}) => {
  const lines = text.split('\n');

  return (
    <div
      className={`
        absolute left-1/2 -translate-x-1/2 z-10 animate-fade-in
        ${position === 'above' ? 'bottom-full mb-2' : 'top-full mt-2'}
      `}
      style={{ maxWidth }}
    >
      <div className="relative bg-white rounded-lg shadow-sm border border-[var(--color-border)] px-2.5 py-1.5">
        {lines.map((line, i) => (
          <p key={i} className="text-[10px] text-[var(--color-text-secondary)] leading-snug whitespace-nowrap">
            {line}
          </p>
        ))}
        {/* Tail */}
        <div
          className={`
            absolute left-1/2 -translate-x-1/2 w-2 h-2 bg-white border-[var(--color-border)] rotate-45
            ${position === 'above'
              ? '-bottom-1 border-r border-b'
              : '-top-1 border-l border-t'
            }
          `}
        />
      </div>
    </div>
  );
};

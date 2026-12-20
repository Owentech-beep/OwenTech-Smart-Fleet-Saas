'use client';
// A secondary "Copy" button (blueprint §12: the MFA key and recovery codes). The result is
// announced politely. If the browser refuses the clipboard (no permission, or not a secure
// context), it says so and the text stays on screen to select by hand.
import { useState } from 'react';
import { Icon } from '../_components/icons';
import { buttonClass } from '../_components/styles';

export function CopyButton({
  text,
  label,
  className = '',
}: {
  text: string;
  label: string;
  className?: string;
}) {
  const [result, setResult] = useState<'copied' | 'failed' | null>(null);
  return (
    <div className={`flex flex-wrap items-center gap-3 ${className}`}>
      <button
        type="button"
        className={buttonClass('secondary')}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text);
            setResult('copied');
          } catch {
            setResult('failed');
          }
        }}
      >
        <Icon name={result === 'copied' ? 'check' : 'copy'} />
        {label}
      </button>
      <span role="status" className="text-small text-muted">
        {result === 'copied'
          ? 'Copied.'
          : result === 'failed'
            ? 'Couldn’t copy. Select the text and copy it.'
            : ''}
      </span>
    </div>
  );
}

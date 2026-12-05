'use client';

import { useEffect, useRef, useState } from 'react';
import type { CopyEmailCopy } from '../../content/types';

type CopyStatus = 'idle' | 'copied' | 'failed';

export function CopyEmail({ email, copy }: { email: string; copy: CopyEmailCopy }) {
  const [status, setStatus] = useState<CopyStatus>('idle');
  const button = useRef<HTMLButtonElement>(null);
  const timeout = useRef<number | undefined>(undefined);
  const attempt = useRef(0);

  useEffect(
    () => () => {
      attempt.current += 1;
      window.clearTimeout(timeout.current);
    },
    [],
  );

  async function copyEmail() {
    const currentAttempt = ++attempt.current;
    window.clearTimeout(timeout.current);
    let copied = false;
    try {
      await navigator.clipboard.writeText(email);
      copied = true;
    } catch {
      if (currentAttempt !== attempt.current) return;
      const input = document.createElement('textarea');
      input.value = email;
      input.style.cssText = 'position:fixed;opacity:0;pointer-events:none';
      document.body.append(input);
      input.select();
      try {
        copied = document.execCommand('copy');
      } catch {
        /* The email stays selectable. */
      }
      input.remove();
      button.current?.focus();
    }
    if (currentAttempt !== attempt.current) return;
    setStatus(copied ? 'copied' : 'failed');
    timeout.current = window.setTimeout(() => setStatus('idle'), 6000);
  }

  return (
    <div className="refined-email">
      <div className="email-row">
        <a href={`mailto:${email}`}>{email}</a>
        <button
          ref={button}
          type="button"
          className={`copy-email${status === 'copied' ? ' is-copied' : ''}`}
          aria-label={status === 'copied' ? copy.copiedAriaLabel : copy.ariaLabel}
          onClick={copyEmail}
        >
          {status === 'copied' ? copy.copiedLabel : copy.label}
        </button>
      </div>
      <p className="copy-feedback" role="status" aria-live="polite">
        {status === 'copied' ? copy.successMessage : status === 'failed' ? copy.failureMessage : ''}
      </p>
    </div>
  );
}

import { Fragment } from 'react';
import type { HeadingCopy } from '../../content/types';

export function Lines({ text = '' }: { text?: string }) {
  return (
    <>
      {text.split(/\r?\n/).map((line, index) => (
        <Fragment key={index}>
          {index > 0 && <br />}
          {line}
        </Fragment>
      ))}
    </>
  );
}

export function Heading({ copy }: { copy: HeadingCopy }) {
  return (
    <>
      <Lines text={copy.text} />
      {copy.accentOnNewLine && <br />}
      <span className="heading-accent">
        <Lines text={copy.accent} />
      </span>
      <Lines text={copy.suffix} />
    </>
  );
}

export function Star({ className = '' }: { className?: string }) {
  return (
    <svg className={`ui-star ${className}`} viewBox="0 0 32 32" fill="none" aria-hidden="true">
      <path
        d="M16 1v30M1 16h30M5.4 5.4l21.2 21.2M5.4 26.6 26.6 5.4"
        stroke="currentColor"
        strokeWidth="1.8"
      />
    </svg>
  );
}

export function PageIcon() {
  return <span className="page-icon" aria-hidden="true" />;
}

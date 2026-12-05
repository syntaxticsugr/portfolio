'use client';

import { useRef, useState } from 'react';
import type { KeyboardEvent } from 'react';
import type { ProcessBoardCopy } from '../../content/types';
import { Lines, Star } from '../ui';
import './ProcessBoard.css';

const stageKeys = ['idea', 'design', 'build', 'launch'] as const;
type Stage = (typeof stageKeys)[number];

export function ProcessBoard({ content }: { content: ProcessBoardCopy }) {
  const [stage, setStage] = useState<Stage>('launch');
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const current = content.stages[stage];

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? stageKeys.length - 1
          : (index + (event.key === 'ArrowRight' ? 1 : -1) + stageKeys.length) % stageKeys.length;
    setStage(stageKeys[next]);
    buttons.current[next]?.focus();
  }

  return (
    <div id="process-board">
      <div className="process-board" data-stage={stage}>
        <div className="pb-heading">
          <span>{content.heading}</span>
          <span className="pb-heading-icon" aria-hidden="true">
            {'{ }'}
          </span>
        </div>
        <div className="pb-scene" aria-hidden="true">
          <div className="pb-idea-note">
            <span>
              <Lines text={content.ideaNote} />
            </span>
            <i />
            <i />
          </div>
          <div className="pb-mini-app">
            <div className="pb-mini-top">
              <span />
              <i />
              <i />
            </div>
            <div className="pb-mini-content">
              <div className="pb-mini-nav">
                <i />
                <i />
                <i />
              </div>
              <div className="pb-mini-main">
                <span className="pb-mini-greeting" />
                <div className="pb-mini-chart">
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                  <i />
                </div>
                <div className="pb-mini-cards">
                  <i />
                  <i />
                </div>
              </div>
            </div>
          </div>
          <div className="pb-code-note">
            <span>{content.codeNote}</span>
            <i />
            <i />
            <i />
          </div>
          <div className="pb-launch-stamp">
            <Lines text={content.launchStamp} />
          </div>
          <Star className="pb-scene-star" />
        </div>
        <div className="pb-controls" role="group" aria-label={content.controlsLabel}>
          {stageKeys.map((key, index) => (
            <button
              key={key}
              ref={(element) => {
                buttons.current[index] = element;
              }}
              type="button"
              data-stage={key}
              aria-pressed={stage === key}
              onClick={() => setStage(key)}
              onKeyDown={(event) => navigate(event, index)}
            >
              {content.stages[key].label}
            </button>
          ))}
        </div>
        <div className="pb-description" aria-live="polite" aria-atomic="true">
          <h3 className="pb-title">{current.title}</h3>
          <p className="pb-copy">{current.description}</p>
        </div>
      </div>
    </div>
  );
}

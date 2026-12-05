'use client';

import { useEffect, useId, useRef, useState } from 'react';
import type { KeyboardEvent, PointerEvent } from 'react';
import type { ProductLayersCopy } from '../../content/types';
import './ProductLayers.css';

const layerKeys = ['experience', 'intelligence', 'infrastructure'] as const;
type Layer = (typeof layerKeys)[number];

/** The visual is CSS artwork; React owns its selection, motion and lifecycle. */
export function ProductLayers({ content }: { content: ProductLayersCopy }) {
  const [layer, setLayer] = useState<Layer>('experience');
  const [userPaused, setUserPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [inView, setInView] = useState(true);
  const [pageVisible, setPageVisible] = useState(true);
  const target = useRef<HTMLDivElement>(null);
  const scene = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const pointerFrame = useRef<number | undefined>(undefined);
  const gradientId = useId();
  const paused = userPaused || reducedMotion;
  const current = content.stages[layer];
  const motionLabel = reducedMotion
    ? content.motionLabels.reducedMotion
    : paused
      ? content.motionLabels.resume
      : content.motionLabels.pause;

  function resetPointer() {
    if (pointerFrame.current !== undefined) cancelAnimationFrame(pointerFrame.current);
    pointerFrame.current = undefined;
    scene.current?.style.setProperty('--studio-pointer-x', '0deg');
    scene.current?.style.setProperty('--studio-pointer-y', '0deg');
  }

  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreference = () => setReducedMotion(media.matches);
    const updateVisibility = () => setPageVisible(!document.hidden);
    updatePreference();
    updateVisibility();
    media.addEventListener('change', updatePreference);
    document.addEventListener('visibilitychange', updateVisibility);
    const observer =
      'IntersectionObserver' in window
        ? new IntersectionObserver((entries) => setInView(entries[0].isIntersecting), {
            threshold: 0.05,
          })
        : undefined;
    if (target.current) observer?.observe(target.current);
    return () => {
      media.removeEventListener('change', updatePreference);
      document.removeEventListener('visibilitychange', updateVisibility);
      observer?.disconnect();
      resetPointer();
    };
  }, []);

  useEffect(() => {
    if (paused) resetPointer();
  }, [paused]);

  function movePointer(event: PointerEvent<HTMLDivElement>) {
    if (paused || event.pointerType !== 'mouse') return;
    const { clientX, clientY } = event;
    if (pointerFrame.current !== undefined) cancelAnimationFrame(pointerFrame.current);
    pointerFrame.current = requestAnimationFrame(() => {
      const box = target.current?.getBoundingClientRect();
      if (!box) return;
      scene.current?.style.setProperty(
        '--studio-pointer-x',
        `${((clientY - box.top) / box.height - 0.5) * -5}deg`,
      );
      scene.current?.style.setProperty(
        '--studio-pointer-y',
        `${((clientX - box.left) / box.width - 0.5) * 8}deg`,
      );
      pointerFrame.current = undefined;
    });
  }

  function navigate(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    let next: number;
    if (event.key === 'ArrowLeft') next = (index - 1 + layerKeys.length) % layerKeys.length;
    else if (event.key === 'ArrowRight') next = (index + 1) % layerKeys.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = layerKeys.length - 1;
    else return;
    event.preventDefault();
    setLayer(layerKeys[next]);
    buttons.current[next]?.focus();
  }

  return (
    <div
      id="product-stage"
      className="product-stage"
      ref={target}
      onPointerMove={movePointer}
      onPointerLeave={resetPointer}
    >
      <div
        className="studio-experience"
        ref={scene}
        data-phase={layer}
        data-running={!paused && inView && pageVisible}
      >
        <div className="studio-figure" aria-hidden="true">
          <div className="studio-figure-top">
            <span>{content.heading}</span>
            <span className="studio-concept">{content.caption}</span>
          </div>
          <div className="studio-atmosphere" />
          <svg className="studio-orbits" viewBox="0 0 560 390" fill="none">
            <defs>
              <linearGradient id={gradientId}>
                <stop stopColor="#ff704b" stopOpacity=".05" />
                <stop offset=".52" stopColor="#e1b0a3" stopOpacity=".44" />
                <stop offset="1" stopColor="#b0a0e9" stopOpacity=".06" />
              </linearGradient>
            </defs>
            <ellipse
              cx="280"
              cy="219"
              rx="253"
              ry="102"
              transform="rotate(-14 280 219)"
              stroke={`url(#${gradientId})`}
            />
            <ellipse
              cx="280"
              cy="219"
              rx="230"
              ry="141"
              transform="rotate(20 280 219)"
              stroke="#9597a4"
              strokeOpacity=".13"
              strokeDasharray="2 8"
            />
            <path
              d="M57 298h30m-15-15v30M483 103h22m-11-11v22"
              stroke="#f6e7df"
              strokeOpacity=".25"
            />
            <circle cx="464" cy="149" r="4" fill="#ff704b" />
            <circle cx="104" cy="295" r="3" fill="#c8c1ff" />
            <path d="M158 345h100m7 0h20m8 0h7" stroke="#858691" strokeOpacity=".28" />
          </svg>
          <div className="studio-parallax">
            <div className="studio-stack">
              <div className="studio-deck studio-deck-base">
                <div className="studio-board-grid" />
                <div className="studio-chip">
                  <i />
                  <i />
                  <i />
                  <i />
                  <span />
                </div>
                <div className="studio-circuit studio-circuit-a" />
                <div className="studio-circuit studio-circuit-b" />
                <div className="studio-deck-edge" />
              </div>
              <div className="studio-deck studio-deck-services">
                <div className="studio-services-block">
                  <span />
                  <span />
                  <span />
                </div>
                <div className="studio-services-line" />
                <div className="studio-services-block studio-services-block-small">
                  <span />
                  <span />
                </div>
                <div className="studio-deck-edge" />
              </div>
              <div className="studio-deck studio-deck-interface">
                <div className="studio-ui-bar">
                  <span />
                  <span />
                  <span />
                  <i />
                </div>
                <div className="studio-ui-body">
                  <div className="studio-ui-identity">
                    <svg viewBox="0 0 50 50">
                      <path
                        d="M16 10H9v30h7m18-30h7v30h-7M29 7l-8 36"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinecap="round"
                      />
                    </svg>
                  </div>
                  <div className="studio-ui-lines">
                    <i />
                    <i />
                    <i />
                  </div>
                  <div className="studio-ui-blocks">
                    <span />
                    <span />
                    <span />
                  </div>
                </div>
                <div className="studio-deck-edge" />
              </div>
            </div>
          </div>
          <div className="studio-tag studio-tag-interface">
            <span className="studio-tag-mark">[ ]</span>
            <span>{content.layers.interface}</span>
          </div>
          <div className="studio-tag studio-tag-services">
            <span className="studio-tag-mark">{'{ }'}</span>
            <span>{content.layers.services}</span>
          </div>
          <div className="studio-tag studio-tag-infra">
            <span className="studio-tag-mark">_</span>
            <span>{content.layers.infrastructure}</span>
          </div>
        </div>
        <div className="studio-controls">
          <div className="studio-mode-group" role="group" aria-label={content.controlsLabel}>
            {layerKeys.map((key, index) => (
              <button
                key={key}
                ref={(element) => {
                  buttons.current[index] = element;
                }}
                className="studio-mode"
                type="button"
                data-mode={key}
                aria-pressed={layer === key}
                onClick={() => setLayer(key)}
                onKeyDown={(event) => navigate(event, index)}
              >
                {content.stages[key].label}
              </button>
            ))}
          </div>
          <button
            className="studio-motion"
            type="button"
            aria-label={motionLabel}
            title={motionLabel}
            disabled={reducedMotion}
            onClick={() => setUserPaused((value) => !value)}
          >
            <svg viewBox="0 0 20 20" aria-hidden="true">
              {paused ? (
                <path d="m7 4 9 6-9 6Z" fill="none" stroke="currentColor" strokeWidth="1.5" />
              ) : (
                <path d="M7 5v10M13 5v10" stroke="currentColor" strokeWidth="1.8" />
              )}
            </svg>
          </button>
          <div className="studio-caption">
            <div className="studio-caption-current" aria-live="polite" aria-atomic="true">
              <strong>{current.title}</strong>
              <p>{current.description}</p>
            </div>
            <div className="studio-caption-size" aria-hidden="true">
              {layerKeys.map((key) => (
                <div key={key}>
                  <strong>{content.stages[key].title}</strong>
                  <p>{content.stages[key].description}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import 'server-only';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ImageResponse } from 'next/og';
import type { CSSProperties } from 'react';
import type { HeadingCopy, SiteContent } from '../../content/types';
import { Symbol, type SymbolName } from '../ui/Symbol';

const directory = join(process.cwd(), 'src/assets/social');
const [regular, semibold, bold, mono, artwork] = await Promise.all(
  [
    'manrope-400.ttf',
    'manrope-650.ttf',
    'manrope-750.ttf',
    'social-mono-400.ttf',
    'product-layers.png',
  ].map((file) => readFile(join(directory, file))),
);
const illustration = `data:image/png;base64,${artwork.toString('base64')}`;
const coral = '#ff704b';
const white = '#f4f3ee';
const muted = '#b0b2b7';
const fonts: NonNullable<ConstructorParameters<typeof ImageResponse>[1]>['fonts'] = [
  { name: 'Manrope', data: regular, weight: 400, style: 'normal' },
  // Register exact 650/750 source outlines under the supported weight keys.
  { name: 'Manrope', data: semibold, weight: 600, style: 'normal' },
  { name: 'Manrope', data: bold, weight: 700, style: 'normal' },
  { name: 'Social Mono', data: mono, weight: 400, style: 'normal' },
];

function headingLines(heading: HeadingCopy) {
  const lines: { text: string; accent: boolean }[][] = [[]];
  for (const run of [
    { text: heading.text, accent: false },
    { text: `${heading.accentOnNewLine ? '\n' : ''}${heading.accent}`, accent: true },
    { text: heading.suffix ?? '', accent: false },
  ]) {
    run.text.split('\n').forEach((text, index) => {
      if (index) lines.push([]);
      if (text) lines[lines.length - 1].push({ text, accent: run.accent });
    });
  }
  return lines;
}

function LayerLabel({
  name,
  label,
  style,
  active = false,
  scale = 1,
}: {
  name: SymbolName;
  label: string;
  style: CSSProperties;
  active?: boolean;
  scale?: number;
}) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 8 * scale,
        position: 'absolute',
        background: '#17181b',
        border: `${scale}px solid ${active ? coral : '#39383f'}`,
        borderRadius: 6 * scale,
        padding: `${7 * scale}px ${11 * scale}px`,
        color: active ? white : '#cbc5d8',
        fontSize: 15 * scale,
        ...style,
      }}
    >
      <Symbol
        name={name}
        size={18 * scale}
        color={active ? coral : name === 'infrastructure' ? '#b9b9c4' : '#c4b2ed'}
      />
      <span>{label}</span>
    </div>
  );
}

/** Browser-free PNG generation. All visible text comes from the same site copy. */
export function createSocialCard(content: SiteContent, format: 'social' | 'linkedin' = 'social') {
  if (format === 'linkedin') return createLinkedInBanner(content);

  const { identity, brand } = content.shared;
  const { hero } = content.home;
  const heading: HeadingCopy = hero.heading;
  const size = content.seo.socialImage;

  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        width: '100%',
        height: '100%',
        padding: '54px 56px',
        background: '#101112',
        color: white,
        fontFamily: 'Manrope',
        position: 'relative',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14,
          fontFamily: 'Social Mono',
          fontSize: 17,
          letterSpacing: 1,
        }}
      >
        <svg width="25" height="25" viewBox="0 0 32 32" fill="none">
          <path
            d="M16 1v30M1 16h30M5.4 5.4l21.2 21.2M5.4 26.6 26.6 5.4"
            stroke={coral}
            strokeWidth="1.8"
          />
        </svg>
        <span>{`${identity.name.toUpperCase()} / ${hero.role}`}</span>
      </div>
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          width: 600,
          height: 360,
          marginTop: 30,
        }}
      >
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            fontSize: 64,
            fontWeight: 600,
            lineHeight: 1.12,
            letterSpacing: '-3.1px',
          }}
        >
          {headingLines(heading).map((line, lineIndex) => (
            <div key={lineIndex} style={{ display: 'flex', flexWrap: 'wrap' }}>
              {line.map((run, runIndex) => (
                <span
                  key={runIndex}
                  style={{ color: run.accent ? coral : white, whiteSpace: 'pre-wrap' }}
                >
                  {run.text}
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          right: 24,
          top: 120,
          width: 560,
          height: 390,
        }}
      >
        {/* ImageResponse embeds native images; Next's browser Image component is not supported here. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={illustration} width={560} height={390} alt="" />
        <span
          style={{
            position: 'absolute',
            top: 5,
            left: 23,
            fontFamily: 'Social Mono',
            color: muted,
            fontSize: 12,
            letterSpacing: 1,
          }}
        >
          {hero.illustration.heading}
        </span>
        <LayerLabel
          name="interface"
          label={hero.illustration.layers.interface}
          active
          style={{ right: 0, top: 111 }}
        />
        <LayerLabel
          name="intelligence"
          label={hero.illustration.layers.services}
          style={{ left: 0, top: 209 }}
        />
        <LayerLabel
          name="infrastructure"
          label={hero.illustration.layers.infrastructure}
          style={{ right: 16, bottom: 40 }}
        />
      </div>
      <div
        style={{
          display: 'flex',
          marginTop: 'auto',
          paddingTop: 24,
          borderTop: '1px solid #333538',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 40,
        }}
      >
        <p style={{ margin: 0, color: muted, fontSize: 17, lineHeight: 1.6, width: 730 }}>
          {hero.description}
        </p>
        <div style={{ display: 'flex', fontSize: 25, fontWeight: 700, letterSpacing: '-1.5px' }}>
          <span>{brand.primary}</span>
          <span style={{ fontWeight: 400, color: '#c1c1bd' }}>{brand.secondary}</span>
          <span style={{ color: coral }}>{brand.suffix}</span>
        </div>
      </div>
    </div>,
    {
      width: size.width,
      height: size.height,
      fonts,
    },
  );
}

/** A separate composition leaves the lower-left clear for LinkedIn's profile photo. */
function createLinkedInBanner(content: SiteContent) {
  const { identity } = content.shared;
  const { hero, contact } = content.home;
  const { layers } = content.home.hero.illustration;
  const scale = 2;
  const headerInset = 56 * scale;
  const textLeft = 436 * scale;

  return new ImageResponse(
    <div
      style={{
        display: 'flex',
        // Scale layout dimensions so embedded SVGs also rasterize at native resolution.
        width: 1584 * scale,
        height: 396 * scale,
        position: 'relative',
        background: '#101112',
        color: white,
        fontFamily: 'Manrope',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 14 * scale,
          position: 'absolute',
          left: headerInset,
          top: headerInset,
          fontFamily: 'Social Mono',
          fontSize: 17 * scale,
          letterSpacing: scale,
          color: muted,
        }}
      >
        <svg width={32 * scale} height={32 * scale} viewBox="0 0 32 32" fill="none">
          <path
            d="M16 1v30M1 16h30M5.4 5.4l21.2 21.2M5.4 26.6 26.6 5.4"
            stroke={coral}
            strokeWidth="1.8"
          />
        </svg>
        <span>{`${identity.name.toUpperCase()} / ${hero.role}`}</span>
      </div>
      <span
        style={{
          position: 'absolute',
          left: textLeft + 4 * scale,
          top: 94 * scale,
          fontFamily: 'Social Mono',
          fontSize: 12 * scale,
          letterSpacing: 0.5 * scale,
          color: coral,
        }}
      >
        {contact.eyebrow}
      </span>
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          left: textLeft,
          top: 128 * scale,
          width: 550 * scale,
          flexDirection: 'column',
          fontSize: 64 * scale,
          fontWeight: 600,
          lineHeight: 1.12,
          letterSpacing: -3.1 * scale,
        }}
      >
        {headingLines(contact.heading).map((line, lineIndex) => (
          <div key={lineIndex} style={{ display: 'flex', flexWrap: 'wrap' }}>
            {line.map((run, runIndex) => (
              <span
                key={runIndex}
                style={{
                  color: run.accent ? coral : white,
                  whiteSpace: 'pre-wrap',
                  // Preserve word spacing where a flex fragment changes color.
                  marginRight: run.text.endsWith(' ') ? 16 * scale : 0,
                }}
              >
                {run.text.trimEnd()}
              </span>
            ))}
          </div>
        ))}
      </div>
      <span
        style={{
          position: 'absolute',
          left: textLeft + 4 * scale,
          top: 316 * scale,
          fontFamily: 'Social Mono',
          fontSize: 20 * scale,
          letterSpacing: 0.5 * scale,
          color: muted,
        }}
      >
        {identity.website.label}
      </span>
      <div
        style={{
          display: 'flex',
          position: 'absolute',
          right: 40 * scale,
          top: 17 * scale,
          width: 520 * scale,
          height: 362 * scale,
        }}
      >
        {/* Use the same artwork, content labels and symbols as the social preview. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={illustration} width={520 * scale} height={362 * scale} alt="" />
        <LayerLabel
          name="interface"
          label={layers.interface}
          active
          scale={scale}
          style={{ right: 0, top: 103 * scale }}
        />
        <LayerLabel
          name="intelligence"
          label={layers.services}
          scale={scale}
          style={{ left: 0, top: 194 * scale }}
        />
        <LayerLabel
          name="infrastructure"
          label={layers.infrastructure}
          scale={scale}
          style={{ right: 15 * scale, bottom: 37 * scale }}
        />
      </div>
    </div>,
    { width: 1584 * scale, height: 396 * scale, fonts },
  );
}

import { isSymbolName, symbolPaths } from '../../lib/symbols';

export type { SymbolName } from '../../lib/symbols';

/** Decorative companion to a visible label; never an icon-only control. */
export function Symbol({
  name,
  className = '',
  size = 20,
  color = 'currentColor',
}: {
  name: string;
  className?: string;
  size?: number;
  color?: string;
}) {
  if (!isSymbolName(name)) return null;
  return (
    <svg
      className={className}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {symbolPaths[name].map((path, index) => (
        <path key={index} d={path} />
      ))}
    </svg>
  );
}

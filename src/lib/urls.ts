export function safeUrl(value: string): string {
  const raw = value.trim();
  if (!raw || (/^[a-z][a-z\d+.-]*:/i.test(raw) && !/^(https?:|mailto:|tel:)/i.test(raw))) return '';
  return raw;
}

export function assetUrl(value: string): string {
  const safe = safeUrl(value);
  return safe.startsWith('assets/') ? `/${safe}` : safe;
}

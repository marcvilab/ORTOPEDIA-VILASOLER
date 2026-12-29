const ALLOWED_ORIGIN_HOSTS = new Set([
  'www.ortopediasoler.cat',
  'ortopediasoler.cat',
]);

/**
 * Normalizes and validates URLs against the allowed source origin (anti-SSRF).
 * Upgrades http://ortopediasoler.cat URLs to https://www.ortopediasoler.cat.
 */
export function normalizeSourceUrl(rawUrl: string): string | null {
  try {
    const trimmed = rawUrl.trim();
    if (!trimmed) return null;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:/i.test(trimmed)) {
      return null;
    }
    const withBase = /^https?:/i.test(trimmed)
      ? trimmed
      : `https://www.ortopediasoler.cat${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
    const parsed = new URL(withBase);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    if (!ALLOWED_ORIGIN_HOSTS.has(parsed.hostname.toLowerCase())) {
      return null;
    }
    parsed.protocol = 'https:';
    parsed.hostname = 'www.ortopediasoler.cat';
    parsed.hash = '';
    return parsed.toString();
  } catch {
    return null;
  }
}

/**
 * Strips dangerous HTML tags/attributes and normalizes whitespace into clean plain text.
 */
export function sanitizePlainText(input: string): string {
  return input
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style[\s\S]*?>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#039;|&apos;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugify(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'item';
}

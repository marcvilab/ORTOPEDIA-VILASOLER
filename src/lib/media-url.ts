const BASE_PATH = (process.env.NEXT_PUBLIC_BASE_PATH || '').replace(/\/$/, '');

export function resolveMediaUrl(url: string): string {
  if (!url) return url;
  if (!BASE_PATH || url.startsWith('http://') || url.startsWith('https://')) {
    return url;
  }
  if (url.startsWith(`${BASE_PATH}/`)) return url;
  return url.startsWith('/') ? `${BASE_PATH}${url}` : `${BASE_PATH}/${url}`;
}

export const FOREVER_ROUTE_PATH = '/our-forever';

export interface HistoryNavState {
  page?: 'universe' | 'our-forever';
  fromDoors?: boolean;
  scrollToDoors?: boolean;
  returnUrl?: string;
}

export function normalizePathname(pathname: string): string {
  if (!pathname) return '/';
  const trimmed = pathname.replace(/\/+$/, '');
  return trimmed === '' ? '/' : trimmed;
}

export function isForeverPathname(pathname: string): boolean {
  return normalizePathname(pathname).toLowerCase() === FOREVER_ROUTE_PATH;
}

export function buildForeverHref(search = ''): string {
  return `${FOREVER_ROUTE_PATH}${search || ''}`;
}

export function buildUniverseReturnHref(
  currentOriginHref?: string,
  fallbackSearch = ''
): string {
  if (currentOriginHref && !isForeverPathname(currentOriginHref.split('?')[0].split('#')[0])) {
    return currentOriginHref;
  }
  return `/${fallbackSearch || ''}#doors`;
}

export function shouldStartAtDoors(
  pathname: string,
  hash: string,
  state?: unknown
): boolean {
  if (isForeverPathname(pathname)) return false;
  if (hash === '#doors') return true;
  if (state && typeof state === 'object') {
    const typed = state as HistoryNavState;
    if (typed.scrollToDoors === true) return true;
  }
  return false;
}

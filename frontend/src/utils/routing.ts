import { useCallback, useEffect, useState } from 'react';

function stripBasePrefix(pathname: string): string {
  const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
  if (base && base !== '/' && pathname.startsWith(base)) {
    const rest = pathname.slice(base.length);
    return rest || '/';
  }
  return pathname || '/';
}

export function resolveInitialRoute<T extends string>(
  routeMap: Record<string, T>,
  defaultRoute: T,
): T {
  if (typeof window === 'undefined') return defaultRoute;

  // Handle direct path fallback (e.g. GitHub Pages 404.html serving /student-management-portal/admin/students)
  const cleanPathname = stripBasePrefix(window.location.pathname).replace(/\/+$/, '') || '/';
  if (cleanPathname !== '/' && cleanPathname in routeMap) {
    const base = (import.meta.env.BASE_URL || '/').replace(/\/+$/, '');
    try {
      window.history.replaceState(null, '', `${base}/#${cleanPathname}`);
    } catch {
      // Ignore history replace errors in restricted environments
    }
    return routeMap[cleanPathname];
  }

  const hashPath = window.location.hash.replace(/^#/, '').replace(/\/+$/, '') || '/';
  if (hashPath in routeMap) {
    return routeMap[hashPath];
  }

  return defaultRoute;
}

export function useHashTabRoute<T extends string>(
  routeToTab: Record<string, T>,
  tabToRoute: Record<T, string>,
  defaultTab: T,
): [T, (nextTab: T) => void] {
  const [activeTab, setActiveTab] = useState<T>(() =>
    resolveInitialRoute(routeToTab, defaultTab),
  );

  useEffect(() => {
    const targetPath = tabToRoute[activeTab];
    const currentHash = window.location.hash.replace(/^#/, '');
    if (currentHash !== targetPath) {
      window.location.hash = `#${targetPath}`;
    }
  }, [activeTab, tabToRoute]);

  useEffect(() => {
    function handleHashChange() {
      const hashPath = window.location.hash.replace(/^#/, '').replace(/\/+$/, '') || '/';
      if (hashPath in routeToTab) {
        setActiveTab(routeToTab[hashPath]);
      }
    }
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, [routeToTab]);

  const selectTab = useCallback(
    (nextTab: T) => {
      setActiveTab(nextTab);
      const nextPath = tabToRoute[nextTab];
      if (typeof window !== 'undefined') {
        window.location.hash = `#${nextPath}`;
      }
    },
    [tabToRoute],
  );

  return [activeTab, selectTab];
}

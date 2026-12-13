'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ObjectPanel } from '@/components/explorer/ObjectPanel';
import type { PanelNavigateOptions } from '@/components/explorer/ObjectPanel';
import { ExplorerTabBar } from '@/components/explorer/tabs/ExplorerTabBar';
import { useExplorerTabs } from '@/components/explorer/tabs/ExplorerTabsProvider';
import { TAB_PARAM, normalizeQuery } from '@/components/explorer/tabs/explorerTabs';
import type { ExplorerTab } from '@/components/explorer/tabs/explorerTabs';
import { useIsDesktop } from '@/components/layout/useIsDesktop';

function TabPanel({ tab, active }: { tab: ExplorerTab; active: boolean }) {
  const { navigateTab, setDirty } = useExplorerTabs();
  const containerRef = useRef<HTMLDivElement>(null);
  const scrollPositions = useRef(new Map<Element, { top: number; left: number }>());
  const tabId = tab.id;

  const handleNavigate = useCallback(
    (query: string, options?: PanelNavigateOptions) => void navigateTab(tabId, query, options),
    [navigateTab, tabId],
  );
  const handleDirtyChange = useCallback(
    (dirty: boolean) => setDirty(tabId, dirty),
    [setDirty, tabId],
  );

  useEffect(() => () => setDirty(tabId, false), [setDirty, tabId]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const positions = scrollPositions.current;
    function remember(event: Event) {
      const target = event.target;
      if (!(target instanceof Element) || target.closest('[hidden]')) return;
      positions.set(target, { top: target.scrollTop, left: target.scrollLeft });
    }
    container.addEventListener('scroll', remember, true);
    return () => container.removeEventListener('scroll', remember, true);
  }, []);

  // Hidden panels have no layout, so browsers drop the scroll offsets of their scroll areas.
  useLayoutEffect(() => {
    if (!active) return;
    scrollPositions.current.forEach((position, element) => {
      if (!element.isConnected) {
        scrollPositions.current.delete(element);
        return;
      }
      element.scrollTop = position.top;
      element.scrollLeft = position.left;
    });
  }, [active]);

  return (
    <div
      ref={containerRef}
      role="tabpanel"
      id={`explorer-panel-${tab.id}`}
      aria-labelledby={`explorer-tab-${tab.id}`}
      hidden={!active}
      className={active ? 'flex min-h-0 flex-1 flex-col' : undefined}
    >
      <ObjectPanel
        query={tab.query}
        active={active}
        onNavigate={handleNavigate}
        onDirtyChange={handleDirtyChange}
      />
    </div>
  );
}

function TabbedExplorer() {
  const searchParams = useSearchParams();
  const search = searchParams.toString();
  const urlTabId = searchParams.get(TAB_PARAM);
  const { state, ready, syncFromUrl } = useExplorerTabs();
  const [visited, setVisited] = useState<ReadonlySet<string>>(() => new Set());

  useEffect(() => {
    if (ready) void syncFromUrl(search);
  }, [ready, search, syncFromUrl]);

  // Restored tabs load their data only when opened, so a reload does not fire one query per tab.
  const synced = ready && urlTabId === state.activeId;
  useEffect(() => {
    if (!synced) return;
    setVisited((prev) =>
      prev.has(state.activeId) ? prev : new Set(prev).add(state.activeId),
    );
  }, [synced, state.activeId]);

  if (!ready) {
    return (
      <div className="flex flex-1 items-center justify-center p-12">
        <p className="text-xs font-medium text-ink-muted">Carregando...</p>
      </div>
    );
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      <ExplorerTabBar />
      {state.tabs
        .filter((tab) => visited.has(tab.id))
        .map((tab) => (
          <TabPanel key={tab.id} tab={tab} active={tab.id === state.activeId} />
        ))}
    </div>
  );
}

function SingleExplorer() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const query = normalizeQuery(searchParams);

  const handleNavigate = useCallback(
    (next: string, options?: PanelNavigateOptions) => {
      const href = next ? `/explorer?${next}` : '/explorer';
      if (options?.replace) router.replace(href, { scroll: false });
      else router.push(href);
    },
    [router],
  );

  return <ObjectPanel query={query} active onNavigate={handleNavigate} />;
}

function ExplorerContent() {
  return useIsDesktop() ? <TabbedExplorer /> : <SingleExplorer />;
}

export default function ExplorerPage() {
  return (
    <Suspense fallback={null}>
      <ExplorerContent />
    </Suspense>
  );
}

'use client';

import { usePathname, useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useConnections } from '@/components/connections/ConnectionsProvider';
import {
  TAB_PARAM,
  activate,
  activeTab,
  addBlankTab,
  blankState,
  canOpenInNewTab,
  changedTabIds,
  clearObject,
  closeTabs,
  findTabByObject,
  fromHistory,
  normalizeQuery,
  openInNewTab,
  openInTab,
  parseState,
  setTabQuery,
  tabLabel,
  tabsToClose,
} from './explorerTabs';
import type { TabsState } from './explorerTabs';
import { UnsavedChangesDialog } from './UnsavedChangesDialog';

const STORAGE_PREFIX = 'dbclient.explorer.tabs.';

type CloseMode = 'one' | 'all' | 'right' | 'left';

interface NavigateOptions {
  replace?: boolean;
  force?: boolean;
}

interface ExplorerTabsContextValue {
  state: TabsState;
  ready: boolean;
  dirtyIds: ReadonlySet<string>;
  openInActive: (query: string) => Promise<void>;
  openInNew: (query: string) => void;
  canOpenInNew: (query: string) => boolean;
  addBlank: () => void;
  activateTab: (id: string) => void;
  close: (mode: CloseMode, id: string) => Promise<void>;
  navigateTab: (id: string, query: string, options?: NavigateOptions) => Promise<void>;
  forgetObject: (query: string) => void;
  syncFromUrl: (search: string) => Promise<void>;
  setDirty: (id: string, dirty: boolean) => void;
  confirmDiscardAll: () => Promise<boolean>;
}

interface PendingConfirm {
  labels: string[];
  resolve: (confirmed: boolean) => void;
}

const ExplorerTabsContext = createContext<ExplorerTabsContextValue | null>(null);

function newTabId(): string {
  return Math.random().toString(36).slice(2, 10);
}

function readStored(key: string): TabsState | null {
  try {
    return parseState(window.localStorage.getItem(key));
  } catch {
    return null;
  }
}

function writeStored(key: string, state: TabsState) {
  try {
    window.localStorage.setItem(key, JSON.stringify(state));
  } catch {
    // Storage may be unavailable (private mode, quota); the tabs just stop surviving reloads.
  }
}

export function clearExplorerTabs() {
  try {
    const keys: string[] = [];
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key?.startsWith(STORAGE_PREFIX)) keys.push(key);
    }
    keys.forEach((key) => window.localStorage.removeItem(key));
  } catch {
    // Nothing to clear when storage is unavailable.
  }
}

export function explorerHref(state: TabsState): string {
  const tab = activeTab(state);
  const params = new URLSearchParams(tab.query);
  params.set(TAB_PARAM, tab.id);
  return `/explorer?${params.toString()}`;
}

export function ExplorerTabsProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const { user } = useAuth();
  const { active, loading } = useConnections();
  const storageKey =
    !loading && user && active ? `${STORAGE_PREFIX}${user.id}.${active.id}` : null;

  const [state, setState] = useState<TabsState>(() => blankState(newTabId()));
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [dirtyIds, setDirtyIds] = useState<ReadonlySet<string>>(() => new Set());
  const [pendingConfirm, setPendingConfirm] = useState<PendingConfirm | null>(null);
  const stateRef = useRef(state);
  const dirtyRef = useRef<ReadonlySet<string>>(dirtyIds);
  const keyRef = useRef<string | null>(null);

  useEffect(() => {
    keyRef.current = storageKey;
    dirtyRef.current = new Set();
    setDirtyIds(dirtyRef.current);
    if (storageKey === null) {
      setLoadedKey(null);
      return;
    }
    const restored = readStored(storageKey) ?? blankState(newTabId());
    stateRef.current = restored;
    setState(restored);
    setLoadedKey(storageKey);
  }, [storageKey]);

  const commit = useCallback((next: TabsState) => {
    if (next === stateRef.current) return;
    stateRef.current = next;
    setState(next);
    if (keyRef.current) writeStored(keyRef.current, next);
  }, []);

  const writeUrl = useCallback(
    (next: TabsState, mode: 'push' | 'replace') => {
      router[mode](explorerHref(next), { scroll: false });
    },
    [router],
  );

  const confirm = useCallback((ids: string[]): Promise<boolean> => {
    const dirty = ids.filter((id) => dirtyRef.current.has(id));
    if (dirty.length === 0) return Promise.resolve(true);
    const labels = dirty.map((id) =>
      tabLabel(stateRef.current.tabs.find((tab) => tab.id === id)?.query ?? ''),
    );
    return new Promise((resolve) => setPendingConfirm({ labels, resolve }));
  }, []);

  const settleConfirm = useCallback(
    (confirmed: boolean) => {
      pendingConfirm?.resolve(confirmed);
      setPendingConfirm(null);
    },
    [pendingConfirm],
  );

  const applyWithConfirm = useCallback(
    async (next: TabsState, force: boolean): Promise<boolean> => {
      const before = stateRef.current;
      if (!force && !(await confirm(changedTabIds(before, next)))) return false;
      if (stateRef.current !== before) return false;
      commit(next);
      return true;
    },
    [commit, confirm],
  );

  const openInActive = useCallback(
    async (query: string) => {
      const current = stateRef.current;
      const next = openInTab(current, current.activeId, query, true);
      if (await applyWithConfirm(next, false)) writeUrl(next, 'push');
    },
    [applyWithConfirm, writeUrl],
  );

  const openInNew = useCallback(
    (query: string) => {
      const { state: next, outcome } = openInNewTab(stateRef.current, query, newTabId());
      if (outcome === 'limit') return;
      commit(next);
      writeUrl(next, 'push');
    },
    [commit, writeUrl],
  );

  const canOpenInNew = useCallback((query: string) => canOpenInNewTab(state, query), [state]);

  const addBlank = useCallback(() => {
    const next = addBlankTab(stateRef.current, newTabId());
    if (next === stateRef.current) return;
    commit(next);
    writeUrl(next, 'push');
  }, [commit, writeUrl]);

  const activateTab = useCallback(
    (id: string) => {
      const next = activate(stateRef.current, id);
      if (next === stateRef.current) return;
      commit(next);
      writeUrl(next, 'push');
    },
    [commit, writeUrl],
  );

  const close = useCallback(
    async (mode: CloseMode, id: string) => {
      const ids = tabsToClose(stateRef.current, mode, id);
      if (ids.length === 0 || !(await confirm(ids))) return;
      const next = closeTabs(stateRef.current, ids, newTabId());
      commit(next);
      writeUrl(next, 'replace');
    },
    [commit, confirm, writeUrl],
  );

  const navigateTab = useCallback(
    async (id: string, query: string, options: NavigateOptions = {}) => {
      const current = stateRef.current;
      if (id !== current.activeId) {
        // A save or drop that finishes in a background tab updates that tab without taking focus.
        const duplicate = findTabByObject(current, query);
        if (!duplicate || duplicate.id === id) commit(setTabQuery(current, id, query));
        return;
      }
      const next = openInTab(current, id, query, false);
      if (!(await applyWithConfirm(next, options.force ?? false))) return;
      writeUrl(next, options.replace ? 'replace' : 'push');
    },
    [applyWithConfirm, commit, writeUrl],
  );

  const forgetObject = useCallback(
    (query: string) => {
      const before = stateRef.current;
      const next = clearObject(before, query);
      if (next === before) return;
      commit(next);
      if (pathname.startsWith('/explorer') && changedTabIds(before, next).includes(next.activeId)) {
        writeUrl(next, 'replace');
      }
    },
    [commit, pathname, writeUrl],
  );

  const syncFromUrl = useCallback(
    async (search: string) => {
      const params = new URLSearchParams(search);
      const tabId = params.get(TAB_PARAM);
      const query = normalizeQuery(params);
      const current = stateRef.current;
      const step = tabId ? fromHistory(current, tabId, query) : null;

      if (step) {
        const applied = await applyWithConfirm(step.state, !step.needsConfirm);
        // Cancelled, or redirected to the tab that already holds the object: the address must
        // match what is on screen again.
        if (!applied || step.state.activeId !== tabId) writeUrl(stateRef.current, 'replace');
        return;
      }
      if (!query) {
        writeUrl(current, 'replace');
        return;
      }
      const next = openInTab(current, current.activeId, query, true);
      writeUrl((await applyWithConfirm(next, false)) ? next : stateRef.current, 'replace');
    },
    [applyWithConfirm, commit, writeUrl],
  );

  const setDirty = useCallback((id: string, dirty: boolean) => {
    if (dirtyRef.current.has(id) === dirty) return;
    const next = new Set(dirtyRef.current);
    if (dirty) next.add(id);
    else next.delete(id);
    dirtyRef.current = next;
    setDirtyIds(next);
  }, []);

  const confirmDiscardAll = useCallback(
    () => confirm(Array.from(dirtyRef.current)),
    [confirm],
  );

  const value = useMemo(
    () => ({
      state,
      ready: storageKey !== null && loadedKey === storageKey,
      dirtyIds,
      openInActive,
      openInNew,
      canOpenInNew,
      addBlank,
      activateTab,
      close,
      navigateTab,
      forgetObject,
      syncFromUrl,
      setDirty,
      confirmDiscardAll,
    }),
    [
      state,
      storageKey,
      loadedKey,
      dirtyIds,
      openInActive,
      openInNew,
      canOpenInNew,
      addBlank,
      activateTab,
      close,
      navigateTab,
      forgetObject,
      syncFromUrl,
      setDirty,
      confirmDiscardAll,
    ],
  );

  return (
    <ExplorerTabsContext.Provider value={value}>
      {children}
      {pendingConfirm && (
        <UnsavedChangesDialog
          tabLabels={pendingConfirm.labels}
          onCancel={() => settleConfirm(false)}
          onConfirm={() => settleConfirm(true)}
        />
      )}
    </ExplorerTabsContext.Provider>
  );
}

export function useExplorerTabs(): ExplorerTabsContextValue {
  const context = useContext(ExplorerTabsContext);
  if (!context) throw new Error('useExplorerTabs deve ser usado dentro de ExplorerTabsProvider');
  return context;
}

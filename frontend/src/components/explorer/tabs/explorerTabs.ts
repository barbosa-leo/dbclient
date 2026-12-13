export const MAX_TABS = 10;
export const TAB_PARAM = 'aba';

export interface ExplorerTab {
  id: string;
  query: string;
}

export interface TabsState {
  tabs: ExplorerTab[];
  activeId: string;
}

export type OpenOutcome = 'opened' | 'activated' | 'limit';

export function normalizeQuery(query: string | URLSearchParams): string {
  const params = new URLSearchParams(query);
  params.delete(TAB_PARAM);
  const entries = Array.from(params.entries()).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return new URLSearchParams(entries).toString();
}

export function objectKey(query: string): string | null {
  const params = new URLSearchParams(query);
  const schema = params.get('schema');
  if (!schema) return null;
  const category = params.get('category');
  if (params.get('create') === '1') {
    return category ? `create\u0000${schema}\u0000${category}` : null;
  }
  const table = params.get('table');
  const item = params.get('item');
  if (table) {
    const kind = params.get('kind');
    const tabular =
      category ?? (kind === 'view' || kind === 'materialized_view' ? 'views' : 'tables');
    return `object\u0000${schema}\u0000${tabular}\u0000${table}`;
  }
  if (item && category) return `object\u0000${schema}\u0000${category}\u0000${item}`;
  return null;
}

export function blankState(id: string): TabsState {
  return { tabs: [{ id, query: '' }], activeId: id };
}

export function activeTab(state: TabsState): ExplorerTab {
  return state.tabs.find((tab) => tab.id === state.activeId) ?? state.tabs[0]!;
}

export function findTabByObject(state: TabsState, query: string): ExplorerTab | null {
  const key = objectKey(query);
  if (key === null) return null;
  return state.tabs.find((tab) => objectKey(tab.query) === key) ?? null;
}

export function canOpenInNewTab(state: TabsState, query: string): boolean {
  return findTabByObject(state, query) !== null || state.tabs.length < MAX_TABS;
}

export function activate(state: TabsState, id: string): TabsState {
  if (state.activeId === id || !state.tabs.some((tab) => tab.id === id)) return state;
  return { ...state, activeId: id };
}

export function setTabQuery(state: TabsState, id: string, query: string): TabsState {
  const normalized = normalizeQuery(query);
  return {
    ...state,
    tabs: state.tabs.map((tab) => (tab.id === id ? { ...tab, query: normalized } : tab)),
  };
}

// The object may already live in another tab; it moves there instead of duplicating.
// keepExisting leaves that tab's view (Dados/Estrutura, filters) as it was.
export function openInTab(
  state: TabsState,
  id: string,
  query: string,
  keepExisting: boolean,
): TabsState {
  const existing = findTabByObject(state, query);
  if (existing) {
    const activated = activate(state, existing.id);
    return keepExisting ? activated : setTabQuery(activated, existing.id, query);
  }
  return activate(setTabQuery(state, id, query), id);
}

function withoutView(query: string): string {
  const params = new URLSearchParams(query);
  params.delete('tab');
  return normalizeQuery(params);
}

export interface HistoryStep {
  state: TabsState;
  // False when the step only switches tabs or flips the Data/Structure view, which never asks.
  needsConfirm: boolean;
}

// Back/forward lands on a URL saved for tab `id`. Returns null when that tab no longer exists.
export function fromHistory(state: TabsState, id: string, query: string): HistoryStep | null {
  const target = state.tabs.find((tab) => tab.id === id);
  if (!target) return null;
  const normalized = normalizeQuery(query);
  if (normalizeQuery(target.query) === normalized) return { state: activate(state, id), needsConfirm: false };
  const existing = findTabByObject(state, normalized);
  if (existing && existing.id !== id) {
    // The object moved to another tab since this entry was saved: go there instead of duplicating it.
    return { state: activate(state, existing.id), needsConfirm: false };
  }
  return {
    state: activate(setTabQuery(state, id, normalized), id),
    needsConfirm: withoutView(target.query) !== withoutView(normalized),
  };
}

export function changedTabIds(before: TabsState, after: TabsState): string[] {
  const previous = new Map(before.tabs.map((tab) => [tab.id, tab.query]));
  return after.tabs
    .filter((tab) => previous.has(tab.id) && previous.get(tab.id) !== tab.query)
    .map((tab) => tab.id);
}

export function tabCategory(query: string): string | null {
  const params = new URLSearchParams(query);
  if (!params.get('schema')) return null;
  const category = params.get('category');
  if (category) return category;
  return params.get('table') ? 'tables' : null;
}

const createLabels: Record<string, string> = {
  tables: 'Nova tabela',
  views: 'Nova view',
  procedures: 'Nova procedure',
  functions: 'Nova function',
  triggers: 'Nova trigger',
};

export function tabLabel(query: string): string {
  const params = new URLSearchParams(query);
  const schema = params.get('schema');
  if (!schema || objectKey(query) === null) return 'Nova aba';
  if (params.get('create') === '1') {
    return `${createLabels[params.get('category') ?? ''] ?? 'Novo objeto'} · ${schema}`;
  }
  return `${schema}.${params.get('table') ?? params.get('item') ?? ''}`;
}

export function openInNewTab(
  state: TabsState,
  query: string,
  newId: string,
): { state: TabsState; outcome: OpenOutcome } {
  const existing = findTabByObject(state, query);
  if (existing) return { state: activate(state, existing.id), outcome: 'activated' };
  if (state.tabs.length >= MAX_TABS) return { state, outcome: 'limit' };
  return {
    state: { tabs: [...state.tabs, { id: newId, query: normalizeQuery(query) }], activeId: newId },
    outcome: 'opened',
  };
}

export function addBlankTab(state: TabsState, newId: string): TabsState {
  if (state.tabs.length >= MAX_TABS) return state;
  return { tabs: [...state.tabs, { id: newId, query: '' }], activeId: newId };
}

export function tabsToClose(
  state: TabsState,
  mode: 'one' | 'all' | 'right' | 'left',
  id: string,
): string[] {
  const index = state.tabs.findIndex((tab) => tab.id === id);
  if (index < 0) return [];
  switch (mode) {
    case 'one':
      return [id];
    case 'all':
      return state.tabs.map((tab) => tab.id);
    case 'right':
      return state.tabs.slice(index + 1).map((tab) => tab.id);
    case 'left':
      return state.tabs.slice(0, index).map((tab) => tab.id);
  }
}

export function closeTabs(state: TabsState, ids: string[], blankId: string): TabsState {
  if (ids.length === 0) return state;
  const closing = new Set(ids);
  const remaining = state.tabs.filter((tab) => !closing.has(tab.id));
  if (remaining.length === 0) return blankState(blankId);
  if (!closing.has(state.activeId)) return { tabs: remaining, activeId: state.activeId };

  const activeIndex = state.tabs.findIndex((tab) => tab.id === state.activeId);
  const after = state.tabs.slice(activeIndex + 1).find((tab) => !closing.has(tab.id));
  const before = state.tabs
    .slice(0, activeIndex)
    .reverse()
    .find((tab) => !closing.has(tab.id));
  return { tabs: remaining, activeId: (after ?? before ?? remaining[0]!).id };
}

export function clearObject(state: TabsState, query: string): TabsState {
  const target = findTabByObject(state, query);
  if (!target) return state;
  const schema = new URLSearchParams(query).get('schema') ?? '';
  return setTabQuery(state, target.id, schema ? `schema=${encodeURIComponent(schema)}` : '');
}

export function parseState(raw: string | null): TabsState | null {
  if (!raw) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (typeof value !== 'object' || value === null) return null;
    const { tabs, activeId } = value as { tabs?: unknown; activeId?: unknown };
    if (!Array.isArray(tabs) || typeof activeId !== 'string') return null;
    const valid: ExplorerTab[] = [];
    const seen = new Set<string>();
    for (const entry of tabs) {
      if (typeof entry !== 'object' || entry === null) continue;
      const { id, query } = entry as { id?: unknown; query?: unknown };
      if (typeof id !== 'string' || typeof query !== 'string' || seen.has(id)) continue;
      seen.add(id);
      valid.push({ id, query: normalizeQuery(query) });
      if (valid.length === MAX_TABS) break;
    }
    if (valid.length === 0) return null;
    return { tabs: valid, activeId: seen.has(activeId) ? activeId : valid[0]!.id };
  } catch {
    return null;
  }
}

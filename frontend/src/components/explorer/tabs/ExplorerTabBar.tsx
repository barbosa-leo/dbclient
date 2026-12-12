'use client';

import type { MouseEvent as ReactMouseEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CategoryIcon } from '@/components/explorer/CategoryIcon';
import type { SchemaCategoryKey } from '@/services/explorer';
import { MAX_TABS, tabCategory, tabLabel, tabsToClose } from './explorerTabs';
import { useExplorerTabs } from './ExplorerTabsProvider';

interface TabMenuState {
  x: number;
  y: number;
  tabId: string;
}

const MENU_WIDTH = 200;
const MENU_HEIGHT = 4 * 30 + 8;

function isCategory(value: string | null): value is SchemaCategoryKey {
  return (
    value === 'tables' ||
    value === 'views' ||
    value === 'procedures' ||
    value === 'functions' ||
    value === 'triggers'
  );
}

export function ExplorerTabBar() {
  const { state, dirtyIds, activateTab, addBlank, close } = useExplorerTabs();
  const [menu, setMenu] = useState<TabMenuState | null>(null);
  const activeRef = useRef<HTMLDivElement>(null);
  const atLimit = state.tabs.length >= MAX_TABS;

  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [state.activeId]);

  useEffect(() => {
    if (!menu) return;
    function closeMenu() {
      setMenu(null);
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') setMenu(null);
    }
    window.addEventListener('click', closeMenu);
    window.addEventListener('contextmenu', closeMenu);
    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('resize', closeMenu);
    return () => {
      window.removeEventListener('click', closeMenu);
      window.removeEventListener('contextmenu', closeMenu);
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('resize', closeMenu);
    };
  }, [menu]);

  function openMenu(event: ReactMouseEvent, tabId: string) {
    event.preventDefault();
    event.stopPropagation();
    setMenu({ x: event.clientX, y: event.clientY, tabId });
  }

  function runMenuAction(mode: 'one' | 'all' | 'right' | 'left') {
    if (!menu) return;
    const tabId = menu.tabId;
    setMenu(null);
    void close(mode, tabId);
  }

  const menuItems: { mode: 'one' | 'all' | 'right' | 'left'; label: string }[] = [
    { mode: 'one', label: 'Fechar' },
    { mode: 'all', label: 'Fechar todas' },
    { mode: 'right', label: 'Fechar todas à direita' },
    { mode: 'left', label: 'Fechar todas à esquerda' },
  ];

  return (
    <div className="flex items-center gap-2 border-b border-line pb-2">
      <div
        role="tablist"
        aria-label="Abas do Explorar"
        className="flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
      >
        {state.tabs.map((tab) => {
          const selected = tab.id === state.activeId;
          const label = tabLabel(tab.query);
          const category = tabCategory(tab.query);
          const dirty = dirtyIds.has(tab.id);
          return (
            <div
              key={tab.id}
              ref={selected ? activeRef : undefined}
              onContextMenu={(event) => openMenu(event, tab.id)}
              className={`group flex max-w-56 shrink-0 items-center rounded-md border text-xs transition-colors ${
                selected
                  ? 'border-line-strong bg-panel text-ink shadow-card'
                  : 'border-transparent text-ink-muted hover:bg-muted hover:text-ink'
              }`}
            >
              <button
                type="button"
                role="tab"
                id={`explorer-tab-${tab.id}`}
                aria-selected={selected}
                aria-controls={`explorer-panel-${tab.id}`}
                title={label}
                onClick={() => activateTab(tab.id)}
                className="flex min-w-0 cursor-pointer items-center gap-1.5 py-1.5 pr-1 pl-2.5 font-mono text-[11px]"
              >
                {isCategory(category) ? (
                  <CategoryIcon category={category} />
                ) : (
                  <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true" className="h-3 w-3 shrink-0 opacity-75">
                    <rect x="2.5" y="2.5" width="11" height="11" rx="2" />
                  </svg>
                )}
                <span className="truncate">{label}</span>
                {dirty && (
                  <span
                    aria-label="Alterações não salvas"
                    title="Alterações não salvas"
                    className="h-1.5 w-1.5 shrink-0 rounded-full bg-cta"
                  />
                )}
              </button>
              <button
                type="button"
                aria-label={`Fechar aba ${label}`}
                title="Fechar aba"
                onClick={() => void close('one', tab.id)}
                className="mr-1 flex h-4 w-4 shrink-0 cursor-pointer items-center justify-center rounded text-ink-muted transition-colors hover:bg-muted hover:text-ink"
              >
                <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true" className="h-2.5 w-2.5">
                  <path d="m4 4 8 8M12 4l-8 8" strokeLinecap="round" />
                </svg>
              </button>
            </div>
          );
        })}
      </div>

      <div className="flex shrink-0 items-center gap-2">
        {atLimit && (
          <span role="status" className="text-[11px] font-medium text-ink-muted">
            Limite de {MAX_TABS} abas
          </span>
        )}
        <button
          type="button"
          aria-label="Nova aba"
          title={atLimit ? `Limite de ${MAX_TABS} abas` : 'Nova aba'}
          disabled={atLimit}
          onClick={addBlank}
          className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-md border border-line bg-panel text-ink-muted shadow-card transition-colors hover:bg-muted hover:text-ink disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:bg-panel"
        >
          <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.75" aria-hidden="true" className="h-3.5 w-3.5">
            <path d="M8 3.5v9M3.5 8h9" strokeLinecap="round" />
          </svg>
        </button>
      </div>

      {menu &&
        createPortal(
          <div
            role="menu"
            style={{
              top: Math.max(8, Math.min(menu.y, window.innerHeight - MENU_HEIGHT - 8)),
              left: Math.max(8, Math.min(menu.x, window.innerWidth - MENU_WIDTH - 8)),
            }}
            onClick={(event) => event.stopPropagation()}
            className="fixed z-50 min-w-[200px] rounded-lg border border-line bg-panel p-1 shadow-card"
          >
            {menuItems.map(({ mode, label }) => {
              const disabled = tabsToClose(state, mode, menu.tabId).length === 0;
              return (
                <button
                  key={mode}
                  type="button"
                  role="menuitem"
                  disabled={disabled}
                  onClick={() => runMenuAction(mode)}
                  className="flex w-full cursor-pointer items-center rounded-md px-2.5 py-1.5 text-left text-xs font-medium text-ink transition-colors hover:bg-muted disabled:cursor-not-allowed disabled:text-ink-muted disabled:hover:bg-transparent"
                >
                  {label}
                </button>
              );
            })}
          </div>,
          document.body,
        )}
    </div>
  );
}

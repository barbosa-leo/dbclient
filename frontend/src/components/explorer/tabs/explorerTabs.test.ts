import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MAX_TABS,
  addBlankTab,
  blankState,
  canOpenInNewTab,
  clearObject,
  closeTabs,
  fromHistory,
  objectKey,
  openInNewTab,
  openInTab,
  parseState,
  tabsToClose,
} from './explorerTabs';
import type { TabsState } from './explorerTabs';

const users = 'schema=public&category=tables&table=users&kind=table';
const orders = 'schema=public&category=tables&table=orders&kind=table';
const fn = 'schema=public&category=functions&item=calc(integer)';

function stateWith(queries: string[], activeIndex = 0): TabsState {
  const tabs = queries.map((query, index) => ({ id: `t${index}`, query }));
  return { tabs, activeId: tabs[activeIndex]!.id };
}

test('identity ignores the view, filters and parameter order', () => {
  assert.equal(
    objectKey(`${users}&tab=structure&filter_id=%3D1`),
    objectKey('kind=table&table=users&category=tables&schema=public'),
  );
  assert.notEqual(objectKey(users), objectKey(orders));
  assert.notEqual(
    objectKey(users),
    objectKey('schema=other&category=tables&table=users&kind=table'),
  );
  assert.equal(objectKey('schema=public'), null);
  assert.equal(objectKey(''), null);
  assert.notEqual(objectKey(fn), objectKey('schema=public&category=procedures&item=calc(integer)'));
});

test('opening an object already open in another tab goes to that tab', () => {
  const state = stateWith([`${users}&tab=structure`, orders], 1);
  const viaClick = openInTab(state, 't1', users, true);
  assert.equal(viaClick.activeId, 't0');
  assert.equal(viaClick.tabs.length, 2);
  assert.match(viaClick.tabs[0]!.query, /tab=structure/);
  assert.match(viaClick.tabs[1]!.query, /table=orders/);

  const viaForeignKey = openInTab(state, 't1', `${users}&tab=data&filter_id=%3D7`, false);
  assert.equal(viaForeignKey.activeId, 't0');
  assert.match(viaForeignKey.tabs[0]!.query, /filter_id=%3D7/);

  const viaNewTab = openInNewTab(state, users, 'new');
  assert.equal(viaNewTab.outcome, 'activated');
  assert.equal(viaNewTab.state.tabs.length, 2);
  assert.equal(viaNewTab.state.activeId, 't0');
});

test('left click replaces the content of the active tab', () => {
  const next = openInTab(stateWith([users, '']), 't0', orders, true);
  assert.equal(next.activeId, 't0');
  assert.match(next.tabs[0]!.query, /table=orders/);
});

test('the eleventh tab is refused', () => {
  const full = stateWith(Array.from({ length: MAX_TABS }, (_, i) => `schema=s&category=tables&table=t${i}`));
  assert.equal(openInNewTab(full, fn, 'new').outcome, 'limit');
  assert.equal(addBlankTab(full, 'new'), full);
  assert.equal(canOpenInNewTab(full, fn), false);
  assert.equal(canOpenInNewTab(full, 'schema=s&category=tables&table=t3'), true);
  const opened = openInNewTab(stateWith([users]), fn, 'new');
  assert.equal(opened.outcome, 'opened');
  assert.equal(opened.state.activeId, 'new');
});

test('close variants pick the tabs on each side', () => {
  const state = stateWith(['a=1', 'a=2', 'a=3', 'a=4'], 1);
  assert.deepEqual(tabsToClose(state, 'one', 't1'), ['t1']);
  assert.deepEqual(tabsToClose(state, 'right', 't1'), ['t2', 't3']);
  assert.deepEqual(tabsToClose(state, 'left', 't1'), ['t0']);
  assert.deepEqual(tabsToClose(state, 'all', 't1'), ['t0', 't1', 't2', 't3']);
  assert.deepEqual(tabsToClose(state, 'left', 't0'), []);
});

test('closing the active tab moves to its neighbour and never leaves zero tabs', () => {
  const state = stateWith(['a=1', 'a=2', 'a=3'], 1);
  assert.equal(closeTabs(state, ['t1'], 'b').activeId, 't2');
  assert.equal(closeTabs(state, ['t1', 't2'], 'b').activeId, 't0');
  assert.equal(closeTabs(state, ['t0'], 'b').activeId, 't1');
  assert.deepEqual(closeTabs(state, ['t0', 't1', 't2'], 'b'), blankState('b'));
});

test('dropping an object leaves its tab on the schema only', () => {
  const next = clearObject(stateWith([users, orders]), 'schema=public&category=tables&table=orders');
  assert.equal(next.tabs[1]!.query, 'schema=public');
  assert.equal(next.tabs[0]!.query, stateWith([users]).tabs[0]!.query);
});

test('stored state is validated', () => {
  assert.equal(parseState('nope'), null);
  assert.equal(parseState(JSON.stringify({ tabs: [], activeId: 'x' })), null);
  const parsed = parseState(
    JSON.stringify({ tabs: [{ id: 'a', query: 'b=2&a=1' }, { id: 'a', query: '' }, 3], activeId: 'gone' }),
  );
  assert.deepEqual(parsed, { tabs: [{ id: 'a', query: 'a=1&b=2' }], activeId: 'a' });
});

test('back/forward asks only when it changes the object shown in a tab', () => {
  const state = stateWith([orders, users], 1);

  const switchOnly = fromHistory(state, 't0', orders);
  assert.equal(switchOnly?.state.activeId, 't0');
  assert.equal(switchOnly?.needsConfirm, false);

  const viewOnly = fromHistory(state, 't1', `${users}&tab=structure`);
  assert.equal(viewOnly?.needsConfirm, false);
  assert.match(viewOnly!.state.tabs[1]!.query, /tab=structure/);

  const otherObject = fromHistory(state, 't0', fn);
  assert.equal(otherObject?.needsConfirm, true);
  assert.equal(otherObject?.state.activeId, 't0');
  assert.match(otherObject!.state.tabs[0]!.query, /item=calc/);

  assert.equal(fromHistory(state, 'gone', orders), null);
});

test('back/forward never duplicates an object already open in another tab', () => {
  // Tab t0 showed users before orders; users has since been opened in t1.
  const state = stateWith([orders, `${users}&tab=structure`], 0);
  const step = fromHistory(state, 't0', users);
  assert.equal(step?.needsConfirm, false);
  assert.equal(step?.state.activeId, 't1');
  assert.match(step!.state.tabs[0]!.query, /table=orders/);
  assert.match(step!.state.tabs[1]!.query, /tab=structure/);
});

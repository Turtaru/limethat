import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';
import { ArchiveFailure } from '../src/lib/errors';

let server: ViteDevServer;
let SystemActivity: typeof import('../src/lib/system-activity.svelte').SystemActivity;
let activityProgress: typeof import('../src/lib/system-activity.svelte').activityProgress;
let Session: typeof import('../src/features/session.svelte').Session;
let sessionKey: typeof import('../src/features/session.svelte').sessionKey;
let ActivityScreen: typeof import('../src/features/SystemActivity.svelte').default;
let ActivityIndicator: typeof import('../src/features/ActivityIndicator.svelte').default;
let render: typeof import('svelte/server').render;

before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  ({ SystemActivity, activityProgress } = await server.ssrLoadModule('/src/lib/system-activity.svelte.ts'));
  ({ Session, sessionKey } = await server.ssrLoadModule('/src/features/session.svelte.ts'));
  ({ default: ActivityScreen } = await server.ssrLoadModule('/src/features/SystemActivity.svelte'));
  ({ default: ActivityIndicator } = await server.ssrLoadModule('/src/features/ActivityIndicator.svelte'));
  ({ render } = await server.ssrLoadModule('svelte/server'));
});
after(async () => { await server?.close(); });

test('operations update their original history entry, including failures', () => {
  const activity = new SystemActivity();
  const first = activity.add('Saving event', 'info', 'running');
  const second = activity.add('Saving label', 'info', 'running');
  activity.finish(first);
  activity.finish(second, 'Folder permission was lost.');
  assert.equal(activity.entries.length, 2);
  assert.equal(activity.entries[0].status, 'complete');
  assert.equal(activity.entries[1].status, 'failed');
  assert.equal(activity.entries[1].level, 'error');
  assert.match(activity.entries[1].message, /Folder permission was lost/);
  assert.ok(activity.entries.every(entry => Number.isFinite(entry.time)));
});

test('reading history does not resolve issues; source recovery does', () => {
  const session = new Session();
  const activity = session.activity;
  const issue = { key: 'archive', message: 'Reconnect archive.', level: 'error' as const };
  activity.syncIssues([issue]);
  render(ActivityScreen, { context: new Map([[sessionKey, session]]) });
  activity.syncIssues([issue]);
  assert.equal(activity.issues.length, 1);
  assert.equal(activity.entries.length, 1);
  const entries = activity.entries;
  activity.syncIssues([issue]);
  assert.equal(activity.entries, entries);
  activity.syncIssues([{ ...issue, message: 'Read access was lost.' }]);
  assert.equal(activity.entries.length, 1);
  assert.equal(activity.entries[0].message, 'Read access was lost.');
  activity.syncIssues([]);
  assert.equal(activity.issues.length, 0);
  assert.equal(activity.entries[0].status, 'resolved');
  activity.syncIssues([issue]);
  assert.equal(activity.entries.length, 2);
});

test('known progress uses completed of total; enumeration and unrelated operations are indeterminate', () => {
  const load = { phase: 'reading', read: 12, total: 80 };
  assert.deepEqual(activityProgress('opening', load, null), { value: 12, total: 80, message: 'Checking events · 12 of 80' });
  assert.equal(activityProgress('opening', { ...load, phase: 'enumerating' }, null), null);
  assert.equal(activityProgress('opening', { ...load, total: 0 }, null), null);
  assert.equal(activityProgress('saving', load, null), null);
  assert.equal(activityProgress('refreshing', load, null), null);
  assert.equal(activityProgress(null, load, { processed: 10, total: 20 }), null);
  assert.deepEqual(activityProgress('creating thumbnails', load, { processed: 10, total: 20 }), {
    value: 10, total: 20, message: 'Processing pictures · 10 of 20',
  });
});

test('session notices are logged even when repeated; history is isolated per session', () => {
  const session = new Session();
  session.notice = 'Saved.';
  session.notice = 'Saved.';
  session.notify('Theme preference was not remembered.', 'warning');
  assert.equal(session.notice, 'Theme preference was not remembered.');
  assert.equal(session.activity.entries.length, 3);
  assert.equal(session.activity.entries[2].level, 'warning');
  assert.equal(new Session().activity.entries.length, 0);
});

test('activity page shows history without duplicated archive management or disclosures', () => {
  const session = new Session();
  const id = session.activity.add('Checking archive', 'info', 'running');
  session.activity.finish(id);
  const body = render(ActivityScreen, { context: new Map([[sessionKey, session]]) }).body;
  assert.match(body, /<h1[^>]*>System activity/);
  assert.match(body, /<a(?=[^>]*class="ui-back-link\b)(?=[^>]*href="#\/settings")[^>]*>/);
  assert.doesNotMatch(body, /<dialog|ui-activity-button/);
  assert.match(body, /No activity running/);
  assert.match(body, /Checking archive/);
  assert.match(body, /Completed/);
  assert.doesNotMatch(body, /<details|<summary|aria-expanded|Archive tools|Close archive/);
  assert.doesNotMatch(body, /Refresh archive|Show loading details|Archive connection and recovery|Close system activity/);
  assert.doesNotMatch(body, /info · complete|Current activity/);
});

test('activity errors and draft recovery links remain visible before history', () => {
  const session = new Session();
  session.activity.syncIssues([{ key: 'save:/events/new', message: 'Save failed. Draft preserved.', level: 'error', href: '#/events/new' }]);
  const body = render(ActivityScreen, { context: new Map([[sessionKey, session]]) }).body;
  assert.match(body, /Needs attention/);
  assert.match(body, /Save failed. Draft preserved./);
  assert.match(body, /href="#\/events\/new"/);
  assert.match(body, /Return to preserved draft/);
  assert.ok(body.indexOf('Return to preserved draft') < body.indexOf('<h2>History'));
});

test('activity file failures and recovery paths are static content, with archive actions linked to Settings', () => {
  const session = new Session();
  session.workspace.summary = { manifest: {}, tagsSource: '[]', labels: [], events: [], warnings: [], unreadableEvents: [{ path: 'moments/unreadable.md', message: 'Invalid event.' }] };
  session.workspace.thumbnailProgress = { total: 1, processed: 1, created: 0, skipped: 0, failures: [{ path: 'attachments/broken.jpg', message: 'Invalid picture.' }] };
  session.workspace.error = new ArchiveFailure('partial-change', 'Inspect the archive.', ['moments/affected.md'], ['backups/recovery.md']);
  session.activity.syncIssues([{ key: 'archive', message: 'Inspect the archive.', level: 'error' }]);
  const body = render(ActivityScreen, { context: new Map([[sessionKey, session]]) }).body;
  for (const path of ['moments/unreadable.md', 'attachments/broken.jpg', 'moments/affected.md', 'backups/recovery.md']) assert.ok(body.includes(path));
  assert.match(body, /Open archive settings/);
  assert.match(body, /Last thumbnail run/);
  assert.doesNotMatch(body, /<details|<summary|aria-expanded|Refresh archive|Close archive/);
});

test('activity indicator links to the page and disappears once work finishes', () => {
  const session = new Session();
  const context = new Map([[sessionKey, session]]);
  session.workspace.operation = 'opening';
  const busy = render(ActivityIndicator, { context }).body;
  assert.match(busy, /<a[^>]*href="#\/activity"/);
  assert.doesNotMatch(busy, /aria-haspopup|<dialog/);
  session.workspace.operation = null;
  assert.doesNotMatch(render(ActivityIndicator, { context }).body, /ui-activity-button/);
});

test('workspace operations preserve failed outcomes in history after busy state clears', async () => {
  const session = new Session();
  await session.workspace.refresh();
  assert.equal(session.workspace.operation, null);
  assert.equal(session.activity.entries.length, 1);
  assert.equal(session.activity.entries[0].status, 'failed');
  assert.match(session.activity.entries[0].message, /Choose an archive folder first/);
});

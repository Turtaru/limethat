import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';
import { MemoryFolder } from './memory-folder';
import { newEvent } from '../src/lib/archive-format';

let server: ViteDevServer;
let Session: typeof import('../src/features/session.svelte').Session;
let sessionKey: typeof import('../src/features/session.svelte').sessionKey;
let Settings: typeof import('../src/features/Settings.svelte').default;
let AdvancedSettings: typeof import('../src/features/AdvancedSettings.svelte').default;
let render: typeof import('svelte/server').render;

before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  ({ Session, sessionKey } = await server.ssrLoadModule('/src/features/session.svelte.ts'));
  ({ default: Settings } = await server.ssrLoadModule('/src/features/Settings.svelte'));
  ({ default: AdvancedSettings } = await server.ssrLoadModule('/src/features/AdvancedSettings.svelte'));
  ({ render } = await server.ssrLoadModule('svelte/server'));
});
after(async () => { await server?.close(); });

async function fixture() {
  const { Archive } = await server.ssrLoadModule('/src/lib/archive.ts');
  const archive = new Archive(new MemoryFolder('My journal').handle());
  await archive.initialize();
  const session = new Session();
  session.workspace.capability.supported = true;
  session.workspace.archive = archive;
  session.workspace.summary = await archive.load();
  session.workspace.state = 'ready';
  session.workspace.permission = 'granted';
  return session;
}

function markup(session: InstanceType<typeof Session>, Page = Settings) {
  return render(Page, { context: new Map([[sessionKey, session]]) }).body;
}

test('settings starts with everyday controls and leaves advanced tools unrendered', async () => {
  const body = markup(await fixture());
  assert.match(body, /My journal/);
  assert.match(body, /Connected/);
  assert.match(body, /Refresh archive/);
  assert.match(body, /Close archive/);
  assert.match(body, /<label[^>]*>Theme<\/label>/);
  assert.match(body, /System activity/);
  assert.match(body, /<a[^>]*href="#\/activity"/);
  assert.match(body, /<a[^>]*href="#\/settings\/advanced"/);
  assert.doesNotMatch(body, /<details|<summary|aria-expanded|Show loading details/);
  assert.doesNotMatch(body, /Clear event cache|Clear picture cache|Create missing thumbnails|Loading diagnostics report/);
  assert.doesNotMatch(body, /IndexedDB|MiB|View progress and results|Open system activity/);
});

test('Advanced renders maintenance, migration, and diagnostics as static sections', async () => {
  const session = await fixture();
  const event = newEvent();
  event.metadata.related_events = [event.id];
  session.workspace.summary!.events.push(event);
  const body = markup(session, AdvancedSettings);
  assert.match(body, /<h1[^>]*>Advanced/);
  assert.match(body, /<a(?=[^>]*class="ui-back-link\b)(?=[^>]*href="#\/settings")[^>]*>/);
  assert.match(body, /Device storage/);
  assert.match(body, /Clear event cache/);
  assert.match(body, /Clear picture cache/);
  assert.match(body, /Archive maintenance/);
  assert.match(body, /Create missing thumbnails/);
  assert.match(body, /Diagnostics/);
  assert.match(body, /Loading diagnostics report/);
  assert.match(body, /Convert related events to tags/);
  assert.doesNotMatch(body, /<dialog|<details|<summary|aria-expanded|Show loading details|>Theme</);
});

test('migration recovery stays visible on both settings pages and permission failures remain actionable', async () => {
  const session = await fixture();
  session.workspace.translationRecovery = true;
  session.workspace.summary = null;
  const recovery = markup(session);
  assert.match(recovery, /Roll back unfinished migration/);
  assert.ok(recovery.indexOf('Roll back unfinished migration') < recovery.indexOf('href="#/settings/advanced"'));
  const advancedRecovery = markup(session, AdvancedSettings);
  assert.match(advancedRecovery, /Roll back unfinished migration/);
  assert.ok(advancedRecovery.indexOf('Roll back unfinished migration') < advancedRecovery.indexOf('Device storage'));
  session.workspace.state = 'permission-required';
  const permission = markup(session);
  assert.match(permission, /Permission needed/);
  assert.match(permission, />Reconnect</);
});

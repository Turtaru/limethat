import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';

let server: ViteDevServer;
let render: typeof import('svelte/server').render;
let BackLink: typeof import('../src/lib/ui-kit/ui/BackLink.svelte').default;
let Dialog: typeof import('../src/lib/ui-kit/ui/Dialog.svelte').default;
let children: import('svelte').Snippet;

before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  ({ render } = await server.ssrLoadModule('svelte/server'));
  ({ default: BackLink } = await server.ssrLoadModule('/src/lib/ui-kit/ui/BackLink.svelte'));
  ({ default: Dialog } = await server.ssrLoadModule('/src/lib/ui-kit/ui/Dialog.svelte'));
  const { createRawSnippet } = await server.ssrLoadModule('svelte');
  children = createRawSnippet(() => ({ render: () => '<p>Sample content</p>' }));
});
after(async () => { await server?.close(); });

test('BackLink preserves destinations, restoration hooks, and native link semantics', () => {
  const body = render(BackLink, { props: {
    href: '#/events?q=family', 'data-restore-event-list': true, class: 'extra',
  } }).body;
  assert.match(body, /<a[^>]*href="#\/events\?q=family"/);
  assert.match(body, /data-restore-event-list/);
  assert.match(body, /class="ui-back-link extra"/);
  assert.match(body, /<svg[^>]*aria-hidden="true"/);
  assert.match(body, /<span>Back<\/span>/);
  assert.doesNotMatch(body, /<button|role="button"/);
});

test('dialog Back remains a button with a decorative arrow', () => {
  const body = render(Dialog, { props: { title: 'Labels', children } }).body;
  assert.match(body, /<button[^>]*class="[^"]*ui-back-link[^"]*"/);
  assert.match(body, /<svg[^>]*aria-hidden="true"/);
  assert.match(body, /<span>Back<\/span>/);
});

test('custom dialog close labels and dismissal locks remain intact', () => {
  const body = render(Dialog, { props: { title: 'Picture', closeLabel: 'Close', dismissible: false, children } }).body;
  assert.match(body, /<button[^>]*disabled/);
  assert.match(body, /<span>Close<\/span>/);
  assert.doesNotMatch(body, /<svg|ui-back-link/);
});

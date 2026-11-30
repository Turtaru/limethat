import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createServer, type ViteDevServer } from 'vite';
import { newEvent, parseLabels } from '../src/lib/archive-format';

let server: ViteDevServer;
let render: typeof import('svelte/server').render;
let LabelLink: typeof import('../src/lib/ui-kit/ui/LabelLink.svelte').default;

before(async () => {
  server = await createServer({ server: { middlewareMode: true, hmr: false }, appType: 'custom' });
  ({ render } = await server.ssrLoadModule('svelte/server'));
  ({ default: LabelLink } = await server.ssrLoadModule('/src/lib/ui-kit/ui/LabelLink.svelte'));
});
after(async () => { await server?.close(); });

test('label links retain navigation and use a decorative hash without a picture', () => {
  const body = render(LabelLink, { props: { href: '#/labels/games', name: 'Games' } }).body;
  assert.match(body, /href="#\/labels\/games"/);
  assert.match(body, /class="ui-label-link__symbol" aria-hidden="true">.*#.*<\/span>/);
  assert.match(body, /<span>Games<\/span>/);
  assert.doesNotMatch(body, /<button|<img/);
});

test('label links render an optional decorative picture instead of a hash', async () => {
  const { createRawSnippet } = await server.ssrLoadModule('svelte');
  const picture = createRawSnippet(() => ({ render: () => '<img src="person.jpg" alt="">' }));
  const body = render(LabelLink, { props: { href: '#/labels/person', name: 'Person', picture } }).body;
  assert.match(body, /class="ui-label-link__symbol" aria-hidden="true">.*<img src="person.jpg" alt="">/);
  assert.match(body, /<span>Person<\/span>/);
  assert.doesNotMatch(body, />#</);
});

test('event label pictures resolve canonical lossless IDs and preserve missing-label links', async () => {
  const { Session, sessionKey } = await server.ssrLoadModule('/src/features/session.svelte.ts');
  const { default: Events } = await server.ssrLoadModule('/src/features/Events.svelte');
  const session = new Session();
  const event = newEvent();
  event.tags = [
    { id: '9007199254740993', title: 'Mira', picture: 'attachments/embedded.jpg' },
    { id: 'games', title: 'Games' },
    { id: 'missing', title: 'Embedded only' },
  ];
  session.workspace.summary = {
    manifest: {}, tagsSource: '[]', events: [event], warnings: [], unreadableEvents: [],
    labels: parseLabels('[{"id":9007199254740993,"title":"Mira","picture":"attachments/mira.jpg"},{"id":"games","title":"Games"}]'),
  };
  const body = render(Events, { props: { params: { id: event.id } }, context: new Map([[sessionKey, session]]) }).body;
  assert.match(body, /data-picture-name="mira.jpg"/);
  assert.doesNotMatch(body, /data-picture-name="embedded.jpg"/);
  assert.match(body, /href="#\/labels\/9007199254740993"/);
  assert.match(body, /href="#\/labels\/games"/);
  assert.match(body, /href="#\/labels\/missing"/);
  assert.equal((body.match(/class="ui-label-link__symbol"/g) ?? []).length, 3);
  assert.equal((body.match(/class="ui-archive-picture"/g) ?? []).length, 1);
});

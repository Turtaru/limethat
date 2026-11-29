<script lang="ts">
  import { PageHeading } from '../lib/ui-kit';
  import { activityProgress, operationMessage } from '../lib/system-activity.svelte';
  import { useSession } from './session.svelte';
  import { installation, pwa } from './pwa.svelte';

  const session = useSession();
  const workspace = session.workspace;
  const activity = session.activity;
  const busy = $derived(!!workspace.operation || session.pendingSaves.size > 0 || pwa.activating || installation.state.busy);
  const progress = $derived(activityProgress(workspace.operation, workspace.loadProgress, workspace.thumbnailProgress));
  const currentMessage = $derived(progress?.message ?? (session.pendingSaves.size ? `Saving ${session.pendingSaves.size} ${session.pendingSaves.size === 1 ? 'change' : 'changes'}…` : pwa.activating ? 'Updating app…' : installation.state.busy ? 'Installing app…' : workspace.operation ? `${operationMessage(workspace.operation)}…` : 'No activity running.'));
  const statusLabels = { running: 'In progress', complete: 'Completed', failed: 'Failed', resolved: 'Resolved', message: '' };
</script>

<div class="ui-activity-screen ui-stack">
  <div class="ui-detail-toolbar"><a class="ui-button" href={session.navigation.origin('#/activity', '#/settings')}>← Back</a></div>
  <PageHeading title="System activity" />
  <div class="ui-activity-current ui-stack">
    <p class:ui-muted={!busy}>{currentMessage}</p>
    {#if busy}<progress aria-label={progress?.message ?? 'System activity in progress'} max={progress?.total ?? 1} value={progress?.value}></progress>{/if}
    {#if workspace.snapshotStatus}<p class="ui-muted">{workspace.snapshotStatus === 'cached' ? 'Showing cached events while checking the archive.' : 'The event list is still loading.'} Editing stays disabled until verification finishes.</p>{/if}
    {#if session.pendingSaves.size}<p class="ui-muted">Keep this tab open until saving finishes.</p><ul>{#each [...session.pendingSaves] as [key, save] (key)}<li>{save.title}</li>{/each}</ul>{/if}
  </div>
  {#if activity.issues.length}
    <section class="ui-activity-attention ui-stack">
      <h2>Needs attention</h2>
      <ul class="ui-activity-issues ui-stack" role="list">{#each activity.issues as issue (issue.key)}<li><p class={issue.level === 'error' ? 'ui-error' : 'ui-muted'}>{issue.message}</p>{#if issue.href}<a href={issue.href}>{issue.key.startsWith('save:') ? 'Return to preserved draft' : 'Open Settings'}</a>{/if}</li>{/each}</ul>
      {#if workspace.summary?.unreadableEvents.length}<section class="ui-stack"><h3>Unreadable events</h3><ul class="ui-error">{#each workspace.summary.unreadableEvents as item}<li><code>{item.path}</code>: {item.message}</li>{/each}</ul></section>{/if}
      {#if workspace.thumbnailProgress?.failures.length}<section class="ui-stack"><h3>Failed pictures</h3><ul class="ui-error">{#each workspace.thumbnailProgress.failures as item}<li><code>{item.path}</code>: {item.message}</li>{/each}</ul></section>{/if}
      {#if workspace.error?.affectedPaths.length}<section class="ui-stack"><h3>Possibly affected files</h3><ul>{#each workspace.error.affectedPaths as path}<li><code>{path}</code></li>{/each}</ul></section>{/if}
      {#if workspace.error?.recoveryPaths.length}<section class="ui-stack"><h3>Verified recovery copies</h3><ul>{#each workspace.error.recoveryPaths as path}<li><code>{path}</code></li>{/each}</ul></section>{/if}
      {#if workspace.error || session.reviewRequired || workspace.state === 'permission-required'}<a class="ui-button" href="#/settings">Open archive settings</a>{/if}
    </section>
  {/if}
  <section class="ui-activity-log ui-stack">
    <h2>History</h2>
    <ol class="ui-activity-history" role="list">
      {#each [...activity.entries].reverse() as entry (entry.id)}
        <li>
          <div class="ui-activity-history__message"><span class:ui-error={entry.level === 'error' && entry.status !== 'resolved'}>{entry.message}</span>{#if statusLabels[entry.status] || entry.level !== 'info'}<small>{statusLabels[entry.status] || (entry.level === 'error' ? 'Error' : 'Warning')}</small>{/if}</div>
          <time datetime={new Date(entry.time).toISOString()} title={new Date(entry.time).toLocaleString()}>{new Date(entry.time).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</time>
        </li>
      {:else}<li class="ui-muted">No system messages yet.</li>{/each}
    </ol>
  </section>
  {#if workspace.thumbnailProgress && workspace.operation !== 'creating thumbnails'}
    {@const result = workspace.thumbnailProgress}
    <section class="ui-stack"><h2>Last thumbnail run</h2><p class="ui-muted">{result.processed} of {result.total} pictures processed. {result.created} created, {result.skipped} skipped, {result.failures.length} failed.</p></section>
  {/if}
  <p class="ui-muted ui-activity-footnote">History clears when this tab closes or reloads.</p>
</div>

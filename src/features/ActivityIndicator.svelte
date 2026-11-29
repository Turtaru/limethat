<script lang="ts">
  import { untrack } from 'svelte';
  import { router } from 'svelte-spa-router';
  import { activityProgress, type ActivityIssue } from '../lib/system-activity.svelte';
  import { useSession } from './session.svelte';
  import { installation, pwa } from './pwa.svelte';

  const session = useSession();
  const workspace = session.workspace;
  const activity = session.activity;
  const busy = $derived(!!workspace.operation || session.pendingSaves.size > 0 || pwa.activating || installation.state.busy);
  const progress = $derived(activityProgress(workspace.operation, workspace.loadProgress, workspace.thumbnailProgress));
  const hasError = $derived(activity.issues.some(issue => issue.level === 'error'));
  const hasWarning = $derived(activity.issues.length > 0);
  let announcement = $state('');
  let announced = '';
  let updateJob: number | undefined;
  let installJob: number | undefined;

  $effect(() => {
    if (pwa.activating && updateJob === undefined) updateJob = untrack(() => activity.add('Updating app', 'info', 'running'));
    else if (!pwa.activating && updateJob !== undefined) {
      const id = updateJob;
      updateJob = undefined;
      untrack(() => activity.finish(id, pwa.error || undefined));
    }
  });

  $effect(() => {
    if (installation.state.busy && installJob === undefined) installJob = untrack(() => activity.add('Installing app', 'info', 'running'));
    else if (!installation.state.busy && installJob !== undefined) {
      const id = installJob;
      installJob = undefined;
      untrack(() => activity.finish(id, installation.state.error || undefined));
    }
  });

  $effect(() => {
    const issues: ActivityIssue[] = [];
    if (workspace.error) issues.push({ key: 'archive', level: 'error', message: workspace.error === session.savedRefreshError ? `Saved, but refreshing failed: ${workspace.error.message}. Refresh or reconnect; do not repeat the save.` : workspace.error.message });
    else if (workspace.state === 'permission-required') issues.push({ key: 'permission', level: 'error', message: 'Archive access needs permission. Reconnect to continue.' });
    if (session.reviewRequired) issues.push({ key: 'review', level: 'error', message: 'Changes may be partially complete. Inspect files and backups, then refresh. Do not repeat the save blindly.' });
    if (workspace.translationRecovery) issues.push({ key: 'migration', level: 'error', message: 'An unfinished migration needs rollback in Settings.', href: '#/settings' });
    for (const [key, message] of session.saveErrors) issues.push({ key: `save:${key}`, level: 'error', message: `Save failed: ${message}. Your draft is preserved.`, href: `#${key}` });
    if (workspace.summary?.unreadableEvents.length) issues.push({ key: 'unreadable', level: 'error', message: `${workspace.summary.unreadableEvents.length} unreadable events are excluded. Label rename/delete is blocked.` });
    if (workspace.thumbnailProgress?.failures.length) issues.push({ key: 'thumbnails', level: 'error', message: `${workspace.thumbnailProgress.failures.length} pictures could not be processed.` });
    if (workspace.persistenceWarning) issues.push({ key: 'persistence', level: 'warning', message: workspace.persistenceWarning });
    if (workspace.snapshotWarning) issues.push({ key: 'snapshot', level: 'warning', message: workspace.snapshotWarning });
    if (workspace.pictureCacheWarning) issues.push({ key: 'pictures', level: 'warning', message: workspace.pictureCacheWarning });
    if (pwa.error) issues.push({ key: 'app', level: 'error', message: pwa.error });
    if (installation.state.error) issues.push({ key: 'installation', level: 'error', message: installation.state.error });
    untrack(() => activity.syncIssues(issues));
  });

  $effect(() => {
    const message = installation.state.message;
    if (message) untrack(() => activity.add(message));
  });

  $effect(() => {
    const latest = activity.entries.at(-1);
    if (!latest) return;
    const key = `${latest.id}:${latest.status}:${latest.message}`;
    if (key !== announced) {
      announced = key;
      announcement = latest.status === 'running' ? '' : latest.status === 'resolved' ? `Resolved: ${latest.message}` : latest.status === 'complete' ? `${latest.message} — complete.` : latest.message;
    }
  });

  $effect.pre(() => {
    if (!busy && !hasWarning && document.activeElement?.classList.contains('ui-activity-button')) {
      document.querySelector<HTMLElement>('main')?.focus({ preventScroll: true });
    }
  });
</script>

<div class="ui-sr-only" role="status">{announcement}</div>
{#if busy || hasWarning}
  <div class="ui-activity-anchor">
    <div class="ui-activity-control">
      {#if busy}<progress class="ui-activity-ring" aria-label={progress?.message ?? 'System activity in progress'} max={progress?.total ?? 1} value={progress?.value} style:--activity-progress={`${progress ? Math.min(100, progress.value / progress.total * 100) : 25}%`}></progress>{/if}
      <a class="ui-dock__action ui-activity-button" class:ui-activity-button--error={hasError} class:ui-activity-button--warning={!hasError && hasWarning} href="#/activity" aria-current={router.location === '/activity' ? 'page' : undefined} aria-label={hasError ? 'System activity: errors need attention' : hasWarning ? 'System activity: warnings need attention' : 'System activity in progress'} title="System activity">
        <svg viewBox="0 0 24 24" aria-hidden="true">{#if hasWarning}<path d="M12 7v6m0 4h.01M12 3 2 21h20L12 3Z" />{:else}<path d="M12 7v5l3 2" /><circle cx="12" cy="12" r="9" />{/if}</svg>
      </a>
    </div>
  </div>
{/if}

<script lang="ts">
  import { Button, PageHeading } from '../lib/ui-kit';
  import { useSession } from './session.svelte';
  import { pwa } from './pwa.svelte';
  import ArchiveRecovery from './ArchiveRecovery.svelte';
  import LoadingDiagnostics from './LoadingDiagnostics.svelte';
  import LoadingDetails from './LoadingDetails.svelte';
  import { needsRelatedEventsTranslation, relatedEventGroups } from '../lib/related-events';
  import { failure } from '../lib/errors';

  const session = useSession();
  const workspace = session.workspace;
  const build = __APP_BUILD__;
  const summary = $derived(workspace.summary);
  const translation = $derived.by(() => {
    if (workspace.translationRecovery || !summary || !needsRelatedEventsTranslation(summary)) return null;
    try {
      const groups = relatedEventGroups(summary.events);
      return { groups: groups.length, events: groups.reduce((count, group) => count + group.length, 0), error: '' };
    } catch (error) { return { groups: 0, events: 0, error: failure(error).message }; }
  });
  async function translateRelatedEvents() {
    if (!session.canWrite || session.draftCount || summary?.unreadableEvents.length || translation?.error) return;
    try { session.result(await workspace.translateRelatedEvents()); }
    catch (error) { session.notice = failure(error).message; }
  }
  async function createThumbnails() {
    if (!session.canWrite || session.draftCount) return;
    try { await workspace.createMissingThumbnails(); }
    catch (error) { session.notice = failure(error).message; }
  }
  async function clearEvents() {
    try { await workspace.clearEventCache(); session.notice = workspace.snapshotWarning || 'Event cache cleared. Archive files are unchanged.'; }
    catch (error) { session.notice = failure(error).message; }
  }
  async function clearPictures() {
    try { await workspace.clearPictureCache(); session.notice = workspace.pictureCacheWarning || 'Picture cache cleared. Archive files are unchanged.'; }
    catch (error) { session.notice = failure(error).message; }
  }
</script>

<div class="ui-settings ui-stack">
  <div class="ui-detail-toolbar"><a class="ui-button" href={session.navigation.origin('#/settings/advanced', '#/settings')}>← Back</a></div>
  <PageHeading title="Advanced" />
  <ArchiveRecovery />
  <div class="ui-settings-tools ui-stack">
    <section class="ui-section ui-stack">
      <h2>Device storage</h2>
      <p class="ui-muted">Clear cached copies on this device. Archive files stay unchanged; the next opening may take longer.</p>
      <Button disabled={!!workspace.operation || session.pendingSaves.size > 0 || pwa.activating} onclick={clearEvents}>Clear event cache</Button>
      <Button disabled={!!workspace.operation || session.pendingSaves.size > 0 || pwa.activating} onclick={clearPictures}>Clear picture cache</Button>
      {#if workspace.pictureCacheWarning}<p class="ui-error" role="status">{workspace.pictureCacheWarning}</p>{/if}
    </section>
    <section class="ui-section ui-stack">
      <h2>Archive maintenance</h2>
      <section class="ui-settings-tool ui-stack">
        <h3>Missing thumbnails</h3>
        <p class="ui-muted" id="thumbnail-help">Add thumbnails to the archive. Originals and framing stay unchanged; existing thumbnails are skipped. Keep other tools closed. After an abrupt close, remove any incomplete thumbnail before rerunning.</p>
        <Button disabled={!session.canWrite || session.draftCount > 0} aria-describedby="thumbnail-help" onclick={createThumbnails}>Create missing thumbnails</Button>
      </section>
      {#if translation}
        <section class="ui-settings-tool ui-stack">
          <h3>Related events</h3>
          <p class="ui-muted" id="related-events-translation">Create {translation.groups} shared tags for {translation.events} connected events, including indirect connections. Original relationships stay unchanged; self-links are ignored. Runs once.</p>
          <p class="ui-muted">Keep other tools closed. Verified backups support rollback; after interruption, recover here before editing or retrying.</p>
          {#if translation.error}<p class="ui-error" role="alert">{translation.error}</p>{/if}
          {#if summary?.unreadableEvents.length}<p class="ui-error">Resolve unreadable events before translating.</p>{/if}
          {#if session.draftCount}<p class="ui-muted">Save or cancel drafts before translating.</p>{/if}
          <Button disabled={!session.canWrite || session.draftCount > 0 || !!summary?.unreadableEvents.length || !!translation.error} aria-describedby="related-events-translation" onclick={translateRelatedEvents}>Convert related events to tags</Button>
        </section>
      {/if}
    </section>
    <section class="ui-section ui-stack ui-settings-diagnostics">
      <h2>Diagnostics</h2>
      {#if workspace.snapshotSavedAt}<p class="ui-muted">Last event snapshot: {new Date(workspace.snapshotSavedAt).toLocaleString()}</p>{/if}
      <LoadingDetails />
      {#if !workspace.loadProgress}<LoadingDiagnostics />{/if}
    </section>
  </div>
  <p class="ui-muted ui-settings-version" title={build}>Build {build.split(' / ')[0]}</p>
</div>

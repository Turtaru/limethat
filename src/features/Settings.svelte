<script lang="ts">
  import { Button, PageHeading } from '../lib/ui-kit';
  import { useSession } from './session.svelte';
  import { pwa, applyUpdate } from './pwa.svelte';
  import Connection from './Connection.svelte';
  import ArchiveRecovery from './ArchiveRecovery.svelte';

  const session = useSession();
  const build = __APP_BUILD__;
  const themeId = $props.id();
  const workspace = session.workspace;
  const connectionStatus = $derived(workspace.operation ? 'Working…' : workspace.snapshotStatus ? 'Checking archive…' : workspace.state === 'ready' ? 'Connected' : workspace.state === 'permission-required' ? 'Permission needed' : 'Needs attention');
  function themeChanged() {
    try { localStorage.setItem('limethat-theme', session.theme); }
    catch { session.notify('Theme changed, but this browser could not remember the preference.', 'warning'); }
  }
</script>

<div class="ui-settings ui-stack">
  <PageHeading title="Settings" />
  <ArchiveRecovery />
  <section class="ui-section ui-stack ui-settings-archive">
    <h2>Archive</h2>
    <div class="ui-settings-row"><span class="ui-settings-folder">{workspace.archive?.root.name || 'No archive selected'}</span><span class="ui-muted">{connectionStatus}</span></div>
    <Connection compact loadingDetails={false} />
  </section>
  <section class="ui-section ui-stack">
    <h2>Appearance</h2>
    <div class="ui-settings-row"><label for={themeId}>Theme</label><select class="ui-input" id={themeId} bind:value={session.theme} onchange={themeChanged}><option value="dark">Dark</option><option value="light">Light</option></select></div>
  </section>
  <a class="ui-button ui-button--quiet ui-settings-link" href="#/activity">System activity <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></a>
  <a class="ui-button ui-button--quiet ui-settings-link" href="#/settings/advanced">Advanced <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg></a>
  {#if pwa.update}<Button class="ui-settings-update" disabled={session.draftCount > 0 || !!workspace.operation || pwa.activating} onclick={applyUpdate}>{pwa.activating ? 'Updating…' : 'Update available · Update and reload'}</Button>{/if}
  {#if pwa.error}<p class="ui-error" role="alert">{pwa.error}</p>{/if}
  <p class="ui-muted ui-settings-version" title={build}>Build {build.split(' / ')[0]}</p>
</div>

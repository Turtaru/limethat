<script lang="ts">
  import { Button } from '../lib/ui-kit';
  import { useSession } from './session.svelte';
  import { pwa } from './pwa.svelte';
  import { failure } from '../lib/errors';

  const session = useSession();
  const workspace = session.workspace;
  async function rollbackRelatedEvents() {
    if (workspace.operation || pwa.activating || session.draftCount) return;
    try {
      session.result(await workspace.rollbackRelatedEvents());
      session.reviewRequired = false;
      if (workspace.state === 'ready') session.notice = 'Migration rolled back. You can retry.';
    } catch (error) { session.notice = failure(error).message; }
  }
</script>

{#if workspace.translationRecovery}
  <section class="ui-section ui-stack ui-settings-recovery">
    <h2>Unfinished migration</h2>
    <p id="migration-recovery">Restore the archive from verified backups before continuing. Keep other tools closed until recovery finishes. If recovery fails, reconnect or refresh and try rollback again; backups remain available.</p>
    {#if session.draftCount}<p class="ui-muted">Save elsewhere or cancel unsaved drafts before rollback.</p>{/if}
    <Button disabled={!!workspace.operation || pwa.activating || session.draftCount > 0 || workspace.permission !== 'granted'} aria-describedby="migration-recovery" onclick={rollbackRelatedEvents}>Roll back unfinished migration</Button>
  </section>
{/if}

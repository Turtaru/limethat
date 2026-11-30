<script lang="ts">
  import { replace } from 'svelte-spa-router';
  import { BackLink, Button, Dialog, LabelLink, PageHeading } from '../lib/ui-kit';
  import { labelKey, photoNames } from '../lib/archive-format';
  import { useSession } from './session.svelte';
  import Connection from './Connection.svelte';
  import RecordLock from '../lib/ui-kit/ui/RecordLock.svelte';
  import { description, eventDates, labelHref, pictureName } from './models';
  import ArchivePicture from './ArchivePicture.svelte';
  import Markdown from '../lib/ui-kit/ui/Markdown.svelte';
  import { eventPhotoTransition } from './event-photo-transition.svelte';
  let { params = {} }: { params?: Record<string, string> } = $props();
  const session = useSession();
  const summary = $derived(session.workspace.summary);
  const event = $derived(summary?.events.find(item => item.id.toLowerCase() === params.id?.toLowerCase()));
  const locked = $derived(!!event && session.eventSaving(event.id));
  let confirmDelete = $state(false);
  let error = $state('');
  function remove() {
    if (!event || !session.canEdit || locked) return;
    error = '';
    try {
      session.deleteEvent(event);
      confirmDelete = false;
      void replace('/events');
    } catch (cause) { error = cause instanceof Error ? cause.message : 'Delete failed.'; }
  }
</script>

{#if params.id}
  <div class="ui-stack">
    <div class="ui-detail-toolbar"><BackLink href={session.navigation.origin(`#/events/${encodeURIComponent(params.id)}`, '#/events')} data-restore-event-list />{#if event}<Button variant="quiet" class="ui-delete-action" disabled={!session.canEdit || locked} onclick={() => { confirmDelete = true; error = ''; }}>Delete</Button>{/if}</div>
    {#if event}
      <div class="ui-detail-layout">
        <div class="ui-stack ui-detail-media">
          {#each photoNames(event.body) as name, index (name)}
            {@const transitioning = index === 0 && eventPhotoTransition.kind === 'event' && !!eventPhotoTransition.file && !eventPhotoTransition.returning && eventPhotoTransition.eventId === event.id}
            <ArchivePicture {name} alt={event.title} frame={event.frames[name]} viewable transitionName={transitioning ? 'event-photo' : undefined} onready={transitioning ? eventPhotoTransition.ready ?? undefined : undefined} />
          {/each}
          <section class="ui-detail-field" aria-label="Labels">
            <h2 class="ui-section-label">Labels</h2>
            <div class="ui-cluster">
              {#each event.tags as tag}
                {@const label = summary?.labels.find(item => labelKey(item.id) === tag.id)}
                {@const name = pictureName(label?.picture)}
                {#snippet image()}{#if name}<ArchivePicture {name} alt="" frame={label?.picture_frame} />{/if}{/snippet}
                <LabelLink name={tag.title} href={labelHref(tag.id)} picture={name ? image : undefined} />
              {/each}
            </div>
          </section>
        </div>
        <div class="ui-stack ui-detail-content">
          <div class="ui-detail-field"><p class="ui-section-label">Date</p><p class="ui-description">{eventDates(event)}</p></div>
          <header class="ui-detail-field"><p class="ui-section-label">Title</p><h1 class="ui-detail-title" tabindex="-1" style:view-transition-name={eventPhotoTransition.kind === 'event' && eventPhotoTransition.eventId === event.id ? 'event-title' : 'none'}>{event.title} {#if locked}<RecordLock />{/if}</h1></header>
          <section class="ui-detail-field" aria-label="Description"><h2 class="ui-section-label">Description</h2><Markdown source={description(event.body) || 'No description added.'} /></section>
        </div>
      </div>
    {:else if summary}<PageHeading title="Event not found" /><p class="ui-empty">This event is not in the connected archive.</p>{/if}
  </div>
{/if}
<Dialog bind:open={confirmDelete} title="Delete event?">
  <p>The event will be removed. Its pictures and verified recovery backup will remain in the archive.</p>
  {#if error}<p class="ui-error" role="alert">{error}</p>{/if}
  {#if !session.canEdit}<Connection compact />{/if}
  {#snippet footer()}<div class="ui-actions"><Button onclick={() => { confirmDelete = false; }}>Cancel</Button><Button variant="danger" disabled={!session.canEdit || locked} onclick={remove}>Delete event</Button></div>{/snippet}
</Dialog>

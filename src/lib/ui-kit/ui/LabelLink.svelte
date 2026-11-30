<script lang="ts">
  import type { HTMLAnchorAttributes } from 'svelte/elements';
  import type { Snippet } from 'svelte';

  let { href, name, picture, onclick }: { href: string; name: string; picture?: Snippet; onclick?: HTMLAnchorAttributes['onclick'] } = $props();
</script>

<a class="ui-label-link" {href} {onclick}>
  <span class="ui-label-link__symbol" aria-hidden="true">{#if picture}{@render picture()}{:else}#{/if}</span>
  <span>{name}</span>
</a>

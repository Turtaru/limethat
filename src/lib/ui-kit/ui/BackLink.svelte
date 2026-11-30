<script lang="ts">
  import type { HTMLAnchorAttributes } from 'svelte/elements';

  let { href, class: className = '', ...attributes }: HTMLAnchorAttributes & { href: string } = $props();
</script>

<a {...attributes} {href} class={`ui-back-link ${className}`}>
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m10 5-7 7 7 7M3 12h18" /></svg>
  <span>Back</span>
</a>

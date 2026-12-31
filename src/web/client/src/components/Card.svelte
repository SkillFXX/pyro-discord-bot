<script>
  export let title = '';
  export let id = '';
  // Pages describe their sections with these; they are not displayed
  export const subtitle = '';
  export const icon = null;
</script>

<section class="card" {id}>
  {#if title}
    <div class="card-header">
      <h3 class="card-title">{title}</h3>
      <slot name="actions" />
    </div>
  {/if}
  <slot />
</section>

<style>
  .card {
    margin: 0 0 1.25rem;
    padding: 1.25rem 1.5rem;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    scroll-margin-top: calc(72px + 1.5rem);
  }
  .card-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    flex-wrap: wrap;
    gap: 1rem;
    margin-bottom: 1.25rem;
  }
  .card-header:has(> .card-title:only-child) { min-height: 0; }
  .card-title { margin: 0; font-size: 1rem; font-weight: 600; }
</style>

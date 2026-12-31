<script>
  import { onMount, onDestroy } from 'svelte';
  import { Save } from '@lucide/svelte';
  import { loadDashboardData } from '../stores/data';
  import { savedTick, setUnsaved } from '../stores/unsaved';

  export let saving = false;
  export let label = 'Enregistrer';

  const key = {};
  let bar;
  let dirty = false;
  let submitted = false;
  let cleanup = () => {};
  let tick = null;

  $: setUnsaved(key, dirty);

  $: if (tick !== $savedTick) {
    if (tick !== null && submitted) {
      dirty = false;
      submitted = false;
    }
    tick = $savedTick;
  }

  async function discard() {
    await loadDashboardData();
    dirty = false;
  }

  onMount(() => {
    const form = bar.closest('form');
    if (!form) return;
    const mark = () => (dirty = true);
    // Buttons that change a value without emitting an input event carry data-marks-dirty
    const click = (e) => e.target.closest('[data-marks-dirty]') && mark();
    const submit = () => (submitted = true);
    form.addEventListener('input', mark);
    form.addEventListener('change', mark);
    form.addEventListener('click', click);
    form.addEventListener('submit', submit);
    cleanup = () => {
      form.removeEventListener('input', mark);
      form.removeEventListener('change', mark);
      form.removeEventListener('click', click);
      form.removeEventListener('submit', submit);
    };
  });

  onDestroy(() => {
    cleanup();
    setUnsaved(key, false);
  });
</script>

<div class="save-bar" class:dirty bind:this={bar}>
  <span class="save-status" role="status">
    {dirty ? 'Modifications non enregistrées' : 'Aucune modification en attente'}
  </span>
  <div class="save-actions">
    {#if dirty}
      <button type="button" class="btn btn-ghost" on:click|stopPropagation={discard} disabled={saving}>Annuler</button>
    {/if}
    <button type="submit" class="btn btn-primary" disabled={saving}>
      <Save size={16} />
      <span>{saving ? 'Enregistrement...' : label}</span>
    </button>
  </div>
</div>

<style>
  .save-bar {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin: 1rem 0 1.5rem;
    padding: 0.7rem 0.7rem 0.7rem 1rem;
    background-color: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
  }

  /* Stays in reach while scrolling a long form, only when there is something to save */
  .save-bar.dirty {
    position: sticky;
    bottom: 0.75rem;
    z-index: 50;
    border-color: var(--primary-border);
    box-shadow: 0 12px 28px rgba(0, 0, 0, 0.6);
  }

  .save-bar:not(.dirty) {
    display: none;
  }

  .save-status {
    font-size: 0.82rem;
    color: var(--text-muted);
  }

  .dirty .save-status {
    color: var(--warning);
    font-weight: 600;
  }

  .save-actions {
    display: flex;
    gap: 0.5rem;
    margin-left: auto;
  }

  /* Inside a section, a line is enough: no frame within a frame */
  :global(.card) .save-bar {
    padding: 1rem 0 0;
    background: none;
    border: none;
    border-top: 1px solid var(--border);
    border-radius: 0;
    box-shadow: none;
  }
</style>

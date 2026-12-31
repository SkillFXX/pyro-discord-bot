<script>
  import { createEventDispatcher } from 'svelte';
  export let title = '';
  export let isOpen = false;
  export let open = false;
  export let show = false;

  $: active = isOpen || open || show;

  const dispatch = createEventDispatcher();

  function close() {
    isOpen = false;
    open = false;
    show = false;
    dispatch('close');
  }

  // Close on a backdrop click only: a text selection dragged out of the dialog must not close it
  let pressedBackdrop = false;

  function handleKeydown(e) {
    if (e.key === 'Escape' && active) {
      close();
    }
  }
</script>

<svelte:window on:keydown={handleKeydown} />

{#if active}
  <!-- svelte-ignore a11y_click_events_have_key_events -->
  <div
    class="modal-backdrop"
    on:mousedown={(e) => (pressedBackdrop = e.target === e.currentTarget)}
    on:click={(e) => pressedBackdrop && e.target === e.currentTarget && close()}
    role="presentation"
  >
    <div class="modal-content" role="dialog" aria-modal="true" tabindex="-1">
      <div class="modal-header">
        <h3>{title}</h3>
        <button class="close-btn" on:click={close} aria-label="Fermer">✕</button>
      </div>
      <div class="modal-body">
        <slot />
      </div>
    </div>
  </div>
{/if}

<style>
  .modal-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 1.25rem 1.5rem;
    border-bottom: 1px solid var(--border);
  }
  .modal-header h3 {
    margin: 0;
    font-size: 1.1rem;
    color: var(--text-primary);
  }
  .close-btn {
    background: transparent;
    border: none;
    color: var(--text-muted);
    font-size: 1.1rem;
    cursor: pointer;
    padding: 0.2rem 0.5rem;
    border-radius: 4px;
  }
  .close-btn:hover {
    color: var(--text-primary);
    background-color: var(--surface-hover);
  }
  .modal-body {
    padding: 1.5rem;
  }
</style>

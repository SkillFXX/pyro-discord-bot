<script>
  // Shows one part of a long page at a time. The hidden parts stay in the DOM,
  // so a form still saves all of its fields.
  export let sections; // [{ label, ids: [] }]

  let current = 0;

  $: hidden = sections.filter((_, i) => i !== current).flatMap((s) => s.ids.map((id) => `#${id}`));
  $: first = `#${sections[current].ids[0]}`;
  // A part made of a single section is already named by its tab
  $: title = sections[current].ids.length === 1 ? `${first} .card-title{display:none}${first} .card-header:not(:has(> :not(.card-title))){display:none}` : '';
  $: css = `${hidden.join(',')}{display:none!important}${title}`;
</script>

{@html `<style>${css}</style>`}

<div class="section-tabs" role="tablist">
  {#each sections as section, i}
    <button type="button" role="tab" aria-selected={i === current} class:active={i === current} on:click|stopPropagation={() => (current = i)}>
      {section.label}
    </button>
  {/each}
</div>

<style>
  .section-tabs {
    display: flex;
    gap: 1.5rem;
    margin-bottom: 1.75rem;
    border-bottom: 1px solid var(--border);
    overflow-x: auto;
    scrollbar-width: none;
  }
  button {
    padding: 0 0 0.65rem;
    background: none;
    border: none;
    border-bottom: 2px solid transparent;
    color: var(--text-muted);
    font-size: 0.9rem;
    font-weight: 600;
    white-space: nowrap;
    cursor: pointer;
  }
  button:hover { color: var(--text-primary); }
  button.active { color: var(--text-primary); border-bottom-color: var(--primary); }
</style>

<script>
  import { onMount, onDestroy } from 'svelte';
  import { Gift, Plus, Trash2, Pencil, Ban, Flag, RefreshCw, Users, Copy } from '@lucide/svelte';
  import Card from '../components/Card.svelte';
  import Modal from '../components/Modal.svelte';
  import { dashboardData, giveawayRequest } from '../stores/data';

  const STATUS = {
    scheduled: { label: 'Programmé', badge: 'badge-info' },
    active: { label: 'En cours', badge: 'badge-success' },
    ended: { label: 'Terminé', badge: 'badge-warning' },
    cancelled: { label: 'Annulé', badge: 'badge-danger' },
    failed: { label: 'Échec', badge: 'badge-danger' },
  };
  const DURATIONS = [
    { label: '1 heure', hours: 1 },
    { label: '1 jour', hours: 24 },
    { label: '3 jours', hours: 72 },
    { label: '1 semaine', hours: 168 },
  ];

  let giveaways = [];
  let loading = true;
  let limits = { prize: 200, description: 1000, maxWinners: 20, maxLevel: 1000 };
  let filter = 'open';
  let busyId = null;
  let timer;

  let showForm = false;
  let editing = null;
  let saving = false;
  let form = {};

  let showEntries = false;
  let entriesOf = null;
  let entryIds = [];

  $: textChannels = ($dashboardData.channels?.text || []).filter((c) => !c.forum);
  $: roles = $dashboardData.roles || [];
  $: openCount = giveaways.filter(isOpen).length;
  $: visible = giveaways.filter((g) => (filter === 'open' ? isOpen(g) : !isOpen(g)));

  function isOpen(g) {
    return g.status === 'scheduled' || g.status === 'active' || g.status === 'failed';
  }

  async function load() {
    const data = await giveawayRequest('');
    if (data) {
      giveaways = data.giveaways;
      limits = data.limits;
    }
    loading = false;
  }

  onMount(() => {
    load();
    timer = setInterval(load, 15000);
  });
  onDestroy(() => clearInterval(timer));

  const channelName = (id) => textChannels.find((c) => c.id === id)?.name || id;
  const roleName = (id) => roles.find((r) => r.id === id)?.name || id;
  const memberName = (id) => ($dashboardData.members || []).find((m) => m.id === id)?.name || id;

  function formatDate(value) {
    return new Date(value).toLocaleString('fr-FR', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
  }

  // <input type="datetime-local"> works in the browser's local time
  function toLocalInput(date) {
    const d = new Date(date);
    return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  }

  function openForm(source = null, { copy = false } = {}) {
    editing = source && !copy ? source : null;
    const tomorrow = new Date(Date.now() + 24 * 3600e3);
    form = {
      prize: source?.prize || '',
      description: source?.description || '',
      channelId: source?.channelId || textChannels[0]?.id || '',
      winnersCount: source?.winnersCount || 1,
      requiredRoleId: source?.requiredRoleId || '',
      minLevel: source?.minLevel || 0,
      later: editing ? editing.status === 'scheduled' && new Date(editing.startsAt) > new Date() : false,
      startsAt: toLocalInput(editing ? editing.startsAt : Date.now() + 3600e3),
      endsAt: toLocalInput(editing ? editing.endsAt : tomorrow),
    };
    showForm = true;
  }

  function setDuration(hours) {
    const start = form.later && editing?.status !== 'active' ? new Date(form.startsAt).getTime() : Date.now();
    // +1 min: the input drops the seconds
    form.endsAt = toLocalInput(start + hours * 3600e3 + 60e3);
  }

  async function submit() {
    saving = true;
    const payload = {
      ...form,
      startsAt: form.later ? new Date(form.startsAt).toISOString() : null,
      endsAt: form.endsAt ? new Date(form.endsAt).toISOString() : null,
    };
    const ok = await giveawayRequest(editing ? `/${editing.id}` : '', {
      method: editing ? 'PUT' : 'POST',
      body: payload,
      success: editing ? 'Giveaway mis à jour.' : form.later ? 'Giveaway programmé.' : 'Giveaway publié sur Discord.',
    });
    saving = false;
    if (ok) {
      showForm = false;
      filter = 'open';
      await load();
    }
  }

  async function act(giveaway, path, question, success, method = 'POST') {
    if (question && !confirm(question)) return;
    busyId = giveaway.id;
    await giveawayRequest(`/${giveaway.id}${path}`, { method, success });
    busyId = null;
    await load();
  }

  async function openEntries(giveaway) {
    const data = await giveawayRequest(`/${giveaway.id}/entries`);
    if (!data) return;
    entriesOf = giveaway;
    entryIds = data.userIds;
    showEntries = true;
  }
</script>

<div class="tab-content-wrapper">
  <div class="page-title-row">
    <div>
      <h2><Gift size={24} class="title-icon" /> Giveaways</h2>
      <p class="section-desc">
        Faites gagner des lots : les membres participent avec un bouton, le tirage est automatique à la date de fin.
        Aussi disponible sur Discord avec <code>/giveaway</code>.
      </p>
    </div>
    <button type="button" class="btn btn-primary" on:click={() => openForm()}>
      <Plus size={16} /> Nouveau giveaway
    </button>
  </div>

  <div class="table-subtabs" role="tablist">
    <button type="button" role="tab" class="subtab-btn" class:active={filter === 'open'} aria-selected={filter === 'open'} on:click={() => (filter = 'open')}>
      En cours et programmés ({openCount})
    </button>
    <button type="button" role="tab" class="subtab-btn" class:active={filter === 'done'} aria-selected={filter === 'done'} on:click={() => (filter = 'done')}>
      Historique ({giveaways.length - openCount})
    </button>
  </div>

  {#if loading}
    <p class="empty">Chargement...</p>
  {:else if visible.length === 0}
    <Card>
      <p class="empty">
        {filter === 'open' ? 'Aucun giveaway en cours. Créez-en un avec le bouton « Nouveau giveaway ».' : 'Aucun giveaway terminé pour le moment.'}
      </p>
    </Card>
  {:else}
    <div class="giveaway-grid">
      {#each visible as g (g.id)}
        <article class="giveaway">
          <header>
            <span class="badge {STATUS[g.status]?.badge}">{STATUS[g.status]?.label || g.status}</span>
            <span class="muted">#{g.id}</span>
          </header>
          <h3>{g.prize}</h3>
          <dl>
            <dt>Salon</dt>
            <dd># {channelName(g.channelId)}</dd>
            {#if g.status === 'scheduled' || g.status === 'failed'}
              <dt>Début</dt>
              <dd>{formatDate(g.startsAt)}</dd>
            {/if}
            <dt>{g.status === 'ended' || g.status === 'cancelled' ? 'Clos le' : 'Fin'}</dt>
            <dd>{formatDate(g.endedAt || g.endsAt)}</dd>
            <dt>Gagnants</dt>
            <dd>{g.winnersCount}</dd>
            {#if g.requiredRoleId || g.minLevel > 0}
              <dt>Conditions</dt>
              <dd>
                {[g.requiredRoleId && `@${roleName(g.requiredRoleId)}`, g.minLevel > 0 && `niveau ${g.minLevel}+`].filter(Boolean).join(', ')}
              </dd>
            {/if}
          </dl>

          {#if g.status === 'ended'}
            <p class="winners">
              🏆 {g.winners.length ? g.winners.map(memberName).join(', ') : 'Aucun participant éligible'}
            </p>
          {/if}
          {#if g.lastError}
            <p class="error" role="alert">{g.lastError}</p>
          {/if}

          <footer>
            <button type="button" class="btn btn-ghost" on:click={() => openEntries(g)} disabled={g.entries === 0}>
              <Users size={14} /> {g.entries} participant{g.entries > 1 ? 's' : ''}
            </button>
            <span class="actions">
              {#if g.status === 'active'}
                <button type="button" class="btn btn-secondary" disabled={busyId === g.id}
                  on:click={() => act(g, '/end', `Terminer « ${g.prize} » et tirer au sort maintenant ?`, 'Tirage effectué.')}>
                  <Flag size={14} /> Tirer
                </button>
              {/if}
              {#if isOpen(g)}
                <button type="button" class="btn btn-secondary icon" on:click={() => openForm(g)} title="Modifier" aria-label="Modifier">
                  <Pencil size={14} />
                </button>
                <button type="button" class="btn btn-danger icon" disabled={busyId === g.id} title="Annuler le giveaway" aria-label="Annuler le giveaway"
                  on:click={() => act(g, '/cancel', `Annuler « ${g.prize} » sans tirer de gagnant ?`, 'Giveaway annulé.')}>
                  <Ban size={14} />
                </button>
              {:else}
                {#if g.status === 'ended'}
                  <button type="button" class="btn btn-secondary" disabled={busyId === g.id}
                    on:click={() => act(g, '/reroll', `Refaire le tirage de « ${g.prize} » parmi les participants qui n'ont pas gagné ?`, 'Nouveau tirage effectué.')}>
                    <RefreshCw size={14} /> Retirer au sort
                  </button>
                {/if}
                <button type="button" class="btn btn-secondary icon" on:click={() => openForm(g, { copy: true })} title="Dupliquer" aria-label="Dupliquer">
                  <Copy size={14} />
                </button>
                <button type="button" class="btn btn-danger icon" disabled={busyId === g.id} title="Supprimer de l'historique" aria-label="Supprimer"
                  on:click={() => act(g, '', `Supprimer définitivement « ${g.prize} » et ses participations ?`, 'Giveaway supprimé.', 'DELETE')}>
                  <Trash2 size={14} />
                </button>
              {/if}
            </span>
          </footer>
        </article>
      {/each}
    </div>
  {/if}

  <Modal bind:open={showForm} title={editing ? `Modifier le giveaway #${editing.id}` : 'Nouveau giveaway'}>
    <form on:submit|preventDefault={submit}>
      <div class="form-group">
        <label for="gw_prize">Lot à gagner</label>
        <input id="gw_prize" type="text" bind:value={form.prize} maxlength={limits.prize} placeholder="Ex : Nitro 1 mois" required />
      </div>
      <div class="form-group">
        <label for="gw_description">Description (optionnel)</label>
        <textarea id="gw_description" rows="2" bind:value={form.description} maxlength={limits.description}></textarea>
      </div>
      <div class="grid-2">
        <div class="form-group">
          <label for="gw_channel">Salon</label>
          <select id="gw_channel" bind:value={form.channelId} disabled={editing?.status === 'active'} required>
            {#each textChannels as c}
              <option value={c.id}># {c.name}</option>
            {/each}
          </select>
        </div>
        <div class="form-group">
          <label for="gw_winners">Nombre de gagnants</label>
          <input id="gw_winners" type="number" min="1" max={limits.maxWinners} bind:value={form.winnersCount} required />
        </div>
      </div>

      {#if editing?.status !== 'active'}
        <label class="check">
          <input type="checkbox" bind:checked={form.later} />
          Publier plus tard
        </label>
        {#if form.later}
          <div class="form-group">
            <label for="gw_start">Date de publication</label>
            <input id="gw_start" type="datetime-local" bind:value={form.startsAt} required />
          </div>
        {/if}
      {/if}

      <div class="form-group">
        <label for="gw_end">Date du tirage</label>
        <input id="gw_end" type="datetime-local" bind:value={form.endsAt} required />
        <div class="quick">
          {#each DURATIONS as d}
            <button type="button" class="btn btn-secondary" on:click={() => setDuration(d.hours)}>{d.label}</button>
          {/each}
        </div>
      </div>

      <div class="grid-2">
        <div class="form-group">
          <label for="gw_role">Rôle requis</label>
          <select id="gw_role" bind:value={form.requiredRoleId}>
            <option value="">-- Ouvert à tous --</option>
            {#each roles as r}
              <option value={r.id}>@ {r.name}</option>
            {/each}
          </select>
        </div>
        <div class="form-group">
          <label for="gw_level">Niveau minimum (0 = aucun)</label>
          <input id="gw_level" type="number" min="0" max={limits.maxLevel} bind:value={form.minLevel} />
        </div>
      </div>

      <div class="form-actions">
        <button type="button" class="btn btn-secondary" on:click={() => (showForm = false)}>Annuler</button>
        <button type="submit" class="btn btn-primary" disabled={saving}>
          {saving ? 'Enregistrement...' : editing ? 'Enregistrer' : form.later ? 'Programmer' : 'Publier maintenant'}
        </button>
      </div>
    </form>
  </Modal>

  <Modal bind:open={showEntries} title={entriesOf ? `Participants · ${entriesOf.prize}` : 'Participants'}>
    <ul class="entries">
      {#each entryIds as id}
        <li>{memberName(id)}{entriesOf?.winners?.includes(id) ? ' 🏆' : ''}</li>
      {/each}
    </ul>
  </Modal>
</div>

<style>
  .empty,
  .muted {
    color: var(--text-muted);
  }

  .giveaway-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(320px, 100%), 1fr));
    gap: 1rem;
    align-items: start;
  }

  .giveaway {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 1rem 1.15rem;
    background: var(--surface-1);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
  }

  .giveaway header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.8rem;
  }

  .giveaway h3 {
    font-size: 1.05rem;
    overflow-wrap: anywhere;
  }

  dl {
    display: grid;
    grid-template-columns: max-content 1fr;
    gap: 0.25rem 0.9rem;
    font-size: 0.82rem;
  }

  dt {
    color: var(--text-muted);
  }

  dd {
    color: var(--text-primary);
  }

  .winners {
    color: var(--text-primary);
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .error {
    color: var(--danger);
    font-size: 0.82rem;
  }

  .giveaway footer {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 0.5rem;
    border-top: 1px solid var(--border);
    padding-top: 0.75rem;
  }

  .actions {
    display: flex;
    gap: 0.4rem;
    margin-left: auto;
  }

  .giveaway .btn {
    padding: 0.35rem 0.7rem;
    font-size: 0.8rem;
  }

  .check {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 1rem;
    cursor: pointer;
  }

  .check input {
    width: auto;
  }

  .quick {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    margin-top: 0.5rem;
  }

  .quick .btn {
    padding: 0.25rem 0.65rem;
    font-size: 0.78rem;
  }

  .form-actions {
    display: flex;
    justify-content: flex-end;
    gap: 0.75rem;
    margin-top: 1rem;
  }

  .entries {
    list-style: none;
    columns: 2;
    color: var(--text-primary);
  }
</style>

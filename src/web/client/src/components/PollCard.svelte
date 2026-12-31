<script>
  import { onMount } from 'svelte';
  import { ChartBar, Trash2, Pencil, Send, Hash } from '@lucide/svelte';
  import Toggle from './Toggle.svelte';
  import Modal from './Modal.svelte';
  import { dashboardData, fetchPollStats } from '../stores/data';

  export let poll; // scheduled poll, or { id, question } when it has been deleted
  export let deleted = false;
  export let channelName = '';
  export let schedule = '';
  export let onSend = null;
  export let onEdit = null;
  export let onDelete = null;
  export let onToggle = null;

  let stats = null;
  let open = false;
  let period = '30';
  let from = '';
  let to = '';
  let userId = '';

  const PERIODS = { 7: '7 derniers jours', 30: '30 derniers jours', 90: '90 derniers jours', all: 'depuis le début', custom: 'période choisie' };

  function dayString(daysAgo) {
    const d = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  export async function loadStats() {
    const custom = period === 'custom';
    const data = await fetchPollStats({
      pollId: poll.id,
      from: custom ? from : period === 'all' ? '' : dayString(Number(period)),
      to: custom ? to : '',
      userId,
    });
    stats = data.selected;
  }

  onMount(loadStats);

  function memberName(id) {
    return ($dashboardData.members || []).find((m) => m.id === id)?.name || id;
  }

  const percent = (votes, total) => (total > 0 ? Math.round((votes / total) * 100) : 0);

  function winner(entry) {
    const best = Math.max(0, ...entry.answers.map((a) => a.votes));
    return best > 0 ? entry.answers.filter((a) => a.votes === best).map((a) => a.text).join(' / ') : '—';
  }

  const formatDate = (value) =>
    new Date(value).toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });

  $: voters = (stats?.voters || [])
    .map((id) => ({ id, name: memberName(id) }))
    .sort((a, b) => a.name.localeCompare(b.name));

  // Current answers first filled with their results, then answers removed since
  $: results = (() => {
    const byText = new Map((stats?.answers || []).map((a) => [a.text, a]));
    const current = (poll.answers || []).map((a) => byText.get(a.text) || { text: a.text, votes: 0, percent: 0, wins: 0 });
    const known = new Set(current.map((a) => a.text));
    return [...current, ...(stats?.answers || []).filter((a) => !known.has(a.text))];
  })();
</script>

<article class="poll-card" class:inactive={!deleted && !poll.enabled}>
  <header class="poll-head">
    <span class="poll-badge"><ChartBar size={13} /> Sondage</span>
    {#if deleted}
      <span class="muted small">Supprimé, historique conservé</span>
    {:else}
      <label class="active-switch" for={`poll_enabled_${poll.id}`}>
        <span>{poll.enabled ? 'Actif' : 'En pause'}</span>
        <Toggle id={`poll_enabled_${poll.id}`} checked={poll.enabled} onChange={onToggle} />
      </label>
    {/if}
  </header>

  <h3>{poll.question}</h3>

  {#if !deleted}
    <div class="meta">
      <span class="chip"><Hash size={13} />{channelName}</span>
      <span>{schedule}</span>
      <span>{poll.allowMultiselect ? 'Choix multiple' : 'Choix unique'} · ouvert {poll.durationHours} h</span>
    </div>
  {/if}

  <ul class="results">
    {#each results.slice(0, 3) as answer}
      <li>
        <div class="result-line">
          <span>{answer.text}</span>
          {#if stats?.totalVotes}<span class="muted">{answer.percent}% · {answer.votes}</span>{/if}
        </div>
        <div class="bar"><div style="width: {stats?.totalVotes ? answer.percent : 0}%"></div></div>
      </li>
    {/each}
    {#if results.length > 3}
      <li class="muted small">+ {results.length - 3} autre(s) réponse(s) dans le détail</li>
    {/if}
  </ul>

  <p class="summary">
    {#if stats?.occurrences}
      <strong>{stats.totalVotes}</strong> vote(s) sur <strong>{stats.occurrences}</strong> envoi(s), {PERIODS[period]}
    {:else if stats}
      Aucun envoi, {PERIODS[period]}
    {:else}
      Pas encore de résultats
    {/if}
  </p>

  <Modal bind:open title={poll.question}>
    {#if stats}
    <div class="details">
      <ul class="results">
        {#each results as answer}
          <li>
            <div class="result-line">
              <span>{answer.text}</span>
              <span class="muted">{answer.percent}% · {answer.votes}</span>
            </div>
            <div class="bar"><div style="width: {stats.totalVotes ? answer.percent : 0}%"></div></div>
          </li>
        {/each}
      </ul>
      <div class="filters">
        <label>
          Période
          <select bind:value={period} on:change={loadStats}>
            <option value="7">7 derniers jours</option>
            <option value="30">30 derniers jours</option>
            <option value="90">90 derniers jours</option>
            <option value="all">Depuis le début</option>
            <option value="custom">Dates personnalisées</option>
          </select>
        </label>
        {#if period === 'custom'}
          <label>Du <input type="date" bind:value={from} on:change={loadStats} /></label>
          <label>Au <input type="date" bind:value={to} on:change={loadStats} /></label>
        {/if}
        <label>
          Membre
          <select bind:value={userId} on:change={loadStats}>
            <option value="">Tous les membres</option>
            {#each voters as v}
              <option value={v.id}>{v.name}</option>
            {/each}
          </select>
        </label>
      </div>

      <p class="summary">
        ≈ {stats.averageVotes} vote(s) par envoi
        {#each stats.answers.filter((a) => a.wins > 0) as a}
          · « {a.text} » a gagné {a.wins} fois
        {/each}
      </p>

      {#if stats.member}
        <div class="member-box">
          <strong>{memberName(stats.member.userId)}</strong>
          <p class="muted small">
            A participé à {stats.member.participated} envoi(s) sur {stats.member.occurrences}
            ({percent(stats.member.participated, stats.member.occurrences)}%)
          </p>
          <ul class="results">
            {#each stats.member.answers as answer}
              <li>
                <div class="result-line">
                  <span>{answer.text}</span>
                  <span class="muted">{answer.percent}% · {answer.count}</span>
                </div>
                <div class="bar"><div style="width: {answer.percent}%"></div></div>
              </li>
            {:else}
              <li class="muted small">Aucun vote de ce membre sur la période.</li>
            {/each}
          </ul>
        </div>
      {/if}

      {#if stats.timeline.length > 0}
        <div class="history">
          <table>
            <thead><tr><th>Date</th><th>Votes</th><th>Réponse gagnante</th><th>Statut</th></tr></thead>
            <tbody>
              {#each [...stats.timeline].reverse() as item}
                <tr>
                  <td>{formatDate(item.date)}</td>
                  <td>{item.totalVotes}</td>
                  <td>{winner(item)}</td>
                  <td>{item.status === 'finalized' ? 'Terminé' : 'En cours'}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    </div>
    {/if}
  </Modal>

  <footer class="poll-foot">
    <button class="btn btn-secondary btn-sm" disabled={!stats} on:click={() => (open = true)}>
      <ChartBar size={14} /> Détails
    </button>
    {#if !deleted}
      <div class="actions">
        <button class="btn btn-secondary btn-icon" on:click={onSend} title="Envoyer ce sondage maintenant" aria-label="Envoyer"><Send size={14} /></button>
        <button class="btn btn-secondary btn-icon" on:click={onEdit} title="Modifier" aria-label="Modifier"><Pencil size={14} /></button>
        <button class="btn btn-danger btn-icon" on:click={onDelete} title="Supprimer" aria-label="Supprimer"><Trash2 size={14} /></button>
      </div>
    {/if}
  </footer>
</article>

<style>
  .poll-card {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 1.15rem;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: var(--radius-md);
    min-width: 0;
  }
  .poll-card.inactive h3,
  .poll-card.inactive > .results { opacity: 0.6; }

  .poll-head,
  .poll-foot,
  .active-switch,
  .actions,
  .meta,
  .result-line {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
  .poll-head,
  .poll-foot,
  .result-line { justify-content: space-between; }

  .poll-badge {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    padding: 0.2rem 0.55rem;
    border-radius: var(--radius-sm);
    background: var(--primary-subtle);
    color: var(--primary);
    font-size: 0.75rem;
    font-weight: 600;
  }
  .active-switch { font-size: 0.8rem; color: var(--text-secondary); cursor: pointer; }
  .active-switch :global(.toggle-row) { padding: 0; border: none; background: none; }
  .active-switch :global(.toggle-info) { display: none; }

  h3 { min-height: 2.6em; margin: 0; font-size: 1rem; overflow-wrap: anywhere; }
  .meta { flex-wrap: wrap; row-gap: 0.25rem; font-size: 0.8rem; color: var(--text-muted); }
  .chip { display: inline-flex; align-items: center; gap: 0.2rem; color: var(--text-secondary); }

  .results { list-style: none; margin: 0; padding: 0; display: grid; gap: 0.5rem; }
  .result-line { font-size: 0.85rem; margin-bottom: 3px; overflow-wrap: anywhere; }
  .bar { height: 7px; border-radius: 4px; background: var(--border); overflow: hidden; }
  .bar > div { height: 100%; background: var(--primary); }

  .summary { margin: 0; font-size: 0.8rem; color: var(--text-muted); }
  .muted { color: var(--text-muted); white-space: nowrap; }
  .small { font-size: 0.78rem; white-space: normal; }

  .details { display: grid; gap: 0.9rem; }
  .filters { display: flex; flex-wrap: wrap; gap: 0.75rem; }
  .filters label { display: grid; gap: 0.3rem; flex: 1 1 160px; font-size: 0.8rem; color: var(--text-secondary); }
  .member-box { border: 1px solid var(--border); border-radius: var(--radius-sm); padding: 0.85rem; }
  .member-box p { margin: 0.25rem 0 0.6rem; }

  .history { max-height: 260px; overflow: auto; }
  table { width: 100%; border-collapse: collapse; font-size: 0.82rem; }
  th, td { text-align: left; padding: 0.45rem 0.6rem; border-bottom: 1px solid var(--border); }
  th { color: var(--text-muted); font-weight: 600; }

  .poll-foot { margin-top: auto; padding-top: 0.25rem; }

  /* Flat: no frame inside a section */
  .poll-badge { padding: 0; background: none; }
  .member-box { padding: 0; border: none; }
</style>

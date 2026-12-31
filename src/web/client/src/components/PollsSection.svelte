<script>
  import { onMount } from 'svelte';
  import { Plus, X } from '@lucide/svelte';
  import Modal from './Modal.svelte';
  import Toggle from './Toggle.svelte';
  import PollCard from './PollCard.svelte';
  import {
    dashboardData,
    fetchScheduledPolls,
    createScheduledPoll,
    updateScheduledPoll,
    deleteScheduledPoll,
    sendScheduledPollNow,
    fetchPollStats,
  } from '../stores/data';

  const DAY_LABELS = [
    { value: 1, label: 'Lun' },
    { value: 2, label: 'Mar' },
    { value: 3, label: 'Mer' },
    { value: 4, label: 'Jeu' },
    { value: 5, label: 'Ven' },
    { value: 6, label: 'Sam' },
    { value: 0, label: 'Dim' },
  ];

  export let visible = true;
  export let withHeading = false;
  export let searchQuery = '';
  export let count = 0;

  let polls = [];
  let deletedPolls = [];
  let cards = {};
  let timezone = '';
  let limits = { question: 300, answerText: 55, minAnswers: 2, maxAnswers: 10, maxDurationHours: 768 };

  let showModal = false;
  let editingId = null;
  let saving = false;

  let channelId = '';
  let question = '';
  let answers = ['', ''];
  let allowMultiselect = false;
  let durationHours = 24;
  let time = '12:00';
  let days = [0, 1, 2, 3, 4, 5, 6];
  let mentionRoleId = '';
  let enabled = true;

  $: textChannels = ($dashboardData.channels?.text || []).filter((c) => !c.forum);
  $: roles = $dashboardData.roles || [];

  async function load() {
    const data = await fetchScheduledPolls();
    polls = data.polls || [];
    timezone = data.timezone || '';
    limits = { ...limits, ...(data.limits || {}) };
    const history = await fetchPollStats();
    deletedPolls = (history.polls || []).filter((p) => p.deleted && p.id !== null);
    Object.values(cards).forEach((card) => card?.loadStats());
  }

  onMount(load);

  function channelName(id) {
    return textChannels.find((c) => c.id === id)?.name || id;
  }

  function formatDays(list) {
    if (list.length === 7) return 'Tous les jours';
    return DAY_LABELS.filter((d) => list.includes(d.value)).map((d) => d.label).join(', ');
  }

  export function openCreate() {
    editingId = null;
    channelId = textChannels[0]?.id || '';
    question = '';
    answers = ['', ''];
    allowMultiselect = false;
    durationHours = 24;
    time = '12:00';
    days = [0, 1, 2, 3, 4, 5, 6];
    mentionRoleId = '';
    enabled = true;
    showModal = true;
  }

  function openEdit(poll) {
    editingId = poll.id;
    channelId = poll.channelId;
    question = poll.question;
    answers = poll.answers.map((a) => a.text);
    allowMultiselect = poll.allowMultiselect;
    durationHours = poll.durationHours;
    time = poll.time;
    days = [...poll.days];
    mentionRoleId = poll.mentionRoleId || '';
    enabled = poll.enabled;
    showModal = true;
  }

  function toggleDay(value) {
    days = days.includes(value) ? days.filter((d) => d !== value) : [...days, value];
  }

  function addAnswer() {
    if (answers.length < limits.maxAnswers) answers = [...answers, ''];
  }

  function removeAnswer(index) {
    if (answers.length > limits.minAnswers) answers = answers.filter((_, i) => i !== index);
  }

  async function handleSubmit() {
    saving = true;
    const payload = {
      channelId,
      question,
      answers,
      allowMultiselect,
      durationHours: Number(durationHours),
      time,
      days,
      mentionRoleId: mentionRoleId || null,
      enabled,
    };
    const result = editingId ? await updateScheduledPoll(editingId, payload) : await createScheduledPoll(payload);
    saving = false;
    if (result) {
      showModal = false;
      await load();
    }
  }

  async function handleDelete(poll) {
    if (!confirm(`Supprimer le sondage programmé « ${poll.question} » ?`)) return;
    if (await deleteScheduledPoll(poll.id)) await load();
  }

  async function handleSend(poll) {
    if (await sendScheduledPollNow(poll.id)) await cards[poll.id]?.loadStats();
  }

  async function handleToggle(poll) {
    const payload = { ...poll, answers: poll.answers.map((a) => a.text), enabled: !poll.enabled };
    if (await updateScheduledPoll(poll.id, payload)) await load();
  }

  $: count = polls.length;
  $: query = searchQuery.toLowerCase().trim();
  $: matches = (p) => !query || p.question.toLowerCase().includes(query)
    || (p.channelId && channelName(p.channelId).toLowerCase().includes(query));
  $: shownPolls = polls.filter(matches);
  $: shownDeleted = deletedPolls.filter(matches);
</script>

{#if visible}
  <section class="polls-section">
    {#if withHeading && shownPolls.length + shownDeleted.length > 0}
      <h3 class="section-heading">Sondages programmés</h3>
    {/if}
    {#if timezone && shownPolls.length > 0}
      <p class="hint">Envoi automatique, heures du fuseau {timezone}. Résultats mis à jour toutes les 5 minutes.</p>
    {/if}

    <div class="card-grid publication-grid">
      {#each shownPolls as poll (poll.id)}
        <PollCard
          bind:this={cards[poll.id]}
          {poll}
          channelName={($dashboardData.channels, channelName(poll.channelId))}
          schedule={`${formatDays(poll.days)} à ${poll.time}`}
          onSend={() => handleSend(poll)}
          onEdit={() => openEdit(poll)}
          onDelete={() => handleDelete(poll)}
          onToggle={() => handleToggle(poll)}
        />
      {/each}
      {#each shownDeleted as poll (poll.id)}
        <PollCard {poll} deleted />
      {/each}
    </div>

    {#if !withHeading && shownPolls.length + shownDeleted.length === 0}
      <div class="empty-polls">
        <p>{query ? 'Aucun sondage ne correspond à la recherche.' : 'Aucun sondage programmé pour le moment.'}</p>
        {#if !query}<button class="btn btn-primary" on:click={openCreate}>Nouveau sondage</button>{/if}
      </div>
    {/if}
  </section>
{/if}

  <Modal bind:open={showModal} title={editingId ? 'Modifier le Sondage' : 'Nouveau Sondage Programmé'}>
    <form on:submit|preventDefault={handleSubmit}>
      <div class="form-group">
        <label for="poll_question">Question</label>
        <input id="poll_question" type="text" bind:value={question} maxlength={limits.question} placeholder="Ex : Quel est votre jeu du moment ?" required />
      </div>

      <div class="form-group">
        <span class="form-label">Réponses ({answers.length}/{limits.maxAnswers})</span>
        {#each answers as _, i}
          <div style="display: flex; gap: 0.5rem; margin-bottom: 0.5rem;">
            <input type="text" bind:value={answers[i]} maxlength={limits.answerText} placeholder={`Réponse ${i + 1}`} required />
            <button
              type="button"
              class="btn btn-secondary"
              on:click={() => removeAnswer(i)}
              disabled={answers.length <= limits.minAnswers}
              title="Retirer cette réponse"
            >
              <X size={14} />
            </button>
          </div>
        {/each}
        <button type="button" class="btn btn-secondary" on:click={addAnswer} disabled={answers.length >= limits.maxAnswers}>
          <Plus size={14} style="vertical-align: middle; margin-right: 4px;" /> Ajouter une réponse
        </button>
      </div>

      <div class="grid-2">
        <div class="form-group">
          <label for="poll_channel">Salon</label>
          <select id="poll_channel" bind:value={channelId} required>
            {#each textChannels as c}
              <option value={c.id}># {c.name}</option>
            {/each}
          </select>
        </div>
        <div class="form-group">
          <label for="poll_role">Mentionner un rôle (optionnel)</label>
          <select id="poll_role" bind:value={mentionRoleId}>
            <option value="">-- Aucune mention --</option>
            {#each roles as r}
              <option value={r.id}>@ {r.name}</option>
            {/each}
          </select>
        </div>
      </div>

      <div class="grid-2">
        <div class="form-group">
          <label for="poll_time">Heure d'envoi{timezone ? ` (${timezone})` : ''}</label>
          <input id="poll_time" type="time" bind:value={time} required />
        </div>
        <div class="form-group">
          <label for="poll_duration">Durée du sondage (heures)</label>
          <input id="poll_duration" type="number" min="1" max={limits.maxDurationHours} bind:value={durationHours} required />
        </div>
      </div>

      <div class="form-group">
        <span class="form-label">Jours d'envoi</span>
        <div style="display: flex; gap: 0.4rem; flex-wrap: wrap;">
          {#each DAY_LABELS as d}
            <button
              type="button"
              class="btn btn-sm btn-secondary"
              class:day-on={days.includes(d.value)}
              on:click={() => toggleDay(d.value)}
            >
              {d.label}
            </button>
          {/each}
        </div>
      </div>

      <Toggle id="poll_multiselect" bind:checked={allowMultiselect} label="Autoriser plusieurs réponses" />
      <div style="margin-top: 0.75rem;">
        <Toggle id="poll_enabled" bind:checked={enabled} label="Sondage actif" />
      </div>

      <div style="display:flex; justify-content: flex-end; gap: 0.75rem; margin-top: 1.5rem;">
        <button type="button" class="btn btn-secondary" on:click={() => (showModal = false)}>Annuler</button>
        <button type="submit" class="btn btn-primary" disabled={saving}>
          {saving ? 'Enregistrement...' : editingId ? 'Enregistrer' : 'Programmer le sondage'}
        </button>
      </div>
    </form>
  </Modal>

<style>
  .polls-section { margin-top: 1.5rem; }
  .section-heading { margin: 0 0 0.35rem; font-size: 1.05rem; }
  .hint { margin: 0 0 0.9rem; font-size: 0.8rem; color: var(--text-muted); }  .empty-polls { text-align: center; padding: 2.5rem 1rem; color: var(--text-muted); }

  .day-on, .day-on:hover { background: var(--primary-subtle); color: var(--primary); border-color: var(--primary-border); }
</style>

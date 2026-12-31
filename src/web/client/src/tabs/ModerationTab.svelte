<script>
  import { Shield, AlertTriangle, Trash2, Pencil, Plus } from '@lucide/svelte';
  import Card from '../components/Card.svelte';
  import DataTable from '../components/DataTable.svelte';
  import Modal from '../components/Modal.svelte';
  import { dashboardData, addWarnAction, updateWarnAction, deleteWarnAction } from '../stores/data';
  import { showToast } from '../stores/toast';

  let warnsCount = '';
  let action = 'mute';
  let duration = 86400;

  // Edit Modal State
  let showEditModal = false;
  let originalWarnsCount = null;
  let editWarnsCount = 1;
  let editAction = 'mute';
  let editDuration = 86400;

  // Discord API restricts timeouts to 28 days max (2,419,200 seconds / 4 weeks)
  const MAX_TIMEOUT_SECONDS = 2419200;

  function formatDuration(sec) {
    if (!sec) return 'Définitif';
    if (sec >= 604800 && sec % 604800 === 0) {
      const weeks = sec / 604800;
      return `${weeks} semaine${weeks > 1 ? 's' : ''} (${sec / 86400}j)`;
    }
    if (sec >= 86400) return `${sec / 86400} jour(s)`;
    if (sec >= 3600) return `${sec / 3600} heure(s)`;
    if (sec >= 60) return `${sec / 60} minute(s)`;
    return `${sec} seconde(s)`;
  }

  async function handleAdd() {
    if (!warnsCount || parseInt(warnsCount) < 1) return;
    if (action === 'mute') {
      const parsedDur = parseInt(duration);
      if (isNaN(parsedDur) || parsedDur < 10) {
        showToast('La durée minimale d\'exclusion est de 10 secondes', 'error');
        return;
      }
      if (parsedDur > MAX_TIMEOUT_SECONDS) {
        showToast('La durée maximale d\'exclusion Discord est de 28 jours (2 419 200s)', 'error');
        return;
      }
    }

    await addWarnAction({
      warnsCount: parseInt(warnsCount),
      action,
      duration: action === 'mute' ? parseInt(duration) : null,
    });
    warnsCount = '';
  }

  function openEditModal(item) {
    originalWarnsCount = item.warnsCount;
    editWarnsCount = item.warnsCount;
    editAction = item.action;
    editDuration = item.duration || 86400;
    showEditModal = true;
  }

  async function handleEdit() {
    if (!editWarnsCount || parseInt(editWarnsCount) < 1) return;
    if (editAction === 'mute') {
      const parsedDur = parseInt(editDuration);
      if (isNaN(parsedDur) || parsedDur < 10) {
        showToast('La durée minimale d\'exclusion est de 10 secondes', 'error');
        return;
      }
      if (parsedDur > MAX_TIMEOUT_SECONDS) {
        showToast('La durée maximale d\'exclusion Discord est de 28 jours (2 419 200s)', 'error');
        return;
      }
    }

    const success = await updateWarnAction(originalWarnsCount, {
      warnsCount: parseInt(editWarnsCount),
      action: editAction,
      duration: editAction === 'mute' ? parseInt(editDuration) : null,
    });

    if (success) {
      showEditModal = false;
    }
  }
</script>

<div class="tab-content-wrapper">
  <div class="page-title-row">
    <div>
      <h2><Shield size={24} class="title-icon" /> Modération</h2>
      <p class="section-desc">
        Configurez des sanctions déclenchées automatiquement lorsqu'un membre accumule un seuil précis d'avertissements.
      </p>
    </div>
  </div>

  <div>
    <!-- Form Card -->
    <Card id="mod-add" icon={Plus} title="Ajouter un Seuil de Sanction" subtitle="Définir une action automatique sur avertissement">
      <form on:submit|preventDefault={handleAdd}>
        <div class="grid-2">
        <div class="form-group">
          <label for="warns_count">Nombre d'avertissements (seuil)</label>
          <input
            id="warns_count"
            type="number"
            bind:value={warnsCount}
            min="1"
            required
            placeholder="Ex: 3"
          />
        </div>

        <div class="form-group">
          <label for="warn_action">Sanction</label>
          <select id="warn_action" bind:value={action}>
            <option value="mute">Exclusion temporaire (Mute / Timeout)</option>
            <option value="ban">Bannissement définitif</option>
          </select>
        </div>
        </div>

        {#if action === 'mute'}
          <div class="form-group">
            <label for="warn_duration">
              Durée du Mute (en secondes)
            </label>
            <input
              id="warn_duration"
              type="number"
              bind:value={duration}
              min="10"
              max="2419200"
              required
              placeholder="Ex: 86400 (1 jour)"
            />
            <div class="chip-grid">
              <button type="button" class="btn btn-secondary btn-sm" on:click={() => (duration = 600)}>10 min</button>
              <button type="button" class="btn btn-secondary btn-sm" on:click={() => (duration = 3600)}>1 heure</button>
              <button type="button" class="btn btn-secondary btn-sm" on:click={() => (duration = 86400)}>1 jour</button>
              <button type="button" class="btn btn-secondary btn-sm" on:click={() => (duration = 604800)}>7 jours</button>
              <button type="button" class="btn btn-secondary btn-sm" on:click={() => (duration = 1209600)}>14 jours</button>
              <button type="button" class="btn btn-secondary btn-sm" on:click={() => (duration = 2419200)}>28 jours Max</button>
            </div>
            {#if duration > 2419200}
              <p style="color: var(--danger); font-size: 0.8rem; margin-top: 0.4rem; display: flex; align-items: center; gap: 5px;">
                <AlertTriangle size={14} />
                L'API Discord limite strictement les exclusions temporaires (timeouts) à 28 jours maximum (2 419 200 secondes).
              </p>
            {/if}
          </div>
        {/if}

        <p class="help-text">La sanction s'applique quand un membre atteint exactement ce nombre d'avertissements.</p>

        <button type="submit" class="btn btn-primary" style="margin-top: 1rem;">
          Ajouter le seuil
        </button>
      </form>
    </Card>

  </div>

  <!-- Table of Configured Warn Actions -->
    <Card id="mod-table" icon={Shield} title="Seuils Actuels" subtitle="Liste des actions configurées par palier de warns">
      <DataTable
        headers={['Seuil (Warns)', 'Sanction', 'Durée', 'Actions']}
        items={$dashboardData.warnActions}
        emptyMessage="Aucun seuil d'avertissement configuré."
      >
        <tr slot="row" let:item>
          <td>
            <span class="num-shape num-shape-accent">{item.warnsCount}</span>
            <span style="color: var(--text-muted); margin-left: 6px;">avertissement{item.warnsCount > 1 ? 's' : ''}</span>
          </td>
          <td>
            {#if item.action === 'mute'}
              <span class="badge badge-info">Exclusion (Mute)</span>
            {:else}
              <span class="badge badge-danger">Bannissement</span>
            {/if}
          </td>
          <td>
            <span class="num-shape">{formatDuration(item.duration)}</span>
          </td>
          <td><div class="row-actions">
            <button
              class="btn btn-secondary btn-icon"
              on:click={() => openEditModal(item)}
              title="Modifier ce seuil" aria-label="Modifier ce seuil"
            >
              <Pencil size={14} />
            </button>
            <button
              class="btn btn-danger btn-icon"
              on:click={() => deleteWarnAction(item.warnsCount)}
              title="Supprimer ce seuil" aria-label="Supprimer ce seuil"
            >
              <Trash2 size={14} />
            </button>
          </div></td>
        </tr>
      </DataTable>
    </Card>

  <!-- Modal: Modifier un Seuil d'Avertissement -->
  <Modal bind:open={showEditModal} title="Modifier le Seuil d'Avertissement">
    <form on:submit|preventDefault={handleEdit}>
      <div class="form-group">
        <label for="edit_warns_count">Seuil d'avertissements (Nombre de warns)</label>
        <input
          id="edit_warns_count"
          type="number"
          bind:value={editWarnsCount}
          min="1"
          max="50"
          required
        />
      </div>

      <div class="form-group">
        <label for="edit_warn_action">Sanction automatique à appliquer</label>
        <select id="edit_warn_action" bind:value={editAction}>
          <option value="mute">Exclusion temporaire (Mute / Timeout)</option>
          <option value="kick">Expulsion du serveur (Kick)</option>
          <option value="ban">Bannissement définitif</option>
        </select>
      </div>

      {#if editAction === 'mute'}
        <div class="form-group">
          <label for="edit_warn_duration">
            Durée du Mute (en secondes)
          </label>
          <input
            id="edit_warn_duration"
            type="number"
            bind:value={editDuration}
            min="10"
            max="2419200"
            required
          />
          <div class="chip-grid">
            <button type="button" class="btn btn-secondary btn-sm" on:click={() => (editDuration = 600)}>10 min</button>
            <button type="button" class="btn btn-secondary btn-sm" on:click={() => (editDuration = 3600)}>1 heure</button>
            <button type="button" class="btn btn-secondary btn-sm" on:click={() => (editDuration = 86400)}>1 jour</button>
            <button type="button" class="btn btn-secondary btn-sm" on:click={() => (editDuration = 604800)}>7 jours</button>
            <button type="button" class="btn btn-secondary btn-sm" on:click={() => (editDuration = 2419200)}>28 jours Max</button>
          </div>
          {#if editDuration > 2419200}
            <p style="color: var(--danger); font-size: 0.8rem; margin-top: 0.4rem; display: flex; align-items: center; gap: 5px;">
              <AlertTriangle size={14} />
              L'API Discord limite strictement les exclusions temporaires à 28 jours maximum.
            </p>
          {/if}
        </div>
      {/if}

      <div style="display: flex; justify-content: flex-end; gap: 0.75rem; margin-top: 1.5rem;">
        <button type="button" class="btn btn-secondary" on:click={() => (showEditModal = false)}>Annuler</button>
        <button type="submit" class="btn btn-primary">Enregistrer les modifications</button>
      </div>
    </form>
  </Modal>
</div>


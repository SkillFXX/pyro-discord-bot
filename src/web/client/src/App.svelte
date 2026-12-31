<script>
  import { onMount } from 'svelte';
  import { auth, logout } from './stores/auth';
  import { dashboardData } from './stores/data';
  import { preloader, bootstrapApplication } from './stores/preloader';
  import { hasUnsaved } from './stores/unsaved';
  import { applyTheme } from './stores/theme';

  import Toast from './components/Toast.svelte';
  import Header from './components/Header.svelte';
  import Sidebar from './components/Sidebar.svelte';

  import Login from './views/Login.svelte';
  import Leaderboard from './views/Leaderboard.svelte';

  import GeneralTab from './tabs/GeneralTab.svelte';
  import CustomizationTab from './tabs/CustomizationTab.svelte';
  import MessagesTab from './tabs/MessagesTab.svelte';
  import ModerationTab from './tabs/ModerationTab.svelte';
  import AutomodTab from './tabs/AutomodTab.svelte';
  import LevelsTab from './tabs/LevelsTab.svelte';
  import GamingTab from './tabs/GamingTab.svelte';
  import TicketsTab from './tabs/TicketsTab.svelte';
  import LogsTab from './tabs/LogsTab.svelte';
  import AnalyticsTab from './tabs/AnalyticsTab.svelte';
  import MusicTab from './tabs/MusicTab.svelte';
  import GiveawaysTab from './tabs/GiveawaysTab.svelte';

  const TABS = ['general', 'customization', 'messages', 'giveaways', 'moderation', 'automod', 'levels', 'gaming', 'music', 'tickets', 'logs', 'analytics'];
  const tabFromHash = () => {
    let id = typeof window !== 'undefined' ? window.location.hash.slice(1) : '';
    if (id === 'polls') id = 'messages'; // former tab, merged with messages
    return TABS.includes(id) ? id : null;
  };

  let currentTab = tabFromHash() || 'general';
  let menuOpen = false;
  let currentPath = typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';
  let isLeaderboard = currentPath === '/leaderboard' || currentPath === '/classement';

  function updateRoute() {
    if (typeof window !== 'undefined') {
      currentPath = window.location.pathname.toLowerCase();
      isLeaderboard = currentPath === '/leaderboard' || currentPath === '/classement';
    }
  }

  function navigateTo(path) {
    if (typeof window !== 'undefined') {
      window.history.pushState({}, '', path);
      updateRoute();
    }
  }

  $: if ($auth.permissions && !$auth.permissions.isAdmin && $auth.permissions.canViewAuditLog) {
    if (currentTab !== 'analytics') {
      currentTab = 'analytics';
    }
  }

  // Follows the colour saved in "Personnalisation"
  $: applyTheme($dashboardData.config?.embed_color);

  // Keeps the tab in the URL, so that a reload or a shared link comes back to it
  $: if (typeof window !== 'undefined' && !isLeaderboard && $auth.authenticated) {
    window.history.replaceState(window.history.state, '', `${window.location.pathname}#${currentTab}`);
  }

  function handleBeforeUnload(e) {
    if (hasUnsaved()) e.preventDefault();
  }

  onMount(() => {
    updateRoute();
    window.addEventListener('popstate', updateRoute);
    bootstrapApplication();
    // Also themes the pages shown before the dashboard data is loaded (login)
    fetch('/api/public/leaderboard?limit=1')
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => applyTheme($dashboardData.config?.embed_color || json?.themeColor))
      .catch(() => {});
    return () => window.removeEventListener('popstate', updateRoute);
  });
</script>

<svelte:window on:beforeunload={handleBeforeUnload} />

<Toast />

{#if isLeaderboard}
  <Leaderboard />
{:else if $preloader.loading}
  <div class="app-loader">
    <video class="loader-media" src="/loader.webm" autoplay loop muted playsinline aria-label="Chargement"></video>
    <p class="loader-text">Chargement...</p>
  </div>
{:else if !$auth.authenticated || !$auth.permissions || (!$auth.permissions.isAdmin && !$auth.permissions.canViewAuditLog)}
  <Login navigate={navigateTo} />
{:else}
  <div class="app-layout">
    <Header serverName={$dashboardData.serverName || 'Serveur Discord'} on:logout={logout} on:menu={() => (menuOpen = !menuOpen)} />

    <div class="main-body">
      <Sidebar bind:currentTab bind:open={menuOpen} />

      <main class="content-area">
        {#if currentTab === 'general' && $auth.permissions?.isAdmin}
          <GeneralTab />
        {:else if currentTab === 'customization' && $auth.permissions?.isAdmin}
          <CustomizationTab />
        {:else if currentTab === 'messages' && $auth.permissions?.isAdmin}
          <MessagesTab />
        {:else if currentTab === 'giveaways' && $auth.permissions?.isAdmin}
          <GiveawaysTab />
        {:else if currentTab === 'moderation' && $auth.permissions?.isAdmin}
          <ModerationTab />
        {:else if currentTab === 'automod' && $auth.permissions?.isAdmin}
          <AutomodTab />
        {:else if currentTab === 'levels' && $auth.permissions?.isAdmin}
          <LevelsTab />
        {:else if currentTab === 'gaming' && $auth.permissions?.isAdmin}
          <GamingTab />
        {:else if currentTab === 'music' && $auth.permissions?.isAdmin}
          <MusicTab />
        {:else if currentTab === 'tickets' && $auth.permissions?.isAdmin}
          <TicketsTab />
        {:else if currentTab === 'logs' && $auth.permissions?.isAdmin}
          <LogsTab />
        {:else if currentTab === 'analytics' && ($auth.permissions?.isAdmin || $auth.permissions?.canViewAuditLog)}
          <AnalyticsTab />
        {/if}

        <footer class="app-footer">
          <a
            href="https://github.com/SkillFXX/pyro-discord-bot"
            target="_blank"
            rel="noopener noreferrer"
            class="footer-link"
          >
            Made by SkillFXX - PyroBot
          </a>
        </footer>
      </main>
    </div>
  </div>
{/if}

<style>
  .app-loader {
    position: fixed;
    inset: 0;
    z-index: 1000;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background-color: var(--canvas);
    gap: 1.25rem;
  }

  .loader-media {
    width: 68px;
    height: 68px;
    object-fit: contain;
    border-radius: var(--radius-md);
  }

  .loader-text {
    font-size: 0.95rem;
    font-weight: 500;
    color: var(--text-secondary);
    letter-spacing: 0.02em;
    margin: 0;
  }

  .app-layout {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
    background-color: var(--canvas);
  }

  .main-body {
    display: flex;
    flex: 1;
    width: 100%;
    max-width: var(--container-max-width, 1320px);
    margin: 0 auto;
  }

  .content-area {
    flex: 1;
    padding: 2rem 2.5rem;
    min-width: 0;
  }

  @media (max-width: 900px) {
    .main-body {
      flex-direction: column;
    }
    .content-area {
      padding: 1.25rem 1rem;
    }
  }

  .app-footer {
    margin-top: 3.5rem;
    padding-top: 1.5rem;
    padding-bottom: 0.5rem;
    border-top: 1px solid var(--border);
    text-align: center;
  }

  .footer-link {
    font-size: 0.78rem;
    color: var(--text-muted);
    text-decoration: none;
    transition: color 0.15s ease;
    display: inline-block;
  }

  .footer-link:hover {
    color: var(--text-secondary);
    text-decoration: underline;
  }
</style>


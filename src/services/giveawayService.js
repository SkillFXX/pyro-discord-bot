const crypto = require('crypto');
const { ActionRowBuilder, ButtonBuilder, ButtonStyle, MessageFlags, PermissionFlagsBits } = require('discord.js');
const { Op } = require('sequelize');
const { Giveaway, GiveawayEntry, UserXP } = require('../database');
const embeds = require('../bot/utils/embeds');
const loggerService = require('./loggerService');

const CHECK_INTERVAL_MS = 10 * 1000;
const COUNTER_REFRESH_DELAY_MS = 4 * 1000;
const MAX_ATTEMPTS = 5;
const MIN_DURATION_MS = 30 * 1000;
const MAX_DURATION_MS = 90 * 24 * 60 * 60 * 1000;
const LIMITS = { prize: 200, description: 1000, maxWinners: 20, maxLevel: 1000 };
const BUTTON_PREFIX = 'giveaway_join:';

// Giveaways being changed right now: the scheduler and a manual action must not overlap
const busy = new Map();
const counterTimers = new Map();

/** Runs `task` once every earlier task on the same giveaway is done. */
function withLock(id, task) {
  const key = Number(id);
  const run = (busy.get(key) || Promise.resolve()).then(task);
  const tail = run.catch(() => {});
  busy.set(key, tail);
  tail.then(() => busy.get(key) === tail && busy.delete(key));
  return run;
}

/** An error whose message can be shown to the user as is. */
function userError(message) {
  return Object.assign(new Error(message), { userFacing: true });
}

/**
 * Parses a duration such as "30m", "2h", "1j12h" or "1w".
 * @returns {number|null} milliseconds, or null when the text is not a duration
 */
function parseDuration(text) {
  const clean = String(text || '').toLowerCase().replace(/\s+/g, '');
  if (!/^(\d+(s|m|h|d|j|w))+$/.test(clean)) return null;
  const units = { s: 1e3, m: 60e3, h: 3600e3, d: 864e5, j: 864e5, w: 6048e5 };
  let total = 0;
  for (const [, value, unit] of clean.matchAll(/(\d+)(s|m|h|d|j|w)/g)) total += Number(value) * units[unit];
  return total || null;
}

/**
 * Validates a giveaway coming from the dashboard or the slash command.
 * @param {object} body
 * @param {object|null} current the giveaway being edited, if any
 */
function validatePayload(body = {}, current = null) {
  const prize = String(body.prize || '').trim();
  if (!prize) throw userError('Indiquez le lot à gagner.');
  if (prize.length > LIMITS.prize) throw userError(`Le lot est limité à ${LIMITS.prize} caractères.`);

  const description = String(body.description || '').trim();
  if (description.length > LIMITS.description) throw userError(`La description est limitée à ${LIMITS.description} caractères.`);

  const winnersCount = Number(body.winnersCount ?? 1);
  if (!Number.isInteger(winnersCount) || winnersCount < 1 || winnersCount > LIMITS.maxWinners) {
    throw userError(`Le nombre de gagnants doit être compris entre 1 et ${LIMITS.maxWinners}.`);
  }

  const minLevel = Number(body.minLevel || 0);
  if (!Number.isInteger(minLevel) || minLevel < 0 || minLevel > LIMITS.maxLevel) {
    throw userError('Le niveau minimum est invalide.');
  }

  const now = Date.now();
  // The start and the channel of a published giveaway cannot change anymore
  const published = current?.status === 'active';
  const channelId = published ? current.channelId : String(body.channelId || '');
  if (!channelId) throw userError('Choisissez un salon.');

  let startsAt = published ? current.startsAt : body.startsAt ? new Date(body.startsAt) : new Date(now);
  if (Number.isNaN(startsAt?.getTime())) throw userError('La date de début est invalide.');
  if (!published && startsAt.getTime() < now) startsAt = new Date(now);

  const endsAt = new Date(body.endsAt);
  if (Number.isNaN(endsAt.getTime())) throw userError('La date de fin est invalide.');
  const from = Math.max(now, startsAt.getTime());
  // A little slack: the dates are computed just before being checked here
  if (endsAt.getTime() - from < MIN_DURATION_MS - 5000) throw userError('La fin doit être au moins 30 secondes après le début.');
  if (endsAt.getTime() - from > MAX_DURATION_MS) throw userError('Un giveaway ne peut pas durer plus de 90 jours.');

  return {
    prize,
    description,
    winnersCount,
    minLevel,
    channelId,
    startsAt,
    endsAt,
    requiredRoleId: body.requiredRoleId ? String(body.requiredRoleId) : null,
  };
}

// ---------- Discord rendering ----------

const unix = (date) => Math.floor(new Date(date).getTime() / 1000);
const mentions = (ids) => ids.map((id) => `<@${id}>`).join(', ');

async function buildMessage(giveaway) {
  const count = await GiveawayEntry.count({ where: { giveawayId: giveaway.id } });
  const lines = [];
  if (giveaway.description) lines.push(giveaway.description, '');

  if (giveaway.status === 'ended') {
    lines.push(giveaway.winners.length ? `🏆 **Gagnant(s) :** ${mentions(giveaway.winners)}` : '😕 Aucun participant éligible.');
    lines.push(`**Terminé :** <t:${unix(giveaway.endedAt)}:R>`);
  } else if (giveaway.status === 'cancelled') {
    lines.push('❌ Ce giveaway a été annulé.');
  } else {
    lines.push(`**Fin :** <t:${unix(giveaway.endsAt)}:R> (<t:${unix(giveaway.endsAt)}:f>)`);
    lines.push(`**Gagnants :** ${giveaway.winnersCount}`);
  }
  if (giveaway.hostId) lines.push(`**Organisé par :** <@${giveaway.hostId}>`);

  const conditions = [];
  if (giveaway.requiredRoleId) conditions.push(`rôle <@&${giveaway.requiredRoleId}>`);
  if (giveaway.minLevel > 0) conditions.push(`niveau ${giveaway.minLevel} minimum`);
  if (conditions.length) lines.push(`**Conditions :** ${conditions.join(', ')}`);
  lines.push(`**Participants :** ${count}`);

  const embed = embeds.custom(`🎉 ${giveaway.prize}`, lines.join('\n'), null);
  const open = giveaway.status === 'active';
  const button = new ButtonBuilder()
    .setCustomId(`${BUTTON_PREFIX}${giveaway.id}`)
    .setLabel(open ? 'Participer / Se retirer' : 'Giveaway terminé')
    .setEmoji('🎉')
    .setStyle(open ? ButtonStyle.Primary : ButtonStyle.Secondary)
    .setDisabled(!open);

  return { embeds: [embed], components: [new ActionRowBuilder().addComponents(button)], allowedMentions: { parse: [] } };
}

async function getGuild(client) {
  const guild = client.guilds.cache.get(process.env.GUILD_ID);
  if (!guild) throw userError('Serveur Discord indisponible.');
  return guild;
}

async function getChannel(client, channelId) {
  const guild = await getGuild(client);
  const channel = await guild.channels.fetch(channelId).catch(() => null);
  if (!channel || !channel.isTextBased()) throw userError('Salon introuvable.');
  return channel;
}

/** Rewrites the giveaway message; a deleted message is not an error. */
async function refreshMessage(client, giveaway) {
  if (!giveaway.messageId) return;
  const channel = await getChannel(client, giveaway.channelId);
  const message = await channel.messages.fetch(giveaway.messageId).catch((err) => {
    if (err.code === 10008) return null; // Unknown Message
    throw err;
  });
  if (message) await message.edit(await buildMessage(giveaway));
}

/** Groups the participant counter updates so that a rush of clicks does not hit rate limits. */
function scheduleCounterRefresh(client, id) {
  if (counterTimers.has(id)) return;
  const timer = setTimeout(() => {
    counterTimers.delete(id);
    withLock(id, async () => {
      const giveaway = await Giveaway.findByPk(id);
      if (giveaway?.status === 'active') await refreshMessage(client, giveaway);
    }).catch((err) => console.warn(`[Giveaway] Compteur #${id} :`, err.message));
  }, COUNTER_REFRESH_DELAY_MS);
  timer.unref?.();
  counterTimers.set(id, timer);
}

function log(client, title, giveaway, extra) {
  return loggerService.log(client, 'log_bot_giveaway', {
    title,
    description: `**${giveaway.prize}** (#${giveaway.id}) dans <#${giveaway.channelId}>${extra ? `\n${extra}` : ''}`,
  }).catch(() => {});
}

// ---------- Lifecycle (callers hold the lock) ----------

async function publish(client, giveaway) {
  const guild = await getGuild(client);
  const channel = await getChannel(client, giveaway.channelId);
  const me = guild.members.me || await guild.members.fetchMe();
  const needed = [PermissionFlagsBits.ViewChannel, PermissionFlagsBits.SendMessages, PermissionFlagsBits.EmbedLinks];
  if (!channel.permissionsFor(me)?.has(needed)) {
    throw userError(`Le bot ne peut pas écrire ou intégrer des liens dans #${channel.name}.`);
  }

  giveaway.status = 'active';
  const message = await channel.send(await buildMessage(giveaway));
  await giveaway.update({ status: 'active', messageId: message.id, attempts: 0, lastError: null });
  await log(client, '🎉 Giveaway lancé', giveaway);
}

/** Picks random eligible participants, skipping the excluded ones. */
async function drawWinners(client, giveaway, excluded = []) {
  const guild = await getGuild(client);
  const entries = await GiveawayEntry.findAll({ where: { giveawayId: giveaway.id }, raw: true });
  const pool = entries.map((e) => e.userId).filter((id) => !excluded.includes(id));
  const winners = [];

  while (winners.length < giveaway.winnersCount && pool.length > 0) {
    const [userId] = pool.splice(crypto.randomInt(pool.length), 1);
    const member = guild.members.cache.get(userId) || await guild.members.fetch(userId).catch(() => null);
    // Conditions are checked again: the member may have left or lost the role since joining
    if (member && !member.user.bot && !(await missingRequirement(giveaway, member))) winners.push(userId);
  }
  return winners;
}

async function announce(client, giveaway) {
  await refreshMessage(client, giveaway);
  const channel = await getChannel(client, giveaway.channelId);
  const { winners } = giveaway;
  const intro = giveaway.rerolls > 0 ? '🔁 Nouveau tirage' : '🎉 Tirage terminé';
  await channel.send({
    content: winners.length
      ? `${intro} ! Félicitations ${mentions(winners)}, vous remportez **${giveaway.prize}** !`
      : `${intro} : aucun participant éligible pour **${giveaway.prize}**.`,
    allowedMentions: { users: winners },
    reply: giveaway.messageId ? { messageReference: giveaway.messageId, failIfNotExists: false } : undefined,
  });
  await giveaway.update({ announced: true, attempts: 0, lastError: null });
}

/** Announces the stored result; on failure the scheduler tries again later. */
async function tryAnnounce(client, giveaway) {
  try {
    await announce(client, giveaway);
  } catch (err) {
    console.error(`[Giveaway] Annonce #${giveaway.id} :`, err.message);
    await giveaway.update({ attempts: giveaway.attempts + 1, lastError: `Annonce impossible : ${err.message}` });
  }
}

async function finish(client, giveaway) {
  const winners = await drawWinners(client, giveaway);
  // The result is stored before being announced, so a restart never draws twice
  await giveaway.update({ status: 'ended', winners, pastWinners: winners, endedAt: new Date(), announced: false, attempts: 0 });
  await log(client, '🏆 Giveaway tiré au sort', giveaway, winners.length ? `Gagnant(s) : ${mentions(winners)}` : 'Aucun gagnant.');
  await tryAnnounce(client, giveaway);
}

// ---------- Actions (bot command and dashboard) ----------

async function findOrThrow(id) {
  const giveaway = await Giveaway.findByPk(id);
  if (!giveaway || giveaway.guildId !== process.env.GUILD_ID) throw userError('Giveaway introuvable.');
  return giveaway;
}

/** Creates a giveaway, and posts it right away unless its start is in the future. */
async function create(client, body, hostId) {
  const value = validatePayload(body);
  const giveaway = await Giveaway.create({ ...value, hostId, guildId: process.env.GUILD_ID, status: 'scheduled' });
  if (value.startsAt.getTime() > Date.now() + 1000) return giveaway;

  return withLock(giveaway.id, async () => {
    await giveaway.reload();
    if (giveaway.status !== 'scheduled') return giveaway;
    try {
      await publish(client, giveaway);
    } catch (err) {
      await giveaway.destroy();
      throw err;
    }
    return giveaway;
  });
}

function update(client, id, body) {
  return withLock(id, async () => {
    const giveaway = await findOrThrow(id);
    if (!['scheduled', 'active', 'failed'].includes(giveaway.status)) throw userError('Ce giveaway est terminé.');
    const value = validatePayload(body, giveaway);
    const status = giveaway.status === 'failed' ? 'scheduled' : giveaway.status;
    await giveaway.update({ ...value, status, attempts: 0, lastError: null });
    if (status === 'active') await refreshMessage(client, giveaway);
    return giveaway;
  });
}

function end(client, id) {
  return withLock(id, async () => {
    const giveaway = await findOrThrow(id);
    if (giveaway.status !== 'active') throw userError('Seul un giveaway en cours peut être terminé.');
    await finish(client, giveaway);
    return giveaway;
  });
}

function reroll(client, id) {
  return withLock(id, async () => {
    const giveaway = await findOrThrow(id);
    if (giveaway.status !== 'ended') throw userError('Le giveaway doit être terminé pour refaire un tirage.');
    const winners = await drawWinners(client, giveaway, giveaway.pastWinners);
    if (winners.length === 0) throw userError("Aucun autre participant éligible n'est disponible.");
    await giveaway.update({
      winners,
      pastWinners: [...giveaway.pastWinners, ...winners],
      rerolls: giveaway.rerolls + 1,
      announced: false,
      attempts: 0,
    });
    await log(client, '🔁 Nouveau tirage du giveaway', giveaway, `Gagnant(s) : ${mentions(winners)}`);
    await tryAnnounce(client, giveaway);
    return giveaway;
  });
}

function cancel(client, id) {
  return withLock(id, async () => {
    const giveaway = await findOrThrow(id);
    if (!['scheduled', 'active', 'failed'].includes(giveaway.status)) throw userError('Ce giveaway est déjà terminé.');
    await giveaway.update({ status: 'cancelled', endedAt: new Date() });
    await refreshMessage(client, giveaway).catch((err) => console.warn('[Giveaway] Message non modifié :', err.message));
    await log(client, '❌ Giveaway annulé', giveaway);
    return giveaway;
  });
}

function remove(id) {
  return withLock(id, async () => {
    const giveaway = await findOrThrow(id);
    if (giveaway.status === 'active') throw userError("Annulez ce giveaway avant de le supprimer.");
    await GiveawayEntry.destroy({ where: { giveawayId: giveaway.id } });
    await giveaway.destroy();
  });
}

async function list() {
  const giveaways = await Giveaway.findAll({
    where: { guildId: process.env.GUILD_ID },
    order: [['id', 'DESC']],
    limit: 200,
  });
  const counts = await GiveawayEntry.count({ group: ['giveawayId'] });
  const countById = new Map(counts.map((c) => [c.giveawayId, c.count]));
  return giveaways.map((g) => ({ ...g.toJSON(), entries: countById.get(g.id) || 0 }));
}

async function listEntries(id) {
  await findOrThrow(id);
  const entries = await GiveawayEntry.findAll({ where: { giveawayId: id }, order: [['createdAt', 'ASC']], raw: true });
  return entries.map((e) => e.userId);
}

// ---------- Participation ----------

/** @returns {Promise<string|null>} why the member cannot take part, or null */
async function missingRequirement(giveaway, member) {
  if (giveaway.requiredRoleId && !member.roles.cache.has(giveaway.requiredRoleId)) {
    return `il faut le rôle <@&${giveaway.requiredRoleId}>`;
  }
  if (giveaway.minLevel > 0) {
    const record = await UserXP.findByPk(member.id);
    if ((record?.level || 0) < giveaway.minLevel) return `il faut être au moins niveau ${giveaway.minLevel}`;
  }
  return null;
}

/** Joins or leaves. @returns {Promise<string>} the reply shown to the member */
function toggleEntry(client, id, member) {
  return withLock(id, async () => {
    const giveaway = await Giveaway.findByPk(id);
    if (!giveaway || giveaway.status !== 'active' || giveaway.endsAt <= new Date()) {
      return '⌛ Ce giveaway est terminé.';
    }

    const where = { giveawayId: giveaway.id, userId: member.id };
    if (await GiveawayEntry.destroy({ where })) {
      scheduleCounterRefresh(client, giveaway.id);
      return `👋 Vous ne participez plus au giveaway **${giveaway.prize}**.`;
    }

    const reason = await missingRequirement(giveaway, member);
    if (reason) return `🔒 Vous ne pouvez pas participer : ${reason}.`;

    await GiveawayEntry.create(where);
    scheduleCounterRefresh(client, giveaway.id);
    return `🎉 Vous participez au giveaway **${giveaway.prize}** ! Cliquez à nouveau pour vous retirer.`;
  });
}

async function handleButton(interaction) {
  await interaction.deferReply({ flags: MessageFlags.Ephemeral });
  const id = Number(interaction.customId.slice(BUTTON_PREFIX.length));
  let content;
  try {
    content = await toggleEntry(interaction.client, id, interaction.member);
  } catch (err) {
    console.error('[Giveaway] Participation :', err);
    content = '❌ Impossible d\'enregistrer votre participation, réessayez.';
  }
  await interaction.editReply({ content, allowedMentions: { parse: [] } });
}

// ---------- Scheduler ----------

/**
 * Publishes due giveaways, draws the finished ones and retries failed announcements.
 * Everything is read from the database, so nothing is lost when the bot restarts.
 */
async function processDue(client, now = new Date()) {
  const due = await Giveaway.findAll({
    where: {
      guildId: process.env.GUILD_ID,
      [Op.or]: [
        { status: 'scheduled', startsAt: { [Op.lte]: now } },
        { status: 'active', endsAt: { [Op.lte]: now } },
        { status: 'ended', announced: false, attempts: { [Op.lt]: MAX_ATTEMPTS } },
      ],
    },
  });

  for (const { id } of due) {
    await withLock(id, async () => {
      // Read again: a manual action may have run in the meantime
      const giveaway = await Giveaway.findByPk(id);
      if (!giveaway) return;

      if (giveaway.status === 'scheduled' && giveaway.startsAt <= now) {
        if (giveaway.endsAt <= now) {
          await giveaway.update({ status: 'failed', lastError: 'Le bot était hors ligne pendant toute la durée prévue.' });
          return;
        }
        try {
          await publish(client, giveaway);
        } catch (err) {
          const attempts = giveaway.attempts + 1;
          await giveaway.update({ status: attempts >= MAX_ATTEMPTS ? 'failed' : 'scheduled', attempts, lastError: err.message });
        }
      } else if (giveaway.status === 'active' && giveaway.endsAt <= now) {
        await finish(client, giveaway);
      } else if (giveaway.status === 'ended' && !giveaway.announced && giveaway.attempts < MAX_ATTEMPTS) {
        await tryAnnounce(client, giveaway);
      }
    }).catch((err) => console.error(`[Giveaway] #${id} :`, err.message));
  }
}

let timer = null;
let running = false;

function start(client) {
  if (timer) return;
  const tick = async () => {
    if (running) return;
    running = true;
    try {
      await processDue(client);
    } catch (err) {
      console.error('[Giveaway] Planificateur :', err.message);
    } finally {
      running = false;
    }
  };
  timer = setInterval(tick, CHECK_INTERVAL_MS);
  timer.unref?.();
  tick();
}

module.exports = {
  LIMITS,
  BUTTON_PREFIX,
  parseDuration,
  validatePayload,
  create,
  update,
  end,
  reroll,
  cancel,
  remove,
  list,
  listEntries,
  toggleEntry,
  handleButton,
  processDue,
  start,
};

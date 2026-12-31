const { SlashCommandBuilder, PermissionFlagsBits, MessageFlags, ChannelType } = require('discord.js');
const giveaways = require('../../services/giveawayService');
const embeds = require('../utils/embeds');

const STATUS_LABELS = { scheduled: '🕒 Programmé', active: '🟢 En cours' };

const idOption = (option) => option.setName('id').setDescription('Numéro du giveaway (voir /giveaway liste)').setRequired(true).setMinValue(1);

module.exports = {
  data: new SlashCommandBuilder()
    .setName('giveaway')
    .setDescription('Organiser des giveaways.')
    .setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild)
    .addSubcommand((sub) => sub
      .setName('creer')
      .setDescription('Lancer ou programmer un giveaway.')
      .addStringOption((o) => o.setName('lot').setDescription('Ce qu\'il y a à gagner').setRequired(true).setMaxLength(giveaways.LIMITS.prize))
      .addStringOption((o) => o.setName('duree').setDescription('Ex : 30m, 2h, 3j, 1w').setRequired(true))
      .addIntegerOption((o) => o.setName('gagnants').setDescription('Nombre de gagnants (1 par défaut)').setMinValue(1).setMaxValue(giveaways.LIMITS.maxWinners))
      .addChannelOption((o) => o.setName('salon').setDescription('Salon de publication (celui-ci par défaut)').addChannelTypes(ChannelType.GuildText, ChannelType.GuildAnnouncement))
      .addStringOption((o) => o.setName('description').setDescription('Détails affichés sous le lot').setMaxLength(giveaways.LIMITS.description))
      .addRoleOption((o) => o.setName('role_requis').setDescription('Rôle nécessaire pour participer'))
      .addIntegerOption((o) => o.setName('niveau_min').setDescription('Niveau d\'XP nécessaire pour participer').setMinValue(0).setMaxValue(giveaways.LIMITS.maxLevel))
      .addStringOption((o) => o.setName('debut_dans').setDescription('Publier plus tard, ex : 2h ou 1j')))
    .addSubcommand((sub) => sub.setName('liste').setDescription('Voir les giveaways programmés et en cours.'))
    .addSubcommand((sub) => sub.setName('terminer').setDescription('Tirer au sort immédiatement.').addIntegerOption(idOption))
    .addSubcommand((sub) => sub.setName('retirer').setDescription('Refaire le tirage d\'un giveaway terminé.').addIntegerOption(idOption))
    .addSubcommand((sub) => sub.setName('annuler').setDescription('Annuler un giveaway sans tirage.').addIntegerOption(idOption)),

  async execute(interaction, client) {
    await interaction.deferReply({ flags: MessageFlags.Ephemeral });
    const sub = interaction.options.getSubcommand();
    const reply = (embed) => interaction.editReply({ embeds: [embed] });

    try {
      if (sub === 'creer') {
        const duration = giveaways.parseDuration(interaction.options.getString('duree'));
        const delayText = interaction.options.getString('debut_dans');
        const delay = delayText ? giveaways.parseDuration(delayText) : 0;
        if (!duration || delay === null) {
          return reply(embeds.error('Durée illisible. Exemples : `30m`, `2h`, `3j`, `1j12h`, `1w`.'));
        }

        const startsAt = new Date(Date.now() + delay);
        const giveaway = await giveaways.create(client, {
          prize: interaction.options.getString('lot'),
          description: interaction.options.getString('description'),
          winnersCount: interaction.options.getInteger('gagnants') ?? 1,
          channelId: interaction.options.getChannel('salon')?.id || interaction.channelId,
          requiredRoleId: interaction.options.getRole('role_requis')?.id,
          minLevel: interaction.options.getInteger('niveau_min') ?? 0,
          startsAt,
          endsAt: new Date(startsAt.getTime() + duration),
        }, interaction.user.id);

        const when = giveaway.status === 'scheduled'
          ? `sera publié <t:${Math.floor(giveaway.startsAt.getTime() / 1000)}:R>`
          : 'est lancé';
        return reply(embeds.success(`Le giveaway **#${giveaway.id}** ${when} dans <#${giveaway.channelId}>.`));
      }

      if (sub === 'liste') {
        const open = (await giveaways.list()).filter((g) => STATUS_LABELS[g.status]);
        if (open.length === 0) return reply(embeds.info('Aucun giveaway programmé ou en cours.', '🎉 Giveaways'));
        const lines = open.slice(0, 15).map((g) =>
          `**#${g.id}** · ${STATUS_LABELS[g.status]} · **${g.prize}** · <#${g.channelId}> · fin <t:${Math.floor(new Date(g.endsAt).getTime() / 1000)}:R> · ${g.entries} participant(s)`);
        return reply(embeds.info(lines.join('\n').slice(0, 4000), '🎉 Giveaways'));
      }

      const id = interaction.options.getInteger('id');
      if (sub === 'terminer') {
        await giveaways.end(client, id);
        return reply(embeds.success(`Tirage du giveaway **#${id}** effectué.`));
      }
      if (sub === 'retirer') {
        await giveaways.reroll(client, id);
        return reply(embeds.success(`Nouveau tirage effectué pour le giveaway **#${id}**.`));
      }
      await giveaways.cancel(client, id);
      return reply(embeds.success(`Le giveaway **#${id}** est annulé.`));
    } catch (err) {
      if (!err.userFacing) console.error(`[/giveaway ${sub}]`, err);
      return reply(embeds.error(err.userFacing ? err.message : 'Une erreur est survenue.'));
    }
  },
};

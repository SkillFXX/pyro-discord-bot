const { EmbedBuilder } = require('discord.js');
const { ConfigHelper } = require('../../database');

const DEFAULT_PRIMARY = '#FF6B35'; // Pyro Orange

/** Main colour chosen in the dashboard, or Pyro orange when unset or invalid. */
function primaryColor() {
  const hex = String(ConfigHelper.getSync('embed_color', '') || '').trim().replace(/^#/, '');
  return /^[0-9a-f]{6}$/i.test(hex) ? `#${hex}` : DEFAULT_PRIMARY;
}

const COLORS = {
  // Read on every access so that a change in the dashboard applies without a restart
  get PRIMARY() { return primaryColor(); },
  SUCCESS: '#2ECC71',
  ERROR: '#E74C3C',
  INFO: '#3498DB',
  WARNING: '#F1C40F',
};

function createEmbed({ title, description, fields, color = null, footer, thumbnail, image }) {
  const finalColor = color || primaryColor();

  const embed = new EmbedBuilder()
    .setColor(finalColor)
    .setTimestamp();

  if (title) embed.setTitle(title);
  if (description) embed.setDescription(description);
  if (fields) embed.addFields(fields);
  if (thumbnail) embed.setThumbnail(thumbnail);
  if (image) embed.setImage(image);
  
  const customFooterText = ConfigHelper.getSync('embed_footer_text', null);
  const customFooterIcon = ConfigHelper.getSync('embed_footer_icon_url', null) || undefined;

  if (footer) {
    embed.setFooter({
      text: footer.text || customFooterText || 'Pyro Bot • Modération & Utilitaires',
      iconURL: footer.iconURL || customFooterIcon,
    });
  } else {
    embed.setFooter({
      text: customFooterText || 'Pyro Bot • Modération & Utilitaires',
      iconURL: customFooterIcon,
    });
  }

  return embed;
}

module.exports = {
  COLORS,
  primaryColor,
  success: (description, title = '✅ Succès') => createEmbed({ title, description, color: COLORS.SUCCESS }),
  error: (description, title = '❌ Erreur') => createEmbed({ title, description, color: COLORS.ERROR }),
  info: (description, title = 'ℹ️ Information') => createEmbed({ title, description, color: COLORS.INFO }),
  warning: (description, title = '⚠️ Avertissement') => createEmbed({ title, description, color: COLORS.WARNING }),
  custom: (title, description, color = COLORS.PRIMARY, fields = null, thumbnail = null, image = null, footer = null) => 
    createEmbed({ title, description, color, fields, thumbnail, image, footer }),
};

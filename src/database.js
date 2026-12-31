const { Sequelize, DataTypes } = require('sequelize');
const path = require('path');

const sequelize = new Sequelize({
  dialect: 'sqlite',
  storage: path.join(__dirname, '..', 'database.sqlite'),
  logging: false,
});

// Define Models

// 1. Config: Global settings key-value store
const Config = sequelize.define('Config', {
  key: {
    type: DataTypes.STRING,
    primaryKey: true,
  },
  value: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
});

// 2. Warn: User warnings
const Warn = sequelize.define('Warn', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  userId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  moderatorId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  reason: {
    type: DataTypes.STRING,
    allowNull: false,
  },
});

// 3. WarnAction: Configurable automated punishments at warns count threshold
const WarnAction = sequelize.define('WarnAction', {
  warnsCount: {
    type: DataTypes.INTEGER,
    primaryKey: true,
  },
  action: {
    type: DataTypes.STRING, // 'mute' | 'ban'
    allowNull: false,
  },
  duration: {
    type: DataTypes.INTEGER, // in seconds (for mutes), null for bans
    allowNull: true,
  },
});

// 4. Sanction: Logs for moderation actions (mute, kick, ban)
const Sanction = sequelize.define('Sanction', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  userId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  moderatorId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  type: {
    type: DataTypes.STRING, // 'mute' | 'kick' | 'ban'
    allowNull: false,
  },
  reason: {
    type: DataTypes.STRING,
    allowNull: true,
  },
});

// 5. UserXP: XP tracking
const UserXP = sequelize.define('UserXP', {
  userId: {
    type: DataTypes.STRING,
    primaryKey: true,
  },
  xp: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  level: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  lastMessageTimestamp: {
    type: DataTypes.DATE,
    allowNull: true,
  },
});

// 6. RoleReward: Level roles rewards
const RoleReward = sequelize.define('RoleReward', {
  level: {
    type: DataTypes.INTEGER,
    primaryKey: true,
  },
  roleId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  replacePreviousRole: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
});

// 7. AutomodRule: Configuration for auto-moderation per channel
const AutomodRule = sequelize.define('AutomodRule', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  channelId: {
    type: DataTypes.STRING, // Guild channel ID (or 'global')
    allowNull: false,
  },
  ruleType: {
    type: DataTypes.STRING, // 'spam' | 'duplicate' | 'words_blacklist' | 'words_whitelist'
    allowNull: false,
  },
  parameters: {
    type: DataTypes.TEXT, // JSON serialized array of words/settings
    defaultValue: '[]',
  },
  actions: {
    type: DataTypes.TEXT, // JSON serialized array of actions, e.g. ['delete', 'warn']
    defaultValue: '[]',
  },
  customReason: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  scope: {
    type: DataTypes.STRING, // 'all_messages' | 'new_threads'
    defaultValue: 'all_messages',
  },
  monitoredTypes: {
    type: DataTypes.STRING, // 'all' | 'text' | 'attachments'
    defaultValue: 'all',
  },
  muteDuration: {
    type: DataTypes.INTEGER, // in seconds (for mutes), default 600 (10 min)
    defaultValue: 600,
    allowNull: true,
  },
});

// 8. AutoRole: Roles given automatically to newcomers
const AutoRole = sequelize.define('AutoRole', {
  roleId: {
    type: DataTypes.STRING,
    primaryKey: true,
  },
});

// 9. XPMultiplier: Custom XP multiplier per channel
const XPMultiplier = sequelize.define('XPMultiplier', {
  channelId: {
    type: DataTypes.STRING,
    primaryKey: true,
  },
  multiplier: {
    type: DataTypes.FLOAT,
    defaultValue: 1.0,
  },
});

// 9b. RoleXPMultiplier: Custom XP multiplier per role
const RoleXPMultiplier = sequelize.define('RoleXPMultiplier', {
  roleId: {
    type: DataTypes.STRING,
    primaryKey: true,
  },
  multiplier: {
    type: DataTypes.FLOAT,
    defaultValue: 1.0,
  },
});

// 10. MessageLog: Tracks messages for analytics
const MessageLog = sequelize.define('MessageLog', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  userId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  channelId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  guildId: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  messageLength: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  wordCount: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  parentChannelId: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  threadName: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  isForum: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  roleIds: {
    type: DataTypes.TEXT, // JSON serialized array of role IDs
    defaultValue: '[]',
  },
}, {
  indexes: [
    { fields: ['userId'] },
    { fields: ['channelId'] },
    { fields: ['parentChannelId'] },
    { fields: ['isForum'] },
    { fields: ['createdAt'] },
  ],
});

// 11. VoiceLog: Tracks completed voice sessions for analytics
const VoiceLog = sequelize.define('VoiceLog', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  userId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  channelId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  guildId: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  durationSeconds: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  roleIds: {
    type: DataTypes.TEXT, // JSON serialized array of role IDs
    defaultValue: '[]',
  },
  joinedAt: {
    type: DataTypes.DATE,
    allowNull: false,
  },
  leftAt: {
    type: DataTypes.DATE,
    allowNull: false,
  },
}, {
  indexes: [
    { fields: ['userId'] },
    { fields: ['channelId'] },
    { fields: ['joinedAt'] },
    { fields: ['createdAt'] },
  ],
});

// 12. MemberLog: Tracks server joins and leaves for analytics
const MemberLog = sequelize.define('MemberLog', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  userId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  guildId: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  eventType: {
    type: DataTypes.STRING, // 'join' | 'leave'
    allowNull: false,
  },
}, {
  indexes: [
    { fields: ['userId'] },
    { fields: ['eventType'] },
    { fields: ['createdAt'] },
  ],
});

// 13. UserSnapshot: Cache of member details for rich analytics displays
const UserSnapshot = sequelize.define('UserSnapshot', {
  userId: {
    type: DataTypes.STRING,
    primaryKey: true,
  },
  username: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  displayName: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  avatarUrl: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  roles: {
    type: DataTypes.TEXT, // JSON serialized array of role IDs
    defaultValue: '[]',
  },
  lastSeenAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
});

// 14. Session: Web dashboard sessions stored persistently in SQLite
const Session = sequelize.define('Session', {
  sid: {
    type: DataTypes.STRING,
    primaryKey: true,
  },
  data: {
    type: DataTypes.TEXT,
    allowNull: false,
  },
  expires: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  indexes: [
    { fields: ['expires'] },
  ],
});

// 15. BrawlStarsRoleReward: Brawl Stars automated tier roles (trophies or ranked)
const BrawlStarsRoleReward = sequelize.define('BrawlStarsRoleReward', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  type: {
    type: DataTypes.STRING, // 'trophies' | 'ranked'
    allowNull: false,
    defaultValue: 'trophies',
  },
  threshold: {
    type: DataTypes.INTEGER, // Number of trophies (e.g. 20000) OR ranked tier index (1=Bronze I ... 19=Masters)
    allowNull: false,
  },
  roleId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  replacePreviousRole: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
}, {
  indexes: [
    { fields: ['type', 'threshold'] },
  ],
});

// 16. BrawlStarsUser: Link Discord users to their Brawl Stars player tag
const BrawlStarsUser = sequelize.define('BrawlStarsUser', {
  userId: {
    type: DataTypes.STRING,
    primaryKey: true,
  },
  playerTag: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  playerName: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  lastTrophies: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  highestTrophies: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  lastRankedRank: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  highestRankedRank: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  lastRankedPoints: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  highestRankedPoints: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  weekKey: {
    type: DataTypes.STRING(32),
    defaultValue: '',
  },
  weekStartTrophies: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  weekStartRankedRank: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  weeklyTrophyGain: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  weeklyRankedGain: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  previousWeekGain: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  previousWeekKey: {
    type: DataTypes.STRING(32),
    defaultValue: '',
  },
  lastCheckedAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  indexes: [
    { fields: ['playerTag'] },
  ],
});

// 17. BrawlStarsTrophyLog: Historical trophy records for graph tracking
const BrawlStarsTrophyLog = sequelize.define('BrawlStarsTrophyLog', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  userId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  playerTag: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  trophies: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  rankedRank: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  rankedPoints: {
    type: DataTypes.INTEGER,
    allowNull: true,
    defaultValue: 0,
  },
  recordedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
}, {
  indexes: [
    { fields: ['userId', 'recordedAt'] },
    { fields: ['playerTag', 'recordedAt'] },
  ],
});

// 18. CustomMessage: Messages, Rich Embeds, and Interactive Forms created from dashboard
const CustomMessage = sequelize.define('CustomMessage', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  name: {
    type: DataTypes.STRING,
    allowNull: false,
    defaultValue: 'Nouveau message',
  },
  type: {
    type: DataTypes.STRING, // 'text' | 'embed' | 'form'
    allowNull: false,
    defaultValue: 'embed',
  },
  channelId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  messageId: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  content: {
    type: DataTypes.TEXT, // Text content above embed or plain message
    allowNull: true,
    defaultValue: '',
  },
  embedData: {
    type: DataTypes.TEXT, // JSON serialized embed configuration
    allowNull: true,
    defaultValue: '{}',
  },
  formData: {
    type: DataTypes.TEXT, // JSON serialized form modal & submissions configuration
    allowNull: true,
    defaultValue: '{}',
  },
  status: {
    type: DataTypes.STRING, // 'draft' | 'sent' | 'error'
    defaultValue: 'draft',
  },
  lastError: {
    type: DataTypes.TEXT,
    allowNull: true,
  },
});

// 19. ScheduledPoll: Discord polls posted automatically on a daily/weekly schedule
const ScheduledPoll = sequelize.define('ScheduledPoll', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  channelId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  question: {
    type: DataTypes.STRING(300),
    allowNull: false,
  },
  answers: {
    type: DataTypes.JSON, // [{ text: string, emoji?: string }] (2 to 10 entries)
    allowNull: false,
    defaultValue: [],
  },
  allowMultiselect: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  durationHours: {
    type: DataTypes.INTEGER, // Poll lifetime on Discord (1 to 768 hours)
    defaultValue: 24,
  },
  time: {
    type: DataTypes.STRING, // 'HH:MM' in POLL_TIMEZONE
    allowNull: false,
    defaultValue: '12:00',
  },
  days: {
    type: DataTypes.JSON, // Days of the week to post on (0 = Sunday ... 6 = Saturday)
    allowNull: false,
    defaultValue: [0, 1, 2, 3, 4, 5, 6],
  },
  mentionRoleId: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  enabled: {
    type: DataTypes.BOOLEAN,
    defaultValue: true,
  },
  lastRunDate: {
    type: DataTypes.STRING, // 'YYYY-MM-DD' of the last post, prevents duplicates
    allowNull: true,
  },
});

// 20. PollResult: one row per poll posted by the scheduler, tracks the votes for statistics
const PollResult = sequelize.define('PollResult', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  scheduledPollId: {
    type: DataTypes.INTEGER, // Not a foreign key: results are kept when the schedule is deleted
    allowNull: true,
  },
  messageId: {
    type: DataTypes.STRING,
    allowNull: false,
    unique: true,
  },
  channelId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  question: {
    type: DataTypes.STRING(300),
    allowNull: false,
  },
  answers: {
    type: DataTypes.JSON, // [{ text: string, votes: number }]
    allowNull: false,
    defaultValue: [],
  },
  totalVotes: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  expiresAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
  status: {
    type: DataTypes.STRING, // 'open' | 'finalized' | 'deleted'
    allowNull: false,
    defaultValue: 'open',
  },
  votersSynced: {
    type: DataTypes.BOOLEAN, // true once the voters of a finalized poll have been stored
    defaultValue: false,
  },
}, {
  indexes: [{ fields: ['status'] }, { fields: ['scheduledPollId'] }],
});

// 21. PollVote: who voted for which answer of a posted poll (polls are not anonymous on Discord)
const PollVote = sequelize.define('PollVote', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  pollResultId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  userId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  answerIndex: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  answerText: {
    type: DataTypes.STRING(100),
    allowNull: false,
  },
}, {
  indexes: [{ fields: ['pollResultId'] }, { fields: ['userId'] }],
});

// 19. FormSubmission: User submissions from Discord modal forms
const FormSubmission = sequelize.define('FormSubmission', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  formId: {
    type: DataTypes.INTEGER,
    allowNull: false,
  },
  userId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  username: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  userAvatar: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  answers: {
    type: DataTypes.TEXT, // JSON serialized array of { id, label, value }
    allowNull: false,
    defaultValue: '[]',
  },
}, {
  indexes: [
    { fields: ['formId'] },
    { fields: ['userId'] },
  ],
});

// 20. UserInvite: Aggregated invite stats for an inviter per guild
const UserInvite = sequelize.define('UserInvite', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  guildId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  userId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  regular: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  bonus: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  leaves: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
  fake: {
    type: DataTypes.INTEGER,
    defaultValue: 0,
  },
}, {
  indexes: [
    { unique: true, fields: ['guildId', 'userId'] },
    { fields: ['guildId'] },
    { fields: ['userId'] },
  ],
});

// 21. MemberInvite: Origin record for each member on a guild (who invited them, invite code, date)
const MemberInvite = sequelize.define('MemberInvite', {
  id: {
    type: DataTypes.INTEGER,
    primaryKey: true,
    autoIncrement: true,
  },
  guildId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  userId: {
    type: DataTypes.STRING,
    allowNull: false,
  },
  inviterId: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  inviteCode: {
    type: DataTypes.STRING,
    allowNull: true,
  },
  isVanity: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  isFake: {
    type: DataTypes.BOOLEAN,
    defaultValue: false,
  },
  joinedAt: {
    type: DataTypes.DATE,
    defaultValue: DataTypes.NOW,
  },
  leftAt: {
    type: DataTypes.DATE,
    allowNull: true,
  },
}, {
  indexes: [
    { unique: true, fields: ['guildId', 'userId'] },
    { fields: ['guildId', 'inviterId'] },
  ],
});

// 22. Giveaway: scheduled draws, posted with a join button
const Giveaway = sequelize.define('Giveaway', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  guildId: { type: DataTypes.STRING, allowNull: false },
  channelId: { type: DataTypes.STRING, allowNull: false },
  messageId: { type: DataTypes.STRING, allowNull: true },
  hostId: { type: DataTypes.STRING, allowNull: true },
  prize: { type: DataTypes.STRING(200), allowNull: false },
  description: { type: DataTypes.TEXT, defaultValue: '' },
  winnersCount: { type: DataTypes.INTEGER, defaultValue: 1 },
  requiredRoleId: { type: DataTypes.STRING, allowNull: true },
  minLevel: { type: DataTypes.INTEGER, defaultValue: 0 },
  startsAt: { type: DataTypes.DATE, allowNull: false },
  endsAt: { type: DataTypes.DATE, allowNull: false },
  endedAt: { type: DataTypes.DATE, allowNull: true },
  status: { type: DataTypes.STRING, allowNull: false, defaultValue: 'scheduled' }, // 'scheduled' | 'active' | 'ended' | 'cancelled' | 'failed'
  winners: { type: DataTypes.JSON, defaultValue: [] }, // user IDs of the last draw
  pastWinners: { type: DataTypes.JSON, defaultValue: [] }, // excluded from rerolls
  rerolls: { type: DataTypes.INTEGER, defaultValue: 0 },
  announced: { type: DataTypes.BOOLEAN, defaultValue: false }, // false while a result still has to be posted
  attempts: { type: DataTypes.INTEGER, defaultValue: 0 },
  lastError: { type: DataTypes.TEXT, allowNull: true },
}, {
  indexes: [{ fields: ['status'] }],
});

// 23. GiveawayEntry: one row per participant
const GiveawayEntry = sequelize.define('GiveawayEntry', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  giveawayId: { type: DataTypes.INTEGER, allowNull: false },
  userId: { type: DataTypes.STRING, allowNull: false },
}, {
  // Not a unique index: with sync({ alter: true }), SQLite would make each column unique on its own.
  // giveawayService serializes the changes, which keeps one row per participant.
  indexes: [{ fields: ['giveawayId', 'userId'] }],
});

// In-memory cache for fast and synchronous access
const configMemoryCache = new Map();

// Marks a key known to be absent from the database. The caller's default must not be
// cached: the first reader would otherwise impose it (often null) on every other one.
const MISSING = Symbol('missing');

// Helper functions for Config key-value store
const ConfigHelper = {
  getSync(key, defaultValue = null) {
    const cached = configMemoryCache.get(key);
    return cached === undefined || cached === MISSING ? defaultValue : cached;
  },

  async preloadCache() {
    try {
      const records = await Config.findAll();
      for (const r of records) {
        try {
          configMemoryCache.set(r.key, JSON.parse(r.value));
        } catch (_) {}
      }
    } catch (e) {
      console.warn('[Database] Preload cache warning:', e.message);
    }
  },

  async get(key, defaultValue = null) {
    if (configMemoryCache.has(key)) {
      const cached = configMemoryCache.get(key);
      return cached === MISSING ? defaultValue : cached;
    }
    try {
      const record = await Config.findByPk(key);
      if (!record) {
        configMemoryCache.set(key, MISSING);
        return defaultValue;
      }
      const val = JSON.parse(record.value);
      configMemoryCache.set(key, val);
      return val;
    } catch (e) {
      console.error(`Error reading config for key ${key}:`, e);
      return defaultValue;
    }
  },

  async set(key, value) {
    try {
      await Config.upsert({
        key,
        value: JSON.stringify(value),
      });
      configMemoryCache.set(key, value);
      return true;
    } catch (e) {
      console.error(`Error setting config for key ${key}:`, e);
      return false;
    }
  },
  
  async delete(key) {
    try {
      const record = await Config.findByPk(key);
      if (record) {
        await record.destroy();
      }
      configMemoryCache.delete(key);
      return true;
    } catch (e) {
      console.error(`Error deleting config for key ${key}:`, e);
      return false;
    }
  }
};

/**
 * Ensures newly added columns exist in SQLite MessageLogs table
 */
async function ensureMessageLogColumns() {
  try {
    const [columns] = await sequelize.query('PRAGMA table_info(MessageLogs);');
    const columnNames = (columns || []).map(c => c.name);
    if (columnNames.length > 0) {
      if (!columnNames.includes('parentChannelId')) {
        await sequelize.query('ALTER TABLE MessageLogs ADD COLUMN parentChannelId VARCHAR(255);');
      }
      if (!columnNames.includes('threadName')) {
        await sequelize.query('ALTER TABLE MessageLogs ADD COLUMN threadName VARCHAR(255);');
      }
      if (!columnNames.includes('isForum')) {
        await sequelize.query('ALTER TABLE MessageLogs ADD COLUMN isForum BOOLEAN DEFAULT 0;');
      }
    }
  } catch (err) {
    console.warn('[Database] Column check notice:', err.message);
  }
}

/**
 * Ensures newly added columns exist in SQLite AutomodRules table
 */
async function ensureAutomodColumns() {
  try {
    const [columns] = await sequelize.query('PRAGMA table_info(AutomodRules);');
    const columnNames = (columns || []).map(c => c.name);
    if (columnNames.length > 0 && !columnNames.includes('muteDuration')) {
      await sequelize.query('ALTER TABLE AutomodRules ADD COLUMN muteDuration INTEGER DEFAULT 600;');
    }
  } catch (err) {
    console.warn('[Database] AutomodRule column check notice:', err.message);
  }
}

/**
 * Ensures newly added columns exist in SQLite BrawlStarsUsers and BrawlStarsTrophyLogs tables
 */
async function ensureBrawlStarsColumns() {
  try {
    const [userCols] = await sequelize.query('PRAGMA table_info(BrawlStarsUsers);');
    const userColNames = (userCols || []).map(c => c.name);
    if (userColNames.length > 0) {
      if (!userColNames.includes('lastRankedPoints')) {
        await sequelize.query('ALTER TABLE BrawlStarsUsers ADD COLUMN lastRankedPoints INTEGER DEFAULT 0;');
      }
      if (!userColNames.includes('highestRankedPoints')) {
        await sequelize.query('ALTER TABLE BrawlStarsUsers ADD COLUMN highestRankedPoints INTEGER DEFAULT 0;');
      }
      if (!userColNames.includes('weekKey')) {
        await sequelize.query("ALTER TABLE BrawlStarsUsers ADD COLUMN weekKey VARCHAR(32) DEFAULT '';");
      }
      if (!userColNames.includes('weekStartTrophies')) {
        await sequelize.query('ALTER TABLE BrawlStarsUsers ADD COLUMN weekStartTrophies INTEGER DEFAULT 0;');
      }
      if (!userColNames.includes('weekStartRankedRank')) {
        await sequelize.query('ALTER TABLE BrawlStarsUsers ADD COLUMN weekStartRankedRank INTEGER DEFAULT 0;');
      }
      if (!userColNames.includes('weeklyTrophyGain')) {
        await sequelize.query('ALTER TABLE BrawlStarsUsers ADD COLUMN weeklyTrophyGain INTEGER DEFAULT 0;');
      }
      if (!userColNames.includes('weeklyRankedGain')) {
        await sequelize.query('ALTER TABLE BrawlStarsUsers ADD COLUMN weeklyRankedGain INTEGER DEFAULT 0;');
      }
      if (!userColNames.includes('previousWeekGain')) {
        await sequelize.query('ALTER TABLE BrawlStarsUsers ADD COLUMN previousWeekGain INTEGER DEFAULT 0;');
      }
      if (!userColNames.includes('previousWeekKey')) {
        await sequelize.query("ALTER TABLE BrawlStarsUsers ADD COLUMN previousWeekKey VARCHAR(32) DEFAULT '';");
      }
    }

    const [logCols] = await sequelize.query('PRAGMA table_info(BrawlStarsTrophyLogs);');
    const logColNames = (logCols || []).map(c => c.name);
    if (logColNames.length > 0) {
      if (!logColNames.includes('rankedPoints')) {
        await sequelize.query('ALTER TABLE BrawlStarsTrophyLogs ADD COLUMN rankedPoints INTEGER DEFAULT 0;');
      }
      if (!logColNames.includes('rankedRank')) {
        await sequelize.query('ALTER TABLE BrawlStarsTrophyLogs ADD COLUMN rankedRank INTEGER DEFAULT 0;');
      }
    }
  } catch (err) {
    console.warn('[Database] Brawl Stars column check notice:', err.message);
  }
}

/**
 * Configure SQLite high-performance PRAGMAs:
 * - WAL mode (Write-Ahead Logging): allows concurrent reads during writes, prevents SQLITE_BUSY
 * - synchronous = NORMAL: faster writes while retaining durability in WAL mode
 * - cache_size = -64000: 64MB memory page cache
 * - temp_store = MEMORY: stores temporary tables in RAM
 */
async function initDatabasePragmas() {
  try {
    await sequelize.query('PRAGMA journal_mode = WAL;');
    await sequelize.query('PRAGMA synchronous = NORMAL;');
    await sequelize.query('PRAGMA cache_size = -64000;');
    await sequelize.query('PRAGMA temp_store = MEMORY;');
    await sequelize.query('PRAGMA foreign_keys = ON;');
    await ensureMessageLogColumns();
    await ensureAutomodColumns();
    await ensureBrawlStarsColumns();
    await ConfigHelper.preloadCache();
  } catch (err) {
    console.warn('[Database] Warning applying SQLite PRAGMAs:', err.message);
  }
}

// Log Event Configuration Keys and Definitions
const LOG_CONFIG_KEYS = [
  // Bot Logs
  { key: 'log_bot_tickets', label: 'Tickets', description: 'Ouverture, fermeture, réouverture, suppression et membres ajoutés/retirés', category: 'bot', default: true },
  { key: 'log_bot_sanctions', label: 'Sanctions & Avertissements', description: 'Avertissements (/warn) et sanctions automatiques par seuil', category: 'bot', default: true },
  { key: 'log_bot_moderation', label: 'Modération du Staff', description: 'Actions manuelles exécutées via le bot (/mute, /kick, /ban)', category: 'bot', default: true },
  { key: 'log_bot_voice_create', label: 'Salons Vocaux Temporaires', description: 'Création et suppression des salons Join-to-Create', category: 'bot', default: true },
  { key: 'log_bot_xp', label: 'XP & Niveaux', description: 'Passage de niveau (Level Up), rôles récompenses et commandes /adminxp', category: 'bot', default: true },
  { key: 'log_bot_automod', label: 'Automodération', description: 'Infractions détectées par l\'automod (spam, doublons, mots interdits, regex)', category: 'bot', default: true },
  { key: 'log_bot_giveaway', label: 'Giveaways', description: 'Lancement, tirage au sort et annulation des giveaways', category: 'bot', default: true },
  { key: 'log_bot_boot', label: 'Démarrage & Boot du Bot', description: 'Notification au démarrage et redémarrage de Pyro (ping, stats système)', category: 'bot', default: true },

  // Discord Logs
  { key: 'log_discord_member_join', label: 'Arrivée de Membre', description: 'Nouveaux membres rejoignant le serveur', category: 'discord', default: true },
  { key: 'log_discord_member_leave', label: 'Départ de Membre', description: 'Membres quittant le serveur', category: 'discord', default: true },
  { key: 'log_discord_bot_add', label: 'Ajout de Bots & Intégrations', description: 'Nouveaux bots ou intégrations ajoutés au serveur', category: 'discord', default: true },
  { key: 'log_discord_nickname_update', label: 'Changement de Pseudo', description: 'Modifications de surnom ou pseudo de membre', category: 'discord', default: true },
  { key: 'log_discord_role_update', label: 'Changement de Rôles Membres', description: 'Rôles ajoutés ou retirés aux membres', category: 'discord', default: true },
  { key: 'log_discord_server_roles', label: 'Rôles du Serveur', description: 'Création, suppression ou modification des rôles sur le serveur', category: 'discord', default: true },
  { key: 'log_discord_channels', label: 'Salons & Catégories', description: 'Création, suppression ou modification de salons et catégories', category: 'discord', default: true },
  { key: 'log_discord_invites', label: 'Liens d\'Invitation', description: 'Création et révocation d\'invitations sur le serveur', category: 'discord', default: true },
  { key: 'log_discord_timeouts', label: 'Timeouts / Mutes Discord', description: 'Exclusions temporaires appliquées ou levées', category: 'discord', default: true },
  { key: 'log_discord_bans', label: 'Bannissements & Débannissements', description: 'Membres bannis ou débannis sur Discord', category: 'discord', default: true },
  { key: 'log_discord_kicks', label: 'Expulsions (Kicks)', description: 'Membres expulsés du serveur', category: 'discord', default: true },
  { key: 'log_discord_voice_activity', label: 'Activité Vocale', description: 'Connexion, déconnexion ou changement de salon vocal', category: 'discord', default: false },
  { key: 'log_discord_threads', label: 'Threads & Posts Forum', description: 'Création ou suppression de fils de discussion ou posts forum', category: 'discord', default: true },
  { key: 'log_discord_message_events', label: 'Messages Supprimés & Modifiés', description: 'Suppression ou édition de messages avec historique', category: 'discord', default: true },
  { key: 'log_discord_guild_update', label: 'Paramètres du Serveur', description: 'Modifications du nom, icône, bannière, salon AFK, niveau de sécurité', category: 'discord', default: true },
  { key: 'log_discord_emojis', label: 'Émojis & Autocollants', description: 'Ajout, suppression ou renommage d\'émojis et stickers personnalisés', category: 'discord', default: true },
  { key: 'log_discord_scheduled_events', label: 'Événements Planifiés', description: 'Création, modification ou annulation d\'événements du serveur', category: 'discord', default: true },
  { key: 'log_discord_webhooks', label: 'Webhooks de Salons', description: 'Création, modification ou suppression de webhooks dans les salons', category: 'discord', default: true },
];

// Values the bot applies when a setting has never been saved. The dashboard displays
// them so that what is on screen matches what the bot actually does.
const CONFIG_DEFAULTS = {
  bot_status_type: 'PLAYING',
  bot_status_text: 'la modération de Pyro',
  bot_status_state: 'online',
  embed_color: '#FF6B35',
  xp_enabled: true,
  xp_min_gain: 15,
  xp_max_gain: 25,
  xp_cooldown_seconds: 60,
  xp_voice_enabled: false,
  xp_voice_gain: 10,
  xp_voice_interval_seconds: 60,
  xp_voice_min_members: 2,
  xp_voice_ignore_muted: true,
  xp_voice_ignore_deafened: true,
  xp_public_leaderboard: true,
  xp_leaderboard_search: true,
  music_enabled: false,
  music_lavalink_secure: false,
  music_247: false,
  music_allowed_roles: [],
  music_allowed_channels: [],
  ...Object.fromEntries(LOG_CONFIG_KEYS.map(k => [k.key, k.default])),
};

module.exports = {
  CONFIG_DEFAULTS,
  sequelize,
  initDatabasePragmas,
  ensureMessageLogColumns,
  Config,
  Warn,
  WarnAction,
  Sanction,
  UserXP,
  RoleReward,
  AutomodRule,
  AutoRole,
  XPMultiplier,
  RoleXPMultiplier,
  MessageLog,
  VoiceLog,
  MemberLog,
  UserSnapshot,
  Session,
  BrawlStarsRoleReward,
  BrawlStarsUser,
  BrawlStarsTrophyLog,
  CustomMessage,
  ScheduledPoll,
  PollResult,
  PollVote,
  FormSubmission,
  UserInvite,
  MemberInvite,
  Giveaway,
  GiveawayEntry,
  ConfigHelper,
  LOG_CONFIG_KEYS,
};

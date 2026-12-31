const express = require('express');
const giveaways = require('../../services/giveawayService');
const { requireAdmin } = require('../middleware/auth');
const { apiLimiter } = require('../middleware/rateLimiter');

function createGiveawaysRouter(client) {
  const router = express.Router();
  router.use(apiLimiter);

  // Shared error handling: validation messages go to the user, the rest is only logged
  const handle = (action) => async (req, res) => {
    try {
      return res.json((await action(req)) || { success: true });
    } catch (err) {
      if (err.userFacing) return res.status(400).json({ error: err.message });
      console.error('[Giveaways] Erreur :', err);
      return res.status(500).json({ error: 'Erreur lors du traitement du giveaway.' });
    }
  };
  const hostId = (req) => req.session.user?.id || null;

  router.get('/api/giveaways', requireAdmin, handle(async () => ({ giveaways: await giveaways.list(), limits: giveaways.LIMITS })));
  router.get('/api/giveaways/:id/entries', requireAdmin, handle(async (req) => ({ userIds: await giveaways.listEntries(req.params.id) })));
  router.post('/api/giveaways', requireAdmin, handle(async (req) => ({ giveaway: await giveaways.create(client, req.body, hostId(req)) })));
  router.put('/api/giveaways/:id', requireAdmin, handle(async (req) => ({ giveaway: await giveaways.update(client, req.params.id, req.body) })));
  router.post('/api/giveaways/:id/end', requireAdmin, handle(async (req) => ({ giveaway: await giveaways.end(client, req.params.id) })));
  router.post('/api/giveaways/:id/reroll', requireAdmin, handle(async (req) => ({ giveaway: await giveaways.reroll(client, req.params.id) })));
  router.post('/api/giveaways/:id/cancel', requireAdmin, handle(async (req) => ({ giveaway: await giveaways.cancel(client, req.params.id) })));
  router.delete('/api/giveaways/:id', requireAdmin, handle(async (req) => { await giveaways.remove(req.params.id); }));

  return router;
}

module.exports = createGiveawaysRouter;

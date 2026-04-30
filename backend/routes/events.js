const router = require('express').Router();
const { verifyToken } = require('../middleware/auth');
const { supabase } = require('../services/supabase');

// Get event history
router.get('/', verifyToken, async (req, res) => {
  const { data, error } = await supabase
    .from('events')
    .select('*')
    .eq('user_id', req.user.id)
    .order('created_at', { ascending: false })
    .limit(50);

  if (error) return res.status(500).json({ error: error.message });
  res.json(data);
});

// Delete event
router.delete('/:id', verifyToken, async (req, res) => {
  await supabase.from('events').delete()
    .eq('id', req.params.id)
    .eq('user_id', req.user.id);
  res.json({ message: 'Evento eliminado' });
});

module.exports = router;
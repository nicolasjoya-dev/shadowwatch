const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { supabase } = require('../services/supabase');

router.post('/register', async (req, res) => {
  try {
    const { email, password, name } = req.body;
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return res.status(400).json({ error: error.message });

    // Insert profile
    await supabase.from('profiles').insert({
      id: data.user.id, name, phone: null
    });

    res.json({ message: 'Usuario creado exitosamente', user: data.user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const { data, error } = await supabase.auth.signInWithPassword({
      email, password
    });
    if (error) return res.status(401).json({ error: error.message });

    res.json({ token: data.session.access_token, user: data.user });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
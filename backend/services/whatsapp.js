// Using CallMeBot (free) — no Twilio needed
const axios = require('axios');
const { supabase } = require('./supabase');

async function sendAlert(userId, timestamp) {
  try {
    // Get user's phone from profile
    const { data: profile } = await supabase
      .from('profiles')
      .select('phone, whatsapp_apikey')
      .eq('id', userId)
      .single();

    if (!profile?.phone || !profile?.whatsapp_apikey) return;

    const time = new Date(timestamp).toLocaleString('es-CO', {
      timeZone: 'America/Bogota'
    });

    const message = encodeURIComponent(
      `🚨 *SHADOWWATCH ALERTA*\n⚠️ Movimiento detectado\n🕐 ${time}\n🔗 Ver en vivo: ${process.env.FRONTEND_URL}`
    );

    await axios.get(
      `https://api.callmebot.com/whatsapp.php?phone=${profile.phone}&text=${message}&apikey=${profile.whatsapp_apikey}`
    );
  } catch (err) {
    console.error('[WHATSAPP]', err.message);
  }
}

module.exports = { sendAlert };
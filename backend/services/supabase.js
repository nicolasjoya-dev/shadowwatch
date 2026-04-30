const { createClient } = require('@supabase/supabase-js');

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY
);

async function saveEvent({ roomId, userId, imageData, timestamp }) {
  // Upload image to Supabase Storage
  let imageUrl = null;
  if (imageData) {
    const buffer = Buffer.from(imageData.split(',')[1], 'base64');
    const filename = `events/${userId}/${Date.now()}.jpg`;
    const { data } = await supabase.storage
      .from('snapshots')
      .upload(filename, buffer, { contentType: 'image/jpeg' });
    if (data) {
      const { data: urlData } = supabase.storage
        .from('snapshots').getPublicUrl(filename);
      imageUrl = urlData.publicUrl;
    }
  }

  return supabase.from('events').insert({
    user_id: userId,
    room_id: roomId,
    image_url: imageUrl,
    created_at: timestamp
  });
}

module.exports = { supabase, saveEvent };
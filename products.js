// netlify/functions/products.js
const supabase  = require('./_supabase');
const cloudinary = require('cloudinary').v2;

cloudinary.config({
  cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
  api_key:    process.env.CLOUDINARY_API_KEY,
  api_secret: process.env.CLOUDINARY_API_SECRET,
});

const CORS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Content-Type': 'application/json'
};

function isAdmin(event) {
  const token = (event.headers.authorization || '').replace('Bearer ', '');
  return !!token && token.length > 10; // simplified check
}

function resp(statusCode, body) {
  return { statusCode, headers: CORS, body: JSON.stringify(body) };
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers: CORS, body: '' };

  const path   = event.path.replace(/.*\/products/, '');
  const pathId = path.replace('/', '');
  const method = event.httpMethod;

  try {
    // GET /api/products — all products (public)
    if (method === 'GET' && !pathId) {
      const { data, error } = await supabase.from('products').select('*').order('id');
      if (error) throw error;
      return resp(200, { success: true, data });
    }

    // GET /api/products/:id
    if (method === 'GET' && pathId) {
      const { data, error } = await supabase.from('products').select('*').eq('id', pathId).single();
      if (error) throw error;
      return resp(200, { success: true, data });
    }

    // POST /api/products — add product (admin)
    if (method === 'POST') {
      if (!isAdmin(event)) return resp(401, { success: false, message: 'Unauthorized' });
      const body = JSON.parse(event.body || '{}');
      const { name, category, price, stock, description, badge, emoji, bg_color, image_base64 } = body;
      if (!name || !price) return resp(400, { success: false, message: 'Name and price required' });

      let image_path = null;
      // Upload image to Cloudinary if provided
      if (image_base64) {
        const upload = await cloudinary.uploader.upload(image_base64, {
          folder: 'niqab-nukhba',
          transformation: [{ width: 800, height: 900, crop: 'fill', quality: 'auto' }]
        });
        image_path = upload.secure_url;
      }

      const { data, error } = await supabase.from('products').insert({
        name, category, price: parseInt(price), stock: parseInt(stock)||0,
        description: description||'', badge: badge||null,
        emoji: emoji||'🖤', bg_color: bg_color||'#F5F0E8', image_path
      }).select().single();
      if (error) throw error;
      return resp(200, { success: true, data });
    }

    // PUT /api/products/:id — update product (admin)
    if (method === 'PUT' && pathId) {
      if (!isAdmin(event)) return resp(401, { success: false, message: 'Unauthorized' });
      const body = JSON.parse(event.body || '{}');
      const { name, category, price, stock, description, badge, emoji, bg_color, image_base64, removeImage } = body;

      // Get existing
      const { data: existing } = await supabase.from('products').select('*').eq('id', pathId).single();
      if (!existing) return resp(404, { success: false, message: 'Not found' });

      let image_path = existing.image_path;

      // Remove image
      if (removeImage === true) {
        if (existing.image_path) {
          const pid = existing.image_path.split('/').pop().split('.')[0];
          await cloudinary.uploader.destroy('niqab-nukhba/' + pid).catch(()=>{});
        }
        image_path = null;
      }

      // Upload new image
      if (image_base64) {
        // Delete old from cloudinary
        if (existing.image_path) {
          const parts = existing.image_path.split('/');
          const pid = parts.slice(-2).join('/').split('.')[0];
          await cloudinary.uploader.destroy(pid).catch(()=>{});
        }
        const upload = await cloudinary.uploader.upload(image_base64, {
          folder: 'niqab-nukhba',
          transformation: [{ width: 800, height: 900, crop: 'fill', quality: 'auto' }]
        });
        image_path = upload.secure_url;
      }

      const { data, error } = await supabase.from('products').update({
        name: name||existing.name,
        category: category||existing.category,
        price: parseInt(price)||existing.price,
        stock: parseInt(stock)||0,
        description: description||'',
        badge: badge||null,
        emoji: emoji||existing.emoji,
        bg_color: bg_color||existing.bg_color,
        image_path,
        updated_at: new Date().toISOString()
      }).eq('id', pathId).select().single();
      if (error) throw error;
      return resp(200, { success: true, data });
    }

    // DELETE /api/products/:id (admin)
    if (method === 'DELETE' && pathId) {
      if (!isAdmin(event)) return resp(401, { success: false, message: 'Unauthorized' });
      const { data: existing } = await supabase.from('products').select('image_path').eq('id', pathId).single();
      if (existing?.image_path) {
        const parts = existing.image_path.split('/');
        const pid = parts.slice(-2).join('/').split('.')[0];
        await cloudinary.uploader.destroy(pid).catch(()=>{});
      }
      const { error } = await supabase.from('products').delete().eq('id', pathId);
      if (error) throw error;
      return resp(200, { success: true });
    }

    return resp(404, { error: 'Not found' });
  } catch(e) {
    console.error(e);
    return resp(500, { success: false, message: e.message });
  }
};

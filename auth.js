// netlify/functions/auth.js
const bcrypt   = require('bcryptjs');
const supabase = require('./_supabase');

const ADMIN_USER = process.env.ADMIN_USERNAME || 'Admin';
const ADMIN_PASS = process.env.ADMIN_PASSWORD || 'Admin@098@';

// Simple token store (in production use JWT)
const sessions = new Map();

function makeToken() {
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

exports.handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Content-Type': 'application/json'
  };

  if (event.httpMethod === 'OPTIONS')
    return { statusCode: 200, headers, body: '' };

  const path = event.path.replace('/.netlify/functions/auth', '').replace('/api/auth','');

  // POST /login
  if (event.httpMethod === 'POST' && path === '/login') {
    const { username, password } = JSON.parse(event.body || '{}');
    if (username === ADMIN_USER && password === ADMIN_PASS) {
      const token = makeToken();
      sessions.set(token, { username, time: Date.now() });
      return { statusCode: 200, headers, body: JSON.stringify({ success: true, token, username }) };
    }
    return { statusCode: 200, headers, body: JSON.stringify({ success: false, message: 'Invalid credentials.' }) };
  }

  // POST /logout
  if (event.httpMethod === 'POST' && path === '/logout') {
    const token = (event.headers.authorization || '').replace('Bearer ', '');
    sessions.delete(token);
    return { statusCode: 200, headers, body: JSON.stringify({ success: true }) };
  }

  // GET /me
  if (event.httpMethod === 'GET' && path === '/me') {
    const token = (event.headers.authorization || '').replace('Bearer ', '');
    const session = sessions.get(token);
    if (session) return { statusCode: 200, headers, body: JSON.stringify({ loggedIn: true, username: session.username }) };
    return { statusCode: 200, headers, body: JSON.stringify({ loggedIn: false }) };
  }

  return { statusCode: 404, headers, body: JSON.stringify({ error: 'Not found' }) };
};

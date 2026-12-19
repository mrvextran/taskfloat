const { createClient } = require('@supabase/supabase-js');
const WebSocket = require('ws');

try {
  require('dotenv').config();
} catch (e) {
  // dotenv only required for local development
}

const SUPABASE_URL = process.env.SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY || '';

let supabase = null;
try {
  if (SUPABASE_URL && SUPABASE_ANON_KEY) {
    supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: { persistSession: false },
      realtime: { transport: WebSocket }
    });
  }
} catch (e) {
  console.error('Supabase init error:', e);
}

module.exports = supabase;

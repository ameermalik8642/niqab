// netlify/functions/users.js
const supabase = require('./_supabase');

const CORS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Content-Type': 'application/json'
};
function isAdmin(e){ const t=(e.headers.authorization||'').replace('Bearer ',''); return !!t&&t.length>10; }
function resp(s,b){ return {statusCode:s,headers:CORS,body:JSON.stringify(b)}; }

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return {statusCode:200,headers:CORS,body:''};
  const path   = event.path.replace(/.*\/users/, '');
  const pathId = path.replace('/','');
  const method = event.httpMethod;

  try {
    if (!isAdmin(event) && method !== 'POST') return resp(401,{success:false,message:'Unauthorized'});

    if (method==='GET' && !pathId) {
      const {data,error} = await supabase.from('users').select('*').order('id');
      if(error) throw error;
      return resp(200,{success:true,data});
    }

    if (method==='POST') {
      const b = JSON.parse(event.body||'{}');
      if (!b.first_name || !b.email) return resp(400,{success:false,message:'Name and email required'});
      const cols=['#2563EB','#C9A84C','#16A34A','#DC2626','#7C3AED','#0891B2'];
      const color = b.color || cols[Math.floor(Math.random()*cols.length)];
      const {data,error} = await supabase.from('users').insert({
        first_name:b.first_name, last_name:b.last_name||'',
        email:b.email, phone:b.phone||'',
        role:b.role||'Customer', status:b.status||'Active', color
      }).select().single();
      if(error) return resp(400,{success:false,message:'Email may already exist'});
      return resp(200,{success:true,data});
    }

    if (method==='PUT' && pathId) {
      const b  = JSON.parse(event.body||'{}');
      const {data:ex} = await supabase.from('users').select('*').eq('id',pathId).single();
      if(!ex) return resp(404,{success:false,message:'Not found'});
      const {data,error} = await supabase.from('users').update({
        first_name:b.first_name||ex.first_name, last_name:b.last_name||ex.last_name,
        email:b.email||ex.email, phone:b.phone||ex.phone,
        role:b.role||ex.role, status:b.status||ex.status
      }).eq('id',pathId).select().single();
      if(error) throw error;
      return resp(200,{success:true,data});
    }

    if (method==='DELETE' && pathId) {
      const {error} = await supabase.from('users').delete().eq('id',pathId);
      if(error) throw error;
      return resp(200,{success:true});
    }

    return resp(404,{error:'Not found'});
  } catch(e){ return resp(500,{success:false,message:e.message}); }
};

// netlify/functions/contacts.js
const supabase = require('./_supabase');

const CORS = {
  'Access-Control-Allow-Origin':  '*',
  'Access-Control-Allow-Headers': 'Content-Type, Authorization',
  'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
  'Content-Type': 'application/json'
};
function isAdmin(e){ const t=(e.headers.authorization||'').replace('Bearer ',''); return !!t&&t.length>10; }
function resp(s,b){ return {statusCode:s,headers:CORS,body:JSON.stringify(b)}; }

async function nextId() {
  const {data} = await supabase.from('contact_messages').select('msg_id').order('created_at',{ascending:false}).limit(1);
  if (!data||!data.length) return '#MSG-001';
  const num = parseInt((data[0].msg_id||'#MSG-000').replace('#MSG-','')) + 1;
  return '#MSG-' + String(num).padStart(3,'0');
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return {statusCode:200,headers:CORS,body:''};
  const rawPath = event.path.replace(/.*\/contacts/, '');
  const method  = event.httpMethod;

  try {
    // GET all (admin)
    if (method==='GET') {
      if (!isAdmin(event)) return resp(401,{success:false,message:'Unauthorized'});
      const {data,error} = await supabase.from('contact_messages').select('*').order('created_at',{ascending:false});
      if(error) throw error;
      return resp(200,{success:true,data});
    }

    // POST - public submit
    if (method==='POST' && rawPath==='') {
      const b = JSON.parse(event.body||'{}');
      if (!b.name||!b.message) return resp(400,{success:false,message:'Name and message required'});
      const id   = await nextId();
      const now  = new Date();
      const date = now.toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
      const time = now.toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit'});
      const {error} = await supabase.from('contact_messages').insert({
        msg_id:id, name:b.name, phone:b.phone||'', email:b.email||'',
        subject:b.subject||'General', message:b.message,
        is_read:false, msg_date:date, msg_time:time
      });
      if(error) throw error;
      return resp(200,{success:true,id});
    }

    // PUT mark read
    if (method==='PUT' && rawPath.includes('/read')) {
      if (!isAdmin(event)) return resp(401,{success:false,message:'Unauthorized'});
      if (rawPath.includes('read-all')) {
        await supabase.from('contact_messages').update({is_read:true}).neq('is_read',true);
      } else {
        const id = rawPath.replace('/','').replace('/read','');
        await supabase.from('contact_messages').update({is_read:true}).eq('msg_id', decodeURIComponent(id));
      }
      return resp(200,{success:true});
    }

    // DELETE all
    if (method==='DELETE' && rawPath.includes('all/clear')) {
      if (!isAdmin(event)) return resp(401,{success:false,message:'Unauthorized'});
      await supabase.from('contact_messages').delete().neq('msg_id','');
      return resp(200,{success:true});
    }

    // DELETE one
    if (method==='DELETE') {
      if (!isAdmin(event)) return resp(401,{success:false,message:'Unauthorized'});
      const id = decodeURIComponent(rawPath.replace('/',''));
      await supabase.from('contact_messages').delete().eq('msg_id',id);
      return resp(200,{success:true});
    }

    return resp(404,{error:'Not found'});
  } catch(e){ return resp(500,{success:false,message:e.message}); }
};

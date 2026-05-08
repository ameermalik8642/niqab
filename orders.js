// netlify/functions/orders.js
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
  const { data } = await supabase.from('orders').select('order_id').order('created_at',{ascending:false}).limit(1);
  if (!data || !data.length) return '#ORD-001';
  const num = parseInt((data[0].order_id||'#ORD-000').replace('#ORD-','')) + 1;
  return '#ORD-' + String(num).padStart(3,'0');
}

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') return {statusCode:200,headers:CORS,body:''};
  const path   = event.path.replace(/.*\/orders/, '');
  const pathId = decodeURIComponent(path.replace('/',''));
  const method = event.httpMethod;

  try {
    if (method==='GET' && !pathId) {
      if (!isAdmin(event)) return resp(401,{success:false,message:'Unauthorized'});
      const {data,error} = await supabase.from('orders').select('*').order('created_at',{ascending:false});
      if(error) throw error;
      return resp(200,{success:true,data});
    }

    if (method==='POST') {
      const b = JSON.parse(event.body||'{}');
      if (!b.customer_name) return resp(400,{success:false,message:'Customer name required'});
      const id    = await nextId();
      const today = b.order_date || new Date().toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'});
      const {data,error} = await supabase.from('orders').insert({
        order_id:id, customer_name:b.customer_name, product_name:b.product_name||'',
        qty:parseInt(b.qty)||1, amount:parseInt(b.amount)||0,
        payment_method:b.payment_method||'', status:b.status||'Pending',
        notes:b.notes||'', order_date:today
      }).select().single();
      if(error) throw error;
      return resp(200,{success:true,data});
    }

    if (method==='PUT' && pathId) {
      if (!isAdmin(event)) return resp(401,{success:false,message:'Unauthorized'});
      const b = JSON.parse(event.body||'{}');
      const {data:ex} = await supabase.from('orders').select('*').eq('order_id',pathId).single();
      if(!ex) return resp(404,{success:false,message:'Not found'});
      const {data,error} = await supabase.from('orders').update({
        customer_name:b.customer_name||ex.customer_name, product_name:b.product_name||ex.product_name,
        qty:parseInt(b.qty)||ex.qty, amount:parseInt(b.amount)||ex.amount,
        payment_method:b.payment_method||ex.payment_method, status:b.status||ex.status,
        notes:b.notes||'', order_date:b.order_date||ex.order_date
      }).eq('order_id',pathId).select().single();
      if(error) throw error;
      return resp(200,{success:true,data});
    }

    if (method==='DELETE' && pathId) {
      if (!isAdmin(event)) return resp(401,{success:false,message:'Unauthorized'});
      const {error} = await supabase.from('orders').delete().eq('order_id',pathId);
      if(error) throw error;
      return resp(200,{success:true});
    }

    return resp(404,{error:'Not found'});
  } catch(e){ return resp(500,{success:false,message:e.message}); }
};

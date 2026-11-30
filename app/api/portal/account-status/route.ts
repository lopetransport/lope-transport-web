import { NextResponse } from 'next/server';
import { serverSupabase } from '../../../../lib/supabase-server';
import { sendActivationEmail } from '../../../../lib/activation-email';

export const runtime = 'nodejs';

const statuses = new Set(['pending_review','active','suspended']);
const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function response(body: Record<string, unknown>, status = 200){
  return NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
}

export async function POST(request: Request){
  const origin = request.headers.get('origin');
  if(origin){
    try{
      if(new URL(origin).host !== new URL(request.url).host) return response({error:'Invalid request origin.'},403);
    }catch{return response({error:'Invalid request origin.'},403)}
  }
  let body: unknown;
  try{
    if((request.headers.get('content-type') || '').split(';')[0].trim() !== 'application/json') return response({error:'JSON request required.'},415);
    body = await request.json();
  }catch{return response({error:'The account status request could not be read.'},400)}
  if(!body || typeof body !== 'object') return response({error:'Invalid account status request.'},400);
  const payload = body as {profileId?: unknown; status?: unknown};
  if(typeof payload.profileId !== 'string' || !uuidPattern.test(payload.profileId) || typeof payload.status !== 'string' || !statuses.has(payload.status)){
    return response({error:'A valid profile and account status are required.'},400);
  }
  const status = payload.status as 'pending_review'|'active'|'suspended';
  const sb = await serverSupabase();
  const {data:{user},error:userError} = await sb.auth.getUser();
  if(userError || !user) return response({error:'You must be signed in as an active administrator.'},401);
  const {data:actor,error:actorError} = await sb.from('profiles').select('id,role,account_status').eq('id',user.id).single();
  if(actorError || !actor || actor.role !== 'admin' || actor.account_status !== 'active') return response({error:'Only an active administrator can approve accounts.'},403);
  if(payload.profileId === user.id) return response({error:'Your own administrator status cannot be changed here.'},403);

  const {data:target,error:targetError} = await sb.from('profiles').select('id,email,company_name,contact_person,role,account_status').eq('id',payload.profileId).single();
  if(targetError || !target) return response({error:'That account could not be found.'},404);
  if(target.role === 'admin') return response({error:'Administrator accounts must be managed by a trusted administrator.'},403);
  const {data:updated,error:updateError} = await sb.from('profiles').update({account_status:status}).eq('id',payload.profileId).select('id').single();
  if(updateError || !updated) return response({error:updateError?.message || 'The account status could not be updated.'},400);

  const becameActive = target.account_status !== 'active' && status === 'active';
  if(!becameActive) return response({updated:true,emailSent:false,message:'Account status updated.'});
  const emailResult = await sendActivationEmail({email:target.email,companyName:target.company_name,contactPerson:target.contact_person,role:target.role});
  if(!emailResult.sent){
    console.error('[account-status] activation email failed',emailResult.reason);
    return response({updated:true,emailSent:false,message:'Account activated, but the activation email could not be sent. Add the Resend variables in Vercel and try again.'});
  }
  return response({updated:true,emailSent:true,message:'Account activated and activation email sent.'});
}

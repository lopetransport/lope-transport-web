import {NextResponse} from 'next/server';
import {serverSupabase} from '../../../../lib/supabase-server';
import {sendQuoteEmail,type QuoteLineItem} from '../../../../lib/quote-email';
export const runtime='nodejs';
const uuidPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const response=(body:Record<string,unknown>,status=200)=>NextResponse.json(body,{status,headers:{'Cache-Control':'no-store'}});
function finite(value:unknown,min=0,max=100000000){const n=typeof value==='number'?value:Number(value);return Number.isFinite(n)&&n>=min&&n<=max?n:null;}
function clean(value:unknown,max:number){return typeof value==='string'?value.trim().slice(0,max):'';}
function validDate(value:unknown){if(typeof value!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;const time=Date.parse(`${value}T12:00:00Z`);return Number.isFinite(time)?value:null;}
export async function POST(request:Request){
 const origin=request.headers.get('origin');if(origin){try{if(new URL(origin).host!==new URL(request.url).host)return response({error:'Invalid request origin.'},403)}catch{return response({error:'Invalid request origin.'},403)}}
 let body:unknown;try{if((request.headers.get('content-type')||'').split(';')[0].trim()!=='application/json')return response({error:'JSON request required.'},415);body=await request.json()}catch{return response({error:'The quote request could not be read.'},400)}
 if(!body||typeof body!=='object')return response({error:'Invalid quote request.'},400);
 const payload=body as Record<string,unknown>,enquiryId=clean(payload.enquiryId,80);
 if(!uuidPattern.test(enquiryId))return response({error:'Choose a valid enquiry.'},400);
 const lineItems=Array.isArray(payload.lineItems)?payload.lineItems.map(item=>{if(!item||typeof item!=='object')return null;const row=item as Record<string,unknown>,description=clean(row.description,160),quantity=finite(row.quantity,0.01,10000),unitRate=finite(row.unitRate,0,100000000);return description&&quantity!==null&&unitRate!==null?{description,quantity,unitRate}:null}).filter((item):item is QuoteLineItem=>!!item).slice(0,12):[];
 if(!lineItems.length)return response({error:'Add at least one priced scope item.'},400);
 const tonnage=finite(payload.tonnage??0.01,0.01,100);if(tonnage===null)return response({error:'Enter a confirmed tonnage between 0.01 and 100 tonnes.'},400);
 const fuelPercent=finite(payload.fuelLevyPercent,0,100)??0,vatPercent=finite(payload.vatPercent,0,100)??15,tolls=finite(payload.tolls,0,100000000)??0;
 const subtotal=lineItems.reduce((sum,item)=>sum+item.quantity*item.unitRate,0),fuelLevy=Math.round(subtotal*fuelPercent)/100,preVat=subtotal+fuelLevy+tolls,vat=Math.round(preVat*vatPercent)/100,total=Math.round((preVat+vat)*100)/100;
 if(!Number.isFinite(total)||total<=0)return response({error:'The quote total must be greater than zero.'},400);
 const sb=await serverSupabase(),{data:{user},error:userError}=await sb.auth.getUser();if(userError||!user)return response({error:'You must be signed in as an active administrator.'},401);
 const {data:actor,error:actorError}=await sb.from('profiles').select('id,role,account_status').eq('id',user.id).single();if(actorError||!actor||actor.role!=='admin'||actor.account_status!=='active')return response({error:'Only an active administrator can send quotes.'},403);
 const {data:enquiry,error:enquiryError}=await sb.from('freight_enquiries').select('id,pickup,delivery,capacity,cargo,date,name,company,email,status').eq('id',enquiryId).single();if(enquiryError||!enquiry)return response({error:'That website enquiry could not be found.'},404);
 const {data:existing,error:existingError}=await sb.from('quotes').select('id').eq('freight_enquiry_id',enquiryId).maybeSingle();if(existingError)return response({error:existingError.message},400);
 const clientId=null;
 const quoteValues={client_id:clientId,freight_enquiry_id:enquiryId,origin:enquiry.pickup,destination:enquiry.delivery,cargo_type:enquiry.cargo,tonnage,preferred_date:enquiry.date,status:'quoted',quoted_amount:total};
 let quoteId:string|null=null;
 if(existing?.id){const {data:updated,error:updateError}=await sb.from('quotes').update(quoteValues).eq('id',existing.id).select('id').single();if(updateError||!updated)return response({error:updateError?.message||'The quote could not be updated.'},400);quoteId=updated.id}else{const {data:created,error:createError}=await sb.from('quotes').insert(quoteValues).select('id').single();if(createError||!created)return response({error:createError?.message||'The quote could not be created.'},400);quoteId=created.id}
 await sb.from('freight_enquiries').update({status:'in_progress'}).eq('id',enquiryId);
 const emailResult=await sendQuoteEmail({recipient:{email:enquiry.email,name:enquiry.name,company:enquiry.company},origin:enquiry.pickup,destination:enquiry.delivery,cargo:enquiry.cargo,tonnage,preferredDate:enquiry.date,lineItems,subtotal,fuelLevy,tolls,vat,total,validUntil:validDate(payload.validUntil),notes:clean(payload.notes,2000),terms:clean(payload.terms,2000)});
 if(!emailResult.sent)return response({quoteId,emailSent:false,message:'Quote saved, but the email could not be sent. Check the Resend configuration and resend from this enquiry.'});
 return response({quoteId,emailSent:true,message:`Quote ${quoteId!.slice(0,8).toUpperCase()} sent to ${enquiry.email}.`});
}

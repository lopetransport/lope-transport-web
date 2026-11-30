type ActivationRole = 'client' | 'hauler';

export type ActivationRecipient = {
  email: string;
  companyName?: string | null;
  contactPerson?: string | null;
  role: ActivationRole;
};

export type ActivationEmailResult =
  | {sent: true}
  | {sent: false; reason: 'missing_config' | 'invalid_config' | 'provider_error'};

function escapeHtml(value: string){
  return value.replace(/[&<>"']/g, character => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[character] || character));
}

function absoluteSiteUrl(pathname: string){
  const configured = process.env.NEXT_PUBLIC_SITE_URL || 'https://www.lopetransport.co.za';
  try{
    return new URL(pathname, configured).toString();
  }catch{
    return `https://www.lopetransport.co.za${pathname}`;
  }
}

function portalUrl(role: ActivationRole){
  const url = new URL(absoluteSiteUrl('/portal/login'));
  url.searchParams.set('account', role);
  return url.toString();
}

export async function sendActivationEmail(recipient: ActivationRecipient): Promise<ActivationEmailResult>{
  const apiKey = process.env.RESEND_API_KEY;
  if(!apiKey) return {sent:false,reason:'missing_config'};
  const from = process.env.RESEND_FROM || 'Lope Trucking Services <no-reply@lopetransport.co.za>';
  if(!recipient.email || !from) return {sent:false,reason:'invalid_config'};

  const name = escapeHtml(recipient.contactPerson || recipient.companyName || 'there');
  const portalLabel = recipient.role === 'client' ? 'client portal' : 'transporter portal';
  const detail = recipient.role === 'client'
    ? 'Fleet and telematics services become available after your onboarding payment and subscription are verified by LTS.'
    : 'You can now continue with your fleet and compliance profile.';
  const url = portalUrl(recipient.role);
  const safeUrl = escapeHtml(url);
  const logoUrl = escapeHtml(absoluteSiteUrl('/assets/lope-symbol-v4-white.png'));
  const html = `<!doctype html><html><body style="margin:0;background:#f4f2ef;color:#171717;font-family:Arial,Helvetica,sans-serif"><div style="max-width:620px;margin:32px auto;padding:0 18px"><div style="background:#111;color:#fff;border-radius:18px 18px 0 0;padding:24px 30px"><table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td style="padding-right:14px;vertical-align:middle"><img src="${logoUrl}" alt="Lope logo" width="52" height="33" style="display:block;width:52px;height:33px;object-fit:contain"></td><td style="vertical-align:middle"><div style="font-size:12px;letter-spacing:.18em;text-transform:uppercase;color:#e4a2a2">LOPE TRUCKING SERVICES</div><div style="font-size:28px;font-weight:700;margin-top:14px">Account approved.</div></td></tr></table></div><div style="background:#fff;padding:34px 30px;border:1px solid #ded9d3;border-top:0;border-radius:0 0 18px 18px"><p style="font-size:18px;margin:0 0 18px">Hello ${name},</p><p style="font-size:16px;line-height:1.65;margin:0 0 16px">LTS has reviewed and activated your ${portalLabel} account.</p><p style="font-size:15px;line-height:1.65;color:#5a5754;margin:0 0 26px">${detail}</p><a href="${safeUrl}" style="display:inline-block;background:#9e1b23;color:#fff;text-decoration:none;padding:14px 22px;border-radius:9px;font-weight:700">Open Lope portal&nbsp; →</a><p style="font-size:13px;line-height:1.6;color:#777;margin:28px 0 0">If you did not expect this email, contact <a href="mailto:ops@lopetransport.co.za" style="color:#9e1b23">ops@lopetransport.co.za</a>.</p></div><div style="text-align:center;color:#777;margin:20px 0 0"><img src="${logoUrl}" alt="" width="42" height="27" style="display:block;width:42px;height:27px;object-fit:contain;margin:0 auto 8px"><div style="font-size:13px;font-weight:700;color:#555">Lope Trucking Services™</div><div style="font-size:12px;margin-top:4px">Moving tonnes &amp; tonnes every mile possible</div></div></div></body></html>`;
  const text = `Hello ${recipient.contactPerson || recipient.companyName || 'there'},\n\nLTS has reviewed and activated your ${portalLabel} account.\n\n${detail}\n\nOpen the Lope portal: ${url}\n\nIf you did not expect this email, contact ops@lopetransport.co.za.\n\nLope Trucking Services™\nMoving tonnes & tonnes every mile possible`;

  try{
    const response = await fetch('https://api.resend.com/emails',{
      method:'POST',
      headers:{Authorization:`Bearer ${apiKey}`,'Content-Type':'application/json'},
      body:JSON.stringify({from,to:[recipient.email],subject:'Your Lope portal account is approved',html,text}),
      signal:AbortSignal.timeout(15000),
    });
    if(!response.ok) return {sent:false,reason:'provider_error'};
    return {sent:true};
  }catch{
    return {sent:false,reason:'provider_error'};
  }
}

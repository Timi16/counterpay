import os
P='project/'
QR='/_blob/65cf6302691f3dcd2cea38d056747b84'; PHONE='/_blob/9f475dfef0729e1c5c1d398534544c65'
FD="font-family:'Funnel Display',system-ui,sans-serif;letter-spacing:-.02em;font-variant-numeric:tabular-nums"
FM="font-family:'Martian Mono',ui-monospace,monospace"
BODY="font-family:'Funnel Sans',system-ui,sans-serif;color:#161B48;font-size:16px;line-height:1.5"
HEAD='<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Funnel+Display:wght@400;500;600;700&family=Funnel+Sans:wght@400;500;600&family=Martian+Mono:wght@400;500&display=swap"><style>body{margin:0;background:#F6F7FA}a{color:#344ABE}a:hover{color:#161B48}*{box-sizing:border-box}button,input,select{font:inherit}:focus-visible{outline:3px solid #344ABE;outline-offset:2px}@keyframes spin{to{transform:rotate(360deg)}}@media (prefers-reduced-motion:reduce){*{animation:none!important}}</style>'
def page(name,title,w,h,body,logic='renderVals(){ return {}; }',props=''):
    open(P+name+'.dc.html','w').write(f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<title>{title}</title>
<script src="./support.js"></script>
<script src="@GSAP"></script>
<script src="@CP"></script>
</head>
<body>
<x-dc>
<helmet>
{HEAD}
</helmet>
{body}
</x-dc>
<script type="text/x-dc" data-dc-script data-props='{{{props}"$preview":{{"width":{w},"height":{h}}}}}'>
class Component extends DCLogic {{
{logic}
}}
</script>
</body>
</html>
''')
import ui
KIND={'waiting':'clock','verifying':'clock','failed':'x','closed':'minus'}
def eye(c,kind,size=14,style=''):
    if kind=='paid': return f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" aria-hidden="true" style="flex:none;{style}"><circle cx="12" cy="12" r="10" fill="{c}"/><path d="m7.600 12.400 3 3 5.800-6.400" fill="none" stroke="{"#0B5E4E" if c=="#FFFFFF" else "#fff"}" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>'
    return ui.icon(KIND[kind],size,c,1.2 if size>100 else 2,style)
def spin(size): return f'<svg width="{size}" height="{size}" viewBox="0 0 100 100" aria-hidden="true" style="flex:none;max-width:100%;animation:spin 1.400s linear infinite"><circle cx="50" cy="50" r="42" fill="none" stroke="#E5A522" stroke-width="12"/><path d="M50 8a42 42 0 0 1 42 42" fill="none" stroke="#161B48" stroke-width="12" stroke-linecap="round"/></svg>'
LOGO=f'<a href="Home.dc.html" aria-label="CounterPay home" style="display:inline-flex;align-items:center;gap:9px;min-height:44px;text-decoration:none;color:#161B48;{FD};font-weight:600;font-size:18px">{ui.LOGO}<span>CounterPay</span></a>'
CHIP=''

# ---------- New sale ----------
keys=['1','2','3','4','5','6','7','8','9','.','0','back']
def key(k):
    inner={'back':'<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#161B48" stroke-width="2" aria-hidden="true"><path d="M9 5h11v14h-11l-6-7zM12 9.500l5 5M17 9.500l-5 5"/></svg>'}.get(k,k)
    lab={'back':'Delete last digit','.':'Decimal point'}.get(k,k)
    h={'back':'kback','.':'kdot'}.get(k,'k'+k)
    return f'<button type="button" aria-label="{lab}" onClick="{{{{ {h} }}}}" style="min-height:84px;border:0;background:#fff;color:#161B48;{FD};font-size:34px;font-weight:500;display:flex;align-items:center;justify-content:center;cursor:pointer">{inner}</button>'
field=lambda i,l,v,mx: f'''<div style="display:flex;flex-direction:column;gap:6px;flex:1 1 180px;min-width:0"><label for="{i}" style="font-size:14px;color:#545B7E">{l}</label><input id="{i}" value="{v}" maxlength="{mx}" style="height:46px;border:1px solid #8B92B3;border-radius:6px;padding:0 12px;background:#fff;color:#161B48;width:100%"></div>'''
body=f'''<div style="{BODY};min-height:800px;background:#F6F7FA;display:flex;flex-wrap:wrap">
<section style="flex:999 1 480px;min-width:0;display:flex;flex-direction:column;padding:24px clamp(16px,3.500vw,48px) 32px">
<header style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">{LOGO}{CHIP}<a href="Home.dc.html" style="margin-left:auto;min-height:44px;display:inline-flex;align-items:center;gap:8px;font-size:15px;font-weight:500">{ui.icon("back",18)}Home</a></header>
<div style="flex:1 1 auto;display:flex;flex-direction:column;justify-content:center;gap:4px;padding:40px 0">
<h1 style="margin:0;font-size:16px;font-weight:500;color:#545B7E">New sale</h1>
<p aria-live="polite" style="margin:0;display:flex;align-items:baseline;gap:18px;flex-wrap:wrap;{FD};font-weight:500;line-height:1"><span style="font-size:clamp(72px,11vw,148px)">{{{{ amount }}}}</span><span style="font-size:32px;color:#545B7E">USDC</span></p>
<p style="margin:14px 0 0;font-size:15px;color:#545B7E;max-width:46ch">The customer pays this exact amount in one payment. It goes straight to your address.</p>
</div>
<div style="border-top:1px solid #DDE1EC;padding-top:20px;display:flex;flex-direction:column;gap:16px">
<div style="display:flex;gap:16px;flex-wrap:wrap">{field('ref','Your reference (optional)','Table 4',64)}{field('desc','Description (optional)','Lunch',200)}</div>
<div style="display:flex;gap:10px 28px;flex-wrap:wrap;font-size:14px;color:#545B7E;align-items:center">
<span style="display:inline-flex;gap:8px;align-items:center">{eye('#0B5E4E','paid')}<span>Paying to <span style="{FM};font-size:13px;color:#161B48">GAC3I…OZZG</span>, which can receive USDC</span></span>
<span>Expires 15 minutes after you charge</span>
<a href="Settings.dc.html" style="min-height:44px;display:inline-flex;align-items:center">Change</a>
</div></div>
</section>
<section aria-label="Amount keypad" style="flex:1 1 420px;min-width:0;max-width:100%;background:#fff;border-left:1px solid #DDE1EC;display:flex;flex-direction:column">
<div style="flex:1 1 auto;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));grid-auto-rows:minmax(84px,1fr);gap:1px;background:#DDE1EC;border-bottom:1px solid #DDE1EC">{''.join(key(k) for k in keys)}</div>
<div style="padding:20px">
<sc-if value="{{{{ ready }}}}" hint-placeholder-val="{{{{ true }}}}"><a href="Till.dc.html" style="display:flex;align-items:center;justify-content:center;min-height:72px;border-radius:10px;background:#161B48;color:#fff;text-decoration:none;{FD};font-size:24px;font-weight:600">Charge {{{{ charge }}}} USDC</a></sc-if>
<sc-if value="{{{{ empty }}}}" hint-placeholder-val="{{{{ false }}}}"><button type="button" disabled="{{{{ true }}}}" style="width:100%;min-height:72px;border:0;border-radius:10px;background:#E3E6F0;color:#545B7E;{FD};font-size:24px;font-weight:600">Enter an amount</button></sc-if>
</div></section></div>'''
logic='''constructor(p){ super(p); this.state = { raw: '5.00', fresh: true }; }
press(k){ this.setState((s) => {
  let raw = s.fresh && k !== 'back' ? '' : s.raw;
  if (k === 'back') raw = raw.slice(0, -1);
  else if (k === '.') { if (!raw.includes('.')) raw = (raw || '0') + '.'; }
  else {
    const dec = raw.split('.')[1];
    if ((dec === undefined || dec.length < 2) && raw.replace('.', '').length < 8) raw = raw === '0' ? k : raw + k;
  }
  return { raw: raw, fresh: false };
}); }
renderVals(){
  const raw = this.state.raw, ready = Number(raw) > 0, done = ready ? Number(raw).toFixed(2) : '0.00';
  const out = { amount: raw === '' ? '0' : raw, charge: done, ready: ready, empty: !ready, kdot: () => this.press('.'), kback: () => this.press('back') };
  for (let i = 0; i < 10; i++) out['k' + i] = () => this.press(String(i));
  return out;
}'''
page('NewSale','New sale',1280,800,body,logic)

# ---------- Till ----------
def step(n,h,t): return f'<li style="display:flex;gap:14px;align-items:flex-start"><span style="flex:none;width:30px;height:30px;border-radius:99px;background:#161B48;color:#fff;{FD};font-size:15px;font-weight:600;display:flex;align-items:center;justify-content:center">{n}</span><span><strong style="font-weight:600">{h}</strong><br><span style="color:#545B7E;font-size:15px">{t}</span></span></li>'
def tab(idn,label,ic): return f'<button type="button" onClick="{{{{ {idn}Pick }}}}" aria-pressed="{{{{ {idn} }}}}" style="min-height:44px;padding:0 14px;border-radius:6px;border:1px solid #C9CFE0;font-size:15px;font-weight:600;cursor:pointer;background:{{{{ {idn}Bg }}}};color:{{{{ {idn}Fg }}}};display:inline-flex;align-items:center;gap:8px">{ui.icon(ic,18)}{label}</button>'
steps_addr='<ol style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:14px">'+step(1,'Open USDC in your wallet','Start from USDC, not the home screen.')+step(2,'Tap Send, then scan this code','The code carries the address and this sale.')+step(3,'Enter exactly {{ amount }}','In one payment.')+'</ol><p style="margin:0;font-size:15px;color:#7A4B00;background:#FFEBC2;border-radius:6px;padding:10px 14px">Seeing XLM? Go back and choose USDC first.</p>'
steps_wc='<ol style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:14px">'+step(1,'Scan to connect your wallet','Nothing is paid yet.')+step(2,'Approve {{ amount }} USDC','Amount, address and sale are filled in for you.')+'</ol>'
steps_ph='<ol style="list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:14px">'+step(1,'Scan with your phone camera','It opens this payment on your phone.')+step(2,'Pay from your wallet there','This screen updates when the payment is verified.')+'</ol>'
top=lambda fg='#161B48',b='#C9CFE0': f'<header style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">{ui.icon("shop",22)}<strong style="{FD};font-size:20px;font-weight:600">CounterPay Demo Shop</strong></header>'
waiting=f'''<sc-if value="{{{{ isOpen }}}}" hint-placeholder-val="{{{{ true }}}}">
<div style="{BODY};min-height:800px;background:#F6F7FA;display:flex;flex-wrap:wrap">
<section style="flex:1 1 440px;min-width:0;display:flex;flex-direction:column;gap:28px;padding:28px clamp(16px,3.500vw,48px)">
{top('#545B7E')}
<div><p style="margin:0;color:#545B7E">Amount to pay</p><h1 style="margin:0;display:flex;align-items:baseline;gap:14px;flex-wrap:wrap;{FD};font-weight:500;line-height:1.050"><span style="font-size:clamp(72px,9vw,120px)">{{{{ amount }}}}</span><span style="font-size:30px;color:#545B7E">USDC</span></h1>
<p style="margin:8px 0 0;color:#545B7E"><span style="{FM};font-size:14px;color:#161B48">{{{{ code }}}}</span>{{{{ note }}}}</p></div>
<div role="group" aria-label="Way to pay" style="display:flex;gap:8px;flex-wrap:wrap">{tab('a','Scan address','qr')}{tab('w','Connect wallet','wallet')}{tab('p','Pay on your phone','ext')}</div>
<sc-if value="{{{{ a }}}}" hint-placeholder-val="{{{{ true }}}}"><div style="display:flex;flex-direction:column;gap:18px">{steps_addr}</div></sc-if>
<sc-if value="{{{{ w }}}}" hint-placeholder-val="{{{{ false }}}}"><div>{steps_wc}</div></sc-if>
<sc-if value="{{{{ p }}}}" hint-placeholder-val="{{{{ false }}}}"><div>{steps_ph}</div></sc-if>
</section>
<section aria-label="Payment code" style="flex:1 1 520px;min-width:0;background:#fff;border-left:1px solid #DDE1EC;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;padding:28px clamp(16px,3vw,40px)">
<sc-if value="{{{{ isProblem }}}}" hint-placeholder-val="{{{{ false }}}}"><div role="status" style="align-self:stretch;display:flex;gap:14px;background:#FBE2DB;color:#9C2D1B;border-radius:10px;padding:16px 18px">{eye('#9C2D1B','failed',22,'margin-top:3px')}<div><strong style="{FD};font-size:20px;font-weight:600;line-height:1.250;display:block">3.9999999 USDC arrived. This sale is 4.00.</strong><span style="font-size:15px">The amount sent was too small. Send the full amount in one payment. Ask the shop about the 3.9999999.</span></div></div></sc-if>
<sc-if value="{{{{ isDelayed }}}}" hint-placeholder-val="{{{{ false }}}}"><div role="status" style="align-self:stretch;display:flex;gap:14px;background:#FFEBC2;color:#7A4B00;border-radius:10px;padding:16px 18px">{eye('#7A4B00','verifying',22,'margin-top:3px')}<div><strong style="{FD};font-size:20px;font-weight:600;line-height:1.250;display:block">Confirmation is slow right now.</strong><span style="font-size:15px">If you have paid, don’t pay again. Shop: don’t hand over goods yet.</span></div></div></sc-if>
<a href="TillVerifying.dc.html" aria-label="Sample payment code. Continues the demo." style="display:block;width:min(100%,460px)"><img src="{QR}" alt="Sample QR code, not payable" style="display:block;width:100%;aspect-ratio:1;object-fit:contain"></a>
<div style="display:flex;gap:8px 26px;flex-wrap:wrap;justify-content:center;align-items:center">
<span role="status" style="display:inline-flex;gap:9px;align-items:center;font-size:18px;font-weight:600;color:#2C3FA3">{eye('#2C3FA3','waiting',18)}Waiting for payment</span>
<span style="color:#545B7E;font-size:16px;font-variant-numeric:tabular-nums">{{{{ left }}}}</span></div>
<div style="align-self:stretch;display:flex;justify-content:flex-end;align-items:center;gap:10px;flex-wrap:wrap;border-top:1px solid #DDE1EC;padding-top:14px">
<sc-if value="{{{{ asking }}}}" hint-placeholder-val="{{{{ false }}}}"><span style="margin-right:auto;font-size:15px">Cancel this sale? The code stops working.</span><button type="button" onClick="{{{{ keep }}}}" style="min-height:44px;padding:0 16px;border-radius:6px;border:1px solid #C9CFE0;background:#fff;color:#161B48;font-size:15px;font-weight:600;cursor:pointer">Keep sale</button><a href="NewSale.dc.html" style="min-height:44px;padding:0 16px;border-radius:6px;background:#9C2D1B;color:#fff;text-decoration:none;font-size:15px;font-weight:600;display:inline-flex;align-items:center">Cancel sale</a></sc-if>
<sc-if value="{{{{ notAsking }}}}" hint-placeholder-val="{{{{ true }}}}"><button type="button" onClick="{{{{ ask }}}}" style="min-height:44px;padding:0 16px;border-radius:6px;border:1px solid #C9CFE0;background:#fff;color:#545B7E;font-size:15px;font-weight:600;cursor:pointer">Shop: cancel sale</button></sc-if>
</div>
</section></div></sc-if>'''
verifying=f'''<sc-if value="{{{{ isVerifying }}}}" hint-placeholder-val="{{{{ false }}}}">
<div style="{BODY};min-height:800px;background:#FFC24A;display:flex;flex-direction:column;padding:28px clamp(16px,3.500vw,48px)">
{top('#161B48','#8A6000')}
<a href="TillPaid.dc.html" aria-label="Verifying. Continues the demo." style="flex:1 1 auto;display:flex;flex-wrap:wrap;align-items:center;gap:40px 72px;text-decoration:none;color:#161B48;padding:40px 0">
{spin(220)}
<span role="status" style="flex:1 1 380px;min-width:0;display:block"><h1 style="margin:0;{FD};font-size:clamp(44px,6vw,84px);font-weight:500;line-height:1.020">Payment found.<br>Checking it now.</h1><span style="display:block;margin-top:20px;font-size:22px;line-height:1.400">Don’t send it again.</span></span></a>
<p style="margin:0;display:flex;gap:8px 28px;flex-wrap:wrap;font-size:16px"><span>{{{{ amount }}}} USDC</span><span style="{FM};font-size:14px">{{{{ code }}}}</span><span><strong>Shop:</strong> wait for the green screen before handing over goods.</span></p>
</div></sc-if>'''
paid=f'''<sc-if value="{{{{ isPaid }}}}" hint-placeholder-val="{{{{ false }}}}">
<div data-motion="paid" style="{BODY};color:#fff;min-height:800px;background:#0B5E4E;position:relative;overflow:hidden;display:flex;flex-direction:column;padding:28px clamp(16px,3.500vw,48px)">
<svg width="760" height="950" viewBox="0 0 32 40" aria-hidden="true" style="position:absolute;right:-180px;top:-40px"><path fill="#0E6E5B" fill-rule="evenodd" d="M16 0a16 16 0 0 1 0 32H8v8H0V16A16 16 0 0 1 16 0zM10.500 10.500v11h11v-11z"/></svg>
<div style="position:relative">{top('#fff','#7FB5A8')}</div>
<div role="status" style="position:relative;flex:1 1 auto;display:flex;flex-direction:column;justify-content:center;gap:6px;padding:40px 0;max-width:640px">
<p style="margin:0;display:flex;gap:14px;align-items:center;{FD};font-size:52px;font-weight:500;line-height:1.1">{eye('#FFFFFF','paid',52,'' if False else '')}Paid</p>
<h1 style="margin:0;{FD};font-weight:500;font-size:clamp(88px,15vw,208px);line-height:1">5.00</h1>
<p style="margin:0;font-size:24px">USDC, verified against this sale</p>
<p style="margin:16px 0 0;font-size:17px;color:#D9F0E9;line-height:1.700"><span style="{FM};font-size:15px">CP-4ZH0JQ</span> · Table 4 · Lunch<br>29 November 2026, 19:29:30 UTC</p></div>
<div style="position:relative;display:flex;gap:12px;flex-wrap:wrap"><a href="NewSale.dc.html" style="display:inline-flex;align-items:center;justify-content:center;min-height:64px;padding:0 34px;border-radius:10px;background:#fff;color:#161B48;text-decoration:none;{FD};font-size:22px;font-weight:600">New sale</a><a href="Receipt.dc.html" style="display:inline-flex;align-items:center;justify-content:center;min-height:64px;padding:0 28px;border-radius:10px;border:1px solid #7FB5A8;background:#0B5E4E;color:#fff;text-decoration:none;font-size:18px;font-weight:600">Show receipt</a></div>
</div></sc-if>'''
final=f'''<sc-if value="{{{{ isFinal }}}}" hint-placeholder-val="{{{{ false }}}}">
<div style="{BODY};min-height:800px;background:#E3E9FB;display:flex;flex-direction:column;padding:28px clamp(16px,3.500vw,48px)">
{top('#545B7E','#B9C0D4')}
<div role="status" style="flex:1 1 auto;display:flex;flex-wrap:wrap;align-items:center;gap:40px 72px;padding:40px 0">{eye('#2C3FA3','waiting',260,'max-width:100%')}
<div style="flex:1 1 380px;min-width:0"><h1 style="margin:0;{FD};font-size:clamp(44px,6vw,84px);font-weight:500;line-height:1.020">Time is up.<br>Checking for a<br>last payment.</h1><p style="margin:20px 0 0;font-size:20px;max-width:34ch">Don’t pay now. If you already did, wait here.</p></div></div>
<p style="margin:0;display:flex;gap:8px 28px;flex-wrap:wrap"><span>5.00 USDC</span><span style="{FM};font-size:14px">CP-4ZH0JQ</span></p>
</div></sc-if>'''
expired=f'''<sc-if value="{{{{ isExpired }}}}" hint-placeholder-val="{{{{ false }}}}">
<div style="{BODY};min-height:800px;background:#ECEEF4;display:flex;flex-direction:column;padding:28px clamp(16px,3.500vw,48px)">
{top('#545B7E','#B9C0D4')}
<div style="flex:1 1 auto;display:flex;flex-wrap:wrap;align-items:center;gap:40px 72px;padding:40px 0">{eye('#8A91AE','closed',260,'max-width:100%')}
<div style="flex:1 1 380px;min-width:0"><h1 style="margin:0;{FD};font-size:clamp(44px,6vw,84px);font-weight:500;line-height:1.020">This request<br>has expired.</h1><p style="margin:20px 0 0;font-size:20px;max-width:34ch">Don’t pay it now. A payment sent after the deadline won’t mark this sale paid. If you already paid, tell the shop.</p></div></div>
<div style="display:flex;gap:12px 24px;flex-wrap:wrap;align-items:center"><a href="NewSale.dc.html" style="display:inline-flex;align-items:center;min-height:64px;padding:0 30px;border-radius:10px;background:#161B48;color:#fff;text-decoration:none;{FD};font-size:22px;font-weight:600">New sale</a><span style="color:#545B7E"><span style="{FM};font-size:14px">CP-8TASAH</span> closed at 19:34:08 UTC</span></div>
</div></sc-if>'''
tl='''constructor(p){ super(p); this.state = { way: 'a' }; }
renderVals(){
  const s = this.props.screen ?? 'waiting', way = this.state.way, bad = s === 'problem', other = this.props.sale === 'pending';
  const out = { asking: !!this.state.ask, notAsking: !this.state.ask, ask: () => this.setState({ ask: true }), keep: () => this.setState({ ask: false }), isOpen: s === 'waiting' || bad || s === 'delayed', isDelayed: s === 'delayed', isFinal: s === 'final', isProblem: bad, isVerifying: s === 'verifying', isPaid: s === 'paid', isExpired: s === 'expired',
    amount: bad ? '4.00' : other ? '9.99' : '5.00', code: bad ? 'CP-T551NV' : other ? 'CP-B92WKK' : 'CP-4ZH0JQ', note: bad || other ? '' : ' · Table 4 · Lunch', left: bad ? '14 min 48 s left' : '14 min 56 s left' };
  ['a','w','p'].forEach((k) => { out[k] = way === k; out[k+'Bg'] = way === k ? '#161B48' : '#FFFFFF'; out[k+'Fg'] = way === k ? '#FFFFFF' : '#161B48'; out[k+'Pick'] = () => this.setState({ way: k }); });
  return out;
}'''
pr='"screen":{"editor":"enum","options":["waiting","verifying","paid","problem","delayed","final","expired"],"default":"waiting"},"sale":{"editor":null},'
page('Till','Till: waiting',1280,800,f'<div>{waiting}{verifying}{paid}{final}{expired}</div>',tl,pr)
for n,s,t in [('TillVerifying','verifying','Till: verifying'),('TillPaid','paid','Till: paid'),('TillProblem','problem','Till: underpaid'),('TillExpired','expired','Till: expired'),('TillDelayed','delayed','Till: confirmation delayed'),('TillFinal','final','Till: checking for a last payment')]:
    page(n,t,1280,800,f'<div><dc-import name="Till" screen="{s}" hint-size="100%,800px"></dc-import></div>')

page('TillOpen','Till: CP-B92WKK',1280,800,'<div><dc-import name="Till" screen="waiting" sale="pending" hint-size="100%,800px"></dc-import></div>')
# ---------- Customer phone ----------
def copybtn(n,label,val,key,mono=False):
    return f'''<li style="display:flex;align-items:center;gap:12px;padding:12px 0;border-top:1px solid #DDE1EC"><span style="flex:none;width:28px;height:28px;border-radius:99px;background:#161B48;color:#fff;{FD};font-weight:600;display:flex;align-items:center;justify-content:center">{n}</span><span style="flex:1;min-width:0"><span style="display:block;font-size:14px;color:#545B7E">{label}</span><span style="display:block;{FM if mono else FD};font-size:{'14px' if mono else '20px'}">{val}</span></span><button type="button" onClick="{{{{ {key}Copy }}}}" aria-label="Copy {label.lower()}" style="min-width:92px;min-height:44px;border-radius:6px;border:1px solid #C9CFE0;background:{{{{ {key}Bg }}}};color:#161B48;font-size:15px;font-weight:600;cursor:pointer">{{{{ {key}Label }}}}</button></li>'''
ph=f'''<div style="{BODY};width:100%;max-width:390px;min-height:844px;background:#F6F7FA">
<sc-if value="{{{{ isOpen }}}}" hint-placeholder-val="{{{{ true }}}}"><div style="min-height:844px;display:flex;flex-direction:column;padding:24px 20px 20px;gap:20px">
<header style="display:flex;align-items:center;gap:10px"><strong style="{FD};font-size:18px;font-weight:600">CounterPay Demo Shop</strong><span style="margin-left:auto">{CHIP}</span></header>
<sc-if value="{{{{ isProblem }}}}" hint-placeholder-val="{{{{ false }}}}"><div role="status" style="display:flex;gap:12px;background:#FBE2DB;color:#9C2D1B;border-radius:10px;padding:14px 16px">{eye('#9C2D1B','failed',20,'margin-top:3px')}<div><strong style="{FD};font-size:18px;font-weight:600;line-height:1.250;display:block">That payment was not Circle’s USDC.</strong><span style="font-size:15px">Choose USDC and try again. This sale is still unpaid. Ask the shop about the first payment.</span></div></div></sc-if>
<div><p style="margin:0;color:#545B7E">Pay</p><h1 style="margin:0;display:flex;align-items:baseline;gap:10px;{FD};font-weight:500;line-height:1.050"><span style="font-size:72px">{{{{ amount }}}}</span><span style="font-size:24px;color:#545B7E">USDC</span></h1><p style="margin:6px 0 0;color:#545B7E;font-size:15px"><span style="{FM};font-size:13px;color:#161B48">{{{{ code }}}}</span>{{{{ note }}}}</p></div>
<div style="display:flex;flex-direction:column;gap:8px"><a href="PhoneVerifying.dc.html" style="display:flex;align-items:center;justify-content:center;gap:10px;min-height:56px;border-radius:10px;background:#161B48;color:#fff;text-decoration:none;font-size:17px;font-weight:600">{ui.icon("wallet",20)}Open your wallet</a><p style="margin:0;font-size:14px;color:#545B7E;text-align:center">Amount, address and sale are filled in for you.</p></div>
<section style="background:#fff;border:1px solid #DDE1EC;border-radius:14px;padding:16px 16px 6px"><h2 style="margin:0 0 4px;font-size:17px;font-weight:600">Pay manually</h2><p style="margin:0 0 12px;font-size:15px;color:#545B7E">In your wallet: USDC, then Send. Paste these two.</p><ol style="list-style:none;margin:0;padding:0">{copybtn(1,'Address','Address for this sale','ad',True)}{copybtn(2,'Amount','{{ amount }}','am')}</ol></section>
<button type="button" style="align-self:center;min-height:44px;border:0;background:#F6F7FA;color:#344ABE;font-size:15px;font-weight:600;text-decoration:underline;cursor:pointer">Other Stellar wallets</button>
<div style="margin-top:auto;border-top:1px solid #DDE1EC;padding-top:16px;display:flex;align-items:center;gap:9px"><span role="status" style="display:inline-flex;gap:9px;align-items:center;font-weight:600;color:#2C3FA3">{eye('#2C3FA3','waiting',16)}Waiting for payment</span><span style="margin-left:auto;font-size:14px;color:#545B7E;font-variant-numeric:tabular-nums">{{{{ left }}}}</span></div>
</div></sc-if>
<sc-if value="{{{{ isPaid }}}}" hint-placeholder-val="{{{{ false }}}}"><div style="min-height:844px;display:flex;flex-direction:column">
<img src="{PHONE}" alt="" style="display:block;width:100%;height:400px;object-fit:cover;object-position:50% 78%">
<div role="status" style="flex:1;display:flex;flex-direction:column;padding:8px 24px 24px;gap:6px">
<p style="margin:0;display:flex;gap:10px;align-items:center;font-size:20px;font-weight:600;color:#0B5E4E">{eye('#0B5E4E','paid',24,'' if False else '')}Paid</p>
<h1 style="margin:0;display:flex;align-items:baseline;gap:10px;{FD};font-weight:500;line-height:1"><span style="font-size:84px">5.00</span><span style="font-size:24px;color:#545B7E">USDC</span></h1>
<p style="margin:8px 0 0;color:#545B7E;font-size:15px;line-height:1.650">CounterPay Demo Shop, Table 4<br>29 November 2026, 19:29:30 UTC<br>Transaction <a href="https://stellar.expert/explorer/testnet/tx/26cda0d67236f9d7e1d5b73d3e1ecc6a4544caea7eeb87891a7ea1f975c74eb6" style="{FM};font-size:13px;display:inline-flex;align-items:center;min-height:44px">26cda0d6…</a></p>
<div style="margin-top:auto;display:flex;flex-direction:column;gap:10px"><a href="Receipt.dc.html" style="display:flex;align-items:center;justify-content:center;min-height:56px;border-radius:10px;background:#161B48;color:#fff;text-decoration:none;font-size:17px;font-weight:600">Open receipt</a></div></div></div></sc-if>
<sc-if value="{{{{ isVerifying }}}}" hint-placeholder-val="{{{{ false }}}}"><div style="min-height:844px;background:#FFC24A;display:flex;flex-direction:column;justify-content:center;gap:28px;padding:24px"><a href="PhonePaid.dc.html" aria-label="Continues the demo" style="display:block;width:110px;height:110px">{spin(110)}</a><div role="status"><h1 style="margin:0;{FD};font-size:42px;font-weight:500;line-height:1.050">Payment found. Checking it now.</h1><p style="margin:14px 0 0;font-size:19px">Don’t send it again. You can keep this page open.</p></div><p style="margin:0;font-size:16px">5.00 USDC to CounterPay Demo Shop<br><span style="{FM};font-size:13px">CP-4ZH0JQ</span></p></div></sc-if>
<sc-if value="{{{{ isExpired }}}}" hint-placeholder-val="{{{{ false }}}}"><div style="min-height:844px;background:#ECEEF4;display:flex;flex-direction:column;justify-content:center;gap:28px;padding:24px">{eye('#8A91AE','closed',150)}<div role="status"><h1 style="margin:0;{FD};font-size:42px;font-weight:500;line-height:1.050">This request has expired.</h1><p style="margin:14px 0 0;font-size:19px">Don’t pay it now. Ask the shop for a new code. If you already paid, show them your transaction.</p></div><p style="margin:0;font-size:16px;color:#545B7E">1.00 USDC to CounterPay Demo Shop<br><span style="{FM};font-size:13px">CP-8TASAH</span></p></div></sc-if></div>'''
pl='''constructor(p){ super(p); this.state = {}; }
renderVals(){
  const s = this.props.screen ?? 'waiting', bad = s === 'problem', st = this.state;
  const out = { isOpen: s === 'waiting' || bad, isPaid: s === 'paid', isVerifying: s === 'verifying', isExpired: s === 'expired', isProblem: bad, amount: bad ? '4.00' : '5.00', code: bad ? 'CP-T551NV' : 'CP-4ZH0JQ', note: bad ? '' : ' · Table 4 · Lunch', left: bad ? '14 min 43 s left' : '14 min 56 s left' };
  ['ad','am'].forEach((k) => { out[k+'Label'] = st[k] ? 'Copied' : 'Copy'; out[k+'Bg'] = st[k] ? '#D9F0E9' : '#FFFFFF'; out[k+'Copy'] = () => this.setState({ [k]: true }); });
  return out;
}'''
pr2='"screen":{"editor":"enum","options":["waiting","verifying","paid","problem","expired"],"default":"waiting"},'
page('Phone','Customer phone: pay',390,860,ph,pl,pr2)
for n,s,t in [('PhonePaid','paid','Customer phone: paid'),('PhoneProblem','problem','Customer phone: wrong asset'),('PhoneVerifying','verifying','Customer phone: verifying'),('PhoneExpired','expired','Customer phone: expired')]:
    page(n,t,390,900 if s=='problem' else 860,f'<div style="width:100%;max-width:390px"><dc-import name="Phone" screen="{s}" hint-size="390px,844px"></dc-import></div>')

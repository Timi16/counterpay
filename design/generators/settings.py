from ui import *
A="GAC3I7WPJF7P7UFFPNDKHGARLE4X7LJZ4YLZIEYUGKJ4JOKWYATAOZZG"
I['pen']='<path d="M15.500 5.500 18.500 8.500 8 19l-4 1 1-4z"/><path d="M13.500 7.500l3 3"/>'
I['globe']='<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c2.500 2.500 3.500 5.400 3.500 8.500s-1 6-3.500 8.500c-2.500-2.500-3.500-5.400-3.500-8.500s1-6 3.500-8.500z"/>'
I['out']='<path d="M14 4.500H6.500A1.500 1.500 0 0 0 5 6v12a1.500 1.500 0 0 0 1.500 1.500H14M10 12h10M16.500 8.500 20 12l-3.500 3.500"/>'
zones=['UTC']+sorted({l.split('\t')[2].strip() for l in open('/usr/share/zoneinfo/zone.tab') if not l.startswith('#')})
tz=''.join(f'<option value="{z}"></option>' for z in zones)
INP='display:block;width:100%;height:40px;padding:0 12px;border:1px solid #C3C9DB;border-radius:8px;background:#fff;color:#161B48;font-size:14px'
HELP='margin:6px 0 0;font-size:13px;color:#5A6180'
def st(k,hole,text):
    c,b,i=ST[k]
    return f'<sc-if value="{{{{ {hole} }}}}" hint-placeholder-val="{{{{ {"true" if hole=="addrOk" else "false"} }}}}"><span style="display:flex;align-items:center;gap:7px;font-size:13px;font-weight:500;color:{c}">{icon(i,16,c,2)}{text}</span></sc-if>'
def card(i,t,rows,r=''): return f'<section style="{CARD}"><div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:14px 20px"><span style="flex:none;width:34px;height:34px;border-radius:9px;background:#EEF0F5;color:#4C5375;display:inline-flex;align-items:center;justify-content:center">{icon(i,18)}</span><h2 style="margin:0;font-size:15px;font-weight:600">{t}</h2><span style="margin-left:auto">{r}</span></div>{rows}</section>'
def row(label,body,fid='',help=''):
    l=f'<label for="{fid}" style="font-weight:500">{label}</label>' if fid else f'<span style="font-weight:500">{label}</span>'
    return f'<div style="display:flex;flex-wrap:wrap;gap:8px 32px;padding:16px 20px;border-top:1px solid #EEF0F5"><div style="flex:1 1 200px;max-width:260px;padding-top:9px">{l}{f"<p style={chr(34)}margin:2px 0 0;font-size:13px;color:#5A6180{chr(34)}>{help}</p>" if help else ""}</div><div style="flex:3 1 280px;min-width:0;max-width:700px">{body}</div></div>'
shop=card('shop','Shop',
 row('Business name',f'<input id="name" type="text" maxlength="80" autocomplete="organization" value="{{{{ name }}}}" onChange="{{{{ setName }}}}" style="{INP};max-width:360px">','name','Shown on receipts')+
 row('Timezone',f'<input id="tz" type="text" list="tz-names" spellcheck="false" autocomplete="off" value="{{{{ tz }}}}" onChange="{{{{ setTz }}}}" style="{INP};max-width:360px"><datalist id="tz-names">{tz}</datalist><div aria-live="polite" style="margin-top:6px">{st("Failed","tzBad","Pick a name from the list")}</div>','tz','Sets the days in reports')+
 row('Sales expire after',f'<div style="display:flex;align-items:center;gap:10px"><input id="exp" type="number" min="2" max="1440" step="1" inputmode="numeric" value="{{{{ expiry }}}}" onChange="{{{{ setExpiry }}}}" style="{INP};width:96px;font-variant-numeric:tabular-nums"><span>minutes</span></div><div aria-live="polite" style="margin-top:6px">{st("Failed","expBad","Use 2 to 1440 minutes")}</div>','exp','2 to 1440 minutes'))
addr=card('wallet','Receiving address',
 row('Stellar address',f'<div style="display:flex;flex-wrap:wrap;gap:8px"><input id="addr" type="text" spellcheck="false" autocomplete="off" value="{{{{ address }}}}" onChange="{{{{ setAddress }}}}" onBlur="{{{{ checkAddress }}}}" aria-describedby="addr-check" style="{INP};flex:1 1 240px;width:auto;min-width:0;{FM};font-size:13px"><button data-q="" type="button" onClick="{{{{ checkAddress }}}}" style="{SECOND}">Check</button></div><div id="addr-check" aria-live="polite" style="margin-top:8px">{st("Paid","addrOk","This account can receive USDC")}{st("Failed","addrBad","Not a Stellar address. It starts with G and has 56 characters.")}{st("Failed","addrNoTrust","This account cannot receive USDC yet. Add a USDC trustline in your wallet.")}{st("Verifying","addrBusy","Checking")}{st("Cancelled","addrNew","Not checked yet")}</div>','addr','Customers pay it directly')+
 row('Proof of control',f'''<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;min-height:40px">
<sc-if value="{{{{ proven }}}}" hint-placeholder-val="{{{{ true }}}}">{pill("Paid","Proven")}<span style="color:#5A6180;font-size:13px">Unmatched payments are shown</span></sc-if>
<sc-if value="{{{{ unproven }}}}" hint-placeholder-val="{{{{ false }}}}">{pill("Pending","Not proven")}<span style="color:#5A6180;font-size:13px">Unmatched payments stay hidden</span></sc-if>
<sc-if value="{{{{ idle }}}}" hint-placeholder-val="{{{{ true }}}}"><button data-q="" type="button" onClick="{{{{ getMessage }}}}" style="{SECOND};margin-left:auto">{icon("pen",16)}Get message to sign</button></sc-if></div>
<sc-if value="{{{{ signing }}}}" hint-placeholder-val="{{{{ false }}}}"><div style="margin-top:14px">
<p style="margin:0 0 8px;font-weight:500">1. Sign this in your wallet</p>
<div style="{FM};font-size:13px;line-height:1.7;background:#F7F8FB;border:1px solid #E4E7F0;border-radius:8px;padding:12px 14px;overflow-wrap:anywhere">CounterPay: prove control of this address.<br>Address: {{{{ address }}}}<br>Merchant: your merchant ID<br>Nonce: new each time<br>Expires: in 10 minutes</div>
<label for="sig" style="display:block;margin:14px 0 8px;font-weight:500">2. Paste the signature</label>
<input id="sig" type="text" spellcheck="false" autocomplete="off" value="{{{{ signature }}}}" onChange="{{{{ setSignature }}}}" style="{INP};{FM};font-size:13px"><div aria-live="polite" style="margin-top:6px">{st("Failed","sigError","Paste the signature first")}</div>
<div style="display:flex;flex-wrap:wrap;gap:8px;margin-top:8px"><button data-q="" type="button" onClick="{{{{ check }}}}" style="{SECOND}">{icon("shield",16)}Check signature</button><button type="button" onClick="{{{{ cancel }}}}" style="{BTN}border:0;background:transparent;color:#344ABE">Cancel</button></div></div></sc-if>''','','Only the owner can sign'))
content=f'''<div style="display:flex;flex-direction:column;gap:16px">{shop}
{addr}
<section style="{CARD};display:flex;flex-wrap:wrap;align-items:center;gap:10px;padding:12px 20px">{icon("out",18,"#5A6180")}<span style="font-weight:500">This device</span><a data-q="" href="SignIn.dc.html" style="{SECOND};margin-left:auto">Sign out</a></section></div>'''
acts=f'<span role="status" style="font-size:13px;font-weight:500;color:{{{{ saveColor }}}}">{{{{ saveNote }}}}</span><button type="button" onClick="{{{{ save }}}}" style="{PRIMARY}">{icon("check",16)}Save changes</button>'
logic=f'''constructor(props) {{
  super(props);
  this.state = {{ name: 'CounterPay Demo Shop', address: '{A}', tz: 'UTC', expiry: '15', proof: null, step: 'idle', signature: '', sigError: false, note: '', error: false, checked: '{A}', busy: false }};
}}
componentWillUnmount() {{ clearTimeout(this.timer); }}
renderVals() {{
  const s = this.state, real = '{A}', address = s.address.trim();
  const set = (key) => (e) => {{ this.saveWhenChecked = false; this.setState({{ [key]: e.target.value, note: 'Not saved yet', error: false }}); }};
  const shape = /^G[A-Z2-7]{{55}}$/.test(address);
  const provenAddress = s.proof || ((this.props.proof || 'proven') === 'proven' ? real : '');
  const proven = address === provenAddress;
  const minutes = Number(s.expiry), expOk = Number.isInteger(minutes) && minutes >= 2 && minutes <= 1440;
  const verdict = (a) => !/^G[A-Z2-7]{{55}}$/.test(a) ? 'bad' : (this.props.check === 'no trustline' ? 'no trustline' : 'ok');
  const result = verdict(address), resolved = !s.busy && s.checked === address;
  const finish = (a) => {{
    const next = {{ busy: false, checked: a }};
    if (this.saveWhenChecked) {{ this.saveWhenChecked = false; next.error = verdict(a) !== 'ok'; next.note = next.error ? 'Not saved. Check the address.' : 'Saved'; }}
    this.setState(next);
  }};
  const start = (a) => {{
    if (this.state.busy || this.state.checked === a) return;
    if (verdict(a) === 'bad') return finish(a);
    this.setState({{ busy: true }});
    this.timer = setTimeout(() => finish(a), 900);
  }};
  let tzBad = false;
  try {{ if (!s.tz.trim()) throw new Error('empty'); new Intl.DateTimeFormat('en', {{ timeZone: s.tz.trim() }}); }} catch (e) {{ tzBad = true; }}
  return {{
    name: s.name, address: s.address, tz: s.tz, expiry: s.expiry, signature: s.signature,
    setName: set('name'), setTz: set('tz'), setExpiry: set('expiry'),
    setAddress: (e) => {{ clearTimeout(this.timer); this.saveWhenChecked = false; this.setState({{ address: e.target.value, busy: false, note: 'Not saved yet', error: false }}); }},
    setSignature: (e) => this.setState({{ signature: e.target.value, sigError: false }}),
    addrOk: resolved && result === 'ok', addrBad: resolved && result === 'bad', addrNoTrust: resolved && result === 'no trustline', addrBusy: s.busy, addrNew: !s.busy && !resolved,
    checkAddress: () => start(address), tzBad: tzBad, expBad: !expOk,
    proven: proven, unproven: !proven, idle: s.step === 'idle' || !shape, signing: s.step === 'signing' && shape, sigError: s.sigError,
    getMessage: () => shape && this.setState({{ step: 'signing', signature: '', sigError: false }}),
    cancel: () => this.setState({{ step: 'idle' }}),
    check: () => s.signature.trim() ? this.setState({{ step: 'idle', proof: address }}) : this.setState({{ sigError: true }}),
    save: () => {{
      if (!s.name.trim()) return this.setState({{ note: 'Enter a business name', error: true }});
      if (tzBad) return this.setState({{ note: 'Check the timezone', error: true }});
      if (!expOk) return this.setState({{ note: 'Check the expiry', error: true }});
      if (s.busy || s.checked !== address) {{ this.saveWhenChecked = true; this.setState({{ note: 'Checking the address', error: false }}); return start(address); }}
      if (result !== 'ok') return this.setState({{ note: 'Not saved. Check the address.', error: true }});
      return this.setState({{ note: 'Saved', error: false }});
    }},
    saveNote: s.note, saveColor: s.error ? '#B3371F' : s.note === 'Saved' ? '#0A6B50' : '#5A6180'
  }};
}}'''
HT=820
page('Settings','Settings',1440,HT,shell('Settings','Settings',content,acts,HT),logic,'"proof":{"editor":"enum","default":"proven","options":["proven","not proven"]},"check":{"editor":"enum","default":"can receive","options":["can receive","no trustline"]},')

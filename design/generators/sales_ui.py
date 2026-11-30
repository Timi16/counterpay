import csv,json
from ui import *
I['refresh']='<path d="M19.500 12a7.500 7.500 0 1 1-2.200-5.300L19.500 9"/><path d="M19.500 4.500V9H15"/>'
I['down']='<path d="m6 9.500 6 6 6-6"/>'
I['coins']='<circle cx="12" cy="12" r="8.500"/><path d="M14.500 9.300c-.5-.8-1.400-1.300-2.500-1.300-1.500 0-2.600.8-2.600 2s1 1.700 2.600 2 2.600.9 2.600 2.100-1.100 2-2.600 2c-1.200 0-2.200-.5-2.600-1.400M12 6.500V8M12 16v1.500"/>'
I['close']='<path d="m7 7 10 10M17 7 7 17"/>'
I['flag']='<path d="M6 21V4.500M6 5h11l-2 4 2 4H6"/>'
REC={'26cda0d6':'19:31:02','22646f7d':'19:34:24'}
FR='GBXXR…WOHN'; TO='GAC3I…OZZG'; ISS='GBBD4…FLA5'
TH='padding:0 20px;height:40px;text-align:left;font-size:13px;font-weight:500;color:#5A6180;background:#F7F8FB;white-space:nowrap'
TD='padding:0 20px;height:52px;border-top:1px solid #EEF0F5;white-space:nowrap'
mono=lambda t,c='#161B48': f'<span style="{FM};font-size:13px;color:{c}">{t}</span>'
tn=lambda t: f'<span style="font-variant-numeric:tabular-nums">{t}</span>'
BACK=f'<a data-q="" href="Sales.dc.html" aria-label="All sales" style="display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;margin-left:-8px;border-radius:8px;color:#4C5375">{icon("back",18)}</a>'
def sif(v,x,d='false'): return f'<sc-if value="{{{{ {v} }}}}" hint-placeholder-val="{{{{ {d} }}}}">{x}</sc-if>'
def title(code,p): return f'<span style="display:inline-flex;flex-wrap:wrap;align-items:center;gap:4px 12px"><span style="{FM};font-size:16px;font-weight:500">{code}</span><span style="display:inline-flex;font-family:\'Funnel Sans\',system-ui,sans-serif;letter-spacing:0">{p}</span></span>'
def sec(t,ic=None,right='',id=''):
    return f'<div style="display:flex;align-items:center;gap:9px;padding:14px 20px;min-height:52px">{icon(ic,17,"#6B7294") if ic else ""}<h2 style="margin:0;font-size:15px;font-weight:600">{t}</h2><span style="margin-left:auto;font-size:13px;color:#5A6180">{right}</span></div>'
def summary(amount,verdict,facts):
    f=''.join(f'<div style="min-width:0"><dt style="font-size:13px;color:#5A6180">{k}</dt><dd style="margin:1px 0 0;font-weight:500;min-height:32px;display:flex;align-items:center">{v}</dd></div>' for k,v in facts)
    return f'''<section aria-label="Summary" style="{CARD};padding:20px">
<div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px 20px"><p style="margin:0;display:flex;align-items:baseline;gap:8px;{FD};font-weight:500;line-height:1.15"><span style="font-size:34px">{amount}</span><span style="font-size:16px;color:#4C5375">USDC</span></p>{verdict}</div>
<dl style="margin:16px 0 0;padding-top:14px;border-top:1px solid #EEF0F5;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(130px,100%),1fr));gap:10px 16px">{f}</dl></section>'''
def verdict(t,c,ic): return f'<span style="display:inline-flex;align-items:center;gap:7px;font-weight:500;color:{c}">{icon(ic,18,c,1.9)}{t}</span>'
def compare(rows,ok):
    o=''
    for k,a,b in rows:
        mark=f'<td style="{TD};width:48px;padding-left:0;text-align:right">{icon("check",18,"#0A6B50",2,"display:block;margin-left:auto")}<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">matches</span></td>' if ok else ''
        o+=f'<tr data-row=""><th scope="row" style="{TD};padding-right:12px;text-align:left;white-space:normal;font-weight:400;color:#5A6180">{k}</th><td style="{TD};padding:6px 12px 6px 0;white-space:normal;overflow-wrap:anywhere">{a}</td><td style="{TD};padding:6px 12px 6px 0;white-space:normal;overflow-wrap:anywhere{"" if ok else ";color:#5A6180"}">{b}</td>{mark}</tr>'
    return f'''<section style="{CARD};overflow:hidden">{sec('Requested and received','shield')}
<div style="overflow-x:auto;position:relative"><table style="width:100%;min-width:330px;border-collapse:collapse"><thead><tr><th scope="col" style="{TH}">Field</th><th scope="col" style="{TH};padding-left:0">Requested</th><th scope="col" style="{TH};padding-left:0">On chain</th>{f'<th scope="col" style="{TH}"><span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Match</span></th>' if ok else ''}</tr></thead><tbody>{o}</tbody></table></div></section>'''
CH=[('Transaction',['Transaction succeeded','Transaction has not settled a sale']),('Timing',['Closed before expiry','Closed after the sale was created']),('Match',['Asset is the requested USDC','Reference names exactly one sale','Paid to the sale address','Amount covers the sale']),('Sale',['Sale is open','Sale is not already paid'])]
def checks(ok,label):
    mk=lambda: pill('Pass') if ok else pill('Not run')
    g=lambda n,it: f'<div><h3 style="margin:0 0 4px;font-size:13px;font-weight:500;color:#5A6180">{n}</h3><ul style="margin:0;padding:0;list-style:none">'+''.join(f'<li style="display:flex;align-items:center;justify-content:space-between;gap:12px;min-height:38px;border-top:1px solid #EEF0F5"><span>{i}</span>{mk()}</li>' for i in it)+'</ul></div>'
    by=dict(CH); col=lambda *n: '<div style="flex:1 1 270px;min-width:0;display:flex;flex-direction:column;gap:16px">'+''.join(g(x,by[x]) for x in n)+'</div>'
    return f'''<details style="{CARD};overflow:hidden"><summary style="display:flex;align-items:center;gap:12px;padding:0 20px;min-height:60px;cursor:pointer;list-style:none">{tile('Pass' if ok else 'Not run')}<span style="font-size:15px;font-weight:600">{label}</span><span style="margin-left:auto;display:inline-flex;align-items:center;gap:4px;font-size:13px;font-weight:600;color:#344ABE">Details<span data-chev="" style="display:flex">{icon('down',16)}</span></span></summary>
<div style="display:flex;flex-wrap:wrap;gap:16px 32px;padding:16px 20px 20px;border-top:1px solid #EEF0F5">{col('Transaction','Match')}{col('Timing','Sale')}</div></details>'''
def ev(t,ttl,sub='',st=None,ic=None,h=None,last=False):
    if st: c,b,i=ST[st]; i=ic or i
    else: c,b,i='#4C5375','#EEF0F5',ic
    dot=f'<span style="flex:none;width:30px;height:30px;border-radius:99px;background:{b};display:inline-flex;align-items:center;justify-content:center">{icon(i,16,c,1.9)}</span>'
    line='' if last else '<span style="flex:1 1 auto;width:1px;min-height:8px;background:#E4E7F0"></span>'
    s=f'<span style="font-size:13px;color:#5A6180">{sub}</span>' if sub else ''
    return f'<li style="display:flex;gap:12px"><span style="display:flex;flex-direction:column;align-items:center;gap:4px;padding-bottom:{0 if last else 4}px">{dot}{line}</span><span style="flex:1;min-width:0;display:flex;flex-direction:column;padding:4px 0 {0 if last else 14}px"><span style="display:flex;gap:10px;justify-content:space-between"><span style="font-weight:600">{ttl}</span><span style="font-size:13px;color:#5A6180;font-variant-numeric:tabular-nums;line-height:21px">{t}</span></span>{s}{hash_link(h) if h else ""}</span></li>'
def activity(items,foot='',right='UTC'):
    return f'<section style="{CARD}">{sec("Activity","clock",right)}<ol style="margin:0;padding:2px 20px 20px;list-style:none">{items}</ol>{foot}</section>'
def recon():
    return f'''<section style="{CARD};padding:16px 20px;display:flex;flex-wrap:wrap;align-items:center;gap:10px">{tile('Matched')}<div style="flex:1 1 100px;min-width:0"><h2 style="margin:0;font-size:15px;font-weight:600">Reconciliation</h2><p role="status" style="margin:0;font-size:13px;color:#5A6180">{{{{ note }}}}</p></div><button type="button" data-q="" onClick="{{{{ recheck }}}}" style="{SECOND}">{icon('refresh',16)}Check again</button></section>'''
def rlogic(t): return '''state = { check: 'idle' };
  componentWillUnmount() { clearTimeout(this.timer); }
  renderVals() {
    const note = { idle: 'Matched %s', busy: 'Checking…', done: 'Still matched' };
    return {
      note: note[this.state.check],
      recheck: () => {
        if (this.state.check === 'busy') return;
        this.setState({ check: 'busy' });
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.setState({ check: 'done' }), 1200);
      },
    };
  }''' % t
def cols(l,r,top=''): return f'{top}<div style="display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start"><div style="flex:999 1 480px;min-width:0;display:flex;flex-direction:column;gap:16px">{l}</div><div style="flex:1 1 340px;min-width:0;display:flex;flex-direction:column;gap:16px">{r}</div></div>'
def fields(a,ref,win,got):
    ok=got is not None; n='No payment yet'
    return compare([('Amount',tn(f'{a} USDC'),tn(f'{a} USDC') if ok else n),('Asset',f'USDC <span style="margin-left:6px">{mono(ISS,"#5A6180")}</span>',f'USDC <span style="margin-left:6px">{mono(ISS,"#5A6180")}</span>' if ok else n),('Recipient',mono(TO),mono(TO) if ok else n),('Payment reference',mono(ref),mono(ref) if ok else n),('Time, UTC',tn(win),got if ok else n)],ok)

import ui
def page(name,*a,**k):
    ui.page(name,*a,**k); p=f'project/{name}.dc.html'; t=open(p).read()
    css='summary::-webkit-details-marker{display:none}details[open] [data-chev]{transform:rotate(180deg)}input[type=date]{position:relative}input[type=date]::-webkit-calendar-picker-indicator{position:absolute;inset:0;width:auto;height:auto;opacity:0;cursor:pointer}input[type=number]{-moz-appearance:textfield;appearance:textfield}input[type=number]::-webkit-inner-spin-button{-webkit-appearance:none;margin:0}::placeholder{color:#5A6180;opacity:1}'
    assert t.count('</style>')==1
    open(p,'w').write(t.replace('</style>',css+'</style>'))

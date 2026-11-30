from sales_ui import *
hx={r['sale_id']:(r['tx_hash'],r['payment_reference'].replace('ref:','')) for r in csv.DictReader(open('docs/evidence/2026-11-29/sales.csv'))}
L={'CP-4ZH0JQ':'SaleDetail.dc.html','CP-B92WKK':'SalePending.dc.html','CP-T551NV':'SaleRetried.dc.html'}
S=[('CP-B92WKK','Pending','9.99','19:34:23','',''),('CP-9C8FNP','Failed','1.00','19:32:09','','0.50 sent'),('CP-8TASAH','Expired','1.00','19:32:08','','1.00 late'),('CP-TDPJ65','Cancelled','1.75','19:31:59','',''),('CP-T551NV','Paid','4.00','19:31:15','','4 earlier attempts'),('CP-7QTXH6','Paid','1.25','19:30:35','',''),('CP-CZED1J','Paid','1.00','19:30:15','','0.40 extra'),('CP-6WMN81','Paid','1.00','19:30:08','',''),('CP-WPMH6N','Paid','1.10','19:29:56','',''),('CP-12WT1C','Paid','2.25','19:29:45','',''),('CP-B6DHEY','Paid','3.50','19:29:36','',''),('CP-4ZH0JQ','Paid','5.00','19:29:27','Table 4, Lunch','5.00 paid twice')]
data=[dict(code=c,link=L.get(c,''),status=s,amount=a,time=t,ref=r,chip=ch,hash=hx[c][0],hashShort=hx[c][0][:8]+'…' if hx[c][0] else '',explorer='https://stellar.expert/explorer/testnet/tx/'+hx[c][0] if hx[c][0] else '',pref=hx[c][1]) for c,s,a,t,r,ch in S]
SR='position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)'
seg=''
for n,c in [('All',12),('Pending',1),('Paid',8),('Expired',1),('Failed',1),('Cancelled',1)]:
    k='tab'+n
    seg+=f'<button type="button" onClick="{{{{ {k}.pick }}}}" aria-pressed="{{{{ {k}.on }}}}" style="display:inline-flex;align-items:center;gap:7px;height:40px;padding:0 13px;border:0;border-radius:8px;cursor:pointer;font-size:14px;font-weight:600;white-space:nowrap;background:{{{{ {k}.bg }}}};color:{{{{ {k}.fg }}}};box-shadow:{{{{ {k}.sh }}}}"><span>{n}</span><span style="font-size:13px;font-weight:500;color:#5A6180;font-variant-numeric:tabular-nums">{c}</span></button>'
BOX='display:flex;align-items:center;gap:8px;height:40px;padding:0 12px;border:1px solid #D3D8E6;border-radius:8px;background:#fff;color:#5A6180'
def inp(lab,typ,var,w,more=''): return f'<input aria-label="{lab}" type="{typ}" value="{{{{ {var} }}}}" onChange="{{{{ set_{var} }}}}" {more} style="border:0;padding:0;min-width:0;background:#fff;color:#161B48;font-size:14px;outline-offset:6px;{w}">'
filters=f'''<div role="search" style="display:flex;flex-wrap:wrap;gap:8px;padding:0 16px 16px">
<div style="{BOX};flex:1 1 220px;min-width:0">{icon('search',16)}{inp('Search sales','text','q','flex:1;width:100%','placeholder="Sale ID, reference or hash" autocomplete="off"')}</div>
<div role="group" aria-label="Date range" style="{BOX};flex:0 1 auto">{icon('cal',16)}{inp('From date','date','from','width:84px')}<span>to</span>{inp('To date','date','to','width:84px')}</div>
<div role="group" aria-label="Amount range" style="{BOX};flex:0 1 auto">{icon('coins',16)}{inp('Minimum USDC','number','min','width:44px','min="0" step="0.01" placeholder="Min"')}<span>to</span>{inp('Maximum USDC','number','max','width:44px','min="0" step="0.01" placeholder="Max"')}</div>
<sc-if value="{{{{ filtered }}}}" hint-placeholder-val="{{{{ false }}}}"><button type="button" data-q="" onClick="{{{{ clear }}}}" style="{SECOND}">{icon('close',16)}Clear</button></sc-if></div>'''
G='flex:1 1 0;min-width:0;display:flex;flex-wrap:wrap;gap:0 16px;overflow:hidden'
def cell(flex,x,h=52): return f'<span role="{"columnheader" if h==40 else "cell"}" style="flex:{flex};min-width:0;height:{h}px;display:flex;align-items:center;gap:0 8px;flex-wrap:wrap;overflow:hidden;white-space:nowrap">{x}</span>'
hc=lambda f,x: cell(f,x,40)
F=['3 1 82px','3 1 104px','2 1 90px','2 1 120px']
def it(x,h=52): return f'<span style="display:inline-flex;align-items:center;height:{h}px">{x}</span>'
und=';text-decoration:underline;text-decoration-color:#B9C0DA;text-underline-offset:3px'
code=sif('r.linked',f'<span style="{FM};font-size:13px;font-weight:500{und}">{{{{ r.code }}}}</span>')+sif('r.plain',f'<span style="{FM};font-size:13px;font-weight:500">{{{{ r.code }}}}</span>','true')
P=[('Paid','isPaid'),('Pending','isPending'),('Failed','isFailed'),('Expired','isExpired'),('Cancelled','isCancelled')]
pl=''.join(sif('r.'+v,pill(s),'true' if s=='Paid' else 'false') for s,v in P)
chip=sif('r.hasChip',it('<span style="padding:1px 9px;border:1px solid #E4E7F0;border-radius:999px;font-size:13px;color:#4C5375;background:#fff">{{ r.chip }}</span>'))
hl=sif('r.hasHash',f'<a href="{{{{ r.explorer }}}}" style="position:relative;z-index:1;pointer-events:auto;display:inline-flex;align-items:center;gap:5px;min-height:32px;{FM};font-size:13px;color:#5A6180;text-decoration:none">{{{{ r.hashShort }}}}{icon("ext",14)}</a>','true')+sif('r.noHash','<span style="font-size:13px;color:#5A6180">No payment counted</span>')
row=f'''<div role="row" style="position:relative;border-top:1px solid #EEF0F5">
{sif('r.linked','<a data-row="" href="{{ r.link }}" aria-label="{{ r.label }}" style="position:absolute;inset:0;outline-offset:-3px"></a>')}{sif('r.plain','<a data-row="" style="position:absolute;inset:0"></a>','true')}
<div style="position:relative;pointer-events:none;display:flex;gap:16px;padding:0 20px"><div style="{G};height:52px">{cell(F[0],it(code)+sif('r.hasRef',it('<span style="font-size:13px;color:#5A6180">{{ r.ref }}</span>')))}{cell(F[1],it(f'<span style="display:inline-flex">{pl}</span>')+chip)}{cell(F[2],'<span style="color:#5A6180;font-variant-numeric:tabular-nums">{{ r.time }}</span>')}{cell(F[3],hl)}</div><span role="cell" style="flex:none;width:56px;height:52px;display:flex;align-items:center;justify-content:flex-end;font-weight:600;font-variant-numeric:tabular-nums">{{{{ r.amount }}}}</span></div></div>'''
content=f'''<section style="{CARD};overflow:hidden">
<div style="padding:16px;overflow-x:auto"><div role="group" aria-label="Status" style="display:inline-flex;gap:2px;padding:3px;border-radius:11px;background:#F1F2F7">{seg}</div></div>
{filters}
<sc-if value="{{{{ hasRows }}}}" hint-placeholder-val="{{{{ true }}}}"><div role="table" aria-label="Sales">
<div role="row" style="display:flex;gap:16px;padding:0 20px;background:#F7F8FB;border-top:1px solid #EEF0F5;font-size:13px;font-weight:500;color:#5A6180"><div style="{G};height:40px">{hc(F[0],'Sale')}{hc(F[1],'Status')}{hc(F[2],'Created, UTC')}{hc(F[3],'Transaction')}</div><span role="columnheader" style="flex:none;width:56px;height:40px;display:flex;align-items:center;justify-content:flex-end">USDC</span></div>
<sc-for list="{{{{ rows }}}}" as="r" hint-placeholder-count="12">{row}</sc-for></div></sc-if>
<sc-if value="{{{{ empty }}}}" hint-placeholder-val="{{{{ false }}}}"><div style="display:flex;flex-direction:column;align-items:center;gap:6px;padding:56px 20px;border-top:1px solid #EEF0F5;text-align:center"><span style="width:48px;height:48px;border-radius:12px;background:#F1F2F7;display:inline-flex;align-items:center;justify-content:center;margin-bottom:6px">{icon('search',22,'#6B7294')}</span><h2 style="margin:0;font-size:15px;font-weight:600">No sales found</h2><p style="margin:0 0 10px;color:#5A6180">Try a wider search, or look in <a href="Attention.dc.html">Needs attention</a>.</p><button type="button" data-q="" onClick="{{{{ clear }}}}" style="{SECOND}">{icon('close',16)}Clear filters</button></div></sc-if>
<p role="status" style="margin:0;padding:12px 20px;border-top:1px solid #EEF0F5;font-size:13px;color:#5A6180">{{{{ count }}}} of 12 sales</p></section>'''
logic='''SALES = %s;
  BLANK = { tab: 'All', q: '', from: '2026-11-29', to: '2026-11-29', min: '', max: '' };
  state = { ...this.BLANK };
  renderVals() {
    const s = this.state, BLANK = this.BLANK;
    const q = s.q.trim().toLowerCase();
    const day = '2026-11-29';
    const num = (v) => { const n = parseFloat(v); return Number.isFinite(n) ? n : null; };
    const lo = num(s.min), hi = num(s.max);
    const rows = this.SALES.filter((r) => {
      if (s.tab !== 'All' && r.status !== s.tab) return false;
      if (q && ![r.code, r.ref, r.hash, r.pref].some((v) => v.toLowerCase().includes(q))) return false;
      if (s.from && day < s.from) return false;
      if (s.to && day > s.to) return false;
      const a = parseFloat(r.amount);
      if (lo !== null && a < lo) return false;
      if (hi !== null && a > hi) return false;
      return true;
    }).map((r) => ({
      ...r,
      isPaid: r.status === 'Paid', isPending: r.status === 'Pending', isFailed: r.status === 'Failed', isExpired: r.status === 'Expired', isCancelled: r.status === 'Cancelled',
      linked: r.link !== '', plain: r.link === '', hasRef: r.ref !== '', hasChip: r.chip !== '', hasHash: r.hash !== '', noHash: r.hash === '',
      label: [r.code, r.ref, r.amount + ' USDC', r.status, r.chip, 'created ' + r.time + ' UTC'].filter(Boolean).join(', '),
    }));
    const vals = {
      rows, count: rows.length, hasRows: rows.length > 0, empty: rows.length === 0,
      filtered: Object.keys(BLANK).some((k) => k !== 'tab' && s[k] !== BLANK[k]),
      clear: () => this.setState({ ...BLANK }),
    };
    ['q', 'from', 'to', 'min', 'max'].forEach((k) => {
      vals[k] = s[k];
      vals['set_' + k] = (e) => this.setState({ [k]: e.target.value });
    });
    ['All', 'Pending', 'Paid', 'Expired', 'Failed', 'Cancelled'].forEach((t) => {
      const on = s.tab === t;
      vals['tab' + t] = {
        on: on ? 'true' : 'false', pick: () => this.setState({ tab: t }),
        bg: on ? '#FFFFFF' : 'transparent', fg: on ? '#161B48' : '#4C5375', sh: on ? '0 1px 2px rgba(22,27,72,.12)' : 'none',
      };
    });
    return vals;
  }''' % json.dumps(data,ensure_ascii=False)
H_={'Sales':990,'SaleDetail':750,'SalePending':750,'SaleRetried':840}
if __name__=='__main__':
    h=H_['Sales']
    page('Sales','Sales',1440,h,shell('Sales','Sales',content,f'<a data-q="" href="Reports.dc.html" style="{SECOND}">{icon("download",16)}Export</a>',h),logic)
    # ---- paid
    h=H_['SaleDetail']
    l=summary('5.00',verdict('Payment matches this sale','#0A6B50','check'),[('Your reference','Table 4'),('Note','Lunch'),('Paid, UTC',tn('19:29:30')),('From',mono(FR)),('Transaction',hash_link('26cda0d6'))])
    l+=fields('5.00','2653768790816840295','19:29:27 to 19:44:27',tn('19:29:30')+' <span style="color:#5A6180;font-size:13px">ledger 5991385</span>')+checks(True,'All 10 checks passed')
    r=activity(ev('19:29:27','Sale created','By the shop',ic='plus')+ev('19:29:30','5.00 received','Counted','Paid',h='26cda0d6')+ev('19:29:33','Marked paid','All 10 checks passed','Paid','shield')+ev('19:31:05','Paid again: 5.00',f'Not counted. Return it to {mono(FR,"#5A6180")} from your own wallet.','Duplicate',h='af57147e',last=True))+recon()
    page('SaleDetail','Sale CP-4ZH0JQ',1440,h,shell('Sales',title('CP-4ZH0JQ',pill('Paid')),cols(l,r),f'<a data-p="" href="Receipt.dc.html" style="{PRIMARY}">{icon("sales",16)}Open receipt</a>',h,back=BACK),rlogic('19:31:02'))
    # ---- retried
    h=H_['SaleRetried']
    l=summary('4.00',verdict('Paid on the 5th attempt','#0A6B50','check'),[('Paid, UTC',tn('19:31:55')),('Earlier attempts','4, not counted'),('Transaction',hash_link('22646f7d'))])
    l+=fields('4.00','5467657967973386556','19:31:15 to 19:46:15',tn('19:31:55'))+checks(True,'All 10 checks passed')+recon()
    f=lambda n: f'Failed check: {n}'
    r=activity(ev('19:31:15','Sale created','By the shop',ic='plus')+ev('19:31:20','3.9999999 USDC',f('Amount covers the sale'),'Underpaid',h='dd2b4ef7')+ev('19:31:25','4.00 XLM',f('Asset is the requested USDC'),'Wrong asset',h='931eccab')+ev('19:31:30','4.00 counterfeit USDC',f('Asset is the requested USDC'),'Wrong asset',h='84235f54')+ev('19:31:45','Nothing arrived',f('Transaction succeeded'),'Failed',h='931d8cef')+ev('19:31:55','4.00 received','Counted','Paid',h='22646f7d')+ev('19:31:57','Marked paid','All 10 checks passed','Paid','shield',last=True))
    page('SaleRetried','Sale CP-T551NV',1440,h,shell('Sales',title('CP-T551NV',pill('Paid')),cols(l,r),f'<a data-p="" href="Attention.dc.html" style="{PRIMARY}">{icon("attention",16)}Review 3 payments</a>',h,back=BACK),rlogic('19:34:24'))
    # ---- pending
    h=H_['SalePending']
    show=f'<a data-p="" href="TillOpen.dc.html" style="{PRIMARY}">{icon("qr",16)}Show code</a>'
    ask=f'<button type="button" data-q="" onClick="{{{{ ask }}}}" style="{SECOND}">{icon("close",16)}Cancel sale</button>'
    acts=sif('canCancel',ask,'true')+sif('isOpen',show,'true')+sif('isCancelled',f'<a data-p="" href="NewSale.dc.html" style="{PRIMARY}">{icon("plus",16)}New sale</a>')
    top=sif('isConfirm',f'<div role="group" aria-labelledby="cf-h" style="{CARD};display:flex;flex-wrap:wrap;align-items:center;gap:12px;padding:14px 20px;margin-bottom:16px">{tile("Failed")}<span style="flex:1 1 260px;min-width:0"><strong id="cf-h" style="display:block;font-weight:600">Cancel this sale?</strong><span style="font-size:13px;color:#5A6180">It cannot be reopened. Later payments go to Needs attention.</span></span><span style="display:flex;flex-wrap:wrap;gap:8px"><button type="button" data-q="" onClick="{{{{ keep }}}}" style="{SECOND}">Keep sale</button><button type="button" onClick="{{{{ confirm }}}}" style="{BTN}background:#B3371F;color:#fff;border:1px solid #B3371F">Cancel sale</button></span></div>')
    top+=sif('isRefused',f'<div role="alert" style="display:flex;align-items:center;gap:12px;padding:14px 20px;margin-bottom:16px;border-radius:12px;background:#FFF1D6;color:#8A5300">{icon("clock",20)}<span><strong style="font-weight:600">A payment is being checked. Try again shortly.</strong> The sale was not cancelled.</span></div>')
    pr=sif('isOpen',pill('Pending'),'true')+sif('isCancelled',pill('Cancelled'))
    v=sif('isOpen',verdict('Waiting for payment','#3346C4','clock'),'true')+sif('isCancelled',verdict('Stopped by the shop','#5A6180','minus'))
    l=summary('9.99',v,[('Created, UTC',tn('19:34:23')),('Expires, UTC',tn('19:49:23')),('Payments','None')])
    l+=fields('9.99','3305027364061336465','19:34:23 to 19:49:23',None)+checks(False,'10 checks, not run yet')
    r=activity(ev('19:34:23','Sale created','By the shop',ic='plus')+sif('isOpen',ev('','Waiting for payment','Hand over goods only when this says Paid.','Pending',last=True),'true')+sif('isCancelled',ev('','Sale cancelled','By the shop','Cancelled',last=True)))
    r+=f'<section style="{CARD};padding:16px 20px;display:flex;align-items:center;gap:12px">{tile("Not run")}<div><h2 style="margin:0;font-size:15px;font-weight:600">Reconciliation</h2><p style="margin:0;font-size:13px;color:#5A6180">Runs after a sale is paid</p></div></section>'
    page('SalePending','Sale CP-B92WKK',1440,h,shell('Sales',title('CP-B92WKK',pr),cols(l,r,top),acts,h,back=BACK),'''state = { step: null };
  componentDidUpdate(prev) {
    if (prev && prev.cancelStep !== this.props.cancelStep && this.state.step !== null) this.setState({ step: null });
  }
  renderVals() {
    const prop = this.props.cancelStep ?? 'waiting';
    const step = this.state.step ?? prop;
    return {
      canCancel: step === 'waiting' || step === 'refused', isConfirm: step === 'confirm', isRefused: step === 'refused', isCancelled: step === 'cancelled',
      isOpen: step !== 'cancelled',
      ask: () => this.setState({ step: 'confirm' }),
      keep: () => this.setState({ step: 'waiting' }),
      confirm: () => this.setState({ step: prop === 'refused' ? 'refused' : 'cancelled' }),
    };
  }''','"cancelStep":{"editor":"enum","options":["waiting","confirm","refused","cancelled"],"default":"waiting"},')

from ui import *
import json
I['ret']='<path d="M9 14 4 9l5-5"/><path d="M4 9h10a5.500 5.500 0 0 1 0 11h-3"/>'
I['ban']='<circle cx="12" cy="12" r="8.500"/><path d="m6 6 12 12"/>'
I['undo']='<path d="M4 5v5h5"/><path d="M4.500 10a8 8 0 1 1 .5 5.500"/>'
I['hide']='<path d="M4 4l16 16M9.900 6.200A9 9 0 0 1 12 6c5 0 8 4.500 9 6a16 16 0 0 1-2.600 3M6.300 8A15 15 0 0 0 3 12c1 1.500 4 6 9 6a8.500 8.500 0 0 0 3.800-.9"/><path d="M10 10a2.800 2.800 0 0 0 4 4"/>'
SALE={"CP-4ZH0JQ":"SaleDetail.dc.html","CP-T551NV":"SaleRetried.dc.html"}
# id, group, status, title, reason, sale, time, hash, next, next2
R=[('unmatched','g1','Unmatched','1.75 USDC, no sale','Sent without a reference','','19:32:05','f061223b','Ask, then return it'),
('late','g1','Late','1.00 USDC, 12 seconds late','The sale had already expired','CP-8TASAH','19:34:20','92a90667','Return 1.00 USDC'),
('duplicate','g1','Duplicate','5.00 USDC, paid twice','The sale was already paid','CP-4ZH0JQ','19:31:05','af57147e','Return 5.00 USDC'),
('under050','g2','Underpaid','0.50 of 1.00 USDC','Too little, so the sale failed','CP-9C8FNP','19:32:15','47f81c19','Return 0.50 USDC'),
('fake','g2','Wrong asset','4.00 counterfeit USDC','Wrong issuer. Paid correctly later','CP-T551NV','19:31:30','84235f54','Don’t accept it'),
('xlm','g2','Wrong asset','4.00 XLM','Not USDC. Paid correctly later','CP-T551NV','19:31:25','931eccab','Return 4.00 XLM'),
('under399','g2','Underpaid','3.9999999 of 4.00 USDC','Too little. Paid in full later','CP-T551NV','19:31:20','dd2b4ef7','Return 3.9999999 USDC'),
('extra','g3','Extra received','0.40 USDC extra','1.40 sent for a 1.00 sale','CP-CZED1J','19:30:20','68fa3e84','Return 0.40 USDC')]
def code(c):
    if not c: return '<span style="font-size:13px;color:#5A6180">No sale</span>'
    if c in SALE: return f'<a href="{SALE[c]}" style="{FM};font-size:13px;color:#161B48;font-weight:500;text-decoration:underline;text-decoration-color:#B9C0DA;text-underline-offset:3px">{c}</a>'
    return f'<span style="{FM};font-size:13px;font-weight:500">{c}</span>'
IB='display:inline-flex;align-items:center;justify-content:center;width:40px;height:40px;border-radius:8px;border:1px solid #D3D8E6;background:#fff;color:#161B48;cursor:pointer;text-decoration:none;flex:none'
def row(r):
    id,g,s,t,why,c,tm,h,nx=r; ban=id=='fake'
    return f'''<sc-if value="{{{{ open.{id} }}}}" hint-placeholder-val="{{{{ true }}}}"><li style="display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;padding:12px 20px;border-top:1px solid #EEF0F5">
<span title="{s}" style="display:inline-flex">{tile(s,36)}</span>
<span style="flex:1 1 230px;min-width:0"><span style="display:block;font-weight:600;font-variant-numeric:tabular-nums">{t}</span><span style="display:block;font-size:13px;color:#5A6180">{why}</span></span>
<span style="flex:0 0 116px">{code(c)}<span style="display:block;font-size:13px;color:#5A6180;font-variant-numeric:tabular-nums">{tm} UTC</span></span>
<span style="flex:0 0 202px;display:flex;gap:10px;align-items:center">{icon("ban" if ban else "question" if id=="unmatched" else "ret",17,"#B3371F" if ban else "#344ABE")}<span style="min-width:0"><span style="display:block;font-weight:600;font-variant-numeric:tabular-nums">{nx}</span><span style="display:block;font-size:13px;color:#5A6180">{"from" if ban or id=="unmatched" else "to"} <span style="{FM};font-size:13px">GBXXR…WOHN</span></span></span></span>
<span style="display:flex;gap:8px;margin-left:auto"><a data-q="" href="https://stellar.expert/explorer/testnet/tx/{H[h]}" target="_blank" rel="noopener" title="See transaction" aria-label="See transaction for {t}" style="{IB}">{icon("ext",17)}</a><button data-q="" type="button" onClick="{{{{ review.{id} }}}}" title="Only hides it here" aria-label="Mark reviewed: {t}. Only hides it here." style="{SECOND}">{icon("check",16)}Mark reviewed</button></span>
</li></sc-if>'''
def card(g,t,help):
    n=sum(r[1]==g for r in R)
    return f'''<sc-if value="{{{{ {g} }}}}" hint-placeholder-val="{{{{ true }}}}"><section style="{CARD};overflow:hidden"><div style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;padding:15px 20px 13px"><h2 style="margin:0;font-size:15px;font-weight:600">{t}</h2><span style="min-width:22px;padding:0 7px;border-radius:999px;background:#EEF0F5;color:#4C5375;font-size:13px;font-weight:600;text-align:center">{{{{ {g} }}}}</span><span style="margin-left:auto;font-size:13px;color:#5A6180">{help}</span></div><ul style="list-style:none;margin:0;padding:0">
{chr(10).join(row(r) for r in R if r[1]==g)}
</ul></section></sc-if>'''
def done(r):
    id,g,s,t,why,c,tm,h,nx=r
    return f'<sc-if value="{{{{ done.{id} }}}}" hint-placeholder-val="{{{{ false }}}}"><li style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 16px;padding:8px 20px;border-top:1px solid #EEF0F5">{icon("check",18,"#5A6180")}<span style="flex:1 1 230px;min-width:0;font-weight:500;color:#4C5375">{t}</span><span style="flex:0 0 116px">{code(c)}</span><button data-q="" type="button" onClick="{{{{ restore.{id} }}}}" aria-label="Put back: {t}" style="{SECOND};margin-left:auto">{icon("undo",16)}Put back</button></li></sc-if>'
content=f'''<div style="display:flex;flex-direction:column;gap:16px">
{card('g1','Money arrived, no sale paid','In your wallet, not in your sales')}
{card('g2','Wrong payment','Settled nothing')}
{card('g3','Paid with extra','The sale is paid')}
<sc-if value="{{{{ allDone }}}}" hint-placeholder-val="{{{{ false }}}}"><section style="{CARD};display:flex;flex-direction:column;align-items:center;gap:10px;padding:48px 20px;text-align:center"><span style="width:44px;height:44px;border-radius:12px;background:#E2F4EC;display:inline-flex;align-items:center;justify-content:center">{icon("check",22,"#0A6B50",2)}</span><span style="font-size:15px;font-weight:600">All reviewed</span></section></sc-if>
<sc-if value="{{{{ doneCount }}}}" hint-placeholder-val="{{{{ false }}}}"><section style="{CARD};overflow:hidden"><div style="display:flex;align-items:center;gap:10px;padding:15px 20px 13px"><h2 style="margin:0;font-size:15px;font-weight:600">Reviewed</h2><span style="min-width:22px;padding:0 7px;border-radius:999px;background:#EEF0F5;color:#4C5375;font-size:13px;font-weight:600;text-align:center">{{{{ doneCount }}}}</span><span style="margin-left:auto;font-size:13px;color:#5A6180">Hidden, not changed</span></div><ul style="list-style:none;margin:0;padding:0">
{chr(10).join(done(r) for r in R)}
</ul></section></sc-if>
</div>'''
logic='''constructor(props) { super(props); this.state = { reviewed: [], last: null }; }
renderVals() {
  const rows = '''+json.dumps([[r[0],r[1],r[3]] for r in R],ensure_ascii=False)+''';
  const gone = this.state.reviewed;
  const back = (id) => this.setState({ reviewed: gone.filter((x) => x !== id), last: null });
  const v = { open: {}, done: {}, review: {}, restore: {}, g1: 0, g2: 0, g3: 0 };
  rows.forEach((r) => {
    const id = r[0], hidden = gone.indexOf(id) >= 0;
    v.open[id] = !hidden; v.done[id] = hidden;
    if (!hidden) v[r[1]] += 1;
    v.review[id] = () => this.setState({ reviewed: [id].concat(gone), last: id });
    v.restore[id] = () => back(id);
  });
  const last = rows.find((r) => r[0] === this.state.last);
  v.openCount = rows.length - gone.length;
  v.doneCount = gone.length;
  v.allDone = v.openCount === 0;
  v.last = !!last;
  v.note = last ? last[2] + ' is hidden. Nothing else changed.' : 'Reviewing only hides a payment. It never changes a sale.';
  v.undo = () => back(this.state.last);
  return v;
}'''
acts=f'''<div role="status" style="display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;min-height:40px;font-size:13px;color:#5A6180">{icon("hide",17)}<span>{{{{ note }}}}</span><sc-if value="{{{{ last }}}}" hint-placeholder-val="{{{{ false }}}}"><button type="button" onClick="{{{{ undo }}}}" style="min-height:32px;padding:0 4px;border:0;background:transparent;color:#344ABE;font-weight:600;cursor:pointer">Undo</button></sc-if></div>'''
HT=850
page('Attention','Needs attention',1440,HT,shell('Needs attention','Needs attention',content,acts,HT,count='{{ openCount }}'),logic)

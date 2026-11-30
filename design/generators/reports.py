from ui import *
import json
I['refresh']='<path d="M19.500 5v5h-5"/><path d="M19 10a8 8 0 1 0 .5 4"/>'
SALE={"CP-4ZH0JQ":"SaleDetail.dc.html","CP-T551NV":"SaleRetried.dc.html","CP-B92WKK":"SalePending.dc.html"}
bars=[('5.00','CP-4ZH0JQ','19:29:30'),('3.50','CP-B6DHEY','19:29:40'),('2.25','CP-12WT1C','19:29:50'),('1.10','CP-WPMH6N','19:30:00'),('1.00','CP-6WMN81','19:30:10'),('1.00','CP-CZED1J','19:30:20'),('1.25','CP-7QTXH6','19:30:45'),('4.00','CP-T551NV','19:31:55')]
chart=''.join(f'<div title="{c}, {a} USDC at {t} UTC" style="flex:1 1 0;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:5px;height:100%"><span style="font-size:13px;font-weight:600;font-variant-numeric:tabular-nums">{a}</span><span style="display:block;width:min(34px,70%);height:{float(a)/5*104:.0f}px;border-radius:4px 4px 0 0;background:#344ABE"></span></div>' for a,c,t in bars)
xs=''.join(f'<span style="flex:1 1 0;min-width:0;text-align:center;font-size:13px;color:#5A6180;font-variant-numeric:tabular-nums">{t}</span>' for _,_,t in bars)
TD='padding:0 20px;height:52px;border-top:1px solid #EEF0F5;white-space:nowrap;font-variant-numeric:tabular-nums'
TH='padding:0 20px;height:40px;text-align:left;font-size:13px;font-weight:500;color:#5A6180;background:#F7F8FB;white-space:nowrap'
RT=';text-align:right'
def table(heads,rows,label,minw=0):
    h=''.join(f'<th scope="col" style="{TH}{RT if x.startswith(">") else ""}">{x.lstrip(">")}</th>' for x in heads)
    b=''.join('<tr data-row="">'+''.join(f'<td style="{TD}{RT+";font-weight:600" if heads[i].startswith(">") else ""}">{x}</td>' for i,x in enumerate(r))+'</tr>\n' for r in rows)
    return f'<div tabindex="0" role="region" aria-label="{label}" style="overflow-x:auto"><table style="width:100%;min-width:{minw}px;border-collapse:collapse"><thead><tr>{h}</tr></thead><tbody>{b}</tbody></table></div>'
def code(c):
    if not c: return '<span style="font-size:13px;color:#5A6180">No sale</span>'
    if c in SALE: return f'<a href="{SALE[c]}" style="{FM};font-size:13px;color:#161B48;font-weight:500;text-decoration:underline;text-decoration-color:#B9C0DA;text-underline-offset:3px">{c}</a>'
    return f'<span style="{FM};font-size:13px;font-weight:500">{c}</span>'
def head(t,mid='',r=''): return f'<div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;min-height:60px;padding:10px 20px"><h2 style="margin:0;font-size:15px;font-weight:600">{t}</h2>{mid}<span style="margin-left:auto;display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px;font-size:13px;color:#5A6180">{r}</span></div>'
def sec(h,b): return f'<section style="flex:1 1 100%;min-width:0;{CARD};overflow:hidden">{h}{b}</section>'
muted=lambda x:f'<span style="color:#5A6180;font-size:13px;white-space:normal">{x}</span>'
daily=table(['Day','>Payments','>Volume','>Average','>Extra','>First','>Last'],[['<span style="font-weight:600">29 Nov 2026</span>','8','19.10','2.3875','0.40','19:29:30','19:31:55']],'Daily summary',720)
ex=[('Duplicate','','CP-4ZH0JQ','Sale already paid','af57147e','5.00 USDC'),('Underpaid','','CP-T551NV','Asked for 4.00','dd2b4ef7','3.9999999 USDC'),('Unmatched','','','No reference','f061223b','1.75 USDC'),('Late','','CP-8TASAH','Sale had expired','92a90667','1.00 USDC'),('Underpaid','','CP-9C8FNP','Asked for 1.00','47f81c19','0.50 USDC'),('Extra received','','CP-CZED1J','1.40 sent for 1.00','68fa3e84','0.40 USDC'),('Wrong asset','','CP-T551NV','Not USDC','931eccab','4.00 XLM'),('Wrong asset','','CP-T551NV','Wrong issuer','84235f54','4.00 counterfeit'),('Failed','Failed transaction','CP-T551NV','No money moved','931d8cef','None')]
excl=table(['Reason','Sale','What happened','Transaction','>Amount'],[[pill(s,t or None),code(c),muted(w),hash_link(h),a] for s,t,c,w,h,a in ex],'Not counted',760)
rec=[("CP-T551NV","4.00","","22646f7d","19:34:24"),("CP-7QTXH6","1.25","","43d78234","19:34:24"),("CP-CZED1J","1.40","0.40 extra","68fa3e84","19:30:59"),("CP-6WMN81","1.00","","84749488","19:31:00"),("CP-WPMH6N","1.10","","a4610bca","19:31:01"),("CP-12WT1C","2.25","","4f8b827e","19:31:01"),("CP-B6DHEY","3.50","","fec22ea8","19:31:01"),("CP-4ZH0JQ","5.00","","26cda0d6","19:31:02")]
recon=table(['Sale','Result','Last checked, UTC','Transaction','>Received, USDC'],[[code(c)+(f'<span style="margin-left:10px;color:#5A6180;font-size:13px">{n}</span>' if n else ''),pill('Matched'),f'<span style="color:#5A6180">{{{{ at.s{c[3:]} }}}}</span>',hash_link(h),a] for c,a,n,h,t in rec],'Reconciliation',720)
def legend(s,n):
    c,b,i=ST[s]; return f'<li style="display:flex;align-items:center;gap:10px;min-height:38px;border-top:1px solid #EEF0F5">{icon(i,16,c,2)}<span style="font-weight:500">{s}</span><strong style="margin-left:auto;font-weight:600;font-variant-numeric:tabular-nums">{n}</strong></li>'
seg=lambda c,n: f'<span style="flex:{n} 1 0;height:10px;background:{c};border-radius:3px"></span>'
tab=lambda k,t: f'<button type="button" aria-pressed="{{{{ {k}.on }}}}" onClick="{{{{ {k}.pick }}}}" style="height:34px;padding:0 12px;border:0;border-radius:6px;font-size:14px;font-weight:600;cursor:pointer;background:{{{{ {k}.bg }}}};color:{{{{ {k}.fg }}}}">{t}</button>'
def date(id,l,v,f): return f'<div><label for="{id}" style="display:block;font-size:13px;color:#5A6180;margin-bottom:4px">{l}</label><input id="{id}" type="date" value="{{{{ {v} }}}}" onChange="{{{{ {f} }}}}" style="height:40px;padding:0 12px;border:1px solid #D3D8E6;border-radius:8px;background:#fff;color:#161B48;font-size:14px"></div>'
stat=lambda a,b:f'<div style="display:flex;flex-direction:column"><dt style="font-size:13px;color:#5A6180">{a}</dt><dd style="margin:0;font-weight:600;font-variant-numeric:tabular-nums">{b}</dd></div>'
acts=f'''<div role="group" aria-label="Period" style="display:inline-flex;gap:2px;padding:2px;border:1px solid #D3D8E6;border-radius:8px;background:#fff">{tab('pToday','Today')}{tab('pWeek','7 days')}{tab('pCustom','Custom')}</div><button type="button" onClick="{{{{ download }}}}" title="{{{{ filename }}}}" style="{PRIMARY}">{icon('download',17)}Download CSV</button>'''
content=f'''<div style="display:flex;flex-wrap:wrap;gap:16px">
<div style="flex:1 1 100%;display:flex;flex-wrap:wrap;align-items:flex-end;gap:10px 16px;font-size:13px;color:#5A6180">
<sc-if value="{{{{ custom }}}}" hint-placeholder-val="{{{{ false }}}}"><div style="display:flex;flex-wrap:wrap;gap:12px">{date('from','From','from','setFrom')}{date('to','To','to','setTo')}</div></sc-if>
<span style="display:inline-flex;align-items:center;gap:8px;min-height:32px">{icon('cal',16)}<span>{{{{ period }}}}, UTC</span></span>
<span role="status" style="margin-left:auto;min-width:0;display:inline-flex;align-items:center;gap:8px;min-height:32px;{FM};font-size:13px;overflow-wrap:anywhere"><sc-if value="{{{{ started }}}}" hint-placeholder-val="{{{{ false }}}}">{icon('check',16,'#0A6B50',2)}</sc-if>{{{{ filename }}}}</span>
</div>
<sc-if value="{{{{ bad }}}}" hint-placeholder-val="{{{{ false }}}}"><p role="alert" style="flex:1 1 100%;margin:0;display:flex;gap:8px;align-items:center;font-weight:500;color:#B3371F">{icon('x',17)}The first day must come before the last.</p></sc-if>
<sc-if value="{{{{ empty }}}}" hint-placeholder-val="{{{{ false }}}}"><section style="flex:1 1 100%;{CARD};display:flex;flex-direction:column;align-items:center;gap:8px;padding:48px 20px;text-align:center"><span style="width:44px;height:44px;border-radius:12px;background:#EEF0F5;display:inline-flex;align-items:center;justify-content:center">{icon('reports',22,'#5A6180')}</span><span style="font-size:15px;font-weight:600">No payments in this period</span></section></sc-if>
<sc-if value="{{{{ hasData }}}}" hint-placeholder-val="{{{{ true }}}}">
<section style="flex:999 1 480px;min-width:0;{CARD};padding:18px 20px 16px">
<div style="display:flex;flex-wrap:wrap;gap:12px 36px;align-items:flex-end;margin-bottom:8px"><div style="margin-right:auto"><p style="margin:0;font-weight:500;color:#4C5375">Confirmed volume</p><p style="margin:2px 0 0;display:flex;align-items:baseline;gap:8px;{FD};font-weight:500;line-height:1.1"><span style="font-size:40px">19.10</span><span style="font-size:18px;color:#4C5375">USDC</span></p></div><dl style="margin:0;display:flex;flex-wrap:wrap;gap:8px 28px">{stat('Payments','8')}{stat('Average','2.3875')}{stat('Extra, not counted','0.40')}</dl></div>
<div style="overflow-x:auto"><div style="min-width:520px"><div style="position:relative;height:136px"><div aria-hidden="true" style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding-top:32px"><span style="border-top:1px dashed #E4E7F0"></span><span style="border-top:1px dashed #E4E7F0"></span><span style="border-top:1px solid #D3D8E6"></span></div><div style="position:relative;display:flex;gap:6px;height:100%">{chart}</div></div><div style="display:flex;gap:6px;padding-top:8px">{xs}</div></div></div></section>
<section style="flex:1 1 300px;min-width:0;{CARD}">{head('12 sales')}<div style="padding:0 20px 8px"><div aria-hidden="true" style="display:flex;gap:3px;margin-bottom:14px">{seg('#12906C',8)}{seg('#5B6EE1',1)}{seg('#D9583B',1)}{seg('#B4BBD0',2)}</div><ul style="list-style:none;margin:0;padding:0">{legend('Paid',8)}{legend('Pending',1)}{legend('Failed',1)}{legend('Expired',1)}{legend('Cancelled',1)}</ul></div></section>
{sec(head('By day','','<sc-if value="{{ week }}" hint-placeholder-val="{{ false }}">Nothing on 23 to 28 Nov. </sc-if>USDC, times in UTC'),daily)}
{sec(head('Not counted','','12.6499999 USDC in your wallet, not in your sales total'),excl+f'<p style="margin:0;padding:14px 20px;border-top:1px solid #EEF0F5;font-size:13px;color:#5A6180">4 sales were never paid, so they count as zero. <a href="Attention.dc.html" style="font-weight:600;text-decoration:none">Needs attention</a></p>')}
</sc-if>
{sec(head('Reconciliation',pill('Matched','8 of 8 matched'),f'<span role="status">{{{{ reconNote }}}}</span><button data-q="" type="button" onClick="{{{{ recheck }}}}" style="{SECOND}">{icon("refresh",16)}Check again</button>'),recon)}
</div>'''
logic='''constructor(props) { super(props); this.state = { mode: 'today', from: '2026-11-29', to: '2026-11-29', started: false, recon: 'idle' }; }
componentWillUnmount() { clearTimeout(this.timer); }
renderVals() {
  const s = this.state, day = '2026-11-29';
  const from = s.mode === 'today' ? day : s.mode === 'week' ? '2026-11-23' : s.from;
  const to = s.mode === 'custom' ? s.to : day;
  const bad = !from || !to || from > to;
  const hasData = !bad && from <= day && to >= day;
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const nice = (d) => { const p = (d || '').split('-'); return p.length === 3 ? Number(p[2]) + ' ' + months[Number(p[1]) - 1] + ' ' + p[0] : 'No day'; };
  const seg = (m) => ({ on: s.mode === m, bg: s.mode === m ? '#E9ECF6' : '#FFFFFF', fg: s.mode === m ? '#161B48' : '#5A6180', pick: () => this.setState({ mode: m, started: false }) });
  const times = '''+json.dumps({'s'+r[0][3:]:r[4] for r in rec})+''', at = {};
  Object.keys(times).forEach((k) => { at[k] = s.recon === 'done' ? 'Just now' : '29 Nov, ' + times[k]; });
  return {
    pToday: seg('today'), pWeek: seg('week'), pCustom: seg('custom'), custom: s.mode === 'custom', week: s.mode === 'week',
    from: s.from, to: s.to,
    setFrom: (e) => this.setState({ from: e.target.value, started: false }), setTo: (e) => this.setState({ to: e.target.value, started: false }),
    period: from === to ? nice(from) : nice(from) + ' to ' + nice(to),
    bad: bad, hasData: hasData, empty: !bad && !hasData,
    filename: 'counterpay-sales-' + from + '-to-' + to + '.csv', started: s.started && !bad, download: () => this.setState({ started: true }),
    at: at, reconNote: s.recon === 'busy' ? 'Checking…' : s.recon === 'done' ? 'Nothing changed' : '',
    recheck: () => { if (this.state.recon === 'busy') return; this.setState({ recon: 'busy' }); this.timer = setTimeout(() => this.setState({ recon: 'done' }), 900); }
  };
}'''
HT=1810
page('Reports','Reports',1440,HT,shell('Reports','Reports',content,acts,HT),logic)

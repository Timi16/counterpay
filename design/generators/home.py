from ui import *
STRIP='/_blob/9f469323d24b79af418190dd5911bd63'
bars=[('5.00','CP-4ZH0JQ','19:29:30'),('3.50','CP-B6DHEY','19:29:40'),('2.25','CP-12WT1C','19:29:50'),('1.10','CP-WPMH6N','19:30:00'),('1.00','CP-6WMN81','19:30:10'),('1.00','CP-CZED1J','19:30:20'),('1.25','CP-7QTXH6','19:30:45'),('4.00','CP-T551NV','19:31:55')]
chart=''.join(f'<div title="{c}, {a} USDC at {t} UTC" style="flex:1 1 0;min-width:0;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:6px;height:100%"><span style="font-size:13px;font-weight:600;font-variant-numeric:tabular-nums">{a}</span><span data-bar="" style="display:block;width:min(34px,70%);height:{float(a)/5*168:.0f}px;border-radius:4px 4px 0 0;background:#344ABE;transform-origin:50% 100%"></span></div>' for k,(a,c,t) in enumerate(bars))
xs=''.join(f'<span style="flex:1 1 0;min-width:0;text-align:center;font-size:13px;color:#5A6180;font-variant-numeric:tabular-nums">{t}</span>' for _,_,t in bars)
def legend(s,n,m): 
    c,b,i=ST[s]; return f'<li style="display:flex;align-items:center;gap:10px;min-height:38px;border-top:1px solid #EEF0F5">{icon(i,16,c,2)}<span style="font-weight:500">{s}</span><span style="color:#5A6180;font-size:13px">{m}</span><strong style="margin-left:auto;font-weight:600;font-variant-numeric:tabular-nums">{n}</strong></li>'
seg=lambda c,n: f'<span data-seg="" style="flex:{n} 1 0;height:10px;background:{c};border-radius:3px"></span>'
def att(s,t,m,code): return f'<a data-row="" href="Attention.dc.html" style="display:flex;gap:12px;align-items:center;padding:12px 20px;border-top:1px solid #EEF0F5;text-decoration:none;color:#161B48">{tile(s)}<span style="min-width:0;flex:1"><span style="display:block;font-weight:600">{t}</span><span style="display:block;font-size:13px;color:#5A6180">{m}</span></span>{icon("chev",16,"#8B92B3")}</a>'
rows=[('19:34:23','CP-B92WKK','','Pending','9.99','','SalePending'),('19:32:09','CP-9C8FNP','','Failed','1.00','',''),('19:32:08','CP-8TASAH','','Expired','1.00','',''),('19:31:59','CP-TDPJ65','','Cancelled','1.75','',''),('19:31:15','CP-T551NV','4 earlier attempts','Paid','4.00','22646f7d','SaleRetried'),('19:30:35','CP-7QTXH6','','Paid','1.25','43d78234',''),('19:30:15','CP-CZED1J','0.40 extra','Paid','1.00','68fa3e84',''),('19:29:27','CP-4ZH0JQ','Table 4, Lunch','Paid','5.00','26cda0d6','SaleDetail')]
TD='padding:0 20px;height:52px;border-top:1px solid #EEF0F5;white-space:nowrap'
tr=''
for t,c,n,s,a,h,l in rows:
    code=f'<a href="{l}.dc.html" style="{FM};font-size:13px;color:#161B48;font-weight:500;text-decoration:underline;text-decoration-color:#B9C0DA;text-underline-offset:3px">{c}</a>' if l else f'<span style="{FM};font-size:13px;font-weight:500">{c}</span>'
    tr+=f'<tr data-row=""><td style="{TD}">{code}{f"<span style=\'margin-left:10px;color:#5A6180;font-size:13px\'>{n}</span>".replace(chr(39),chr(34)) if n else ""}</td><td style="{TD}">{pill(s)}</td><td style="{TD};color:#5A6180;font-variant-numeric:tabular-nums">{t}</td><td style="{TD}">{hash_link(h) if h else "<span style=%scolor:#5A6180;font-size:13px%s>No payment counted</span>"%(chr(34),chr(34))}</td><td style="{TD};text-align:right;font-weight:600;font-variant-numeric:tabular-nums">{a}</td></tr>'
TH='padding:0 20px;height:40px;text-align:left;font-size:13px;font-weight:500;color:#5A6180;background:#F7F8FB;white-space:nowrap'
head=lambda t,r='': f'<div style="display:flex;align-items:center;gap:12px;padding:16px 20px 12px"><h2 style="margin:0;font-size:15px;font-weight:600">{t}</h2><span style="margin-left:auto">{r}</span></div>'
link=lambda h,t: f'<a href="{h}" style="display:inline-flex;align-items:center;gap:3px;min-height:32px;font-size:13px;font-weight:600;text-decoration:none">{t}{icon("chev",14)}</a>'
content=f'''<sc-if value="{{{{ notOk }}}}" hint-placeholder-val="{{{{ false }}}}"><div role="status" style="display:flex;gap:12px;align-items:center;background:#FFF1D6;color:#8A5300;border-radius:12px;padding:14px 18px;margin-bottom:16px;font-weight:500">{icon('attention',20)}<span><strong style="font-weight:600">{{{{ watchTitle }}}}</strong> Don’t hand over goods on new payments yet.</span></div></sc-if>
<div style="display:flex;flex-wrap:wrap;gap:16px">
<section style="flex:999 1 480px;min-width:0;position:relative;overflow:hidden;border-radius:12px;border:1px solid #E4E7F0;background:#F6F7FA;min-height:272px">
<img src="{STRIP}" alt="" style="position:absolute;right:0;bottom:-64px;width:100%;min-width:900px;height:auto;object-fit:cover">
<div style="position:relative;padding:22px 24px"><p style="margin:0;font-weight:500;color:#4C5375">Confirmed today</p>
<p style="margin:2px 0 0;display:flex;align-items:baseline;gap:10px;{FD};font-weight:500;line-height:1.1"><span data-num="" style="font-size:52px">19.10</span><span style="font-size:20px;color:#4C5375">USDC</span></p>
<p style="margin:4px 0 0;color:#4C5375">8 payments, every one verified</p></div></section>
<section style="flex:1 1 320px;min-width:0;{CARD};display:flex;flex-direction:column">{head('12 sales today',link('Sales.dc.html','All sales'))}
<div style="padding:0 20px 10px;flex:1;display:flex;flex-direction:column"><div aria-hidden="true" style="display:flex;gap:3px;margin-bottom:14px">{seg('#12906C',8)}{seg('#5B6EE1',1)}{seg('#D9583B',1)}{seg('#B4BBD0',2)}</div>
<ul style="list-style:none;margin:0;padding:0">{legend('Paid',8,'')}{legend('Pending',1,'')}{legend('Failed',1,'')}{legend('Expired',1,'')}{legend('Cancelled',1,'')}</ul></div></section>
<section style="flex:999 1 480px;min-width:0;{CARD}">{head('Payments',f'<span style="font-size:13px;color:#5A6180">USDC, by time paid (UTC)</span>')}
<div style="padding:4px 20px 18px"><div style="position:relative;height:212px"><div aria-hidden="true" style="position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding-top:44px"><span style="border-top:1px dashed #E4E7F0"></span><span style="border-top:1px dashed #E4E7F0"></span><span style="border-top:1px dashed #E4E7F0"></span><span style="border-top:1px solid #D3D8E6"></span></div><div style="position:relative;display:flex;gap:6px;height:100%">{chart}</div></div><div style="display:flex;gap:6px;padding-top:8px">{xs}</div></div></section>
<section style="flex:1 1 320px;min-width:0;{CARD}">{head('Needs attention',link('Attention.dc.html','All 8'))}
{att('Late','1.00 arrived late','CP-8TASAH had already expired','')}{att('Unmatched','1.75 with no sale','Right address, no reference','')}{att('Duplicate','5.00 paid twice','CP-4ZH0JQ was already paid','')}{att('Extra received','0.40 extra','CP-CZED1J is paid, plus a surplus','')}</section>
<section style="flex:1 1 100%;min-width:0;{CARD};overflow:hidden">{head('Recent sales',link('Sales.dc.html','View all'))}
<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse"><thead><tr><th scope="col" style="{TH}">Sale</th><th scope="col" style="{TH}">Status</th><th scope="col" style="{TH}">Created, UTC</th><th scope="col" style="{TH}">Transaction</th><th scope="col" style="{TH};text-align:right">USDC</th></tr></thead><tbody>{tr}</tbody></table></div></section>
</div>'''
acts=f'<label style="display:flex;align-items:center;gap:8px;height:40px;padding:0 12px;border:1px solid #D3D8E6;border-radius:8px;background:#fff;color:#5A6180">{icon("search",16)}<span style="position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0)">Search sales</span><input id="q" placeholder="Sale ID, reference or hash" style="border:0;outline-offset:6px;width:200px;max-width:44vw;background:#fff;color:#161B48"></label><a data-q="" href="Reports.dc.html" style="{SECOND}">{icon("cal",16)}29 Nov 2026</a>'
status='<span style="width:8px;height:8px;border-radius:99px;background:{{ dot }};flex:none"></span><span>{{ watchLabel }}</span>'
logic='''renderVals(){
  const w = this.props.watch ?? 'ok';
  return { notOk: w !== 'ok', dot: w === 'ok' ? '#12A37A' : w === 'delayed' ? '#E39A00' : '#D9583B',
    watchLabel: w === 'ok' ? 'Watching for payments' : w === 'delayed' ? 'Confirmations are delayed' : 'Payment checking stopped',
    watchTitle: w === 'halted' ? 'Payment checking has stopped.' : 'Confirmations are delayed.' };
}'''
page('Home','Home',1440,1320,shell('Home','Home',content,acts,1320,status=status),logic,'"watch":{"editor":"enum","options":["ok","delayed","halted"],"default":"ok"},')

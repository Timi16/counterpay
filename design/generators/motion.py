import re
from ui import icon,FD,FM,H
s=open('Main.before-motion.html').read()
def r(a,b,n=1):
    global s
    c=s.count(a); assert c>=1 and (n is None or c==n),(c,a[:110]); s=s.replace(a,b)
BASE,LEFT,MID,RIGHT,WA,WB=['/_blob/'+x for x in ('2e48b7ee989481dcc2a28ff5d42a6757','eedb5a3cc94fc2be1adafa613e89f9be','9732f2498506788dc62d5416544cf919','a002224d431637bc77652fada601f2a9','9115f7b12c170648936f6a5f49c66739','fa9731b5a7fecd2e3c867711170b01db')]
# ---------- CSS ----------
css='''
a[data-p],a[data-q]{transition:background-color .15s ease-out}
[data-off]{visibility:hidden;opacity:0}
'''
r('</style></helmet>',css+'</style></helmet>')
r('<script src="./support.js"></script>','<script src="./support.js"></script><script src="@GSAP"></script><script src="@ST"></script><script src="@CP"></script>')
r('<div id="top" style="','<div id="top" data-motion="landing" style="')
# ---------- hero ----------
w=lambda x:f'<span style="display:inline-block;overflow:clip;overflow-clip-margin:.18em;vertical-align:top"><span data-w="" style="display:inline-block">{x}</span></span>'
r('>Know you’ve been paid.</h1>','>'+' '.join(w(x) for x in 'Know you’ve been paid.'.split())+'</h1>')
r('<p style="margin:20px 0 0;max-width:520px','<p data-up="" style="margin:20px 0 0;max-width:520px')
r('<div style="display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:28px">','<div data-up="" style="display:flex;flex-wrap:wrap;justify-content:center;gap:10px;margin-top:28px">')
BOX='position:absolute;top:0;left:50%;width:max(100cqi,min(1600px,700px + 90cqi));aspect-ratio:1600/900;max-width:none;transform:translateX(-50%)'
def walker(src,dirn,top,w,dur,delay,rest):
    flip='transform:scaleX(-1);' if dirn=='l' else ''
    return f'<span data-walk="{dirn}" data-dur="{dur}" style="position:absolute;top:{top}%;left:{rest}%;width:{w}%;aspect-ratio:14/22;overflow:hidden"><span style="display:block;width:100%;height:100%;{flip}"><img data-legs="" src="{src}" alt="" style="display:block;width:200%;max-width:none;height:100%;image-rendering:pixelated"></span></span>'
sun='<span style="position:absolute;left:44.75%;top:0;width:10.500%;height:60%;overflow:hidden"><svg data-sun="" viewBox="0 0 7 7" shape-rendering="crispEdges" aria-hidden="true" style="position:absolute;left:0;top:67.400%;width:100%;aspect-ratio:1"><path fill="#F07834" d="M0 0h7v7h-7z"/><path fill="#FFF4DE" d="M1 1h5v5h-5z"/><path fill="#F07834" d="M2 2h3v3h-3z"/></svg></span>'
can=lambda src,x,y,w,d: f'<img data-sway="" src="{src}" alt="" style="position:absolute;left:{x}%;top:{y}%;width:{w}%;max-width:none;height:auto;display:block">'
art=f'<div data-art="" style="{BOX}"><img src="{BASE}" alt="" style="position:absolute;inset:0;width:100%;height:100%;max-width:none;display:block">{sun}{can(LEFT,0,38.6667,19,0)}{can(MID,67.25,46.6667,18.5,-1.7)}{can(RIGHT,81,38.2222,19,-3.1)}{walker(WA,"r",78.5,4.4,46,-9,12)}{walker(WB,"l",80.5,4.8,58,-20,84)}</div>'
i=s.index('<img src="/_blob/ccccd214d52901828b949390b9e07463"'); j=s.index('>',i)+1; s=s[:i]+art+s[j:]
# till pill by phase
i=s.index('<span style="display:inline-flex;align-items:center;gap:5px;padding:2px 9px 2px 7px;border-radius:999px;background:#E9EDFD;color:#3346C4'); j=s.index('Waiting for payment</span>',i)+len('Waiting for payment</span>')
wait=s[i:j]
P=lambda k,off,bg,fg,ic,t:f'<span data-pill="{k}"{" data-off" if off else ""} style="grid-area:1/1;justify-self:start;display:inline-flex;align-items:center;gap:6px;padding:3px 11px 3px 8px;border-radius:999px;background:{bg};color:{fg};font-size:14px;font-weight:500;white-space:nowrap">{ic}{t}</span>'
SP='<svg data-spin="" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="#8A5300" stroke-width="3" stroke-linecap="round" aria-hidden="true" style="flex:none"><path d="M12 3a9 9 0 1 1-9 9"/></svg>'
s=s[:i]+'<span style="display:grid">'+P('wait',1,'#E9EDFD','#3346C4',icon('clock',15,'#3346C4',2),'Waiting for payment')+P('check',1,'#FFF1D6','#8A5300',SP,'Checking')+P('paid',0,'#E2F4EC','#0A6B50',icon('check',15,'#0A6B50',2.4),'Paid')+'</span>'+s[j:]
# QR with scan line / check
i=s.index('<img src="/_blob/65cf6302691f3dcd2cea38d056747b84"'); j=s.index('>',i)+1
qr=s[i:j].replace('flex:none;width:204px;height:204px;margin:0 auto;','width:204px;height:204px;opacity:.16;').replace('<img ','<img data-qr="" ')
s=s[:i]+f'<div data-qrbox="" style="position:relative;flex:none;width:204px;height:204px;margin:0 auto">{qr}<span data-scan="" data-off="" aria-hidden="true" style="position:absolute;top:8px;left:6px;right:6px;height:3px;border-radius:2px;background:#F0622D;box-shadow:0 0 14px 3px rgba(240,98,45,.45)"></span><span data-ring="" data-off="" aria-hidden="true" style="position:absolute;left:56px;top:56px;width:92px;height:92px;border-radius:99px;border:3px solid #12906C"></span><span data-bigcheck="" aria-hidden="true" style="position:absolute;left:56px;top:56px;width:92px;height:92px;border-radius:99px;background:#0B5E4E;display:flex;align-items:center;justify-content:center;box-shadow:0 0 0 8px #fff"><svg width="50" height="50" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round"><path data-draw="" pathLength="1" stroke-dasharray="1" d="m5 12.500 4.500 4.500L19 7.500"/></svg></span></div>'+s[j:]
# phone header by phase
i=s.index('<div style="background:#0B5E4E;color:#FFFFFF;border-radius:13px;padding:28px 22px 24px'); j=s.index('<dl style="margin:0;padding:6px 14px 2px">',i)
CK='<svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#0B5E4E" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path data-draw="" pathLength="1" stroke-dasharray="1" d="m5 12.500 4.500 4.500L19 7.500"/></svg>'
BS='<svg data-spin="" width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="#161B48" stroke-width="2.600" stroke-linecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 1-9 9"/></svg>'
def ph(k,off,bg,fg,ic,t): return f'<div data-ph="{k}"{" data-off" if off else ""} style="grid-area:1/1;background:{bg};color:{fg};border-radius:13px;padding:28px 22px 24px;display:flex;flex-direction:column;align-items:center;text-align:center"><span data-phi="" style="width:60px;height:60px;border-radius:999px;background:#FFFFFF;display:inline-flex;align-items:center;justify-content:center">{ic}</span><p style="margin:16px 0 0;{FD};font-weight:600;font-size:40px;line-height:1">{t}</p><p style="margin:10px 0 0;font-size:16px;line-height:22px;font-weight:500;font-variant-numeric:tabular-nums">5.00 USDC to<br>CounterPay Demo Shop</p></div>'
s=s[:i]+'<div style="display:grid;border-radius:13px;overflow:hidden">'+ph('wait',1,'#E9EDFB','#161B48',icon('wallet',32,'#161B48',1.8),'Send')+ph('check',1,'#FFC24A','#161B48',BS,'Checking')+ph('paid',0,'#0B5E4E','#FFFFFF',CK,'Paid')+'</div>\n'+s[j:]
r('<div style="flex:0 1 640px;min-width:0;max-width:100%">','<div data-till="" style="flex:0 1 640px;min-width:0;max-width:100%">')
r('<div style="flex:0 1 300px;min-width:0;max-width:100%;margin-left:clamp(-56px','<div data-phone="" style="position:relative;flex:0 1 300px;min-width:0;max-width:100%;margin-left:clamp(-56px')
i=s.index('<div data-phone=""'); j=s.index('>',i)+1
trail=''.join('<span data-trail="" data-off="" aria-hidden="true" style="position:absolute;left:calc(50% - 5px);top:80px;width:10px;height:10px;background:#F0622D"></span>' for _ in range(6))
s=s[:j]+trail+f'<span data-chip="" data-off="" aria-hidden="true" style="position:absolute;z-index:4;left:calc(50% - 34px);top:54px;width:68px;height:68px;border-radius:99px;background:#F0622D;color:#fff;border:4px solid #fff;box-shadow:0 12px 24px -8px rgba(22,27,72,.5);display:flex;align-items:center;justify-content:center;{FD};font-weight:600;font-size:18px">5.00</span>'+s[j:]
# ---------- one sale ----------
k=s.index('<section id="how"'); e=s.index('</section>',k); sec=s[k:e]
def q(a,b,cnt=1):
    global sec
    assert a in sec,a[:90]; sec=sec.replace(a,b,cnt)
q('<h2 id="how-h" style="','<h2 id="how-h" data-rv="" style="')
q('overflow:hidden;border-bottom','overflow:clip;border-bottom')
m=re.search(r'(font-size:40px;line-height:44px">)5\.00(<span)',sec); sec=sec[:m.start()]+m.group(1)+'<span data-type="" style="display:inline-block">5.00</span>'+m.group(2)+sec[m.end():]
q('<span style="display:inline-flex;align-items:center;justify-content:center;gap:8px;border-radius:8px;font-size:15px','<span data-press="" style="display:inline-flex;align-items:center;justify-content:center;gap:8px;border-radius:8px;font-size:15px')
i=sec.index('<img src="/_blob/65cf63'); j=sec.index('>',i)+1; sec=sec[:i]+'<div style="position:relative">'+sec[i:j]+'<span data-scan="" data-off="" aria-hidden="true" style="position:absolute;top:0;left:0;right:0;height:3px;border-radius:2px;background:#F0622D;box-shadow:0 0 14px 3px rgba(240,98,45,.4)"></span></div>'+sec[j:]
parts=sec.split('<span style="width:22px;height:22px;border-radius:99px;'); sec=parts[0]
for n,p in enumerate(parts[1:]): sec+=f'<span data-tick="" style="width:22px;height:22px;border-radius:99px;'+p
q('<div style="background:#FFFFFF;border-radius:12px 12px 0 0;padding:20px','<div data-peek="" style="background:#FFFFFF;border-radius:12px 12px 0 0;padding:20px')
sec=re.sub(r'<li style="background:#FFFFFF;box-shadow:0 0 0 1px #DDE1EC;','<li data-card="" style="position:relative;background:#FFFFFF;box-shadow:0 0 0 1px #DDE1EC;',sec)
sec=sec.replace('<ol data-m=""','<div aria-hidden="true" style="height:3px;background:#E4E7F0"><div data-story="" style="height:3px;background:#F0622D;transform-origin:0 50%"></div></div><ol data-m=""')
s=s[:k]+sec+s[e:]
# ---------- wrong ----------
r('<h2 id="wrong-h" style="','<h2 id="wrong-h" data-rv="" style="')
r('3.999999<span style="display:inline-block;','<span data-sent="">3.999999</span><span data-nudge="" style="display:inline-block;')
k=s.index('<section id="wrong"'); e=s.index('</section>',k); sec=s[k:e]
sec=sec.replace('border-radius:16px;overflow:hidden;box-shadow:0 32px 60px -36px','border-radius:16px;overflow:clip;box-shadow:0 32px 60px -36px')
sec=sec.replace('<li style="position:relative;display:flex;gap:16px','<li data-bad="" style="position:relative;display:flex;gap:16px').replace('<li style="display:flex;gap:16px;align-items:center;padding:22px 24px;background:#0B5E4E','<li data-good="" style="position:relative;display:flex;gap:16px;align-items:center;padding:22px 24px;background:#0B5E4E')
g=sec.index('<li data-good=""'); h=sec.index('>',g)+1
COL=['#F0622D','#FFC24A','#344ABE','#FFFFFF','#E25842','#7FD3BC']
sec=sec[:h]+''.join(f'<span data-conf="" data-off="" aria-hidden="true" style="position:absolute;left:40px;top:50%;width:9px;height:9px;background:{COL[n%6]}"></span>' for n in range(18))+sec[h:]
s=s[:k]+sec+s[e:]
# ---------- receipts (new) ----------
k=s.index('<section id="receipts"'); e=s.index('</section>',k)+len('</section>')
line=lambda a,b,w='500':f'<div style="display:flex;justify-content:space-between;gap:12px;font-size:14px;line-height:26px"><span style="color:#5A6180">{a}</span><span style="font-weight:{w};font-variant-numeric:tabular-nums">{b}</span></div>'
dash='<div style="border-top:1px dashed #B9C0DA;margin:12px 0"></div>'
paper=f'''<div data-print="" style="background:#fff;color:#161B48;padding:26px 24px 20px">
<div style="display:flex;flex-direction:column;align-items:center;text-align:center;gap:2px"><span style="width:46px;height:46px;border-radius:99px;background:#0B5E4E;display:flex;align-items:center;justify-content:center;margin-bottom:8px"><svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.600" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12.500 4.500 4.500L19 7.500"/></svg></span>
<span style="font-size:14px;font-weight:600">CounterPay Demo Shop</span><span style="font-size:13px;color:#5A6180">29 Nov 2026, 19:29</span></div>
{dash}{line('Lunch','5.00')}{line('Table','4')}{dash}
<div style="display:flex;justify-content:space-between;align-items:baseline"><span style="font-size:15px;font-weight:600">Paid</span><span style="{FD};font-weight:600;font-size:34px;line-height:40px">5.00<span style="font-size:15px;font-weight:500;color:#5A6180;margin-left:6px">USDC</span></span></div>
{dash}<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;font-size:13px;color:#5A6180"><span style="display:inline-flex;align-items:center;gap:6px;color:#0A6B50;font-weight:500">{icon('shield',16,'#0A6B50',1.9)}Verified</span><span style="{FM};font-size:13px">RCT-4ZH0JQ</span></div>{dash}<div style="display:flex;flex-direction:column;align-items:center;gap:8px;padding-top:4px"><img src="/_blob/65cf6302691f3dcd2cea38d056747b84" alt="Sample QR code, not payable" width="104" height="104" style="display:block;width:104px;height:104px"><span style="font-size:13px;color:#5A6180">Scan to keep a copy</span></div></div>
<div aria-hidden="true" data-print="" style="height:9px;background:linear-gradient(135deg,#fff 50%,transparent 50.500%) 0 0/14px 9px repeat-x,linear-gradient(225deg,#fff 50%,transparent 50.500%) 0 0/14px 9px repeat-x"></div>'''
paper=f'<div data-print="" style="">{paper.replace(" data-print=\"\"","")}</div>'
feat=lambda ic,t,d:f'<li style="display:flex;gap:14px"><span style="flex:none;width:40px;height:40px;border-radius:10px;background:#2A306B;color:#FFC24A;display:inline-flex;align-items:center;justify-content:center">{icon(ic,20)}</span><span style="min-width:0"><strong style="display:block;font-size:17px;font-weight:600;line-height:24px">{t}</strong><span style="font-size:15px;color:#C3C9E6">{d}</span></span></li>'
D=[('CP-4ZH0JQ','Table 4','19:29',500),('CP-B6DHEY','','19:29',350),('CP-12WT1C','','19:29',225),('CP-WPMH6N','','19:30',110),('CP-6WMN81','','19:30',100),('CP-CZED1J','','19:30',100),('CP-7QTXH6','','19:30',125),('CP-T551NV','','19:31',400)]
BARS=''.join(f'<span data-bar="" style="display:block;width:16px;border-radius:4px 4px 0 0;background:#344ABE;height:{round(x[3]/500*84)}px;transform-origin:50% 100%"></span>' for x in D)
ROWS=''.join(f'<div data-row="{k}" data-amt="{x[3]}" style="overflow:hidden"><div style="display:flex;align-items:center;gap:12px;height:45px;padding:0 24px;border-bottom:1px solid #EEF0F5;font-size:14px"><span data-rk="" style="flex:none;width:22px;height:22px;border-radius:99px;background:#E2F4EC;display:inline-flex;align-items:center;justify-content:center">{icon("check",14,"#0A6B50",2.6)}</span><span style="min-width:0;flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><span style="font-weight:600">{x[0]}</span><span style="color:#5A6180;margin-left:8px">{x[1]}</span></span><span style="color:#5A6180;font-variant-numeric:tabular-nums">{x[2]}</span><span style="width:52px;text-align:right;font-weight:600;font-variant-numeric:tabular-nums">{x[3]/100:.2f}</span></div></div>' for k,x in reversed(list(enumerate(D))))
new=f'''<section id="receipts" aria-labelledby="rec-h" style="scroll-margin-top:16px;background:#161B48;color:#FFFFFF;padding:clamp(56px,6.400cqi,92px) clamp(20px,4cqi,56px);overflow:clip">
<div style="display:flex;flex-wrap:wrap;gap:48px clamp(32px,4cqi,60px);align-items:flex-start">
<div style="flex:1 1 300px;min-width:0"><h2 id="rec-h" data-rv="" style="margin:0;{FD};font-weight:500;font-size:clamp(36px,4.200cqi,58px);line-height:1.03;text-wrap:balance">They get a receipt. You get your day.</h2>
<p style="margin:20px 0 0;max-width:34ch;font-size:18px;line-height:1.500;color:#C3C9E6">No notebook. No checking your wallet at closing time.</p>
<ul style="list-style:none;margin:36px 0 0;padding:0;display:flex;flex-direction:column;gap:22px">{feat('sales','For your customer','A receipt to open, save or share.')}{feat('reports','For you','A running total of money that really arrived.')}{feat('attention','Kept apart','Extra, late or wrong payments never mix in.')}</ul>
<a data-q="" href="Receipt.dc.html" style="display:inline-flex;align-items:center;gap:8px;height:48px;padding:0 20px;margin-top:36px;border-radius:8px;background:#fff;color:#161B48;font-size:15px;font-weight:600;text-decoration:none">{icon('sales',18)}Open a receipt</a></div>
<div style="flex:0 1 300px;min-width:260px;margin:0 auto"><div style="position:relative;z-index:1;height:20px;border-radius:10px;background:#080B26;box-shadow:inset 0 2px 0 #2A306B;display:flex;align-items:center;justify-content:flex-end;padding:0 12px"><span data-led="" style="width:7px;height:7px;border-radius:9px;background:#FFC24A"></span></div>
<div style="height:556px;overflow:hidden;margin:-9px 10px 0">{paper}</div></div>
<div style="flex:1.300 1 380px;min-width:0"><div style="background:#fff;color:#161B48;border-radius:16px;overflow:hidden;box-shadow:0 30px 60px -30px rgba(0,0,0,.6)">
<div style="display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:12px 20px;padding:22px 24px 18px"><div><p style="margin:0;font-size:14px;color:#5A6180">Today</p><p style="margin:2px 0 0;{FD};font-weight:500;font-size:52px;line-height:1"><span data-total="">19.10</span><span style="font-size:18px;color:#5A6180;margin-left:8px">USDC</span></p><p style="margin:6px 0 0;font-size:14px;color:#5A6180;font-variant-numeric:tabular-nums"><span data-count="">8 sales</span></p></div>
<div aria-hidden="true" style="display:flex;align-items:flex-end;gap:6px;height:84px">{BARS}</div></div>
<div style="height:361px;overflow:hidden;border-top:1px solid #E4E7F0">{ROWS}</div>
<div style="display:flex;flex-wrap:wrap;align-items:center;gap:10px 16px;padding:14px 24px;border-top:1px solid #E4E7F0;font-size:14px;color:#5A6180"><span style="display:inline-flex;align-items:center;gap:7px">{icon('plusc',17,'#8A5300',1.9)}0.40 extra, kept apart</span><a href="Reports.dc.html" style="display:inline-flex;align-items:center;gap:4px;min-height:32px;margin-left:auto;font-weight:600;text-decoration:none">See reports{icon('chev',15)}</a></div></div></div>
</div></section>'''
s=s[:k]+new+s[e:]
for h in ('need-h','faq-h','close-h'): r(f'<h2 id="{h}" style="',f'<h2 id="{h}" data-rv="" style="')
# closing walkers
i=s.index('<img src="/_blob/9f469323d24b79af418190dd5911bd63"'); j=s.index('>',i)+1
img=s[i:j].replace('margin-top:-96px','')
s=s[:i]+f'<div style="position:relative;margin-top:-96px;overflow:hidden">{img}'+walker(WA,"r",74,4.6,40,-16,20)+walker(WB,"l",70,4.2,52,-33,70)+'</div>'+s[j:]
open('project/Main.dc.html','w').write(s); print(len(s))

import json,sys,os,datetime
extra=json.loads(sys.argv[1]) if len(sys.argv)>1 else {}
b={}
def add(n,x,y,w,h,title,page,**k): b[n+'.dc.html']={'x':x,'y':y,'w':w,'h':h,'title':title,'page':page,**k}
H=extra
if 'Main' in H: add('Main',0,0,1440,H['Main'],'Landing page','landing',expand='fill')
for i,(n,t,ia) in enumerate([('NewSale','1. New sale',True),('Till','2. Till: waiting',True),('TillVerifying','3. Till: verifying',False),('TillPaid','4. Till: paid',False)]):
    add(n,i*1360,0,1280,800,t,'pay',expand='fill',**({'is_interactive':True} if ia else {}))
add('TillProblem',0,920,1280,800,'Underpaid by the smallest unit','pay',expand='fill',is_interactive=True)
add('TillExpired',1360,920,1280,800,'Expired','pay',expand='fill')
add('TillDelayed',0,1840,1280,800,'Confirmation delayed','pay',expand='fill',is_interactive=True)
add('TillFinal',1360,1840,1280,800,'Time is up, last check','pay',expand='fill')
add('TillOpen',2720,1960,1280,800,'Code reopened from a pending sale','pay',expand='fill',is_interactive=True)
for i,(n,t) in enumerate([('Phone','Customer phone: pay'),('PhoneProblem','Customer phone: wrong asset'),('PhoneVerifying','Customer phone: verifying'),('PhonePaid','Customer phone: paid'),('PhoneExpired','Customer phone: expired')]):
    add(n,2720+i*470,920,390,900 if n=='PhoneProblem' else 860,t,'pay',is_interactive=True)
if 'Receipt' in H: add('Receipt',2720+5*470,920,720,H['Receipt'],'Receipt','pay',expand='fill',is_interactive=True)
row=[[('Home','Home',0),('Sales','Sales',1),('SaleDetail','Sale detail: paid',1),('SalePending','Sale detail: pending',1),('SaleRetried','Sale detail: paid after retries',1)],[('Attention','Needs attention',1),('Reports','Reports',1),('Settings','Settings',1),('SignIn','Sign in',1),('SignUp','Create account',1)]]
y=0
for r in row:
    r=[q for q in r if q[0] in H]; 
    for i,(n,t,ia) in enumerate(r): add(n,i*1520,y,1440,H[n],t,'dash',expand='fill',**({'is_interactive':True} if ia else {}))
    if r: y+=max(H[q[0]] for q in r)+160
order=list(b)
pages=[{'id':'landing','name':'Landing'},{'id':'pay','name':'Taking a payment'},{'id':'dash','name':'Dashboard'}]
pages=[p for p in pages if any(v['page']==p['id'] for v in b.values())]
d={'v':3,'createdOnFiles':{'v':1,'at':'2026-11-29T20:00:00Z'},'title':'CounterPay Screens','launch':{'view':'canvas','page':pages[0]['id']},'pages':pages,'boards':b,'order':order,'notes':{},'designSystems':[]}
json.dump(d,open('project/canvas.json','w'),indent=1); print(order)

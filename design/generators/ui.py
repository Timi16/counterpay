"""CounterPay app UI v2. Import this to build dashboard screens: page(), shell(), icon(), pill(), hash_link()."""
FD="font-family:'Funnel Display',system-ui,sans-serif;letter-spacing:-.02em;font-variant-numeric:tabular-nums"
FM="font-family:'Martian Mono',ui-monospace,monospace;letter-spacing:-.02em"
BODY="font-family:'Funnel Sans',system-ui,sans-serif;color:#161B48;font-size:14px;line-height:1.5"
INK,INK2,LINE,TINT='#161B48','#5A6180','#E4E7F0','#F1F2F7'
HEAD='''<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Funnel+Display:wght@400;500;600;700&family=Funnel+Sans:wght@400;500;600&family=Martian+Mono:wght@400;500&display=swap"><style>body{margin:0;background:#F1F2F7}a{color:#344ABE}a:hover{color:#161B48}*{box-sizing:border-box}button,input,select{font:inherit}:focus-visible{outline:2px solid #344ABE;outline-offset:2px}a[data-nav]:hover{background:#E6E9F2}a[data-row]:hover,tr[data-row]:hover{background:#F7F8FB}button[data-q]:hover,a[data-q]:hover{background:#F4F5F9}a[data-p]:hover{background:#262C66;color:#fff}</style>'''
LOGO='<svg width="18" height="22" viewBox="0 0 32 40" aria-hidden="true" style="flex:none"><path fill="#F0622D" fill-rule="evenodd" d="M16 0a16 16 0 0 1 0 32H8v8H0V16A16 16 0 0 1 16 0zM10.500 10.500v11h11v-11z"/></svg>'
I={
'home':'<path d="M3.500 10.500 12 3.500l8.500 7V19a1.500 1.500 0 0 1-1.500 1.500h-4V14.500H9v6H5A1.500 1.500 0 0 1 3.500 19z"/>',
'sales':'<path d="M5 3.500v17l2.300-1.500L9.700 20.500 12 19l2.300 1.500 2.400-1.500 2.300 1.500v-17L16.700 5l-2.400-1.500L12 5 9.700 3.500 7.300 5z"/><path d="M9 10h6M9 14h4"/>',
'attention':'<path d="M10.600 4.300 2.900 17.700A1.600 1.600 0 0 0 4.300 20h15.400a1.600 1.600 0 0 0 1.400-2.300L13.400 4.300a1.600 1.600 0 0 0-2.800 0z"/><path d="M12 9.500v4M12 16.800v.1"/>',
'reports':'<path d="M4 20.500h16"/><path d="M6.500 17v-5M12 17V5M17.500 17V9"/>',
'settings':'<path d="M4 7.500h8M17 7.500h3M4 16.500h3M12 16.500h8"/><circle cx="14.500" cy="7.500" r="2.500"/><circle cx="9.500" cy="16.500" r="2.500"/>',
'qr':'<rect x="4" y="4" width="6" height="6" rx="1"/><rect x="14" y="4" width="6" height="6" rx="1"/><rect x="4" y="14" width="6" height="6" rx="1"/><path d="M14 14h2.500v2.500M20 14v.1M14 20h2M20 17.500V20h-1.500"/>',
'search':'<circle cx="11" cy="11" r="6.500"/><path d="m20 20-4.300-4.300"/>','plus':'<path d="M12 5v14M5 12h14"/>',
'check':'<path d="m5 12.500 4.500 4.500L19 7.500"/>','clock':'<circle cx="12" cy="12" r="8.500"/><path d="M12 7.500V12l3 2"/>',
'x':'<circle cx="12" cy="12" r="8.500"/><path d="m9 9 6 6M15 9l-6 6"/>','minus':'<circle cx="12" cy="12" r="8.500" stroke-dasharray="3 2.600"/><path d="M8.500 12h7"/>',
'plusc':'<circle cx="12" cy="12" r="8.500"/><path d="M12 8.500v7M8.500 12h7"/>','copy2':'<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2"/>',
'question':'<circle cx="12" cy="12" r="8.500"/><path d="M9.800 9.600a2.300 2.300 0 1 1 3.300 2.100c-.8.400-1.100.8-1.100 1.600M12 16.400v.1"/>',
'ext':'<path d="M14 4.500h5.500V10M19.500 4.500 11 13M18 14v4.500a1 1 0 0 1-1 1H5.500a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1H10"/>','chev':'<path d="m9.500 6 6 6-6 6"/>','cal':'<rect x="4" y="5.500" width="16" height="15" rx="2"/><path d="M4 10h16M8.500 3.500v4M15.500 3.500v4"/>',
'download':'<path d="M12 4v11M7.500 11 12 15.500 16.500 11M4.500 20h15"/>','wallet':'<rect x="3.500" y="6" width="17" height="13" rx="2.500"/><path d="M3.500 10.500h17M16 15h.1"/>','shop':'<path d="M4 10.500V19a1.500 1.500 0 0 0 1.500 1.500h13A1.500 1.500 0 0 0 20 19v-8.500M3 8l1.800-4.500h14.400L21 8a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0z"/>',
'filter':'<path d="M4 6.500h16M7 12h10M10 17.500h4"/>','back':'<path d="M19 12H5M11 6l-6 6 6 6"/>','shield':'<path d="M12 3.500 5 6v5.500c0 4.300 2.900 7.400 7 9 4.100-1.600 7-4.700 7-9V6z"/><path d="m9 12 2.200 2.200L15.200 10"/>'}
def icon(n,size=18,c='currentColor',w=1.7,style=''):
    return f'<svg width="{size}" height="{size}" viewBox="0 0 24 24" fill="none" stroke="{c}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="flex:none;{style}">{I[n]}</svg>'
ST={'Paid':('#0A6B50','#E2F4EC','check'),'Matched':('#0A6B50','#E2F4EC','check'),'Pass':('#0A6B50','#E2F4EC','check'),'Pending':('#3346C4','#E9EDFD','clock'),'Verifying':('#8A5300','#FFF1D6','clock'),'Failed':('#B3371F','#FDEAE4','x'),'Underpaid':('#B3371F','#FDEAE4','x'),'Wrong asset':('#B3371F','#FDEAE4','x'),'Expired':('#5A6180','#EEF0F5','minus'),'Cancelled':('#5A6180','#EEF0F5','minus'),'Late':('#5A6180','#EEF0F5','clock'),'Not run':('#5A6180','#EEF0F5','minus'),'Unmatched':('#8A5300','#FFF1D6','question'),'Duplicate':('#8A5300','#FFF1D6','copy2'),'Extra received':('#8A5300','#FFF1D6','plusc')}
def pill(s,text=None):
    c,b,i=ST[s]; return f'<span style="display:inline-flex;align-items:center;gap:5px;padding:2px 9px 2px 7px;border-radius:999px;background:{b};color:{c};font-size:13px;font-weight:500;white-space:nowrap">{icon(i,14,c,2)}{text or s}</span>'
def tile(s,size=34):
    c,b,i=ST[s]; return f'<span style="flex:none;width:{size}px;height:{size}px;border-radius:9px;background:{b};display:inline-flex;align-items:center;justify-content:center">{icon(i,18,c,1.8)}</span>'
H={'22646f7d':'22646f7d25e1f1acfd21d4039d21e9c20fe5ba0cf1400c1d8b64da5a8a161e58','43d78234':'43d782342b29c00ee52c84ec89f1ba3349c5d305511fbb021188aaa6f042683a','68fa3e84':'68fa3e84a5941ae836e9cf33d601cc45db3f8a33015f3786d84773ad2f20417e','84749488':'84749488b574959b81344557650a8230fc49b708027b7adf68b429ffa6e3467e','a4610bca':'a4610bcad17a3181f844d15134e225e7634b3f78d98d3ac33eaabd1f96582d0b','4f8b827e':'4f8b827e3510092d5fec89748084ba4852a257abfb68c0961a20d2ac747ebe49','fec22ea8':'fec22ea86b546c3a67bfa3c562cb83918aca2cd727015e7b41ae2b8f075c4cbd','26cda0d6':'26cda0d67236f9d7e1d5b73d3e1ecc6a4544caea7eeb87891a7ea1f975c74eb6','af57147e':'af57147e92e4d8870d151dbd8317f1422aa288fd001662201ddc7f2cbacc7c68','dd2b4ef7':'dd2b4ef7255dffaa77b1702cca9ddb49faf5bfae9ea289ad0cb854224f52fcf0','931eccab':'931eccab6a4e28931e7d1e2312e3920c29633cf89083c8b93c4ce1624d064ae3','84235f54':'84235f54e694439dffaaf66283604eb0b1890091b083e50594611950b454dd51','931d8cef':'931d8cef26bfa749d497bc7f6480ba39f96e6f6e71f7a9834d1825c46686c3f3','f061223b':'f061223b98e442b2c387e6270d001b5e685f2dd06784e1510f5820f5b259eb15','47f81c19':'47f81c19a693cc97cb3111e6a12029ba26835b70d170e6b2eebb8942fc7b68d0','92a90667':'92a906675eb54a1dbfec4c3baf8ce3d212e0cbe0bb29ed8570bf4163276b619d'}
def hash_link(h): return f'<a href="https://stellar.expert/explorer/testnet/tx/{H[h]}" style="display:inline-flex;align-items:center;gap:5px;min-height:32px;{FM};font-size:13px;color:#5A6180;text-decoration:none">{h}…{icon("ext",14)}</a>'
CARD='background:#fff;border:1px solid #E4E7F0;border-radius:12px'
BTN='display:inline-flex;align-items:center;justify-content:center;gap:7px;height:40px;padding:0 14px;border-radius:8px;font-size:14px;font-weight:600;text-decoration:none;cursor:pointer;white-space:nowrap;'
PRIMARY=BTN+'background:#161B48;color:#fff;border:1px solid #161B48'
SECOND=BTN+'background:#fff;color:#161B48;border:1px solid #D3D8E6'
NAV=[('Home','home','Home.dc.html'),('Sales','sales','Sales.dc.html'),('Needs attention','attention','Attention.dc.html'),('Reports','reports','Reports.dc.html'),('Settings','settings','Settings.dc.html')]
def shell(current,title,content,actions='',height=1100,count='8',back='',status=None):
    links=''
    for n,i,h in NAV:
        on=n==current
        badge=f'<span style="margin-left:auto;min-width:22px;padding:0 6px;border-radius:999px;background:#FDEAE4;color:#B3371F;font-size:13px;font-weight:600;text-align:center">{count}</span>' if n=='Needs attention' else ''
        st='background:#fff;color:#161B48;font-weight:600;box-shadow:0 1px 2px rgba(22,27,72,.08),0 0 0 1px #E4E7F0' if on else 'color:#4C5375;font-weight:500'
        links+=f'<a data-nav="" href="{h}"{" aria-current=page" if False else ""}{chr(32)+chr(97)+"ria-current=\"page\"" if on else ""} style="display:flex;align-items:center;gap:10px;min-height:40px;padding:0 10px;border-radius:8px;text-decoration:none;font-size:14px;{st}">{icon(i,18,"#F0622D" if on else "#6B7294")}{n}{badge}</a>'
    status=status or f'<span style="width:8px;height:8px;border-radius:99px;background:#12A37A;box-shadow:0 0 0 3px #D5F0E5;flex:none"></span><span>Watching for payments</span>'
    return f'''<div data-motion="app" style="{BODY};display:flex;flex-wrap:wrap;min-height:{height}px;background:#F1F2F7">
<nav aria-label="Main" style="flex:1 1 228px;width:228px;max-width:100%;display:flex;flex-direction:column;gap:18px;padding:18px 12px 16px 14px">
<a href="Home.dc.html" style="display:inline-flex;align-items:center;gap:9px;min-height:40px;padding:0 8px;color:#161B48;text-decoration:none;{FD};font-size:18px;font-weight:600">{LOGO}<span>CounterPay</span></a>
<a data-p="" href="NewSale.dc.html" style="{PRIMARY};height:42px">{icon('qr',18)}New sale</a>
<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(min(160px,100%),1fr));gap:3px">{links}</div>
<div style="margin-top:auto;display:flex;flex-direction:column;gap:12px">
<div style="display:flex;align-items:center;gap:10px;padding:0 10px;font-size:13px;color:#4C5375">{status}</div>
<div style="display:flex;align-items:center;gap:10px;padding:10px;border-top:1px solid #E0E3ED"><span style="flex:none;width:34px;height:34px;border-radius:9px;background:#FFE3D3;color:#A63D12;display:inline-flex;align-items:center;justify-content:center">{icon('shop',18)}</span><span style="min-width:0;line-height:1.350"><span style="display:block;font-weight:600;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">CounterPay Demo Shop</span><span style="display:block;{FM};font-size:13px;color:#5A6180">GAC3I…OZZG</span></span></div>
</div></nav>
<main style="flex:999 1 560px;min-width:0;padding:10px 10px 10px 0;display:flex"><div style="flex:1;min-width:0;background:#FBFBFD;border:1px solid #E4E7F0;border-radius:14px;overflow:hidden">
<header style="display:flex;flex-wrap:wrap;align-items:center;gap:10px 12px;padding:12px clamp(16px,2vw,24px);background:#fff;border-bottom:1px solid #E4E7F0">{back}<h1 style="margin:0;{FD};font-size:18px;font-weight:600">{title}</h1><div style="margin-left:auto;display:flex;flex-wrap:wrap;gap:8px;align-items:center">{actions}</div></header>
<div style="padding:clamp(16px,2vw,24px);max-width:1280px">{content}</div></div></main></div>'''
def page(name,title,w,h,body,logic='renderVals(){ return {}; }',props=''):
    open(f'project/{name}.dc.html','w').write(f'''<!doctype html>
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

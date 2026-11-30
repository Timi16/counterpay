from ui import *
I['link']='<path d="M10 14a4 4 0 0 0 5.700 0l3-3a4 4 0 0 0-5.700-5.700l-1 1"/><path d="M14 10a4 4 0 0 0-5.700 0l-3 3A4 4 0 0 0 11 18.700l1-1"/>'
HX=H['26cda0d6']
edge='<div aria-hidden="true" style="height:7px;background-image:repeating-linear-gradient(90deg,#FFFFFF 0px,#FFFFFF 7px,transparent 7px,transparent 14px)"></div>'
rule='<div aria-hidden="true" style="height:2px;margin:18px 0;background-image:repeating-linear-gradient(90deg,#C3C9DB 0px,#C3C9DB 4px,transparent 4px,transparent 9px)"></div>'
row=lambda a,b,s='': f'<div style="display:flex;justify-content:space-between;gap:20px;padding:4px 0"><dt style="color:#5A6180">{a}</dt><dd style="margin:0;text-align:right;font-weight:500;font-variant-numeric:tabular-nums;{s}">{b}</dd></div>'
tech=lambda a,b: f'<div style="padding:6px 0"><dt style="font-size:13px;color:#5A6180">{a}</dt><dd style="margin:1px 0 0;{FM};font-size:13px;line-height:1.55;overflow-wrap:anywhere;word-break:break-all">{b}</dd></div>'
mono=lambda x:f'<span style="{FM};font-size:13px">{x}</span>'
body=f'''<div style="{BODY};min-height:HTpx;background:#F1F2F7;padding:18px 16px 40px"><div style="max-width:460px;margin:0 auto">
<header style="display:flex;flex-wrap:wrap;gap:10px;align-items:center;justify-content:space-between;margin-bottom:18px"><div style="display:inline-flex;align-items:center;gap:9px;min-height:40px;{FD};font-size:18px;font-weight:600">{LOGO}<span>CounterPay</span></div>
<div style="display:flex;gap:8px"><button data-q="" type="button" onClick="{{{{ copy }}}}" style="{SECOND}">{icon('link',16)}<span aria-live="polite">{{{{ copyWord }}}}</span></button><button type="button" onClick="{{{{ download }}}}" style="{PRIMARY}">{icon('download',16)}<span aria-live="polite">{{{{ pdfWord }}}}</span></button></div></header>
<main style="filter:drop-shadow(0 0 1px rgba(22,27,72,.28)) drop-shadow(0 10px 22px rgba(22,27,72,.08))">
{edge}
<article style="background:#fff;padding:30px clamp(18px,6vw,36px) 26px">
<div style="text-align:center"><span style="width:64px;height:64px;border-radius:99px;background:#0A6B50;display:inline-flex;align-items:center;justify-content:center">{icon('check',34,'#FFFFFF',2.2)}</span>
<p style="margin:10px 0 0;font-size:15px;font-weight:600;color:#0A6B50">Paid</p>
<p style="margin:10px 0 0;{FD};font-size:48px;font-weight:500;line-height:1.1">5.00 <span style="font-size:20px;color:#4C5375">USDC</span></p>
<h1 style="margin:8px 0 0;font-size:15px;font-weight:600">CounterPay Demo Shop</h1>
<p style="margin:2px 0 0;color:#5A6180;font-variant-numeric:tabular-nums"><time datetime="2026-11-29T19:29:30Z">29 Nov 2026, 19:29:30 UTC</time></p></div>
{rule}
<dl style="margin:0">{row('For','Lunch')}{row('Reference','Table 4')}{row('Sale',mono('CP-4ZH0JQ'))}{row('Receipt',mono('RCT-4ZH0JQ'))}</dl>
{rule}
<dl style="margin:0">{row('Requested','5.00 USDC')}<div style="display:flex;justify-content:space-between;gap:20px;padding:4px 0;font-size:16px;font-weight:600"><dt>Received</dt><dd style="margin:0;font-variant-numeric:tabular-nums">5.00 USDC</dd></div></dl>
{rule}
<h2 style="margin:0 0 4px;font-size:15px;font-weight:600">Payment details</h2>
<dl style="margin:0">{tech('Payment reference','2653768790816840295')}{tech('From','GBXXR3BRYKZKL5UKAH7NNBKLW2DJK3VUHERQMTP5V357465XTNU3WOHN')}{tech('To','GAC3I7WPJF7P7UFFPNDKHGARLE4X7LJZ4YLZIEYUGKJ4JOKWYATAOZZG')}{tech('USDC issuer','GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5')}{tech('Ledger','5991385')}{tech('Transaction',HX)}</dl>
<a href="https://stellar.expert/explorer/testnet/tx/{HX}" target="_blank" rel="noopener" style="display:inline-flex;align-items:center;gap:6px;min-height:40px;margin-top:6px;font-weight:600;text-decoration:none">{icon('ext',16)}See it on Stellar</a>
</article>
{edge}
</main></div></div>'''
logic='''constructor(props) { super(props); this.state = { copied: false, started: false }; }
renderVals() {
  return {
    copyWord: this.state.copied ? 'Copied' : 'Copy link',
    pdfWord: this.state.started ? 'Downloading' : 'PDF',
    copy: () => {
      try { const p = navigator.clipboard.writeText(window.location.href); if (p && p.catch) p.catch(() => {}); } catch (e) {}
      this.setState({ copied: true });
    },
    download: () => this.setState({ started: true })
  };
}'''
logic=logic.replace("'PDF'","'Download PDF'")
HT=1160
page('Receipt','Receipt RCT-4ZH0JQ',720,HT,body.replace('HTpx',f'{HT}px'),logic)

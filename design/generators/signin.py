from ui import *
I['mail']='<rect x="3.500" y="5.500" width="17" height="13" rx="2"/><path d="m4 7.500 8 5.500 8-5.500"/>'
I['lock']='<rect x="5" y="10.500" width="14" height="10" rx="2"/><path d="M8 10.500V8a4 4 0 0 1 8 0v2.500"/>'
I['arrow']='<path d="M5 12h14M13 6l6 6-6 6"/>'
def err(k,t): return f'<sc-if value="{{{{ {k} }}}}" hint-placeholder-val="{{{{ false }}}}"><p role="alert" style="display:flex;gap:7px;align-items:center;margin:6px 0 0;font-size:13px;font-weight:500;color:#B3371F">{icon("x",16,"#B3371F",2)}{t}</p></sc-if>'
INP='display:block;width:100%;height:44px;padding:0 12px 0 40px;border:1px solid #C3C9DB;border-radius:8px;background:#fff;color:#161B48;font-size:15px'
def field(id,label,ic,attrs,val,fn,extra='',note='',pad=''):
    return f'<div><label for="{id}" style="display:block;margin-bottom:6px;font-weight:500">{label}</label><div style="position:relative">{icon(ic,18,"#6B7294",1.7,"position:absolute;left:12px;top:13px;pointer-events:none")}<input id="{id}" {attrs} value="{{{{ {val} }}}}" onChange="{{{{ {fn} }}}}" style="{INP}{pad}">{extra}</div>{note}</div>'
tab=lambda k,t: f'<button type="button" aria-pressed="{{{{ {k}.on }}}}" onClick="{{{{ {k}.pick }}}}" style="flex:1 1 0;height:38px;padding:0 10px;border:0;border-radius:6px;font-size:14px;font-weight:600;cursor:pointer;background:{{{{ {k}.bg }}}};color:{{{{ {k}.fg }}}};box-shadow:{{{{ {k}.sh }}}}">{t}</button>'
body=f'''<div style="{BODY};display:flex;flex-wrap:wrap;min-height:860px;background:#F1F2F7">
<div style="flex:1 1 440px;min-width:0;display:flex;flex-direction:column;padding:18px clamp(16px,3vw,40px) 40px">
<div style="display:inline-flex;align-items:center;gap:9px;min-height:40px;{FD};font-size:18px;font-weight:600">{LOGO}<span>CounterPay</span></div>
<main style="width:100%;max-width:400px;margin:auto;padding:28px 0">
<h1 style="margin:0 0 18px;{FD};font-size:34px;font-weight:500;line-height:1.1">{{{{ title }}}}</h1>
<div style="{CARD};padding:20px">
<sc-if value="{{{{ form }}}}" hint-placeholder-val="{{{{ true }}}}">
<div role="group" aria-label="Sign in or create account" style="display:flex;gap:2px;margin-bottom:20px;padding:3px;border-radius:9px;background:#EEF0F5">{tab('tIn','Sign in')}{tab('tUp','Create account')}</div>
<form onSubmit="{{{{ submit }}}}" novalidate="novalidate" style="display:flex;flex-direction:column;gap:16px;margin:0">
<sc-if value="{{{{ creating }}}}" hint-placeholder-val="{{{{ false }}}}">{field('biz','Business name','shop','type="text" maxlength="80" autocomplete="organization"','biz','setBiz','',err('bizErr','Enter a business name'))}</sc-if>
{field('email','Email','mail','type="email" autocomplete="email"','email','setEmail','',err('emailErr','Enter your email'))}
{field('pw','Password','lock','type="{{ pwType }}" autocomplete="{{ pwAuto }}"','pw','setPw',f'<button type="button" aria-pressed="{{{{ shown }}}}" aria-label="Show password" onClick="{{{{ toggle }}}}" style="position:absolute;right:2px;top:2px;width:60px;height:40px;border:0;border-radius:7px;background:transparent;color:#344ABE;font-size:13px;font-weight:600;cursor:pointer">{{{{ showWord }}}}</button>',f'<sc-if value="{{{{ creating }}}}" hint-placeholder-val="{{{{ false }}}}"><p style="margin:6px 0 0;font-size:13px;color:#5A6180">At least 10 characters</p></sc-if>'+err('pwErr','Too short')+err('pwEmpty','Enter your password'),';padding-right:66px')}
{err('serverErr','Email or password is wrong.')}
<button type="submit" style="{PRIMARY};height:44px;width:100%;font-size:15px">{{{{ action }}}}{icon('arrow',17)}</button>
</form>
</sc-if>
<div role="status">
<sc-if value="{{{{ signedIn }}}}" hint-placeholder-val="{{{{ false }}}}"><a data-p="" href="Home.dc.html" style="{PRIMARY};height:44px;width:100%;font-size:15px">{icon('home',17)}Go to Home</a></sc-if>
<sc-if value="{{{{ created }}}}" hint-placeholder-val="{{{{ false }}}}"><p style="margin:0 0 14px">Next, add your receiving address.</p><a data-p="" href="Settings.dc.html" style="{PRIMARY};height:44px;width:100%;font-size:15px">{icon('wallet',17)}Go to Settings</a></sc-if>
</div>
</div>
</main>
</div>
<div aria-hidden="true" style="flex:1.6 1 460px;min-width:0;min-height:420px;padding:10px;display:flex"><div style="position:relative;flex:1;overflow:hidden;border:1px solid #E4E7F0;border-radius:14px;background:#F6F7FA"><img src="/_blob/ccccd214d52901828b949390b9e07463" alt="" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:66% 100%;display:block"></div></div>
</div>'''
logic='''constructor(props) { super(props); this.state = { mode: null, biz: '', email: '', pw: '', shown: false, tried: false, wrong: false, done: null }; }
renderVals() {
  const s = this.state;
  const mode = s.mode || (this.props && this.props.mode) || 'in';
  const creating = mode === 'up';
  const email = s.email.trim().toLowerCase();
  const bizOk = !creating || s.biz.trim().length > 0;
  const emailOk = /^[^@ ]+@[^@ ]+[.][^@ ]+$/.test(email);
  const pwOk = creating ? s.pw.length >= 10 : s.pw.length > 0;
  const tab = (m) => ({ on: mode === m, bg: mode === m ? '#FFFFFF' : 'transparent', fg: mode === m ? '#161B48' : '#4C5375', sh: mode === m ? '0 1px 2px rgba(22,27,72,.12)' : 'none', pick: () => this.setState({ mode: m, tried: false, wrong: false }) });
  const set = (key) => (e) => this.setState({ [key]: e.target.value, wrong: false });
  return {
    title: s.done === 'in' ? 'Signed in' : s.done === 'up' ? 'Account created' : creating ? 'Create account' : 'Sign in',
    action: creating ? 'Create account' : 'Sign in',
    form: !s.done, signedIn: s.done === 'in', created: s.done === 'up',
    creating: creating, tIn: tab('in'), tUp: tab('up'),
    biz: s.biz, email: s.email, pw: s.pw, setBiz: set('biz'), setEmail: set('email'), setPw: set('pw'),
    pwType: s.shown ? 'text' : 'password', pwAuto: creating ? 'new-password' : 'current-password',
    shown: s.shown, showWord: s.shown ? 'Hide' : 'Show', toggle: () => this.setState({ shown: !s.shown }),
    bizErr: s.tried && !bizOk, emailErr: s.tried && !emailOk, pwErr: s.tried && creating && !pwOk, pwEmpty: s.tried && !creating && !pwOk,
    serverErr: s.wrong,
    submit: (e) => {
      if (e && e.preventDefault) e.preventDefault();
      if (!bizOk || !emailOk || !pwOk) return this.setState({ tried: true, wrong: false });
      if (!creating && email === 'wrong@example.test') return this.setState({ tried: false, wrong: true });
      return this.setState({ tried: false, wrong: false, done: mode });
    }
  };
}'''
page('SignIn','Sign in',1440,860,body,logic,'"mode":{"editor":"enum","default":"in","options":["in","up"]},')
page('SignUp','Create account',1440,860,'<div><dc-import name="SignIn" mode="up" hint-size="100%,860px"></dc-import></div>')

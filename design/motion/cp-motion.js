/* CounterPay motion. Needs GSAP. The markup is complete without it: this only
   moves what is already there, and does nothing when motion is reduced. */
(function () {
  // The file can be loaded twice by a host page. Run once.
  if (!window.gsap || window.__counterpayMotion) return;
  window.__counterpayMotion = true;
  var gsap = window.gsap;
  if (window.ScrollTrigger) gsap.registerPlugin(window.ScrollTrigger);
  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduced) return;

  function when(el, fn, amount) {
    if (!el) return;
    var seen = new IntersectionObserver(function (entries) {
      if (entries.some(function (e) { return e.isIntersecting; })) { seen.disconnect(); fn(); }
    }, { threshold: amount || 0.15 });
    seen.observe(el);
    return seen;
  }
  function whileSeen(el, tl) {
    var io = new IntersectionObserver(function (e) { e[e.length - 1].isIntersecting ? tl.play() : tl.pause(); });
    io.observe(el);
    return io;
  }

  // ---------------------------------------------------------------- landing
  function landing(root) {
    var $ = gsap.utils.selector(root), one = function (s) { return $(s)[0]; }, ios = [];
    var till = one('[data-till]'), phone = one('[data-phone]'), hero = till.closest('section');

    gsap.timeline({ defaults: { ease: 'expo.out', duration: 1 } })
      .from(one('header'), { y: -24, autoAlpha: 0, duration: 0.6 }, 0)
      .from($('[data-w]'), { yPercent: 120, rotation: 5, transformOrigin: '0% 100%', stagger: 0.09 }, 0.1)
      .from($('[data-up]'), { y: 26, autoAlpha: 0, stagger: 0.1 }, 0.45)
      .from(one('[data-sun]'), { yPercent: 130, duration: 2.2, ease: 'steps(18)' }, 0.2)
      .from($('[data-sway]'), { scaleX: 0.2, scaleY: 0.7, transformOrigin: '50% 0%', duration: 0.7, ease: 'steps(7)', stagger: 0.14, clearProps: 'scale' }, 0.35)
      .from(till, { y: 130, autoAlpha: 0, duration: 1.1 }, 0.55)
      .from(phone, { x: 150, y: 70, rotation: 10, autoAlpha: 0, duration: 1.2, ease: 'back.out(1.3)' }, 0.85)
      .add(follow);

    // The market: canopies shift one module, people walk in two frames.
    $('[data-sway]').forEach(function (c, i) {
      gsap.to(c, { xPercent: 1.33, duration: 0.01, repeat: -1, yoyo: true, repeatDelay: 1.5 + i * 0.45, delay: 2.5 + i * 0.5 });
    });
    gsap.to($('[data-legs]'), { xPercent: -50, duration: 0.01, repeat: -1, yoyo: true, repeatDelay: 0.3 });
    $('[data-walk]').forEach(function (w, i) {
      var right = w.dataset.walk === 'r', from = right ? '-6%' : '103%', to = right ? '103%' : '-6%';
      gsap.fromTo(w, { left: from }, { left: to, duration: +w.dataset.dur, ease: 'steps(260)', repeat: -1 }).progress(0.12 + i * 0.06);
    });
    gsap.to(till.firstElementChild, { y: -6, duration: 3, ease: 'sine.inOut', repeat: -1, yoyo: true });
    gsap.to(phone.lastElementChild, { y: -10, duration: 2.4, ease: 'sine.inOut', repeat: -1, yoyo: true });
    gsap.to($('[data-spin]'), { rotation: 360, transformOrigin: '50% 50%', duration: 0.9, ease: 'none', repeat: -1 });

    // Till and phone drift towards the pointer.
    function follow() {
      if (!window.matchMedia('(hover: hover)').matches) return;
      var tx = gsap.quickTo(till, 'x', { duration: 0.9, ease: 'power3' }), px = gsap.quickTo(phone, 'x', { duration: 0.7, ease: 'power3' });
      var py = gsap.quickTo(phone, 'y', { duration: 0.7, ease: 'power3' });
      var move = function (e) {
        var b = hero.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5;
        tx(x * 14); px(x * 34); py(y * 22);
      };
      hero.addEventListener('pointermove', move);
      ios.push({ disconnect: function () { hero.removeEventListener('pointermove', move); } });
    }

    // One payment, over and over: wait, send, check, paid.
    var qr = one('[data-qr]'), scan = one('[data-qrbox] [data-scan]'), chip = one('[data-chip]'), big = one('[data-bigcheck]');
    var pill = function (k) { return one('[data-pill="' + k + '"]'); }, ph = function (k) { return one('[data-ph="' + k + '"]'); };
    var fly = function (axis) {
      var a = chip.parentNode.getBoundingClientRect(), b = qr.getBoundingClientRect();
      return axis === 'x' ? b.left + b.width / 2 - (a.left + a.width / 2) : b.top + b.height / 2 - (a.top + 88);
    };
    var demo = gsap.timeline({ repeat: -1, delay: 4.2, defaults: { duration: 0.35, immediateRender: false } });
    demo
      .to([big, pill('paid'), ph('paid')], { autoAlpha: 0, duration: 0.25 })
      .set($('[data-draw]'), { strokeDashoffset: 1 })
      .to(qr, { opacity: 1 }, '<')
      .fromTo(pill('wait'), { autoAlpha: 0, scale: 0.7 }, { autoAlpha: 1, scale: 1, ease: 'back.out(2)' }, '<')
      .fromTo(ph('wait'), { autoAlpha: 0 }, { autoAlpha: 1 }, '<')
      .fromTo(scan, { autoAlpha: 1, top: 8 }, { top: 190, duration: 0.9, ease: 'sine.inOut', repeat: 2, yoyo: true })
      .to(scan, { autoAlpha: 0, duration: 0.2 })
      .to(ph('wait').querySelector('[data-phi]'), { scale: 0.8, duration: 0.12, repeat: 1, yoyo: true })
      .fromTo(chip, { autoAlpha: 0, scale: 0.3, x: 0, y: 0 }, { autoAlpha: 1, scale: 1, ease: 'back.out(2)' })
      .to(chip, { x: function () { return fly('x'); }, duration: 0.8, ease: 'power1.inOut' }, 'go')
      .to(chip, { keyframes: [{ y: -90, duration: 0.36, ease: 'power2.out' }, { y: function () { return fly('y'); }, duration: 0.44, ease: 'power2.in' }] }, 'go');
    $('[data-trail]').forEach(function (t, i) {
      var d = 0.06 * (i + 1);
      demo.set(t, { autoAlpha: 0.9 - i * 0.12, scale: 1 - i * 0.1 }, 'go+=' + d)
        .fromTo(t, { x: 0 }, { x: function () { return fly('x'); }, duration: 0.8, ease: 'power1.inOut' }, 'go+=' + d)
        .fromTo(t, { y: 0 }, { keyframes: [{ y: -90, duration: 0.36, ease: 'power2.out' }, { y: function () { return fly('y'); }, duration: 0.44, ease: 'power2.in' }] }, 'go+=' + d)
        .set(t, { autoAlpha: 0 }, 'go+=' + (d + 0.8));
    });
    demo
      .to(chip, { scale: 0, autoAlpha: 0, duration: 0.18 }, 'go+=0.8')
      .fromTo(till, { scale: 1 }, { scale: 0.985, duration: 0.09, repeat: 1, yoyo: true }, 'go+=0.8')
      .to([pill('wait'), ph('wait')], { autoAlpha: 0, duration: 0.2 }, 'go+=0.85')
      .to(qr, { opacity: 0.4 }, '<')
      .fromTo(pill('check'), { autoAlpha: 0, scale: 0.7 }, { autoAlpha: 1, scale: 1, ease: 'back.out(2)' }, '<')
      .fromTo(ph('check'), { autoAlpha: 1, clipPath: 'inset(100% 0% 0% 0%)' }, { clipPath: 'inset(0% 0% 0% 0%)', ease: 'power3.out' }, '<')
      .addLabel('ok', '+=1.5')
      .to(pill('check'), { autoAlpha: 0, duration: 0.15 }, 'ok')
      .fromTo(ph('paid'), { autoAlpha: 1, clipPath: 'circle(0% at 50% 34%)' }, { clipPath: 'circle(130% at 50% 34%)', duration: 0.6, ease: 'power2.out' }, 'ok')
      .set(ph('check'), { autoAlpha: 0 })
      .to(qr, { opacity: 0.16 }, 'ok')
      .fromTo(big, { autoAlpha: 1, scale: 0 }, { scale: 1, duration: 0.6, ease: 'back.out(2.2)' }, 'ok')
      .fromTo(one('[data-ring]'), { autoAlpha: 1, scale: 1 }, { scale: 2.3, autoAlpha: 0, duration: 0.9, ease: 'power2.out' }, 'ok+=0.15')
      .to($('[data-draw]'), { strokeDashoffset: 0, duration: 0.45, ease: 'power2.out' }, 'ok+=0.25')
      .fromTo(pill('paid'), { autoAlpha: 0, scale: 0.6 }, { autoAlpha: 1, scale: 1, ease: 'back.out(2.4)' }, 'ok+=0.1')
      .to({}, { duration: 3.4 });
    ios.push(whileSeen(hero, demo));

    if (window.ScrollTrigger) {
      [one('[data-art]').parentNode, hero.querySelector('svg[viewBox="0 0 400 225"]').parentNode].forEach(function (layer) {
        gsap.to(layer, { y: 70, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
      });
    }

    // Headings and lists.
    $('[data-rv]').forEach(function (h) {
      var t = gsap.from(h, { y: 44, autoAlpha: 0, duration: 1, ease: 'expo.out', paused: true });
      ios.push(when(h, function () { t.play(); }));
    });
    [['need-h', 'li'], ['faq-h', 'details']].forEach(function (p) {
      var sec = root.querySelector('#' + p[0]).parentNode;
      var t = gsap.from(sec.querySelectorAll(p[1]), { y: 26, autoAlpha: 0, duration: 0.7, ease: 'power3.out', stagger: 0.09, paused: true });
      ios.push(when(sec, function () { t.play(); }));
    });

    // One sale, told across the four cards.
    var how = root.querySelector('#how'), cards = gsap.utils.toArray('[data-card]', how);
    var h = function (s) { return how.querySelectorAll(s); };
    var arrive = gsap.from(cards, { y: 60, autoAlpha: 0, duration: 0.9, ease: 'expo.out', stagger: 0.1, paused: true });
    var lift = function (i) { return cards[i].firstElementChild.firstElementChild; };
    var story = gsap.timeline({ repeat: -1, repeatDelay: 1.2, paused: true, defaults: { immediateRender: false } })
      .fromTo(h('[data-story]'), { scaleX: 0 }, { scaleX: 1, duration: 8, ease: 'none' }, 0)
      .fromTo(h('[data-type]'), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 -10% 0 0)', duration: 0.9, ease: 'steps(4)' }, 0.1)
      .to(h('[data-press]'), { scale: 0.94, duration: 0.14, repeat: 1, yoyo: true }, 1.4)
      .fromTo(h('[data-scan]'), { autoAlpha: 1, top: '0%' }, { top: '97%', duration: 0.85, ease: 'sine.inOut', repeat: 1, yoyo: true }, 2)
      .to(h('[data-scan]'), { autoAlpha: 0, duration: 0.2 }, 3.7)
      .fromTo(h('[data-tick]'), { scale: 0 }, { scale: 1, duration: 0.4, ease: 'back.out(3)', stagger: 0.3 }, 4)
      .fromTo(h('[data-peek]'), { yPercent: 74 }, { yPercent: 0, duration: 1.2, ease: 'steps(24)' }, 6);
    [0, 2, 4, 6].forEach(function (t, i) {
      if (i < 3) story.to(lift(i), { y: -8, duration: 0.35, ease: 'power2.out' }, t).to(lift(i), { y: 0, duration: 0.35 }, t + 1.8);
    });
    ios.push(when(how, function () { arrive.play().then(function () { ios.push(whileSeen(how, story)); }); }, 0.2));

    // Close isn't paid.
    var wrong = root.querySelector('#wrong'), w = function (s) { return wrong.querySelectorAll(s); };
    var sent = w('[data-sent]')[0], goal = '3.999999', mix = { p: 0 };
    var bad = gsap.timeline({ paused: true })
      .to(mix, {
        p: 1, duration: 1.3, ease: 'none',
        onUpdate: function () {
          sent.textContent = goal.split('').map(function (c, i) {
            return c === '.' || i < mix.p * (goal.length + 1) ? c : String(Math.floor(Math.random() * 10));
          }).join('');
        },
        onComplete: function () { sent.textContent = goal; }
      }, 0)
      .from(w('[data-nudge]'), { scale: 4, autoAlpha: 0, rotation: -18, duration: 0.55, ease: 'power4.in' }, 1)
      .to(w('dl'), { x: 5, duration: 0.05, repeat: 5, yoyo: true, clearProps: 'x' }, 1.55)
      .from(w('[data-bad]'), { x: 60, autoAlpha: 0, duration: 0.6, ease: 'power3.out', stagger: 0.42 }, 0.5)
      .from(w('[data-bad] svg'), { scale: 0, rotation: -90, transformOrigin: '50% 50%', duration: 0.5, ease: 'back.out(3)', stagger: 0.21 }, 0.7)
      .from(w('[data-good]'), { clipPath: 'inset(0 100% 0 0)', duration: 0.7, ease: 'power4.inOut' }, 2.5)
      .from(w('[data-good] > span:not([data-conf])'), { scale: 0, duration: 0.6, ease: 'back.out(3)' }, 3)
      .add('burst', 3.1);
    w('[data-conf]').forEach(function (c, i) {
      var a = gsap.utils.random(-1.25, 0.5), d = gsap.utils.random(70, 260);
      bad.fromTo(c, { autoAlpha: 1, x: 0, y: 0, scale: 1 }, { x: Math.cos(a) * d, duration: 1.1, ease: 'power2.out', immediateRender: false }, 'burst')
        .to(c, { y: Math.sin(a) * d * 0.8 - 20, duration: 0.45, ease: 'power2.out' }, 'burst')
        .to(c, { y: '+=120', autoAlpha: 0, duration: 0.65, ease: 'power2.in' }, 'burst+=0.45');
    });
    ios.push(when(wrong, function () { bad.play(); }, 0.25));
    var jolt = gsap.to(w('[data-nudge]'), { keyframes: { y: [0, -10, 0, -4, 0], rotation: [0, -5, 4, -2, 0] }, duration: 0.8, repeat: -1, repeatDelay: 4, delay: 6 });
    ios.push(whileSeen(wrong, jolt));

    // The receipt prints while the day adds up.
    var rec = root.querySelector('#receipts'), rq = function (s) { return rec.querySelectorAll(s); };
    var total = rq('[data-total]')[0], count = rq('[data-count]')[0], sum = { v: 0 };
    var rows = gsap.utils.toArray(rq('[data-row]')).sort(function (a, b) { return a.dataset.row - b.dataset.row; });
    var day = gsap.timeline({ repeat: -1, repeatDelay: 5, paused: true, defaults: { immediateRender: false } })
      .call(function () { sum.v = 0; total.textContent = '0.00'; count.textContent = '0 sales'; }, null, 0)
      .fromTo(rq('[data-print]'), { yPercent: -101, y: 0, rotation: 0, autoAlpha: 1 }, { yPercent: 0, duration: 3, ease: 'steps(60)' }, 0)
      .fromTo(rq('[data-led]'), { opacity: 1 }, { opacity: 0.2, duration: 0.15, repeat: 19, yoyo: true, ease: 'steps(1)' }, 0)
      .set(rows, { height: 0, autoAlpha: 0 }, 0)
      .set(rq('[data-bar]'), { scaleY: 0 }, 0);
    var running = 0;
    rows.forEach(function (row, i) {
      var at = 0.5 + i * 0.55; running += +row.dataset.amt;
      day.to(row, { height: 45, autoAlpha: 1, duration: 0.4, ease: 'power3.out' }, at)
        .fromTo(row, { backgroundColor: '#D9F3E8' }, { backgroundColor: '#FFFFFF', duration: 0.9 }, at + 0.1)
        .fromTo(row.querySelector('[data-rk]'), { scale: 0 }, { scale: 1, duration: 0.45, ease: 'back.out(3)' }, at + 0.12)
        .to(rq('[data-bar]')[i], { scaleY: 1, duration: 0.6, ease: 'elastic.out(1,0.6)' }, at + 0.1)
        .to(sum, { v: running, duration: 0.4, ease: 'power2.out', onUpdate: function () { total.textContent = (sum.v / 100).toFixed(2); count.textContent = (i + 1) + (i ? ' sales' : ' sale'); } }, at + 0.1);
    });
    day.fromTo(total.parentNode, { scale: 1 }, { scale: 1.06, transformOrigin: '0% 50%', duration: 0.18, repeat: 1, yoyo: true });
    ios.push(when(rec, function () { ios.push(whileSeen(rec, day)); }, 0.25));

    $('a[data-p], a[data-q]').forEach(function (b) {
      b.addEventListener('mouseenter', function () { gsap.to(b, { y: -3, scale: 1.02, duration: 0.25, ease: 'power3.out' }); });
      b.addEventListener('mouseleave', function () { gsap.to(b, { y: 0, scale: 1, duration: 0.4, ease: 'elastic.out(1,0.5)' }); });
    });
    return function () { ios.forEach(function (o) { o && o.disconnect(); }); };
  }

  // -------------------------------------------------------------------- app
  function app(root) {
    var q = function (s) { return root.querySelectorAll(s); };
    var tl = gsap.timeline({ defaults: { ease: 'power3.out', duration: 0.5 } })
      .from(q('nav a'), { x: -12, autoAlpha: 0, stagger: 0.04 }, 0)
      .from(q('main header > *'), { y: -8, autoAlpha: 0, stagger: 0.05 }, 0.1)
      .from(q('main section, main header + div > div > div, main header + div > div > section'), { y: 18, autoAlpha: 0, stagger: 0.06, clearProps: 'transform' }, 0.15);
    if (q('[data-seg]').length) tl.from(q('[data-seg]'), { scaleX: 0, transformOrigin: '0% 50%', stagger: 0.08 }, 0.45);
    if (q('[data-bar]').length) tl.from(q('[data-bar]'), { scaleY: 0, transformOrigin: '50% 100%', stagger: 0.06, duration: 0.8, ease: 'elastic.out(1,0.7)' }, 0.4);
    if (q('tbody tr').length) tl.from(q('tbody tr'), { autoAlpha: 0, x: -8, stagger: 0.03, duration: 0.35, clearProps: 'transform' }, 0.5);
    q('[data-num]').forEach(function (n) {
      var end = parseFloat(n.textContent), o = { v: 0 };
      tl.to(o, { v: end, duration: 1.1, onUpdate: function () { n.textContent = o.v.toFixed(2); } }, 0.3);
    });
  }

  // ------------------------------------------------------------------- paid
  function paid(root) {
    var p = root.querySelectorAll('[role=status] > *');
    gsap.timeline({ defaults: { ease: 'expo.out', duration: 0.9 } })
      .from(root, { clipPath: 'circle(0% at 30% 50%)', duration: 0.8, ease: 'power3.inOut', clearProps: 'clipPath' }, 0)
      .from(root.querySelector(':scope > svg'), { x: 260, rotation: 14, duration: 1.4 }, 0.2)
      .from(p, { y: 60, autoAlpha: 0, stagger: 0.08 }, 0.35)
      .from(p[0].querySelector('svg'), { scale: 0, rotation: -120, transformOrigin: '50% 50%', ease: 'back.out(2.4)' }, 0.45)
      .from(root.lastElementChild.children, { y: 30, autoAlpha: 0, stagger: 0.08 }, 0.8);
  }

  var KINDS = { landing: landing, app: app, paid: paid }, live = new Map();
  function scan() {
    live.forEach(function (stop, el) { if (!el.isConnected) { stop(); live.delete(el); } });
    document.querySelectorAll('[data-motion]').forEach(function (el) {
      // Skip the raw template. The canvas copies it, styles included, before rendering.
      if (live.has(el) || el.closest('x-dc')) return;
      var stop = null, ctx;
      live.set(el, function () { if (ctx) ctx.revert(); if (stop) stop(); });
      try {
        ctx = gsap.context(function () { stop = KINDS[el.dataset.motion](el) || null; }, el);
      } catch (error) {
        // Never leave content hidden because an animation failed.
        gsap.globalTimeline.getChildren().forEach(function (t) { t.revert(); });
        console.warn('CounterPay motion stopped', error);
      }
    });
  }
  function boot() { scan(); new MutationObserver(scan).observe(document.body, { childList: true, subtree: true }); }
  document.body ? boot() : document.addEventListener('DOMContentLoaded', boot);
})();

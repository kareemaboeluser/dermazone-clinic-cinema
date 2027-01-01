/* ديرما زون · إيقاع السينما — GSAP 3 + ScrollTrigger + Lenis
   675vh من التمرير · 9.5 ثانية محسوسة · 7 لقطات · 24 حدثًا */
(function () {
  'use strict';

  var PACE = 1.4;      /* ثانية لكل 100vh — نفس معامل بطاقة المرجع */
  var TOTAL = 675;     /* طول التمرير المخطط بالـ vh */
  var root = document.documentElement;

  /* ---------- vh حقيقي بالبكسل (شريط عنوان الموبايل يغيّر 100vh) ---------- */
  function setVH() {
    root.style.setProperty('--vh', (window.innerHeight / 100) + 'px');
  }
  setVH();

  /* ---------- مواعيد النهارده من الجدول المنشور، محسوبة بتوقيت القاهرة ---------- */
  (function today() {
    var els = document.querySelectorAll('[data-today]');
    if (!els.length) return;
    var sched = 'السبت إلى الخميس 6 ص – 9 م';
    var line = sched;
    try {
      var p = {};
      new Intl.DateTimeFormat('en-GB', {
        timeZone: 'Africa/Cairo', weekday: 'short', hour: '2-digit', minute: '2-digit', hour12: false
      }).formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
      var h = parseInt(p.hour, 10) % 24;
      var mins = h * 60 + parseInt(p.minute, 10);
      var status;
      if (p.weekday === 'Fri') status = 'مقفول النهارده، الجمعة إجازة';
      else if (mins >= 360 && mins < 1260) status = 'مفتوح دلوقتي لحد 9 م';
      else if (mins < 360) status = 'مقفول دلوقتي، بيفتح 6 ص';
      else status = 'مقفول دلوقتي، بيفتح بكره 6 ص';
      line = status + ' · ' + sched;
    } catch (e) { /* لو المتصفح مايعرفش التوقيت، يفضل الجدول المنشور */ }
    for (var i = 0; i < els.length; i++) els[i].textContent = line;
  })();

  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !window.gsap || !window.ScrollTrigger || !window.Lenis) return;

  root.classList.add('js-ok');
  setVH();

  gsap.registerPlugin(ScrollTrigger);
  ScrollTrigger.config({ ignoreMobileResize: true });

  var q = function (s) { return document.querySelector(s); };
  var S = {
    1: q('#s1'), 2: q('#s2'), 3: q('#s3'), 4: q('#s4'), 5: q('#s5'), 6: q('#s6'), 7: q('#s7')
  };

  /* ---------- سجل القياس: كل حدث وموضعه بالـ vh ---------- */
  var EVENTS = [];   /* {shot,label,at} */
  var BOUNDS = [];   /* {shot,from,to,cut} */
  var TW = 0;        /* عدد الحركات الفعلية */

  var tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: '#spacer',
      start: 'top top',
      end: 'bottom bottom',
      scrub: true,
      invalidateOnRefresh: true
    }
  });

  function ev(shot, label, at, secs) { EVENTS.push({ shot: shot, label: label, at: at, secs: secs || null }); }
  function to(at, dur, targets, vars) {
    TW++;
    return tl.to(targets, Object.assign({}, vars, { duration: dur }), at);
  }
  function cut(at, dur, targets, vars) {   /* حركة انتقال، لا تُحسب حدثًا داخل اللقطة */
    return tl.to(targets, Object.assign({}, vars, { duration: dur }), at);
  }
  function at(at, targets, vars) { return tl.set(targets, vars, at); }

  /* ---------- الانتقالات: التداخل والسرعة والحمل والتخفيف ---------- */
  var PACE = 1.4;
  var SEAMS = [];
  var SHOTB = { 1:[0,100], 2:[100,180], 3:[180,240], 4:[240,460], 5:[460,530], 6:[530,575], 7:[575,675] };

  /* ---------- الكاميرا: كل لقطة كاميرا، لا لوحة ----------
     ثلاث آليات، كلها فوق اللي موجود، ولا واحدة منها بتغيّر طول لقطة
     ولا عدد أحداث ولا كثافة:
       عمق    — كتل اللقطة بتتحرك بمعدلات مختلفة، من 0.02 لـ0.69، خط مستقيم
       كاميرا — الكادر نفسه بيكبر 3% على طول اللقطة
       الطبقات بتستقر في موضعها المرسوم مع نهاية اللقطة، فمافيش كتلة تصطدم
       بالبانر الثابت، والتكوين اللي رسمه الستوري بورد بيبقى مضبوط عند الحد. */
  var DEPTH = [0.02, 0.35, 0.69];
  var CAM = { scale: 0.03, depth: 0.14 };
  var CAMLOG = [];
  var NOLAYER = { 1: ['.s1-band'] };   /* بتدير yPercent بنفسها */
  /* كومة نص واحد ما تتفتحش طبقات: لو سطور العنوان أخدت معدلات مختلفة،
     المسافة بين السطر واللي تحته بتقفل وده انهيار تايبوغرافي */
  var NOSTACK = { 1: ['.s1-top'] };
  /* لقطة مفيهاش غير كتلة نص واحدة: العمق بييجي من زووم جوه الصورة */
  var ZOOM = { 1: ['.s1-band img', 0.02] };

  function camLayers(n) {
    var frame = S[n].querySelector('.frame'), skip = NOLAYER[n] || [], direct = [];
    Array.prototype.forEach.call(frame.children, function (el) {
      for (var i = 0; i < skip.length; i++) if (el.matches(skip[i])) return;
      var r = el.getBoundingClientRect();
      if (r.width < 8 || r.height < 8) return;
      direct.push(el);
    });
    if (direct.length >= 3 || !direct.length) return direct;
    var nos = NOSTACK[n] || [];
    for (var j = 0; j < direct.length; j++) {
      for (var m2 = 0; m2 < nos.length; m2++) if (direct[j].matches(nos[m2])) return direct;
    }
    /* أقل من ثلاث كتل ظاهرة: بنفتح أكبر مجموعة مستوى واحد، عشان اللقطة
       ما تفضلش لوحة واحدة */
    var big = direct.slice().sort(function (a, b) {
      var ra = a.getBoundingClientRect(), rb = b.getBoundingClientRect();
      return rb.width * rb.height - ra.width * ra.height;
    })[0];
    var kids = Array.prototype.filter.call(big.children, function (c) {
      var r = c.getBoundingClientRect();
      return r.width >= 8 && r.height >= 8;
    });
    if (kids.length < 2) return direct;
    var out = [];
    direct.forEach(function (el) { if (el !== big) out.push(el); });
    return out.concat(kids);
  }

  function camera(n) {
    var b = null;
    BOUNDS.forEach(function (x) { if (x.shot === n) b = x; });
    if (!b) return;
    var len = b.to - b.from, frame = S[n].querySelector('.frame');
    if (!frame || len <= 0) return;
    var frames = Math.max(1, Math.round(len * PACE / 100 * 60));
    var measured = camLayers(n).map(function (el) {
      var r = el.getBoundingClientRect();
      return { el: el, area: Math.max(1, r.width * r.height), h: Math.max(1, r.height) };
    }).sort(function (a, c) { return c.area - a.area; });

    var layers = Math.min(measured.length, DEPTH.length), used = [];
    if (layers >= 2) {
      var fastest = DEPTH[DEPTH.length - 1], slowest = DEPTH[0];
      var dfMax = (fastest - slowest) / (layers - 1);
      var budget = CAM.depth * window.innerHeight;
      var cap = 0.5 * frames * fastest / dfMax;
      var T = layers >= 3 ? Math.min(budget, cap) : budget;
      for (var k = 0; k < layers; k++) {
        var f = slowest + dfMax * k;
        var halfPx = (f / fastest) * T / 2;
        var m = measured[k];
        var pct = halfPx / m.h * 100;
        tl.fromTo(m.el, { yPercent: +pct.toFixed(3) }, { yPercent: 0, duration: len, ease: 'none' }, b.from);
        used.push({ rate: +f.toFixed(2), px: +(halfPx * 2).toFixed(1) });
      }
    }
    var zoom = ZOOM[n];
    if (zoom && layers < 2 && frame.querySelector(zoom[0])) {
      tl.fromTo(frame.querySelector(zoom[0]), { scale: 1 + zoom[1] },
        { scale: 1, duration: len, ease: 'none' }, b.from);
    }
    tl.fromTo(frame, { scale: 1 }, { scale: 1 + CAM.scale, duration: len, ease: 'none' }, b.from);

    var fastestPx = used.length ? used[used.length - 1].px : 0;
    var slowestPx = used.length ? used[0].px : 0;
    CAMLOG.push({
      shot: n, len: len, frames: frames, layers: used.length,
      rates: used.map(function (u) { return u.rate; }),
      fastestPx: fastestPx, slowestPx: slowestPx,
      adjacentPxPerFrame: +((used.length > 1 ? (fastestPx - used[used.length - 2].px) / frames : 0)).toFixed(3),
      zoom: (zoom && layers < 2) ? zoom[1] : 0,
      scaleDelta: CAM.scale,
      scalePxPerFrame: +((CAM.scale * 100) / frames).toFixed(3),
      minPxPerFrame: +((slowestPx / frames)).toFixed(3)
    });
  }

  function seam(a, b, atV, o) {
    o = o || {};
    var ms = o.ms || 440;
    var w = ms / 1000 / PACE * 100;
    var tail = o.tail !== undefined ? o.tail : 0.5;
    var A = S[a], B = S[b];
    var ws = Math.max(SHOTB[a][0] + 0.2, atV - w * (1 - tail));
    var we = Math.min(SHOTB[b][1] - 0.2, atV + w * tail);
    w = we - ws;
    var travel = (o.travel !== undefined ? o.travel : 0.14) * window.innerHeight;
    var fa = A.querySelector('.frame'), fb = B.querySelector('.frame');
    var stream = o.ease === 'stream';
    var mode = o.mode || 'through';
    var mech = ['overlap', 'velocity'];
    var carried = 0;

    if (mode === 'mc') {
      /* قطع تطابق: التبديل فوري كما يطلب الستوري بورد، لكن الكادرين يتحركان
         بالسرعة نفسها، فالقطع يقع داخل حركة لا بين سكونين */
      tl.set(B, { autoAlpha: 1 }, atV);
      tl.set(A, { autoAlpha: 0 }, atV);
    } else if (mode === 'dissolve') {
      gsap.set(B, { opacity: 0 });
      tl.set(B, { visibility: 'visible' }, ws);
      tl.to(B, { opacity: 1, duration: w * 0.62, ease: 'power2.inOut' }, ws);
      tl.to(A, { opacity: 0, duration: w * 0.62, ease: 'power2.inOut' }, ws + w * 0.38);
    } else {
      gsap.set(B, { opacity: 0 });
      tl.set(B, { visibility: 'visible' }, ws);
      tl.to(A, { opacity: 0, duration: w * 0.85, ease: 'power2.in' }, ws);
      tl.to(B, { opacity: 1, duration: w * 0.85, ease: 'power2.out' }, ws + w * 0.15);
    }
    tl.set(A, { autoAlpha: 0 }, we + 0.01);

    var ts = Math.max(SHOTB[a][0] + 0.2, atV - w * 0.5);
    var te = Math.min(SHOTB[b][1] - 0.2, atV + w * 0.5);
    var tw = te - ts;
    /* fromTo مش set + to: كل حد بيخزّن قيمته الابتدائية بنفسه، فحد تالي
       ميقدرش يمسح حركة الحد اللي قبله على نفس الكادر */
    if (fa) { tl.fromTo(fa, { y: 0 }, { y: -travel, duration: tw, ease: stream ? 'none' : 'power2.out' }, ts); }
    if (fb) { tl.fromTo(fb, { y: travel }, { y: 0, duration: tw, ease: stream ? 'none' : 'power2.in' }, ts); }
    if (!stream) mech.push('easing');

    if (o.carry) {
      var src = A.querySelector(o.carry);
      if (src) {
        var clone = src.cloneNode(true);
        Array.prototype.forEach.call(clone.querySelectorAll('[id]'), function (n) { n.removeAttribute('id'); });
        clone.removeAttribute('id');
        clone.style.cssText += ';position:fixed;margin:0;inset:auto;z-index:40;pointer-events:none;';
        document.body.appendChild(clone);
        gsap.set(clone, { autoAlpha: 0 });
        var cfade = o.carryFade !== undefined ? o.carryFade : 0.4;
        tl.call(function () {
          var r = src.getBoundingClientRect();
          gsap.set(clone, { top: r.top, left: r.left, width: r.width, height: r.height, autoAlpha: 1 });
          gsap.set(src, { autoAlpha: 0 });
        }, null, ws);
        tl.to(clone, { y: -travel * 0.5, duration: w, ease: stream ? 'none' : 'power2.out' }, ws);
        tl.to(clone, { autoAlpha: 0, duration: w * cfade, ease: 'power1.in' }, we - w * cfade);
        carried = 1; mech.push('carry');
      }
    }
    SEAMS.push({ between: a + '→' + b, at: atV, mode: mode, ms: Math.round(w * PACE * 10),
      travelPx: Math.round(travel), ease: stream ? 'stream' : 'soft', carried: carried,
      mechanisms: mech, winStart: +ws.toFixed(2), winEnd: +we.toFixed(2) });
  }

  /* ---------- الحالة الابتدائية ---------- */
  gsap.set([S[2], S[3], S[4], S[5], S[6], S[7]], { autoAlpha: 0 });
  gsap.set(S[1], { autoAlpha: 1 });

  /* اللقطة 1 — لو المحرك اتأخر عن أول رسم، الواجهة اللي المستخدم شافها بتفضل
     زي ما هي، والافتتاح بيتشال. الافتتاح بيفضل للتحميل السريع بس. */
  var s1Top = q('.s1-top'), s1Band = q('.s1-band'), l1 = q('.s1-h .l1'), l2 = q('.s1-h .l2');
  var bootLate = !!window.__painted || (window.performance && performance.now() > 800);
  if (!bootLate) {
    gsap.set(s1Top, { opacity: 0 });
    gsap.set([l1, l2], { yPercent: 110 });
    gsap.set(s1Band, { yPercent: 100 });
  }

  /* اللقطة 2 */
  var s2Lines = gsap.utils.toArray('.s2-lines li');
  gsap.set(s2Lines, { y: 40, opacity: 0.4 });

  /* اللقطة 3 */
  var spine = q('.spine'), s3Name = q('.s3-name'), s3Block = q('.s3-block');
  gsap.set(spine, { scaleY: 0 });
  gsap.set(s3Name, { y: function () { return window.innerHeight * 0.55; } });
  gsap.set(s3Block, { opacity: 0, y: function () { return window.innerHeight * 0.04; } });

  /* اللقطة 4 */
  var s4Card = q('.s4-card'), s4Portrait = q('.s4-portrait img'), s4Name = q('.s4-name'),
      s4Facts = q('.s4-facts'), s4Cred = q('.s4-cred');
  gsap.set(s4Card, { opacity: 0 });
  gsap.set(s4Portrait, { scale: 1.04 });
  gsap.set(s4Name, { opacity: 0, y: 14 });
  gsap.set(s4Facts, { opacity: 0, y: 18 });
  gsap.set(s4Cred, { opacity: 0, y: 14 });

  /* اللقطة 5 */
  var r1 = q('.s5-row.r1'), r2 = q('.s5-row.r2'), r3 = q('.s5-row.r3'),
      s5Src = q('.s5-src');
  gsap.set([r1.querySelector('.s5-v'), r1.querySelector('.s5-l')], { opacity: 0, y: 12 });
  gsap.set([r2.querySelector('.s5-shut'), r3.querySelector('.s5-shut')], { scaleX: 1 });
  gsap.set(r1.querySelector('.s5-shut'), { scaleX: 0 });
  gsap.set(s5Src, { opacity: 0 });

  /* اللقطة 6 */
  var s6Q = q('.s6-q'), s6Attr = q('.s6-attr');
  gsap.set(s6Q, { opacity: 0 });
  gsap.set(s6Attr, { opacity: 0 });

  /* اللقطة 7 */
  var door = q('.door');
  gsap.set(door, { y: 6 });

  /* ================= بناء الشريط الزمني ================= */

  /* --- 1 · الواجهة · 0–100vh · بلا قطع · 4 أحداث --- */
  BOUNDS.push({ shot: 1, from: 0, to: 100, cut: 'none' });
  ev(1, 'انطفاء الكادر 240ms', 0, 0.24);
  ev(1, 'السطر الأول يصعد من القناع', 34, 0.48);
  ev(1, 'السطر الثاني +80ms', 39.7, 0.56);
  ev(1, 'الباند يصعد لـ32%', 40, 0.70);
  /* الافتتاح بالزمن عند التحميل: عند 0vh الصفحة لازم تكون مفتوحة، لا سوداء */
  if (!bootLate) {
    var intro = gsap.timeline({ delay: 0.2 });
    intro.to(s1Top, { opacity: 1, duration: 0.24, ease: 'none' }, 0)
      .to(l1, { yPercent: 0, duration: 0.34, ease: 'power2.out' }, 0.48)
      .to(l2, { yPercent: 0, duration: 0.34, ease: 'power2.out' }, 0.56)
      .to(s1Band, { yPercent: 0, duration: 0.7, ease: 'power2.out' }, 0.70);
  }
  /* ومع التمرير: يصعد 40px أخرى ويكبر 6% */
  to(40, 60, s1Band, { y: -40, scale: 1.06 });

  /* --- 2 · اللي بتحسّه · 100–180vh · HC · 4 أحداث --- */
  seam(1, 2, 100, { ms: 440, mode: 'through', travel: 0.45, tail: 0.7 });
  BOUNDS.push({ shot: 2, from: 100, to: 180, cut: 'hc' });
  var s2At = [104, 120, 136, 152];
  for (var i = 0; i < s2Lines.length; i++) {
    ev(2, 'سطر ' + (i + 1), s2At[i]);
    to(s2At[i], 14, s2Lines[i], { y: 0, opacity: 1 });
  }
  /* CA: كتلة اللقطة 2 تصعد وتخرج من أعلى، وأول سطر في اللقطة 3 يدخل من أسفل بنفس السرعة والاتجاه */
  cut(166, 14, [q('.s2-lines'), q('.s2-kicker')], { y: function () { return -window.innerHeight * 0.55; } });

  /* --- 3 · بنسميه · 180–240vh · CA · 3 أحداث --- */
  at(160, S[3], { autoAlpha: 1 });
  BOUNDS.push({ shot: 3, from: 180, to: 240, cut: 'ca' });
  ev(3, 'أول سطر يدخل من أسفل (CA)', 180);
  to(166, 14, s3Name, { y: 0 });
  at(180.8, S[2], { autoAlpha: 0 });
  ev(3, 'الخط الرأسي 1px ينمو', 180);
  to(180, 60, spine, { scaleY: 1 });
  ev(3, 'الكتلة: التسمية والسبب والخطوة', 196);
  to(196, 16, s3Block, { opacity: 1, y: 0 });

  /* --- 4 · الدكتور · 240–460vh · DS · 5 أحداث --- */
  seam(3, 4, 240, { ms: 600, mode: 'dissolve', travel: 0.46, tail: 0.5 });
  BOUNDS.push({ shot: 4, from: 240, to: 460, cut: 'ds' });
  ev(4, 'تلاشٍ 600ms والأرض تنقلب للدافئ', 240);
  to(240, 43, s4Card, { opacity: 1 });
  cut(240, 43, S[3], { opacity: 0 });
  ev(4, 'البورتريه 1.04 ← 1.0', 240);
  to(240, 220, s4Portrait, { scale: 1.0 });
  ev(4, 'الاسم عند 30%', 306);
  to(306, 14, s4Name, { opacity: 1, y: 0 });
  ev(4, 'كتلة الحقائق عند 55%', 361);
  to(361, 14, s4Facts, { opacity: 1, y: 0 });
  ev(4, 'الشهادات عند 80%', 416);
  to(416, 14, s4Cred, { opacity: 1, y: 0 });

  /* --- 5 · الأرقام · 460–530vh · MC · 4 أحداث --- */
  seam(4, 5, 460, { ms: 360, mode: 'mc', travel: 0.30, ease: 'stream' });
  at(283.5, S[3], { autoAlpha: 0 });
  BOUNDS.push({ shot: 5, from: 460, to: 530, cut: 'mc' });
  ev(5, 'الرقم يحل مكان الاسم (MC)', 460);
  to(460, 14, [r1.querySelector('.s5-v'), r1.querySelector('.s5-l')], { opacity: 1, y: 0 });
  ev(5, 'الرقم الثاني، قناع', 468);
  to(468, 8, r2.querySelector('.s5-shut'), { scaleX: 0 });
  ev(5, 'الرقم الثالث، قناع', 476);
  to(476, 8, r3.querySelector('.s5-shut'), { scaleX: 0 });
  ev(5, 'سطر المصدر', 492);
  to(492, 10, s5Src, { opacity: 1 });

  /* --- 6 · الكلام اللي بعدها · 530–575vh · HC · حدثان --- */
  seam(5, 6, 530, { ms: 440, mode: 'through', travel: 0.50, tail: 0.6 });
  BOUNDS.push({ shot: 6, from: 530, to: 575, cut: 'hc' });
  ev(6, 'الجملة كاملة في كادر فارغ', 530);
  to(530, 6, s6Q, { opacity: 1 });
  ev(6, 'الاسم والتاريخ عند 60%', 557);
  to(557, 6, s6Attr, { opacity: 1 });

  /* --- 7 · الباب · 575–675vh · بلا قطع · حدثان --- */
  seam(6, 7, 575, { ms: 560, mode: 'through', travel: 0.40, tail: 0.55, carry: '.s6-q' });
  BOUNDS.push({ shot: 7, from: 575, to: 675, cut: 'none' });
  ev(7, 'الكتلة كاملة، لا مراحل', 575);
  ev(7, 'الحركة تنطفئ لسكون في 400ms', 646.4);
  to(646.4, 28.6, door, { y: 0 });

  /* تثبيت طول الشريط الزمني على 675 وحدة = 675vh */
  if (tl.duration() < TOTAL) { tl.to({}, { duration: 0.001 }, TOTAL); }

  /* ---------- لينيس ---------- */
  var lenis = new Lenis({ lerp: 0.085, wheelMultiplier: 1, smoothWheel: true });
  lenis.on('scroll', ScrollTrigger.update);
  [1, 2, 3, 4, 5, 6, 7].forEach(camera);

  gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
  gsap.ticker.lagSmoothing(0);

  /* روابط التخطي والأسفل: تنقل التمرير، لأن الكادر ثابت */
  document.querySelectorAll('[data-goto]').forEach(function (a) {
    a.addEventListener('click', function (e) {
      e.preventDefault();
      jump(parseFloat(a.getAttribute('data-goto')) + 2);
      var t = document.querySelector(a.getAttribute('href'));
      if (t) { var f = t.querySelector('a,button'); if (f) f.focus({ preventScroll: true }); }
    });
  });
  /* لو التركيز بالكيبورد وصل لزر في اللقطة 7، التمرير يمشي معاه */
  document.querySelectorAll('.door a').forEach(function (a) {
    a.addEventListener('focus', function () {
      var cur = currentVh();
      if (cur < 570 || cur > 680) jump(577);
    });
  });

  function currentVh() { return window.scrollY / window.innerHeight * 100; }
  function jump(vh) {
    var y = vh / 100 * window.innerHeight;
    if (lenis && lenis.scrollTo) lenis.scrollTo(y, { immediate: true });
    else window.scrollTo(0, y);
    ScrollTrigger.update();
  }

  window.addEventListener('resize', function () {
    setVH();
    clearTimeout(window.__rz);
    window.__rz = setTimeout(function () { ScrollTrigger.refresh(); }, 150);
  });

  /* ---------- القياس كما بُني ---------- */
  /* الكتل الظاهرة داخل اللقطة: نصوص وصور، مدموجة ومرتّبة، بمواضعها من حد الكادر */
  function blocksOf(layer) {
    if (!layer) return [];
    var fr = layer.getBoundingClientRect(), vis = [];
    Array.prototype.forEach.call(layer.querySelectorAll('*'), function (el) {
      var cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.06) return;
      var hasText = false;
      for (var n = el.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3 && n.textContent.replace(/\s/g, '').length > 1) { hasText = true; break; }
      }
      var isMedia = el.tagName === 'IMG' || el.tagName === 'FIGURE' || el.tagName === 'PICTURE';
      if (!hasText && !isMedia) return;
      var b = el.getBoundingClientRect();
      if (b.height < 4 || b.width < 4) return;
      vis.push({ top: Math.round(b.top - fr.top), bot: Math.round(b.bottom - fr.top) });
    });
    vis.sort(function (a, b) { return a.top - b.top; });
    var out = [];
    vis.forEach(function (v) {
      var last = out[out.length - 1];
      if (last && v.top <= last.bot + 2) last.bot = Math.max(last.bot, v.bot);
      else out.push({ top: v.top, bot: v.bot });
    });
    return out;
  }

  function measure() {
    var h = window.innerHeight;
    var scrollPx = document.documentElement.scrollHeight - h;
    var scrollVh = scrollPx / h * 100;
    var dur = tl.duration();
    var k = scrollVh / dur;                       /* vh لكل وحدة في الشريط */
    var shots = BOUNDS.map(function (b) {
      var from = b.from * k, to = b.to * k, len = to - from;
      var evs = EVENTS.filter(function (e) { return e.shot === b.shot; });
      /* الفائض: من آخر كتلة ظاهرة إلى آخر الكادر، وأكبر فراغ بين كتلتين */
      var layer = S[b.shot], blocks = blocksOf(layer), slack = null, gap = 0;
      if (layer && blocks.length) {
        var lh = layer.getBoundingClientRect().height;
        slack = Math.round(lh - blocks[blocks.length - 1].bot);
        for (var bi = 1; bi < blocks.length; bi++) gap = Math.max(gap, blocks[bi].top - blocks[bi - 1].bot);
        gap = Math.round(gap);
      }
      return {
        shot: b.shot, cut: b.cut,
        slackPx: slack, gapPx: gap,
        from: +from.toFixed(2), to: +to.toFixed(2), len: +len.toFixed(2),
        felt: +(len * PACE / 100).toFixed(2),
        events: evs.length,
        density: +(evs.length / (len / 100)).toFixed(2),
        eventPositions: evs.map(function (e) { return { label: e.label, at: +(e.at * k).toFixed(2) }; })
      };
    });
    var band = document.querySelector('.s1-band').getBoundingClientRect();
    var port = document.querySelector('.s4-portrait img').getBoundingClientRect();
    var nameEl = document.querySelector('.s4-name');
    return {
      viewport: { w: window.innerWidth, h: h },
      scrollVh: +scrollVh.toFixed(2),
      timelineDuration: +dur.toFixed(2),
      mapK: +k.toFixed(4),
      docVh: +(document.documentElement.scrollHeight / h * 100).toFixed(2),
      totalEvents: EVENTS.length,
      totalTweens: TW,
      camera: CAMLOG,
      shots: shots,
      geometry: {
        bandPctOfFrame: +(band.height / h * 100).toFixed(2),
        portraitAspect: +(port.width / port.height).toFixed(3),
        nameFontPx: parseFloat(getComputedStyle(nameEl).fontSize),
        nameTopPct: +((nameEl.getBoundingClientRect().top) / h * 100).toFixed(2)
      }
    };
  }

  window.__cinema = {
    measure: measure,
    jump: jump,
    plan: { pace: PACE, total: TOTAL },
    events: EVENTS,
    bounds: BOUNDS,
    timeline: tl,
    lenis: lenis
  };
})();

/* SIS front app — drug store's 店舗画面の売上施策（19本）
   所有：SIS（qoo-ai）。設定は config.json、データは data/。表示する数字・期限・在庫はすべて実データのみ。
   ・プレビュー用パラメータ（関係者のみ）
     sis_show=<施策id>   その施策をその場で出す（welcome / exit / kuji / cart / coupon）
     sis_src=line|instagram|qr   流入元を指定して表示
     sis_rank=<ランク名>  会員ランク別UIの表示確認（ログインしていない時のみ）
     sis_visit=new|repeat 新規／リピーター表示の切替
     sis_now=2026-11-23T20:00   期限表示を指定時刻で確認（ルールは実物のまま）
     sis_ab=<テストid>:<A|B>  ABテストの割付を固定
     sis_demo=1          BO設定待ち（クーポン未発行など）の施策を「設定待ち」表示で出す
     sis_debug=1         計測イベントの一覧パネルを出す
     sis_chip=0          左下のSISチップを隠す（スクショ用）
     sis_only=a,b        指定した施策だけ動かす（スクショ用） */
(function () {
  'use strict';
  if (window.SIS && window.SIS.loaded) return;
  var C = window.SIS_CFG || {}, F = C.features || {}, SHOP = C.shop || {};
  var D = document, L = location, Q = new URLSearchParams(L.search);
  /* 本番（貴社の公開サイト）は config.prod の施策だけを動かす。関係者（?sis=p を開いた端末）でも同じ。
     関係者の操作と検証環境は GA4 に送らない（検証環境も本番と同じ GA4 に入っているため） */
  /* 関係者の端末を固定（2026-12-01・12-08にテスト中の全施策へ拡大）：?sis_me=A を一度開くと「関係者（GA4に送らない）＋全施策でA群（出す側）」で固定。?sis_me=B でB群、?sis_me=off で解除 */
  (function () { try { var me = Q.get('sis_me'); if (me === 'off') { localStorage.removeItem('sis_p'); localStorage.removeItem('sis_abfix'); } else if (me === 'A' || me === 'B') { localStorage.setItem('sis_p', '1'); localStorage.setItem('sis_abfix', 'all:' + me); } } catch (e) {} })();
  var STAFF = (function () { try { return localStorage.getItem('sis_p') === '1'; } catch (e) { return false; } })();
  var STG = /mercart-stg/.test(L.hostname);
  var PROD = !!(C.prod && (C.prod.hosts || []).indexOf(L.hostname) >= 0);
  if (PROD) { var pf = {}; Object.keys(F).forEach(function (k) { pf[k] = false; }); (C.prod.features || []).forEach(function (k) { pf[k] = true; }); F = pf;
    ['abFeatures', 'abGroups', 'ab', 'stockMaxAgeHours', 'stockNoSoldMaxHours', 'lowStockMax', 'dataUrl', 'autoDataUrl', 'stockLiveHide', 'stockUrl', 'soldUrl', 'soldEnv', 'stockSource', 'stockCommentLimit', 'rankUrl', 'rankCdnUrl', 'rankMaxAgeHours', 'staffMembers', 'rankTabs'].forEach(function (k) { if (k in C.prod) C[k] = C.prod[k]; }); }
  /* 本番ではURLの画面確認用パラメータ（sis_stock・sis_show など）を読まない。外部から作ったリンクで表示を変えられないようにする（2026-12-01）。関係者の端末固定 sis_me だけ残す */
  /* 例外（2026-12-14）：ポップアップの見た目確認だけは本番でも開始前に見られる（バナーの bnrtime と同じ考え方）。
     読むのは sis_show=popup:<id>・sis_now・sis_only・sis_chip だけ。出せるのは反映済みのポップアップだけで、確認中の閲覧はGA4に送らない */
  var PV = false;
  if (PROD) { var keepQ = new URLSearchParams(); if (Q.has('sis_me')) keepQ.set('sis_me', Q.get('sis_me'));
    if (/^popup:p[0-9a-z]+$/.test(Q.get('sis_show') || '')) { PV = true; ['sis_show', 'sis_now', 'sis_only', 'sis_chip'].forEach(function (k) { if (Q.has(k)) keepQ.set(k, Q.get(k)); }); }
    Q = keepQ; }
  function fOn(k) { return PROD ? F[k] === true : F[k] !== false; }
  var CDN = window.SIS_CDN || '';
  var SIS = window.SIS = { loaded: true, version: C.version, ref: (window.SIS_REF || '').slice(0, 7), events: [], active: {}, show: null };

  /* ---------- 基本 ---------- */
  var SP = !!D.querySelector('link[href*="sb_layout"]') || /iphone|android.+mobile/i.test(navigator.userAgent) && !D.querySelector('link[href*="/css/usr/layout"]');
  var P = L.pathname;
  var PAGE = /^\/(shop\/?)?(default\.aspx)?$/i.test(P) ? 'top'
    : /^\/shop\/g\/g/i.test(P) ? 'goods'
    : /^\/shop\/(c|e|r)\//i.test(P) || /\/goods\/search\.aspx/i.test(P) ? 'list'
    : /^\/shop\/cart\/cart\.aspx/i.test(P) ? 'cart'
    : /^\/shop\/(order|customer\/(entry|login))/i.test(P) ? 'order'
    : /^\/shop\/customer\//i.test(P) ? 'mypage' : 'other';
  var NOWOFF = 0;
  if (Q.get('sis_now')) { var pv = new Date(Q.get('sis_now')); if (!isNaN(pv)) NOWOFF = pv - new Date(); }
  function now() { return new Date(Date.now() + NOWOFF); }
  var DEMO = Q.get('sis_demo') === '1';
  function ls(k, v) { try { if (v === undefined) { var s = localStorage.getItem('sis_' + k); return s ? JSON.parse(s) : null; } if (v === null) localStorage.removeItem('sis_' + k); else localStorage.setItem('sis_' + k, JSON.stringify(v)); } catch (e) { return null; } }
  function ss(k, v) { try { if (v === undefined) { var s = sessionStorage.getItem('sis_' + k); return s ? JSON.parse(s) : null; } if (v === null) sessionStorage.removeItem('sis_' + k); else sessionStorage.setItem('sis_' + k, JSON.stringify(v)); } catch (e) { return null; } }
  function yen(n) { return '¥' + Math.round(n).toLocaleString('ja-JP'); }
  function num(s) { var m = String(s || '').replace(/,/g, '').match(/\d+/); return m ? +m[0] : 0; }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function h(html) { var t = D.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; }
  function onReady(fn) { if (D.readyState !== 'loading') fn(); else D.addEventListener('DOMContentLoaded', fn); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function parseDoc(html) { return new DOMParser().parseFromString(html, 'text/html'); }
  /* 裏で読むページは同時に2件まで。お客様がカートに入れる・ページを移るときは裏の読み込みをすべて止める
     （メルカートは同じお客様のリクエストを順番に処理するため、裏の読み込みが多いとカート投入が待たされる） */
  var getQ = [], getN = 0, getAll = [], stopped = false;
  function stopAll() { stopped = true; getQ.length = 0; getAll.forEach(function (ac) { try { ac.abort(); } catch (e) {} }); getAll = []; }
  D.addEventListener('submit', stopAll, true);
  D.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a[href], button[type="submit"], input[type="submit"], .block-add-cart--btn'); if (a && !(a.closest && a.closest('.sis-root')) && !/^#|javascript:/i.test(a.getAttribute('href') || '')) stopAll(); }, true);
  addEventListener('pagehide', stopAll);
  function get(url, ms) {
    if (stopped) return Promise.reject(new Error('stopped'));
    return new Promise(function (res, rej) {
      getQ.push(function () {
        var ac = new AbortController(); getAll.push(ac); var t = setTimeout(function () { ac.abort(); }, ms || 8000);
        return fetch(url, { credentials: 'include', signal: ac.signal, priority: 'low' }).then(function (r) { if (!r.ok) throw new Error(r.status); return r.text(); })
          .then(res, rej).then(function () { clearTimeout(t); getAll = getAll.filter(function (x) { return x !== ac; }); });
      });
      (function pumpGet() { while (getN < 2 && getQ.length) { getN++; getQ.shift()().then(function () { getN--; pumpGet(); }); } })();
    });
  }
  function codeOf(href) { var m = String(href || '').match(/\/shop\/g\/g([^/?#]+)\/?/); return m ? m[1] : null; }
  function pkey(code) { var p = String(code).split('-'); return p.length < 4 ? code : p[0] + '-' + p[1] + '-' + p[2]; } // 色違いをまとめた番号（商品番号-サイズ番号-シーズン）
  function uniqProduct(arr) { var s = {}; return arr.filter(function (g) { var k = pkey(g.code), nm = (g.name || '').split(/[（(￥¥]/)[0].replace(/\s+/g, ' ').trim(); nm = nm ? 'n:' + nm : ''; if (s[k] || (nm && s[nm])) return false; s[k] = 1; if (nm) s[nm] = 1; return true; }); } // 色・サイズ違い（同じ商品名）は1つにまとめる
  function stem(code) { return pkey(code); }
  /* 在庫の言い方：在庫10点以下は「在庫残りわずか」、3点以下は「在庫残り3点・2点・1点」。
     在庫数はBOの在庫検索から貴社stgの sis_data.js に置いたもの（stock）。画面の在庫記号×（在庫なし）のほうを優先する */
  var STK = null;
  /* 在庫数の取り方（2026-12-01〜）：メルカートの「在庫数の表示方法＝実数表示」で画面に出る在庫数をそのまま読む（stockSource: 'page'）。
     画面の数字は読み取ったらすぐ元の ○△× に戻す。人・PC・書き出しファイルは不要 */
  var PAGESRC = C.stockSource === 'page', QTY = {};
  function symOf(n) { var lim = C.stockCommentLimit == null ? 1 : C.stockCommentLimit; return n <= 0 ? '×' : n <= lim ? '△' : '○'; }
  var STKSEL = '#spec_stock_msg, [class*="goods-stock"] dd';
  function fixStock(root) {
    if (!root || !root.querySelectorAll) return;
    [].slice.call(root.matches && root.matches(STKSEL) ? [root] : []).concat([].slice.call(root.querySelectorAll(STKSEL))).forEach(function (dd) {
      if (dd.hasAttribute('data-sis-qty')) return;
      var t = (dd.textContent || '').trim(), n = /^\d+$/.test(t) ? +t : null;
      dd.setAttribute('data-sis-qty', n == null ? '' : n);
      if (n != null) {
        dd.textContent = symOf(n);
        var dl = dd.closest('dl'), cd = dl && dl.previousElementSibling && /goods-code/.test(dl.previousElementSibling.className) ? (dl.previousElementSibling.querySelector('dd') || {}).textContent : null;
        var code = dd.id === 'spec_stock_msg' ? codeOf(P) : cd && cd.trim();
        if (code) QTY[code] = n;
      }
      dd.classList.add('sis-stk-done');
    });
  }
  function watchStock() { // 実数表示の数字は、設定（stockSource）に関係なく常に ○△× に戻す。あとから開くクイックビューも
    fixStock(D.body || D);
    if ('MutationObserver' in window && D.body) new MutationObserver(function (ms) { ms.forEach(function (mu) { [].forEach.call(mu.addedNodes, function (nd) { if (nd.nodeType === 1) fixStock(nd); }); }); }).observe(D.body, { childList: true, subtree: true });
  }
  if (D.body) watchStock(); else D.addEventListener('DOMContentLoaded', watchStock);
  function stockMap() { if (PAGESRC) { STK = QTY; return Promise.resolve(STK); } return STK ? Promise.resolve(STK) : autoData().then(function (d) {
    var at = d && d.stockAt ? new Date(String(d.stockAt).slice(0, 16).replace(' ', 'T') + ':00+09:00') : null;
    var maxH = d && d.soldOk === false ? (C.stockNoSoldMaxHours || 3) : (C.stockMaxAgeHours || 36); // 売れた数が取れないときは、書き出しから短い時間だけ使う
    var fresh = at && !isNaN(at) && now() - at < maxH * 3600e3; // 在庫数が古いときは出さない（両群とも）
    STK = fresh && d.stock ? d.stock : {}; if (!fresh && d && d.stock) SIS.active.stock = '在庫数が古いため数字は出さない'; return STK; }); }
  function stockCount(code) {
    var dm = Q.get('sis_stock'); // 画面確認用：sis_stock=2（すべて残り2点）／sis_stock=1-80311-2630-02:3
    if (dm) { var p = dm.split(':'); if (p.length === 1) return +p[0]; if (p[0] === code) return +p[1]; }
    return STK && code && STK[code] != null ? STK[code] : null;
  }
  function stockText(code) { // 在庫1〜lowStockMax点の色・サイズだけ「在庫残り◯点」。在庫0・それより多い・在庫数が古いときは出さない（2026-11-25）
    var n = stockCount(code), mx = C.lowStockMax || 3;
    return n != null && n >= 1 && n <= mx ? '在庫残り' + n + '点' : null;
  }
  function stockRank(t) { return !t ? 9 : /在庫切れ|在庫なし|売り切れ/.test(t) ? 0 : /残り\d点/.test(t) ? 1 : /残りわずか/.test(t) ? 2 : 5; }

  /* ---------- 訪問・セッション ---------- */
  var vid = ls('vid'); if (!vid) { vid = Math.random().toString(36).slice(2) + Date.now().toString(36); ls('vid', vid); }
  var newSession = !ss('sess'); if (newSession) { ss('sess', 1); ls('visits', (ls('visits') || 0) + 1); }
  var visits = ls('visits') || 1;
  var isNew = Q.get('sis_visit') ? Q.get('sis_visit') === 'new' : visits <= ((C.visitor || {}).newUntilVisits || 1);
  ss('pv', (ss('pv') || 0) + 1);

  /* ---------- ABテスト・計測 ---------- */
  function hash(s) { // 訪問者ID全体から作る番号（末尾の数字ではない）。最後に混ぜ直して、施策ごとの振り分けが互いに偏らないようにする
    var x = 2166136261; for (var i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 16777619); }
    x ^= x >>> 16; x = Math.imul(x, 0x85ebca6b); x ^= x >>> 13; x = Math.imul(x, 0xc2b2ae35); x ^= x >>> 16; return x >>> 0;
  }
  /* 会員で固定：ログイン中はメルカート標準のGA4タグに入っている会員ID（user_id）で振り分ける。
     この端末で一度ログインした会員は、ログアウト中も同じ会員IDで振り分ける（同じ人が両方の群に入らないように） */
  var MID = (function () { var m = [].slice.call(D.scripts).map(function (s) { return s.src ? '' : s.textContent; }).join('\n').match(/user_id\s*:\s*['"]([^'"]+)['"]/); return m ? m[1] : null; })();
  if (MID) ls('mid', MID); else MID = ls('mid');
  /* 関係者の会員（テスト用のダミー会員など）：ログインすると、その端末は「関係者（GA4に送らない）＋全施策でA群」に固定（2026-12-08）。
     config には会員IDそのものではなく、会員IDから作った番号だけを書く */
  var STAFFM = false; // テスト用の会員でログインした端末か（URLでは立てられない）
  if (MID && (C.staffMembers || []).indexOf(hash('sis-staff:' + MID).toString(36)) >= 0) { STAFF = true; STAFFM = true; try { localStorage.setItem('sis_p', '1'); if (!/^all:/.test(localStorage.getItem('sis_abfix') || '')) localStorage.setItem('sis_abfix', 'all:A'); } catch (e) {} } // ?sis_me=B を開いた端末は、B群の確認用にB群のまま
  function upName(g, k) { return ('sis_' + k + '_' + g).toLowerCase().slice(0, 24); } // GA4のユーザープロパティ名（例 sis_ab_lowstock・sis_seen_lowstock）
  function unitOf(t) { return t && t.unit === 'member' && MID ? 'm' : 'd'; }
  function abKey(g, t) { return (unitOf(t) === 'm' ? MID : vid) + ':f:' + g + (t && t.seed != null ? ':' + t.seed : ''); } // 例 会員ID:f:lowStock:612（612＝事前に客層をそろえた番号）
  var abOverride = {}; (((function () { try { return localStorage.getItem('sis_abfix') || ''; } catch (e) { return ''; } })()) + ',' + (Q.get('sis_ab') || '')).split(',').forEach(function (kv) { var i = kv.lastIndexOf(':'); if (i > 0) abOverride[kv.slice(0, i)] = kv.slice(i + 1); }); // 例 sis_ab=welcome:B,f:ranking:B
  function ab(test) {
    var t = (C.ab || {})[test]; if (!t || !F.ab) return 'A';
    var hv = hash(vid + ':' + test), v = abOverride[test];
    if (!v && t.weights) { var r = hv % 100, acc = 0; for (var i = 0; i < t.variants.length; i++) { acc += t.weights[i] || 0; if (r < acc) { v = t.variants[i]; break; } } } // weights:[70,30] でA70%・B30%
    if (!v) v = t.variants[hv % t.variants.length];
    SIS.active['ab:' + test] = v; return v;
  }
  /* どの施策でもABテスト：config の abFeatures に施策名と割合を書くと、その施策を「出す（A）／出さない（B）」に分けて、購入まで比べられる
     例 "abFeatures": { "ranking": { "weights": [50, 50] }, "all": { "weights": [90, 10] } }（all＝全施策で1割の人には出さない） */
  function abGroup(k) { var g = C.abGroups || {}; for (var key in g) if (key.charAt(0) !== '_' && (g[key] || []).indexOf(k) >= 0) return key; return k; } // 01の在庫バッジ（商品ページ・一覧）のように、同じ施策の部品は同じ側にそろえる
  function abVariant(g, t) { // 振り分けだけを返す（記録しない）。注文完了の記録でも使う
    t = t || (C.abFeatures || {})[g] || {}; var v = abOverride['f:' + g] || abOverride.all, w = t.weights || [50, 50];
    return v || (hash(abKey(g, t)) % 100 < w[0] ? 'A' : 'B');
  }
  function featureOn(k) {
    var a = C.abFeatures || {}, g = abGroup(k), t = a[g] || a.all; if (/^(orderCoupon|orderDone|countdown)$/.test(k)) return true;
    if (!t) return true;
    var v = abVariant(g, t);
    SIS.abf = SIS.abf || {}; SIS.abf[g] = v; SIS.active['ab:' + g] = v === 'A' ? '出す' : '出さない';
    if (t.gate) return true; // gate:true の施策は「出す条件」の判定まで動かし、当てはまった時点で gate() が記録して、出さない側はそこで止める
    if (v === 'B') track(k, 'holdout', { sis_variant: 'B' });
    return v === 'A';
  }
  function gate(k) { // 出す条件に当てはまった時点で呼ぶ。両方の側で1訪問1回だけ記録し、出さない側（B）なら true を返して表示をやめる
    var g = abGroup(k), v = (SIS.abf || {})[g], t = (C.abFeatures || {})[g];
    if (!v || !t || !t.gate) return false;
    if (!ss('abSeen_' + g)) { ss('abSeen_' + g, 1); var up = {}; up[upName(g, 'seen')] = '1'; ga('set', 'user_properties', up); track(g, v === 'A' ? 'eligible' : 'holdout', { sis_variant: v, sis_unit: unitOf(t) }); }
    return v === 'B';
  }
  /* GA4へ送る（メルカート標準の gtag。GTMの設定に頼らない）。関係者の端末・検証環境は送らない。
     URLに sis_ga=dry を付けると、送らずに SIS.ga に「送るはずだった内容」をためる（検証環境での確認用） */
  var GA_DRY = Q.get('sis_ga') === 'dry';
  function ga(cmd, a, b) {
    if (!fOn('ga4')) return;
    if (GA_DRY) { (SIS.ga = SIS.ga || []).push([cmd, a, b]); return; }
    if (PV || !((!STAFF && !STG) || (C.ga4 || {}).sendInStaffMode)) return;
    try { if (typeof window.gtag === 'function') window.gtag(cmd, a, b); else (window.dataLayer = window.dataLayer || []).push(b && b.event ? b : { event: a }); } catch (x) {}
  }
  function track(feature, action, extra) {
    var e = { event: (C.ga4 || {}).eventName || 'sis_event', sis_feature: feature, sis_action: action, sis_page: PAGE, sis_device: SP ? 'sp' : 'pc' };
    var t = (C.ab || {})[feature]; if (t) e.sis_variant = ab(feature); else if (SIS.abf && SIS.abf[abGroup(feature)]) e.sis_variant = SIS.abf[abGroup(feature)];
    for (var k in extra || {}) e[k] = extra[k];
    e.time = now().toTimeString().slice(0, 8);
    if (/click|add|copy|draw|go/.test(action) && feature !== 'session') { var tc = ss('touched') || []; if (tc.indexOf(feature) < 0) { tc.push(feature); ss('touched', tc); } } // 注文完了のときに「この訪問で触った施策」として送る
    SIS.events.push(e); renderDebug();
    var pr = {}; for (var pk in e) if (pk !== 'event' && pk !== 'time') pr[pk] = e[pk];
    ga('event', e.event, pr);
  }

  /* ---------- 見た目（drug store's の紫・コーラルに合わせた部品） ---------- */
  var ICON = {
    truck: '<path d="M3 6h11v9H3z"/><path d="M14 9h4l3 3v3h-7z"/><circle cx="7" cy="17.5" r="1.8"/><circle cx="17" cy="17.5" r="1.8"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    ticket: '<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4z"/><path d="M9 6v12" stroke-dasharray="2 2"/>',
    gift: '<path d="M4 11h16v9H4z"/><path d="M3 7h18v4H3z"/><path d="M12 7v13"/><path d="M12 7c-2-3-6-3-6-1s4 1 6 1zm0 0c2-3 6-3 6-1s-4 1-6 1z"/>',
    fire: '<path d="M12 3c1 3 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
    eye: '<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    cart: '<path d="M3 4h2l2 11h11l2-8H6"/><circle cx="9" cy="19" r="1.5"/><circle cx="17" cy="19" r="1.5"/>',
    check: '<path d="M5 12l4 4 10-10"/>',
    chat: '<path d="M4 5h16v11H9l-5 4z"/>',
    spark: '<path d="M12 3l2 6 6 2-6 2-2 6-2-6-6-2 6-2z"/>',
    crown: '<path d="M3 8l4 4 5-7 5 7 4-4-2 11H5z"/>',
    ruler: '<path d="M3 15L15 3l6 6L9 21z"/><path d="M7 11l2 2M10 8l2 2M13 5l2 2"/>',
    heart: '<path d="M12 20s-8-5-8-11a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 6-8 11-8 11z"/>',
    tag: '<path d="M3 12V4h8l10 10-8 8z"/><circle cx="7.5" cy="8.5" r="1.5"/>',
    bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8a3 3 0 0 1 6 0"/>',
    store: '<path d="M4 10v10h16V10"/><path d="M3 10l2-6h14l2 6z"/><path d="M10 20v-5h4v5"/>',
    arrow: '<path d="M9 5l7 7-7 7"/>',
    down: '<path d="M12 4v14M6 13l6 6 6-6"/>',
    shirt: '<path d="M8 3l-5 3 2 4 3-1v12h8V9l3 1 2-4-5-3a4 4 0 0 1-8 0z"/>'
  };
  function ic(n, cls) { return '<svg class="sis-ic' + (cls ? ' ' + cls : '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (ICON[n] || '') + '</svg>'; }
  var css = [
    ':root{--sis-p:#633783;--sis-pd:#4E2A69;--sis-pl:#F5F0F9;--sis-pm:#E6DBEF;--sis-c:#FF8363;--sis-cd:#E8613F;--sis-cl:#FFF2EC;--sis-cm:#FFD9CB;--sis-r:#D8361F;--sis-rl:#FDEDEA;--sis-g:#06C755;--sis-gl:#E7F8EE;--sis-y:#F0A800;--sis-yl:#FFF6D9;--sis-ink:#2E2433;--sis-mu:#6F6677;--sis-ln:#ECE5F1;--sis-sh:0 8px 28px rgba(46,36,51,.14);--sis-sh2:0 2px 8px rgba(46,36,51,.08)}',
    '.sis-root,.sis-root *{box-sizing:border-box}',
    '.sis-root{font-family:-apple-system,BlinkMacSystemFont,"Hiragino Kaku Gothic ProN","Hiragino Sans","Noto Sans JP","Yu Gothic",Meiryo,sans-serif;color:var(--sis-ink);line-height:1.6;letter-spacing:.02em;-webkit-font-smoothing:antialiased}',
    '.sis-ic{width:20px;height:20px;flex:none;display:inline-block;vertical-align:middle}',
    /* ボタン */
    '.sis-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:44px;padding:0 22px;border-radius:999px;background:var(--sis-c);color:#fff!important;font-weight:700;text-decoration:none!important;border:0;cursor:pointer;font-size:15px;line-height:1.2;box-shadow:0 4px 12px rgba(255,131,99,.35);transition:transform .15s ease-out,background .15s ease-out,box-shadow .15s}',
    '.sis-btn:hover{background:var(--sis-cd);transform:translateY(-1px)}.sis-btn:active{transform:translateY(0);box-shadow:none}.sis-btn:focus-visible{outline:3px solid var(--sis-pm);outline-offset:2px}',
    '.sis-btn[disabled]{opacity:.6;cursor:default;transform:none}',
    '.sis-btn.sis-sm{min-height:36px;padding:0 16px;font-size:13px;box-shadow:none}',
    '.sis-btn.sis-block{display:flex;width:100%;min-height:52px;font-size:16px;border-radius:14px}',
    '.sis-btn.sis-line{background:var(--sis-g);box-shadow:0 4px 12px rgba(6,199,85,.3)}.sis-btn.sis-line:hover{background:#05b04b}',
    '.sis-btn.sis-pur{background:var(--sis-p);box-shadow:0 4px 12px rgba(99,55,131,.3)}.sis-btn.sis-pur:hover{background:var(--sis-pd)}',
    '.sis-btn.sis-ghost{background:#fff;color:var(--sis-ink)!important;border:1px solid var(--sis-ln);box-shadow:none;font-weight:500}.sis-btn.sis-ghost:hover{background:var(--sis-pl)}',
    '.sis-link{background:none;border:0;color:var(--sis-mu);font-size:13px;cursor:pointer;padding:10px;text-decoration:underline;font-family:inherit}',
    '.sis-tag{display:inline-flex;align-items:center;gap:4px;padding:3px 10px;border-radius:999px;font-size:12px;font-weight:700;background:var(--sis-cl);color:var(--sis-cd);line-height:1.4;white-space:nowrap}',
    '.sis-tag.sis-t-p{background:var(--sis-pl);color:var(--sis-p)}.sis-tag.sis-t-r{background:var(--sis-r);color:#fff}.sis-tag.sis-t-g{background:var(--sis-gl);color:#05964a}.sis-tag.sis-t-y{background:var(--sis-yl);color:#8a5d00}',
    '.sis-tag .sis-ic{width:14px;height:14px}',
    /* 上部のバナー列 */
    '#sis-strips{display:flex;flex-direction:column;gap:8px;max-width:1200px;margin:12px auto;padding:0 12px}',
    '.sis-bnr{display:flex;align-items:center;gap:14px;padding:12px 16px;border-radius:14px;background:#fff;border:1px solid var(--sis-ln);box-shadow:var(--sis-sh2);position:relative;overflow:hidden}',
    '.sis-bnr:before{content:"";position:absolute;left:0;top:0;bottom:0;width:5px;background:var(--sis-tone,var(--sis-c))}',
    '.sis-bnr-ic{width:44px;height:44px;border-radius:12px;display:flex;align-items:center;justify-content:center;flex:none;background:var(--sis-tonel,var(--sis-cl));color:var(--sis-tone,var(--sis-c))}.sis-bnr-ic .sis-ic{width:24px;height:24px}',
    '.sis-bnr-tx{flex:1;min-width:0}.sis-bnr-k{font-size:12px;font-weight:700;color:var(--sis-tone,var(--sis-cd))}.sis-bnr-t{font-size:15px;font-weight:700;line-height:1.45}.sis-bnr-t b{color:var(--sis-cd)}.sis-bnr-s{font-size:12px;color:var(--sis-mu)}',
    '.sis-bnr-r{display:flex;align-items:center;gap:12px;flex:none}',
    '.sis-tone-sale{--sis-tone:var(--sis-c);--sis-tonel:var(--sis-cl)}.sis-tone-p{--sis-tone:var(--sis-p);--sis-tonel:var(--sis-pl)}.sis-tone-g{--sis-tone:var(--sis-g);--sis-tonel:var(--sis-gl)}.sis-tone-r{--sis-tone:var(--sis-r);--sis-tonel:var(--sis-rl)}.sis-tone-y{--sis-tone:var(--sis-y);--sis-tonel:var(--sis-yl)}',
    /* カウントダウンのタイル */
    '.sis-tiles{display:inline-flex;align-items:flex-end;gap:4px;font-variant-numeric:tabular-nums}',
    '.sis-tiles span{display:flex;flex-direction:column;align-items:center}',
    '.sis-tiles b{display:block;min-width:36px;padding:4px 4px;border-radius:8px;background:var(--sis-p);color:#fff;font-size:20px;line-height:1.2;text-align:center;font-weight:700}',
    '.sis-tiles small{font-size:10px;color:var(--sis-mu);margin-top:2px}',
    '.sis-tiles i{font-style:normal;font-weight:700;color:var(--sis-p);padding-bottom:18px}',
    /* クーポン券 */
    '.sis-tk{display:inline-flex;align-items:stretch;border-radius:12px;background:var(--sis-c);color:#fff;position:relative;filter:drop-shadow(0 4px 10px rgba(255,131,99,.3));text-align:left;max-width:100%}',
    '.sis-tk:before,.sis-tk:after{content:"";position:absolute;left:calc(var(--sis-tkw,96px) - 9px);width:18px;height:18px;border-radius:50%;background:var(--sis-holebg,#fff)}.sis-tk:before{top:-9px}.sis-tk:after{bottom:-9px}',
    '.sis-tk-l{width:var(--sis-tkw,96px);display:flex;flex-direction:column;align-items:center;justify-content:center;padding:8px 10px;border-right:2px dashed rgba(255,255,255,.7);flex:none}',
    '.sis-tk-l b{font-size:28px;line-height:1;font-weight:800;letter-spacing:0}.sis-tk-l small{font-size:12px;font-weight:700}.sis-tk-l b.sis-tk-txt{font-size:17px}',
    '.sis-tk-r{display:flex;align-items:center;gap:10px;padding:8px 12px 8px 16px;background:#fff;color:var(--sis-ink);border-radius:0 12px 12px 0;margin:2px 2px 2px 0}',
    '.sis-tk-r small{display:block;font-size:11px;color:var(--sis-mu);line-height:1.2}.sis-tk-r code{display:block;font-family:inherit;font-size:19px;font-weight:800;letter-spacing:.06em;color:var(--sis-cd);line-height:1.3}',
    '.sis-tk-r button{min-height:36px;padding:0 12px;border-radius:999px;border:1px solid var(--sis-c);background:#fff;color:var(--sis-cd);font-weight:700;font-size:12px;cursor:pointer;font-family:inherit}.sis-tk-r button:hover{background:var(--sis-cl)}',
    '.sis-pending{color:var(--sis-mu)!important;font-size:13px!important;font-weight:500!important;letter-spacing:0!important}',
    /* ポップアップ */
    '.sis-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(46,36,51,.55);display:flex;align-items:center;justify-content:center;padding:16px;animation:sisfade .2s ease-out}',
    '.sis-modal{position:relative;width:100%;max-width:420px;max-height:calc(100vh - 32px);overflow:auto;background:#fff;border-radius:22px;text-align:center;box-shadow:0 20px 60px rgba(46,36,51,.3);animation:sispop .28s cubic-bezier(.2,.9,.3,1.2)}',
    '.sis-mhd{position:relative;padding:28px 24px 20px;background:var(--sis-tonel,var(--sis-cl));overflow:hidden}',
    '.sis-mhd:after{content:"";position:absolute;right:-30px;top:-30px;width:120px;height:120px;border-radius:50%;background:var(--sis-tone,var(--sis-c));opacity:.12}',
    '.sis-mhd:before{content:"";position:absolute;left:-20px;bottom:-40px;width:90px;height:90px;border-radius:50%;background:var(--sis-tone,var(--sis-c));opacity:.08}',
    '.sis-mic{width:64px;height:64px;border-radius:20px;margin:0 auto 10px;display:flex;align-items:center;justify-content:center;background:var(--sis-tone,var(--sis-c));color:#fff;box-shadow:0 8px 18px rgba(46,36,51,.18);position:relative;z-index:1}.sis-mic .sis-ic{width:34px;height:34px}',
    '.sis-mhd .sis-tag{position:relative;z-index:1;background:#fff;color:var(--sis-tone,var(--sis-cd))}',
    '.sis-modal h3{margin:8px 0 0;font-size:22px;line-height:1.4;color:var(--sis-ink);font-weight:800;position:relative;z-index:1}',
    '.sis-modal h3 em{font-style:normal;color:var(--sis-tone,var(--sis-cd))}',
    '.sis-modal.sis-pban{background:transparent;box-shadow:none;overflow:visible;border-radius:0;max-height:none}.sis-pc .sis-modal.sis-pban{max-width:640px}.sis-pban .sis-pb{display:block;background:#fff;border-radius:14px;overflow:hidden;text-decoration:none}.sis-pban .sis-pb img{display:block;width:100%;height:auto}.sis-pban .sis-pb-go{display:flex;align-items:center;justify-content:center;height:44px;color:#c4561a;font-size:14px;font-weight:700}.sis-modal.sis-pban>.sis-x{top:-46px;right:0;background:#fff;color:#2b2420;opacity:1}'+'.sis-pban .sis-pcd{display:flex;align-items:center;gap:20px;padding:10px 20px;background:#d7261e}.sis-pban .sis-pcd svg{flex-shrink:0;width:40px;height:40px}.sis-pban .sis-pcd-box{flex:1 1 auto;display:flex;justify-content:center;background:#fff;border-radius:8px;padding:6px 28px 8px}.sis-pban .sis-pcd-in{display:flex;flex-direction:column;gap:2px}.sis-pban .sis-pcd-in small{font-size:11px;font-weight:700;color:#b0201a;line-height:1.4}.sis-pban .sis-pcd-t{display:flex;align-items:baseline;gap:2px;color:#2b2420;font-size:15px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.1;white-space:nowrap}.sis-pban .sis-pcd-t b{font-size:34px;color:#d7261e}.sis-pban .sis-pcd-bw{flex:1 1 auto;min-width:0;display:flex;justify-content:center}.sis-pban .sis-pcd-go{display:inline-flex;align-items:center;height:44px;padding:0 22px;border-radius:22px;background:#fff;color:#d7261e;font-size:13px;font-weight:700;white-space:nowrap;flex-shrink:0}.sis-sp .sis-pban .sis-pcd{gap:8px;padding:10px}.sis-sp .sis-pban .sis-pcd svg{width:20px;height:20px}.sis-sp .sis-pban .sis-pcd-box{padding:6px 10px 8px}.sis-sp .sis-pban .sis-pcd-t{font-size:11px}.sis-sp .sis-pban .sis-pcd-t b{font-size:20px}.sis-sp .sis-pban .sis-pcd-go{height:36px;padding:0 10px;font-size:12px}'+'.sis-mimg{display:block}.sis-mimg img{width:100%;display:block}.sis-mhd.sis-mhd-s{padding:14px 24px 4px;background:#fff}.sis-mhd.sis-mhd-s:before,.sis-mhd.sis-mhd-s:after{display:none}.sis-mhd-s .sis-tag{background:var(--sis-tonel,var(--sis-cl))}',
    '.sis-mbd{padding:20px 24px 16px}.sis-mbd p{margin:8px 0;font-size:14px}',
    '.sis-x{position:absolute;top:10px;right:10px;width:36px;height:36px;border:0;border-radius:50%;background:rgba(255,255,255,.9);font-size:20px;line-height:36px;color:var(--sis-mu);cursor:pointer;z-index:3;padding:0}.sis-x:hover{background:#fff;color:var(--sis-ink)}',
    '.sis-perks{list-style:none;margin:0 0 16px;padding:0;text-align:left;display:flex;flex-direction:column;gap:8px}',
    '.sis-perks li{display:flex;align-items:center;gap:10px;padding:10px 12px;border-radius:12px;background:var(--sis-pl);font-size:14px;font-weight:500}',
    '.sis-perks li .sis-ic{color:var(--sis-tone,var(--sis-p));width:22px;height:22px}',
    '.sis-x2{font-size:10px;color:#b3abb9;margin-top:4px}',
    '.sis-items{display:flex;flex-direction:column;gap:8px;margin:0 0 14px;text-align:left}',
    '.sis-item{display:flex;align-items:center;gap:10px;padding:8px;border-radius:12px;border:1px solid var(--sis-ln)}.sis-item img{width:52px;height:52px;border-radius:8px;object-fit:cover;flex:none;background:#f4f1f6}',
    '.sis-item div{font-size:13px;line-height:1.45;min-width:0}.sis-item small{color:var(--sis-mu)}',
    /* くじ */
    '.sis-kuji{display:flex;gap:12px;justify-content:center;margin:6px 0 14px;perspective:800px}',
    '.sis-kc{width:96px;height:128px;border:0;padding:0;background:none;cursor:pointer;position:relative}',
    '.sis-kc-in{position:absolute;inset:0;transform-style:preserve-3d;transition:transform .6s cubic-bezier(.3,.8,.3,1)}',
    '.sis-kc.sis-open .sis-kc-in{transform:rotateY(180deg)}',
    '.sis-kc-f,.sis-kc-b{position:absolute;inset:0;border-radius:14px;backface-visibility:hidden;-webkit-backface-visibility:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px}',
    '.sis-kc-f{background:var(--sis-p);color:#fff;box-shadow:0 6px 16px rgba(99,55,131,.35);background-image:radial-gradient(rgba(255,255,255,.16) 2px,transparent 2px);background-size:14px 14px}',
    '.sis-kc-f b{font-size:40px;line-height:1;color:#ffd36b}.sis-kc-f small{font-size:11px;letter-spacing:.1em}',
    '.sis-kc:not(.sis-open):hover .sis-kc-in{transform:translateY(-6px) rotate(-2deg)}',
    '.sis-kc-b{transform:rotateY(180deg);background:#fff;border:3px solid var(--sis-y);color:var(--sis-ink)}',
    '.sis-kc-b b{font-size:22px;line-height:1.1;color:var(--sis-cd);font-weight:800}.sis-kc-b small{font-size:11px;color:var(--sis-mu)}',
    '.sis-kc.sis-dim .sis-kc-b{border-color:var(--sis-ln);opacity:.55}.sis-kc.sis-win .sis-kc-b{box-shadow:0 0 0 6px rgba(240,168,0,.25),0 8px 20px rgba(240,168,0,.35)}',
    '.sis-kc .sis-kc-win{position:absolute;top:-10px;left:50%;transform:translateX(-50%);background:var(--sis-y);color:#fff;font-size:11px;font-weight:800;padding:2px 10px;border-radius:999px;white-space:nowrap}',
    '.sis-conf{position:absolute;inset:0;pointer-events:none;overflow:hidden;z-index:2}.sis-conf i{position:absolute;top:-12px;width:8px;height:14px;border-radius:2px;animation:sisfall 1.6s ease-in forwards}',
    '.sis-res{animation:sisup2 .35s ease-out}.sis-res h4{margin:4px 0 10px;font-size:18px;font-weight:800;color:var(--sis-cd)}',
    '.sis-fab{position:fixed;right:16px;bottom:96px;z-index:2147481000;width:72px;height:72px;border-radius:50%;background:var(--sis-p);border:3px solid #fff;color:#fff;cursor:pointer;box-shadow:0 8px 20px rgba(99,55,131,.4);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:0;padding:0;font-family:inherit}',
    '.sis-fab .sis-ic{width:30px;height:30px;color:#ffd36b}.sis-fab span{font-size:12px;font-weight:800;line-height:1.1}',
    '.sis-fab em{position:absolute;bottom:-8px;left:50%;transform:translateX(-50%);background:var(--sis-c);color:#fff;font-style:normal;font-size:10px;font-weight:700;padding:1px 8px;border-radius:999px;white-space:nowrap}',
    '.sis-fab:before{content:"";position:absolute;inset:-3px;border-radius:50%;border:3px solid var(--sis-p);animation:sisring 2s ease-out infinite}',
    /* 下部の送料バー */
    '.sis-skel{aspect-ratio:3/4;border-radius:10px;background:linear-gradient(90deg,#f4eff6 25%,#fbf8fc 50%,#f4eff6 75%);background-size:200% 100%;animation:sisSk 1.2s linear infinite}@keyframes sisSk{to{background-position:-200% 0}}',
    '.sis-shipfix{position:fixed;left:0;right:0;bottom:0;z-index:2147481500;background:#fff;border-top:1px solid var(--sis-ln);box-shadow:0 -6px 20px rgba(46,36,51,.1);animation:sisup3 .3s ease-out}',
    '.sis-ship{display:flex;align-items:center;gap:14px;max-width:1200px;margin:0 auto;padding:10px 56px 10px 16px}',
    '.sis-ship-ic{width:44px;height:44px;border-radius:50%;background:var(--sis-cl);color:var(--sis-cd);display:flex;align-items:center;justify-content:center;flex:none}.sis-ship-ic .sis-ic{width:24px;height:24px}',
    '.sis-ship-ic.sis-done{background:var(--sis-gl);color:#05964a}',
    '.sis-ship-m{flex:1;min-width:0}.sis-ship-t{font-size:15px;font-weight:700;line-height:1.4}.sis-ship-t b{color:var(--sis-cd);font-size:19px}',
    '.sis-trk{position:relative;height:8px;border-radius:99px;background:var(--sis-cl);margin:6px 0 2px}.sis-trk i{position:absolute;left:0;top:0;bottom:0;border-radius:99px;background:var(--sis-c)}',
    '.sis-trk u{position:absolute;top:50%;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:#fff;border:3px solid var(--sis-c);text-decoration:none}',
    '.sis-trk-l{display:flex;justify-content:space-between;font-size:11px;color:var(--sis-mu)}',
    '.sis-ship-r2{margin-top:4px}.sis-ship-r2 .sis-ship-t{font-size:13px}.sis-ship-r2 .sis-ship-t b{font-size:16px;color:var(--sis-p)}.sis-sp .sis-ship-r2 .sis-ship-t{font-size:12px}.sis-sp .sis-trk{margin:4px 0 1px}',
    '.sis-shipfix .sis-x{top:50%;transform:translateY(-50%);right:8px;background:transparent}',
    /* 画面下・右下のお知らせ */
    '.sis-toast{position:fixed;left:50%;transform:translateX(-50%);bottom:16px;z-index:2147482000;width:calc(100% - 24px);max-width:560px;background:#fff;border-radius:18px;box-shadow:var(--sis-sh);padding:14px 48px 14px 14px;display:flex;gap:12px;align-items:center;animation:sisup .3s ease-out;border:1px solid var(--sis-ln)}',
    '.sis-thumbs{display:flex;flex:none}.sis-thumbs img{width:56px;height:56px;object-fit:cover;border-radius:12px;border:2px solid #fff;box-shadow:var(--sis-sh2);background:#f4f1f6}.sis-thumbs img+img{margin-left:-22px}',
    '.sis-tb{flex:1;min-width:0;font-size:13px;line-height:1.5}.sis-tb .sis-tt{font-size:15px;font-weight:800}.sis-tb .sis-ts{color:var(--sis-mu)}',
    '.sis-low{display:inline-flex;align-items:center;gap:4px;margin-top:4px;padding:2px 8px;border-radius:6px;background:var(--sis-rl);color:var(--sis-r);font-size:12px;font-weight:700}.sis-low .sis-ic{width:14px;height:14px}',
    '.sis-alert{position:fixed;right:16px;bottom:16px;z-index:2147482500;width:340px;max-width:calc(100% - 24px);background:#fff;border-radius:18px;box-shadow:var(--sis-sh);padding:12px 40px 14px 12px;display:flex;gap:12px;align-items:center;animation:sisslide .35s cubic-bezier(.2,.9,.3,1.2);transition:opacity .4s,transform .4s;border:1px solid var(--sis-ln);overflow:hidden;text-decoration:none!important;color:var(--sis-ink)!important}',
    '.sis-alert img{width:64px;height:64px;object-fit:cover;border-radius:12px;flex:none;background:#f4f1f6}',
    '.sis-alert .sis-tb .sis-tt{font-size:13px;font-weight:700;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}',
    '.sis-alert .sis-why{font-size:14px;font-weight:800;margin-top:2px}.sis-alert .sis-why.r{color:var(--sis-r)}.sis-alert .sis-why.c{color:var(--sis-cd)}.sis-alert .sis-why.g{color:#05964a}',
    '.sis-alert .sis-timer{position:absolute;left:0;bottom:0;height:3px;background:var(--sis-c);animation:sistimer linear forwards}',
    '.sis-alert .sis-x{top:6px;right:6px;width:32px;height:32px;line-height:32px;font-size:18px}',
    /* セクション・商品カード */
    '.sis-sec{margin:24px auto;max-width:1200px;padding:20px;border-radius:20px;background:#fff;border:1px solid var(--sis-ln);box-shadow:var(--sis-sh2)}',
    '.sis-sh{display:flex;align-items:center;gap:12px;margin:0 0 14px}',
    '.sis-sh-ic{width:40px;height:40px;border-radius:12px;display:flex;align-items:center;justify-content:center;flex:none;background:var(--sis-tonel,var(--sis-cl));color:var(--sis-tone,var(--sis-cd))}.sis-sh-ic .sis-ic{width:22px;height:22px}',
    '.sis-sh-t{flex:1;min-width:0}.sis-sh-t h4{margin:0;font-size:18px;font-weight:800;line-height:1.4;color:var(--sis-ink)}.sis-sh-t small{display:block;font-size:12px;color:var(--sis-mu)}',
    '.sis-more{display:inline-flex;align-items:center;gap:2px;font-size:13px;font-weight:700;color:var(--sis-p)!important;text-decoration:none!important;white-space:nowrap;min-height:44px}.sis-more .sis-ic{width:16px;height:16px}',
    '.sis-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:14px}',
    '.sis-grid.sis-4>:nth-child(n+5){display:none}',
    '.sis-card{display:flex;flex-direction:column;background:#fff;border-radius:14px;overflow:hidden;text-decoration:none!important;color:var(--sis-ink)!important;font-size:12px;position:relative;transition:transform .15s ease-out,box-shadow .15s}',
    '.sis-card:hover{transform:translateY(-3px);box-shadow:var(--sis-sh)}',
    '.sis-card .sis-im{position:relative;border-radius:14px;overflow:hidden;background:#f4f1f6}',
    '.sis-card img{width:100%;aspect-ratio:1/1;object-fit:cover;display:block}',
    '.sis-card .sis-bd{position:absolute;left:8px;top:8px;display:flex;flex-direction:column;gap:4px;align-items:flex-start}',
    '.sis-medal{width:32px;height:32px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;font-weight:800;color:#fff;background:var(--sis-p);box-shadow:var(--sis-sh2)}.sis-medal.m1{background:#E0A800}.sis-medal.m2{background:#9AA3AE}.sis-medal.m3{background:#C07A45}',
    '.sis-card .sis-cn{padding:8px 2px 0;line-height:1.5;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;min-height:3em}',
    '.sis-card .sis-cp{padding:2px 2px 0;font-weight:800;font-size:15px;color:var(--sis-ink)}.sis-card .sis-cp.sale{color:var(--sis-r)}.sis-card .sis-cp s{font-size:11px;color:var(--sis-mu);font-weight:400;margin-left:4px}',
    '.sis-card .sis-why2{font-size:11px;font-weight:700;color:var(--sis-p);padding:6px 2px 0}',
    '.sis-card .sis-add{display:flex;align-items:center;justify-content:center;gap:4px;margin:8px 0 2px;min-height:40px;border-radius:999px;border:1.5px solid var(--sis-c);color:var(--sis-cd);background:#fff;font-size:13px;font-weight:700;cursor:pointer;width:100%;font-family:inherit}.sis-card .sis-add:hover{background:var(--sis-c);color:#fff}',
    '.sis-guide{display:grid;grid-template-columns:repeat(3,1fr);gap:12px}',
    '.sis-gc{display:flex;gap:12px;align-items:flex-start;padding:16px;border-radius:16px;background:var(--sis-pl);text-decoration:none!important;color:var(--sis-ink)!important;transition:transform .15s}.sis-gc:hover{transform:translateY(-2px)}',
    '.sis-gc .sis-sh-ic{background:#fff;color:var(--sis-p)}.sis-gc b{display:block;font-size:15px}.sis-gc span{font-size:13px;color:var(--sis-mu)}',
    /* 商品ページの案内 */
    '.sis-hint{display:flex;align-items:center;gap:10px;margin:8px 0;padding:10px 12px;border-radius:12px;background:var(--sis-pl);font-size:13px;line-height:1.5;color:var(--sis-ink)}',
    '.sis-hint .sis-ic{color:var(--sis-p);width:22px;height:22px}.sis-hint b{color:var(--sis-p)}.sis-hint a{color:var(--sis-cd);font-weight:700}',
    '.sis-hint.sis-hc{background:var(--sis-cl)}.sis-hint.sis-hc .sis-ic,.sis-hint.sis-hc b{color:var(--sis-cd)}',
    '.sis-hint.sis-hr{background:var(--sis-rl)}.sis-hint.sis-hr .sis-ic,.sis-hint.sis-hr b{color:var(--sis-r)}',
    '.sis-memo-on{box-shadow:0 0 0 3px var(--sis-c)!important;border-radius:4px}',
    '.sis-badge{display:inline-flex;align-items:center;gap:6px;margin:6px 0;padding:4px 12px;border-radius:999px;background:var(--sis-r);color:#fff;font-size:13px;font-weight:800}',
    '.sis-badge:before{content:"";width:8px;height:8px;border-radius:50%;background:#fff;animation:sisblink 1.2s infinite}',
    '.sis-proof{margin:12px 0;border-radius:16px;border:1px solid var(--sis-ln);overflow:hidden;background:#fff}',
    '.sis-proof-h{display:flex;align-items:center;gap:6px;padding:8px 14px;background:var(--sis-pl);font-size:12px;font-weight:800;color:var(--sis-p)}',
    '.sis-proof ul{list-style:none;margin:0;padding:6px 14px}.sis-proof li{display:flex;align-items:center;gap:10px;padding:7px 0;font-size:14px;border-bottom:1px dashed var(--sis-ln)}.sis-proof li:last-child{border-bottom:0}',
    '.sis-proof li .sis-ic{width:22px;height:22px;color:var(--sis-p)}.sis-proof li b{font-size:17px;color:var(--sis-ink)}.sis-proof li.hot .sis-ic,.sis-proof li.hot b{color:var(--sis-r)}',
    '.sis-proof-f{padding:0 14px 8px;font-size:11px;color:var(--sis-mu)}',
    '.sis-coord{display:grid;grid-template-columns:240px 1fr;gap:20px;align-items:start}',
    '.sis-coord>a img{width:100%;border-radius:16px;display:block}',
    '.sis-coord .sis-grid{grid-template-columns:repeat(3,1fr)}',
    '.sis-sum{display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin:16px 0 0;padding:14px 16px;border-radius:16px;background:var(--sis-cl)}',
    '.sis-sum .sis-sum-p{font-size:13px}.sis-sum .sis-sum-p b{font-size:24px;color:var(--sis-cd);font-weight:800}',
    '.sis-xoff{display:inline-flex;align-items:center;gap:6px;margin-top:6px;padding:4px 10px;border-radius:8px;background:var(--sis-rl);color:var(--sis-r);font-size:12px;font-weight:800}',
    '.sis-rank{display:inline-flex;align-items:center;gap:6px;padding:4px 12px;border-radius:999px;background:var(--sis-p);color:#fff;font-weight:800;font-size:13px}.sis-rank .sis-ic{width:16px;height:16px;color:#ffd36b}',
    '.sis-note{font-size:12px;color:var(--sis-mu);margin-top:8px}',
    '.sis-chip{position:fixed;left:10px;bottom:10px;z-index:2147483600;padding:6px 12px;border-radius:999px;background:#fff;border:1px solid var(--sis-ln);font-size:12px;color:var(--sis-mu);cursor:pointer;box-shadow:var(--sis-sh2)}',
    '.sis-panel{position:fixed;left:10px;bottom:46px;z-index:2147483600;width:340px;max-height:70vh;overflow:auto;background:#fff;border:1px solid var(--sis-ln);border-radius:14px;padding:12px;font-size:12px;box-shadow:var(--sis-sh)}',
    '.sis-panel table{width:100%;border-collapse:collapse}.sis-panel td{padding:3px 4px;border-bottom:1px solid #f1f1f1;vertical-align:top}',
    '@keyframes sisfade{from{opacity:0}to{opacity:1}}@keyframes sispop{from{transform:scale(.9) translateY(10px);opacity:0}to{transform:none;opacity:1}}',
    '@keyframes sisup{from{transform:translate(-50%,24px);opacity:0}to{transform:translate(-50%,0);opacity:1}}@keyframes sisup2{from{transform:translateY(10px);opacity:0}to{transform:none;opacity:1}}@keyframes sisup3{from{transform:translateY(100%)}to{transform:none}}',
    '@keyframes sisring{0%{transform:scale(1);opacity:.7}100%{transform:scale(1.35);opacity:0}}@keyframes sisblink{50%{opacity:.25}}',
    '@keyframes sisslide{from{transform:translateX(40px);opacity:0}to{transform:none;opacity:1}}@keyframes sistimer{from{width:100%}to{width:0}}',
    '@keyframes sisfall{0%{transform:translateY(0) rotate(0)}100%{transform:translateY(520px) rotate(540deg);opacity:.2}}',
    /* スマホ */
    '.sis-sp #sis-strips{margin:8px auto;padding:0 10px;gap:6px}',
    '.sis-sp .sis-bnr{padding:10px 12px;gap:10px;flex-wrap:wrap;border-radius:12px}.sis-sp .sis-bnr-ic{width:36px;height:36px;border-radius:10px}.sis-sp .sis-bnr-t{font-size:14px}',
    '.sis-sp .sis-bnr-r{width:100%;justify-content:space-between;padding-left:46px}',
    '.sis-sp .sis-tiles b{min-width:32px;font-size:17px}',
    '.sis-sp .sis-sec{margin:16px 10px;padding:16px 12px;border-radius:16px}',
    '.sis-sp .sis-grid{display:flex;overflow-x:auto;scroll-snap-type:x mandatory;gap:10px;margin:0 -12px;padding:0 12px 4px;-webkit-overflow-scrolling:touch;scrollbar-width:none}',
    '.sis-sp .sis-grid::-webkit-scrollbar{display:none}.sis-sp .sis-grid>*{flex:0 0 42%;scroll-snap-align:start}.sis-sp .sis-grid.sis-4>:nth-child(n+5){display:flex}',
    '.sis-sp .sis-guide{grid-template-columns:1fr}',
    '.sis-sp .sis-coord{grid-template-columns:1fr}.sis-sp .sis-coord .sis-grid>*{flex-basis:38%}',
    '.sis-sp .sis-modal h3{font-size:20px}.sis-sp .sis-kc{width:88px;height:118px}',
    '.sis-sp .sis-fab{bottom:88px;width:64px;height:64px}.sis-sp .sis-fab .sis-ic{width:26px;height:26px}',
    '.sis-sp .sis-ship{padding:8px 44px 8px 12px;gap:10px}.sis-sp .sis-ship-ic{width:36px;height:36px}.sis-sp .sis-ship-t{font-size:13px}.sis-sp .sis-ship-t b{font-size:16px}.sis-sp .sis-ship .sis-btn{min-height:40px;padding:0 14px;font-size:13px}',
    '.sis-sp .sis-alert{left:12px;right:12px;width:auto}',
    '.sis-sp .sis-tk-r code{font-size:15px;letter-spacing:.02em}.sis-sp .sis-tk-r{gap:6px;padding:6px 8px 6px 12px}.sis-sp .sis-tk-r button{padding:0 10px}',
    '.sis-sp .sis-toast{flex-wrap:wrap;padding:12px 44px 12px 12px;gap:10px}.sis-sp .sis-toast .sis-thumbs img{width:48px;height:48px}.sis-sp .sis-toast .sis-tb{flex:1 1 calc(100% - 120px)}.sis-sp .sis-toast>.sis-btn{width:100%}',
    '.sis-sp .sis-sh-t h4{font-size:16px}.sis-sp .sis-sh{gap:10px}.sis-sp .sis-sh-ic{width:36px;height:36px}',
    '.sis-sp .sis-ship-t{white-space:normal;font-size:12.5px}.sis-sp .sis-trk-l{font-size:10px}.sis-ship .sis-btn{flex:none;white-space:nowrap}',
    /* v4：見出し・帯のアイコンを外す（作り物っぽさを消す）。くじのボタンだけ残す */
    '.sis-root .sis-ic{display:none}.sis-fab .sis-ic{display:inline-block}',
    '.sis-bnr-ic,.sis-sh-ic,.sis-mic,.sis-ship-ic{display:none!important}',
    '.sis-mhd{padding:24px 24px 18px}',
    /* v4：上部の帯（サイトのバナーに近い面の帯。白カード＋影はやめる） */
    '#sis-strips{gap:6px;margin:10px auto}',
    '.sis-bnr{background:var(--sis-tonel,var(--sis-cl));border:0;box-shadow:none;border-radius:10px;padding:10px 18px;gap:16px}',
    '.sis-bnr:before{display:none}',
    '.sis-bnr-k{display:inline-block;font-size:11px;letter-spacing:.06em;padding:1px 8px;border-radius:4px;background:var(--sis-tone,var(--sis-c));color:#fff!important;margin-bottom:2px}',
    '.sis-bnr-t{font-size:16px}.sis-bnr-t b{color:var(--sis-tone,var(--sis-cd))}',
    '.sis-bnr .sis-tiles b{background:#fff;color:var(--sis-tone,var(--sis-p));box-shadow:inset 0 0 0 1.5px var(--sis-tone,var(--sis-p))}.sis-bnr .sis-tiles i{color:var(--sis-tone,var(--sis-p))}',
    '.sis-bnr .sis-tk{--sis-holebg:var(--sis-tonel,var(--sis-cl))}',
    '.sis-sp .sis-bnr{padding:10px 12px}.sis-sp .sis-bnr-r{padding-left:0}.sis-sp .sis-bnr-t{font-size:14px}',
    /* v4：ヘッダーのバナーを2つに分ける（左＝今のバナー画像、右＝残り時間とコードのコピー） */
    '.sis-hsplit{display:flex;height:100%;background:#fff}.sis-hsplit>a{flex:0 0 auto;display:block;height:100%}.sis-hsplit>a img{height:100%;width:auto;display:block}',
    '.sis-hs-r{flex:1;display:flex;align-items:center;justify-content:center;gap:18px;padding:0 20px;background:var(--sis-pl);min-width:0}',
    '.sis-hs-r .sis-hs-t{font-size:13px;font-weight:700;color:var(--sis-p);line-height:1.4}.sis-hs-r .sis-hs-t b{display:block;font-size:18px;color:var(--sis-ink)}',
    '.sis-hs-code{display:flex;align-items:center;gap:8px;padding:6px 8px 6px 14px;border-radius:999px;background:#fff;border:2px dashed var(--sis-c)}.sis-hs-code code{font-family:inherit;font-size:18px;font-weight:800;letter-spacing:.06em;color:var(--sis-cd)}',
    '.sis-hs-code button{min-height:34px;padding:0 14px;border-radius:999px;border:0;background:var(--sis-c);color:#fff;font-weight:700;font-size:12px;cursor:pointer;font-family:inherit}',
    '.sis-hsplit-sp{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;background:var(--sis-pl)}.sis-hsplit-sp .sis-hs-t{font-size:11px;line-height:1.3}.sis-hsplit-sp .sis-hs-code{padding:3px 4px 3px 10px;gap:6px}.sis-hsplit-sp .sis-hs-code code{font-size:14px}.sis-hsplit-sp .sis-tiles b{min-width:24px;font-size:13px;padding:1px 2px}.sis-hsplit-sp .sis-tiles small{font-size:9px}.sis-hsplit-sp .sis-tiles i{padding-bottom:14px}',
    '.sis-sec.sis-ev{max-width:none;margin:0 0 8px;padding:0;border:0;border-radius:0;background:none;box-shadow:none}.sis-sp .sis-sec.sis-ev{padding:0 12px}.sis-evwrap .sis-evsub{text-align:center;margin:-6px 0 14px;font-size:12px;color:var(--sis-mu)}.sis-evwrap .sis-tabs{justify-content:center;flex-wrap:wrap}.sis-sp .sis-evwrap .sis-tabs{flex-wrap:nowrap;justify-content:flex-start}',
    '.sis-perk3{display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin:0 0 16px}.sis-perk3>div{position:relative;padding:12px 4px 10px;border-radius:14px;background:linear-gradient(180deg,#f0fbf4,#fff);border:1.5px solid #bfe9cf;text-align:center}',
    '.sis-perk3 small{display:block;font-size:10.5px;color:#4d6b57;font-weight:700;line-height:1.3;min-height:2.6em}.sis-perk3 b{display:block;margin-top:4px;font-size:20px;line-height:1.15;font-weight:900;color:#06a54b;letter-spacing:-.01em}.sis-perk3 b i{display:block;font-style:normal;font-size:12px;color:#1f7a45}',
    '.sis-perk3>div:nth-child(2) b,.sis-perk3>div:nth-child(3) b{font-size:15px;padding-top:4px}',
    '.sis-rk-gain{margin-top:6px;padding:6px 8px;border-radius:8px;background:#fff;font-size:11.5px}.sis-rk-gain b{color:var(--sis-p)}',
    '#sis-s-rank{display:block;padding:0;margin:0;background:none;border:0;box-shadow:none}#sis-s-rank:before,#sis-s-rank:after{display:none}.sis-rkbox-sp{margin:8px 12px;padding:12px 14px}.sis-rk-hd{display:flex;justify-content:space-between;align-items:center;margin:0 0 6px;font-size:13px}.sis-rk-hd b{color:var(--sis-p);font-size:15px}.sis-rk-hd a{font-size:12px;color:var(--sis-p)}',
    '.sis-alert-m{flex-direction:column;align-items:stretch;padding:12px 40px 12px 12px}.sis-alert-m .sis-tb{display:flex;flex-direction:column;gap:8px}.sis-alert-m .sis-ts{font-size:12px;font-weight:700;color:var(--sis-mu)}',
    '.sis-am{display:flex;gap:10px;align-items:center}.sis-am img{width:48px;height:48px}.sis-am .sis-tt{font-size:12px;font-weight:700;margin-top:2px;display:-webkit-box;-webkit-line-clamp:1;-webkit-box-orient:vertical;overflow:hidden}.sis-t-n{background:#f1eef3;color:var(--sis-mu)}.sis-alert-m .sis-am .sis-tt{-webkit-line-clamp:1;font-size:12px}.sis-sp .sis-alert-m .sis-am img{width:40px;height:40px}.sis-alert-m .sis-btn{margin-top:2px}',
    '.sis-wh{position:relative;width:280px;height:280px;margin:0 auto}.sis-wh-svg{width:100%;height:100%;display:block;filter:drop-shadow(0 8px 18px rgba(78,42,105,.3))}',
    '.sis-wh-ptr{position:absolute;left:50%;top:-6px;margin-left:-14px;width:0;height:0;border-left:14px solid transparent;border-right:14px solid transparent;border-top:26px solid #E8613F;z-index:2;filter:drop-shadow(0 2px 2px rgba(0,0,0,.25))}',
    '.sis-wh-go{position:absolute;left:50%;top:50%;width:64px;height:64px;margin:-32px 0 0 -32px;border-radius:50%;border:0;background:var(--sis-c);color:#fff;font-size:17px;font-weight:900;cursor:pointer;font-family:inherit;box-shadow:0 4px 12px rgba(232,97,63,.45);z-index:2}.sis-wh-go[disabled]{opacity:.85;cursor:default}',
    '.sis-wh-hd{padding:20px 24px 14px}.sis-wh-hd h3{font-size:19px}.sis-sp .sis-wh{width:250px;height:250px}.sis-sp .sis-res .sis-tk-r code{font-size:13px;letter-spacing:0}',
    '.sis-ship-a{margin-left:10px;font-size:12px;font-weight:700;color:var(--sis-p)!important;text-decoration:underline!important;white-space:nowrap}',
    '.sis-ship-k{display:inline-block;margin:0 0 2px;padding:1px 8px;border-radius:999px;background:#e7f8ee;color:#05964a;font-size:11px;font-weight:800}',
    '.sis-hs-code button{white-space:nowrap;flex:none}.sis-tk-r button{white-space:nowrap;flex:none}.sis-tk-r>span{min-width:0}',
    /* v4：左の「現在のランク」の下に特典と次のランクまでの金額 */
    '.sis-rkbox{margin:8px 0 12px;padding:10px 10px 12px;border-radius:10px;background:var(--sis-pl);font-size:12px;line-height:1.5}',
    '.sis-rkbox dl{margin:0 0 8px}.sis-rkbox dt{font-size:11px;color:var(--sis-mu)}.sis-rkbox dd{margin:0 0 4px;font-weight:700}',
    '.sis-rkbox .sis-rk-next{padding-top:8px;border-top:1px dashed var(--sis-pm)}.sis-rkbox .sis-rk-next b{color:var(--sis-cd);font-size:15px}',
    '.sis-rkbox .sis-trk{height:6px;background:#fff}.sis-rkbox .sis-trk i{background:var(--sis-p)}',
    '.sis-rkbox .sis-rk-warn{margin-top:6px;color:var(--sis-r);font-weight:700}',
    /* v4：Amazon型の売れ筋（タブ＋順位の札＋「◯で◯位」） */
    '.sis-tabs{display:flex;gap:6px;margin:0 0 12px;overflow-x:auto;scrollbar-width:none}.sis-tabs button{flex:none;min-height:36px;padding:0 16px;border-radius:999px;border:1px solid var(--sis-ln);background:#fff;color:var(--sis-ink);font-size:13px;font-weight:700;cursor:pointer;font-family:inherit}',
    '.sis-tabs button[aria-selected="true"]{background:var(--sis-p);border-color:var(--sis-p);color:#fff}',
    '.sis-grid.sis-g5{grid-template-columns:repeat(5,1fr)}',
    '.sis-rkmore{text-align:right;margin:6px 0 0}.sis-rkmore-a{display:inline-flex;align-items:center;gap:4px;min-height:36px;padding:0 2px;border:0;background:none;color:var(--sis-p);font-size:13px;font-weight:700;font-family:inherit;cursor:pointer}.sis-rkmore-a:hover{text-decoration:underline}.sis-rkmore-a span{font-size:15px;line-height:1}.sis-rkall{position:fixed;inset:0;z-index:2147482000;background:#fff;overflow-y:auto;-webkit-overflow-scrolling:touch}.sis-rkall-in{max-width:1000px;margin:0 auto;padding:0 16px 40px}.sis-rkall-hd{position:sticky;top:0;z-index:2;display:flex;align-items:center;justify-content:center;height:52px;background:#fff;border-bottom:1px solid var(--sis-ln);margin:0 -16px 12px}.sis-rkall-hd b{font-size:16px}.sis-rkall-x{position:absolute;right:8px;top:6px;width:40px;height:40px;border:0;background:none;font-size:26px;line-height:1;color:var(--sis-ink);cursor:pointer}.sis-rkall .sis-tabs{justify-content:center;flex-wrap:wrap}.sis-rkall-end{display:grid;grid-template-columns:repeat(5,1fr);gap:14px;margin-top:14px;text-align:center;color:var(--sis-mu);font-size:13px}',
    '.sis-sp .sis-rkall .sis-grid{display:grid;grid-template-columns:repeat(2,1fr);overflow:visible;margin:0;padding:0}.sis-sp .sis-rkall .sis-tabs{flex-wrap:nowrap;justify-content:flex-start}.sis-sp .sis-rkall-end{grid-template-columns:repeat(2,1fr)}.sis-sp .sis-rkall-in{padding:0 12px 32px}.sis-sp .sis-rkall-hd{margin:0 -12px 10px}',
    '.sis-rk{position:absolute;left:0;top:0;padding:3px 10px 3px 8px;background:var(--sis-c);color:#fff;font-weight:800;font-size:13px;border-radius:14px 0 10px 0}.sis-rk.r1{background:#E8613F}',
    '.sis-rk~.sis-bd{top:34px}',
    '.sis-best{display:inline-flex;align-items:center;gap:4px;margin:4px 0;padding:2px 8px;border-radius:4px;background:var(--sis-c);color:#fff;font-size:12px;font-weight:800;line-height:1.5}.sis-best span{font-weight:500}',
    '.sis-best-g{display:inline-block;margin:8px 0 4px;padding:4px 10px;border-radius:4px;background:var(--sis-cl);color:var(--sis-cd);font-size:13px;font-weight:800}',
    /* v4：一覧のサムネイルの在庫（メルカートの在庫記号 △・× をそのまま） */
    '.sis-stk{position:absolute;left:6px;bottom:6px;z-index:2;padding:2px 8px;border-radius:4px;font-size:11px;font-weight:800;color:#fff;background:var(--sis-r);pointer-events:none}.sis-stk.out{background:#6F6677}',
    /* v4：カゴ落ち表示の商品ごとの状態 */
    '.sis-crows{display:flex;flex-direction:column;gap:6px;margin:6px 0 0}.sis-crow{display:flex;align-items:center;gap:8px;font-size:12px}.sis-crow img{width:36px;height:36px;border-radius:6px;object-fit:cover;flex:none}',
    '.sis-crow .nm{flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.sis-st{flex:none;padding:1px 8px;border-radius:4px;font-size:11px;font-weight:800;color:#fff;background:var(--sis-r)}.sis-st.sale{background:var(--sis-c)}.sis-st.out{background:#6F6677}.sis-st.drop{background:#05964a}',
    '.sis-toast.sis-wide{align-items:flex-start}',
    /* v4：購入手続きでクーポンを入れたお知らせ */
    '.sis-ordnote{margin:8px 0;padding:10px 12px;border-radius:8px;background:var(--sis-cl);color:var(--sis-ink);font-size:13px;line-height:1.5}.sis-ordnote b{color:var(--sis-cd)}',
    /* v4：トップのスライダーに入れる「はじめての方へ」 */
    '.sis-onb{display:flex!important;flex-direction:column;justify-content:center;gap:24px;width:100%;height:100%;min-height:300px;padding:36px 44px;background:var(--sis-pl);text-decoration:none!important;color:var(--sis-ink)!important;box-sizing:border-box}',
    '.sis-onb h3{margin:0;font-size:36px;font-weight:800;line-height:1.3;color:var(--sis-p)}.sis-onb h3 small{display:block;font-size:14px;color:var(--sis-mu);font-weight:700;margin-bottom:6px}',
    '.sis-onb ol{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(3,1fr);gap:12px}.sis-onb li{background:#fff;border-radius:12px;padding:16px}.sis-onb li b{display:block;font-size:24px;color:var(--sis-cd);line-height:1.3}.sis-onb li span{font-size:13px;color:var(--sis-mu)}',
    '.sis-onb .sis-btn{align-self:flex-start}',
    '.sis-sp .sis-onb{padding:20px 16px;gap:12px;min-height:0}.sis-sp .sis-onb h3{font-size:20px}.sis-sp .sis-onb ol{grid-template-columns:1fr;gap:6px}.sis-sp .sis-onb li{padding:8px 12px}.sis-sp .sis-onb li b{font-size:15px;display:inline;margin-right:6px}.sis-onb>*{flex:none}.sis-sp .sis-onb{gap:8px;padding:12px 16px}.sis-sp .sis-onb h3{font-size:18px}.sis-sp .sis-onb h3 small{font-size:12px;margin-bottom:2px}.sis-sp .sis-onb li span{display:none}.sis-sp .sis-onb li b{font-size:14px}.sis-sp .sis-onb .sis-btn{min-height:0;height:auto;padding:8px 18px;font-size:13px;line-height:1.5}'
  ].join('\n');
  function style() { if (D.getElementById('sis-css')) return; var s = D.createElement('style'); s.id = 'sis-css'; s.textContent = css + (Q.get('sis_noanim') === '1' ? '\n.sis-root,.sis-root *,.sis-root:before,.sis-fab:before{animation:none!important;transition:none!important}' : ''); D.head.appendChild(s); D.documentElement.classList.add(SP ? 'sis-sp' : 'sis-pc'); }

  /* ---------- 部品 ---------- */
  var mainEl = function () { return D.querySelector('main.pane-main, main, .pane-main, #main, .pane-contents') || D.body; };
  var stripBox;
  function strip(id, o) { // 上部のバナー（o: tone, icon, kicker, title, sub, right）
    if (!stripBox) { stripBox = h('<div class="sis-root" id="sis-strips"></div>'); var m = mainEl(); m.insertBefore(stripBox, m.firstChild); }
    var old = D.getElementById('sis-s-' + id); if (old) old.remove();
    var html = typeof o === 'string' ? o : '<span class="sis-bnr-ic">' + ic(o.icon || 'spark') + '</span><div class="sis-bnr-tx">' + (o.kicker ? '<div class="sis-bnr-k">' + o.kicker + '</div>' : '') + '<div class="sis-bnr-t">' + o.title + '</div>' + (o.sub ? '<div class="sis-bnr-s">' + o.sub + '</div>' : '') + '</div>' + (o.right ? '<div class="sis-bnr-r">' + o.right + '</div>' : '');
    var el = h('<div class="sis-bnr sis-tone-' + ((o && o.tone) || 'sale') + '" id="sis-s-' + id + '">' + html + '</div>');
    var order = (C.strips || {}).order || ['source', 'countdown', 'rank', 'coupon', 'shipbar']; // 上にあるほど優先
    var after = null; [].slice.call(stripBox.children).forEach(function (c) { if (order.indexOf(c.id.replace('sis-s-', '')) < order.indexOf(id)) after = c; });
    stripBox.insertBefore(el, after ? after.nextSibling : stripBox.firstChild); SIS.active[id] = 'on';
    var max = (C.strips || {}).max || 2; // 上部の帯は優先順に最大◯本（多すぎると邪魔になるため）
    [].slice.call(stripBox.children).forEach(function (c, i) { c.style.display = i < max ? '' : 'none'; if (i >= max) SIS.active[c.id.replace('sis-s-', '')] = '枠の上限で非表示'; });
    return el;
  }
  function tiles(end) { return '<span class="sis-tiles" data-end="' + (+end) + '"></span>'; }
  function runTiles(root) { // カウントダウンのタイルを1秒ごとに更新
    [].slice.call(root.querySelectorAll('.sis-tiles[data-end]')).forEach(function (t) {
      var end = +t.getAttribute('data-end');
      function tk() {
        var s = Math.max(0, Math.floor((end - now()) / 1000)), d = Math.floor(s / 86400), p = function (n) { return String(n).padStart(2, '0'); };
        t.innerHTML = (d ? '<span><b>' + d + '</b><small>日</small></span>' : '') + '<span><b>' + p(Math.floor(s % 86400 / 3600)) + '</b><small>時間</small></span><i>:</i><span><b>' + p(Math.floor(s % 3600 / 60)) + '</b><small>分</small></span><i>:</i><span><b>' + p(s % 60) + '</b><small>秒</small></span>';
      }
      tk(); setInterval(tk, 1000);
    });
  }
  var modalOpen = false;
  function mhead(tone, icon, tag, title, img) { // img があれば貴社の実際のバナー画像を上に出す
    if (img) return '<div class="sis-mimg"><img src="' + esc(img) + '" alt=""></div><div class="sis-mhd sis-tone-' + tone + ' sis-mhd-s">' + (tag ? '<span class="sis-tag">' + tag + '</span>' : '') + '<h3>' + title + '</h3></div>';
    return '<div class="sis-mhd sis-tone-' + tone + '"><div class="sis-mic">' + ic(icon) + '</div>' + (tag ? '<span class="sis-tag">' + tag + '</span>' : '') + '<h3>' + title + '</h3></div>'; }
  function modal(id, html, opt) {
    if (modalOpen && !(opt && opt.force)) return null;
    modalOpen = true; SIS.active[id] = 'on';
    var ov = h('<div class="sis-root sis-ov" id="sis-m-' + id + '"><div class="sis-modal' + (opt && opt.cls ? ' ' + opt.cls : '') + '" role="dialog" aria-modal="true"><button class="sis-x" aria-label="閉じる">×</button>' + html + '</div></div>');
    function close(why) { ov.remove(); modalOpen = false; track(id, 'close', { sis_label: why || 'x' }); }
    ov.addEventListener('click', function (e) { if (e.target === ov) close('outside'); });
    ov.querySelector('.sis-x').onclick = function () { close('x'); };
    ov.querySelectorAll('[data-sis-close]').forEach(function (b) { b.onclick = function () { close(b.getAttribute('data-sis-close')); }; });
    D.body.appendChild(ov); runTiles(ov); bindCopy(ov, id); track(id, 'impression'); ov.sisClose = close; return ov;
  }
  function toast(id, html) {
    var old = D.getElementById('sis-t-' + id); if (old) old.remove();
    var el = h('<div class="sis-root sis-toast" id="sis-t-' + id + '"><button class="sis-x" aria-label="閉じる">×</button>' + html + '</div>');
    function fix(show) { var f = D.getElementById('sis-shipfix'); if (f) f.style.visibility = show ? '' : 'hidden'; } // 下部の送料バーと重ねない（トーストにも送料の残額が出る）
    el.querySelector('.sis-x').onclick = function () { el.remove(); fix(true); track(id, 'close'); };
    var n = 0;
    (function place() { // ポップアップが開いている間は出さず、閉じてから出す
      if ((SIS.popupPending || D.querySelector('.sis-modal')) && n++ < 120) return setTimeout(place, 1000);
      D.body.appendChild(el); fix(false); SIS.active[id] = 'on'; track(id, 'impression');
    })();
    return el;
  }
  function shead(o) { // セクションの見出し（o: tone, icon, title, sub, more:{href,label}）
    return '<div class="sis-sh sis-tone-' + (o.tone || 'sale') + '"><span class="sis-sh-ic">' + ic(o.icon || 'spark') + '</span><div class="sis-sh-t"><h4>' + o.title + '</h4>' + (o.sub ? '<small>' + o.sub + '</small>' : '') + '</div>' +
      (o.more ? '<a class="sis-more" href="' + esc(o.more.href) + '">' + esc(o.more.label || 'すべて見る') + ic('arrow') + '</a>' : '') + '</div>';
  }
  function section(id, html, where, pos) {
    var old = D.getElementById('sis-sec-' + id); if (old) old.remove();
    var el = h('<section class="sis-root sis-sec" id="sis-sec-' + id + '">' + html + '</section>');
    if (where && where.parentNode) { if (pos === 'before') where.parentNode.insertBefore(el, where); else if (pos === 'prepend') where.insertBefore(el, where.firstChild); else where.parentNode.insertBefore(el, where.nextSibling); }
    else { var m = mainEl(); m.appendChild(el); }
    SIS.active[id] = 'on'; track(id, 'impression'); return el;
  }
  function evSection(id, title, href, inner, sub) { // 新しい枠は、ミニバナー（FEATURE）の下に、イベントページの1つとして入れる（見出しは店舗のイベントと同じ部品）
    var ev = D.getElementById('block_of_event'), f2 = D.getElementById('block_of_free2') || D.getElementById('block_of_top_free2');
    var html = '<div class="block-top-event sis-evwrap"><h2 class="block-top-event--header">' + (href ? '<a href="' + esc(href) + '">' + title + '</a>' : title) + '</h2>' + (sub ? '<p class="sis-evsub">' + sub + '</p>' : '') + inner + '</div>';
    var el = ev ? section(id, html, ev, 'before') : f2 ? section(id, html, f2, 'after') : section(id, html, D.getElementById('block_of_top_body') || mainEl().firstElementChild, 'after');
    el.classList.add('sis-ev'); return el;
  }
  function card(g, opt) {
    opt = opt || {};
    var bd = (opt.rank ? '<span class="sis-medal' + (opt.rank <= 3 ? ' m' + opt.rank : '') + '">' + opt.rank + '</span>' : '') + (opt.badge || '') + (function () { if (!fOn('lowStock') || (SIS.abf || {}).lowStock === 'B') return ''; var t = stockText(g.code, g.low); return t && !/在庫/.test(opt.badge || '') ? '<span class="sis-tag sis-t-r">' + t + '</span>' : ''; })(); // 在庫わずかの表示は、在庫わずかバッジが動いている（出す側の）ときだけ
    var sale = g.orig && g.orig > g.price;
    return '<a class="sis-card" href="' + esc(g.href) + '" data-sis-goods="' + esc(g.code) + '"><div class="sis-im">' + (g.img ? '<img src="' + esc(g.img) + '" alt="' + esc(g.name) + '" onerror="var c=this.closest(\'.sis-card\');if(c)c.remove()">' : '<img alt="">') + (bd ? '<div class="sis-bd">' + bd + '</div>' : '') + '</div>' +
      (opt.why ? '<div class="sis-why2">' + esc(opt.why) + '</div>' : '') +
      '<div class="sis-cn">' + esc(g.name) + '</div><div class="sis-cp' + (sale ? ' sale' : '') + '">' + (g.price ? yen(g.price) : '') + (sale ? '<s>' + yen(g.orig) + '</s>' : '') + '</div>' +
      (opt.add ? '<button type="button" class="sis-add" data-sis-add="' + esc(g.code) + '">' + ic('cart') + 'カートに入れる</button>' : '') + '</a>';
  }
  function bindCopy(root, id) {
    [].slice.call(root.querySelectorAll('[data-sis-copy]')).forEach(function (b) {
      b.onclick = function (e) { e.preventDefault(); var v = b.getAttribute('data-sis-copy'); try { navigator.clipboard.writeText(v); } catch (x) {} b.textContent = 'コピー済み'; b.disabled = true; track(id, 'copy', { sis_label: v }); };
    });
  }

  /* ---------- 店舗データ（実データ） ---------- */
  var cartP = null;
  function headerCount() { var e = D.querySelector('.block-headernav--cart-count, .js-cart-count'); return e ? num(e.textContent) : null; }
  function parseCartPage(d) { // カート画面（PC・スマホ共通の部品名）から読む
    var items = [];
    d.querySelectorAll('.block-cart--goods-list-item').forEach(function (it) {
      var li = it.closest('.js-enhanced-ecommerce-item, li'); // スマホ版は数量の入力欄が商品名の枠の外（li の中）にある
      var box = it.closest('.block-cart--goods-list-item-container, .js-enhanced-ecommerce-item') || it.parentNode;
      var a = box.querySelector('a[href*="/shop/g/g"]') || it.closest('a[href*="/shop/g/g"]') || (li && li.querySelector('a[href*="/shop/g/g"]')) || (box.parentNode && box.parentNode.querySelector('a[href*="/shop/g/g"]'));
      var img = (box.parentNode || box).querySelector('.block-cart--goods-list-image img, img[src*="/img/goods/"]');
      var qEl = it.querySelector('.block-cart--goods-list-item-qty input, input[name*="qty"], select') || (li && li.querySelector('.block-cart--goods-list-item-qty input, input[name^="qty"]'));
      var vEl = it.querySelector('.block-cart--goods-list-item-comment');
      var price = num((it.querySelector('.block-cart--goods-list-item-price') || {}).textContent);
      var qty = qEl ? (num(qEl.value || qEl.textContent) || 1) : 1;
      items.push({ name: ((it.querySelector('.block-cart--goods-list-item-name') || {}).textContent || '').replace(/\s+/g, ' ').trim(), href: a ? a.getAttribute('href') : '', code: codeOf(a && a.getAttribute('href')),
        variation: vEl ? vEl.textContent.replace(/\s+/g, ' ').trim() : '', qty: qty, amt: price * qty, img: img ? img.getAttribute('src') : '' });
    });
    var subs = [].slice.call(d.querySelectorAll('.block-cart--subtotal-price')).map(function (e) { return num(e.textContent); }); // カートがグループ（例：セール品グループ）に分かれると小計も複数出る
    var sub = subs.reduce(function (a, b) { return a + b; }, 0);
    var total = sub || items.reduce(function (s, i) { return s + i.amt; }, 0);
    var snap = { items: items, total: total, groups: subs.length > 1 ? subs : null, count: items.reduce(function (s, i) { return s + i.qty; }, 0), at: Date.now() };
    var cp = ls('cartPrices') || {}; items.forEach(function (i) { if (i.code && i.qty && !cp[i.code]) cp[i.code] = Math.round(i.amt / i.qty); }); ls('cartPrices', cp); // 次の訪問で「値下がり」を出すため、入れたときの価格を覚える
    ls('cartSnap', snap); return snap;
  }
  function cart(force) {
    if (cartP && !force) return cartP;
    if (PAGE === 'cart') { cartP = Promise.resolve(parseCartPage(D)); return cartP; }
    cartP = get('/shop/js/cart.aspx', 6000).then(function (html) {
      var d = parseDoc('<div>' + html + '</div>'), items = [];
      d.querySelectorAll('.block-jscart--items').forEach(function (it) {
        var a = it.querySelector('.block-jscart--name a');
        items.push({ name: a ? a.textContent.trim() : '', href: a ? a.getAttribute('href') : '', code: codeOf(a && a.getAttribute('href')),
          variation: (it.querySelector('.variation-name') || {}).textContent || '', qty: num((it.querySelector('.block-jscart--qty') || {}).textContent) || 1,
          amt: num((it.querySelector('.block-jscart--amt') || {}).textContent) });
      });
      if (items.length) return { items: items, total: items.reduce(function (s, i) { return s + i.amt; }, 0), count: items.reduce(function (s, i) { return s + i.qty; }, 0) };
      // スマホ版は軽いカート断片が空で返るため、ヘッダーの点数と、カート画面で読んだ内容を使う
      var hc = headerCount();
      if (!hc) return { items: [], total: 0, count: 0 };
      var snap = ls('cartSnap');
      if (snap && snap.count === hc && Date.now() - snap.at < 6 * 3600e3) return snap;
      return get('/shop/cart/cart.aspx', 8000).then(function (h2) { return parseCartPage(parseDoc(h2)); })
        .catch(function () { return snap && snap.count === hc && Date.now() - snap.at < 6 * 3600e3 ? snap : { items: [], total: 0, count: 0, error: true }; }); // カート画面が重いときは、前に読んだ中身を使う
    }).catch(function () { return { items: [], total: 0, count: 0, error: true }; });
    return cartP;
  }
  function addToCart(code) {
    stopAll(); // 裏の読み込みを止めてからカートに入れる
    var fd = new FormData(); fd.append('goods', code);
    return fetch('/shop/cart/cart.aspx', { method: 'POST', body: fd, credentials: 'include' }).then(function () { cartP = null; });
  }
  function listItems(doc) {
    var out = [], seen = {};
    doc.querySelectorAll('a[href*="/shop/g/g"]').forEach(function (a) {
      var code = codeOf(a.getAttribute('href')); if (!code || seen[code]) return;
      var img = a.querySelector('img'); if (!img) return;
      var box = a.parentNode, up = 0;
      while (box && box.parentNode && !/[￥¥]\s?[\d,]+/.test(box.textContent) && up++ < 6) box = box.parentNode;
      var txt = box.textContent.replace(/\s+/g, ' ');
      var nameEl = box.querySelector('[class*="goods-name"], [class*="--name"]');
      var name = (nameEl ? nameEl.textContent : img.getAttribute('alt') || '').replace(/\s+/g, ' ').split(/\s[（(]|[￥¥]/)[0].trim(); // 色・サイズ・価格の表記は除く
      var price = 0, orig = 0, re = /(通常価格\s*)?[￥¥]\s?([\d,]+)/g, m;
      while ((m = re.exec(txt))) { if (m[1]) orig = orig || num(m[2]); else if (!price) price = num(m[2]); }
      seen[code] = 1;
      out.push({ code: code, href: '/shop/g/g' + code + '/', name: name, price: price, orig: orig, img: img.getAttribute('data-src') || img.getAttribute('src'), sale: /通常価格/.test(txt) });
    });
    return out;
  }
  var goodsCache = {};
  function goodsInfo(code) {
    if (goodsCache[code]) return goodsCache[code];
    goodsCache[code] = get('/shop/g/g' + code + '/', 8000).then(function (html) {
      var d = parseDoc(html);
      var og = d.querySelector('meta[property="og:image"]');
      var gi = d.querySelector('.block-goods-gallery img, .block-goods-detail img');
      var img = og ? og.getAttribute('content') : gi ? gi.getAttribute('src') : '';
      var name = ((d.querySelector('.block-goods-name, h1') || {}).textContent || '').replace(/\s+/g, ' ').trim();
      var ca = d.querySelector('.block-color--item.active'), color = ca ? ca.getAttribute('title') || '' : '';
      var size = ((d.querySelector('.block-size--item.active') || {}).textContent || '').trim();
      var stock = ((d.querySelector('#spec_stock_msg') || {}).textContent || '').trim();
      if (/^\d+$/.test(stock)) { QTY[code] = +stock; stock = symOf(+stock); } // 実数表示の商品ページ：数字を記録して記号に戻す
      return { code: code, href: '/shop/g/g' + code + '/', name: name, color: color, size: size, img: img,
        price: num((d.querySelector('.block-goods-price--price') || {}).textContent), orig: num((d.querySelector('.block-goods-price--default-price') || {}).textContent), stock: stock, low: /△|残りわずか/.test(stock), soldout: /×|在庫なし|売り切れ/.test(stock) };
    }).catch(function () { return null; });
    return goodsCache[code];
  }
  function goodsFast(code) { // ランキング用：30分以内に見た商品は取り直さない（ページがない商品も含む）。6時間以内なら前回の結果を先に出して裏で取り直す
    var m = ls('gi') || {}, x = m[code], age = x ? Date.now() - x.t : 1e12;
    function fetchIt() { return goodsInfo(code).then(function (g) { { var mm = ls('gi') || {}; mm[code] = { g: g, t: Date.now() }; var ks = Object.keys(mm); if (ks.length > 200) ks.sort(function (p, q) { return mm[p].t - mm[q].t; }).slice(0, ks.length - 200).forEach(function (k) { delete mm[k]; }); ls('gi', mm); } return g; }); }
    if (age < 1800e3) return Promise.resolve(x.g); // 30分を過ぎたら取り直す（売り切れた商品を古い結果のまま出さない）
    return fetchIt();
  }
  function saleCount() { return get(SHOP.salePage, 8000).then(function (html) { return num((parseDoc(html).querySelector('.pager-count') || {}).textContent); }).catch(function () { return 0; }); }
  function bindAdd(root) {
    root.querySelectorAll('[data-sis-add]').forEach(function (b) {
      b.onclick = function (e) {
        e.preventDefault(); e.stopPropagation(); b.disabled = true; b.textContent = '追加中…';
        track(root.id.replace(/^sis-(sec|t|m)-/, ''), 'add_to_cart', { sis_label: b.getAttribute('data-sis-add') });
        addToCart(b.getAttribute('data-sis-add')).then(function () { L.href = '/shop/cart/cart.aspx'; });
      };
    });
  }

  /* ============================================================
     施策
     ============================================================ */
  var FX = {};

  /* 1. ポップアップ枠（優先度つき・全ポップアップ共通で1人◯時間に1回まで） */
  var PC = C.popup || {};
  function popupRecent() { var t = ls('popupAt'); return !!t && Date.now() - t < (PC.capHours || 24) * 3600e3; }
  function sitePopups() { // ポップアップ依頼シート →［ポップアップ反映］ツールが貴社サイトに置く /js/usr/sis_popup.js（5分だけ覚える）
    var c = ss('popRules'); if (c && Date.now() - c.t < 300e3) return Promise.resolve(c.r);
    return fetch(PC.siteUrl || '/js/usr/sis_popup.js', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.text(); })
      .then(function (t) { var j = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)), r = (j.rules || []).filter(function (q) { return q && q.id && q.type; }); ss('popRules', { t: Date.now(), r: r }); return r; })
      .catch(function () { return []; });
  }
  function freqBlocked(r) { // 頻度：day＝同じ人に24時間に1回（全ポップアップ共通）／visit＝来店ごとに1回／once＝その人には1回だけ
    if (r.freq === 'once') return !!ls('popOnce_' + r.id);
    if (r.freq === 'visit') return !!ss('popVisit_' + r.id);
    return popupRecent();
  }
  function deadlineById(id) { return activeDeadlines().filter(function (x) { return x.d.id === id; })[0]; }
  function popupContext() {
    var need = (PC.rules || []).some(function (r) { return r.cart != null; });
    return (need ? cart() : Promise.resolve(null)).then(function (c) { return { src: source(), visits: visits, isNew: isNew, cart: c, rank: (rankName() || Q.get('sis_rank') || '').trim() }; });
  }
  function ruleMatch(r, x) {
    if (r.off) return false;
    if (r.pages && r.pages.indexOf(PAGE) < 0) return false;
    if (r.source && r.source.indexOf(x.src) < 0) return false;
    if (r.notSource && r.notSource.indexOf(x.src) >= 0) return false;
    if (r.visitsMax && x.visits > r.visitsMax) return false;
    if (r.visitsMin && x.visits < r.visitsMin) return false;
    if (r.deadline && !deadlineById(r.deadline)) return false;
    if (r.from && now() < new Date(r.from)) return false;
    if (r.to && now() > new Date(r.to)) return false;
    if (r.cart === true && !(x.cart && x.cart.count)) return false;
    if (r.cart === false && x.cart && x.cart.count) return false;
    if (r.rank && !r.rank.some(function (n) { return x.rank.indexOf(n) >= 0; })) return false;
    if (r.type === 'coupon' && !coupon(r.coupon)) return false;
    return true;
  }
  function safeUrl(u, dflt) { u = String(u || ''); return /^(https:\/\/|\/(?!\/))/.test(u) ? u : dflt; } // ポップアップの遷移先・画像は https:// か同じサイト（/〜）だけ
  function pcd(end, btn) { // カウントダウンの帯（依頼シートの「カウントダウン」に✓）：赤い帯に時計、白い枠に終了までの残り時間、右に白いボタン
    return '<span class="sis-pcd"><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="13" r="8"></circle><path d="M12 9v4l2.5 2"></path><path d="M5 4 2.5 6.5M19 4l2.5 2.5"></path></svg>' +
      '<span class="sis-pcd-box"><span class="sis-pcd-in"><small>終了まであと</small><span class="sis-pcd-t" data-end="' + (+end) + '"></span></span></span>' +
      (btn === '' ? '' : '<span class="sis-pcd-bw"><span class="sis-pcd-go">' + esc(btn || '詳しく見る') + ' ›</span></span>') + '</span>';
  }
  function runPcd(m, close) { // 1秒ごとに残り時間を書き換え、0になったらポップアップを閉じる（終わったキャンペーンを出し続けない）
    var t = m.querySelector('.sis-pcd-t[data-end]'); if (!t) return;
    var end = +t.getAttribute('data-end'), p = function (n) { return String(n).padStart(2, '0'); }, iv;
    function tk() {
      if (!m.isConnected) return clearInterval(iv);
      var s = Math.max(0, Math.floor((end - now()) / 1000)), d = Math.floor(s / 86400);
      t.innerHTML = (d ? '<b>' + d + '</b>日' : '') + '<b>' + Math.floor(s % 86400 / 3600) + '</b>時間<b>' + p(Math.floor(s % 3600 / 60)) + '</b>分<b>' + p(s % 60) + '</b>秒';
      if (!s) { clearInterval(iv); close('end'); }
    }
    tk(); iv = setInterval(tk, 1000);
  }
  var POP = {
    line: function (r) {
      var v = ab('welcome');
      var head = v === 'B' ? 'セール・新作のお知らせを<br><em>LINEでいち早く</em>' : 'LINE友だち追加で<br><em>500円OFFクーポン</em>';
      return { tone: 'g', html: mhead('g', 'chat', '', head, r.img) + '<div class="sis-mbd">' +
        '<div class="sis-perk3"><div><small>友だち追加で</small><b>500<i>円OFF</i></b></div><div><small>お誕生月に</small><b>バースデー<i>クーポン</i></b></div><div><small>セール・新作の</small><b>お知らせ<i>いち早く</i></b></div></div>' +
        '<a class="sis-btn sis-line sis-block" href="' + esc(SHOP.lineUrl) + '" target="_blank" rel="noopener" data-sis="go">LINEで友だち追加</a>' +
        '<button class="sis-link" data-sis-close="later">今はしない</button></div>', goal: 'line_click' };
    },
    sale: function (r) {
      var dl = deadlineById(r.deadline), end = dl ? dl.end : null;
      var endTxt = end ? (end.getHours() === 0 ? (new Date(end - 1).getMonth() + 1) + '/' + new Date(end - 1).getDate() + ' 23:59' : (end.getMonth() + 1) + '/' + end.getDate() + ' ' + end.toTimeString().slice(0, 5)) : '';
      return { html: (r.img ? '<a class="sis-mimg" href="' + esc(r.url || SHOP.salePage) + '" data-sis="go"><img src="' + esc(r.img) + '" alt=""></a>' : mhead('sale', 'tag', '', esc(r.title || SHOP.saleName))) + '<div class="sis-mbd">' +
        (endTxt ? '<p style="margin:4px 0 8px;font-weight:700">終了まで</p><p style="margin:0 0 16px">' + tiles(end) + '</p>' : '') +
        (r.text ? '<p>' + esc(r.text) + '</p>' : '') +
        '<a class="sis-btn sis-block" href="' + esc(r.url || SHOP.salePage) + '" data-sis="go">' + esc(r.btn || 'セール会場を見る') + ic('arrow') + '</a>' +
        '<button class="sis-link" data-sis-close="later">閉じる</button></div>', goal: 'click' };
    },
    banner: function (r) { if (!safeUrl(r.img, '')) return null; // バナーが主役：バナー（と下の一言）のどこを押しても遷移先へ。閉じるは枠外右上の×だけ
      return { cls: 'sis-pban', html: '<a class="sis-pb" href="' + esc(safeUrl(r.url, SHOP.salePage || '/')) + '" data-sis="go"><img src="' + esc(safeUrl(r.img, '')) + '" alt="' + esc(r.alt || r.title || '') + '">' +
        (r.cd && r.to ? pcd(new Date(r.to), r.btn) : r.btn === '' ? '' : '<span class="sis-pb-go">' + esc(r.btn || '詳しく見る') + ' ›</span>') + '</a>', goal: 'click', end: r.cd && r.to ? new Date(r.to) : null };
    },
    coupon: function (r) {
      var c = coupon(r.coupon);
      return { html: mhead('sale', 'ticket', esc(r.tag || 'あなたへのクーポン'), esc(r.title || c.title || 'クーポン')) + '<div class="sis-mbd">' +
        '<p style="margin:0 0 12px">' + ticket(c) + '</p>' + (c.expiresLabel ? '<p class="sis-note" style="margin:0 0 14px">有効期限 ' + esc(c.expiresLabel) + '</p>' : '') +
        '<a class="sis-btn sis-block" href="' + esc(r.url || SHOP.salePage) + '" data-sis="go">お買い物を続ける' + ic('arrow') + '</a><button class="sis-link" data-sis-close="later">閉じる</button></div>', goal: 'click' };
    }
  };
  FX.popup = function (forced) {
    if (!forced && (PAGE === 'order' || PAGE === 'cart')) return;
    SIS.popupPending = true; // 判定中は下のトーストを待たせる
    Promise.all([popupContext(), sitePopups()]).then(function (z) {
      var x = z[0], rules = z[1].concat(PC.rules || []), r = null; // シートの行が先（上の行ほど優先）、そのあと設定ファイルの行
      if (typeof forced === 'string') r = rules.filter(function (q) { return q.id === forced || q.type === forced; })[0];
      if (!r) r = rules.filter(function (q) { return ruleMatch(q, x) && !freqBlocked(q); })[0];
      if (!r || !POP[r.type]) { SIS.popupPending = false; return; }
      setTimeout(function () {
        SIS.popupPending = false;
        var c = POP[r.type](r); if (!c) return;
        var m = modal('popup', c.html, { force: !!forced, cls: c.cls });
        if (!m) return; if (c.end) runPcd(m, m.sisClose); ls('popupAt', Date.now()); if (r.freq === 'once') ls('popOnce_' + r.id, 1); if (r.freq === 'visit') ss('popVisit_' + r.id, 1); track('popup', 'show', { sis_label: r.id });
        [].forEach.call(m.querySelectorAll('[data-sis="go"]'), function (go) { go.onclick = function () { track('popup', c.goal, { sis_label: r.id }); }; });
      }, forced ? 0 : (PC.delaySec || 3) * 1000);
    }).catch(function () { SIS.popupPending = false; });
  };
  FX.welcome = function (forced) { if (forced) FX.popup('line'); };

  /* 2. 離脱時ポップアップ */
  FX.exit = function (forced) {
    if (!forced && (PAGE === 'order' || PAGE === 'cart' || ss('exitShown'))) return;
    function fire() {
      if ((ss('exitShown') || popupRecent()) && !forced) return; ss('exitShown', 1);
      if (!forced && gate('exit')) return; // 出さない側：離れそうな動きをした時点で記録だけして終わる
      ls('popupAt', Date.now());
      Promise.all([cart(), saleCount()]).then(function (r) {
        return Promise.all(r[0].items.slice(0, 8).map(function (i) { return i.code ? goodsInfo(i.code) : Promise.resolve(null); }).concat([stockMap()])).then(function (gs) {
          r[0].items.slice(0, 8).forEach(function (it, k) { var g = gs[k]; if (g && g.img && !it.img) it.img = g.img; it.stk = g && g.soldout ? '在庫切れ' : stockText(it.code, g && g.low); });
          r[0].items.sort(function (p, q) { return stockRank(p.stk) - stockRank(q.stk); }); // 在庫が少ない商品を先頭に
          return r; });
      }).then(function (r) {
        var c = r[0], n = r[1], body;
        if (c.count > 0) {
          var rest = (SHOP.freeShipping || 0) - c.total;
          var lowN = c.items.filter(function (i) { return i.stk && i.stk !== '在庫切れ'; }).length;
          body = mhead('p', 'cart', '', lowN ? 'カートの商品が<em>在庫残りわずか</em>です' : 'カートに<em>' + c.count + '点</em>入っています') + '<div class="sis-mbd"><div class="sis-items">' +
            c.items.slice(0, 3).map(function (i) { return '<div class="sis-item">' + (i.img ? '<img src="' + esc(i.img) + '" alt="">' : '') + '<div>' + (i.stk ? '<span class="sis-tag sis-t-r">' + esc(i.stk) + '</span><br>' : '') + esc(i.name) + '<br><small>' + esc((i.variation || '').trim()) + '</small></div></div>'; }).join('') + '</div>' +
            (lowN ? '<p style="margin:0 0 10px;font-size:13px;color:var(--sis-r);font-weight:700">売り切れる前に、ご注文手続きへ</p>' : '') +
            (rest > 0 ? '<p style="margin:0 0 14px;font-weight:700">あと<b style="color:var(--sis-cd);font-size:20px"> ' + yen(rest) + ' </b>で送料無料</p>' : '<p style="margin:0 0 14px;font-weight:700;color:#05964a">送料無料ライン達成中です</p>') +
            '<a class="sis-btn sis-block" href="/shop/cart/cart.aspx" data-sis="go">' + ic('cart') + 'カートを見る（' + yen(c.total) + '）</a><button class="sis-link" data-sis-close="later">閉じる</button></div>';
        } else {
          body = mhead('sale', 'tag', '', esc(SHOP.saleName)) + '<div class="sis-mbd">' +
            (n ? '<p style="margin:0 0 16px">ただいま <b style="color:var(--sis-cd);font-size:26px">' + n + '</b> 点がセール価格です</p>' : '') +
            '<a class="sis-btn sis-block" href="' + esc(SHOP.salePage) + '" data-sis="go">セール会場を見る' + ic('arrow') + '</a><button class="sis-link" data-sis-close="later">閉じる</button></div>';
        }
        var m = modal('exit', body, { force: forced });
        if (m) m.querySelector('[data-sis="go"]').onclick = function () { track('exit', 'click', { sis_label: c.count ? 'cart' : 'sale' }); };
      });
    }
    if (forced) return fire();
    var armedAt = Date.now() + (SP ? 15000 : 8000);
    if (!SP) D.addEventListener('mouseout', function (e) { if (!e.relatedTarget && e.clientY <= 5 && Date.now() > armedAt) fire(); });
    else { var lastY = scrollY, lastT = Date.now(); addEventListener('scroll', function () { var t = Date.now(); if (t > armedAt && lastY - scrollY > 500 && t - lastT < 500) fire(); if (t - lastT > 300) { lastY = scrollY; lastT = t; } }, { passive: true }); }
  };

  /* 3. 流入元別の出し分け */
  function source() {
    var ttl = ((C.source || {}).ttlHours || 24) * 3600e3, st = ls('src');
    var u = (Q.get('sis_src') || Q.get('utm_source') || '').toLowerCase(), r = D.referrer.toLowerCase();
    var ext = r && r.indexOf(L.hostname) < 0;
    var fresh = /line/.test(u) || ext && /line\.me|liff/.test(r) ? 'line' : /insta|ig/.test(u) || ext && /instagram/.test(r) ? 'instagram' : /qr|store|shop|tenpo/.test(u) ? 'qr' : u ? 'other' : null;
    if (fresh) { st = { s: fresh, t: Date.now() }; ls('src', st); }
    return st && Date.now() - st.t < ttl ? st.s : 'other';
  }
  FX.source = function () {
    var s = source(), o = {
      line: { tone: 'g', icon: 'chat', kicker: 'LINEからお越しの方へ', title: '<b>' + esc(SHOP.saleName) + '</b> 開催中。トークでお知らせした商品もこちらから', right: '<a class="sis-btn sis-sm sis-line" href="' + esc(SHOP.salePage) + '">セール会場へ</a>' },
      instagram: { tone: 'p', icon: 'shirt', kicker: 'Instagramからお越しの方へ', title: '投稿で紹介したコーデは<b>スタッフおすすめコーデ</b>にまとめています', right: '<a class="sis-btn sis-sm sis-pur" href="' + esc(SHOP.coordPage) + '">コーデを見る</a>' },
      qr: { tone: 'p', icon: 'store', kicker: '店舗からお越しの方へ', title: 'WEBSHOPは<b>' + yen(SHOP.freeShipping) + '（税込）以上で送料無料</b>。店頭にないサイズ・カラーもこちらで', right: '<a class="sis-btn sis-sm sis-pur" href="' + esc(SHOP.newPage) + '">新作を見る</a>' }
    }[s];
    if (!o) return;
    var el = strip('source', o); track('source', 'impression', { sis_label: s });
    el.querySelectorAll('a').forEach(function (a) { a.onclick = function () { track('source', 'click', { sis_label: s }); }; });
  };

  /* 4. 入店時クーポン表示 */
  function coupon(id) {
    var c = (C.coupons || []).filter(function (x) { return x.id === id; })[0];
    if (!c) return null; if (c.code) return c; return DEMO ? c : null;
  }
  function ticket(c) { // クーポン券（左に割引額、右にコード）
    var v = String(c.value || ''), m = v.match(/^(\d[\d,]*)(.*)$/), pt = v.match(/^ポイント(\d+)倍$/);
    var left = pt ? '<b>' + pt[1] + '倍</b><small>ポイント</small>' : m ? '<b>' + esc(m[1]) + '</b><small>' + esc(m[2] || '') + '</small>' : '<b class="sis-tk-txt">' + esc(v || 'クーポン') + '</b>';
    return '<span class="sis-tk"><span class="sis-tk-l">' + left + '</span><span class="sis-tk-r"><span><small>クーポンコード</small>' +
      (c.code ? '<code>' + esc(c.code) + '</code></span><button type="button" data-sis-copy="' + esc(c.code) + '">コピー</button>' : '<code class="sis-pending">BOで発行後に表示</code></span>') + '</span></span>';
  }
  function myCoupons() { // ログイン中の会員が持っているクーポン（マイページ「クーポンの確認」の表をそのまま読む。誕生日・毎月のランククーポンなど）
    if (Q.get('sis_mycoupon')) { var p = Q.get('sis_mycoupon').split('|'); return Promise.resolve([{ code: p[0], title: p[1] || '', value: p[2] || '', until: p[3] || '', preview: true }]); }
    if (!rankName()) return Promise.resolve([]);
    var c = ss('myCoupons'); if (c && Date.now() - c.t < 30 * 60e3) return Promise.resolve(c.list);
    return get('/shop/customer/coupon.aspx', 8000).then(function (html) {
      var d = parseDoc(html), out = [];
      [].slice.call(d.querySelectorAll('table')).forEach(function (t) {
        var hd = [].slice.call(t.querySelectorAll('th')).map(function (x) { return x.textContent.replace(/\s+/g, ''); });
        var ic2 = hd.indexOf('クーポンコード'); if (ic2 < 0) return;
        var iname = hd.indexOf('クーポンイベント名'), ival = hd.indexOf('クーポン特典'), iper = hd.indexOf('有効期間');
        [].slice.call(t.querySelectorAll('tr')).forEach(function (tr) {
          var td = [].slice.call(tr.querySelectorAll('td')).map(function (x) { return x.textContent.replace(/\s+/g, ' ').trim(); });
          if (td.length < 3 || !td[ic2]) return;
          var per = td[iper] || '', m = per.match(/[～~]\s*(\d{4})\/(\d{1,2})\/(\d{1,2})/);
          out.push({ code: td[ic2], title: td[iname] || '', value: (td[ival] || '').replace(/\s*引き$/, 'OFF'), until: m ? (+m[2]) + '/' + (+m[3]) + 'まで' : '' });
        });
      });
      ss('myCoupons', { t: Date.now(), list: out }); return out;
    }).catch(function () { return []; });
  }
  FX.coupon = function (forced) {
    if (PAGE === 'order') return;
    var list = (C.coupons || []).filter(function (c) {
      if (/^(kuji|spin)/.test(c.id)) return false; // くじ・ルーレットの賞は帯に出さない
      if (c.inHeader) return false; // ヘッダーのバナーに出ているクーポンは帯に重ねない
      if (c.expires && now() > new Date(c.expires)) return false;
      if (c.audience === 'new' && !isNew) return false;
      if (c.audience === 'repeat' && isNew) return false;
      if (c.audience === 'guest' && (rankName() || D.getElementById('customer-rank'))) return false; // ログイン中の会員には会員登録の案内は出さない
      return c.code || c.url || DEMO; // コードのない案内（会員登録の特典など）はリンク付きで出す
    });
    myCoupons().then(function (mine) {
      if (mine.length) { // ①会員が持っているクーポン（誕生日・毎月のランククーポンなど）が最優先
        var m = mine[0];
        var el = strip('coupon', { tone: 'p', kicker: 'お持ちのクーポン' + (mine.length > 1 ? ' ' + mine.length + '枚' : ''), title: esc(m.title) + '　<b>' + esc(m.value) + '</b>', sub: (m.until ? esc(m.until) + '・' : '') + 'ご注文手続きの「利用可能なクーポンを表示」から選べます', right: ticket({ value: m.value, code: m.code }) });
        bindCopy(el, 'coupon'); track('coupon', 'impression', { sis_label: 'mine' }); return;
      }
      if (!list.length) return;
      var c = list[0]; // ②ログインしていない人には会員登録の特典など（設定にあるもの）
      var el2 = strip('coupon', { tone: 'sale', kicker: c.kicker || 'ご来店クーポン', title: esc(c.title || ''), sub: c.expiresLabel ? '有効期限 ' + esc(c.expiresLabel) + '・ご注文手続きでコードを入力' : (c.sub || ''), right: c.url ? '<a class="sis-btn sis-sm" href="' + esc(c.url) + '">' + esc(c.cta || '詳しく見る') + '</a>' : ticket(c) });
      bindCopy(el2, 'coupon'); track('coupon', 'impression', { sis_label: c.code || c.id });
    });
  };

  /* 4b. ヘッダーのバナーを2つに分ける（左＝今のバナー画像、右＝クーポンの残り時間とコードのコピー） */
  FX.headerSplit = function () {
    var cfg = C.headerSplit || {}; if (!cfg.on && !Q.get('sis_hsplit')) return;
    var key = cfg.bannerKey || '', box = SP ? null : D.querySelector(cfg.selector || '#header-news2');
    if (SP) { var im = [].slice.call(D.querySelectorAll('img')).filter(function (i) { return key && i.src.indexOf(key) >= 0; })[0]; box = im ? (im.closest('a') || im) : null; }
    if (!box) return;
    var c = (C.coupons || []).filter(function (x) { return x.code && x.code === (cfg.coupon || '') && (!x.expires || now() < new Date(x.expires)); })[0]; if (!c) return;
    var bg = SP ? 'x' : (getComputedStyle(box).backgroundImage.match(/url\("?([^")]+)"?\)/) || [])[1]; if (!bg) return;
    var link = box.closest('a') || box.querySelector('a'), href = link ? link.getAttribute('href') : (cfg.href || '');
    var end = c.expires ? new Date(c.expires) : null;
    var right = (end ? '<div class="sis-hs-t">' + esc(c.expiresLabel || '') + '　終了まで<b>' + tiles(end) + '</b></div>' : '') +
      '<div class="sis-hs-code"><code>' + esc(c.code) + '</code><button type="button" data-sis-copy="' + esc(c.code) + '">コピー</button></div>';
    if (!SP) {
      box.style.backgroundImage = 'none';
      box.innerHTML = ''; box.appendChild(h('<div class="sis-root sis-hsplit"><a href="' + esc(href || '#') + '"><img src="' + esc(bg) + '" alt=""></a><div class="sis-hs-r">' + right + '</div></div>'));
    } else {
      box.parentNode.insertBefore(h('<div class="sis-root sis-hsplit-sp">' + right + '</div>'), box.nextSibling);
    }
    runTiles(D.querySelector('.sis-hsplit, .sis-hsplit-sp')); bindCopy(D.querySelector('.sis-hsplit, .sis-hsplit-sp'), 'headerSplit');
    SIS.active.headerSplit = 'on'; track('headerSplit', 'impression', { sis_label: c.code });
  };

  /* 5. あと○円で送料無料・ノベルティのバー（カートに入れた人だけ、全ページの下に固定） */
  function bottomOffset() {
    var off = 0;
    [].slice.call(D.querySelectorAll('body *')).forEach(function (el) {
      if (el.closest('.sis-root')) return;
      var cs = getComputedStyle(el); if (cs.position !== 'fixed' || cs.display === 'none' || cs.visibility === 'hidden') return;
      var rc = el.getBoundingClientRect(); if (rc.width < innerWidth * 0.6 || rc.height > 160 || rc.bottom < innerHeight - 2) return;
      off = Math.max(off, innerHeight - rc.top);
    });
    return off;
  }
  FX.shipbar = function () {
    var cfg = C.shipbar || {};
    if (PAGE === 'order' || PAGE === 'cart' || ss('shipbarClosed')) return;
    Promise.all([cart(), readRank().then(function (r) { return r && !r.preview || Q.get('sis_hist') ? r && rankStatus(r) : null; })]).then(function (rr) {
      var c = rr[0], rs = rr[1];
      if (c.error || (!c.count && !cfg.showWhenEmpty)) return;
      if (gate('shipbar')) return;
      var free = SHOP.freeShipping || 0, nov = C.novelty || {};
      var rest = free - c.total, pct = Math.min(100, Math.round(c.total / free * 100));
      var bar = function (t, w, col) { return '<div class="sis-ship-t">' + t + '</div><div class="sis-trk"><i style="width:' + w + '%' + (col ? ';background:' + col : '') + '"></i><u style="left:' + w + '%' + (col ? ';border-color:' + col : '') + '"></u></div>'; };
      var shipRow = rest > 0 ? bar('あと <b>' + yen(rest) + '</b> で送料無料', pct) : '<div class="sis-ship-t" style="color:#05964a">送料無料 達成</div>';
      var rankRow = '';
      if (rs && rs.up && rs.amt != null) { // 次の会員ランクまで（この注文も足して計算）。この注文で上がる人には、その次のランクまでを出す
        var ranks = C.ranks || [], after = rs.amt + c.total, up = rs.up, upNow = '';
        while (up && after >= up.min) { upNow = up; up = ranks[ranks.indexOf(up) - 1]; }
        var perkA = '<a class="sis-ship-a" href="' + esc(SHOP.rankPage) + '" data-sis-rank>ランク特典</a>';
        var lead = upNow ? 'この注文で' + rs.nextLabel + 'に「' + esc(upNow.name) + '」。' : '';
        rankRow = up ? bar(lead + 'あと <b>' + yen(up.min - after) + '</b> で「' + esc(up.name) + '」' + perkA, Math.min(100, Math.round(after / up.min * 100)), 'var(--sis-p)')
          : '<div class="sis-ship-t">' + lead + '最上位ランクです' + perkA + '</div>';
      }
      var html = '<div class="sis-ship-m">' + shipRow + (rankRow ? '<div class="sis-ship-r2">' + rankRow + '</div>' : rest > 0 ? '<div class="sis-trk-l"><span>カート ' + yen(c.total) + '</span><span>' + yen(free) + '</span></div>' : '');
      if (nov.on) { var nr = nov.threshold - c.total; html += '<div class="sis-trk-l"><span>' + (nr > 0 ? 'あと ' + yen(nr) + ' で ' + esc(nov.label) : esc(nov.label) + ' 対象') + '</span></div>'; }
      html += '</div><a class="sis-btn sis-sm" href="/shop/cart/cart.aspx">' + ic('cart') + (SP ? 'カート' : 'カートを見る') + '</a>';
      if (cfg.position === 'top') { strip('shipbar', '<div class="sis-ship" style="padding:0;width:100%">' + html + '</div>'); }
      else {
        var old = D.getElementById('sis-shipfix'); if (old) old.remove();
        var el = h('<div class="sis-root sis-shipfix" id="sis-shipfix"><div class="sis-ship">' + html + '</div><button class="sis-x" aria-label="閉じる">×</button></div>');
        el.querySelector('.sis-x').onclick = function () { el.remove(); ss('shipbarClosed', 1); track('shipbar', 'close'); };
        var ra = el.querySelector('[data-sis-rank]'); if (ra) ra.onclick = function () { track('shipbar', 'click', { sis_label: 'rank_page' }); };
        D.body.appendChild(el); el.style.bottom = bottomOffset() + 'px'; SIS.active.shipbar = 'on';
        if (parseInt(el.style.bottom)) var iv = setInterval(function () { var cb = D.getElementById('cookieBox'); if (!cb || getComputedStyle(cb).display === 'none') { clearInterval(iv); setTimeout(function () { el.style.bottom = bottomOffset() + 'px'; }, 400); } }, 1500); // Cookie同意バーが消えたら下まで下げる
      }
      track('shipbar', 'impression', { sis_value: c.total });
    });
  };

  /* 6. 期限のカウントダウン（実在の期限だけ） */
  function activeDeadlines() {
    var t = now(), out = [];
    (C.deadlines || []).forEach(function (d) {
      if (d.rule === 'monthlyDays') {
        var day = t.getDate(); if (d.days.indexOf(day) < 0) return;
        var last = day; while (d.days.indexOf(last + 1) >= 0) last++;
        var end = new Date(t.getFullYear(), t.getMonth(), last, 0, 0, 0); end.setHours(d.endHour || 24);
        out.push({ d: d, end: end });
      } else if (d.end) { var e = new Date(d.end), s = d.start ? new Date(d.start) : null; if (t < e && (!s || t >= s)) out.push({ d: d, end: e }); }
    });
    (C.coupons || []).forEach(function (c) { if (c.code && c.expires) { var e = new Date(c.expires); if (now() < e) out.push({ d: { id: c.id, text: (c.value || '') + 'クーポン「' + c.code + '」' }, end: e }); } });
    return out;
  }
  FX.countdown = function () {
    if (PAGE === 'order') return;
    var list = activeDeadlines(); if (!list.length) return;
    list.sort(function (p, q) { return p.end - q.end; });
    var x = list[0];
    var md = (x.end.getMonth() + 1) + '/' + x.end.getDate();
    var endLabel = x.end.getHours() === 0 ? (new Date(x.end - 1).getMonth() + 1) + '/' + new Date(x.end - 1).getDate() + ' 23:59' : md + ' ' + x.end.toTimeString().slice(0, 5);
    var el = strip('countdown', { tone: 'sale', icon: 'clock', kicker: '終了まであと少し', title: esc(x.d.text) + '<span style="font-weight:500;color:var(--sis-mu)">　' + endLabel + ' まで</span>', right: tiles(x.end) + (x.d.url ? '<a class="sis-btn sis-sm" href="' + esc(x.d.url) + '">会場へ</a>' : '') });
    runTiles(el);
    var iv = setInterval(function () { if (x.end - now() <= 0) { el.remove(); clearInterval(iv); } }, 1000);
    track('countdown', 'impression', { sis_label: x.d.id });
  };

  /* 7. くじ演出 */
  FX.kuji = function (forced) {
    var prizes = (C.coupons || []).filter(function (c) { return /^kuji/.test(c.id) && (c.code || DEMO); });
    if (!prizes.length) return;
    var today = now().toISOString().slice(0, 10);
    if (!forced && (PAGE === 'order' || ls('kujiDay') === today)) return;
    function face(p) { var pt = String(p.value || '').match(/^ポイント(\d+)倍$/); if (pt) return '<b>' + pt[1] + '<span style="font-size:13px">倍</span></b><span style="font-size:11px;font-weight:700">ポイント</span>'; var m = String(p.value || '').match(/^(\d[\d,]*)(.*)$/); return m ? '<b>' + esc(m[1]) + '<span style="font-size:13px">' + esc(m[2]) + '</span></b>' : '<b style="font-size:18px">' + esc(p.value) + '</b>'; }
    function confetti(box) {
      var cols = ['#FF8363', '#633783', '#F0A800', '#06C755', '#FFD36B', '#E6DBEF'], c = h('<div class="sis-conf"></div>');
      for (var i = 0; i < 36; i++) { var e = D.createElement('i'); e.style.left = Math.random() * 100 + '%'; e.style.background = cols[i % cols.length]; e.style.animationDelay = (Math.random() * .5) + 's'; e.style.transform = 'rotate(' + (Math.random() * 360) + 'deg)'; c.appendChild(e); }
      box.appendChild(c); setTimeout(function () { c.remove(); }, 2600);
    }
    function open() {
      var cards = [0, 1, 2].map(function () { return '<button type="button" class="sis-kc" aria-label="くじを引く"><span class="sis-kc-in"><span class="sis-kc-f"><b>?</b><small>TAP</small></span><span class="sis-kc-b"></span></span></button>'; }).join('');
      var m = modal('kuji', mhead('y', 'gift', '本日1回', 'ご来店<em>くじ</em>') + '<div class="sis-mbd"><p style="margin:0 0 12px">気になる1枚をえらんでください。<b>ハズレなし</b>です</p><div class="sis-kuji">' + cards + '</div><div id="sis-kuji-r"></div></div>', { force: true });
      if (!m) return;
      var box = m.querySelector('.sis-modal');
      var btns = [].slice.call(m.querySelectorAll('.sis-kc'));
      btns.forEach(function (b, bi) {
        b.onclick = function () {
          if (m.dataset.done) return; m.dataset.done = 1; ls('kujiDay', today); var fb = D.getElementById('sis-fab-kuji'); if (fb) fb.remove();
          var sum = prizes.reduce(function (s, p) { return s + (p.weight || 1); }, 0), r = Math.random() * sum, win = prizes[0];
          for (var i = 0; i < prizes.length; i++) { r -= prizes[i].weight || 1; if (r <= 0) { win = prizes[i]; break; } }
          var others = prizes.filter(function (p) { return p !== win; });
          b.querySelector('.sis-kc-b').innerHTML = face(win) + '<small>あたり</small>'; b.classList.add('sis-open', 'sis-win');
          b.insertAdjacentHTML('beforeend', '<span class="sis-kc-win">あなたの賞</span>');
          setTimeout(function () { btns.forEach(function (o, oi) { if (o === b) return; var p = others.shift() || win; o.querySelector('.sis-kc-b').innerHTML = face(p) + '<small>ほかの賞</small>'; o.classList.add('sis-open', 'sis-dim'); }); }, 700);
          setTimeout(function () {
            confetti(box);
            ls('kujiWin', { code: win.code, value: win.value, exp: win.expires || null, t: Date.now() }); // ご注文手続きの画面でクーポン欄に自動で入れる
            m.querySelector('#sis-kuji-r').innerHTML = '<div class="sis-res"><h4>おめでとうございます！ ' + esc(win.value || 'クーポン') + '</h4><p style="margin:0 0 10px">' + ticket(win) + '</p><p class="sis-note" style="margin:0 0 14px"><b>ご注文手続きの画面で、クーポン欄に自動で入ります</b>（コピー不要）' + (win.expiresLabel ? '・有効期限 ' + esc(win.expiresLabel) : '') + '</p>' +
              '<a class="sis-btn sis-block" href="' + esc(SHOP.salePage) + '">このクーポンでお買い物' + ic('arrow') + '</a><button class="sis-link" data-sis-close="later">閉じる</button></div>';
            var cl = m.querySelector('#sis-kuji-r [data-sis-close]'); if (cl) cl.onclick = function () { m.sisClose('later'); };
            bindCopy(m, 'kuji'); track('kuji', 'draw', { sis_label: win.id });
          }, 900);
        };
      });
    }
    if (forced) return open();
    var kc = C.kuji || {};
    if (kc.auto !== false && PAGE !== 'cart' && ls('kujiAutoDay') !== today) setTimeout(function wait(n) { // 入店時に自動で開く（1日1回）。はじめての方ルーレットが出るときは待つ
      n = n || 0; if (ls('kujiDay') === today) return;
      if (SIS.spinShown) return; // ルーレットを出したページでは続けて出さない（次のページで出す）
      if (modalOpen || SIS.spinPending) { if (n < 16) setTimeout(function () { wait(n + 1); }, 500); return; }
      ls('kujiAutoDay', today); track('kuji', 'auto'); open();
    }, (kc.delaySec || 1.5) * 1000);
    var fab = h('<button class="sis-root sis-fab" id="sis-fab-kuji" aria-label="ご来店くじを引く">' + ic('gift') + '<span>くじ</span><em>1日1回</em></button>');
    fab.onclick = function () { track('kuji', 'fab_click'); open(); };
    D.body.appendChild(fab); SIS.active.kuji = 'on'; track('kuji', 'impression');
  };

  /* 7b. 購入手続き：くじで当たったクーポンをクーポン欄に入れておく（お客様はコピー・貼り付け不要） */
  FX.orderCoupon = function () {
    if (PAGE !== 'order') return;
    var ok = function (x) { return x && x.code && !(x.exp && now() > new Date(x.exp)) && !x.used; };
    var w = ok(ls('spinWin')) ? ls('spinWin') : ls('kujiWin'); if (!ok(w)) return; // はじめての方ルーレットの当たりを優先し、なければご来店くじ
    var inp = D.querySelector('input[name="coupon"]'); if (!inp || inp.value) return;
    inp.value = w.code; inp.dispatchEvent(new Event('input', { bubbles: true })); inp.dispatchEvent(new Event('change', { bubbles: true }));
    var note = h('<div class="sis-root sis-ordnote">' + (w.from === 'spin' ? 'はじめての方ルーレット' : 'ご来店くじ') + 'の <b>' + esc(w.value || 'クーポン') + '</b>（' + esc(w.code) + '）を入れてあります。使わない場合は消してください。</div>');
    (inp.closest('td, dd, div') || inp.parentNode).appendChild(note);
    SIS.active.orderCoupon = 'on'; track('orderCoupon', 'autofill', { sis_label: w.code });
  };
  /* 7c. 注文完了：この端末で買ったことを覚える／この訪問で触った施策を「購入」として送る */
  FX.orderDone = function () {
    if (PAGE !== 'order' || !/ご注文ありがとうございま|ご注文が完了|ご注文を受け付け/.test(D.body.textContent)) return;
    var om = D.body.textContent.match(/ご?注文番号[\s:：]*([0-9A-Za-z-]{4,})/);
    var done = ss('orderDone'); if (done && done === (om ? om[1] : 1)) return; ss('orderDone', om ? om[1] : 1); // 同じ注文の再読み込みでは送らない（同じ訪問の2件目の注文は送る）
    ls('bought', Date.now()); ['kujiWin', 'spinWin'].forEach(function (k) { var w = ls(k); if (w) { w.used = true; ls(k, w); } });
    var touched = ss('touched') || [];
    var groups = Object.keys(C.abFeatures || {}).filter(function (g) { return g.charAt(0) !== '_' && g !== 'all'; });
    track('session', 'purchase', { sis_label: touched.join(',') || 'none', sis_order: om ? om[1] : '', sis_ab: groups.map(function (g) { return g + ':' + abVariant(g); }).join(','), sis_unit: MID ? 'm' : 'd' }); // 管理画面の注文と突き合わせるため、注文番号と全テストの振り分けを送る
    sendSold(om ? om[1] : '');
    SIS.active.orderDone = 'on';
  };
  function sendSold(order) { // 注文で売れた商品コードと数量をGASへ（在庫わずかバッジの在庫数から引く）。メルカート標準のGA4購入イベントから読む
    if (!C.soldUrl) return;
    var it = null, tid = '';
    (window.dataLayer || []).forEach(function (x) { var a = x && (x[0] === 'event' ? x : null); if (a && a[1] === 'purchase' && a[2]) { it = a[2].items; tid = a[2].transaction_id || ''; } if (x && x.event === 'purchase' && x.ecommerce) { it = x.ecommerce.items; tid = x.ecommerce.transaction_id || ''; } });
    var items = (it || []).map(function (i) { return [String(i.item_id || ''), +i.quantity || 1]; }).filter(function (x) { return x[0]; });
    order = String(tid || order || ''); if (!items.length || !order) { SIS.active.sold = '購入データなし'; return; }
    var body = JSON.stringify({ env: C.soldEnv || 'prod', order: order, items: items });
    if (GA_DRY) { (SIS.ga = SIS.ga || []).push(['sold', C.soldUrl, body]); return; }
    try { fetch(C.soldUrl, { method: 'POST', body: body, mode: 'no-cors', keepalive: true }); } catch (e) {}
    ss('stk', null); SIS.active.sold = items.length + '件';
  }

  /* 7d. はじめての方ルーレット：1回だけ。当たったクーポンはご注文手続きで自動入力
     ・対象A（会員）：ログイン中で、マイページ「購入履歴」が0件（キャンセルを除く）
     ・対象B（未ログイン）：ログインしないままサイト内に spin.guestAfterSec 秒（見ている時間の合計）いた人。「会員登録・ログインで使える」と案内して会員登録へ
       すぐ出さないのは、会員なのにたまたまログアウトしていた人に「自分は使えない」と思わせないため。この端末で一度でもログインした人には出さない
     ・共通：この端末で注文したことがある人・一度回した人には出さない
     ・クーポン：config の coupons で id が spin- で始まるもの（管理画面で「1会員1回」「初回購入のみ」を付けて発行）
     ・spin.guaranteed=true のときは必ず特賞に止まる。false で各賞の weight の割合で抽選 */
  FX.welcomeSpin = function (forced) {
    var guest = false; // 未ログインで出すとき true（文言と案内先が変わる）
    var cfg = C.spin || {}, prizes = (C.coupons || []).filter(function (c) { return /^spin/.test(c.id); }); // 盤面に並べる賞（コードのない賞は飾りで、当たらない）
    var winnable = prizes.filter(function (c) { return c.code && (!cfg.guaranteed || c.top); });
    if (!winnable.length || PAGE === 'order' || PAGE === 'cart') return;
    if (!forced && ls('spinDone')) return;
    function open() {
      var segs = prizes.concat(prizes).slice(0, Math.max(6, prizes.length)), n = segs.length, step = 360 / n;
      var cols = ['#633783', '#FF8363', '#F5F0F9', '#FFF2EC'];
      var wedges = segs.map(function (p, i) {
        var a0 = (i * step - 90 - step / 2) * Math.PI / 180, a1 = ((i + 1) * step - 90 - step / 2) * Math.PI / 180, r = 140;
        var x0 = 150 + r * Math.cos(a0), y0 = 150 + r * Math.sin(a0), x1 = 150 + r * Math.cos(a1), y1 = 150 + r * Math.sin(a1);
        var mid = (i * step - 90) * Math.PI / 180, tx = 150 + 92 * Math.cos(mid), ty = 150 + 92 * Math.sin(mid);
        var fill = p.top ? '#F0A800' : cols[i % 4], fc = /^#F[0-9A-F]F/i.test(fill) ? '#4E2A69' : '#fff'; // 薄い面は濃い文字
        return '<path d="M150 150 L' + x0.toFixed(1) + ' ' + y0.toFixed(1) + ' A' + r + ' ' + r + ' 0 0 1 ' + x1.toFixed(1) + ' ' + y1.toFixed(1) + 'Z" fill="' + fill + '" stroke="#fff" stroke-width="2"/>' +
          '<g transform="rotate(' + (i * step) + ' ' + tx.toFixed(1) + ' ' + ty.toFixed(1) + ')"><text x="' + tx.toFixed(1) + '" y="' + (ty - 6).toFixed(1) + '" text-anchor="middle" font-size="11" font-weight="800" fill="' + fc + '">' + esc(p.rankLabel || '') + '</text>' +
          '<text x="' + tx.toFixed(1) + '" y="' + (ty + 10).toFixed(1) + '" text-anchor="middle" font-size="' + (String(p.value).length > 6 ? 12 : 15) + '" font-weight="900" fill="' + fc + '">' + esc(p.value) + '</text></g>';
      }).join('');
      var wheel = '<div class="sis-wh"><div class="sis-wh-ptr"></div><svg class="sis-wh-svg" viewBox="0 0 300 300" aria-hidden="true"><circle cx="150" cy="150" r="148" fill="#4E2A69"/>' + wedges +
        '<circle cx="150" cy="150" r="34" fill="#fff" stroke="#F0A800" stroke-width="4"/></svg><button type="button" class="sis-wh-go">回す</button></div>';
      var m = modal('welcomeSpin', '<div class="sis-mhd sis-tone-y sis-wh-hd"><span class="sis-tag">' + (guest ? '' : 'はじめての方限定・') + '1回だけ</span><h3>' + (guest ? '新規のお客様限定' : '会員登録ありがとうございます') + '<br><em>' + esc(cfg.title || 'ウェルカムルーレット') + '</em></h3></div>' +
        '<div class="sis-mbd">' + wheel + (cfg.note ? '<p class="sis-note" style="margin:6px 0 0">' + esc(cfg.note) + '</p>' : '') + '<div id="sis-spin-r"></div></div>', { force: true });
      if (!m) return;
      var svg = m.querySelector('.sis-wh-svg'), go = m.querySelector('.sis-wh-go'), box = m.querySelector('.sis-modal');
      go.onclick = function () {
        if (m.dataset.done) return; m.dataset.done = 1; go.disabled = true; ls('spinDone', Date.now());
        var win = winnable[0];
        if (!cfg.guaranteed) { var sum = winnable.reduce(function (s, p) { return s + (p.weight || 1); }, 0), r = Math.random() * sum; for (var i = 0; i < winnable.length; i++) { r -= winnable[i].weight || 1; if (r <= 0) { win = winnable[i]; break; } } }
        var idx = segs.indexOf(win), turns = Q.get('sis_noanim') === '1' ? 0 : 5;
        svg.style.transition = turns ? 'transform 4.2s cubic-bezier(.12,.75,.18,1)' : 'none';
        svg.style.transform = 'rotate(' + (turns * 360 - idx * step) + 'deg)';
        setTimeout(function () {
          confettiIn(box);
          ls('spinWin', { code: win.code, value: win.value, exp: win.expires || null, t: Date.now(), from: 'spin' }); // ご注文手続きの画面でクーポン欄に自動で入れる
          var cond = (win.expiresLabel ? '・有効期限 ' + esc(win.expiresLabel) : '') + (win.cond ? '・' + esc(win.cond) : '');
          m.querySelector('#sis-spin-r').innerHTML = '<div class="sis-res"><h4>' + esc(win.rankLabel || '') + ' ' + esc(win.value) + ' が当たりました！</h4><p style="margin:0 0 10px">' + ticket(win) + '</p>' +
            (guest
              ? '<p class="sis-note" style="margin:0 0 14px"><b>会員登録（無料）・ログインで使えます。</b>ご注文手続きの画面で、クーポン欄に自動で入ります' + cond + '</p>' +
                '<a class="sis-btn sis-block" href="' + esc(SHOP.entryPage || '/shop/customer/entry.aspx') + '" data-sis="go">会員登録してクーポンを使う' + ic('arrow') + '</a>' +
                '<a class="sis-link" href="' + esc(SHOP.loginPage || '/shop/customer/menu.aspx') + '" data-sis="login" style="display:block;margin-top:8px">会員の方はログインして使う</a>'
              : '<p class="sis-note" style="margin:0 0 14px"><b>ご注文手続きの画面で、クーポン欄に自動で入ります</b>' + cond + '</p>' +
                '<a class="sis-btn sis-block" href="' + esc(cfg.url || SHOP.salePage) + '" data-sis="go">このクーポンでお買い物' + ic('arrow') + '</a>') +
            '<button class="sis-link" data-sis-close="later">閉じる</button></div>';
          var cl = m.querySelector('#sis-spin-r [data-sis-close]'); if (cl) cl.onclick = function () { m.sisClose('later'); };
          var g2 = m.querySelector('#sis-spin-r [data-sis="go"]'); if (g2) g2.onclick = function () { track('welcomeSpin', 'click', { sis_label: guest ? 'entry' : win.id }); };
          var g3 = m.querySelector('#sis-spin-r [data-sis="login"]'); if (g3) g3.onclick = function () { track('welcomeSpin', 'click', { sis_label: 'login' }); };
          bindCopy(m, 'welcomeSpin'); track('welcomeSpin', 'draw', { sis_label: win.id });
        }, turns ? 4400 : 50);
      };
    }
    if (forced) { guest = Q.get('sis_guest') === '1'; return open(); } // 画面確認用：sis_show=welcomeSpin（未ログイン版は &sis_guest=1）
    if (ls('bought')) return; // この端末で注文したことがある
    function show() { SIS.popupPending = SIS.spinPending = SIS.spinShown = true; ls('popupAt', Date.now()); setTimeout(function () { SIS.popupPending = SIS.spinPending = false; open(); }, (cfg.delaySec || 1) * 1000); } // ほかのポップアップより先に出し、続けて出さない
    SIS.spinPending = true; // 出すかどうか決まるまで、ご来店くじの自動表示を待たせる
    var asGuest = Q.get('sis_as_guest') === '1'; // 画面確認用：ログイン中でも未ログインとして動かす（sis_spin_after=10 で10秒後に出す）
    readRank().then(function (r) {
      if (asGuest) r = null;
      if (r && !r.preview) { // A：ログイン中
        ls('member', Date.now()); // この端末は会員として使われたことがある
        if (ss('spinSeen')) { SIS.spinPending = false; return; } // 閉じた人には同じ訪問中は出さない
        return orderHistory().then(function (hist) { if (hist && hist.length === 0) { ss('spinSeen', 1); show(); } else SIS.spinPending = false; }); // 購入履歴0件の会員だけ
      }
      SIS.spinPending = false;
      // B：未ログイン。この端末で一度もログインしていない人が、ログインしないまま一定時間いたら出す
      if (cfg.guest === false || (ls('member') && !asGuest) || ss('spinSeen') || /^\/shop\/customer\//.test(location.pathname)) return; // 閉じた人には同じ訪問中は出さない
      var need = (+Q.get('sis_spin_after') || cfg.guestAfterSec || 45) * 1000, last = Date.now();
      var iv = setInterval(function () {
        var t = Date.now(), seen = (ss('spinDwell') || 0) + (D.hidden ? 0 : t - last); last = t; ss('spinDwell', seen); // ページをまたいで合計する（タブを閉じるとリセット）
        if (seen >= need && !modalOpen) { clearInterval(iv); guest = true; ss('spinSeen', 1); show(); }
      }, 1000);
    });
  };
  function confettiIn(box) {
    var cols = ['#FF8363', '#633783', '#F0A800', '#06C755', '#FFD36B', '#E6DBEF'], c = h('<div class="sis-conf"></div>');
    for (var i = 0; i < 48; i++) { var e = D.createElement('i'); e.style.left = Math.random() * 100 + '%'; e.style.background = cols[i % cols.length]; e.style.animationDelay = (Math.random() * .5) + 's'; e.style.transform = 'rotate(' + (Math.random() * 360) + 'deg)'; c.appendChild(e); }
    box.appendChild(c); setTimeout(function () { c.remove(); }, 2600);
  }

  /* 8. 会員ランク別UI */
  function rankName() { // ログイン中の会員ランク（文字、なければランク画像のalt）
    var e = D.getElementById('customer-rank'); if (!e) return '';
    var t = e.textContent.trim(); if (t) return t;
    var im = e.querySelector('img'); return im ? (im.getAttribute('alt') || '').trim() : '';
  }
  function readRank() {
    return new Promise(function (res) {
      if (Q.get('sis_rank')) return res({ name: Q.get('sis_rank'), preview: true });
      if (!D.getElementById('customer-rank') && D.readyState !== 'loading') return res(null); // ログインしていない
      var tries = 0; (function poll() {
        var t = rankName();
        if (t) return res({ name: t });
        if (++tries > 12) return res(null); setTimeout(poll, 250);
      })();
    });
  }
  /* 会員の購入金額（マイページ「購入履歴」の注文日と注文金額合計を足す。キャンセルは除く）。端末が違っても会員ごとに同じ */
  var histP = null;
  function orderHistory() {
    if (histP) return histP;
    if (Q.get('sis_hist')) { // 画面確認用：sis_hist=2026-09-10:12000,2026-10-05:8000
      histP = Promise.resolve(Q.get('sis_hist').split(',').map(function (s) { var p = s.split(':'); return { date: new Date(p[0] + 'T12:00:00+09:00'), amt: +p[1] }; })); return histP;
    }
    if (!rankName()) { histP = Promise.resolve(null); return histP; }
    var c = ss('hist'); if (c && Date.now() - c.t < 30 * 60e3) { histP = Promise.resolve(c.list.map(function (x) { return { date: new Date(x.d), amt: x.a }; })); return histP; }
    histP = get('/shop/customer/history.aspx', 8000).then(function (html) {
      var d = parseDoc(html), out = [];
      [].slice.call(d.querySelectorAll('table')).forEach(function (t) {
        var hd = [].slice.call(t.querySelectorAll('th')).map(function (x) { return x.textContent.replace(/\s+/g, ''); });
        var idt = hd.indexOf('注文日'), iam = hd.indexOf('注文金額合計'), ist = hd.indexOf('処理状態'); if (idt < 0 || iam < 0) return;
        [].slice.call(t.querySelectorAll('tr')).forEach(function (tr) {
          var td = [].slice.call(tr.querySelectorAll('td')).map(function (x) { return x.textContent.replace(/\s+/g, ' ').trim(); });
          var m = (td[idt] || '').match(/(\d{4})\/(\d{1,2})\/(\d{1,2})/); if (!m) return;
          if (ist >= 0 && /キャンセル|取消/.test(td[ist] || '')) return;
          out.push({ date: new Date(+m[1], +m[2] - 1, +m[3], 12), amt: num(td[iam]) });
        });
      });
      ss('hist', { t: Date.now(), list: out.map(function (x) { return { d: +x.date, a: x.amt }; }) }); return out;
    }).catch(function () { return null; });
    return histP;
  }
  function rankStatus(r) { // ランクは「過去3ヶ月の累計」で毎月1日に更新（会員ランクについて）。次の1日は「今月＋前の2ヶ月」で決まる前提
    var ranks = C.ranks || [], i = -1;
    ranks.forEach(function (x, k) { if (r.name.indexOf(x.name) >= 0 && i < 0) i = k; });
    if (i < 0) return Promise.resolve(null);
    return orderHistory().then(function (hist) {
      var t = now(), next = new Date(t.getFullYear(), t.getMonth() + 1, 1), from = new Date(t.getFullYear(), t.getMonth() - ((C.ranksWindowMonths || 3) - 1), 1);
      var amt = hist ? hist.filter(function (x) { return x.date >= from && x.date < next; }).reduce(function (s, x) { return s + x.amt; }, 0) : null;
      var me = ranks[i], up = ranks[i - 1], down = ranks[i + 1];
      var keep = amt != null ? Math.max(0, (me.min || 0) - amt) : null;
      return { me: me, up: up, down: down, amt: amt, toUp: up && amt != null ? Math.max(0, up.min - amt) : null, toKeep: keep, next: next, from: from, nextLabel: (next.getMonth() + 1) + '/1' };
    });
  }
  function perksOf(me) { // 会員ランクの特典（誕生日クーポンは全員にあるので、ランクの話には入れない）
    var p = [];
    if (me && me.monthly) p.push(['毎月のクーポン', me.monthly]);
    if (me && me.pointDay) p.push(['22・23日ポイント', me.pointDay]);
    return p;
  }
  FX.rank = function () {
    if (PAGE === 'order') return;
    readRank().then(function (r) { return r && rankStatus(r); }).then(function (st) {
      if (!st) return;
      var me = st.me, up = st.up, mine = perksOf(me), gain = up ? perksOf(up) : [];
      var nextTxt = up ? (st.amt != null ? '<div>' + st.nextLabel + 'の判定まで　あと <b>' + yen(st.toUp) + '</b> で「' + esc(up.name) + '」</div>' : '<div>次は「' + esc(up.name) + '」（3ヶ月で' + yen(up.min) + '以上）</div>') : '<div>最上位ランクです</div>';
      var pct = up && st.amt != null ? Math.min(100, Math.round(st.amt / up.min * 100)) : 0;
      var warn = st.toKeep ? '<div class="sis-rk-warn">このままだと' + st.nextLabel + 'に「' + esc(st.down ? st.down.name : '') + '」へ（維持まであと ' + yen(st.toKeep) + '）</div>' : '';
      var body = (mine.length ? '<dl>' + mine.map(function (p) { return '<dt>' + esc(p[0]) + '</dt><dd>' + esc(p[1]) + '</dd>'; }).join('') + '</dl>' : '') +
        '<div class="sis-rk-next">' + nextTxt + (pct || up ? '<div class="sis-trk"><i style="width:' + Math.max(pct, 2) + '%"></i></div><div class="sis-trk-l"><span>3ヶ月 ' + yen(st.amt || 0) + '</span><span>' + (up ? yen(up.min) : '') + '</span></div>' : '') +
        (gain.length ? '<div class="sis-rk-gain">「' + esc(up.name) + '」になると　' + gain.map(function (p) { return p[0] + ' <b>' + esc(p[1]) + '</b>'; }).join('・') + '</div>' : '') + warn + '</div>';
      // ①PC：左の「現在のランク」の下に入れる（メルカートのランク画像はそのまま）
      var rkEl = D.getElementById('customer-rank'), side = rkEl && rkEl.closest('.block-side-rank, .pane-left-menu, aside, .pane-side, [class*="left"]');
      var holder = rkEl ? (rkEl.closest('[class*="rank"]') && rkEl.closest('[class*="rank"]') !== rkEl ? rkEl.closest('[class*="rank"]') : rkEl) : null;
      if (!SP && holder && side) {
        var box = h('<div class="sis-root sis-rkbox" id="sis-rkbox">' + body + '</div>');
        holder.parentNode.insertBefore(box, holder.nextSibling); SIS.active.rank = 'サイドバー'; track('rank', 'impression', { sis_label: me.name }); return;
      }
      // ②スマホ：左の枠がないので、上部にPCと同じ中身のランク枠を出す
      strip('rank', '<div class="sis-rkbox sis-rkbox-sp"><div class="sis-rk-hd"><span class="sis-rk-nm">現在のランク <b>' + esc(me.name) + '</b></span><a href="' + esc(SHOP.rankPage) + '">特典一覧</a></div>' + body + '</div>');
      track('rank', 'impression', { sis_label: me.name });
    });
  };

  /* 04 会員ランクバー（部品は rankbar.js）。
     rankBar.audience が "ab" のとき：ログイン中の会員に出す。prod.abFeatures.rankBar（gate:true・unit:"member"）があればA/B（出す／出さない）に分ける。
       比べる対象＝ログイン中で、ランクと金額を読めた会員。両方の側で1訪問1回だけ記録し（eligible／holdout）、出さない側はそこで止める
     それ以外（"staff"）：テスト用の会員（config.staffMembers）でログインした端末にだけ読み込む。?sis_me=A を開いただけの端末と、お客様の端末では何も読み込まず、何も出さない */
  FX.rankBar = function () {
    var cfg = C.rankBar || {}; if (!cfg.on) return;
    var staffOnly = cfg.audience !== 'ab';
    if (staffOnly && !STAFFM) return; // 確認用の見本は、テスト用の会員でログインした端末にだけ出す。?sis_me=A を開いただけの端末には出さない（リンク1つで、ほかの人の画面に見本のランクを出せないように。2026-12-01 のメルカート指摘と同じ種類の穴を作らない）
    if (PAGE === 'order' && !/^\/shop\/order\/estimate\.aspx/i.test(P)) return; // 注文の流れでは、買い物かご（STEP1）と注文の確認（STEP3）にだけ出す。注文方法・完了・ログイン・会員登録には出さない
    var login = [].slice.call(D.scripts).some(function (x) { return !x.src && /user_id\s*:\s*['"][^'"]+['"]/.test(x.textContent); }); // いまログイン中か（rankbar.js と同じ見分け方）
    if (!staffOnly && !login) return; // 未ログインの人には読み込まない
    var s = D.createElement('script'); s.src = CDN + 'rankbar.js'; s.charset = 'utf-8'; s.async = true;
    s.onload = function () {
      var B = window.SISRankBar; if (!B) return;
      if (staffOnly) { B.trial(); SIS.active.rankBar = '確認中（関係者だけ）'; return; }
      B.read().then(function (st) {
        if (!st) { SIS.active.rankBar = '対象外（ランク・金額を読めない）'; return; }
        var d = B.decide(st.me, st.amt), state = B.stateOf(d);
        if (st.h && !cfg.history && d.next) { SIS.active.rankBar = '対象外（購入履歴からの金額は確認中）'; return; } // 購入履歴の合計は少なく出るおそれがあるので、「あと◯円」を出す場面では使わない。いちばん上まで届いた表示（少なく出ても届いている）だけ出す。rankBar.history を true にすると全部出す
        if (gate('rankBar')) { SIS.active.rankBar = '出さない側'; return; }
        var where = B.place(cfg.design || 'f', d, { spTop: cfg.spTop }); if (!where.length) { SIS.active.rankBar = 'このページには置き場所なし'; return; }
        SIS.active.rankBar = where.join('・') + '（' + state + '）';
        track('rankBar', 'impression', { sis_label: state });
        [].slice.call(D.querySelectorAll('.sis-rkb')).forEach(function (e) {
          var q = e.querySelector('.sis-rkb-q, .sis-rkb-w'), a = e.querySelector('.sis-rkb-l, .sis-rkb-t a');
          if (q) q.addEventListener('click', function () { track('rankBar', 'click', { sis_label: 'help' }); });
          if (a) a.addEventListener('click', function () { track('rankBar', 'click', { sis_label: 'rank_page' }); });
        });
      });
    };
    D.head.appendChild(s);
  };

  /* 9. 新規・リピーターでトップを変える */
  FX.newRepeat = function () {
    if (PAGE !== 'top') return Promise.resolve(false);
    var slider = D.getElementById('block_of_top_body') || mainEl().firstElementChild;
    return firstTimer().then(function (first) {
    if (first) {
      var nr = C.newRepeat || {};
      if ((nr.mode === 'slider' && !rankName() || Q.get('sis_onb') === 'slider') && window.jQuery && jQuery('#top-slider').hasClass('slick-initialized')) { // メインバナーの先頭に「はじめての方へ」を1枚足す
        var slide = '<div class="sis-root"><a class="sis-onb" href="/shop/pages/guide.aspx"><h3><small>はじめての方へ</small>drug store\'s WEBSHOPの3つのお得</h3><ol>' +
          '<li><b>' + yen(SHOP.freeShipping) + '以上で送料無料</b><span>商品代金（税込）の合計で判定</span></li><li><b>会員ランクで毎月クーポン</b><span>お買い物金額に応じてアップ</span></li><li><b>LINEで500円OFF</b><span>' + esc(SHOP.linePerk) + '</span></li></ol><span class="sis-btn sis-pur">ご利用ガイドを見る</span></a></div>';
        var hh = 0; jQuery('#top-slider .slick-slide:not(.slick-cloned)').each(function () { hh = Math.max(hh, this.offsetHeight); });
        jQuery('#top-slider').slick('slickAdd', slide, 0, true); jQuery('#top-slider').slick('slickGoTo', 0, true);
        if (hh) [].slice.call(D.querySelectorAll('#top-slider .sis-onb')).forEach(function (e) { e.style.height = hh + 'px'; }); // ほかのバナーと同じ高さにそろえる
        SIS.active.newRepeat = 'メインバナー'; track('newRepeat', 'impression', { sis_label: 'slider' }); return true;
      }
      evSection('newRepeat', 'はじめての方へ', '/shop/pages/guide.aspx',
        '<div class="sis-guide">' +
        '<a class="sis-gc" href="/shop/pages/guide.aspx#guide_07"><span class="sis-sh-ic">' + ic('truck') + '</span><div><b>' + yen(SHOP.freeShipping) + '以上で送料無料</b><span>商品代金（税込）の合計で判定します</span></div></a>' +
        '<a class="sis-gc" href="' + esc(SHOP.rankPage) + '"><span class="sis-sh-ic">' + ic('crown') + '</span><div><b>会員ランクで毎月クーポン</b><span>お買い物金額に応じてクーポン・ポイントがアップ</span></div></a>' +
        '<a class="sis-gc" href="' + esc(SHOP.linePage) + '"><span class="sis-sh-ic">' + ic('chat') + '</span><div><b>LINEで500円OFF</b><span>' + esc(SHOP.linePerk) + '</span></div></a>' +
        '</div>');
      return true;
    } else {
      var hist = D.getElementById('block_of_itemhistory');
      var mine = (ls('viewed') || []).slice(0, SP ? 4 : 4);
      if (!mine.length) return Promise.resolve(false);
      return Promise.all(mine.map(function (g) { return goodsInfo(g.code); })).then(function (arr) {
        arr = arr.filter(function (g) { return g && g.price && !g.soldout; });
        if (!arr.length) return false;
        var el = evSection('newRepeat', '前回チェックした商品', '', '<div class="sis-grid">' + arr.map(function (g) { return card(g); }).join('') + '</div>');
        el.querySelectorAll('a').forEach(function (a) { a.onclick = function () { track('newRepeat', 'click'); }; });
        return true;
      });
    }
    });
  };
  /* 「はじめての方」の判定：①ログイン中なら会員の購入履歴（端末をまたいで共通）を優先し、購入があれば出さない
     ②この端末で注文完了したことがあれば出さない ③ログインしていなければ、この端末の来店回数（設定の回数まで） */
  function firstTimer() {
    if (Q.get('sis_visit')) return Promise.resolve(Q.get('sis_visit') === 'new');
    if (ls('bought')) return Promise.resolve(false);
    return readRank().then(function (r) {
      if (!r) return isNew;
      return orderHistory().then(function (hist) { return hist ? hist.length === 0 : isNew; });
    });
  }

  /* 10. 閲覧カテゴリ別バナー ／ よく見るジャンルを上に並べ替え */
  var CB = C.catBanner || {};
  function stamp(key, id, name) { var all = ls(key) || {}; var c = all[id] || {}; if (!c.ts) { c.ts = []; for (var i = 0; i < (c.n || 0); i++) c.ts.push(c.t || Date.now()); delete c.n; delete c.t; } c.ts.push(Date.now()); c.ts = c.ts.slice(-30); if (name) c.name = name; all[id] = c; ls(key, all); }
  function countIn(c) { var w = (CB.windowDays || 14) * 864e5; var ts = c.ts; if (!ts) { ts = []; for (var i = 0; i < (c.n || 0); i++) ts.push(c.t); } return ts.filter(function (t) { return Date.now() - t < w; }).length; }
  function recordCategory() {
    var m = P.match(/^\/shop\/c\/(c\d+)/i);
    if (m) { var name = (D.title.split(/[|｜]/)[0] || '').replace(/\s*[:：].*$/, '').trim(); var h1 = D.querySelector('h1'); if (h1 && h1.textContent.trim().length < 20) name = h1.textContent.trim(); stamp('cats', m[1], name.split('/').pop()); }
    var e2 = P.match(/^\/shop\/e\/e([^/_]+)/i); if (e2) stamp('evs', e2[1]);
  }
  FX.catBanner = function () {
    recordCategory();
    if (PAGE !== 'top') return Promise.resolve(false);
    var cats = ls('cats') || {}, best = null;
    Object.keys(cats).forEach(function (k) { var n = countIn(cats[k]); if (n >= (CB.minViews || 2) && (!best || n > best.n)) best = { code: k, n: n, name: cats[k].name }; });
    if (!best) return Promise.resolve(false);
    return get('/shop/c/' + best.code + '_srd/', 8000).catch(function () { return get('/shop/c/' + best.code + '/'); }).then(function (html) {
      var items = uniqProduct(listItems(parseDoc(html)).filter(function (g) { return g.price; })).slice(0, 8);
      if (!items.length) return false;
      var el = evSection('catBanner', esc(best.name) + 'の新着', '/shop/c/' + best.code + '/', '<div class="sis-grid sis-4">' + items.map(function (g, i) { return card(g, { badge: i < 2 ? '<span class="sis-tag">NEW</span>' : '' }); }).join('') + '</div>');
      el.querySelectorAll('a').forEach(function (a) { a.onclick = function () { track('catBanner', 'click', { sis_label: best.code }); }; });
      return true;
    }).catch(function () { return false; });
  };
  FX.eventOrder = function () { // トップのイベント枠（セール・新作・定番など）を、その人がよく見ている順に並べ替える
    if (PAGE !== 'top' || CB.reorderEvents === false) return;
    var box = D.getElementById('block_of_event'); if (!box) return;
    var groups = [], cur = null;
    [].slice.call(box.children).forEach(function (el) { if (/block-top-event--header/.test(el.className)) { cur = { els: [], id: '' }; groups.push(cur); var a = el.querySelector('a[href*="/shop/e/"]'); cur.id = a ? (a.getAttribute('href').match(/\/shop\/e\/e([^/_]+)/) || [])[1] || '' : ''; } if (cur) cur.els.push(el); });
    if (groups.length < 2) return;
    var evs = ls('evs') || {}, mine = {};
    (ls('viewed') || []).concat(ls('interest') || []).forEach(function (v) { if (Date.now() - v.t < (CB.windowDays || 14) * 864e5) mine[pkey(v.code)] = 1; });
    groups.forEach(function (g, i) {
      g.i = i; g.score = countIn(evs[g.id] || {}) * 2;
      g.els.forEach(function (el) { el.querySelectorAll && el.querySelectorAll('a[href*="/shop/g/g"]').forEach(function (a) { if (mine[pkey(codeOf(a.getAttribute('href')))]) g.score++; }); });
    });
    if (!groups.some(function (g) { return g.score > 0; })) return;
    var sorted = groups.slice().sort(function (x, y) { return y.score - x.score || x.i - y.i; });
    if (sorted.every(function (g, i) { return g === groups[i]; })) return;
    sorted.forEach(function (g) { g.els.forEach(function (el) { box.appendChild(el); }); });
    SIS.active.eventOrder = sorted.map(function (g) { return g.id + ':' + g.score; }).join(' ');
    track('eventOrder', 'reorder', { sis_label: sorted[0].id });
  };

  /* 11. サイズ記憶 ／ 閲覧履歴の記録 */
  function goodsCat1() { var m = D.title.match(/[:：]\s*([^|｜]+?)\s*[|｜]/); return m ? m[1].trim() : 'all'; }
  FX.sizeMemo = function () {
    if (PAGE !== 'goods') return;
    var code = codeOf(P), cat = goodsCat1();
    var items = [].slice.call(D.querySelectorAll('.block-size--item'));
    var label = function (el) { return (el.textContent || '').replace(/\s+/g, '').trim(); };
    var active = items.filter(function (e) { return /\bactive\b/.test(e.className); })[0];
    var memo = (ls('size') || {})[cat];
    function save(sz) { var s = ls('size') || {}; s[cat] = sz; ls('size', s); }
    D.querySelectorAll('.block-add-cart--btn').forEach(function (b) { b.addEventListener('click', function () { if (active) { save(label(active)); track('sizeMemo', 'save', { sis_label: label(active) }); } }); });
    items.forEach(function (it) { it.addEventListener('click', function () { save(label(it)); }); });
    if (!memo || !items.length) return;
    var target = items.filter(function (e) { return label(e) === memo; })[0];
    var list = D.querySelector('.block-size--item-list') || (items[0] && items[0].parentNode);
    if (!target || !list) return;
    target.classList.add('sis-memo-on');
    var hint;
    var fromSw = ss('szFrom');
    if (active && label(active) === memo && fromSw && fromSw.to === code) { hint = h('<div class="sis-root sis-hint">' + ic('check') + '<span>いつものサイズ「<b>' + esc(memo) + '</b>」に切り替えました　<a href="' + esc(fromSw.from) + '?sis_szback=1">「' + esc(fromSw.size || '元のサイズ') + '」に戻す</a></span></div>'); ss('szFrom', null); }
    else if (active && label(active) === memo) hint = h('<div class="sis-root sis-hint">' + ic('check') + '<span>いつものサイズ「<b>' + esc(memo) + '</b>」を選んでいます（' + esc(cat) + '）</span></div>');
    else {
      var a = target.querySelector('a'), oc = (target.querySelector('[onclick]') || target).getAttribute('onclick') || '';
      var href = a ? a.getAttribute('href') : (oc.match(/location\.href\s*=\s*['"]([^'"]+)['"]/) || [])[1];
      var dis = /disable|soldout|nostock/.test(target.className);
      var auto = (C.sizeMemo || {}).autoSwitch, done = ss('szAuto') || {};
      if (auto && href && !dis && !done[pkey(code)]) { done[pkey(code)] = 1; ss('szAuto', done); ss('szFrom', { to: codeOf(href), from: P, size: label(active || {}), memo: memo }); track('sizeMemo', 'auto_switch', { sis_label: memo }); L.replace(href + (href.indexOf('?') < 0 ? '?' : '&') + 'sis_sz=1' + (L.search.indexOf('sis_') >= 0 ? '&' + L.search.slice(1).split('&').filter(function (kv) { return /^sis_/.test(kv) && !/^sis_sz/.test(kv); }).join('&') : '')); return; }
      hint = h('<div class="sis-root sis-hint">' + ic('ruler') + '<span>いつものサイズは「<b>' + esc(memo) + '</b>」です。' + (href && !dis ? '　<a href="' + esc(href) + '">「' + esc(memo) + '」に切り替える</a>' : '（このカラーは「' + esc(memo) + '」の在庫がありません）') + '</span></div>');
      var link = hint.querySelector('a'); if (link) link.onclick = function () { track('sizeMemo', 'switch', { sis_label: memo }); };
    }
    list.parentNode.insertBefore(hint, list); SIS.active.sizeMemo = 'on'; track('sizeMemo', 'impression', { sis_label: memo });
  };
  function curGoods() {
    var code = codeOf(P); if (!code) return null;
    return { code: code, name: ((D.querySelector('.block-goods-name') || {}).textContent || '').replace(/\s+/g, ' ').trim(), price: num((D.querySelector('.block-goods-price--price') || {}).textContent) };
  }
  function recordViewed() {
    if (PAGE !== 'goods') return;
    var g = curGoods(); if (!g) return;
    var v = (ls('viewed') || []).filter(function (x) { return x.code !== g.code && stem(x.code) !== stem(g.code); });
    v.unshift({ code: g.code, name: g.name, price: g.price, t: Date.now() }); ls('viewed', v.slice(0, 20));
  }
  function addInterest(g, kind) {
    var it = (ls('interest') || []).filter(function (x) { return !(x.code === g.code && x.kind === kind); });
    it.unshift({ code: g.code, name: g.name, price: g.price, kind: kind, t: Date.now() }); ls('interest', it.slice(0, 30));
  }
  function trackInterest() { // 長く見た・カートに入れた・お気に入りした商品を「気になる商品」として覚える
    if (PAGE !== 'goods') return;
    var g = curGoods(); if (!g) return;
    var need = ((C.interest || {}).dwellSec || 20) * 1000, seen = 0, last = Date.now(), done = false;
    var iv = setInterval(function () { var t = Date.now(); if (!D.hidden) seen += t - last; last = t; if (!done && seen >= need) { done = true; addInterest(g, 'dwell'); clearInterval(iv); } }, 1000);
    D.querySelectorAll('.block-add-cart--btn').forEach(function (b) { b.addEventListener('click', function () { addInterest(g, 'cart'); }); });
    D.querySelectorAll('.block-goods-favorite--btn, [class*="favorite--btn"]').forEach(function (b) { b.addEventListener('click', function () { addInterest(g, 'fav'); }); });
  }
  var saleSetP = null;
  function saleSet() { // セール会場（設定のsalePage）に載っている商品の一覧（セッション中は使い回す）
    if (saleSetP) return saleSetP;
    var cached = ss('saleSet'); if (cached && Date.now() - cached.t < 3600e3) return (saleSetP = Promise.resolve(cached.k));
    var base = SHOP.salePage.replace(/\/$/, ''), keys = {};
    saleSetP = [base + '/', base + '/?p=2', base + '/?p=3', base + '/?p=4'].reduce(function (pr, u) {
      return pr.then(function () { return get(u, 8000).then(function (h2) { listItems(parseDoc(h2)).forEach(function (x) { keys[pkey(x.code)] = 1; }); }).catch(function () {}); });
    }, Promise.resolve()).then(function () { ss('saleSet', { t: Date.now(), k: keys }); return keys; });
    return saleSetP;
  }
  /* 気になる商品のお知らせ（在庫残りわずか・セール終了間近・値下がり）を右下に数秒だけ出す */
  FX.interestAlert = function (forced) {
    var cfg = C.interest || {};
    if (PAGE === 'order') return;
    if (!forced && !FX.interestAlert.waited) { FX.interestAlert.waited = 1; return setTimeout(function () { FX.interestAlert(false); }, ((C.popup || {}).delaySec || 3) * 1000 + 1500); } // ポップアップの判定が済んでから
    var here = codeOf(P), days = (cfg.windowDays || 14) * 864e5;
    var list = (ls('interest') || []).filter(function (x) { return Date.now() - x.t < days; });
    Promise.all([cart(), stockMap()]).then(function (cc) { var c = cc[0];
      c.items.forEach(function (i) {
        var code = i.code || ((ls('viewed') || []).filter(function (v) { return v.name && i.name && v.name === i.name; })[0] || {}).code;
        if (code) list.unshift({ code: code, name: i.name, kind: 'cart', t: Date.now() });
      });
      var seenK = {}, uniq = [];
      list.forEach(function (x) { var k = pkey(x.code); if (!seenK[k] && k !== pkey(here)) { seenK[k] = 1; uniq.push(x); } });
      uniq = uniq.slice(0, cfg.maxItems || 6); if (!uniq.length) return;
      var shown = ls('alertSeen') || {}, cap = (cfg.capHours || 24) * 3600e3;
      var saleDl = activeDeadlines().filter(function (x) { return x.d.id === (cfg.saleDeadline || 'sale15') && x.end - now() < (cfg.saleEndHours || 48) * 3600e3; })[0];
      return Promise.all([Promise.all(uniq.map(function (x) { return goodsInfo(x.code); })), saleDl ? saleSet() : Promise.resolve({})]).then(function (r) {
        var infos = r[0], sale = r[1], pick = null;
        uniq.forEach(function (x, i) {
          var g = infos[i]; if (pick || !g) return;
          if (g.soldout && x.kind !== 'cart') return; // カートに入れた商品だけ「売り切れました」も知らせる（次は早めに買ってもらうため）
          var why = g.soldout ? 'gone' : stockText(x.code, /△|残りわずか/.test(g.stock)) ? 'low' : saleDl && sale[pkey(x.code)] ? 'saleEnd' : x.price && g.price && g.price < x.price ? 'drop' : null;
          if (!why || (!forced && shown[pkey(x.code) + why] && Date.now() - shown[pkey(x.code) + why] < cap)) return;
          pick = { x: x, g: g, why: why };
        });
        if (!pick) return;
        var from = { cart: 'カートに入れた', dwell: 'じっくり見ていた', fav: 'お気に入りの' }[pick.x.kind] || '気になっていた';
        var W = { gone: ['r', 'fire', 'このカラー・サイズは売り切れました', 'sis-t-r', '売り切れ'], low: ['r', 'fire', /残り\d点/.test(stockText(pick.x.code, true)) ? 'このカラー・サイズは' + stockText(pick.x.code, true) + 'です' : 'このカラー・サイズは在庫が残りわずかです', 'sis-t-r', stockText(pick.x.code, true)], saleEnd: ['c', 'clock', 'セール価格は' + (saleDl ? (new Date(saleDl.end - 1).getMonth() + 1) + '/' + new Date(saleDl.end - 1).getDate() : '') + ' 23:59まで', '', 'まもなく終了'], drop: ['g', 'tag', yen(pick.x.price - pick.g.price) + ' 値下がりしました', 'sis-t-g', '値下がり'] }[pick.why];
        var sec0 = forced ? 0 : (cfg.durationSec == null ? 5 : cfg.durationSec);
        var el = h('<a class="sis-root sis-alert" href="' + esc(pick.g.href) + '">' + (pick.g.img ? '<img src="' + esc(pick.g.img) + '" alt="">' : '') +
          '<div class="sis-tb"><span class="sis-tag ' + W[3] + '">' + ic(W[1]) + W[4] + '</span><div class="sis-ts" style="font-size:11px;margin-top:4px">' + from + '商品</div><div class="sis-tt">' + esc(pick.g.name) + '</div><div class="sis-why ' + W[0] + '">' + W[2] + '</div></div><button class="sis-x" aria-label="閉じる">×</button>' +
          (sec0 > 0 && !Q.get('sis_hold') ? '<span class="sis-timer" style="animation-duration:' + sec0 + 's"></span>' : '') + '</a>');
        el.querySelector('.sis-x').onclick = function (ev) { ev.preventDefault(); el.remove(); track('interestAlert', 'close'); };
        el.addEventListener('click', function () { track('interestAlert', 'click', { sis_label: pick.why }); });
        var waited = 0;
        (function place() { // ポップアップが開いている間は待ち、閉じてから出す（同時に2つ出さない）
          if ((SIS.popupPending || D.querySelector('.sis-modal, .sis-toast')) && waited++ < 120 && !forced) return setTimeout(place, 1000);
          if (!forced && (SIS.alertBy === 'cart' || D.getElementById('sis-t-cartReminder'))) return; // カゴ落ちのお知らせが出ている訪問では重ねない
          show();
        })();
        function show() {
        D.body.appendChild(el); var fix = D.getElementById('sis-shipfix'); if (fix) el.style.bottom = (fix.getBoundingClientRect().height + 16 + parseInt(fix.style.bottom || 0)) + 'px';
        shown[pkey(pick.x.code) + pick.why] = Date.now(); ls('alertSeen', shown); SIS.active.interestAlert = pick.why;
        track('interestAlert', 'show', { sis_label: pick.why });
        var sec = forced ? 0 : (cfg.durationSec == null ? 5 : cfg.durationSec);
        if (sec > 0 && !Q.get('sis_hold')) setTimeout(function () { el.style.opacity = '0'; setTimeout(function () { el.remove(); }, 400); }, sec * 1000);
        }
      });
    });
  };

  /* 11b. サイズの目安（商品写真のモデル着用情報を使う） */
  FX.modelSize = function () {
    if (PAGE !== 'goods') return;
    var seen = {}, rows = [];
    [].slice.call(D.querySelectorAll('.block-goods-gallery p, .block-src-L div, .js-goods-img-item div')).forEach(function (e) {
      if (e.children.length) return;
      var m = e.textContent.replace(/\s+/g, ' ').match(/着用サイズ[：:]\s*(\S+)\s*モデル身長[：:]\s*(\d{3})\s*cm/);
      if (!m) return; var k = m[2] + '-' + m[1]; if (seen[k]) return; seen[k] = 1; rows.push({ size: m[1], h: +m[2] });
    });
    if (!rows.length) return;
    rows.sort(function (x, y) { return x.h - y.h; });
    var list = D.querySelector('.block-size--item-list'); if (!list) return;
    var html = '<div class="sis-root sis-hint" id="sis-modelsize">' + ic('ruler') + '<span>サイズの目安（撮影モデルの着用）　' + rows.map(function (r) { return '身長' + r.h + 'cm → <b>' + esc(r.size) + '</b>'; }).join('／') + '</span></div>';
    list.parentNode.insertBefore(h(html), list); SIS.active.modelSize = 'on'; track('modelSize', 'impression', { sis_label: rows.length });
  };

  /* 12. 在庫僅少バッジ（メルカートの在庫表示「△」をそのまま使う） */
  FX.lowStock = function () {
    if (PAGE !== 'goods') return;
    var s = D.getElementById('spec_stock_msg'); if (!s) return;
    var code = codeOf(P);
    stockMap().then(function () {
      var t = s.textContent.trim(); if (/×|在庫なし|売り切れ/.test(t)) return;
      if (C.stockLiveHide && new RegExp(C.stockLiveHide).test(t)) return; // いま表示中の在庫記号でも確かめる（在庫数の書き出し後に入荷・売れた場合）
      var lbl = stockText(code); if (!lbl) return; if (gate('lowStock')) return;
      var price = D.querySelector('.block-goods-price');
      if (price) price.insertBefore(h('<div class="sis-root"><span class="sis-badge">' + lbl + '</span></div>'), price.firstChild);
      var btn = D.querySelector('.block-add-cart');
      if (btn) btn.insertBefore(h('<div class="sis-root sis-hint sis-hr" style="margin:0 0 8px">' + ic('fire') + '<span>このカラー・サイズは<b>' + lbl + '</b>です</span></div>'), btn.firstChild);
      SIS.active.lowStock = lbl; track('lowStock', 'impression', { sis_label: code, sis_unit: unitOf((C.abFeatures || {}).lowStock) });
    });
  };

  /* 12a. 一覧のサムネイルにも「残りわずか」「在庫なし」（メルカートのクイックビューの在庫記号 △・× を、画面に見えた商品だけ取りに行く） */
  var qvCache = {}, qvQueue = [], qvRunning = 0;
  function quickStock(code) {
    var k = SP ? code : pkey(code); // スマホ版は色・サイズ1つずつ商品ページを読む
    if (!qvCache[k]) {
      var c = ss('qv_' + k); if (c && Date.now() - c.t < 10 * 60e3) qvCache[k] = Promise.resolve(c.m);
      else if (SP) qvCache[k] = new Promise(function (res) { qvQueue.push(function () { // スマホ版はクイックビューが使えない（500になる）ので商品ページの在庫表示を読む
        return goodsInfo(code).then(function (g) { var m = {}; if (QTY[code] != null) m[code] = QTY[code]; else if (g && g.stock) m[code] = g.soldout ? '×' : g.low ? '△' : '○'; ss('qv_' + k, { t: Date.now(), m: m }); res(m); });
      }); pump(); });
      else qvCache[k] = new Promise(function (res) { qvQueue.push(function () {
        return get('/shop/goods/quickviewajax.aspx?goods=' + encodeURIComponent(code), 6000).then(function (html) {
          var t = parseDoc(html).body.textContent.replace(/\s+/g, ' '), m = {}, re = /商品コード\s*([\w-]+)\s*在庫\s*([○△×]|\d+)/g, x;
          while ((x = re.exec(t))) { if (/^\d+$/.test(x[2])) { m[x[1]] = +x[2]; } else m[x[1]] = x[2]; }
          ss('qv_' + k, { t: Date.now(), m: m }); res(m);
        }).catch(function () { res({}); });
      }); pump(); });
    }
    return qvCache[k].then(function (m) { Object.keys(m || {}).forEach(function (c) { if (typeof m[c] === 'number') QTY[c] = m[c]; }); var v = m[code]; return typeof v === 'number' ? symOf(v) : v || null; });
  }
  function pump() { while (qvRunning < (SP ? 2 : 3) && qvQueue.length) { qvRunning++; qvQueue.shift()().then(function () { qvRunning--; pump(); }); } }
  FX.listStock = function () {
    if (PAGE !== 'list' && PAGE !== 'top') return;
    var n = 0, io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); mark(e.target); } }); }, { rootMargin: '200px' }) : null;
    function mark(img) {
      var a = img.closest('a'), code = a && codeOf(a.getAttribute('href')); if (!code) return;
      var g = abGroup('listStock'), v = (SIS.abf || {})[g];
      if (PAGESRC && v === 'B' && ss('abSeen_' + g)) return; // 出さない側は記録が済んだら在庫を読みに行かない（本番のアクセスを増やさない）
      (PAGESRC ? quickStock(code) : stockMap()).then(function () { // 実数表示：見えた商品だけクイックビュー（スマホは商品ページ）から在庫数を読む
        var s = '', lbl = stockText(code); if (!lbl) return; if (gate('listStock')) return;
        var wrap = img.parentNode; if (wrap.querySelector('.sis-stk')) return;
        if (getComputedStyle(wrap).position === 'static') wrap.style.position = 'relative';
        wrap.appendChild(h('<span class="sis-root sis-stk' + (s === '×' ? ' out' : '') + '">' + lbl + '</span>'));
        n++; SIS.active.listStock = n + '件';
      });
    }
    [].slice.call(D.querySelectorAll('a[href*="/shop/g/g"]')).map(function (a) { return a.querySelector('img'); }).filter(function (img) { return img && !(img.width && img.width < 60); }).forEach(function (img, i) { if (img.closest(".sis-root")) return; /* 1商品につき写真1枚だけ（SALEなどの小さいアイコン画像には付けない） */ if (io && !D.hidden) io.observe(img); else if (i < 40) mark(img); }); // 画面が裏にあるときは先頭40件だけ
    SIS.active.listStock = SIS.active.listStock || '確認中';
  };

  /* 12b. 人気の実数（旅行サイト型：見られた回数・カートに入った回数・売れた点数。GA4の実数だけ）
     数字は貴社サイト側のファイル（BO＞JavaScript管理の sis_data.js）に置き、SISの配信には貴社のデータを置かない */
  var dataP = null, autoP = null;
  /* 在庫数＝「BOから書き出した在庫数（sis_stock.js・セッション維持ON中に1時間ごと）」−「その後に注文で売れた数（GASに記録）」
     売れた数は注文完了ページから送る（orderDone）。5分ごとに取り直す */
  function liveStock() {
    var c = ss('stk'); if (c && Date.now() - c.t < 300e3) return Promise.resolve(c.d);
    function js(u) { return fetch(u, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); }); }
    return js(C.stockUrl).then(function (b) {
      var d = { stock: {}, stockAt: b.at, soldOk: false };
      Object.keys(b.stock || {}).forEach(function (k) { d.stock[k] = b.stock[k]; });
      if (!C.soldUrl) return d;
      return fetch(C.soldUrl + '?env=' + (C.soldEnv || 'prod') + '&since=' + encodeURIComponent(b.at)).then(function (r) { return r.json(); }).then(function (x) {
        if (!x || !x.ok) return d;
        Object.keys(x.sold || {}).forEach(function (k) { if (d.stock[k] != null) d.stock[k] = Math.max(0, d.stock[k] - x.sold[k]); });
        d.soldOk = true; return d;
      }).catch(function () { return d; });
    }).then(function (d) { ss('stk', { t: Date.now(), d: d }); return d; }).catch(function () { return null; });
  }
  function autoData() { // 在庫数だけ使うとき：sis_auto.js を1訪問で1回（1時間まで）だけ読む
    if (autoP) return autoP;
    if (C.stockUrl) return (autoP = liveStock());
    var c = ss('auto'); if (c && Date.now() - c.t < 3600e3) return (autoP = Promise.resolve(c.d));
    if (C.dataUrl !== null && !PROD) return (autoP = siteData());
    return (autoP = fetch(C.autoDataUrl || '/js/usr/sis_auto.js').then(function (r) { if (!r.ok) throw 0; return r.text(); })
      .then(function (t) { var a = JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)), d = { stock: a.stock, stockAt: a.stockAt }; ss('auto', { t: Date.now(), d: d }); return d; })
      .catch(function () { return null; }));
  }
  function siteData() { // 貴社サイトの /js/usr/sis_data.js（手で置くデータ）に、sis_auto.js（KPI取得ツールが毎日置くランキング・在庫数）を重ねる
    function rd(u) { return fetch(u, { cache: 'no-store' }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { return JSON.parse(t.slice(t.indexOf('{'), t.lastIndexOf('}') + 1)); }).catch(function () { return null; }); }
    return dataP || (dataP = Promise.all([rd(C.dataUrl || '/js/usr/sis_data.js'), rd(C.autoDataUrl || '/js/usr/sis_auto.js')]).then(function (x) {
      if (!x[0] && !x[1]) return null; var d = x[0] || {}, a = x[1] || {};
      Object.keys(a).forEach(function (k) { if (k !== 'at') d[k] = a[k]; }); return d;
    }));
  }
  function popular() { return siteData().then(function (d) {
    var p = d && d.popular; if (!p) return null;
    if (typeof p.items === 'string') { var m = {}; p.items.split(';').forEach(function (s) { var kv = s.split(':'); if (kv[1]) m[kv[0]] = kv[1].split(',').map(Number); }); p.items = m; } // 「番号:閲覧,カート,購入;…」の形でも読む
    return p;
  }); }
  function rankData() { return siteData().then(function (d) { return d && d.ranking; }); }
  function familyCodes() { // この商品の色・サイズ違いの番号（ページ内のリンクから）
    var set = {}; set[codeOf(P)] = 1;
    [].slice.call(D.querySelectorAll('.block-variation--item, .block-color--item, .block-size--item, .block-variation a, .block-color a')).forEach(function (el) {
      var a = el.tagName === 'A' ? el : el.querySelector('a'), oc = (el.querySelector('[onclick]') || el).getAttribute('onclick') || '';
      var href = a ? a.getAttribute('href') : (oc.match(/location\.href\s*=\s*['"]([^'"]+)['"]/) || [])[1];
      var c = codeOf(href); if (c) set[c] = 1;
    });
    return Object.keys(set);
  }
  function popSum(items, codes) {
    var keys = {}, s = [0, 0, 0]; codes.forEach(function (c) { keys[pkey(c)] = 1; });
    Object.keys(keys).forEach(function (k) { var v = items[k]; if (v && v[1] <= v[0]) { s[0] += v[0]; s[1] += v[1]; s[2] += v[2]; } }); // カート数が閲覧数を超える番号（ノベルティ等）は除く
    return s;
  }
  FX.proof = function () {
    if (PAGE !== 'goods') return;
    var cfg = C.proof || {}, min = cfg.min || { views: 50, carts: 5, sold: 3 };
    Promise.all([popular(), rankData(), weekly()]).then(function (r) {
      var pop = r[0], rk = r[1]; if (!pop) { SIS.active.proof = 'データ待ち'; return; }
      var codes = familyCodes(), s = popSum(pop.items || {}, codes), rows = [];
      var d = pop.days || 7, rank = null;
      ((rk && rk.items) || []).forEach(function (x, i) { if (!rank && codes.some(function (c) { return pkey(c) === pkey(x.code); })) rank = x.rank || i + 1; });
      if (s[2] >= min.sold) rows.push('<li class="hot">' + ic('fire') + '<span>この' + d + '日間で <b>' + s[2] + '点</b> 売れています</span></li>');
      if (s[1] >= min.carts) rows.push('<li>' + ic('cart') + '<span>この' + d + '日間で <b>' + s[1] + '回</b> カートに入りました</span></li>');
      if (s[0] >= min.views) rows.push('<li>' + ic('eye') + '<span>この' + d + '日間で <b>' + s[0].toLocaleString() + '回</b> 見られています</span></li>');
      if (rank && rank <= 10 && !(r[2] && r[2].index)) rows.push('<li>' + ic('crown') + '<span>売れ筋ランキング <b>' + rank + '位</b>（' + esc((rk && rk.period) || '') + '）</span></li>');
      var wk = r[2] && (function () { var v = null; codes.forEach(function (c) { var x = r[2].index[pkey(c)]; if (x && x.r && (!v || x.r < v.r)) v = x; }); return v; })();
      if (wk && wk.r <= 10) rows.push('<li><span>週間売れ筋ランキング（' + esc(wk.g) + '） <b>' + wk.r + '位</b></span></li>');
      var st = ((D.getElementById('spec_stock_msg') || {}).textContent || '').trim();
      var stl = /×|在庫なし/.test(st) ? null : stockText(codeOf(P), /△|残りわずか/.test(st));
      if (stl) rows.push('<li class="hot">' + ic('fire') + '<span>このカラー・サイズは <b>' + stl + '</b></span></li>');
      if (!rows.length) return;
      var box = h('<div class="sis-root sis-proof" id="sis-proof"><div class="sis-proof-h">' + ic('spark') + 'この商品の人気（drug store\'s WEBSHOPの実数）</div><ul>' + rows.join('') + '</ul><div class="sis-proof-f">GA4の集計 ' + esc(pop.period || '') + '・色とサイズの合計</div></div>');
      var anchor = D.querySelector('.block-add-cart'); if (!anchor) return;
      anchor.parentNode.insertBefore(box, anchor);
      SIS.active.proof = rows.length + '行'; track('proof', 'impression', { sis_value: s[2] });
    });
  };
  /* 週間の売れ筋（ジャンル別TOP10）。Amazonの「ベストセラー1位（カテゴリ）」と同じ見せ方で、商品ページ・一覧にも順位を出す */
  /* 順位データ（2026-12-08〜）：GA4の「アイテムの購入数」から毎朝作る（読み取り専用のApps Script・config の rankUrl）。BO・PCは使わない。
     受け取るのはJSONだけで、実行はしない。形が違う・古い（rankMaxAgeHours 時間より前）データは使わず、そのときは両方の群で表示も記録もしない。前に読んだデータはすぐ使い、20分（rankCacheMin）より古ければ裏で読み直す */
  var rankP = null;
  function rankOk(d) {
    if (!d || !Array.isArray(d.genres) || !d.at) return null;
    var at = new Date(String(d.at).slice(0, 16).replace(' ', 'T') + ':00+09:00');
    if (isNaN(at) || Date.now() - at > (C.rankMaxAgeHours || 48) * 3600e3) return null;
    var tabs = C.rankTabs || ['総合', 'トップス', 'ボトムス', '服飾雑貨']; // タブ名は決まった名前だけ（配信元が書き換えられても、任意の文字は画面に出ない）
    var gs = d.genres.slice(0, 20).filter(function (g) { return g && tabs.indexOf(g.name) >= 0 && Array.isArray(g.items); })
      .map(function (g) { return { name: g.name, items: g.items.filter(function (c) { return typeof c === 'string' && /^[0-9A-Za-z-]{3,30}$/.test(c); }).slice(0, 300) }; }); // 全商品の一覧（もっと見る）用に1タブ300件まで
    var alt = {}; if (d.alt && typeof d.alt === 'object') Object.keys(d.alt).slice(0, 1500).forEach(function (k) { if (/^[0-9A-Za-z-]{3,30}$/.test(k) && Array.isArray(d.alt[k])) alt[k] = d.alt[k].filter(function (c) { return typeof c === 'string' && /^[0-9A-Za-z-]{3,30}$/.test(c); }).slice(0, 8); }); // いちばん売れた色・サイズが売り切れのときに代わりに出す色・サイズ（同じ商品のサイズ違い・色違い）
    var info = {}; if (d.info && typeof d.info === 'object') Object.keys(d.info).slice(0, 1500).forEach(function (k) { var x = d.info[k]; // 配信元で先に読んだ商品名・写真・価格・在庫（商品ページを1件ずつ読まずにすぐ出すため）
      if (!/^[0-9A-Za-z-]{3,30}$/.test(k) || !Array.isArray(x) || typeof x[0] !== 'string' || typeof x[1] !== 'string') return;
      var img = /^\/img\/[^\s"'<>]+$/.test(x[1]) ? 'https://drugstores-shop.com' + x[1] : /^https:\/\/(www\.)?drugstores-shop\.com\/[^\s"'<>]+$/.test(x[1]) ? x[1] : ''; // 写真は貴社サイトのものだけ
      var st = String(x[4] || '').slice(0, 8), n = /^\d+$/.test(st) ? +st : null;
      info[k] = { code: k, href: '/shop/g/g' + k + '/', name: x[0].slice(0, 120), img: img, price: +x[2] || 0, orig: +x[3] || 0, stock: st, soldout: n !== null ? n <= 0 : /×|在庫なし|売り切れ/.test(st), low: n !== null ? n <= 1 : /△/.test(st) }; // 残り1点以下は、表示したあと裏で今の在庫を確かめる
    });
    return gs.length ? { alt: alt, info: info, genres: gs, period: /^[0-9\/〜]{3,13}$/.test(d.period || '') ? d.period : '', days: Math.min(31, Math.max(1, +d.days || 14)), at: String(d.at).slice(0, 16) } : null;
  }
  function rankFeed() {
    if (rankP) return rankP;
    var c = ls('rank'); if (c && c.u !== C.rankUrl) c = null; // 読み先が変わったら、前に保存したデータは使わない
    function get1(u, ms) { var ac = window.AbortController ? new AbortController() : null, tm = ac && ms ? setTimeout(function () { ac.abort(); }, ms) : 0; return fetch(u, { cache: 'no-store', credentials: 'omit', signal: ac ? ac.signal : undefined }).then(function (r) { clearTimeout(tm); if (!r.ok) throw 0; return r.json(); }); }
    function gas() { return get1(C.rankUrl, 0); }
    function load() { // 配信用のコピー（jsDelivr・速い）を先に読む。読めない・形が違う・古いときは、元の配信元（Apps Script）から読む
      if (!C.rankCdnUrl || !/^https:\/\/cdn\.jsdelivr\.net\/gh\/qoo-ai\/sis-rank-data@main\/rank\.json$/.test(C.rankCdnUrl)) return gas();
      return get1(C.rankCdnUrl, 2500).then(function (d) { return rankOk(d) && Date.now() - new Date(String(d.at).slice(0, 16).replace(' ', 'T') + ':00+09:00') < 6 * 3600e3 ? d : gas(); }, gas);
    }
    if (c && rankOk(c.d)) { // 前に読んだデータがあれば、すぐそれで出す。20分（rankCacheMin）より古ければ、裏で読み直して次の表示から使う
      if (Date.now() - c.t > (C.rankCacheMin || 20) * 60e3) setTimeout(function () { load().then(function (d) { if (rankOk(d)) ls('rank', { u: C.rankUrl, t: Date.now(), d: d }); }).catch(function () {}); }, 1500);
      return (rankP = Promise.resolve(rankOk(c.d)));
    }
    return (rankP = load()
      .then(function (d) { var w = rankOk(d); if (w) ls('rank', { u: C.rankUrl, t: Date.now(), d: d }); return w || (c && rankOk(c.d)) || null; })
      .catch(function () { return (c && rankOk(c.d)) || null; }));
  }
  var weeklyP = null;
  function weekly() { return weeklyP || (weeklyP = (C.rankUrl ? rankFeed() : siteData().then(function (d) { return d && d.rank7; })).then(function (w) {
    if (!w) return null;
    if (!w.index) { w.index = {}; (w.genres || []).forEach(function (g) { (g.items || []).forEach(function (code, i) { [code].concat((w.alt || {})[code] || []).forEach(function (c) { var t = (w.index[pkey(c)] = w.index[pkey(c)] || {}); if (!t.top || i + 1 < t.top) t.top = i + 1; }); var k = pkey(code); if (g.name === '総合') { (w.index[k] = w.index[k] || {}).all = i + 1; } else { (w.index[k] = w.index[k] || {}).g = g.name; w.index[k].r = i + 1; } }); });
      Object.keys(w.alias || {}).forEach(function (k) { if (w.index[w.alias[k]]) w.index[k] = w.index[w.alias[k]]; }); } // 同じ商品の色・サイズ違いにも同じ順位
    return w;
  })); }
  FX.proofList = function () { // 一覧のサムネイルの下に「トップス 週間3位」（ジャンルTOP10に入っている商品だけ）
    if (PAGE !== 'list' && PAGE !== 'top') return;
    weekly().then(function (w) {
      if (!w) return; var n = 0, done = {};
      [].slice.call(D.querySelectorAll('a[href*="/shop/g/g"]')).forEach(function (a) {
        if (a.closest('.sis-root') || !a.querySelector('img')) return;
        var code = codeOf(a.getAttribute('href')), v = code && w.index[pkey(code)];
        if (!v || !v.r || v.r > 10 || done[pkey(code)]) return; done[pkey(code)] = 1;
        var box = a.parentNode, up = 0; while (box && !/[￥¥]\s?[\d,]+/.test(box.textContent) && up++ < 5) box = box.parentNode;
        if (!box || box.querySelector('.sis-sold')) return;
        box.appendChild(h('<div class="sis-root sis-sold"><span class="sis-best">' + esc(v.g) + ' 週間' + v.r + '位</span></div>')); n++;
      });
      if (n) { SIS.active.proofList = n + '件'; track('proofList', 'impression', { sis_value: n }); }
    });
  };
  FX.bestBadge = function () { // 商品ページ：商品名の近くに「トップス 週間売れ筋 1位」
    if (PAGE !== 'goods') return;
    weekly().then(function (w) {
      if (!w) return; var v = null; familyCodes().forEach(function (c) { var x = w.index[pkey(c)]; if (x && x.r && x.r <= 10 && (!v || x.r < v.r)) v = x; });
      if (!v) return;
      var nm = D.querySelector('.block-goods-name, h1.block-goods-name--text, h1'); if (!nm) return; if (gate('bestBadge')) return;
      nm.parentNode.insertBefore(h('<div class="sis-root"><a class="sis-best-g" href="/?sis_rank_tab=' + encodeURIComponent(v.g) + '#sis-sec-ranking" style="text-decoration:none">' + esc(v.g) + ' 週間売れ筋 ' + v.r + '位</a></div>'), nm);
      SIS.active.bestBadge = v.g + v.r + '位'; track('bestBadge', 'impression', { sis_label: v.g + ':' + v.r });
    });
  };

  /* 12c. トップの「あなた向け枠」：気になっていた商品が残りわずか・値下がり */
  FX.interestTop = function () {
    if (PAGE !== 'top') return Promise.resolve(false);
    var days = ((C.interest || {}).windowDays || 14) * 864e5;
    var list = (ls('interest') || []).concat(ls('viewed') || []).filter(function (x) { return Date.now() - x.t < days; });
    var seen = {}; list = list.filter(function (x) { var k = pkey(x.code); if (seen[k]) return false; seen[k] = 1; return true; }).slice(0, 8);
    if (!list.length) return Promise.resolve(false);
    return Promise.all(list.map(function (x) { return goodsInfo(x.code); })).then(function (arr) {
      var hits = [];
      arr.forEach(function (g, i) { if (!g || g.soldout || !g.price) return; var x = list[i]; var why = stockText(g.code, g.low) ? stockText(g.code, g.low) : x.price && g.price < x.price ? yen(x.price - g.price) + '値下がり' : null; if (why) hits.push({ g: g, why: why }); });
      hits = uniqProduct(hits.map(function (x) { x.g.why = x.why; return x.g; })).map(function (g) { return { g: g, why: g.why }; });
      if (!hits.length) return false;
      hits.sort(function (p, q) { return stockRank(p.why) - stockRank(q.why); });
      var el = evSection('interestTop', '気になっていた商品', '', '<div class="sis-grid">' + hits.slice(0, 4).map(function (x) { return card(x.g, { badge: '<span class="sis-tag sis-t-r">' + esc(x.why) + '</span>' }); }).join('') + '</div>');
      el.querySelectorAll('a').forEach(function (a) { a.onclick = function () { track('interestTop', 'click'); }; });
      return true;
    });
  };

  /* 13. 売れ筋ランキング（トップページ・タブはジャンル別。2026-12-08 A/Bテスト用に作り直し）
     ・比べる対象：ランキングの位置まで画面を下げた人。出さない側（B）も同じ位置に見えない目印を置き、同じ条件で記録する
     ・商品ページの読み込みは、ランキングが画面に近づいてから・表示中のタブの分だけ（ほかのタブは押されたときに読む） */
  function evPlace(el) { // evSection と同じ位置（ミニバナーの下・イベント枠の前）に置く
    var ev = D.getElementById('block_of_event'), f2 = D.getElementById('block_of_free2') || D.getElementById('block_of_top_free2');
    if (ev) ev.parentNode.insertBefore(el, ev); else if (f2) f2.parentNode.insertBefore(el, f2.nextSibling);
    else { var b = D.getElementById('block_of_top_body') || mainEl().firstElementChild; if (b && b.parentNode) b.parentNode.insertBefore(el, b.nextSibling); else mainEl().appendChild(el); }
    return el;
  }
  function whenNear(el, margin, fn) {
    if (!window.IntersectionObserver) return fn();
    var io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) { io.disconnect(); fn(); } }, { rootMargin: margin });
    io.observe(el);
  }
  function rankSkel(names) { return '<div class="sis-tabs" role="tablist">' + names.map(function (n, i) { return '<button type="button" role="tab" aria-selected="' + (i === 0) + '" disabled>' + esc(n) + '</button>'; }).join('') + '</div><div class="sis-grid sis-g5">' + '<div class="sis-skel"></div>'.repeat(SP ? 3 : 5) + '</div>'; }
  function rankInfo(w, code) { // 配信元の情報で出せる色・サイズ（売り切れなら同じ商品の別の色・サイズ）。情報がなければ null
    var list = [code].concat((w.alt || {})[code] || []);
    for (var j = 0; j < list.length; j++) { var g = (w.info || {})[list[j]]; if (g && g.price && !g.soldout) return g; }
    return null;
  }
  FX.ranking = function () {
    if (PAGE !== 'top') return Promise.resolve(false); // トップだけ
    var t0 = (C.abFeatures || {}).ranking, pre = null;
    if (C.rankUrl && !(t0 && t0.gate && (SIS.abf || {}).ranking === 'B')) { var cn = ls('rank'), nm = (cn && cn.u === C.rankUrl && rankOk(cn.d)); pre = evSection('ranking', '売れ筋ランキング', '', rankSkel(nm ? nm.genres.filter(function (g) { return g.items.length >= 3; }).map(function (g) { return g.name; }) : (C.rankTabs || []).slice(0, 7))); } // 出す側は、データが届く前に枠と仮表示をすぐ出す（空白の時間をなくす）
    return weekly().then(function (w) {
      if (pre && pre.parentNode) pre.remove();
      if (!w) { SIS.active.ranking = 'データなし'; if (PROD) return false; return gate('ranking') ? false : legacyRanking(); } // データがないときは両方の群で何もしない
      var genres = (w.genres || []).filter(function (g) { return (g.items || []).length >= 3; }); if (!genres.length) return false;
      var t = (C.abFeatures || {}).ranking, hold = !!(t && t.gate && (SIS.abf || {}).ranking === 'B');
      if (hold) { // 出さない側：同じ位置に高さ1pxの目印だけ置き、その位置が画面に入ったら記録する
        var mk = evPlace(h('<div class="sis-root" id="sis-sec-ranking" aria-hidden="true" style="height:1px"></div>'));
        whenNear(mk, '0px', function () { gate('ranking'); }); SIS.active.ranking = '出さない側（目印のみ）'; return false;
      }
      var el = evSection('ranking', '売れ筋ランキング', '', '<div class="sis-tabs" role="tablist">' + genres.map(function (g, i) { return '<button type="button" role="tab" aria-selected="' + (i === 0) + '" data-g="' + i + '">' + esc(g.name) + '</button>'; }).join('') + '</div><div class="sis-grid sis-g5" id="sis-rank-grid">' + '<div class="sis-skel"></div>'.repeat(5) + '</div><div class="sis-rkmore"><button type="button" class="sis-rkmore-a" id="sis-rank-more">もっと見る<span aria-hidden="true">→</span></button></div>');
      var cur = -1;
      function show(i) {
        cur = i;
        [].slice.call(el.querySelectorAll('.sis-tabs button')).forEach(function (b) { b.setAttribute('aria-selected', String(+b.getAttribute('data-g') === i)); });
        var tb = el.querySelector('.sis-tabs'), sb = el.querySelector('.sis-tabs button[data-g="' + i + '"]'); if (tb && sb && tb.scrollWidth > tb.clientWidth) tb.scrollLeft = sb.offsetLeft - tb.offsetLeft - (tb.clientWidth - sb.offsetWidth) / 2; // スマホ（横スワイプ）では選んだタブを見える位置へ
        el.querySelector('#sis-rank-grid').innerHTML = '<div class="sis-skel"></div>'.repeat(5); // 切り替えた瞬間に前のタブの商品を消す（読み込み中に別ジャンルの商品が見えないように。情報があればすぐ上書きされる）
        var codes = genres[i].items.slice(0, 14); // 売り切れで外れる分の予備を入れて14件
        function paint(rows) { el.querySelector('#sis-rank-grid').innerHTML = rows.map(function (g, k) { return card(g, { badge: '' }).replace('<div class="sis-im">', '<div class="sis-im"><span class="sis-rk' + (k === 0 ? ' r1' : '') + '">' + (k + 1) + '位</span>'); }).join(''); }
        var fast = w.info && Object.keys(w.info).length ? uniqProduct(codes.map(function (c) { return rankInfo(w, c); }).filter(Boolean)).slice(0, 10) : [];
        if (fast.length) { // 配信元の情報ですぐ出す。残りわずかだった商品だけ、裏で今の在庫を確かめ、売り切れていたら出し直す
          paint(fast);
          var lows = fast.filter(function (g) { return g.low; });
          if (!lows.length) return;
          return Promise.all(lows.map(function (g) { return goodsFast(g.code); })).then(function (arr) { if (cur !== i || !arr.some(function (g) { return !g || g.soldout || !g.price; })) return; slow(); });
        }
        slow();
        function slow() {
        function pick(code) { // その色・サイズが売り切れなら、同じ商品のほかの色・サイズ（売れた順）を出す。全部売り切れなら出さない
          var list = [code].concat((w.alt || {})[code] || []);
          return list.reduce(function (pr, c) { return pr.then(function (g) { return g && g.price && !g.soldout ? g : goodsFast(c); }); }, Promise.resolve(null));
        }
        Promise.all(codes.map(pick)).then(function (arr) {
          if (cur !== i) return;
          paint(uniqProduct(arr.filter(function (g) { return g && g.price && !g.soldout; })).slice(0, 10)); // 同じ商品の色・サイズ違いは1つにまとめる
        });
        }
      }
      el.querySelectorAll('.sis-tabs button').forEach(function (b) { b.onclick = function () { var i = +b.getAttribute('data-g'); show(i); track('ranking', 'tab', { sis_label: genres[i].name }); }; });
      el.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a.sis-card'); if (a) track('ranking', 'click', { sis_label: a.getAttribute('data-sis-goods') || '' }); });
      el.querySelector('#sis-rank-more').onclick = function () { rankAll(w, genres, Math.max(cur, 0)); track('ranking', 'more', { sis_label: genres[Math.max(cur, 0)].name }); };
      if (L.hash === '#sis-ranking') rankAll(w, genres, 0); // 一覧を開いたまま再読み込み・共有されたとき
      if (w.info && Object.keys(w.info).length) show(0); else whenNear(el, '600px', function () { show(0); }); // 情報があればすぐ出す（商品ページを読まない）。なければ画面に近づいてから読む
      whenNear(el, '0px', function () { gate('ranking'); });  // 比べる対象＝ランキングの位置まで来た人
      return true;
    });
  };
  /* 13a. 売れ筋ランキングの一覧（「もっと見る」）：各タブの全商品を順位どおりに出す。トップの10位までと同じ並び（売り切れは同じ商品の別の色・サイズ、なければ外して繰り上げ）。
     20件ずつ、下までスクロールしたら次を読む。ブラウザの「戻る」で閉じる */
  function rankAll(w, genres, start) {
    if (D.getElementById('sis-rkall')) return;
    var ov = h('<div class="sis-root sis-rkall" id="sis-rkall" role="dialog" aria-modal="true" aria-label="売れ筋ランキング"><div class="sis-rkall-in"><div class="sis-rkall-hd"><b>売れ筋ランキング</b><button type="button" class="sis-rkall-x" aria-label="閉じる">×</button></div>' +
      '<div class="sis-tabs" role="tablist">' + genres.map(function (g, i) { return '<button type="button" role="tab" aria-selected="' + (i === start) + '" data-g="' + i + '">' + esc(g.name) + '</button>'; }).join('') + '</div>' +
      '<div class="sis-grid sis-g5" id="sis-rkall-grid"></div><div class="sis-rkall-end" id="sis-rkall-end"></div></div></div>');
    D.body.appendChild(ov); var html0 = D.documentElement.style.overflow; D.documentElement.style.overflow = 'hidden';
    var pushed = false; try { if (L.hash !== '#sis-ranking') { history.pushState({ sisRk: 1 }, '', '#sis-ranking'); pushed = true; } } catch (e) {}
    var cur = -1, pos = 0, rank = 0, seen = {}, busy = false, io = null, grid = ov.querySelector('#sis-rkall-grid'), end = ov.querySelector('#sis-rkall-end');
    function close(fromPop) {
      if (io) io.disconnect(); window.removeEventListener('popstate', onPop); ov.remove(); D.documentElement.style.overflow = html0;
      if (!fromPop) { if (pushed) history.back(); else try { history.replaceState(null, '', L.pathname + L.search); } catch (e) {} }
    }
    function onPop() { close(true); }
    window.addEventListener('popstate', onPop);
    function pick(code) { var gi = rankInfo(w, code); if (gi) return Promise.resolve(gi); if (w.info && Object.keys(w.info).length) return Promise.resolve(null); var list = [code].concat((w.alt || {})[code] || []); return list.reduce(function (pr, c) { return pr.then(function (g) { return g && g.price && !g.soldout ? g : goodsFast(c); }); }, Promise.resolve(null)); } // 配信元の情報があればそれだけで出す
    function more() {
      if (busy || cur < 0) return; var items = genres[cur].items, i = cur;
      if (pos >= items.length) { end.textContent = rank ? '' : '表示できる商品がありません'; return; }
      busy = true; end.innerHTML = '<div class="sis-skel"></div>'.repeat(SP ? 2 : 5);
      var codes = items.slice(pos, pos + 20); pos += codes.length;
      Promise.all(codes.map(pick)).then(function (arr) {
        busy = false; if (cur !== i) return;
        var add = arr.filter(function (g) { if (!g || !g.price || g.soldout) return false; var k = pkey(g.code), nm = 'n:' + (g.name || '').split(/[（(￥¥]/)[0].replace(/\s+/g, ' ').trim(); if (seen[k] || seen[nm]) return false; seen[k] = seen[nm] = 1; return true; });
        grid.insertAdjacentHTML('beforeend', add.map(function (g) { rank++; return card(g, { badge: '' }).replace('<div class="sis-im">', '<div class="sis-im"><span class="sis-rk' + (rank === 1 ? ' r1' : '') + '">' + rank + '位</span>'); }).join(''));
        end.innerHTML = ''; if (pos >= items.length) { end.textContent = rank ? '' : '表示できる商品がありません'; return; }
        var r = end.getBoundingClientRect(); if (r.top < ov.clientHeight + 400) more(); // まだ画面の下まで埋まっていなければ続けて読む
      });
    }
    function show(i) {
      cur = i; pos = 0; rank = 0; seen = {}; grid.innerHTML = ''; ov.querySelector('.sis-rkall-in').scrollTop = 0; ov.scrollTop = 0;
      [].slice.call(ov.querySelectorAll('.sis-tabs button')).forEach(function (b) { b.setAttribute('aria-selected', String(+b.getAttribute('data-g') === i)); });
      more();
    }
    ov.querySelector('.sis-rkall-x').onclick = function () { close(false); };
    ov.querySelectorAll('.sis-tabs button').forEach(function (b) { b.onclick = function () { var i = +b.getAttribute('data-g'); show(i); track('ranking', 'tab', { sis_label: genres[i].name, sis_value: 'all' }); }; });
    ov.addEventListener('click', function (e) { var a = e.target.closest && e.target.closest('a.sis-card'); if (a) track('ranking', 'click', { sis_label: a.getAttribute('data-sis-goods') || '', sis_value: 'all' }); });
    if (window.IntersectionObserver) { io = new IntersectionObserver(function (es) { if (es.some(function (e) { return e.isIntersecting; })) more(); }, { root: ov, rootMargin: '600px' }); io.observe(end); }
    else ov.addEventListener('scroll', function () { if (end.getBoundingClientRect().top < ov.clientHeight + 600) more(); });
    show(start || 0);
  }
  /* 13b. 判定指標：ランキングの位置まで来た人が、その訪問で掲載商品（各タブ10位まで）をカートに入れたか。両方の群で同じように記録する */
  FX.rankAdd = function () {
    if (PAGE !== 'goods' || !ss('abSeen_ranking')) return;
    weekly().then(function (w) {
      if (!w) return; var code = codeOf(P), k = code && pkey(code);
      var hit = familyCodes().some(function (c) { var x = w.index[pkey(c)]; return x && x.top && x.top <= 10; }); // この商品の色・サイズ違いのどれかが、どれかのタブの10位以内
      if (!hit) return;
      D.querySelectorAll('.block-add-cart--btn').forEach(function (b) { b.addEventListener('click', function () { if (ss('rankAdd_' + k)) return; ss('rankAdd_' + k, 1); track('ranking', 'rank_add', { sis_label: code }); }); });
      SIS.active.rankAdd = '掲載商品';
    });
  };
  function legacyRanking() {
    return rankData().then(function (rk) {
      if (!rk) throw 0; var list = (rk.items || []).slice(0, 8); if (!list.length) return false;
      return Promise.all(list.map(function (x) { return goodsInfo(x.code); })).then(function (arr) {
        var rows = [];
        arr.forEach(function (g, i) { if (g && g.price && !g.soldout) rows.push({ g: g, rank: list[i].rank || i + 1 }); });
        rows = rows.slice(0, 4); if (!rows.length) return false;
        var anchor = D.getElementById('block_of_event');
        section('ranking', shead({ tone: 'y', icon: 'crown', title: esc(rk.title || 'いま売れているアイテム'), sub: esc(rk.period || '') + 'の購入数順（drug store\'s WEBSHOPの実績）' }) + '<div class="sis-grid">' +
          rows.map(function (r) { return card(r.g, { rank: r.rank }); }).join('') + '</div>', anchor, 'before');
        return true;
      });
    }).catch(function () { SIS.active.ranking = 'データ待ち'; return false; });
  }

  /* 14. さらに◯%OFF表示（BOでプロモーションを作ってから） */
  /* 14. いま使えるクーポン・まとめ割を、商品の価格の横に出す（クーポン・キャンペーンがある期間だけ）
     例：boohallo26（セール品にも使える500円OFF）／まとめてお得キャンペーン（2点で10%・3点以上で20%OFF、2026-07に実施） */
  FX.offers = function () {
    var list = (C.offers || []).filter(function (o) { return !o.off && (!o.from || now() >= new Date(o.from)) && (!o.to || now() < new Date(o.to)); }); if (!list.length) return;
    var n = 0;
    list.forEach(function (o) {
      var inScope = !o.scopePaths || !o.scopePaths.length || o.scopePaths.some(function (p) { return P.indexOf(p) === 0; });
      var txt = o.type === 'bundle' ? o.label : (o.code ? 'クーポン「' + o.code + '」で' : '') + o.label;
      if (PAGE === 'list' && inScope) {
        D.querySelectorAll('.block-goods-detail-j--price-items, .block-thumbnail-t--price-items, [class*="--price-items"]').forEach(function (box) {
          if (o.saleOnly && !/通常価格/.test(box.textContent)) return; if (box.querySelector('.sis-offer')) return;
          var p = num((box.querySelector('[class*="--price"]:not([class*="default"])') || box).textContent);
          var short = o.type === 'yen' && p > o.yen ? (o.short || 'クーポン併用で') + ' ' + yen(p - o.yen) : o.type === 'percent' && p ? (o.short || 'クーポン併用で') + ' ' + yen(Math.floor(p * (100 - o.rate) / 100)) : o.label; // 一覧は1行で短く
          box.appendChild(h('<div class="sis-root sis-offer"><span class="sis-xoff">' + esc(short) + '</span></div>')); n++;
        });
      }
      if (PAGE === 'goods' && (!o.saleOnly || D.querySelector('.block-goods-price--default-price'))) {
        var pr = D.querySelector('.block-goods-price--price'), p = num(pr && pr.textContent);
        if (pr && p) { var pay = o.type === 'yen' && p > o.yen ? '　この商品1点なら ' + yen(p - o.yen) : o.type === 'percent' ? '　お支払い ' + yen(Math.floor(p * (100 - o.rate) / 100)) : ''; pr.parentNode.appendChild(h('<div class="sis-root sis-offer"><span class="sis-xoff" style="font-size:14px;padding:6px 12px">' + esc(txt) + esc(pay) + (o.until ? '（' + esc(o.until) + '）' : '') + '</span></div>')); n++; }
      }
      if (PAGE === 'cart' && o.type === 'bundle' && o.tiers) {
        cart(true).then(function (c) {
          var t = o.tiers.filter(function (x) { return x.n > c.count; })[0], cur = o.tiers.filter(function (x) { return x.n <= c.count; }).pop();
          var msg = t ? 'あと' + (t.n - c.count) + '点で <b>さらに' + t.rate + '%OFF</b>（' + esc(o.name || 'まとめ割') + '）' : '<b>' + cur.rate + '%OFF</b> が適用される点数です（' + esc(o.name || 'まとめ割') + '）';
          var anchor = D.querySelector('.block-cart--container') || D.querySelector('.block-cart'); if (anchor) anchor.parentNode.insertBefore(h('<div class="sis-root sis-ordnote" style="max-width:1200px;margin:10px auto">' + msg + '</div>'), anchor);
        });
      }
    });
    if (n) { SIS.active.offers = n + '件'; track('offers', 'impression', { sis_value: n }); }
  };
  FX.extraOff = function () {
    var x = C.extraOff || {}; if (!x.on && !DEMO) return;
    var rate = x.rate || 20, lab = (x.label || 'カートでさらに{rate}%OFF').replace('{rate}', rate) + (x.on ? '' : '（BO設定待ちのプレビュー）');
    var inScope = (x.scopePaths || []).some(function (p) { return P.indexOf(p) === 0; });
    var n = 0;
    if (PAGE === 'list' && inScope) {
      D.querySelectorAll('.block-goods-detail-j--price-items, .block-thumbnail-t--price-items, [class*="--price-items"]').forEach(function (box) {
        var p = num((box.querySelector('[class*="--price"]:not([class*="default"])') || box).textContent); if (!p) return;
        box.appendChild(h('<div class="sis-root"><span class="sis-xoff">' + ic('tag') + 'さらに' + rate + '%OFF → ' + yen(Math.floor(p * (100 - rate) / 100)) + '</span></div>')); n++;
      });
    }
    if (PAGE === 'goods' && D.querySelector('.block-goods-price--default-price')) {
      var pr = D.querySelector('.block-goods-price--price'); var p = num(pr && pr.textContent);
      if (p) { pr.parentNode.appendChild(h('<div class="sis-root"><span class="sis-xoff" style="font-size:14px;padding:6px 12px">' + ic('tag') + esc(lab) + '　お支払い ' + yen(Math.floor(p * (100 - rate) / 100)) + '</span></div>')); n++; }
    }
    if (n) { SIS.active.extraOff = x.on ? 'on' : 'プレビュー（BO設定待ち）'; track('extraOff', 'impression', { sis_value: n }); }
  };

  /* 15. コーデまとめ買い */
  FX.coord = function () {
    if (PAGE !== 'goods') return;
    var code = codeOf(P);
    fetch(CDN + 'data/coords.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (data) {
      var hit = (data.coords || []).filter(function (c) { return c.goods.indexOf(code) >= 0; })[0] ||
        (data.coords || []).filter(function (c) { return c.goods.some(function (g) { return stem(g) === stem(code); }); })[0];
      if (!hit) return;
      return Promise.all(hit.goods.map(goodsInfo)).then(function (arr) {
        arr = arr.filter(function (g) { return g && g.price; }); if (arr.length < 2) return;
        var avail = arr.filter(function (g) { return !g.soldout; });
        var sum = avail.reduce(function (s, g) { return s + g.price; }, 0);
        return cart().then(function (c) {
          var inCart = {}; c.items.forEach(function (i) { inCart[i.code] = 1; });
          var add = avail.filter(function (g) { return !inCart[g.code]; });
          var after = c.total + add.reduce(function (s, g) { return s + g.price; }, 0);
          var ship = after >= SHOP.freeShipping ? '<span class="sis-tag sis-t-g">' + ic('truck') + 'まとめて買うと送料無料</span>' : '<span class="sis-tag">あと ' + yen(SHOP.freeShipping - after) + ' で送料無料</span>';
          var anchor = D.querySelector('.block-add-cart');
          var el = section('coord', shead({ tone: 'p', icon: 'shirt', title: 'このアイテムを使ったスタッフコーデ', sub: esc(hit.label), more: { href: hit.page, label: 'コーデ一覧' } }) +
            '<div class="sis-coord"><a href="' + esc(hit.page) + '"><img src="' + esc(hit.img) + '" alt="スタッフコーデ"></a><div><div class="sis-grid">' + arr.map(function (g) { return card(g, { badge: g.soldout ? '<span class="sis-tag sis-t-p">在庫なし</span>' : '' }); }).join('') + '</div>' +
            '<div class="sis-sum"><div class="sis-sum-p">コーデ' + avail.length + '点の合計<br><b>' + yen(sum) + '</b>　' + ship + '</div>' +
            (add.length ? '<button type="button" class="sis-btn" id="sis-coord-all">' + ic('cart') + 'まとめてカートへ（' + add.length + '点）</button>' : '<span>コーデのアイテムはすべてカートに入っています</span>') + '</div></div></div>',
            D.querySelector('.block-goods-detail') || anchor, 'after');
          var b = el.querySelector('#sis-coord-all');
          if (b) b.onclick = function () {
            b.disabled = true; b.textContent = 'カートに追加しています…'; track('coord', 'add_all', { sis_value: add.length });
            add.reduce(function (p, g) { return p.then(function () { return addToCart(g.code); }); }, Promise.resolve()).then(function () { L.href = '/shop/cart/cart.aspx'; });
          };
        });
      });
    }).catch(function () {});
  };

  /* 16. カゴ落ち表示 */
  FX.cartReminder = function (forced) {
    if (!forced && (PAGE === 'cart' || PAGE === 'order' || !newSession || ss('cartRemShown'))) return;
    cart().then(function (c) {
      if (!c.count) return; ss('cartRemShown', 1);
      var first = c.items[0], prev = ls('cartPrices') || {}, nowP = {};
      Promise.all(c.items.slice(0, 6).map(function (i) { return i.code ? goodsInfo(i.code) : Promise.resolve(null); }).concat([stockMap()])).then(function (gs) {
        var rest = SHOP.freeShipping - c.total, cnt = { out: 0, low: 0, sale: 0, drop: 0 };
        // 商品ごとの状態：在庫切れ（×）／残りわずか（△）／前に見たときより値下がり／セール中（通常価格つき）
        var rows = c.items.slice(0, 6).map(function (it, k) {
          var g = gs[k] || {}, unit = it.qty ? Math.round(it.amt / it.qty) : 0, p0 = prev[it.code];
          if (it.code && (g.price || unit)) nowP[it.code] = g.price || unit;
          var stl = stockText(it.code, g.low);
          var st = g.soldout ? ['out', '在庫切れになりました'] : stl ? ['low', stl] : p0 && g.price && g.price < p0 ? ['drop', yen(p0 - g.price) + '値下がり'] : g.orig && g.price && g.orig > g.price ? ['sale', 'セール中'] : null;
          var dm = (Q.get('sis_cartstate') || '').split(',')[k]; // 画面確認用：sis_cartstate=out,low,drop
          if (dm) st = { out: ['out', '在庫切れになりました'], low: ['low', '在庫残りわずか'], low2: ['low', '在庫残り2点'], drop: ['drop', '¥500値下がり'], sale: ['sale', 'セール中'] }[dm] || st;
          if (st) cnt[st[0]]++;
          return { img: g.img || it.img, name: it.name, st: st };
        });
        ls('cartPrices', nowP);
        var flagged = rows.filter(function (r) { return r.st; });
        if (flagged.length) { SIS.active.cartReminder = Object.keys(cnt).filter(function (k) { return cnt[k]; }).map(function (k) { return k + cnt[k]; }).join(' '); track('cartReminder', 'status', { sis_label: SIS.active.cartReminder }); }
        rows.sort(function (p, q) { return stockRank(p.st && p.st[1]) - stockRank(q.st && q.st[1]); }); // 在庫切れ・在庫が少ない商品を先に
        var show = rows.slice(0, 3);
        var el = h('<div class="sis-root sis-alert sis-alert-m" id="sis-t-cartReminder"><div class="sis-tb"><div class="sis-ts">カートに入れた商品（' + c.count + '点）</div>' +
          show.map(function (r) { return '<div class="sis-am">' + (r.img ? '<img src="' + esc(r.img) + '" alt="">' : '') + '<div><span class="sis-tag ' + (r.st ? (r.st[0] === 'drop' ? 'sis-t-g' : r.st[0] === 'sale' ? '' : 'sis-t-r') : 'sis-t-n') + '">' + esc(r.st ? r.st[1] : 'カートにあります') + '</span><div class="sis-tt">' + esc(r.name) + '</div></div></div>'; }).join('') +
          '<a class="sis-btn sis-sm sis-block" href="/shop/cart/cart.aspx">カートを見る' + (rest > 0 ? '（あと' + yen(rest) + 'で送料無料）' : '') + '</a></div><button class="sis-x" aria-label="閉じる">×</button></div>');
        el.querySelector('.sis-x').onclick = function () { el.remove(); track('cartReminder', 'close'); };
        el.querySelector('a.sis-btn').onclick = function () { track('cartReminder', 'click'); };
        var waited = 0;
        (function place() { // ポップアップが開いている間は待つ。右下のお知らせはこれ1つにまとめる（気になる商品のお知らせとは同時に出さない）
          if ((SIS.popupPending || D.querySelector('.sis-modal')) && waited++ < 120 && !forced) return setTimeout(place, 1000);
          var old = D.querySelector('.sis-alert'); if (old) old.remove();
          D.body.appendChild(el); var fix = D.getElementById('sis-shipfix'); if (fix) el.style.bottom = (fix.getBoundingClientRect().height + 16 + parseInt(fix.style.bottom || 0)) + 'px';
          SIS.active.cartReminder = SIS.active.cartReminder || 'on'; SIS.alertBy = 'cart'; track('cartReminder', 'impression');
        })();
      });
    });
  };

  /* 17. カート内クロスセル（送料無料まであと少しの人へ。その人が興味を持った商品を優先） */
  function crossCandidates(rest, inCart) {
    var out = [], seen = {};
    function push(g, why) { if (!g || !g.price || g.soldout || g.price < rest || inCart[pkey(g.code)] || seen[pkey(g.code)]) return; seen[pkey(g.code)] = 1; g.why = why; out.push(g); }
    var interest = (ls('interest') || []).concat(ls('viewed') || []).slice(0, 10);
    return Promise.all(interest.map(function (x) { return goodsInfo(x.code); })).then(function (arr) {
      arr.forEach(function (g) { push(g, '最近見た商品'); });
      var cats = ls('cats') || {}, top = Object.keys(cats).sort(function (p, q) { return countIn(cats[q]) - countIn(cats[p]); })[0];
      return top ? get('/shop/c/' + top + '_ssp/', 8000).then(function (h2) { listItems(parseDoc(h2)).forEach(function (g) { push(g, 'よく見るカテゴリ'); }); }).catch(function () {}) : null;
    }).then(function () {
      if (out.length >= 4) return;
      var base = SHOP.salePage.replace(/\/$/, '');
      return [base + '_ssp/', base + '_ssp/?p=2', base + '_ssp/?p=3'].reduce(function (pr, u) { return pr.then(function () { if (out.length >= 8) return; return get(u, 8000).then(function (h2) { listItems(parseDoc(h2)).forEach(function (g) { push(g, 'セール'); }); }).catch(function () {}); }); }, Promise.resolve());
    }).then(function () {
      var rank = { '最近見た商品': 0, 'よく見るカテゴリ': 1, 'セール': 2 };
      out.sort(function (p, q) { return rank[p.why] - rank[q.why] || p.price - q.price; });
      return uniqProduct(out).slice(0, 8);
    });
  }
  FX.crossSell = function () {
    if (PAGE === 'goods') { // 商品ページ：この商品を足すと送料無料になるかを、カートボタンの上に一言
      cart().then(function (c) {
        if (!c.count) return; var rest = SHOP.freeShipping - c.total; if (rest <= 0) return;
        var price = num((D.querySelector('.block-goods-price--price') || {}).textContent); var btn = D.querySelector('.block-add-cart');
        if (!price || !btn) return;
        var msg = price >= rest ? 'この商品を足すと<b>送料無料</b>になります（カート ' + yen(c.total) + '）' : 'この商品を足すと、送料無料まであと<b>' + yen(rest - price) + '</b>';
        btn.insertBefore(h('<div class="sis-root sis-hint sis-hc" style="margin:0 0 8px">' + ic('truck') + '<span>' + msg + '</span></div>'), btn.firstChild);
        SIS.active.crossSell = 'goods'; track('crossSell', 'goods_hint', { sis_value: rest });
      });
      return;
    }
    if (PAGE !== 'cart') return;
    cart(true).then(function (c) {
      if (!c.count) return;
      var rest = SHOP.freeShipping - c.total; if (rest <= 0) return;
      var inCart = {}; c.items.forEach(function (i) { if (i.code) inCart[pkey(i.code)] = 1; });
      crossCandidates(rest, inCart).then(function (pick) {
        if (!pick.length) return;
        var anchor = D.querySelector('.block-cart--container') || D.querySelector('.block-cart');
        var el = section('crossSell', shead({ tone: 'sale', icon: 'truck', title: 'あと ' + yen(rest) + ' で送料無料　この1点でクリア', sub: '最近見た商品・よく見るカテゴリから、足りない額以上のものを選んでいます' }) + '<div class="sis-grid sis-4">' +
          pick.map(function (g) { return card(g, { add: true, why: g.why }); }).join('') + '</div>', anchor, 'after');
        bindAdd(el);
      });
    });
  };

  /* ---------- 計測パネル（sis_debug=1） ---------- */
  var dbg;
  function renderDebug() {
    if (Q.get('sis_debug') !== '1') return;
    if (!dbg) { dbg = h('<div class="sis-root sis-panel" style="left:auto;right:10px;bottom:10px;width:380px"></div>'); onReady(function () { D.body.appendChild(dbg); }); }
    dbg.innerHTML = '<b>GA4に送るイベント（' + SIS.events.length + '件）</b><div class="sis-note" style="margin:2px 0 6px">イベント名 sis_event／パラメータ sis_feature・sis_action・sis_variant</div><table>' +
      SIS.events.slice(-14).reverse().map(function (e) { return '<tr><td>' + e.time + '</td><td><b>' + esc(e.sis_feature) + '</b></td><td>' + esc(e.sis_action) + '</td><td>' + esc(e.sis_variant || e.sis_label || '') + '</td></tr>'; }).join('') + '</table>';
  }

  /* ---------- 関係者チップ ---------- */
  var NAMES = { rankBar: '会員ランクバー', welcomeSpin: 'はじめての方ルーレット（新規会員限定）', headerSplit: 'ヘッダーの分割（残り時間・コード）', orderCoupon: '購入手続きでくじのクーポンを自動入力', orderDone: '注文完了の記録', listStock: '一覧の在庫（残り◯点）', bestBadge: '商品ページの週間順位', offers: 'クーポン・まとめ割の表示', proof: '人気の実数（旅行サイト型）', proofList: '一覧の週間順位', interestTop: '気になる商品（トップ）', popup: 'ポップアップ枠', interestAlert: '気になる商品のお知らせ', eventOrder: 'イベント枠の並べ替え', exit: '離脱時ポップアップ', source: '流入元別の出し分け', coupon: '入店時クーポン', shipbar: '送料無料バー', countdown: '期限カウントダウン', kuji: 'くじ', rank: '会員ランク別UI', newRepeat: '新規／リピーター', catBanner: '閲覧カテゴリ別バナー', sizeMemo: 'サイズ記憶', modelSize: 'サイズの目安', lowStock: '在庫僅少バッジ', ranking: '売れ筋ランキング', rankAdd: 'ランキング掲載商品のカート投入（記録）', extraOff: 'さらに◯%OFF', coord: 'コーデまとめ買い', cartReminder: 'カゴ落ち表示', crossSell: 'カート内クロスセル' };
  function chip() {
    if (Q.get('sis_chip') === '0') return;
    var c = h('<button class="sis-root sis-chip">SIS施策 ON</button>'); var panel;
    c.onclick = function () {
      if (panel) { panel.remove(); panel = null; return; }
      panel = h('<div class="sis-root sis-panel"><b>この画面で動いている施策</b> <span class="sis-note">v' + esc(C.version) + ' · ' + esc(SIS.ref) + '</span><table>' +
        Object.keys(NAMES).map(function (k) { return '<tr><td>' + NAMES[k] + '</td><td>' + (F[k] === false ? '停止中' : esc(SIS.active[k] || '—')) + '</td><td><a href="#" data-show="' + k + '">出す</a></td></tr>'; }).join('') +
        '</table><p style="margin:8px 0 0"><a href="#" data-reset>はじめての訪問に戻す</a>　<a href="?sis=off">関係者モードを終了</a></p></div>');
      panel.querySelectorAll('[data-show]').forEach(function (a) { a.onclick = function (e) { e.preventDefault(); SIS.show(a.getAttribute('data-show')); }; });
      panel.querySelector('[data-reset]').onclick = function (e) { e.preventDefault(); ['welcomeShown', 'visits', 'kujiDay', 'size', 'cats', 'viewed'].forEach(function (k) { ls(k, null); }); try { sessionStorage.clear(); } catch (x) {} L.reload(); };
      D.body.appendChild(panel);
    };
    D.body.appendChild(c);
  }

  SIS.show = function (k) { var p = k.split(':'); if (p[0] === 'popup') return FX.popup(p[1] || true); if (k === 'welcome') return FX.popup('line'); var fn = FX[k === 'cart' ? 'cartReminder' : k === 'alert' ? 'interestAlert' : k]; if (fn) fn(true); };

  /* ---------- 起動 ---------- */
  onReady(function () {
    style();
    if (!PROD) { recordViewed(); trackInterest(); }
    else { var up = {}; Object.keys(C.abFeatures || {}).forEach(function (g) { if (g.charAt(0) !== '_' && g !== 'all') { up[upName(g, 'ab')] = abVariant(g); up[upName(g, 'unit')] = unitOf(C.abFeatures[g]); } }); ga('set', 'user_properties', up); } // 訪問者全員に群を付ける（訪問者1人あたり売上を群ごとに出すため）
    var order = ['orderCoupon', 'orderDone', 'headerSplit', 'countdown', 'source', 'coupon', 'rank', 'shipbar', 'eventOrder', 'interestTop', 'newRepeat', 'catBanner', 'ranking', 'rankAdd', 'rankBar', 'proofList', 'listStock', 'bestBadge', 'sizeMemo', 'modelSize', 'lowStock', 'proof', 'offers', 'extraOff', 'coord', 'crossSell', 'cartReminder', 'interestAlert', 'welcomeSpin', 'popup', 'kuji', 'exit'];
    var slot = C.topSlot || {};
    if (!PROD && PAGE === 'top' && slot.mode === 'one' && !Q.get('sis_only')) { // トップの「あなた向け枠」は優先順に1つだけ出す
      var so = (slot.order || ['interestTop', 'newRepeat', 'catBanner']).filter(function (k) { return F[k] !== false && FX[k]; });
      var soOn = so.filter(function (k) { return featureOn(k); });
      order = order.filter(function (k) { return so.indexOf(k) < 0; });
      soOn.reduce(function (pr, k) { return pr.then(function (done) { if (done) return true; try { return Promise.resolve(FX[k](false)).then(function (r) { return !!r; }); } catch (e) { return false; } }); }, Promise.resolve(false));
    }
    var only = (Q.get('sis_only') || '').split(',').filter(Boolean);
    stockMap();
    order.forEach(function (k) { if (!fOn(k) || !FX[k] || only.length && only.indexOf(k) < 0 || !featureOn(k)) return; try { FX[k](false); } catch (e) { SIS.active[k] = 'エラー'; if (window.console) console.warn('[SIS]', k, e); } });
    var sh = Q.get('sis_show'); if (sh) setTimeout(function () { SIS.show(sh); }, 600);
    if (!PROD || STAFF) { chip(); renderDebug(); }
  });
})();

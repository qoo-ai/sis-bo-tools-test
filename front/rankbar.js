/* SIS 会員ランクバー — drug store's（#SP-5 / 04 会員ランクバー）
   ログイン中の会員に「いまのランク」「あといくらで上がるか」「あといくら買わないと下がるか」を1つのカードで出す。
   ・金額は、マイページにメルカートが出している「（次のランク）になるには…までに あと¥◯のご注文」から読む（マイページと必ず同じ金額になる）
     3か月の累計 ＝ 次のランクの基準額 − あと¥◯。最上位の会員など、この文が出ないときだけ購入履歴から足し算する
   ・読むページ：/shop/customer/menu.aspx（読めないときだけ /shop/customer/history.aspx）。30分に1回・ログイン中だけ
   ・出す場所：PCは左の「現在のランク」の画像と入れ替え、商品ページはカートボタンの上、スマホはページの上
   ・この部品は、呼び出した画面にだけ出る（呼び出し条件は app.js 側で決める）
   案：f＝吹き出し型（関様 2026-12-28 決定。ぶたが話しかける。累計金額は出さない、期限は「◯月◯日まで」、下がる表現は使わない）／t＝現在のランク→次の更新まで残り（カウントダウン）→（ランク名）維持まで残り／に昇格まで残り→金額（増田案 2026-12-27）／n＝つぎの目標を1つだけ大きく／1＝7番をそのまま大きく／3＝急ぐほうを大きく／9＝特典の差つき
   しくみ（2026-12-27 増田確認）：
   ・下がる側：出すのは「いまのランクをキープする金額」だけ（2段以上下がりそうな人にも同じ）
   ・上がる側：1つ上のランクを目標に出し、届いたらその次、最後はVIPig。全部届いたら「1/1からVIPig」
   ・ランクの付け替え：毎月1日の朝に、前月末までの3か月の購入金額でメルカートが自動で行う */
(function () {
  'use strict';
  var D = document, W = window, P = location.pathname;
  var IMG = '/img/usr/rank/';
  var R = [ // 高い順。基準額・特典は「会員ランクについて」（/shop/pages/rank.aspx）
    { n: 'VIPig', min: 120000, im: 'vip.png', bg: '#E8CFA6', pt: '5倍', cp: '20%' },
    { n: 'ぶたのおひめさま', s: 'おひめさま', c: 'おひめさま', min: 70000, im: 'queen.png', bg: '#E9C9E6', pt: '4倍', cp: '15%' },
    { n: 'セレブぶた', c: 'セレブ', min: 35000, im: 'celeb.png', bg: '#F1B7D3', pt: '3倍', cp: '10%' },
    { n: 'おしゃれぶた', c: 'おしゃれ', min: 15000, im: 'osya.png', bg: '#CFE1F4', pt: '2倍', cp: '10%' },
    { n: 'こぶた', min: 0, im: 'kobuta.png', bg: '#FBE1E8', pt: 'なし', cp: 'なし' }];
  var UPB = '#F5E580', DNB = '#F9B596', OKB = '#DCEBDF', UPC = '#7A2A10', DNC = '#143F73';
  function esc(v) { return String(v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function yen(n) { return '¥' + Math.max(0, Math.round(n)).toLocaleString('ja-JP'); }
  function num(t) { return +String(t || '').replace(/[^\d]/g, '') || 0; }
  function find(name) { name = String(name || '').trim(); for (var i = 0; i < R.length; i++) if (name === R[i].n) return i; return -1; }

  var SP = !!D.querySelector('link[href*="sb_layout"]'); // メルカートのスマホ版の画面
  function member() { return [].slice.call(D.scripts).some(function (s) { return !s.src && /user_id\s*:\s*['"][^'"]+['"]/.test(s.textContent); }); } // ログイン中だけ会員IDがページに入る

  /* ---------- 会員の状態を読む ---------- */
  function page(url) { return fetch(url, { credentials: 'include' }).then(function (r) { if (!r.ok) throw 0; return r.text(); }).then(function (t) { return new DOMParser().parseFromString(t, 'text/html'); }); }
  function jst() { var t = new Date(Date.now() + 9 * 36e5); return { y: t.getUTCFullYear(), m: t.getUTCMonth() }; } // m は0始まり
  function fromMenu(d) {
    var me = find((d.querySelector('.block-mypage--rank-name') || {}).textContent); if (me < 0) return null;
    var nx = find((d.querySelector('.block-mypage--rank-next') || {}).textContent), st = d.querySelector('.block-mypage--rank-condition-2-status');
    var m = st && st.textContent.replace(/\s/g, '').match(/あと[￥¥\\]?([\d,]+)/), amt = null;
    if (nx >= 0 && m) amt = R[nx].min - num(m[1]);
    return { me: me, amt: amt != null && amt >= 0 ? amt : null, zero: !!m && num(m[1]) === 0 }; // zero＝次のランクにもう届いている（その先は購入履歴で数える）
  }
  function fromHistory(d) { // 今月＋前の2か月の注文（キャンセルを除く）
    var t = jst(), from = Date.UTC(t.y, t.m - 2, 1), sum = null;
    [].slice.call(d.querySelectorAll('table')).forEach(function (tb) {
      var hd = [].slice.call(tb.querySelectorAll('th')).map(function (x) { return x.textContent.replace(/\s+/g, ''); });
      var a = hd.indexOf('注文日'), b = hd.indexOf('注文金額合計'), c = hd.indexOf('処理状態'); if (a < 0 || b < 0) return; if (sum == null) sum = 0;
      [].slice.call(tb.querySelectorAll('tr')).forEach(function (tr) {
        var td = [].slice.call(tr.querySelectorAll('td')).map(function (x) { return x.textContent.trim(); }), m = (td[a] || '').match(/(\d{4})\/(\d{1,2})\/(\d{1,2})/);
        if (!m || (c >= 0 && /キャンセル|取消/.test(td[c] || ''))) return;
        if (Date.UTC(+m[1], +m[2] - 1, +m[3]) >= from) sum += num(td[b]);
      });
    });
    return sum;
  }
  function read() {
    if (!member()) return Promise.resolve(null); // 未ログインなら何も読まない
    var K = 'sis_rkbar', c = null; try { c = JSON.parse(sessionStorage.getItem(K)); } catch (e) {}
    if (c && Date.now() - c.t < 18e5) return Promise.resolve(c.v);
    return page('/shop/customer/menu.aspx').then(function (d) {
      var v = fromMenu(d); if (!v) return null;
      if (v.amt != null && !v.zero) return v;
      return page('/shop/customer/history.aspx').then(function (h) { var x = fromHistory(h); v.amt = v.amt == null ? x : Math.max(v.amt, x || 0); delete v.zero; v.h = 1; /* h＝金額が購入履歴の合計に頼っている（履歴が複数ページだと少なく出るおそれ。出すかどうかは app.js 側で決める） */ return v.amt == null ? null : v; });
    }).then(function (v) { try { if (v) sessionStorage.setItem(K, JSON.stringify({ t: Date.now(), v: v })); } catch (e) {} return v; }).catch(function () { return null; });
  }

  /* ---------- 出す内容を決める（me＝いまのランク、amt＝3か月の累計） ---------- */
  function decide(me, amt) {
    var i = R.length - 1; for (var k = 0; k < R.length; k++) if (amt >= R[k].min) { i = k; break; } // i＝次の1日に決まるランク
    var t = jst(), last = new Date(Date.UTC(t.y, t.m + 1, 0)), next = new Date(Date.UTC(t.y, t.m + 1, 1));
    var goals = []; // 目標を近い順に：いまのランクのキープ → 1つ上 → … → VIPig
    if (R[me].min > 0) goals.push({ t: 'keep', r: R[me], min: R[me].min });
    for (var u = me - 1; u >= 0; u--) goals.push({ t: 'up', r: R[u], min: R[u].min });
    goals.forEach(function (g) { g.done = amt >= g.min; g.rest = Math.max(0, g.min - amt); });
    var s = { me: R[me], amt: amt, to: R[i], end: (last.getUTCMonth() + 1) + '/' + last.getUTCDate(), day: (next.getUTCMonth() + 1) + '/1', endAt: +next - 9 * 36e5, goals: goals,
      next: goals.filter(function (g) { return !g.done; })[0] || null, last: goals.filter(function (g) { return g.done; }).pop() || null, up: null, dn: null, keep: 0, hot: 'up' };
    // 案1・3・9 用（同じしくみを、上と下の2行で出す）
    if (amt < R[me].min) { s.dn = { k: 'warn', a: R[me].min - amt, r: R[i] }; s.up = me > 0 ? { a: R[me - 1].min - amt, r: R[me - 1] } : null; s.hot = 'dn'; }
    else { s.dn = me === R.length - 1 && i === me ? null : { k: 'ok', r: R[i] }; s.up = i > 0 ? { a: R[i - 1].min - amt, r: R[i - 1] } : null; }
    return s;
  }

  function stateOf(s) { // 計測用の状態名（吹き出し型の出し分けと同じ順）
    var keep = s.goals[0] && s.goals[0].t === 'keep' ? s.goals[0] : null, up1 = s.goals.filter(function (x) { return x.t === 'up'; })[0] || null;
    if (keep && !keep.done) return 'keep_todo';
    if (up1 && up1.done) return 'up_done';
    if (up1) return keep ? 'keep_done' : 'up_todo';
    return 'top_done';
  }

  /* ---------- 見た目 ---------- */
  var Z = "font-family:'Zen Maru Gothic','Hiragino Maru Gothic ProN','Noto Sans JP',sans-serif;font-weight:900;";
  function d(st, c) { return '<div style="' + st + '">' + c + '</div>'; }
  function sh(r) { return esc(r.s || r.n); }
  function nm(r) { return '「' + esc(r.n) + '」'; }
  function money(n, z, c) { return '<b style="' + Z + 'font-size:' + z + 'px;line-height:1.15;color:' + c + ';white-space:nowrap">' + yen(n) + '</b>'; }
  function ic(k, z) {
    var p = { up: ['#C8401A', 'M6 10V2M2.5 5.5 6 2l3.5 3.5'], dn: ['#1D5FA6', 'M6 2v8M2.5 6.5 6 10l3.5-3.5'], ok: ['#3D7A4E', 'M2 6.5 5 9.5 10 3'] }[k]; z = z || 12;
    return '<svg aria-hidden="true" width="' + z + '" height="' + z + '" viewBox="0 0 12 12" fill="none" stroke="' + p[0] + '" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex:none"><path d="' + p[1] + '"></path></svg>';
  }
  function pig(r, w, h) { return d('flex:none;width:' + w + 'px;height:' + h + 'px;display:flex;align-items:center;justify-content:center', '<img src="' + IMG + r.im + '" alt="" style="display:block;max-width:100%;max-height:100%;width:auto;height:auto">'); }
  var F = 'font-size:12px;line-height:1.5;color:#333;';
  function dk(s) { return s.dn.k === 'ok' ? 'ok' : 'dn'; }
  function dbg(s) { return s.dn.k === 'ok' ? OKB : DNB; }
  function head(s) {
    return d('display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:11px;line-height:1.4;color:#3A2430',
      '<span style="display:flex;align-items:center;gap:5px;font-weight:700;white-space:nowrap">いまのランク<button type="button" class="sis-rkb-q" aria-label="会員ランクとは" aria-expanded="false">?</button></span><span style="white-space:nowrap">' + s.end + 'まで</span>');
  }
  function card(s, w, rad, below) {
    var n = s.me.n, z = w ? 21 : n.length > 6 ? 15 : 17;
    return d('position:relative;background:' + s.me.bg + ';border-radius:' + rad + ';padding:' + (w ? '9px 16px' : '8px 11px') + ';display:flex;align-items:center;gap:' + (w ? 12 : 8) + 'px;z-index:1',
      pig(s.me, w ? 58 : 44, w ? 50 : 40) + d('flex:1;min-width:0', head(s) + d(Z + 'font-size:' + z + 'px;line-height:1.35;white-space:nowrap;color:#3A2430', esc(n)) +
        (s.keep ? d('font-size:' + (w ? 12 : 11) + 'px;line-height:1.5;white-space:nowrap;color:#3A2430', (w ? esc(n) : '') + 'キープは あと<b>' + yen(s.keep) + '</b>') : '')));
  }
  function line(s, k, w, z) { // 1行の文
    var o = '<span style="white-space:nowrap">';
    if (k === 'up') return o + 'あと' + money(s.up.a, z, UPC) + (s.keep ? 'で' + (w ? s.day + 'から' + nm(s.up.r) : sh(s.up.r)) : 'で' + (w ? nm(s.up.r) + 'に上がる' : sh(s.up.r) + 'に')) + '</span>';
    if (s.dn.k === 'warn') return o + 'あと' + money(s.dn.a, z, DNC) + (w ? '買わないと' + nm(s.dn.r) + 'に下がる' : 'ないと下がる') + '</span>';
    if (s.dn.k === 'stay') return o + 'このままだと' + (w ? s.day + 'から<b>' + nm(s.dn.r) + '</b>' : '<b>' + sh(s.dn.r) + '</b>') + '</span>';
    return o + (s.dn.r === s.me ? nm(s.me) + 'キープ達成' : s.day + 'から' + (w ? nm(s.dn.r) + 'に決定' : sh(s.dn.r) + 'に')) + '</span>';
  }
  function p2(n) { return ('0' + n).slice(-2); }
  function left(end) { var ms = Math.max(0, end - Date.now()), x = Math.floor(ms / 1000); return Math.floor(x / 86400) + '日 ' + p2(Math.floor(x % 86400 / 3600)) + ':' + p2(Math.floor(x % 3600 / 60)) + ':' + p2(x % 60); }
  function left2(end) { var ms = Math.max(0, end - Date.now()), x = Math.floor(ms / 1000); return Math.floor(x / 86400) + '日' + Math.floor(x % 86400 / 3600) + '時間' + p2(Math.floor(x % 3600 / 60)) + '分' + p2(x % 60) + '秒'; }
  /* 決定版（f）の細かい数字・色・文。お客様の画面ではこの既定値のまま。関係者の確認パネル（trial）からだけ変えられる */
  var T0 = { amt: 26, big: 14, sub: 13, lim: 12, rad: 6, bw: 1, padY: 10, padX: 12, gap: 8, kc: '#E2601E', ink: '#444444', line: '#BBBBBB',
    tNext: 'このままいくと来月は…', tNear: '達成まであと少し！', tFar: '早速お買い物しにいこう！', tCd: 'ランク確定まで', tLink: '会員ランクについてはこちら' };
  var CTX = {}; // いま描いている場所（left＝PC左上）
  var T = {}; Object.keys(T0).forEach(function (k) { T[k] = T0[k]; });
  var QB = '<button type="button" class="sis-rkb-q" aria-label="会員ランクとは" aria-expanded="false">?</button>';
  var V = {
    f: function (s, w) { // 決定版（2026-12-30）。上から：現在のランクの画像 → 「このままいくと来月は…」とランク名 → ぶた5つ（来月のランクだけ色）→ 次の目標の吹き出し → 残り時間。見た目はサイトに合わせる（書体・文字色はサイトのまま、線は細いグレー、色は数字と来月の印だけ）
      var INK = T.ink, MU = '#777777', AC = T.kc, bd = T.bw + 'px solid ' + T.line, me = s.me, g = s.next, to = s.to, n = R.length;
      function num(x) { return Math.max(0, Math.round(x)).toLocaleString('ja-JP'); }
      function wd(t) { var c = 0; for (var i = 0; i < t.length; i++) c += t.charCodeAt(i) < 128 ? .62 : 1; return c; } // 文字数（半角は0.62字）
      function fit(t, px, mn) { return 'white-space:nowrap;font-size:' + px + 'px;font-size:max(' + mn + 'px,min(' + px + 'px,calc(100cqw / ' + (wd(t) + .4).toFixed(1) + ')))'; } // 収まらない幅では文字を小さくして1行に収める
      var sm = 'font-size:11px;font-size:min(11px,calc(100cqw / 27))';
      var lk = CTX.left ? '' : '<a class="sis-rkb-l" href="/shop/pages/rank.aspx" style="position:absolute;right:0;top:0;padding-top:0;padding-bottom:0;line-height:1.35;' + sm + '">' + esc(T.tLink) + '</a>'; // PC左上はサイト元々のリンクがすぐ下にあるので出さない
      var ttl = d('position:relative;line-height:1.35;white-space:nowrap', lk + d(sm + ';color:' + MU, esc(T.tNext)) + d('margin-left:-.25em;font-weight:700;color:' + INK + ';font-size:16px;font-size:max(14px,min(18px,calc(100cqw / 11)))', nm(to)));
      var row = '<div aria-hidden="true" style="display:flex;margin:8px 0 0">' + R.slice().reverse().map(function (r) {
        var on = r === to, go = !!g && r === g.r;
        var face = '<span style="display:flex;align-items:center;justify-content:center;width:34px;height:34px;margin:0 auto 3px;border-radius:50%;background:' + r.bg + ';' + (on ? 'box-shadow:0 0 0 2px #fff,0 0 0 4px ' + AC : go ? 'opacity:.6;box-shadow:0 0 0 1px #fff,0 0 0 2px #999' : 'opacity:.28;filter:grayscale(1)') + '"><img src="' + IMG + r.im + '" alt="" width="25" height="25" style="display:block;width:25px;height:25px"></span>';
        var tag = on ? '<span style="position:absolute;top:0;left:50%;transform:translateX(-50%);padding:0 4px;border-radius:2px;background:' + AC + ';color:#fff;font-size:9px;line-height:11px;font-weight:700;white-space:nowrap">来月</span>' : '';
        return d('flex:1;min-width:0;position:relative;padding-top:13px;text-align:center;white-space:nowrap;line-height:1.2;font-size:9px;font-size:min(9.5px,calc(100cqw / 23.5));' + (on ? 'font-weight:700;color:' + AC : 'color:' + (go ? INK : '#BBBBBB')), tag + face + esc(r.c || r.n));
      }).join('') + '</div>';
      var L, t1;
      if (g) { t1 = g.t === 'keep' ? 'のキープまで' : 'に昇格まで';
        L = d('font-weight:700;line-height:1.5;color:' + INK + ';' + fit('「' + g.r.n + '」' + t1, T.big, 10), nm(g.r) + t1) +
          d('font-weight:700;white-space:nowrap;line-height:1.2;font-size:' + (T.big + 1) + 'px;color:' + INK, 'あと<b style="font-size:' + T.amt + 'px;color:' + AC + ';font-variant-numeric:tabular-nums;margin:0 3px">' + num(g.rest) + '</b>円') +
          d('line-height:1.6;color:' + INK + ';' + fit(g.rest <= 10000 ? T.tNear : T.tFar, T.sub, 10), esc(g.rest <= 10000 ? T.tNear : T.tFar));
      } else { t1 = to === me ? 'キープ達成！' : 'に昇格達成！'; // いちばん上まで届いた
        L = d('font-weight:700;line-height:1.5;color:' + INK + ';' + fit('「' + to.n + '」' + t1, T.big, 10), nm(to) + t1) + d('line-height:1.6;color:' + INK + ';' + fit('来月から「' + to.n + '」♪', T.sub, 10), (to === me ? '来月も' : '来月から') + nm(to) + '♪'); }
      var x = ((n - 1 - R.indexOf(g ? g.r : to)) + .5) * (100 / n); // 吹き出しのしっぽは、次の目標（なければ来月のランク）のぶたの下
      var tail = '<span aria-hidden="true" style="position:absolute;top:-6px;left:' + x + '%;margin-left:-5px;width:10px;height:10px;background:#fff;border-left:' + bd + ';border-top:' + bd + ';transform:rotate(45deg)"></span>';
      var bub = d('container-type:inline-size;position:relative;margin-top:10px;border:' + bd + ';border-radius:' + T.rad + 'px;background:#fff;padding:8px 12px', tail + L);
      var lim = d('margin-top:8px;padding-top:6px;border-top:1px solid #DDDDDD;display:flex;flex-wrap:wrap;gap:0 6px;font-size:' + T.lim + 'px;line-height:1.5;color:#666666', '<span style="white-space:nowrap">' + esc(T.tCd) + '</span><span style="white-space:nowrap">残り<b class="sis-rkb-cd" data-fmt="jp" data-end="' + s.endAt + '" style="margin-left:3px;color:' + AC + ';font-variant-numeric:tabular-nums">' + left2(s.endAt) + '</b></span>');
      return d('max-width:340px;font-family:inherit;font-size:13px;line-height:1.5;color:' + INK, '<img src="' + IMG + 'rank_' + me.im.replace('.png', '.jpg') + '" alt="現在のランク ' + esc(me.n) + '" width="250" height="100" style="display:block;width:100%;height:auto;margin:0 0 ' + T.gap + 'px">' +
        d('border:' + bd + ';border-radius:' + T.rad + 'px;background:#fff;padding:' + T.padY + 'px ' + T.padX + 'px', d('container-type:inline-size', ttl + row + bub + lim)));
    },
    t: function (s, w) { // 現在のランク → 次の更新まで残り → （ランク名）維持まで残り／に昇格まで残り → 金額
      var g = s.next, keep = g && g.t === 'keep', bg = !g ? OKB : keep ? DNB : UPB, c = !g ? '#1F5B33' : keep ? DNC : UPC, px = w ? 16 : 11, n = s.me.n;
      var top = d('background:' + s.me.bg + ';padding:' + (w ? '10px ' : '8px ') + px + 'px;display:flex;align-items:center;gap:' + (w ? 12 : 8) + 'px', pig(s.me, w ? 58 : 44, w ? 50 : 40) +
        d('flex:1;min-width:0', d('display:flex;align-items:center;gap:5px;font-size:11px;line-height:1.4;font-weight:700;color:#3A2430;white-space:nowrap', '現在のランク' + QB) + d(Z + 'font-size:' + (w ? 22 : n.length > 6 ? 16 : 18) + 'px;line-height:1.35;white-space:nowrap;color:#3A2430', esc(n))));
      var cd = d('background:#fff;padding:6px ' + px + 'px;display:flex;align-items:baseline;justify-content:space-between;gap:6px;font-size:12px;line-height:1.5;color:#333;white-space:nowrap', '<span>次の更新まで残り</span><b class="sis-rkb-cd" data-end="' + s.endAt + '" style="font-size:' + (w ? 17 : 15) + 'px;font-variant-numeric:tabular-nums;color:#3A2430">' + left(s.endAt) + '</b>');
      var goal = g ? d('font-size:' + (w ? 13 : 12) + 'px;line-height:1.5;font-weight:700;white-space:nowrap', esc(g.r.n) + (keep ? '維持まで残り' : 'に昇格まで残り')) + d('white-space:nowrap', money(g.rest, w ? 36 : 30, c))
        : d('font-size:' + (w ? 13 : 12) + 'px;line-height:1.5;font-weight:700;white-space:nowrap', esc(s.to.n) + (s.to === s.me ? 'の維持が決定' : 'に昇格が決定')) + d(Z + 'display:flex;align-items:center;gap:6px;font-size:' + (w ? 28 : 24) + 'px;line-height:1.3', ic('ok', 18) + '達成');
      return d('border:2px solid #3A2430;border-radius:12px;overflow:hidden;background:#fff', top + cd + d('background:' + bg + ';color:' + c + ';padding:' + (w ? '8px ' : '7px ') + px + 'px', goal));
    },
    n: function (s, w) { // つぎの目標を1つだけ大きく。届いたら緑のチェックになり、次の目標に入れ替わる
      var g = s.next, px = w ? 14 : 11, o = '', bg = UPB, c = UPC;
      if (s.last) o += d(F + 'background:' + OKB + ';padding:4px ' + px + 'px;display:flex;align-items:center;gap:5px;font-weight:700;color:#1F5B33;white-space:nowrap', ic('ok') + (s.last.t === 'keep' ? 'キープ達成' : s.day + 'から' + (w ? nm(s.last.r) : sh(s.last.r)) + 'に決定'));
      if (g) {
        var keep = g.t === 'keep'; if (keep) { bg = DNB; c = DNC; }
        var pct = Math.max(4, Math.min(100, Math.round(s.amt / g.min * 100)));
        o += d(F + 'background:' + bg + ';padding:' + (w ? '9px 14px' : '8px 11px') + ';color:' + c,
          d('display:flex;flex-wrap:wrap;align-items:baseline;gap:0 4px', '<span style="white-space:nowrap"><span style="font-size:12px;font-weight:700">あと</span> ' + money(g.rest, w ? 28 : 24, c) + '</span><span style="font-size:' + (w ? 14 : 13) + 'px;font-weight:700;white-space:nowrap">で' + (keep ? 'キープ' : (w ? nm(g.r) : sh(g.r)) + 'にアップ') + '</span>') +
          d('display:flex;align-items:center;gap:6px;margin-top:4px', d('flex:1;height:8px;border-radius:4px;background:#fff;overflow:hidden', d('width:' + pct + '%;height:100%;border-radius:4px;background:' + (keep ? '#1D5FA6' : '#C8401A'), '')) + pig(g.r, 24, 20)) +
          (keep ? d('font-size:11px;line-height:1.5;font-weight:700;white-space:nowrap', '足りないと ' + s.day + ' にランクダウン') : ''));
      } else o += d(F + 'background:' + UPB + ';padding:8px ' + px + 'px;font-weight:700;color:' + UPC + ';white-space:nowrap', 'いちばん上のランクです');
      var later = g ? s.goals.slice(s.goals.indexOf(g) + 1) : [];
      var road = later.length ? d('display:flex;align-items:center;gap:3px;padding:5px ' + px + 'px;font-size:11px;line-height:1.4;color:#5A5A5A;background:#fff;white-space:nowrap', '<span>その先：</span>' + later.map(function (x, j) { return (j ? '<span aria-hidden="true">›</span>' : '') + '<b>' + esc(x.r.c || x.r.n) + '</b>'; }).join('')) : '';
      return d('border:2px solid #3A2430;border-radius:12px;overflow:hidden;background:#fff', card(s, w, '0') + o + road);
    },
    1: function (s, w) { // 7番をそのまま大きく
      var m = w ? 10 : 6, z = w ? 19 : 17;
      return (s.up ? d(F + 'margin:0 ' + m + 'px -6px;padding:6px 10px 12px;background:' + UPB + ';border-radius:8px 8px 0 0;display:flex;align-items:center;gap:5px', ic('up') + line(s, 'up', w, z)) : '') + card(s, w, '10px') +
        (s.dn ? d(F + 'margin:-6px ' + m + 'px 0;padding:12px 10px 6px;background:' + dbg(s) + ';border-radius:0 0 8px 8px;display:flex;align-items:center;gap:5px', ic(dk(s)) + line(s, 'dn', w, z)) : '');
    },
    3: function (s, w) { // 急ぐほうを大きく
      function small(k) { return d(F + 'background:#fff;padding:5px ' + (w ? 14 : 11) + 'px;display:flex;align-items:center;gap:5px', ic(k === 'up' ? 'up' : dk(s)) + line(s, k, w, 14)); }
      function big(k) {
        if (k === 'dn' && s.dn.k !== 'warn') return small(k);
        var up = k === 'up', a = up ? s.up.a : s.dn.a, r = up ? s.up.r : s.dn.r;
        var t = up ? 'で' + (s.keep ? s.day + 'から' + (w ? nm(r) : sh(r)) : (w ? nm(r) + 'に上がる' : sh(r) + 'に')) : (w ? 'ないと' + nm(r) + 'に下がる' : 'ないと' + sh(r));
        var n = '<span style="font-size:13px">あと</span>' + money(a, w ? 30 : 25, up ? UPC : DNC);
        return d(F + 'background:' + (up ? UPB : DNB) + ';padding:' + (w ? '9px 14px' : '7px 11px') + ';display:flex;align-items:center;gap:7px', ic(k === 'up' ? 'up' : 'dn', 18) + d('min-width:0', w ? d('display:flex;align-items:baseline;gap:3px;white-space:nowrap', n + '<span style="font-size:12px;font-weight:700">' + t + '</span>') : d('white-space:nowrap', n) + d('font-size:12px;font-weight:700;line-height:1.4;white-space:nowrap', t)));
      }
      return d('border:2px solid #3A2430;border-radius:12px;overflow:hidden', (s.up ? (s.hot === 'up' ? big : small)('up') : '') + card(s, w, '0') + (s.dn ? (s.hot === 'dn' ? big : small)('dn') : ''));
    },
    9: function (s, w) { // 特典の差つき
      function perk(a, b) {
        var L = [['ポイントデー', a.pt, b.pt], ['クーポン', a.cp, b.cp]].filter(function (x) { return x[1] !== x[2]; }); if (!L.length) return '';
        return d('display:flex;gap:' + (w ? 12 : 8) + 'px;font-size:11px;line-height:1.5;margin-top:3px', (w ? L : L.slice(0, 1)).map(function (x) { return '<span style="white-space:nowrap">' + x[0] + ' ' + x[1] + '→<b>' + x[2] + '</b></span>'; }).join(''));
      }
      function row(k) {
        var up = k === 'up', r = up ? s.up.r : s.dn.r;
        return d(F + 'background:' + (up ? UPB : dbg(s)) + ';border-radius:8px;padding:7px ' + (w ? 12 : 9) + 'px;display:flex;gap:6px', d('padding-top:5px', ic(up ? 'up' : dk(s))) + d('min-width:0', line(s, k, w, w ? 18 : 16) + perk(up && s.keep ? s.dn.r : s.me, r)));
      }
      var now = d('font-size:11px;line-height:1.5;background:#fff;border:1px solid ' + s.me.bg + ';border-top:0;border-radius:0 0 10px 10px;padding:4px ' + (w ? 14 : 9) + 'px;white-space:nowrap;color:#333', (w ? 'いまの特典　' : '') + 'ポイントデー <b>' + s.me.pt + '</b>　クーポン <b>' + s.me.cp + '</b>');
      return d('display:flex;flex-direction:column;gap:6px', (s.up ? row('up') : '') + d('', card(s, w, '10px 10px 0 0') + now) + (s.dn ? row('dn') : ''));
    }
  };
  var CSS = '.sis-rkb{box-sizing:border-box;text-align:left;color:#444;font-family:inherit;position:relative}.sis-rkb *{box-sizing:border-box}' +
    '.sis-rkb-q{all:unset;cursor:pointer;position:relative;width:16px;height:16px;box-sizing:border-box;border:1px solid #3A2430;border-radius:50%;font-size:11px;line-height:14px;font-weight:700;text-align:center;color:#3A2430}.sis-rkb-q:after{content:"";position:absolute;inset:-10px}.sis-rkb-q:focus-visible{outline:2px solid #1D5FA6;outline-offset:2px}' +
    '.sis-rkb-w{all:unset;cursor:pointer;position:relative;display:inline-flex;align-items:center;gap:4px;padding:4px 0;font-size:12px;line-height:1.4;color:#666;white-space:nowrap;flex:none}.sis-rkb-w span{width:15px;height:15px;box-sizing:border-box;border:1px solid #888;border-radius:50%;font-size:10px;line-height:13px;text-align:center}.sis-rkb-w:after{content:"";position:absolute;inset:-6px -4px}.sis-rkb-w:focus-visible{outline:2px solid #1D5FA6;outline-offset:2px}' +
    '.sis-rkb-l{position:relative;display:inline-block;padding:2px 0 2px 14px;font-size:13px;line-height:1.4;color:#444;text-decoration:none;white-space:nowrap}.sis-rkb-l:before{content:"";position:absolute;left:1px;top:50%;width:6px;height:6px;margin-top:-4px;border-top:1px solid #666;border-right:1px solid #666;transform:rotate(45deg)}.sis-rkb-l:after{content:"";position:absolute;inset:-6px -4px}.sis-rkb-l:hover{text-decoration:underline}.sis-rkb-l:focus-visible{outline:2px solid #1D5FA6;outline-offset:2px}' +
    '.sis-rkb-t{margin-top:6px;padding:10px 12px;background:#fff;border:1px solid #D9D9D9;border-radius:8px;font-size:12px;line-height:1.6}.sis-rkb-t a{color:#444;text-decoration:underline}.sis-rkb-t[hidden]{display:none}';
  function html(v, s, wide, ctx) { CTX = ctx || {}; var h = V[v](s, wide); CTX = {}; return h + '<div class="sis-rkb-t" hidden>過去3ヶ月のお買い物金額' + (v === 'f' ? '' : '（いま ' + yen(s.amt) + '）') + 'で決まり、毎月1日に更新されます。<a href="/shop/pages/rank.aspx">会員ランクについて</a></div>'; }
  function build(v, s, wide, ctx) {
    if (!D.getElementById('sis-rkb-css')) {
      var c = D.createElement('style'); c.id = 'sis-rkb-css'; c.textContent = CSS; D.head.appendChild(c);
      if (v !== 'f') { var l = D.createElement('link'); l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@900&display=swap'; D.head.appendChild(l); }
    }
    var e = D.createElement('section'); e.className = 'sis-rkb'; e.setAttribute('aria-label', '会員ランク'); e.innerHTML = html(v, s, wide, ctx);
    if (!W.__sisRkbTick) W.__sisRkbTick = setInterval(function () { [].slice.call(D.querySelectorAll('.sis-rkb-cd')).forEach(function (x) { x.textContent = (x.getAttribute('data-fmt') === 'jp' ? left2 : left)(+x.getAttribute('data-end')); }); }, 1000);
    var q = e.querySelector('.sis-rkb-q, .sis-rkb-w'), t = e.querySelector('.sis-rkb-t'); if (q) q.onclick = function (x) { x.preventDefault(); t.hidden = !t.hidden; q.setAttribute('aria-expanded', String(!t.hidden)); };
    return e;
  }
  function clear() { [].slice.call(D.querySelectorAll('.sis-rkb')).forEach(function (e) { e.remove(); }); var o = D.querySelector('div.block-mypage--myrank'); if (o && o.getAttribute('data-sis-hide')) { o.style.removeProperty('display'); o.removeAttribute('data-sis-hide'); } }
  var SPTOP = { feature: 'おすすめ特集の下（商品一覧の上）', slider: 'メイン画像の下', event1: '商品一覧1つ目の下', news: 'お知らせの上（ページの下のほう）' }; // スマホのトップページでの置き場所
  function place(v, s, o) { // 置き場所。どこにも置けなければ何もしない（元の「現在のランク」はそのまま）
    clear(); o = o || {};
    var done = [], old = D.querySelector('div.block-mypage--myrank'), goods = /^\/shop\/g\//.test(P), cart = /^\/shop\/cart\/cart\.aspx/i.test(P), est = /^\/shop\/order\/estimate\.aspx/i.test(P), top = /^\/(shop\/?)?(default\.aspx)?$/i.test(P);
    if (/^\/shop\/(order|cart|customer)\//.test(P) && !cart && !est) return done; // 注文の流れでは、買い物かご（STEP1）と注文の確認（STEP3）にだけ出す
    var MID = 'width:calc(100% - 24px);max-width:340px;margin:16px auto'; // スマホ：本文の中に、左右中央で置く（画面の上に固定されたヘッダーのすぐ下には置かない）
    function put(t, how, css, name) { // t の後ろ（after）・前（before）・中の最後（in）に置く
      if (!t) return; var b = build(v, s, Math.min(t.getBoundingClientRect().width || innerWidth, innerWidth) >= 340); b.style.cssText = css;
      if (how === 'in') t.appendChild(b); else t.parentNode.insertBefore(b, how === 'before' ? t : t.nextSibling); done.push(name);
    }
    if (old && old.offsetParent) { var a = build(v, s, false, { left: true }); a.style.cssText = 'width:100%;max-width:250px;margin:0 0 6px'; old.parentNode.insertBefore(a, old); old.style.setProperty('display', 'none', 'important'); old.setAttribute('data-sis-hide', '1'); done.push('左上'); }
    if (goods) { var q = D.querySelector('.block-contact-about-goods') || D.querySelector('.block-add-cart'); if (q) put(q, 'after', 'width:100%;max-width:340px;margin:16px ' + (SP ? 'auto' : '0') + ' 14px;order:' + getComputedStyle(q).order /* 商品ページの右側はCSSの order で並んでいるので、問い合わせリンクと同じ順番にそろえる */, '問い合わせリンクの下'); }
    /* 注文の流れのページについて（2026-12-31 実測）
       ・PCの買い物かごと注文の確認は、注文画面の共通ヘッダー（COMMON_ORDER_HEADER）で出ていて、user.js が入っていない＝いまの読み込み行ではここまで届かない（スマホの買い物かごは user_sb.js が入っているので出る）
       ・注文の確認（決済のページ）は、店舗側の制限（Content-Security-Policy）で jsDelivr からのJSが読み込めない。出すなら、店舗のサーバーに置くファイル（/js/usr/。配送日ツールの sis_hb.js と同じ置き方）にする必要がある。メルカートへの確認が先 */
    else if (cart) { // 買い物かご（STEP1）：PCは右の「ご注文手続きへ」の枠の下、スマホは商品の一覧の下。かごが空のときは出さない
      if (D.querySelector('.block-cart--goods-list')) { var cp = D.querySelector('.block-cart--side-contents .block-cart--procedure'); if (cp) put(cp, 'after', 'width:100%;max-width:340px;margin:16px auto 12px', 'かご 右の枠の下'); else put(D.querySelector('.block-cart--body'), 'after', MID, 'かご 商品の下'); }
    }
    else if (est) { // 注文の確認（STEP3）：PCは右の金額の枠の下、スマホはページのいちばん下（「注文を確定する」より上には置かない）
      var es = D.querySelector('.block-order-estimate--side-contents'); if (es && es.offsetParent) put(es, 'in', 'width:100%;max-width:340px;margin:16px auto 0', '注文の確認 右の枠の下'); else if (SP) put(D.querySelector('.block-order-estimate'), 'after', MID, '注文の確認 いちばん下');
    }
    else if (SP) {
      var mn = D.querySelector('main.pane-main') || D.querySelector('.pane-main');
      if (top) { var k = SPTOP[o.spTop] ? o.spTop : 'feature', t = k === 'slider' ? D.querySelector('#block_of_top_body') : k === 'event1' ? D.querySelector('#block_of_event .block-top-event--goods') : k === 'news' ? D.querySelector('#block_of_topic') : D.querySelector('#block_of_free2') || D.querySelector('#block_of_top_body'); if (t) put(t, k === 'news' ? 'before' : 'after', MID, SPTOP[k]); else put(mn, 'in', MID, 'いちばん下'); }
      else put(mn, 'in', MID, 'いちばん下'); // 一覧などほかのページ：本文のいちばん下
    }
    return done;
  }
  /* ---------- 関係者だけの確認（案と会員の状態を切り替える小さなパネル） ---------- */
  var DEMO = { me: '自分', warn: 'キープまで1万円以内', far: 'キープまで1万円超（VIPig）', kept: 'キープ達成 → 1つ上を案内', up: '1つ上に届いた → さらに上を案内', top: 'VIPigに届いた（おひめさま）', low: 'こぶた', vip: 'VIPigキープ達成' };
  var DV = { warn: [2, 32400], far: [0, 20000], kept: [2, 41000], up: [2, 73000], top: [1, 125000], low: [4, 6000], vip: [0, 131000] };
  function trial() {
    var o = { v: 'f', s: 'warn' }; try { o = JSON.parse(localStorage.getItem('sis_rkb_trial4')) || o; } catch (e) {} if (!SPTOP[o.p]) o.p = 'feature';
    var spTop = SP && /^\/(shop\/?)?(default\.aspx)?$/i.test(P);
    return read().then(function (me) {
      var box = D.createElement('div'); box.setAttribute('aria-label', 'ランクバーの確認'); box.style.cssText = 'position:fixed;left:8px;bottom:44px;z-index:2147482000;background:#fff;border:1px solid #888;border-radius:8px;padding:8px 10px;font:12px/1.6 sans-serif;color:#222;box-shadow:0 2px 10px rgba(0,0,0,.2);max-width:calc(100vw - 16px)';
      box.innerHTML = '<b>ランクバーの確認</b>（関係者だけ）<br>案 <select data-k="v" style="font-size:16px"><option value="f">決定版（来月のランクつき）</option><option value="t">カウントダウン（増田案）</option><option value="n">つぎの目標を1つ</option><option value="1">01 そのまま大きく</option><option value="3">03 急ぐほうを大きく</option><option value="9">09 特典の差つき</option></select><br>状態 <select data-k="s" style="font-size:16px">' + Object.keys(DEMO).map(function (k) { return '<option value="' + k + '">' + DEMO[k] + '</option>'; }).join('') + '</select>' + (spTop ? '<br>場所 <select data-k="p" style="font-size:16px;max-width:100%">' + Object.keys(SPTOP).map(function (k) { return '<option value="' + k + '">' + SPTOP[k] + '</option>'; }).join('') + '</select>' : '') + '<div data-m></div>';
      function draw() {
        var x = o.s === 'me' ? me : { me: DV[o.s][0], amt: DV[o.s][1] }, m = box.querySelector('[data-m]');
        if (!x) { clear(); m.textContent = '会員でログインすると、自分の状態が出ます'; return; }
        var w = place(o.v, decide(x.me, x.amt), { spTop: o.p }); m.textContent = '3か月の累計 ' + yen(x.amt) + (w.length ? '' : '（このページには出しません）');
      }
      [].slice.call(box.querySelectorAll('select')).forEach(function (e) { var k = e.getAttribute('data-k'); e.value = String(o[k]); e.onchange = function () { o[k] = e.value; try { localStorage.setItem('sis_rkb_trial4', JSON.stringify(o)); } catch (x) {} draw(); }; });
      /* 細かく調整（吹き出し型だけ）。変えた値はこの端末にだけ残る。お客様の画面は変わらない */
      var F = [['amt', '金額の数字', 'n'], ['big', '吹き出しの1行目', 'n'], ['sub', '一言', 'n'], ['lim', '残り時間', 'n'], ['rad', '角丸', 'n'], ['bw', '枠の太さ', 'n'], ['padY', '余白（上下）', 'n'], ['padX', '余白（左右）', 'n'], ['gap', '画像と枠の間', 'n'],
        ['kc', '数字と「来月」の色', 'c'], ['ink', '文字の色', 'c'], ['line', '枠の色', 'c'],
        ['tNext', '見出し', 't'], ['tNear', '一言（残り1万円以内）', 't'], ['tFar', '一言（残り1万円超）', 't'], ['tCd', '残り時間の前', 't'], ['tLink', '説明のリンク', 't']];
      try { var sv = JSON.parse(localStorage.getItem('sis_rkb_tune2')) || {}; Object.keys(sv).forEach(function (k) { if (k in T0) T[k] = sv[k]; }); } catch (e) {}
      function diff() { var x = {}; Object.keys(T0).forEach(function (k) { if (T[k] !== T0[k]) x[k] = T[k]; }); return x; }
      var IN = 'font-size:16px;box-sizing:border-box;border:1px solid #999;border-radius:4px;padding:2px 4px;background:#fff;color:#222';
      var tn = D.createElement('details'); tn.style.cssText = 'margin-top:6px;border-top:1px solid #ddd;padding-top:6px';
      tn.innerHTML = '<summary style="cursor:pointer;font-weight:700">細かく調整（決定版）</summary><div style="max-height:46vh;overflow:auto;margin-top:6px;padding-right:4px">' +
        F.map(function (f) {
          var i = f[2] === 'n' ? '<input data-t="' + f[0] + '" type="number" step="1" min="0" style="width:68px;' + IN + '">' : f[2] === 'c' ? '<input data-t="' + f[0] + '" type="color" style="width:68px;height:28px;padding:0;border:1px solid #999;border-radius:4px;background:#fff">' : '<input data-t="' + f[0] + '" type="text" style="width:100%;' + IN + '">';
          return f[2] === 't' ? '<label style="display:block;margin:5px 0">' + f[1] + i + '</label>' : '<label style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin:3px 0">' + f[1] + (f[2] === 'n' ? '（px）' : '') + i + '</label>';
        }).join('') + '</div><div style="display:flex;gap:6px;margin-top:6px"><button type="button" data-b="copy" style="font-size:13px;padding:5px 10px;border:1px solid #333;border-radius:6px;background:#333;color:#fff;cursor:pointer">設定をコピー</button><button type="button" data-b="reset" style="font-size:13px;padding:5px 10px;border:1px solid #999;border-radius:6px;background:#fff;color:#222;cursor:pointer">元に戻す</button></div><textarea data-out readonly rows="2" aria-label="変えた設定" style="width:100%;margin-top:6px;font:11px/1.4 monospace;box-sizing:border-box;border:1px solid #ccc;border-radius:4px;color:#222;background:#fafafa"></textarea>';
      box.appendChild(tn); box.style.width = '300px';
      var out = tn.querySelector('[data-out]');
      function fill() { [].slice.call(tn.querySelectorAll('[data-t]')).forEach(function (e) { e.value = String(T[e.getAttribute('data-t')]); }); out.value = JSON.stringify(diff()); }
      function keepTune() { var x = diff(); try { if (Object.keys(x).length) localStorage.setItem('sis_rkb_tune2', JSON.stringify(x)); else localStorage.removeItem('sis_rkb_tune2'); } catch (e) {} out.value = JSON.stringify(x); }
      [].slice.call(tn.querySelectorAll('[data-t]')).forEach(function (e) {
        var k = e.getAttribute('data-t');
        e.oninput = e.onchange = function () { var v = e.type === 'number' ? +e.value : e.type === 'color' ? e.value.toUpperCase() : e.value; if (e.type === 'number' && !(v >= 0)) return; T[k] = v; keepTune(); draw(); };
      });
      tn.querySelector('[data-b="copy"]').onclick = function () { var b = this, t = JSON.stringify(diff()); out.select(); try { (navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject()).then(function () { b.textContent = 'コピーしました'; }, function () { D.execCommand('copy'); b.textContent = 'コピーしました'; }); } catch (e) { D.execCommand('copy'); } setTimeout(function () { b.textContent = '設定をコピー'; }, 1500); };
      tn.querySelector('[data-b="reset"]').onclick = function () { Object.keys(T0).forEach(function (k) { T[k] = T0[k]; }); keepTune(); fill(); draw(); };
      fill();
      D.body.appendChild(box); draw(); return true;
    });
  }
  W.SISRankBar = { tune: function (o) { Object.keys(o || {}).forEach(function (k) { if (k in T0) T[k] = o[k]; }); return T; }, trial: trial, read: read, decide: decide, stateOf: stateOf, place: place, clear: clear, html: html, ranks: R, spTop: SPTOP, version: '0.15 (2026-12-31)' };
})();

/* SIS ポップアップ反映 — #SP-1S
 * ポップアップ依頼シートの「ポップアップ」タブをコピー → このツールに貼る →［反映］で店舗画面のポップアップが変わる
 *  ・上の行ほど優先。同時に出るのは1つだけ。終了した行は書き出さない（シートに残してよい）
 *  ・stg のBOで押すと stg の店舗、本番のBOで押すと本番の店舗に反映
 * しくみ（使う人は知らなくてよい）：
 *  ・BOの［ファイル管理］に /js/usr/sis_popup.js を置く。店舗画面のJS（front/app.js v1.9.6〜）がそれを読んでポップアップを出す
 *  ・本番の店舗でポップアップが出るのは、本番の施策一覧（config.json の prod.features）に popup が入ってから
 */
(function () {
  'use strict';
  var VER = 'ポップアップ反映 v1.5 (2026-12-14)';
  var BO = location.pathname.split('/').slice(0, 2).join('/');
  var STG = /mercart-stg/.test(location.hostname);
  var SHOP = STG ? 'https://shop.seesplanning.mercart-stg.net' : 'https://drugstores-shop.com';
  var FRONT_REF = 'c517737cc32274b2dc83bc4d03e27242a3147239'; // stg の確認リンクで使う店舗画面JSの版（本番に入るまで）
  var C1 = STG ? '#2b8a3e' : '#d9480f', C2 = STG ? '#ebfbee' : '#fff4e6';

  var old = document.getElementById('sispop'); if (old) old.remove();
  var box = document.createElement('div'); box.id = 'sispop';
  box.innerHTML =
    '<style>#sispop{position:fixed;right:12px;top:12px;z-index:2147483000;width:880px;max-width:calc(100vw - 24px);max-height:92vh;overflow:auto;background:#fff;border:2px solid ' + C1 + ';border-radius:10px;font:13px/1.6 sans-serif;color:#222;box-shadow:0 8px 30px rgba(0,0,0,.25)}' +
    '#sispop .hd{padding:8px 12px;background:' + C2 + ';font-weight:bold;display:flex;justify-content:space-between}#sispop .bd{padding:10px 12px}' +
    '#sispop table{border-collapse:collapse;width:100%;font-size:12px}#sispop td,#sispop th{border-bottom:1px solid #eee;padding:5px 4px;text-align:left;vertical-align:top}' +
    '#sispop img{width:120px;border-radius:4px;display:block}#sispop textarea{width:100%;height:90px;font-size:11px;box-sizing:border-box}' +
    '#sispop .ok{color:#2b8a3e;font-weight:bold}#sispop .ng{color:#c92a2a;font-weight:bold}#sispop .mu{color:#868e96}#sispop .tag{display:inline-block;padding:0 6px;border-radius:8px;font-size:11px;background:#eee}' +
    '#sispop button{padding:7px 14px;margin:10px 6px 0 0;border-radius:6px;border:1px solid #888;background:#f8f8f8;cursor:pointer}#sispop button.go{background:' + C1 + ';color:#fff;border:none;font-weight:bold}#sispop button:disabled{opacity:.5;cursor:default}</style>' +
    '<div class="hd"><span>SIS ポップアップ反映（' + (STG ? 'stg 検証環境' : '本番') + '）</span><span title="' + VER + '"><a href="#" class="x" style="color:#222;text-decoration:none">×</a></span></div>' +
    '<div class="bd"><div class="in"></div><div class="list"></div><div class="msg"></div></div>';
  document.body.appendChild(box);
  var $ = function (s) { return box.querySelector(s); };
  $('.x').onclick = function (e) { e.preventDefault(); box.remove(); };
  function shown(u) { return String(u || '').replace(/^https:\/\/(www\.)?drugstores-shop\.com/, SHOP).replace(/^\/(?!\/)/, SHOP + '/'); } // BOの画面は店舗と同じ場所の画像しか出せない（stg のBOでは stg の店舗の同じ画像を出す）
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function tsv(text) { // Googleスプレッドシートからコピーした表（セル内改行は "…" で囲まれる）
    var rows = [], row = [], cell = '', q = false, i, c;
    for (i = 0; i < text.length; i++) {
      c = text[i];
      if (q) { if (c === '"' && text[i + 1] === '"') { cell += '"'; i++; } else if (c === '"') q = false; else cell += c; continue; }
      if (c === '"' && cell === '') q = true; else if (c === '\t') { row.push(cell); cell = ''; } else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c;
    }
    if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
    return rows;
  }
  function when(v, isEnd) { // 2026/12/15 12:00、12/15 12:00、2026-12-15 12:00 → +09:00 の日時（24:00 は翌日0:00）
    var m = String(v || '').trim().replace(/[　\s]+/g, ' ').match(/^(?:(\d{4})[\/\-.年])?(\d{1,2})[\/\-.月](\d{1,2})日?(?:\s*\([^)]*\))?(?:\s+(\d{1,2}):(\d{2}))?$/);
    if (!m) return null;
    var now = new Date(), y = +(m[1] || now.getFullYear()), mo = +m[2], d = +m[3], h = m[4] == null ? (isEnd ? 24 : 0) : +m[4], mi = m[5] == null ? 0 : +m[5];
    if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 24 || mi > 59) return null;
    if (!m[1] && new Date(y, mo - 1, d) < new Date(now.getFullYear(), now.getMonth() - 1, 1)) y++; // 年なしで2か月以上前なら来年
    var t = Date.UTC(y, mo - 1, d, h - 9, mi); if (isNaN(t)) return null;
    return new Date(t);
  }
  function iso(dt) { var j = new Date(dt.getTime() + 9 * 3600e3).toISOString().slice(0, 19); return j + '+09:00'; }
  function jp(dt) { var j = new Date(dt.getTime() + 9 * 3600e3); return (j.getUTCMonth() + 1) + '/' + j.getUTCDate() + ' ' + String(j.getUTCHours()).padStart(2, '0') + ':' + String(j.getUTCMinutes()).padStart(2, '0'); }
  function hash(s) { var h = 5381; for (var i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) >>> 0; return 'p' + h.toString(36); }

  var WHO = { '全員': {}, '初めての人': { visitsMax: 1 }, '2回目まで': { visitsMax: 2 }, 'LINEから来た人以外': { notSource: ['line'] }, 'LINEから来た人': { source: ['line'] } };
  var PAGES = { 'トップ': 'top', '一覧': 'list', '商品ページ': 'goods' };
  var FREQ = { '1日1回': 'day', '来店ごと': 'visit', '1回だけ': 'once' };

  function read(text) {
    var t = tsv(text).filter(function (r) { return r.some(function (v) { return String(v).trim(); }); });
    var key = function (h) { return String(h).replace(/[（(].*$/, '').trim(); }; // 「名前（内部用）」「画像URL」も同じ列として読む
    var at = function (r, k) { return r.map(key).findIndex(function (h) { return h === k || h.indexOf(k) === 0; }); };
    var hi = t.findIndex(function (r) { return at(r, '開始') >= 0 && at(r, '画像') >= 0; });
    if (hi < 0) throw new Error('見出し行（名前・開始・終了・画像…）が見つからない。「ポップアップ」タブで Cmd＋A → Cmd＋C をやり直してください');
    var H = t[hi], col = function (r, k) { var i = at(H, k); return i < 0 ? '' : String(r[i] == null ? '' : r[i]).trim(); };
    return t.slice(hi + 1).map(function (r, n) {
      var o = { n: n + 1, name: col(r, '名前'), errs: [] }, s = col(r, '開始'), e = col(r, '終了'), img = col(r, '画像'), url = col(r, '遷移先');
      if (n === 0 && !when(s, false) && !FREQ[col(r, '頻度')]) return null; // 見出しのすぐ下の「列の説明」の行は読み飛ばす
      if (!o.name && !s && !img) return null;
      o.from = when(s, false); o.to = when(e, true);
      if (!o.from) o.errs.push('開始の日時が読めない（例 2026/12/15 12:00）');
      if (!o.to) o.errs.push('終了の日時が読めない（例 2026/12/16 24:00）');
      if (o.from && o.to && o.to <= o.from) o.errs.push('終了が開始より前');
      if (!img) o.errs.push('画像URLがない'); else o.img = img; // ファイル名だけの書き方はやめた（拡張子の書き方で揺れるため）。URLをそのまま使う
      if (!url) o.errs.push('遷移先がない'); else o.url = url.replace(/^https?:\/\/(www\.)?drugstores-shop\.com/, '');
      var SAFE = /^(https:\/\/|\/(?!\/))/; // https:// か同じサイト（/〜）だけ
      if (o.url && !SAFE.test(o.url)) o.errs.push('遷移先は https:// から書く');
      if (o.img && !SAFE.test(o.img)) o.errs.push('画像は https:// から始まるURLで書く');
      var w = col(r, '出す人') || '全員', p = col(r, '出すページ') || '全ページ', f = col(r, '頻度') || '1日1回', b = col(r, '下の一言');
      o.whoTxt = w; o.who = {}; w.split(/[、,]/).forEach(function (k) { k = k.trim(); if (!k) return; if (!WHO[k]) o.errs.push('出す人「' + k + '」は選べない'); else Object.assign(o.who, WHO[k]); });
      o.pageTxt = p; if (p !== '全ページ') { o.pages = []; p.split(/[、,]/).forEach(function (k) { k = k.trim(); if (!PAGES[k]) o.errs.push('出すページ「' + k + '」は選べない'); else o.pages.push(PAGES[k]); }); }
      o.freqTxt = f; o.freq = FREQ[f]; if (!o.freq) o.errs.push('頻度「' + f + '」は選べない');
      o.btn = b === 'なし' ? '' : (b || null); o.btnTxt = b === 'なし' ? '出さない' : (b || '詳しく見る');
      o.cd = /^(true|✓|✔|○|〇|あり|する|1)$/i.test(col(r, 'カウントダウン')); // チェックボックスは TRUE/FALSE で貼られる
      var now = new Date(); o.state = o.errs.length ? 'ng' : now >= o.to ? 'end' : now >= o.from ? 'on' : 'soon';
      o.id = hash((o.name || '') + '|' + s);
      return o;
    }).filter(Boolean).map(function (o, i) { o.n = i + 1; return o; });
  }
  function rule(o) {
    var r = { id: o.id, type: 'banner', name: o.name, from: iso(o.from), to: iso(o.to), img: o.img, url: o.url, freq: o.freq };
    if (o.btn === '') r.btn = ''; else if (o.btn) r.btn = o.btn;
    if (o.cd) r.cd = 1;
    if (o.pages) r.pages = o.pages;
    Object.assign(r, o.who);
    return r;
  }
  function preview(o) {
    var t = new Date(Math.max(o.from.getTime(), Date.now()) + 60e3);
    return SHOP + '/shop/default.aspx?sis=p&sis_chip=0&sis_only=popup&sis_show=popup:' + o.id + '&sis_now=' + encodeURIComponent(iso(t).slice(0, 16)) + (STG ? '&sis_ref=' + FRONT_REF : '');
  }
  function upload(dir, name, text) { // BOの［ファイル管理］を裏で開いて置く（福袋・KPIと同じ）
    return new Promise(function (ok, ng) {
      var fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;left:-10000px;top:0;width:1200px;height:800px';
      fr.src = BO + '/file_explorer/file_explorer.aspx#/files/' + dir;
      fr.onload = function () {
        var w = fr.contentWindow, d = fr.contentDocument, n = 0;
        var iv = setInterval(function () {
          var inp = d && d.querySelector('input#userFile');
          if (!inp) { if (++n > 80) { clearInterval(iv); fr.remove(); ng(new Error('ファイル管理の画面が開けない（ログインが切れていないか確認）')); } return; }
          clearInterval(iv);
          w.confirm = function () { return true; };
          var f = new w.File([text], name, { type: 'application/javascript' }), dt = new w.DataTransfer(); dt.items.add(f);
          inp.files = dt.files; inp.dispatchEvent(new w.Event('change', { bubbles: true }));
          var bytes = String(new TextEncoder().encode(text).length), m = 0, iv2 = setInterval(function () {
            var tx = ' ' + d.body.innerText.replace(/\s+/g, ' '), i = tx.lastIndexOf(' ' + name + ' '), row = i < 0 ? '' : tx.slice(i, i + name.length + 40);
            if (row.indexOf(' ' + bytes) >= 0) { clearInterval(iv2); setTimeout(function () { fr.remove(); }, 500); ok(); }
            else if (++m > 40) { clearInterval(iv2); fr.remove(); ng(new Error(name + ' を置けたか確認できない')); }
          }, 500);
        }, 250);
      };
      document.body.appendChild(fr);
    });
  }

  var LIST = null;
  function show(list) {
    LIST = list;
    var ST = { on: '<span class="ok">表示中</span>', soon: '予定', end: '<span class="mu">終了（書き出さない）</span>', ng: '<span class="ng">直してください</span>' };
    var html = '<table><tr><th>順</th><th>画像</th><th>名前・期間</th><th>出す人・ページ・頻度</th><th>遷移先・下の一言</th><th>状態</th><th>見た目</th></tr>' + list.map(function (o) {
      return '<tr><td>' + o.n + '</td><td>' + (o.img ? '<a href="' + esc(o.img) + '" target="_blank"><img src="' + esc(shown(o.img)) + '" alt="画像を開く" referrerpolicy="no-referrer" onerror="this.outerHTML=\'画像を開く\'"></a>' : '') + '</td><td><b>' + esc(o.name || '（名前なし）') + '</b><br>' + (o.from ? jp(o.from) : '?') + ' 〜 ' + (o.to ? jp(o.to) : '?') + '</td>' +
        '<td>' + esc(o.whoTxt) + '<br>' + esc(o.pageTxt) + '<br>' + esc(o.freqTxt) + '</td><td>' + esc(o.url || '') + '<br><span class="mu">' + esc(o.btnTxt) + (o.cd ? '・カウントダウンあり' : '') + '</span></td><td>' + ST[o.state] + (o.errs.length ? '<div class="ng" style="font-weight:normal">' + o.errs.map(esc).join('<br>') + '</div>' : '') + '</td><td>' + (o.img && o.state !== 'ng' ? '<button class="pv" data-n="' + o.n + '" style="margin:0;padding:4px 10px">プレビュー</button>' : '') + '</td></tr>';
    }).join('') + '</table>';
    var bad = list.filter(function (o) { return o.state === 'ng'; }).length, live = list.filter(function (o) { return o.state === 'on' || o.state === 'soon'; }).length;
    $('.list').innerHTML = html + '<div style="margin-top:6px">' + (bad ? '<span class="ng">赤い行を直して、シートをコピーし直してください</span>' : '書き出すのは ' + live + ' 件（上の行ほど優先）') + '</div>' +
      '<button class="go"' + (bad ? ' disabled' : '') + '>' + (STG ? 'stg に反映' : '本番に反映') + '</button><button class="re">貼り直す</button>';
    $('.re').onclick = ask;
    [].forEach.call(box.querySelectorAll('.pv'), function (b) { b.onclick = function () { pv(LIST.filter(function (o) { return o.n == b.dataset.n; })[0]); }; });
    $('.go').onclick = go;
  }
  function pv(o) { // 店舗画面（front/app.js の .sis-pban）と同じ見た目の見本を、PCとスマホの枠に出す
    var old = document.getElementById('sispv'); if (old) old.remove();
    var card = function (w) {
      return '<div style="position:relative;width:' + w + 'px;margin:0 auto">' +
        '<span style="position:absolute;top:-46px;right:0;width:36px;height:36px;border-radius:50%;background:#fff;color:#2b2420;font-size:20px;line-height:36px;text-align:center">×</span>' +
        '<a href="' + esc(o.url) + '" target="_blank" style="display:block;background:#fff;border-radius:14px;overflow:hidden;text-decoration:none">' +
        '<img src="' + esc(shown(o.img)) + '" referrerpolicy="no-referrer" style="display:block;width:100%;height:auto" onerror="this.outerHTML=\'<div style=&quot;padding:40px 10px;color:#888;font-size:12px&quot;>この画面では画像を出せない（stg の店舗に同じ画像がない）</div>\'">' +
        (o.cd ? cdBar(w > 400) : o.btn === '' ? '' : '<span style="display:flex;align-items:center;justify-content:center;height:44px;color:#c4561a;font-size:14px;font-weight:700">' + esc(o.btn || '詳しく見る') + ' ›</span>') + '</a></div>';
    };
    var cdBar = function (pc) { // 店舗画面（front/app.js の .sis-pcd）と同じ寸法
      return '<span style="display:flex;align-items:center;gap:' + (pc ? 20 : 8) + 'px;padding:10px ' + (pc ? 20 : 10) + 'px;background:#d7261e">' +
        '<svg viewBox="0 0 24 24" width="' + (pc ? 40 : 20) + '" height="' + (pc ? 40 : 20) + '" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="flex-shrink:0"><circle cx="12" cy="13" r="8"></circle><path d="M12 9v4l2.5 2"></path><path d="M5 4 2.5 6.5M19 4l2.5 2.5"></path></svg>' +
        '<span style="flex:1 1 auto;display:flex;justify-content:center;background:#fff;border-radius:8px;padding:6px ' + (pc ? 28 : 10) + 'px 8px"><span style="display:flex;flex-direction:column;gap:2px"><small style="font-size:11px;font-weight:700;color:#b0201a;line-height:1.4">終了まであと</small>' +
        '<span class="cdt" data-pc="' + (pc ? 1 : 0) + '" style="display:flex;align-items:baseline;gap:2px;color:#2b2420;font-size:' + (pc ? 15 : 11) + 'px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.1;white-space:nowrap"></span></span></span>' +
        (o.btn === '' ? '' : '<span style="flex:1 1 auto;min-width:0;display:flex;justify-content:center"><span style="display:inline-flex;align-items:center;height:' + (pc ? 44 : 36) + 'px;padding:0 ' + (pc ? 22 : 10) + 'px;border-radius:22px;background:#fff;color:#d7261e;font-size:' + (pc ? 13 : 12) + 'px;font-weight:700;white-space:nowrap;flex-shrink:0">' + esc(o.btn || '詳しく見る') + ' ›</span></span>') + '</span>';
    };
    var frame = function (label, w, h, cw) {
      return '<div><div style="font-weight:bold;margin-bottom:6px">' + label + '</div><div style="width:' + w + 'px;height:' + h + 'px;background:#877f85;border:1px solid #ccc;border-radius:8px;display:flex;align-items:center;justify-content:center;overflow:hidden">' + card(cw) + '</div></div>';
    };
    var el = document.createElement('div'); el.id = 'sispv';
    el.style.cssText = 'position:fixed;inset:0;z-index:2147483600;background:rgba(0,0,0,.45);display:flex;align-items:center;justify-content:center;font:13px/1.6 sans-serif;color:#222';
    el.innerHTML = '<div style="background:#fff;border-radius:10px;padding:14px 18px;max-width:96vw;max-height:94vh;overflow:auto">' +
      '<div style="display:flex;justify-content:space-between;gap:20px;margin-bottom:10px"><b>プレビュー：' + esc(o.name || '') + '</b><a href="#" class="c" style="color:#222;text-decoration:none;font-size:18px">×</a></div>' +
      '<div style="display:flex;gap:24px;align-items:flex-start">' + frame('PC', 760, 560, 640) + frame('スマホ', 375, 667, 343) + '</div>' +
      '<div class="mu" style="margin-top:8px">店舗画面と同じ大きさ・形で出した見本。画像を押すと遷移先が開く。×・出す人・頻度の動きは反映後の確認リンクで見る</div></div>';
    var iv, tk = function () { // 終了までの残り時間（店舗と同じく1秒ごと）
      if (!el.isConnected) return clearInterval(iv);
      var s = Math.max(0, Math.floor((o.to - Date.now()) / 1000)), d = Math.floor(s / 86400), p = function (n) { return String(n).padStart(2, '0'); };
      [].forEach.call(el.querySelectorAll('.cdt'), function (t) { var b = function (n) { return '<b style="font-size:' + (t.getAttribute('data-pc') === '1' ? 34 : 20) + 'px;color:#d7261e">' + n + '</b>'; };
        t.innerHTML = (d ? b(d) + '日' : '') + b(Math.floor(s % 86400 / 3600)) + '時間' + b(p(Math.floor(s % 3600 / 60))) + '分' + b(p(s % 60)) + '秒'; });
    };
    if (o.cd) { tk(); iv = setInterval(tk, 1000); }
    el.querySelector('.c').onclick = function (e) { e.preventDefault(); clearInterval(iv); el.remove(); };
    el.onclick = function (e) { if (e.target === el) el.remove(); };
    document.body.appendChild(el);
  }
  async function go() {
    var b = $('.go'); b.disabled = true; $('.msg').innerHTML = '反映中…（20秒ほど）';
    try {
      var rows = LIST.filter(function (o) { return o.state === 'on' || o.state === 'soon'; });
      var data = { at: iso(new Date()), env: STG ? 'stg' : 'prod', rules: rows.map(rule) };
      var text = '/* SIS ポップアップ（ポップアップ依頼シート→［ポップアップ反映］が書き出し。手で直さない） */\nwindow.SIS_POPUP=' + JSON.stringify(data) + ';\n';
      await upload('js/usr/', 'sis_popup.js', text);
      $('.msg').innerHTML = '<div class="ok">反映しました（' + rows.length + '件）</div>' + (rows.length ? '<div>見た目を確かめる（開始の1分後として表示）：</div><ul>' + rows.map(function (o) { return '<li><a href="' + esc(preview(o)) + '" target="_blank">' + esc(o.name || o.id) + '</a></li>'; }).join('') + '</ul>' : '') +
        (STG ? '' : '<div class="mu">本番の店舗に出るのは、本番でポップアップをONにしてから（SISが設定）</div>');
    } catch (e) { $('.msg').innerHTML = '<div class="ng">止まりました：' + esc(e.message) + '</div>'; b.disabled = false; }
  }
  function ask(msg) {
    $('.list').innerHTML = ''; $('.msg').innerHTML = '';
    $('.in').innerHTML = '<div style="padding:8px;background:#fff8e1;border-radius:6px">' + (typeof msg === 'string' ? '<div class="ng">' + esc(msg) + '</div>' : '') +
      'ポップアップ依頼シートの「ポップアップ」タブで、どこか1マスを選んで <b>Cmd＋A → Cmd＋C</b>、この下の欄に <b>Cmd＋V</b>。</div><textarea placeholder="ここに貼り付け（Cmd＋V）"></textarea>';
    var ta = $('textarea'); ta.focus();
    ta.oninput = function () { start(ta.value); };
  }
  function start(text) {
    try { var list = read(text); $('.in').innerHTML = ''; show(list); } catch (e) { ask(e.message); }
  }
  if (!/office\.seesplanning\.mercart-(stg|bo)\.net/.test(location.hostname)) { $('.in').innerHTML = '<div class="ng">BO（stg か本番）の画面で押してください</div>'; return; }
  (navigator.clipboard && navigator.clipboard.readText ? navigator.clipboard.readText() : Promise.reject()).then(function (t) {
    if (/開始/.test(t) && /画像/.test(t)) start(t); else ask();
  }, function () { ask(); });
})();

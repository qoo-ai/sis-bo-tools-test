/* SIS 配送日の指定（福袋・予約商品）— #SP-1H
 * 配送日の依頼シートの「配送日」タブをコピー → このツールに貼る →［反映］で、注文画面の配送希望日がシートのお届け日の中だけになる
 *  ・シートが正本。行は消さない（販売が終わった行は自動で外す）。シートにない商品は日付を絞らない
 *  ・購入グループは商品登録から自動で読む。通常商品のグループと、シートにない掲載中・在庫ありの商品が入ったグループでは止める
 *  ・お届け開始が販売終了より前でもよい（その後の注文は通常商品と同じリードタイム）
 * しくみ（使う人は知らなくてよい）：
 *  ・使う購入グループごとに、リードタイム2・表示件数を、販売中の全商品の全注文日でお届け日が全部出る値にする
 *  ・/js/usr/sis_hb.js を書き出し、注文画面のヘッダー（COMMON_ORDER_HEADER のPC・スマホ）に読み込みを入れる（何度押しても1つだけ）
 *  ・sis_hb.js は表の商品が入った注文画面だけ、お届け日以外の日付を消し、案内文を出す
 */
(function () {
  'use strict';
  var VER = '配送日の指定 v4.0 (2026-12-14)';
  var BO = location.pathname.split('/').slice(0, 2).join('/');
  var STG = /mercart-stg/.test(location.hostname);
  var C1 = STG ? '#2b8a3e' : '#d9480f', C2 = STG ? '#ebfbee' : '#fff4e6';
  var NORMAL = '99999999'; // 通常商品の購入グループ（ここでは使わせない・リードタイムの下限に使う）

  var old = document.getElementById('sishb'); if (old) old.remove();
  var box = document.createElement('div'); box.id = 'sishb';
  box.innerHTML =
    '<style>#sishb{position:fixed;right:12px;top:12px;z-index:2147483000;width:900px;max-width:calc(100vw - 24px);max-height:92vh;overflow:auto;background:#fff;border:2px solid ' + C1 + ';border-radius:10px;font:13px/1.6 sans-serif;color:#222;box-shadow:0 4px 16px rgba(0,0,0,.2)}' +
    '#sishb .hd{padding:8px 12px;background:' + C2 + ';font-weight:bold;display:flex;justify-content:space-between}#sishb .bd{padding:10px 12px}' +
    '#sishb table{border-collapse:collapse;width:100%;font-size:12px}#sishb td,#sishb th{border-bottom:1px solid #eee;padding:5px 4px;text-align:left;vertical-align:top}' +
    '#sishb textarea{width:100%;height:90px;font-size:11px;box-sizing:border-box}' +
    '#sishb .ok{color:#2b8a3e;font-weight:bold}#sishb .ng{color:#c92a2a;font-weight:bold}#sishb .mu{color:#868e96}' +
    '#sishb button{padding:7px 14px;margin:10px 6px 0 0;border-radius:6px;border:1px solid #888;background:#f8f8f8;cursor:pointer}#sishb button.go{background:' + C1 + ';color:#fff;border:none;font-weight:bold}#sishb button:disabled{opacity:.45;cursor:not-allowed}</style>' +
    '<div class="hd"><span>SIS 配送日の指定（' + (STG ? 'stg 検証環境' : '本番') + '）</span><span title="' + VER + '"><a href="#" class="x" style="color:#222;text-decoration:none">×</a></span></div>' +
    '<div class="bd"><div class="in"></div><div class="list"></div><div class="msg"></div></div>';
  document.body.appendChild(box);
  var $ = function (s) { return box.querySelector(s); };
  $('.x').onclick = function (e) { e.preventDefault(); box.remove(); };
  function log(m) { console.log('[SISHB]', m); }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  var sleep = function (ms) { return new Promise(function (r) { setTimeout(r, ms); }); };
  var pad = function (n) { return ('0' + n).slice(-2); };

  /* ---------- 日付（日本時間・日単位） ---------- */
  function dnum(s) { var m = String(s || '').match(/(\d{4})\D(\d{1,2})\D(\d{1,2})/); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) / 864e5 : NaN; } // 日の通し番号
  function dstr(n) { var d = new Date(n * 864e5); return d.getUTCFullYear() + '/' + pad(d.getUTCMonth() + 1) + '/' + pad(d.getUTCDate()); }
  function tms(s) { var m = String(s || '').match(/(\d{4})\D(\d{1,2})\D(\d{1,2})(?:\D+(\d{1,2}):(\d{2}))?/); return m ? Date.UTC(+m[1], +m[2] - 1, +m[3], (+m[4] || 0) - 9, +m[5] || 0) : NaN; } // 日本時間→ミリ秒
  function jstDay(ms) { return Math.floor((ms + 9 * 36e5) / 864e5); }
  function md(n) { var d = new Date(n * 864e5); return (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日'; }

  /* ---------- Shift_JIS・CSV ---------- */
  var ENC = null;
  function sjis(str) {
    if (!ENC) {
      ENC = new Map(); var dec = new TextDecoder('shift_jis');
      for (var b1 = 0x81; b1 <= 0xFC; b1++) { if (b1 > 0x9F && b1 < 0xE0) continue;
        for (var b2 = 0x40; b2 <= 0xFC; b2++) { if (b2 === 0x7F) continue; var s = dec.decode(new Uint8Array([b1, b2])); if (s.length === 1 && s !== '\ufffd' && !ENC.has(s)) ENC.set(s, [b1, b2]); } }
      for (var b = 0xA1; b <= 0xDF; b++) ENC.set(dec.decode(new Uint8Array([b])), [b]);
    }
    var out = [];
    for (var ch of str.replace(/\u301c/g, '\uff5e').replace(/\u2212/g, '\uff0d')) { var c = ch.codePointAt(0); if (c < 0x80) { out.push(c); continue; } var x = ENC.get(ch); if (!x) throw new Error('Shift_JISにできない文字: ' + ch); out.push.apply(out, x); }
    return new Uint8Array(out);
  }
  function parseCSV(t) {
    var rows = [], row = [], f = '', q = false;
    for (var i = 0; i < t.length; i++) { var c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; } else f += c; }
    if (f || row.length) { row.push(f.replace(/\r$/, '')); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (x) { return x.trim(); }); });
  }

  /* ---------- BOの画面を裏で使う ---------- */
  async function doc(path) {
    var d = new DOMParser().parseFromString(await (await fetch(BO + '/' + path, { credentials: 'include', cache: 'no-store' })).text(), 'text/html');
    if (!d.forms[0]) throw new Error('BOの画面を開けない（ログイン切れの可能性）: ' + path.split('?')[0]);
    return d;
  }
  function fdOf(form) {
    var fd = new FormData();
    for (var e of form.elements) { if (!e.name || e.disabled) continue;
      if ((e.type === 'checkbox' || e.type === 'radio') && !e.checked) continue;
      if (e.type === 'submit' || e.type === 'button' || e.type === 'file') continue;
      if (e.tagName === 'SELECT' && e.multiple) { [].slice.call(e.selectedOptions).forEach(function (o) { fd.append(e.name, o.value); }); continue; }
      fd.append(e.name, e.value); }
    return fd;
  }
  function upload(dir, name, text) { // BOの［ファイル管理］を裏で開いて置く（kpi.js と同じ）
    return new Promise(function (ok, ng) {
      var fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;left:-10000px;top:0;width:1200px;height:800px';
      fr.src = BO + '/file_explorer/file_explorer.aspx#/files/' + dir;
      fr.onload = function () {
        var w = fr.contentWindow, d = fr.contentDocument, n = 0;
        var iv = setInterval(function () {
          var inp = d && d.querySelector('input#userFile');
          if (!inp) { if (++n > 80) { clearInterval(iv); fr.remove(); ng(new Error('ファイル管理の画面が開けない')); } return; }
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
  async function tplExport() {
    var G = new URLSearchParams([['table', 'tmptemplate'], ['format', 'CSV'], ['header', '1'], ['export.x', '実行']]);
    var b = await (await fetch(BO + '/import/exp_template.aspx', { method: 'POST', body: G, credentials: 'include' })).arrayBuffer();
    var q = parseCSV(new TextDecoder('shift_jis').decode(b));
    if (!q[0] || q[0][1] !== 'テンプレート名' || q[0].length !== 12) throw new Error('テンプレートを読めない（ログイン切れの可能性）');
    return q;
  }
  async function tplImport(head, rows, tag) {
    var text = [head].concat(rows).map(function (r) { return r.map(function (v) { return '"' + String(v).replace(/"/g, '""') + '"'; }).join(','); }).join('\r\n') + '\r\n';
    var name = 'SIS_' + tag + '_' + Date.now() + '.csv', fd = new FormData();
    fd.append('table', 'tmptemplate'); fd.append('txtFile', new File([sjis(text)], name, { type: 'text/csv' })); fd.append('header', '1'); fd.append('format', 'CSV'); fd.append('cmdUpload', '取込');
    var t = await (await fetch(BO + '/import/imp_template.aspx', { method: 'POST', body: fd, credentials: 'include' })).text();
    if (!/受付/.test(t)) throw new Error('テンプレートの取込を受け付けてもらえない');
    log('テンプレート取込を送信（' + rows.length + 'か所）');
    for (var i = 0; i < 36; i++) {
      await sleep(5000);
      try { var j = await (await fetch(BO + '/fuctionloggetapi.aspx?number=10&batch_id=ImpTemplateSetting', { credentials: 'include', headers: { 'Content-Type': 'application/json; charset=utf-8' } })).json();
        var me = (j || []).find(function (x) { return x && x['取込ファイル名'] === name; });
        if (me && /success/i.test(String(me['状態']))) { log('取込完了'); return; }
        if (me && /error|fail|失敗|エラー|異常/i.test(String(me['状態']))) throw new Error('テンプレート取込に失敗：' + me['状態']);
      } catch (e) { if (/失敗/.test(e.message)) throw e; }
    }
    throw new Error('3分待っても取込の結果が出ない（テンプレートインポートの処理状況を確認）');
  }
  var HB = /<!--SISHB-->[\s\S]*?<!--\/SISHB-->/;
  async function loader() { // 注文画面のヘッダー（PC・スマホ）に sis_hb.js の読み込みを1つだけ入れる。版を変えて古いキャッシュを使わせない
    var q = await tplExport(), v = Date.now().toString(36);
    var tag = '<!--SISHB--><script src="/js/usr/sis_hb.js?v=' + v + '" charset="utf-8"></script><!--/SISHB-->';
    var rows = q.slice(1).filter(function (r) { return /^(PC|SB)$/.test(r[0]) && r[1] === 'COMMON_ORDER_HEADER'; }).map(function (r) {
      var nr = r.slice(); [5, 6].forEach(function (k) { var t = nr[k] || ''; if (k === 6 && !t) return; nr[k] = HB.test(t) ? t.replace(HB, tag) : t + tag; }); return nr;
    });
    if (rows.length !== 2) throw new Error('注文画面のヘッダーテンプレート（PC・スマホ）が見つからない');
    await tplImport(q[0], rows, 'happybag');
    var ok = (await tplExport()).slice(1).filter(function (r) { return /^(PC|SB)$/.test(r[0]) && r[1] === 'COMMON_ORDER_HEADER'; }).every(function (r) { return (r[5] || '').indexOf(tag) >= 0; });
    if (!ok) throw new Error('注文画面のヘッダーに読み込みが入っていない。テンプレート管理で確認');
  }

  /* ---------- 配送日 ---------- */
  async function readGroup(g) {
    var d = await doc('rules/detail.aspx?Rules=' + g), f = d.forms[0];
    var v = function (n) { var e = f.querySelector('[name="' + n + '"]'); return e ? e.value : null; };
    if (v('rules') !== g) throw new Error('購入グループ（' + g + '）が見つからない');
    return { f: f, name: v('name'), lt2: v('leadtime2'), cnt: v('date_dispcount'), icon: v('icon1') };
  }
  async function goods(k, val) { // 商品登録を書き出して読む（k＝goods：商品コード／rules：購入グループ）。該当なしは空
    var G = new URLSearchParams([['table', 'tmpgoods'], [k, val], ['format', 'CSV'], ['header', '1'], ['export.x', '実行']]);
    var t = new TextDecoder('shift_jis').decode(await (await fetch(BO + '/import/exp_goods.aspx', { method: 'POST', body: G, credentials: 'include' })).arrayBuffer());
    if (/該当データがありません/.test(t)) return [];
    var q = parseCSV(t);
    if (!q[0] || q[0][0] !== '商品コード') throw new Error('商品を読めない（ログイン切れの可能性）');
    return q.slice(1);
  }
  var hit = function (code, c) { return code === c || code.indexOf(c + '-') === 0; };
  function endMs(s) { var t = tms(s); return /\d:\d/.test(s) ? t : t + 864e5; } // 日付だけならその日の終わりまで

  async function stockOf(g) { // 購入グループの商品の在庫数（商品コード→数）
    var G = new URLSearchParams([['table', 'tmpgoodsstock'], ['rules', g], ['format', 'CSV'], ['header', '1'], ['export.x', '実行']]);
    var t = new TextDecoder('shift_jis').decode(await (await fetch(BO + '/import/exp_goods.aspx', { method: 'POST', body: G, credentials: 'include' })).arrayBuffer());
    var m = {}; if (/該当データがありません/.test(t)) return m;
    var q = parseCSV(t); if (!q[0] || q[0][0] !== '商品コード') throw new Error('在庫を読めない（ログイン切れの可能性）');
    q.slice(1).forEach(function (r) { m[r[0]] = +r[1] || 0; }); return m;
  }

  function hbScript(bags, icon) {
    var R = bags.map(function (b) {
      return { c: b.c, e: b.e, f: dstr(dnum(b.from)).replace(/\D/g, ''), t: dstr(dnum(b.to)).replace(/\D/g, ''), msg: '配送希望日は' + md(dnum(b.from)) + 'から' + md(dnum(b.to)) + 'の中からお選びください。' };
    });
    var now = new Date();
    return '/* SIS 配送希望日の指定（BOのツール「配送日の指定」が作成 ' + now.getFullYear() + '/' + pad(now.getMonth() + 1) + '/' + pad(now.getDate()) + ' ' + pad(now.getHours()) + ':' + pad(now.getMinutes()) + '。手で直さない） */\n' +
      '(function(){var R=' + JSON.stringify(R) + ',ICON=' + JSON.stringify('/img/icon/' + (icon || 'happy') + '.') + ',DT=/(\\d{4})\\D(\\d{1,2})\\D(\\d{1,2})/;\n' +
      'function pick(){var g=[].slice.call(document.querySelectorAll(\'input[name^="rowgoods"]\')).map(function(e){return e.value;}),h=g.length?"":document.body.innerText,m=R.filter(function(r){return r.c.some(function(c){return g.length?g.some(function(v){return v.indexOf(c)===0;}):h.indexOf(c)>=0;});});if(!m.length)return null;if(m.length===1)return m[0];var f=m.map(function(r){return r.f;}).sort().pop(),t=m.map(function(r){return r.t;}).sort()[0];return f<=t?{f:f,t:t,msg:m[0].msg}:m[0];}\n' +
      'function run(){if(!/\\/order\\//i.test(location.pathname))return;var r=pick();if(!r)return;\n' +
      '[].slice.call(document.querySelectorAll("select")).forEach(function(s){var d=[].slice.call(s.options).filter(function(x){return DT.test(x.text);});if(d.length<2||s.getAttribute("data-sis-hb")===r.f+r.t)return;s.setAttribute("data-sis-hb",r.f+r.t);\n' +
      'd.forEach(function(x){var m=x.text.match(DT),v=m[1]+("0"+m[2]).slice(-2)+("0"+m[3]).slice(-2);if(v<r.f||v>r.t){if(x.selected)s.selectedIndex=0;s.removeChild(x);}});\n' +
      'if(!s.parentNode.querySelector(".sis-hb-note")){var p=document.createElement("p");p.className="sis-hb-note";p.style.cssText="color:#c00;font-size:12px;margin:4px 0;";p.textContent=r.msg;s.parentNode.insertBefore(p,s);}});}\n' +
      'function go(){run();try{var t;new MutationObserver(function(){clearTimeout(t);t=setTimeout(run,200);}).observe(document.body,{childList:true,subtree:true});}catch(e){}}\n' +
      'if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",go);else go();})();\n';
  }
  /* ---------- シートを読む ---------- */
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
  function read(text) {
    var t = tsv(text).filter(function (r) { return r.some(function (v) { return String(v).trim(); }); });
    var key = function (h) { return String(h).replace(/\s/g, ''); };
    var hi = t.findIndex(function (r) { return r.some(function (h) { return key(h) === '商品コード'; }) && r.some(function (h) { return /^お届け日（から）/.test(key(h)); }); });
    if (hi < 0) throw new Error('見出し行（商品・商品コード・お届け日）が見つからない。「配送日」タブで Cmd＋A → Cmd＋C をやり直してください');
    var H = t[hi].map(key), col = function (r, k) { var i = H.findIndex(function (h) { return h.indexOf(k) === 0; }); return i < 0 ? '' : String(r[i] == null ? '' : r[i]).trim(); };
    return t.slice(hi + 1).map(function (r, n) {
      var o = { name: col(r, '商品'), codesTxt: col(r, '商品コード'), from: col(r, 'お届け日（から）'), to: col(r, 'お届け日（まで）'), errs: [] };
      if (n === 0 && isNaN(dnum(o.from)) && isNaN(dnum(o.to))) return null; // 見出しのすぐ下の「列の説明」の行
      if (!o.codesTxt && !o.from && !o.to) return null;
      o.c = o.codesTxt.split(/[\s,、]+/).filter(Boolean);
      if (!o.c.length) o.errs.push('商品コードが空');
      if (isNaN(dnum(o.from)) || isNaN(dnum(o.to))) o.errs.push('お届け日の形（例 2027/01/06）');
      else if (dnum(o.from) > dnum(o.to)) o.errs.push('お届け日の「まで」が「から」より前');
      return o;
    }).filter(Boolean).map(function (o, i) { o.n = i + 1; return o; });
  }

  /* ---------- 確認（商品・販売期間・購入グループ） ---------- */
  var LIST = null, PLAN = null;
  async function check(list) {
    var now = Date.now(), GR = {}, all = [];
    for (var o of list) {
      if (o.errs.length) { o.state = 'ng'; continue; }
      var s = [], e = [], gs = {};
      for (var c of o.c) {
        var hs = (await goods('goods', c)).filter(function (r) { return hit(r[0], c); });
        if (!hs.length) { o.errs.push(c + ' が商品登録にない'); continue; }
        for (var r of hs) { if (!r[45] || !r[46]) { o.errs.push(r[0] + ' の掲載期間が空'); continue; } s.push(tms(r[45])); e.push(endMs(r[46])); gs[r[2]] = 1; }
      }
      if (o.errs.length) { o.state = 'ng'; continue; }
      var gk = Object.keys(gs);
      o.s = Math.min.apply(null, s); o.e = Math.max.apply(null, e); o.g = gk.join('・');
      if (o.e <= now) { o.state = 'end'; continue; } // 販売が終わった行は外す（シートには残してよい）
      if (gk.length !== 1) { o.errs.push('商品の購入グループがそろっていない（' + gk.join('・') + '）'); o.state = 'ng'; continue; }
      if (o.g === NORMAL) { o.errs.push('購入グループが通常商品（' + NORMAL + '）。予約商品など専用のグループに入れる'); o.state = 'ng'; continue; }
      o.state = o.s > now ? 'soon' : 'on';
      (GR[o.g] = GR[o.g] || []).push(o);
    }
    var mine = [].concat.apply([], list.map(function (o) { return o.c || []; }));
    var base = await readGroup(NORMAL), minLt = Math.max(+base.lt2 || 0, 1), groups = [], gerr = [];
    for (var g in GR) {
      var rows = GR[g], info = await readGroup(g), st = await stockOf(g);
      var other = (await goods('rules', g)).filter(function (r) { return r[2] === g && (!r[46] || endMs(r[46]) > now) && (st[r[0]] || 0) > 0 && !mine.some(function (c) { return hit(r[0], c); }); });
      if (other.length) { gerr.push('購入グループ ' + g + '（' + info.name + '）に、シートにない販売中の商品がある：' + other.slice(0, 3).map(function (r) { return r[0]; }).join('・') + (other.length > 3 ? ' ほか' + (other.length - 3) + '件' : '') + '。その商品もシートに書くか、今回の商品を別の購入グループに分ける'); continue; }
      var lt2 = Math.min.apply(null, rows.map(function (b) { var n = dnum(b.from) - jstDay(b.e - 60000) - 1; return n >= 0 ? n : minLt; }));
      var cnt = Math.max.apply(null, rows.map(function (b) { return dnum(b.to) - Math.max(jstDay(b.s), jstDay(now)) - lt2; }));
      rows.forEach(function (b) { if (dnum(b.to) < jstDay(b.e - 60000) + lt2 + 1) { b.errs.push('販売最終日の注文で選べる日がない。お届け日（まで）を ' + dstr(jstDay(b.e - 60000) + lt2 + 1) + ' 以降にするか、掲載終了を早める'); b.state = 'ng'; } });
      if (cnt < 1) { gerr.push('購入グループ ' + g + '：お届け日（まで）が近すぎる'); continue; }
      groups.push({ g: g, name: info.name, lt2: lt2, cnt: cnt });
    }
    return { groups: groups, gerr: gerr };
  }

  function show(list, plan) {
    LIST = list; PLAN = plan;
    var ST = { on: '<span class="ok">販売中</span>', soon: '販売前', end: '<span class="mu">販売終了（外す）</span>', ng: '<span class="ng">直してください</span>' };
    var gname = {}; plan.groups.forEach(function (x) { gname[x.g] = x.name; });
    var html = '<table><tr><th>行</th><th>商品</th><th>お届け日</th><th>購入グループ</th><th>状態</th></tr>' + list.map(function (o) {
      return '<tr><td>' + o.n + '</td><td><b>' + esc(o.name || '（名前なし）') + '</b><br><span class="mu">' + esc(o.c.join(', ')) + '</span></td><td>' + esc(o.from) + ' 〜 ' + esc(o.to) + '</td><td>' + esc(o.g || '') + (gname[o.g] ? '<br><span class="mu">' + esc(gname[o.g]) + '</span>' : '') + '</td><td>' + (ST[o.state] || '') +
        (o.errs.length ? '<div class="ng" style="font-weight:normal">' + o.errs.map(esc).join('<br>') + '</div>' : '') + '</td></tr>';
    }).join('') + '</table>';
    var bad = list.some(function (o) { return o.state === 'ng'; }) || plan.gerr.length, live = list.filter(function (o) { return o.state === 'on' || o.state === 'soon'; });
    $('.list').innerHTML = html + (plan.gerr.length ? '<div class="ng" style="margin-top:6px">' + plan.gerr.map(esc).join('<br>') + '</div>' : '') +
      '<div style="margin-top:6px">' + (bad ? '<span class="ng">シートを直して、コピーし直してください（何も変えていません）</span>' : '反映すると、注文画面で日付を絞るのは ' + live.length + ' 行（シートにない商品は絞らない）') + '</div>' +
      '<button class="go"' + (bad || !live.length ? ' disabled' : '') + '>' + (STG ? 'stg に反映' : '本番に反映') + '</button><button class="re">貼り直す</button>';
    $('.re').onclick = function () { ask(); };
    $('.go').onclick = go;
  }

  async function go() {
    var btn = $('.go'); btn.disabled = true; $('.msg').innerHTML = '<span class="mu">反映中…（1分ほど）</span>';
    try {
      var GN = {}, icon = '';
      for (var x of PLAN.groups) {
        var g = await readGroup(x.g), fd = fdOf(g.f);
        fd.set('use_delivery_date', '1'); fd.set('leadtime2', String(x.lt2)); fd.set('date_dispcount', String(x.cnt));
        fd.set('cmdUpdate', g.f.querySelector('[name=cmdUpdate]').value);
        log('購入グループ ' + x.g + '：リードタイム2 ' + x.lt2 + '・表示件数 ' + x.cnt);
        var t = new DOMParser().parseFromString(await (await fetch(BO + '/rules/detail.aspx?Rules=' + x.g, { method: 'POST', body: fd, credentials: 'include' })).text(), 'text/html').body.textContent.replace(/\s+/g, ' ');
        var err = (t.match(/[^ ]{0,30}(入力して|できません|不正|エラー)[^ ]{0,30}/) || [''])[0]; if (err) throw new Error('購入グループ ' + x.g + ' を更新できない：' + err);
        var chk = await readGroup(x.g); if (chk.lt2 !== String(x.lt2) || chk.cnt !== String(x.cnt)) throw new Error('購入グループ ' + x.g + ' が更新されていない');
        GN[x.g] = chk.name; icon = icon || chk.icon;
      }
      var live = LIST.filter(function (o) { return o.state === 'on' || o.state === 'soon'; });
      await upload('js/usr/', 'sis_hb.js', hbScript(live, icon));
      await loader();
      $('.msg').innerHTML = '<div class="ok">反映しました</div><div>' + live.map(function (b) { return esc(b.name) + '：' + md(dnum(b.from)) + '〜' + md(dnum(b.to)) + 'だけ選べる'; }).join('<br>') + '</div><div class="mu">注文画面で選べる日を確かめてください</div>';
    } catch (e) { log(e.message); $('.msg').innerHTML = '<div class="ng">止めました：' + esc(e.message) + '</div>'; btn.disabled = false; }
  }

  function ask(msg) {
    $('.list').innerHTML = ''; $('.msg').innerHTML = '';
    $('.in').innerHTML = '<div style="padding:8px;background:#fff8e1;border-radius:6px">' + (msg ? '<div class="ng">' + esc(msg) + '</div>' : '') +
      '配送日の依頼シートの「配送日」タブで、どこか1マスを選んで <b>Cmd＋A → Cmd＋C</b>、この下の欄に <b>Cmd＋V</b>。</div><textarea placeholder="ここに貼り付け（Cmd＋V）"></textarea>';
    var ta = $('textarea'); ta.focus(); ta.oninput = function () { start(ta.value); };
  }
  async function start(text) {
    var list; try { list = read(text); } catch (e) { return ask(e.message); }
    if (!list.length) return ask('商品の行が1行もない');
    $('.in').innerHTML = ''; $('.list').innerHTML = '<span class="mu">商品登録を確認中…</span>';
    try { show(list, await check(list)); } catch (e) { $('.list').innerHTML = '<div class="ng">止めました：' + esc(e.message) + '</div>'; }
  }
  if (!/office\.seesplanning\.mercart-(stg|bo)\.net/.test(location.hostname)) { $('.in').innerHTML = '<div class="ng">BO（stg か本番）の画面で押してください</div>'; return; }
  (navigator.clipboard && navigator.clipboard.readText ? navigator.clipboard.readText() : Promise.reject()).then(function (t) {
    if (/商品コード/.test(t) && /お届け日/.test(t)) start(t); else ask();
  }, function () { ask(); });
})();

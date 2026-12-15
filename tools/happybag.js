/* SIS 配送日の指定（福袋・予約商品）— #SP-1H
 * BOで開くと、購入グループごとに「配送期間」「グループ名」「入っている商品」が出る。直して［この内容で確認］→［反映］
 *  ・購入グループの期間は、そのグループで販売中・販売前の全商品にかかる（グループ単位）
 *  ・商品の追加：商品コードを入れるとそのグループへ移す。外す：通常商品（99999999）へ戻す
 *  ・今の設定はBOとサイトの日付ファイル（/js/usr/sis_hb.js）から毎回読み直す。ツール側には何も保存しない
 * しくみ：期間のあるグループのリードタイム2・表示件数を、販売中の全商品のどの注文日でも期間が全部出る値にし、
 *        /js/usr/sis_hb.js に「商品コード→期間」を書き出して注文画面のヘッダーで読み込ませ、期間外の日付を消す
 */
(function () {
  'use strict';
  var VER = '配送日の指定 v5.1 (2026-12-15)';
  var BO = location.pathname.split('/').slice(0, 2).join('/');
  var STG = /mercart-stg/.test(location.hostname);
  var C1 = STG ? '#2b8a3e' : '#d9480f', C2 = STG ? '#ebfbee' : '#fff4e6';
  var NORMAL = '99999999'; // 通常商品（一覧に出さない・外した商品の戻し先・リードタイムの下限）

  var old = document.getElementById('sishb'); if (old) old.remove();
  var box = document.createElement('div'); box.id = 'sishb';
  box.innerHTML =
    '<style>#sishb{position:fixed;right:12px;top:12px;z-index:2147483000;width:980px;max-width:calc(100vw - 24px);max-height:92vh;overflow:auto;background:#fff;border:2px solid ' + C1 + ';border-radius:10px;font:13px/1.6 sans-serif;color:#222;box-shadow:0 4px 16px rgba(0,0,0,.2)}' +
    '#sishb .hd{padding:8px 12px;background:' + C2 + ';font-weight:bold;display:flex;justify-content:space-between;position:sticky;top:0;z-index:1}#sishb .bd{padding:10px 12px}' +
    '#sishb .grp{border:1px solid #e5e5e5;border-radius:8px;margin-bottom:10px}#sishb .gh{display:flex;align-items:center;gap:6px;padding:6px 10px;background:#f8f9fa;border-radius:8px 8px 0 0;flex-wrap:wrap}#sishb .gh .sp{flex:1}' +
    '#sishb table{border-collapse:collapse;width:100%;font-size:12px}#sishb td{border-top:1px solid #f1f1f1;padding:4px 10px;vertical-align:top}#sishb tr.del td{text-decoration:line-through;color:#adb5bd}#sishb tr.del td:last-child{text-decoration:none}' +
    '#sishb .addl{padding:4px 10px 8px;font-size:12px}#sishb .addl input{width:220px;font-size:12px;padding:2px 4px}#sishb input[type=date]{font-size:12px}' +
    '#sishb .tag{background:#e7f5ff;color:#1971c2;border-radius:4px;padding:0 4px;font-size:11px}' +
    '#sishb .ok{color:#2b8a3e;font-weight:bold}#sishb .ng{color:#c92a2a;font-weight:bold}#sishb .mu{color:#868e96}#sishb a{color:#1971c2}' +
    '#sishb .foot{position:sticky;bottom:0;background:#fff;padding:8px 12px;border-top:1px solid #eee}#sishb .foot:empty{display:none}' +
    '#sishb .hb{display:flex;align-items:center;gap:8px}#sishb .hd button{margin:0;padding:5px 12px;font-size:12px}#sishb button.chk{background:#1971c2;color:#fff;border:none;font-weight:bold}#sishb .nm{font-size:13px;width:200px;padding:2px 4px}' +
    '#sishb button{padding:7px 14px;margin:6px 6px 0 0;border-radius:6px;border:1px solid #888;background:#f8f8f8;cursor:pointer}#sishb button.go{background:' + C1 + ';color:#fff;border:none;font-weight:bold}#sishb button:disabled{opacity:.45;cursor:not-allowed}</style>' +
    '<div class="hd"><span>SIS 配送日の指定（' + (STG ? 'stg 検証環境' : '本番') + '）</span><span class="hb"><button class="chk">この内容で確認</button><button class="go" disabled>' + (STG ? 'stg に反映' : '本番に反映') + '</button><a href="#" class="x" title="' + VER + '" style="color:#222;text-decoration:none">×</a></span></div>' +
    '<div class="bd"><div class="main"></div></div><div class="foot"></div>';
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
  async function expText(G) { // 商品の書き出し。該当なしは null（本番は UTF-8 の画面で「該当データがありません」と返る）
    var b = await (await fetch(BO + '/import/exp_goods.aspx', { method: 'POST', body: G, credentials: 'include' })).arrayBuffer();
    var t = new TextDecoder('shift_jis').decode(b);
    if (/該当データがありません/.test(t) || /該当データがありません/.test(new TextDecoder('utf-8').decode(b))) return null;
    return t;
  }
  async function goods(k, val) { // 商品登録を書き出して読む（k＝goods：商品コード／rules：購入グループ）。該当なしは空
    var G = new URLSearchParams([['table', 'tmpgoods'], [k, val], ['format', 'CSV'], ['header', '1'], ['export.x', '実行']]);
    var t = await expText(G);
    if (t === null) return [];
    var q = parseCSV(t);
    if (!q[0] || q[0][0] !== '商品コード') throw new Error('商品を読めない（ログイン切れの可能性）');
    return q.slice(1);
  }
  async function editUrl(code) { // 商品検索の結果から、その商品の編集画面
    var q = new URLSearchParams([['mode', 'VIEW'], ['goods', code], ['max', '100'], ['size', '100'], ['view.goods', '1']]);
    var d = await doc('goods/search.aspx?' + q);
    var a = [].slice.call(d.querySelectorAll('a')).find(function (x) { return x.textContent.trim() === code && /opw\(/.test(x.getAttribute('onclick') || ''); });
    var m = a && (a.getAttribute('onclick').match(/opw\('([^']+)'/) || [])[1];
    if (!m) throw new Error(code + ' の商品編集画面が見つからない');
    return new URL(m, location.origin + BO + '/goods/search.aspx').href;
  }
  async function setGoodsRules(code, g) { // 商品の購入グループを書き換える（商品の編集画面の［更新する］と同じ）
    var u = await editUrl(code);
    var d = new DOMParser().parseFromString(await (await fetch(u, { credentials: 'include', cache: 'no-store' })).text(), 'text/html');
    var e = d.querySelector('[name=rules]'); if (!e) throw new Error(code + ' の編集画面に購入グループの欄がない');
    var f = e.form, fd = fdOf(f), b = [].slice.call(f.querySelectorAll('input[type=submit]')).find(function (x) { return x.value === '更新する'; });
    if (!b) throw new Error(code + ' の編集画面に［更新する］がない');
    fd.set('rules', g); fd.set(b.name, b.value);
    var t = new DOMParser().parseFromString(await (await fetch(new URL(f.getAttribute('action') || u, u).href, { method: 'POST', body: fd, credentials: 'include' })).text(), 'text/html').body.textContent.replace(/\s+/g, ' ');
    if (!/更新しました/.test(t)) { var err = (t.match(/[^ ]{0,30}(入力して|できません|不正|エラー)[^ ]{0,30}/) || [''])[0]; throw new Error(code + ' の購入グループを変えられない' + (err ? '：' + err : '')); }
    var chk = (await goods('goods', code)).find(function (r) { return r[0] === code; });
    if (!chk || chk[2] !== g) throw new Error(code + ' の購入グループが変わっていない');
  }
  var hit = function (code, c) { return code === c || code.indexOf(c + '-') === 0; };
  function endMs(s) { return tms(s); } // 書き出しで時刻が出ないのは 0:00（商品の編集画面の掲載終了「2026/12/14 00:00:00」が「2026/12/14」と出る）

  async function stockOf(g) { // 購入グループの商品の在庫数（商品コード→数）
    var G = new URLSearchParams([['table', 'tmpgoodsstock'], ['rules', g], ['format', 'CSV'], ['header', '1'], ['export.x', '実行']]);
    var t = await expText(G);
    var m = {}; if (t === null) return m;
    var q = parseCSV(t); if (!q[0] || q[0][0] !== '商品コード') throw new Error('在庫を読めない（ログイン切れの可能性）');
    q.slice(1).forEach(function (r) { m[r[0]] = +r[1] || 0; }); return m;
  }

  function hbScript(bags, icon) {
    var R = bags.map(function (b) {
      return { g: b.g, c: b.c, e: b.e, f: dstr(dnum(b.from)).replace(/\D/g, ''), t: dstr(dnum(b.to)).replace(/\D/g, ''), msg: '配送希望日は' + md(dnum(b.from)) + 'から' + md(dnum(b.to)) + 'の中からお選びください。' };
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

  /* ---------- 今の設定を読む（BOとサイトの日付ファイルが正本。ツールは何も持たない） ---------- */
  async function groupList() { // 購入グループ一覧の画面から番号と名前
    var d = await doc('rules/list.aspx'), out = [];
    [].slice.call(d.querySelectorAll('tr')).forEach(function (tr) {
      var td = [].slice.call(tr.querySelectorAll('td')).map(function (x) { return x.textContent.replace(/\s+/g, ' ').trim(); });
      var i = td.findIndex(function (v) { return /^\d{8}$/.test(v); });
      if (i >= 0 && !out.some(function (o) { return o.g === td[i]; })) out.push({ g: td[i], name: td[i + 1] || '' });
    });
    if (!out.length) throw new Error('購入グループの一覧を読めない（ログイン切れの可能性）');
    return out;
  }
  async function liveR() { // サイトに置いてある日付ファイルの中身（BOのドメインからも同じファイルが読める）
    var r = await fetch(location.origin + '/js/usr/sis_hb.js?_=' + Date.now(), { credentials: 'include', cache: 'no-store' });
    if (r.status === 404) return [];
    var m = (await r.text()).match(/var R=(\[[\s\S]*?\]),ICON=/);
    if (!m) throw new Error('今の日付ファイル（sis_hb.js）を読めない');
    return JSON.parse(m[1]);
  }
  function item(r, st) {
    var now = Date.now(), s = r[45] ? tms(r[45]) : NaN, e = r[46] ? endMs(r[46]) : Infinity;
    return { code: r[0], name: r[3], sTxt: r[45] || '', eTxt: r[46] || '', s: s, e: e, stock: st ? st[r[0]] : undefined, state: e <= now ? 'end' : (s > now ? 'soon' : 'on') };
  }
  var iso = function (f) { return f ? f.slice(0, 4) + '-' + f.slice(4, 6) + '-' + f.slice(6, 8) : ''; };
  var G = [], PLAN = null;
  async function load() {
    $('.main').innerHTML = '<span class="mu">読み込み中…</span>'; $('.foot').innerHTML = ''; PLAN = null; $('.go').disabled = true;
    try {
      var gl = await groupList(), R = await liveR(), list = [];
      for (var x of gl) {
        if (x.g === NORMAL) continue;
        var rows = (await goods('rules', x.g)).filter(function (r) { return r[2] === x.g; });
        var st = rows.length ? await stockOf(x.g) : {}, items = rows.map(function (r) { return item(r, st); });
        var lv = R.find(function (r) { return r.g === x.g; }) || R.find(function (r) { return !r.g && r.c.some(function (c) { return items.some(function (i) { return i.state !== 'end' && hit(i.code, c); }); }); }); // 古い形式（グループ番号なし）は、販売が終わっていない商品が当たるときだけ
        list.push({ g: x.g, name: x.name, newName: x.name, items: items, live: lv ? { f: lv.f, t: lv.t } : null, from: lv ? iso(lv.f) : '', to: lv ? iso(lv.t) : '', add: [], del: {}, open: false });
      }
      G = list; render();
    } catch (e) { $('.main').innerHTML = '<div class="ng">' + esc(e.message) + '</div>'; }
  }

  /* ---------- 画面 ---------- */
  var ST = { on: '<span class="ok">販売中</span>', soon: '販売前', end: '<span class="mu">販売終了済</span>' };
  var YEAR = new Date().getFullYear();
  function dt(s) { var m = String(s || '').match(/(\d{4})\D(\d{1,2})\D(\d{1,2})(?:\D+(\d{1,2}):(\d{2}))?/); return m ? (+m[1] !== YEAR ? m[1] + '/' : '') + (+m[2]) + '/' + (+m[3]) + (m[4] && (+m[4] || +m[5]) ? ' ' + (+m[4]) + ':' + m[5] : '') : '—'; }
  var MAXROW = 8;
  function row(x, i, kind) {
    var cls = kind === 'del' ? ' class="del"' : '';
    return '<tr' + cls + '><td>' + esc(i.code) + (kind === 'add' ? ' <span class="tag">追加</span>' : '') + '</td><td>' + esc(String(i.name || '').slice(0, 34)) + '</td><td>' + dt(i.sTxt) + '〜' + (i.eTxt ? dt(i.eTxt) : 'なし') + '</td><td>' + (ST[i.state] || '') + (i.stock === 0 ? ' <span class="mu">在庫0</span>' : '') + '</td><td>' +
      (kind === 'add' ? '<a href="#" data-undo-add="' + esc(i.code) + '">取消</a>' : kind === 'del' ? '<a href="#" data-undo-del="' + esc(i.code) + '">戻す</a>' : i.state === 'end' ? '' : '<a href="#" data-del="' + esc(i.code) + '">外す</a>') + '</td></tr>';
  }
  function render() {
    $('.main').innerHTML = G.map(function (x, gi) {
      var act = x.items.filter(function (i) { return i.state !== 'end'; }), ended = x.items.filter(function (i) { return i.state === 'end'; });
      var now = x.live ? '<span class="ok">反映中 ' + dt(x.live.f.replace(/(\d{4})(\d\d)(\d\d)/, '$1/$2/$3')) + '〜' + dt(x.live.t.replace(/(\d{4})(\d\d)(\d\d)/, '$1/$2/$3')) + '</span>' : '<span class="mu">配送期間なし</span>';
      return '<div class="grp" data-gi="' + gi + '"><div class="gh"><b>' + esc(x.g) + '</b> <input class="nm" value="' + esc(x.newName) + '" title="お客様の買い物かごに「' + esc(x.newName) + 'グループ」と表示"><span class="sp"></span>配送期間 <input type="date" class="f" value="' + x.from + '"> 〜 <input type="date" class="t" value="' + x.to + '"> <a href="#" class="clr">期間を削除</a> ' + now + '</div>' +
        '<table>' + (x.all ? act : act.slice(0, MAXROW)).map(function (i) { return row(x, i, x.del[i.code] ? 'del' : ''); }).join('') +
        (act.length > MAXROW ? '<tr><td colspan="5"><a href="#" class="more">' + (x.all ? '閉じる' : 'ほか ' + (act.length - MAXROW) + '件を表示') + '</a></td></tr>' : '') + x.add.map(function (i) { return row(x, i, 'add'); }).join('') +
        (!act.length && !x.add.length ? '<tr><td colspan="5" class="mu">販売中・販売前の商品なし</td></tr>' : '') +
        (ended.length ? '<tr><td colspan="5"><a href="#" class="tog">販売終了済 ' + ended.length + '件' + (x.open ? 'を閉じる' : 'を表示') + '</a></td></tr>' + (x.open ? ended.map(function (i) { return row(x, i, ''); }).join('') : '') : '') +
        '</table><div class="addl"><input class="ac" placeholder="商品コード（親コード可）"> <a href="#" class="addb">追加</a> <span class="am"></span></div></div>';
    }).join('');
    $('.main').insertAdjacentHTML('afterbegin', '<div class="mu" style="margin-bottom:8px">グループ名は、お客様の買い物かごに「〇〇グループ」と表示されます</div>');
  }
  $('.chk').onclick = function () { check(); };
  $('.go').onclick = function () { go(); };
  box.addEventListener('input', function () { PLAN = null; $('.go').disabled = true; });
  box.addEventListener('click', async function (ev) {
    var a = ev.target.closest('a'); if (!a || !box.contains(a)) return;
    var gEl = a.closest('.grp'); if (!gEl) return; ev.preventDefault();
    var x = G[+gEl.getAttribute('data-gi')]; sync();
    if (a.classList.contains('tog')) x.open = !x.open;
    else if (a.classList.contains('more')) x.all = !x.all;
    else if (a.classList.contains('clr')) { x.from = ''; x.to = ''; }
    else if (a.dataset.del) x.del[a.dataset.del] = 1;
    else if (a.dataset.undoDel) delete x.del[a.dataset.undoDel];
    else if (a.dataset.undoAdd) x.add = x.add.filter(function (i) { return i.code !== a.dataset.undoAdd; });
    else if (a.classList.contains('addb')) {
      var c = gEl.querySelector('.ac').value.trim(), am = gEl.querySelector('.am'); if (!c) return;
      am.textContent = '確認中…';
      var hs = (await goods('goods', c)).filter(function (r) { return hit(r[0], c); });
      if (!hs.length) { am.innerHTML = '<span class="ng">商品登録にない</span>'; return; }
      var n = 0; hs.forEach(function (r) {
        if (r[2] === x.g) { delete x.del[r[0]]; return; }
        if (x.add.some(function (i) { return i.code === r[0]; })) return;
        var it = item(r); it.from = r[2]; x.add.push(it); n++;
      });
      if (!n) { am.innerHTML = '<span class="mu">すでに入っている</span>'; render(); return; }
    } else return;
    render(); PLAN = null; $('.go').disabled = true;
  });
  function sync() { [].slice.call(box.querySelectorAll('.grp')).forEach(function (el) { var x = G[+el.getAttribute('data-gi')]; x.from = el.querySelector('.f').value; x.to = el.querySelector('.t').value; x.newName = el.querySelector('.nm').value.trim(); }); }

  /* ---------- 確認と反映 ---------- */
  async function plan() {
    var base = await readGroup(NORMAL), minLt = Math.max(+base.lt2 || 0, 1), now = Date.now(), out = { moves: [], groups: [], bags: [], drop: [], names: [], errs: [] };
    for (var x of G) {
      x.add.forEach(function (i) { out.moves.push({ code: i.code, from: i.from, to: x.g }); });
      Object.keys(x.del).forEach(function (c) { out.moves.push({ code: c, from: x.g, to: NORMAL }); });
      var its = x.items.filter(function (i) { return !x.del[i.code]; }).concat(x.add).filter(function (i) { return i.state !== 'end'; });
      var f = x.from, t = x.to, tag = x.g + ' ' + x.name + '：';
      if (!x.newName) out.errs.push(tag + 'グループ名を入れる'); else if (x.newName !== x.name) out.names.push({ g: x.g, from: x.name, to: x.newName });
      if (!f && !t) { if (x.live) out.drop.push(x); continue; }
      if (!f || !t) { out.errs.push(tag + '配送期間を両方入れる'); continue; }
      if (dnum(f) > dnum(t)) { out.errs.push(tag + '配送期間の終わりが始まりより前'); continue; }
      if (!its.length) { if (x.live) out.drop.push(x); continue; }
      var lt2 = Math.min.apply(null, its.map(function (i) { var n = dnum(f) - jstDay(i.e - 60000) - 1; return n >= 0 ? n : minLt; }));
      var late = its.filter(function (i) { return dnum(t) < jstDay(i.e - 60000) + lt2 + 1; });
      if (late.length) { var lg = {}; late.forEach(function (i) { var k = isFinite(i.e) ? dstr(jstDay(i.e - 60000)) + 'まで販売' : '販売の終わりがない'; (lg[k] = lg[k] || []).push(i.code); });
        Object.keys(lg).forEach(function (k) { var c = lg[k]; out.errs.push(tag + c[0] + (c.length > 1 ? ' ほか' + (c.length - 1) + '件' : '') + ' は' + k + '。配送期間の終わりより後にも注文できるので、この期間にできない（外すか、配送期間を延ばす）'); }); continue; }
      var cnt = Math.max.apply(null, its.map(function (i) { return dnum(t) - Math.max(jstDay(isNaN(i.s) ? now : i.s), jstDay(now)) - lt2; }));
      if (cnt < 1) { out.errs.push(tag + '配送期間の終わりが近すぎる'); continue; }
      out.groups.push({ g: x.g, name: x.name, lt2: lt2, cnt: cnt });
      out.bags.push({ g: x.g, c: its.map(function (i) { return i.code; }), e: Math.max.apply(null, its.map(function (i) { return isFinite(i.e) ? i.e : 0; })), from: f, to: t, name: x.name, n: its.length,
        same: !!x.live && x.live.f === f.replace(/\D/g, '') && x.live.t === t.replace(/\D/g, '') && !x.add.length && !Object.keys(x.del).length });
    }
    return out;
  }
  async function check() {
    sync(); $('.go').disabled = true; $('.foot').innerHTML = '<span class="mu">確認中…</span>';
    try { PLAN = await plan(); } catch (e) { $('.foot').innerHTML = '<span class="ng">' + esc(e.message) + '</span>'; return; }
    var p = PLAN, li = [];
    p.names.forEach(function (n) { li.push('グループ名：' + esc(n.g) + ' ' + esc(n.from) + ' → ' + esc(n.to)); });
    p.moves.forEach(function (m) { li.push('商品を移す：' + esc(m.code) + '（' + esc(m.from) + ' → ' + esc(m.to) + '）'); });
    p.bags.forEach(function (b) { if (!b.same) li.push('配送期間：' + esc(b.g + ' ' + b.name) + ' ' + md(dnum(b.from)) + '〜' + md(dnum(b.to)) + '（' + b.n + '商品）'); });
    p.drop.forEach(function (x) { li.push('配送期間を削除：' + esc(x.g + ' ' + x.name)); });
    var bad = p.errs.length, empty = !li.length;
    $('.foot').innerHTML = (bad ? '<div class="ng">' + p.errs.map(esc).join('<br>') + '</div>' : '') +
      (empty ? (bad ? '' : '<span class="mu">変更なし</span>') : '<b>反映する内容</b><br>' + li.join('<br>')) + '<div class="msg"></div>';
    $('.go').disabled = !!(bad || empty);
  }
  async function go() {
    var btn = $('.go'), msg = $('.msg') || $('.foot'); btn.disabled = true; $('.chk').disabled = true;
    var say = function (t) { msg.innerHTML = '<span class="mu">' + esc(t) + '</span>'; };
    try {
      var p = await plan(); if (p.errs.length) throw new Error(p.errs[0]);
      for (var m of p.moves) { say('商品を移しています…（' + m.code + '）'); await setGoodsRules(m.code, m.to); }
      var icon = '', SET = {};
      p.names.forEach(function (n) { (SET[n.g] = SET[n.g] || {}).name = n.to; });
      p.groups.forEach(function (x) { var o = SET[x.g] = SET[x.g] || {}; o.lt2 = x.lt2; o.cnt = x.cnt; });
      for (var gk in SET) {
        var x = SET[gk]; x.g = gk;
        say('購入グループ ' + x.g + ' を設定しています…');
        var g = await readGroup(x.g), fd = fdOf(g.f);
        if (x.name) fd.set('name', x.name);
        if (x.lt2 != null) { fd.set('use_delivery_date', '1'); fd.set('leadtime2', String(x.lt2)); fd.set('date_dispcount', String(x.cnt)); }
        fd.set('cmdUpdate', g.f.querySelector('[name=cmdUpdate]').value);
        var t = new DOMParser().parseFromString(await (await fetch(BO + '/rules/detail.aspx?Rules=' + x.g, { method: 'POST', body: fd, credentials: 'include' })).text(), 'text/html').body.textContent.replace(/\s+/g, ' ');
        var err = (t.match(/[^ ]{0,30}(入力して|できません|不正|エラー)[^ ]{0,30}/) || [''])[0]; if (err) throw new Error('購入グループ ' + x.g + ' を更新できない：' + err);
        var chk = await readGroup(x.g); if ((x.lt2 != null && (chk.lt2 !== String(x.lt2) || chk.cnt !== String(x.cnt))) || (x.name && chk.name !== x.name)) throw new Error('購入グループ ' + x.g + ' が更新されていない');
        icon = icon || chk.icon;
      }
      if (p.moves.length || p.drop.length || p.bags.some(function (b) { return !b.same; })) { // 期間・商品が変わったときだけ日付ファイルを置き直す
        say('注文画面の日付ファイルを置いています…');
        await upload('js/usr/', 'sis_hb.js', hbScript(p.bags, icon));
        say('注文画面に読み込ませています…（1分ほど）');
        await loader();
        var R = await liveR();
        if (R.length !== p.bags.length || !p.bags.every(function (b) { return R.some(function (r) { return r.g === b.g && r.f === dstr(dnum(b.from)).replace(/\D/g, ''); }); })) throw new Error('日付ファイルが反映されていない');
      }
      await load();
      $('.foot').innerHTML = '<div class="ok">反映しました</div><div class="mu">注文画面で選べる日を確かめてください</div>'; $('.chk').disabled = false;
    } catch (e) { log(e.message); msg.innerHTML = '<div class="ng">止めました：' + esc(e.message) + '</div>'; btn.disabled = false; $('.chk').disabled = false; }
  }
  if (!/office\.seesplanning\.mercart-(stg|bo)\.net/.test(location.hostname)) { $('.main').innerHTML = '<div class="ng">BO（stg か本番）の画面で押してください</div>'; return; }
  load();
})();

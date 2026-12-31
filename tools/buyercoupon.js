/* SIS 購入者クーポン — #SP-1
 * 決めた商品を決めた期間に買った会員に、1つ買うごとに決めた枚数のクーポンを配る（例：福袋のお年玉クーポン）
 * ［確認］で人数と配る枚数を見て、［クーポン作成＆付与］で会員グループの取込 → ユニーククーポンの作成 → 枚数の照合まで進める
 * しくみ（使う人は知らなくてよい）：
 *  ・注文（キャンセル除く）から会員ごとに買った個数を数え、券の金額ごとに「n枚目」のユニーククーポンを作る（発行先＝会員グループ）
 *  ・同じ人たちが持つn枚目はグループを1つにまとめる（例：2027福袋_3000円1-5）。2個買った人は6枚目以降で自動的に増える
 *  ・クーポンIDは「使える期間の開始年月（YYMM）-金額-n枚目」（例 2701-3000-1）。何度押しても二重にならない
 *  ・ゲスト購入（会員番号なし）は配れないので人数だけ出す
 *  ・入れる値は「依頼シート」から貼り付ける（v1.8）。画面では打てない。シートの1行＝1つの商品に配る1種類のクーポン。企画の項目は各企画の1行目だけ
 *  ・お知らせメールは付与と別のボタン。付与しただけでは送られない。「（名前）_全員」グループを宛先に、件名と本文を入れた送信画面まで開く（送信は人が押す）
 *  ・試しに配るときは「試しに配る会員番号」を入れる。注文は見ず、その会員だけに1つ買った分を配る（端末に保存しない＝次に開くと空に戻る）
 *  ・送信したかどうかは「（名前）_全員」グループの備考に残す（誰のPCで開いても同じ表示になる）
 *  ・v1.27：購入者付与の注文日を任意に。開始・終了とも空欄のときは、対象商品コードごとに注文検索（商品コード指定）で全期間の注文を読み、対象商品を購入した会員すべてに付与する。注文日を入力した企画の読み方は変更なし。片方だけの入力はエラー
 *  ・v1.26：表示のみ変更。対象外商品の一覧も、対象商品と同じ表にした（商品コード／商品名）
 *  ・v1.25：表示のみ変更。① 確認の結果の「ゲスト購入 n点」を開くと、注文番号・商品コード・数量の一覧を表示（氏名は表示しない。会員と判明した方を会員指定で追加するための控え）。人数・付与の計算は変更なし
 *  ・v1.24：表示のみ変更。対象商品の一覧を表にした（商品コード／付与クーポン／商品名）
 *  ・v1.23：表示のみ変更。購入者付与の企画では、設定の表の行名を「付与内容」から「対象商品」に（商品ごとの金額×枚数を並べる行のため）。会員指定の企画は「付与内容」のまま
 *  ・v1.22：表示のみ変更。完了した企画の一覧（「完了：企画名（送信日時）」）を表示しない。すべて完了したときの「すべての企画が完了しています」だけ残す
 *  ・v1.21：付与とお知らせメールの送信が済んだ企画は「企画」の一覧にも出さない（残っている企画だけを表示）。完了した企画は、一覧の下に「完了：企画名（送信日時）」と表示する。付与済みでメールが未送信の企画は残す（③ を押すため）。付与・送信の処理は変更なし
 *  ・v1.20：お知らせメールを送信済みの企画は「送信対象」の一覧に出さない（未送信の企画だけを表示）。送信済みかどうかは、① 確認の結果に「お知らせメール：送信済み（日時）」と表示する。③ に色が付くのは、送信対象が選択中の企画と同じときだけ。付与・送信の処理は変更なし
 *  ・v1.19：表示のみ変更。お知らせメールの件名・本文を、入力できない見た目（灰色）にそろえた。付与方法の「（注文は参照しません）」を削除。対象外商品の文言を「このクーポンが利用できない商品」に。対象商品・対象外商品の一覧を開くと、商品コードの横に商品名を表示（BOの商品検索を読むだけ。読めなくてもコードは表示され、付与の処理には関与しない）
 *  ・v1.18：表示のみ変更。ボタンに番号を付けた（① 確認／② クーポン作成＆付与／③ 送信画面を開く）。次に押すボタンだけ色を付け、ほかは灰色にする。企画を切り替えたとき、その企画が付与済みなら「送信対象」も同じ企画に合わせる。処理は変更なし
 *  ・v1.17：表示のみ変更。設定の表に「付与方法」の行を追加（会員指定／購入者付与を付与対象から分離）。ボタン名を「作成」→「クーポン作成＆付与」に変更。処理は変更なし
 *  ・v1.16：企画名が空欄の行はエラーにする（上の企画の続きとして読まない）。依頼シートの「入力チェック」列が壊れていても、ツール側だけで止められるようにするため。ほかは変更なし
 *  ・v1.15：依頼シートの読み取りのみ変更。同じ企画名の行は、その企画の2行目以降として読む（企画名は全行に記入。空欄の行を上の企画の続きとして読む従来の形式も可）。2行目以降の企画単位の項目は「同上」・空欄・1行目と同じ値を可とする。「付与方法」列（購入者付与／会員指定）がある場合は、会員番号の有無と一致するかを確認する。作成・メール送信の処理は変更なし
 *  ・v1.14：画面とシートの用語を業務用語に統一（付与・有効期間・利用条件・対象外商品・付与除外）。必須は「企画名・有効期間・クーポン金額・付与枚数」。購入者に付与する企画は「注文日・対象商品コード」、会員指定の企画は「会員番号」が加わる。利用条件・対象外商品・メールは空欄可
 *  ・「配らない分」列（v1.13。v1.14 から列名は「付与除外」）：「会員番号:商品コード」と書いた分は、その会員のその商品を数えない（確認中の分をいったん外し、あとで別の企画で配る）。当てはまる注文がなければ止める
 *  ・「会員番号」列（v1.11）：書いた企画は、注文を見ずにその会員だけに配る（あとから会員と分かった人）。画面の「会員を指定」は試し用で、企画を切り替えると空に戻る
 *  ・お知らせメールの件名と本文は、いま貼り付けてある依頼シートからだけ入る（v1.11。前に貼った文面は使わない）
 *  ・「使えない商品コード」（v1.10）：クーポンを使えない商品（福袋・ハッピーバッグなど）を、作るクーポン全部の対象外商品に入れる。作成後に読み戻して確かめる
 */
(function () {
  'use strict';
  var VER = '購入者クーポン v1.27 (2026-12-31)';
  var ALL = '_全員', TERM = '｜有効期間：', SENT = '｜お知らせメール送信：';
  var BO = location.pathname.split('/').slice(0, 2).join('/');
  var STG = /mercart-stg/.test(location.hostname);
  var C1 = STG ? '#2b8a3e' : '#d9480f', C2 = STG ? '#ebfbee' : '#fff4e6';
  var KEY = 'sis_buyercoupon_v1';
  var CFG; try { CFG = JSON.parse(localStorage.getItem(KEY)) || null; } catch (e) { CFG = null; }
  if (!CFG) CFG = { title: '', od1: '', od2: '', s: '', f: '', items: [{ code: '', amt: '', n: '' }] };
  var ONLY = ''; // 試しに配る会員番号（保存しない。残ったまま本番の付与をすると購入者に届かないため）
  function onlyList() { return (CFG.only && CFG.only.length ? CFG.only : ONLY.split(/[,、\s]+/)).filter(function (v) { return v; }); }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(CFG)); } catch (e) {} }
  // 依頼シート（貼り付け）
  var SK = 'sis_buyercoupon_sheet_v5', SH; try { SH = JSON.parse(localStorage.getItem(SK)) || null; } catch (e) { SH = null; }
  function tsv(t) { var rows = [], row = [], cell = '', q = false; t = t.replace(/\r\n?/g, '\n'); for (var i = 0; i < t.length; i++) { var c = t[i]; if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; } else if (c === '"' && cell === '') q = true; else if (c === '\t') { row.push(cell); cell = ''; } else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; } else cell += c; } row.push(cell); rows.push(row); return rows; }
  function numTxt(v) { return String(v || '').replace(/[０-９]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 65248); }).replace(/[,，円枚\s]/g, ''); }
  function p2(n) { return ('0' + n).slice(-2); }
  function dparse(v, end) { var m = String(v || '').trim().match(/^(\d{4})[\/\-.](\d{1,2})[\/\-.](\d{1,2})(?:\s+(\d{1,2}):(\d{2})(?::\d{2})?)?$/); if (!m) return null; var d = m[1] + '-' + p2(+m[2]) + '-' + p2(+m[3]); return { d: d, dt: d + 'T' + (m[4] != null ? p2(+m[4]) + ':' + m[5] : end ? '23:59' : '00:00') }; }
  var COLS = { title: '企画名', mode: '付与方法', od1: '注文日（開始', od2: '注文日（終了', s: '有効期間（開始', f: '有効期間（終了', min: '利用条件', code: '対象商品コード', amt: 'クーポン金額', n: '付与枚数', x: '対象外商品コード', only: '会員番号', skip: '付与除外', sj: 'メール件名', bd: 'メール本文', ck: '入力チェック' };
  var MEMBER_ROW = '会員指定'; // 会員指定の企画で、対象商品コードが空欄の行に入れる内部の値（注文は参照しないため、商品コードは不要）
  function sheetParse(text) {
    var rows = tsv(text), hi = -1, col = {}, errors = [], plans = [], cur = null, raws = {}, PK = ['mode', 'od1', 'od2', 's', 'f', 'min', 'x', 'only', 'skip', 'sj', 'bd'], flat = function (c) { return String(c || '').replace(/\s/g, ''); };
    for (var i = 0; i < rows.length && hi < 0; i++) if (rows[i].some(function (c) { return flat(c).indexOf(COLS.title) === 0; }) && rows[i].some(function (c) { return flat(c).indexOf(COLS.amt) === 0; })) hi = i;
    if (hi < 0) return { plans: [], errors: ['依頼シートの見出し行（企画名、クーポン金額など）が見つかりません。「依頼」タブ全体をコピーしてください'] };
    Object.keys(COLS).forEach(function (k) { rows[hi].forEach(function (c, j) { if (col[k] == null && flat(c).indexOf(COLS[k]) === 0) col[k] = j; }); });
    var miss = ['title', 's', 'f', 'amt', 'n'].filter(function (k) { return col[k] == null; }); if (miss.length) return { plans: [], errors: ['必須の列がありません：' + miss.map(function (k) { return COLS[k]; }).join('、')] };
    var g = function (r, k) { return col[k] == null || r[col[k]] == null ? '' : String(r[col[k]]).trim(); };
    for (var k = hi + 1; k < rows.length; k++) {
      var r = rows[k], no = (k + 1) + '行目', t = g(r, 'title'), code = g(r, 'code'), amtRaw = g(r, 'amt'), nRaw = g(r, 'n'); if (!t && !code && !amtRaw && !nRaw) continue;
      var ex = t ? plans.filter(function (p) { return p.title === t; })[0] : null;
      if (ex) { // 同じ企画名の行＝その企画の2行目以降。企画単位の項目は「同上」・空欄・1行目と同じ値のいずれか
        cur = ex;
        var diff = PK.filter(function (q) { var v = g(r, q); return v && v !== '同上' && v !== raws[t][q]; });
        if (diff.length) cur.err.push(no + '：企画の2行目以降は、企画単位の項目（' + diff.map(function (q) { return COLS[q].replace(/（.*$/, ''); }).filter(function (v, i, o) { return o.indexOf(v) === i; }).join('、') + '）を1行目と同じにするか、空欄にしてください');
      } else if (t) {
        raws[t] = {}; PK.forEach(function (q) { raws[t][q] = g(r, q); });
        var a = dparse(g(r, 'od1')), b = dparse(g(r, 'od2')), s = dparse(g(r, 's')), f = dparse(g(r, 'f'), true), mn = numTxt(g(r, 'min'));
        cur = { title: t, od1: a ? a.d : '', od2: b ? b.d : '', s: s ? s.dt : '', f: f ? f.dt : '', min: mn, items: [], x: [], only: [], skip: [], sj: g(r, 'sj'), bd: g(r, 'bd'), err: [] }; plans.push(cur);
        var xs = g(r, 'x').split(/[\s,、，]+/).filter(function (v) { return v && v !== 'なし'; }); // 空欄・「なし」＝対象外商品なし
        cur.x = xs.filter(function (v, i) { return xs.indexOf(v) === i; });
        xs.forEach(function (v) { if (!/^[0-9A-Za-z][0-9A-Za-z-]{3,29}$/.test(v)) cur.err.push(no + '：対象外商品コードの形式が不正です（' + v + '）'); });
        if (cur.x.length > 20) cur.err.push(no + '：対象外商品コードは20件までです');
        var on = g(r, 'only').split(/[\s,、，]+/).filter(function (v) { return v; });
        cur.only = on.filter(function (v, i) { return on.indexOf(v) === i; });
        on.forEach(function (v) { if (!/^\d+$/.test(v)) cur.err.push(no + '：会員番号は数字で入力してください（' + v + '）'); });
        var sk = g(r, 'skip').split(/[\s,、，]+/).filter(function (v) { return v; }).map(function (v) { return v.replace('：', ':'); });
        cur.skip = sk.filter(function (v, i) { return sk.indexOf(v) === i; });
        sk.forEach(function (v) { if (!/^\d+:[0-9A-Za-z-]+$/.test(v)) cur.err.push(no + '：付与除外は「会員番号:商品コード」の形式で入力してください（' + v + '）'); });
        if (col.mode != null) { var md = g(r, 'mode'); // 付与方法の列がある場合：会員番号の有無と一致するかを確認
          if (md !== '購入者付与' && md !== '会員指定') cur.err.push(no + '：付与方法が未入力です（購入者付与／会員指定）');
          else if (md === '会員指定' && !cur.only.length) cur.err.push(no + '：付与方法が「会員指定」ですが、会員番号が未入力です');
          else if (md === '購入者付与' && cur.only.length) cur.err.push(no + '：付与方法が「購入者付与」ですが、会員番号が入力されています'); }
        if (cur.only.length) { if (cur.skip.length) cur.err.push(no + '：会員指定の企画では、付与除外は使用できません'); } // 会員指定：注文は参照しないため、注文日は不要
        else if (!g(r, 'od1').trim() && !g(r, 'od2').trim()) { /* 注文日なし（v1.27）＝対象商品を購入した会員すべて */ }
        else if (!a || !b) cur.err.push(no + '：注文日は、開始・終了の両方を入力するか、両方を空欄にしてください（日付として読み取れない場合もこの表示になります）'); else if (a.d > b.d) cur.err.push(no + '：注文日の終了が開始より前です');
        if (!s || !f) cur.err.push(no + '：有効期間が未入力か、日時として読み取れません'); else if (s.dt >= f.dt) cur.err.push(no + '：有効期間の終了が開始より前です');
        if (mn === '' || mn === '0') cur.min = ''; else if (!/^\d+$/.test(mn)) cur.err.push(no + '：利用条件（最低注文金額）は数字で入力してください'); // 空欄・0＝条件なし
        if (cur.sj === '確認中' || cur.bd === '確認中') cur.err.push(no + '：メール件名・本文が「確認中」です'); else if (!cur.sj !== !cur.bd) cur.err.push(no + '：メール件名と本文は、両方入力するか、両方空欄にしてください'); // 両方空欄＝お知らせメールを送らない企画
      }
      if (!t) { (cur ? cur.err : errors).push(no + '：企画名が未入力です（2行目以降も同じ企画名を記入してください）'); if (!cur) continue; }
      var ck = g(r, 'ck'); if (ck && ck !== 'OK') cur.err.push(no + '：シートの入力チェックが「' + ck + '」です');
      var amt = numTxt(amtRaw), n = numTxt(nRaw);
      if (!code && cur.only.length) code = MEMBER_ROW;
      else if (!/^\d{1,2}-\d{5}-\d{4}-\d{2}$/.test(code)) cur.err.push(no + '：対象商品コード' + (code ? 'の形式が不正です（' + code + '）' : 'が未入力です'));
      if (!/^\d+$/.test(amt) || !(+amt > 0)) cur.err.push(no + '：クーポン金額が未入力か、数字ではありません'); if (!/^\d+$/.test(n) || !(+n > 0)) cur.err.push(no + '：付与枚数が未入力か、数字ではありません');
      if (cur.items.some(function (x) { return x.code === code && x.amt === amt; })) cur.err.push(no + '：同じ' + (code === MEMBER_ROW ? '' : '対象商品コード・') + 'クーポン金額の行が重複しています');
      cur.items.push({ code: code, amt: amt, n: n });
    }
    if (!plans.length && !errors.length) errors.push('企画が1件もありません');
    plans.forEach(function (p) { (p.skip || []).forEach(function (v) { var c = v.split(':')[1]; if (c && !p.items.some(function (x) { return x.code === c; })) p.err.push('付与除外の商品コードが、この企画の対象商品にありません（' + v + '）'); }); });
    return { plans: plans, errors: errors };
  }
  function sheetPlan(t) { return SH ? SH.plans.filter(function (p) { return p.title === t; })[0] : null; }
  /* 付与とお知らせメールの送信が済んだ企画（会員グループ「企画名_全員」の備考に送信の記録がある）。v1.21：企画の一覧から外す。表示だけに使う */
  function doneSent(t) { if (typeof M !== 'object' || !M || !M.all) return ''; var g = M.all.filter(function (x) { return x.name === t + ALL; })[0]; return g && String(g.rm || '').indexOf(TRIAL) < 0 ? sentText(g.rm) : ''; }
  function firstPlan(ps) { var op = ps.filter(function (p) { return !doneSent(p.title); }); return op.filter(function (p) { return !p.err.length; })[0] || op[0] || ps.filter(function (p) { return !p.err.length; })[0] || ps[0]; }
  function sheetBox() {
    var css = 'border:1px solid #ddd;border-radius:6px;padding:8px 10px;margin-bottom:8px;background:#fafafa';
    if (!SH) return '<div class="sh" style="' + css + '"><textarea class="st" rows="2" placeholder="依頼シートを全選択（Cmd+A）してコピーし、ここに貼り付けてください"></textarea><div class="se ng"></div></div>';
    var p = sheetPlan(CFG.title);
    return '<div class="sh" style="' + css + '">企画 <select class="sp" style="width:auto;min-width:180px">' + SH.plans.filter(function (x) { return !doneSent(x.title); }).map(function (x) { return '<option value="' + esc(x.title) + '"' + (x.title === CFG.title ? ' selected' : '') + '>' + esc(x.title) + (x.err.length ? '（入力不備あり）' : '') + '</option>'; }).join('') + '</select>　<a href="#" class="sr">貼り付けをやり直す</a> <span class="mu">' + esc(SH.at) + '</span>' +
      (p && p.err.length && !doneSent(p.title) ? '<div class="wa" style="margin-top:4px">依頼シートを修正し、貼り付けをやり直してください<br>' + p.err.map(esc).join('<br>') + '</div>' : '') +
      (SH.plans.length && SH.plans.every(function (x) { return doneSent(x.title); }) ? '<div class="ok" style="margin-top:4px">すべての企画が完了しています</div>' : '') + '</div>';
  }

  var old = document.getElementById('sisbc'); if (old) old.remove();
  var box = document.createElement('div'); box.id = 'sisbc';
  box.innerHTML =
    '<style>#sisbc{position:fixed;right:12px;top:12px;z-index:2147483000;width:640px;max-width:calc(100vw - 24px);max-height:92vh;overflow:auto;background:#fff;border:2px solid ' + C1 + ';border-radius:10px;font:13px/1.6 sans-serif;color:#222;box-shadow:0 4px 16px rgba(0,0,0,.2)}' +
    '#sisbc .hd{padding:8px 12px;background:' + C2 + ';font-weight:bold;display:flex;justify-content:space-between}#sisbc .bd{padding:10px 12px}' +
    '#sisbc table{border-collapse:collapse;width:100%;font-size:12px;margin-top:4px}#sisbc td,#sisbc th{border-bottom:1px solid #eee;padding:4px;text-align:left}' +
    '#sisbc input{font-size:12px;padding:3px 4px;border:1px solid #ccc;border-radius:3px;box-sizing:border-box}' +
    '#sisbc .ok{color:#2b8a3e;font-weight:bold}#sisbc .ng{color:#c92a2a;font-weight:bold}#sisbc .wa{color:#e8590c;font-weight:bold}#sisbc .mu{color:#868e96}' +
    '#sisbc button{padding:7px 14px;margin:10px 6px 0 0;border-radius:6px;border:1px solid #888;background:#f8f8f8;cursor:pointer}#sisbc button.go{background:' + C1 + ';color:#fff;border:none;font-weight:bold}#sisbc button:disabled{opacity:.45;cursor:not-allowed}#sisbc button.stp{background:#e9ecef;color:#868e96;border:1px solid #dee2e6;font-weight:bold}#sisbc button.stp.on{background:' + C1 + ';color:#fff;border-color:' + C1 + '}#sisbc button.stp:disabled{opacity:.6}#sisbc input[readonly],#sisbc textarea[readonly]{background:#f1f3f5;color:#495057;border-color:#f1f3f5;cursor:default;outline:none}#sisbc .gn{color:#868e96;font-size:11px}#sisbc .gt th{font-size:11px;color:#868e96;font-weight:normal}#sisbc .gt td{vertical-align:top;white-space:nowrap}#sisbc .gt td:last-child{white-space:normal}#sisbc .fm>table>tbody>tr>td:first-child{vertical-align:top}' +
    '#sisbc textarea,#sisbc select{font-size:12px;padding:4px;border:1px solid #ccc;border-radius:3px;box-sizing:border-box;width:100%}#sisbc .ml{margin-top:16px;border-top:2px solid ' + C1 + ';padding-top:4px}#sisbc .ml td:first-child{width:90px;vertical-align:top}#sisbc .del{border:none;background:none;color:#868e96;font-size:16px;cursor:pointer;padding:0 4px;margin:0}#sisbc h4{margin:12px 0 2px;font-size:13px}</style>' +
    '<div class="hd"><span>SIS 購入者クーポン（' + (STG ? 'stg 検証環境' : '本番') + '）</span><span title="' + VER + '"><a href="#" class="x" style="color:#222;text-decoration:none">×</a></span></div>' +
    '<div class="bd"><div class="fm"></div><button class="ld stp">① 確認</button><button class="go stp" disabled>② クーポン作成＆付与</button><div class="msg"></div><div class="pv"></div><div class="ml"></div></div>';
  document.body.appendChild(box);
  var $ = function (s) { return box.querySelector(s); };
  /* 次に押すボタンだけ色を付ける（① 確認 → ② クーポン作成＆付与 → ③ 送信画面を開く）。画面の変化を見て付け直すだけで、処理には関与しない */
  var FOCUS = 'top';
  function step() {
    var ld = $('.ld'), go = $('.go'), mo = $('.mo'); if (!ld || !go) return;
    var moOk = !!mo && !mo.disabled, busy = ld.disabled;
    var same = typeof M === 'object' && M && M.sel === CFG.title + ALL;
    var n = busy ? 0 : (FOCUS === 'mail' && moOk) ? 3 : !SH || doneSent(CFG.title) ? 0 : !S.res ? 1 : !go.disabled ? 2 : (moOk && same) ? 3 : 0;
    ld.classList.toggle('on', n === 1); go.classList.toggle('on', n === 2); if (mo) mo.classList.toggle('on', n === 3);
  }
  try { new MutationObserver(function () { try { step(); } catch (e) {} }).observe(box, { subtree: true, childList: true, attributes: true, attributeFilter: ['disabled'] }); } catch (e) {}
  $('.x').onclick = function (e) { e.preventDefault(); box.remove(); };
  function log(m) { console.log('[SISBC]', m); }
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
  function csvLine(r) { return r.map(function (v) { v = String(v == null ? '' : v); return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }).join(','); }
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
    if (!d.forms[0]) throw new Error('BOの画面を開けません（ログインが切れている可能性があります）: ' + path.split('?')[0]);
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
  function live(path, read) {
    return new Promise(function (ok, ng) {
      var fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;left:-9999px;width:800px;height:600px';
      var t = setTimeout(function () { fr.remove(); ng(new Error('BOの画面を開けません: ' + path)); }, 30000);
      fr.onload = function () { setTimeout(function () { clearTimeout(t);
        try { var d = fr.contentDocument; if (!d || !d.forms[0]) throw new Error('ログインが切れている可能性があります'); var v = read(d); fr.remove(); ok(v); } catch (e) { fr.remove(); ng(e); } }, 1200); };
      fr.src = BO + '/' + path; document.body.appendChild(fr);
    });
  }
  /* 商品名（表示用）。対象商品・対象外商品の一覧を開いたときだけ、BOの商品検索を読む。読めなくてもコードは表示される。付与の処理には関与しない */
  var GN = {};
  function gnSpan(c) { return '　<span class="gn" data-c="' + esc(c) + '">' + esc(GN[c] || '') + '</span>'; }
  async function goodsName(code) {
    if (code in GN) return GN[code];
    var fd = new URLSearchParams(); fd.append('cmdsearch', '1'); fd.append('goods', code); fd.append('max', '100');
    var r = await fetch(BO + '/goods/search.aspx', { method: 'POST', body: fd, credentials: 'include', cache: 'no-store' });
    var d = new DOMParser().parseFromString(await r.text(), 'text/html'), nm = '';
    [].slice.call(d.querySelectorAll('tr')).some(function (tr) { var c = tr.cells; if (c.length > 1 && c[0].textContent.trim() === code) { nm = c[1].textContent.trim().replace(/\s+/g, ' '); return true; } return false; });
    return (GN[code] = nm);
  }
  async function gnFill(el) {
    var sp = [].slice.call(el.querySelectorAll('.gn'));
    for (var i = 0; i < sp.length; i++) { var c = sp[i].getAttribute('data-c'); if (!c || sp[i].textContent) continue; try { sp[i].textContent = await goodsName(c); } catch (e) { return; } }
  }
  async function post(path, pairs) {
    var fd = new URLSearchParams(); pairs.forEach(function (p) { fd.append(p[0], p[1]); });
    var r = await fetch(BO + '/' + path, { method: 'POST', body: fd, credentials: 'include', cache: 'no-store' });
    var ct = r.headers.get('content-type') || '', b = await r.arrayBuffer();
    var t = new TextDecoder(/html/.test(ct) ? 'utf-8' : 'shift_jis').decode(b);
    if (/html/.test(ct)) { if (/\/sales\/search\.aspx/.test(r.url) && /注文検索/.test(t) && !/type=["']?password/i.test(t)) return ''; // 期間に注文が1件もないと、CSVではなく注文検索の画面が返る（v1.12）
      throw new Error('注文検索のCSVを取得できません（ログインが切れている可能性があります）'); }
    return t;
  }

  /* 注文日の指定なし（v1.27）：対象商品コードごとに、注文検索の「商品コード」で全期間の注文を読む。注文検索の商品コードは部分一致のため、明細は商品コードが完全に一致する行だけを使う */
  async function ordersByGoods() {
    var codes = []; CFG.items.forEach(function (x) { if (x.code && codes.indexOf(x.code) < 0) codes.push(x.code); });
    var mem = {}, can = {}, lines = [];
    var one = async function (cd) {
      var O = parseCSV(await post('sales/search.aspx', [['mode', 'VIEW_CSV'], ['goods', cd], ['max', '100000'], ['view.cancel_dt', '1'], ['view.customer', '1'], ['view.order_dt', '1']]));
      if (!O.length) return;
      var oh = O[0] || [], iNo = oh.indexOf('注文番号'), iC = oh.indexOf('キャンセル日'), iM = oh.indexOf('会員番号');
      if (iNo < 0 || iM < 0) throw new Error('注文検索のCSVに注文番号・会員番号の列がありません');
      O.slice(1).forEach(function (c) { var no = c[iNo]; if (!no) return; if (c[iC]) can[no] = 1; else mem[no] = (c[iM] || '').trim(); });
      var Dt = parseCSV(await post('sales/search.aspx', [['mode', 'DETAIL_CSV'], ['goods', cd], ['max', '200000'], ['csvview.goods', '1'], ['csvview.qty', '1']]));
      if (!Dt.length) return;
      var dh = Dt[0] || [], jNo = dh.indexOf('注文番号'), jG = dh.indexOf('商品コード'), jQ = dh.indexOf('数量');
      if (jNo < 0 || jG < 0 || jQ < 0) throw new Error('注文明細のCSVに注文番号・商品コード・数量の列がありません');
      Dt.slice(1).forEach(function (c) { if ((c[jG] || '').trim() === cd) lines.push({ no: c[jNo], code: cd, q: +c[jQ] || 0 }); });
    };
    log('注文を読む（注文日の指定なし・商品コード ' + codes.length + '件）');
    for (var i = 0; i < codes.length; i += 3) await Promise.all(codes.slice(i, i + 3).map(one));
    return { mem: mem, can: can, lines: lines };
  }
  async function orders() {
    var only = onlyList();
    if (only.length) { // 試し：注文は読まず、指定した会員が各商品を1つずつ買ったものとして数える
      if (only.some(function (m) { return !/^[0-9A-Za-z_-]+$/.test(m); })) throw new Error('会員番号の形式が不正です');
      var mm = {}, ln = [], cd = {}; CFG.items.forEach(function (x) { if (x.code) cd[x.code] = 1; });
      only.forEach(function (m) { mm['T' + m] = m; Object.keys(cd).forEach(function (c) { ln.push({ no: 'T' + m, code: c, q: 1 }); }); });
      return { mem: mm, can: {}, lines: ln, only: only };
    }
    if (!CFG.od1 && !CFG.od2) return await ordersByGoods(); // 注文日の指定なし（v1.27）
    var a = CFG.od1.replace(/-/g, '/'), b = CFG.od2.replace(/-/g, '/');
    log('注文を読む ' + a + '〜' + b);
    var O = parseCSV(await post('sales/search.aspx', [['mode', 'VIEW_CSV'], ['order_dt1', a], ['order_dt2', b], ['max', '100000'], ['view.cancel_dt', '1'], ['view.customer', '1'], ['view.order_dt', '1']]));
    if (!O.length) return { mem: {}, can: {}, lines: [] }; // 期間に注文がない
    var oh = O[0] || [], iNo = oh.indexOf('注文番号'), iC = oh.indexOf('キャンセル日'), iM = oh.indexOf('会員番号');
    if (iNo < 0 || iM < 0) throw new Error('注文検索のCSVに注文番号・会員番号の列がありません');
    var mem = {}, can = {}; O.slice(1).forEach(function (c) { var no = c[iNo]; if (!no) return; if (c[iC]) can[no] = 1; else mem[no] = (c[iM] || '').trim(); });
    var Dt = parseCSV(await post('sales/search.aspx', [['mode', 'DETAIL_CSV'], ['order_dt1', a], ['order_dt2', b], ['max', '200000'], ['csvview.goods', '1'], ['csvview.qty', '1']]));
    if (!Dt.length) return { mem: mem, can: can, lines: [] };
    var dh = Dt[0] || [], jNo = dh.indexOf('注文番号'), jG = dh.indexOf('商品コード'), jQ = dh.indexOf('数量');
    if (jNo < 0 || jG < 0 || jQ < 0) throw new Error('注文明細のCSVに注文番号・商品コード・数量の列がありません');
    return { mem: mem, can: can, lines: Dt.slice(1).map(function (c) { return { no: c[jNo], code: (c[jG] || '').trim(), q: +c[jQ] || 0 }; }) };
  }
  async function groupList(word) {
    var d = await doc('customergroup/list.aspx?pagesize=1000'); // 既定は1ページ30件
    return [].slice.call(d.querySelectorAll('a')).filter(function (a) { return a.textContent.indexOf(word) >= 0; }).map(function (a) {
      return { name: a.textContent.trim(), count: +((a.parentElement.textContent.match(/\((\d+)\)/) || [])[1] || 0), href: a.getAttribute('href') || '' };
    });
  }
  async function importLog() { // 取込ログは画面が開いたあとに遅れて出るので、出るまで最大15秒待つ。読めなければ空で返し、次の回に読み直す
    return await new Promise(function (ok) {
      var fr = document.createElement('iframe'), t0 = Date.now(); fr.style.cssText = 'position:fixed;left:-9999px;width:800px;height:600px';
      (function look() { var r = []; try { r = readLog(fr.contentDocument); } catch (e) {} if (r.length || Date.now() - t0 > 15000) { fr.remove(); return ok(r); } setTimeout(look, 300); })();
      fr.src = BO + '/import/imp_customergroup.aspx'; document.body.appendChild(fr);
    });
  }
  function readLog(d) {
      return [].slice.call(d.querySelectorAll('tr')).map(function (tr) { return [].slice.call(tr.cells).map(function (c) { return c.textContent.trim().replace(/\s+/g, ' '); }); })
        .filter(function (c) { return /20\d\d\/\d\d\/\d\d \d/.test(c[0] || ''); }).map(function (c) { return { status: c[1], file: c[2] }; });
  }
  async function importCSV(table, header, rows, arrived) { // arrived：ログが読めなくても、グループの中身で取込の完了を確かめる
    var d = await doc('import/imp_customergroup.aspx'), f = d.forms[0], fd = fdOf(f);
    fd.set('table', table); fd.set('header', '1'); fd.set('format', 'CSV'); fd.delete('initialize');
    var name = 'sishb_' + table + '_' + Date.now() + '.csv';
    fd.set('txtFile', new Blob([sjis([header].concat(rows).map(csvLine).join('\r\n') + '\r\n')], { type: 'text/csv' }), name);
    fd.set('cmdUpload', f.querySelector('[name=cmdUpload]').value);
    await (await fetch(BO + '/import/imp_customergroup.aspx', { method: 'POST', body: fd, credentials: 'include' })).text();
    log('取込を送信：' + (table === 'tmpcustomergrp' ? 'グループ' : 'メンバー') + ' ' + rows.length + '行');
    for (var i = 0; i < 60; i++) {
      await sleep(8000);
      var me = (await importLog()).filter(function (x) { return x.file === name; })[0];
      if (me && /success/i.test(me.status)) { log('取込完了'); return; }
      if (me && /error|fail|エラー/i.test(me.status)) throw new Error('取込エラー：' + me.status);
      if (await arrived().catch(function () { return false; })) { log('取込完了（中身で確認）'); return; }
    }
    throw new Error('会員グループの取込が8分以内に完了しませんでした。「会員グループインポート」の処理状況を確認のうえ、もう一度［クーポン作成＆付与］を押してください');
  }
  async function couponList(prefix) {
    var d = await doc('coupon/event_list.aspx?coupon_event=' + encodeURIComponent(prefix) + '&cmdSearch=1&pagesize=1000'); // 既定は1ページ30件。31件目以降が読めず止まるので、まとめて読む
    return [].slice.call(d.querySelectorAll('tr')).map(function (tr) { return [].slice.call(tr.cells).map(function (c) { return c.textContent.trim().replace(/\s+/g, ' '); }); })
      .filter(function (c) { return c[1] && c[1].indexOf(prefix) === 0; }).map(function (c) { return { id: c[1], name: c[2], term: c[3], count: c[5] }; });
  }
  var SKIP = /^(__|mode$|coupon_type$|coupon_event$|name$|customer_group_name$|coupon_count$|s_dt$|f_dt$|x_s_dt$|x_f_dt$|condition_x_term$|amount|cmd|bonus_type|coupon_cut_|customer_allotment|status$|condition_term$)/;
  async function couponForm(id) {
    try {
      var d = await doc('coupon/event_detail.aspx?mode=update&coupon_type=1&coupon_event=' + encodeURIComponent(id)), fd = new FormData(d.forms[0]);
      if (fd.get('coupon_event') !== id) return null; var e = []; fd.forEach(function (v, k) { e.push([k, String(v)]); }); return e;
    } catch (x) { return null; }
  }
  async function createCoupon(c) {
    var path = 'coupon/event_detail.aspx?mode=regist&coupon_type=1';
    var d = await doc(path), f = d.forms[0], fd = fdOf(f);
    fd.set('smartphone_is_pc', '1');
    fd.set('coupon_event', c.id); fd.set('name', c.name);
    fd.set('bonus_type', '0'); fd.set('coupon_cut_price', String(c.amt));
    fd.set('customer_allotment', '0'); fd.set('customer_group_name', c.group);
    fd.set('condition_term', 'true'); fd.set('s_dt', c.s); fd.set('f_dt', c.f); fd.set('status', '0');
    fd.set('is_coupon_return', '1'); // クーポン再利用可否「注文がキャンセル・返品された場合にクーポンを戻す」。手で作ってきた福袋・HB・会員ランクのクーポンと同じ（v1.9）
    if (c.min) { fd.set('subtotal_min', String(c.min)); fd.set('subtotal_max', ''); fd.set('condition_subtotal', 'true'); } // 「○円以上の注文で使える」。会員ランク特典のツール（coupon.js）と同じ欄
    if (c.x && c.x.length) { fd.set('condition_x_goods', 'true'); c.x.forEach(function (v, i) { fd.set('x_goods_' + (i + 1), v); }); } // 対象外商品（クーポンを使えない商品）。佐藤さんが手で足してきた欄と同じ（v1.10）
    fd.set('cmdInsert', f.querySelector('[name=cmdInsert]').value);
    var t = new DOMParser().parseFromString(await (await fetch(BO + '/' + path, { method: 'POST', body: fd, credentials: 'include' })).text(), 'text/html').body.textContent.replace(/\s+/g, ' ');
    var err = (t.match(/[^ ]{0,30}(入力して|できません|存在しません|エラー|不正|重複)[^ ]{0,30}/) || [''])[0];
    if (err) throw new Error('クーポン ' + c.id + ' を作成できません：' + err);
    if (!(await couponForm(c.id))) throw new Error('クーポン ' + c.id + ' の作成結果を確認できません。クーポンイベント管理でご確認ください');
  }

  /* ---------- 画面 ---------- */
  function dt(s) { var m = String(s || '').match(/(\d{4})\D(\d{1,2})\D(\d{1,2})\D(\d{1,2}):(\d{2})/); return m ? m[1] + '/' + pad(m[2]) + '/' + pad(m[3]) + ' ' + pad(m[4]) + ':' + m[5] + ':00' : null; }
  function idHead() { var m = String(CFG.s || '').match(/\d{2}(\d{2})\D(\d{1,2})/); return m ? m[1] + pad(m[2]) : ''; }
  function plan2cfg(p) { return { title: p.title, od1: p.od1, od2: p.od2, s: p.s, f: p.f, min: p.min, x: (p.x || []).slice(), only: (p.only || []).slice(), skip: (p.skip || []).slice(), items: p.items.length ? p.items.map(function (x) { return { code: x.code, amt: x.amt, n: x.n }; }) : [{ code: '', amt: '', n: '' }] }; }
  function form() {
    var sp1 = SH && sheetPlan(CFG.title); if (sp1) CFG = plan2cfg(sp1); // 画面の値は、いつも貼り付けたシートの内容
    var ymd = function (v) { return esc(String(v || '').replace(/-/g, '/').replace('T', ' ')); };
    var mem = (CFG.only || []).length > 0, by = {}, codes = []; CFG.items.forEach(function (x) { if (!x.code) return; if (!by[x.code]) { by[x.code] = []; codes.push(x.code); } by[x.code].push((+x.amt).toLocaleString() + '円×' + x.n + '枚'); });
    var grant = mem ? codes.map(function (c) { return (c === MEMBER_ROW ? '' : esc(c) + '　') + by[c].join('＋'); }).join('<br>')
      : '<details><summary style="cursor:pointer">' + codes.length + '件（購入1点ごとに付与）</summary><table class="gt"><tr><th>商品コード</th><th>付与クーポン</th><th>商品名</th></tr>' + codes.map(function (c) { return '<tr><td>' + esc(c) + '</td><td>' + by[c].join('<br>') + '</td><td><span class="gn" data-c="' + esc(c) + '">' + esc(GN[c] || '') + '</span></td></tr>'; }).join('') + '</table></details>';
    var h = !SH || doneSent(CFG.title) ? sheetBox() : sheetBox() + '<table>' +
      '<tr><td style="width:90px">付与方法</td><td>' + (mem ? '会員指定' : '購入者付与（対象商品の購入会員に付与）') + '</td></tr>' +
      '<tr><td>付与対象</td><td>' + (mem ? '会員番号 <b>' + esc(CFG.only.join('、')) + '</b>' : (CFG.od1 ? '注文日 ' + ymd(CFG.od1) + ' 〜 ' + ymd(CFG.od2) + ' に対象商品を購入した会員' : '対象商品を購入した会員（注文日の指定なし）')) + '</td></tr>' +
      '<tr><td>' + (mem ? '付与内容' : '対象商品') + '</td><td>' + grant + '</td></tr>' +
      '<tr><td>有効期間</td><td>' + ymd(CFG.s) + ' 〜 ' + ymd(CFG.f) + '</td></tr>' +
      '<tr><td>利用条件</td><td>' + (CFG.min ? (+CFG.min).toLocaleString() + '円以上のご注文' : 'なし') + '</td></tr>' +
      '<tr><td>対象外商品</td><td>' + ((CFG.x || []).length ? '<details><summary style="cursor:pointer">' + CFG.x.length + '件（このクーポンが利用できない商品）</summary><table class="gt"><tr><th>商品コード</th><th>商品名</th></tr>' + CFG.x.map(function (c) { return '<tr><td>' + esc(c) + '</td><td><span class="gn" data-c="' + esc(c) + '">' + esc(GN[c] || '') + '</span></td></tr>'; }).join('') + '</table></details>' : 'なし') + '</td></tr>' +
      ((CFG.skip || []).length ? '<tr><td>付与除外</td><td><details><summary style="cursor:pointer">' + CFG.skip.length + '件（該当会員の該当商品は付与数に含めません）</summary>' + CFG.skip.map(esc).join('<br>') + '</details></td></tr>' : '') +
      '</table>'; // 画面からの会員指定（テスト用の入力欄）は v1.14 で廃止。テストは依頼シートに会員番号を記入した企画で行う
    $('.fm').innerHTML = h;
    [].slice.call(box.querySelectorAll('.fm details')).forEach(function (dt) { dt.addEventListener('toggle', function () { if (dt.open) gnFill(dt); }); });
    var reset = function () { S.res = null; $('.go').disabled = true; $('.pv').innerHTML = ''; };
    if ($('.on1')) $('.on1').onchange = function () { ONLY = this.value.trim(); reset(); };
    var pick = function (p) { CFG = plan2cfg(p); ONLY = ''; save(); reset(); form(); FOCUS = 'top'; var k = CFG.title + ALL; if (typeof M === 'object' && M && M.sel !== k && M.list.some(function (g) { return g.name === k; })) { M.sel = k; mailPick().catch(function () {}); } }; // 企画を切り替えたら、試し用の会員指定は空に戻す
    var st = $('.st'), sp = $('.sp'), sr = $('.sr');
    if (st) { var take = function (v) { if (!v.trim()) return; var r = sheetParse(v); if (r.errors.length) { $('.se').innerHTML = r.errors.slice(0, 10).map(esc).join('<br>'); return; }
        var d = new Date(); SH = { plans: r.plans, at: (d.getMonth() + 1) + '/' + d.getDate() + ' ' + d.getHours() + ':' + p2(d.getMinutes()) }; try { localStorage.setItem(SK, JSON.stringify(SH)); } catch (e) {}
        pick(firstPlan(r.plans)); mailLoad().catch(function () {}); };
      st.addEventListener('paste', function (e) { var v = e.clipboardData && e.clipboardData.getData('text/plain'); if (v) { e.preventDefault(); take(v); } }); st.addEventListener('input', function () { take(st.value); }); }
    if (sp) sp.onchange = function () { var p = sheetPlan(sp.value); if (p) pick(p); };
    if (sr) sr.onclick = function (e) { e.preventDefault(); SH = null; try { localStorage.removeItem(SK); } catch (x) {} reset(); form(); if (M.g) mailForm(); }; // 貼り付けを消したら、メールの文面も空に戻す
    if (SH && !sheetPlan(CFG.title)) return pick(firstPlan(SH.plans));
    if (SH && doneSent(CFG.title)) { var nx = firstPlan(SH.plans); if (!doneSent(nx.title)) return pick(nx); } // 選択中の企画が完了したら、残っている企画に切り替える（v1.21）
    [].slice.call(box.querySelectorAll('.cf')).forEach(function (e) { e.onchange = function () { CFG[e.dataset.k] = e.value.trim(); save(); reset(); }; });
    [].slice.call(box.querySelectorAll('.it')).forEach(function (e) { e.onchange = function () { CFG.items[+e.dataset.i][e.dataset.k] = e.value.trim(); save(); reset(); }; });
    [].slice.call(box.querySelectorAll('.fm .del')).forEach(function (e) { e.onclick = function () { CFG.items.splice(+e.dataset.i, 1); if (!CFG.items.length) CFG.items.push({ code: '', amt: '', n: '' }); save(); reset(); form(); }; });
    if ($('.add')) $('.add').onclick = function () { CFG.items.push({ code: '', amt: '', n: '' }); save(); form(); };
  }
  function validate() {
    var sp0 = sheetPlan(CFG.title); if (!SH || !sp0) throw new Error('依頼シートを貼り付け、企画を選択してください'); if (sp0.err.length) throw new Error('この企画は依頼シートに入力不備があります（上のオレンジ色の行）');
    if (!CFG.title) throw new Error('企画名が未入力です');
    if (!onlyList().length && (!CFG.od1 !== !CFG.od2)) throw new Error('注文日は、開始・終了の両方を入力するか、両方を空欄にしてください');
    if (!dt(CFG.s) || !dt(CFG.f)) throw new Error('有効期間が未入力です');
    if (dt(CFG.s) >= dt(CFG.f)) throw new Error('有効期間の終了が開始より前です');
    if (CFG.min && !(+CFG.min > 0 && /^\d+$/.test(String(CFG.min)))) throw new Error('利用条件（最低注文金額）は数字で入力してください（例：2000）');
    var items = CFG.items.filter(function (x) { return x.code || x.amt || x.n; });
    if (!items.length) throw new Error('付与内容（クーポン金額・付与枚数）が未入力です');
    items.forEach(function (x) { if (!x.code || !(+x.amt > 0) || !(+x.n > 0)) throw new Error('対象商品コード・クーポン金額・付与枚数に未入力があります（' + (x.code || '空欄の行') + '）'); });
    return items;
  }
  function build(od, items, sfx) {
    var byCode = {}; items.forEach(function (x) { (byCode[x.code] = byCode[x.code] || []).push({ amt: +x.amt, n: +x.n }); });
    var need = {}, amts = {}, guest = 0, guests = [], canN = 0, buyers = {}, bags = 0, skip = {}, hit = {}, skipN = 0;
    (CFG.skip || []).forEach(function (v) { skip[v] = 1; }); // 「配らない分」：会員番号:商品コード
    od.lines.forEach(function (l) {
      var sp = byCode[l.code]; if (!sp || !l.q) return;
      if (od.can[l.no]) { canN += l.q; return; }
      var m = od.mem[l.no]; if (m == null) return;
      if (!m || /^-?\d+$/.test(m) && +m <= 0) { guest += l.q; guests.push({ no: l.no, code: l.code, q: l.q }); return; } // ゲスト購入は、注文検索のCSVで会員番号が「-1」になる（空ではない）。会員として数えると、宛先に -1 が入り取込が止まる
      if (skip[m + ':' + l.code]) { hit[m + ':' + l.code] = 1; skipN += l.q; return; }
      bags += l.q; buyers[m] = (buyers[m] || 0) + l.q;
      sp.forEach(function (s) { amts[s.amt] = 1; var k = m + '|' + s.amt; need[k] = (need[k] || 0) + s.n * l.q; });
    });
    var noHit = Object.keys(skip).filter(function (v) { return !hit[v]; });
    if (noHit.length) throw new Error('付与除外に該当する注文がありません（' + noHit.join('、') + '）。会員番号と商品コードをご確認ください');
    var groups = [], coupons = [], head = idHead();
    Object.keys(amts).map(Number).sort(function (a, b) { return a - b; }).forEach(function (amt) {
      var mems = Object.keys(buyers).map(function (m) { return { m: m, n: need[m + '|' + amt] || 0 }; }).filter(function (x) { return x.n; });
      var max = mems.reduce(function (s, x) { return Math.max(s, x.n); }, 0), k = 1;
      while (k <= max) {
        var set = mems.filter(function (x) { return x.n >= k; }), e = k;
        while (e + 1 <= max && mems.filter(function (x) { return x.n >= e + 1; }).length === set.length) e++;
        var g = { name: CFG.title + '_' + amt + '円' + (k === e ? k : k + '-' + e), label: amt.toLocaleString() + '円クーポン（' + (k === e ? k : k + '〜' + e) + '枚目）', members: set.map(function (x) { return x.m; }), ids: [] };
        for (var i = k; i <= e; i++) { var c = { id: head + '-' + amt + (sfx || '') + '-' + i, name: CFG.title + ' ' + amt.toLocaleString() + '円クーポン（' + i + '枚目）', amt: amt, group: g.name, n: set.length }; coupons.push(c); g.ids.push(c.id); }
        groups.push(g); k = e + 1;
      }
    });
    if (groups.length) groups.push({ name: CFG.title + ALL, label: 'お知らせメールの送信対象（全員）', members: Object.keys(buyers), ids: [] }); // 券ごとのグループに送ると、2種類もらう人に2通届くため
    return { groups: groups, coupons: coupons, buyers: Object.keys(buyers).length, bags: bags, guest: guest, guests: guests, can: canN, multi: Object.keys(buyers).filter(function (m) { return buyers[m] > 1; }).length, only: od.only || null, sheetOnly: !!(od.only && CFG.only && CFG.only.length), skip: skipN };
  }
  function mine(name, title) { name = String(name || ''); return name.slice(0, title.length + 1) === title + ' ' && /^[\d,]+円クーポン（\d+枚目）$/.test(name.slice(title.length + 1)); }
  var TRIAL = 'テスト付与（会員指定）';
  var S = { res: null, gex: {}, cex: {} };
  async function refresh() {
    S.gex = {}; (await groupList(CFG.title + '_')).forEach(function (g) { S.gex[g.name] = g.count; });
    S.cex = {}; (await couponList(idHead() + '-')).forEach(function (c) { S.cex[c.id] = c; });
  }
  function gstate(g) {
    var ex = S.gex[g.name], cs = g.ids.map(function (id) { return S.cex[id]; });
    if (ex == null && cs.every(function (c) { return !c; })) return '<td>未作成</td>';
    if (ex === g.members.length && cs.every(function (c) { return c && +c.count === g.members.length; })) return '<td class="ok">作成済み</td>';
    return '<td class="wa">作成途中</td>';
  }
  function preview() {
    var r = S.res, h = r.only ? '<h4 class="wa">' + (r.sheetOnly ? '' : 'テスト付与：') + '付与対象：会員番号 ' + esc(r.only.join('、')) + '（会員指定）</h4>' : '<h4>付与対象：' + r.buyers + '名（購入 ' + r.bags + '点' + (r.multi ? '、複数購入 ' + r.multi + '名' : '') + '）</h4>' +
      (r.guest ? '<details class="wa"><summary style="cursor:pointer">ゲスト購入 ' + r.guest + '点：付与対象外（会員登録なし）</summary><table class="gt" style="font-weight:normal;color:#333"><tr><th>注文番号</th><th>商品コード</th><th>数量</th></tr>' + (r.guests || []).map(function (g) { return '<tr><td>' + esc(g.no) + '</td><td>' + esc(g.code) + '</td><td>' + esc(g.q) + '</td></tr>'; }).join('') + '</table></details>' : '') + (r.can ? '<div class="mu">キャンセル ' + r.can + '点：付与対象外</div>' : '') + (r.skip ? '<div class="wa">付与除外 ' + r.skip + '点：今回は付与しません</div>' : '');
    h += '<table><tr><th>付与するクーポン</th><th>対象人数</th><th>状態</th></tr>';
    r.groups.forEach(function (g) { h += '<tr><td>' + esc(g.label) + '</td><td>' + g.members.length + '名</td>' + gstate(g) + '</tr>'; });
    h += '</table>';
    var done = r.groups.length && r.groups.every(function (g) { return /作成済/.test(gstate(g)); });
    if (done) h += '<div class="ok" style="margin-top:6px">すべて作成済みです</div>';
    var sg = M.all.filter(function (g) { return g.name === CFG.title + ALL; })[0], st = sg ? sentText(sg.rm) : '';
    if (st) h += '<div class="ok" style="margin-top:2px">お知らせメール：送信済み（' + esc(st) + '）</div>';
    $('.pv').innerHTML = h; $('.go').disabled = done || !r.groups.length;
  }
  $('.ld').onclick = async function () {
    FOCUS = 'top'; $('.ld').disabled = true; $('.msg').innerHTML = '<span class="mu">確認中…</span>';
    try {
      var items = validate(), od = await orders(), clash = [];
      await refresh();
      var own = Object.keys(S.cex).filter(function (id) { return mine(S.cex[id].name, CFG.title); }).map(function (id) { return (id.match(/^\d{4}-\d+([a-z]?)-\d+$/) || [])[1]; }).filter(function (v) { return v != null; });
      if (own.some(function (v) { return v !== own[0]; })) throw new Error('この企画名のクーポンIDが統一されていません。クーポンイベント管理でご確認ください');
      for (var sf of (own.length ? [own[0]] : [''].concat('bcdefghijklmnopqrstuvwxyz'.split('')))) { // 同じ金額・同じ開始月の別の企画とIDが重なるときは、b・c…を付けて分ける
        S.res = build(od, items, sf);
        clash = S.res.coupons.filter(function (c) { return S.cex[c.id] && !mine(S.cex[c.id].name, CFG.title); });
        if (!clash.length) break;
      }
      if (clash.length) throw new Error('同じIDの別のクーポンが存在します（' + clash[0].id + '）。有効期間の開始月をご確認ください');
      $('.msg').innerHTML = S.res.groups.length ? '' : '<div class="wa">対象の注文がありません</div>'; preview();
    } catch (e) { S.res = null; $('.msg').innerHTML = '<div class="ng">' + esc(e.message) + '</div>'; }
    $('.ld').disabled = false;
  };
  $('.go').onclick = async function () {
    FOCUS = 'top'; var r = S.res; $('.go').disabled = true; $('.ld').disabled = true; $('.msg').innerHTML = '<span class="mu">作成中です（数分かかります）</span>';
    try {
      await refresh();
      var bad = r.groups.filter(function (g) { return S.gex[g.name] != null && S.gex[g.name] !== 0 && S.gex[g.name] !== g.members.length; });
      if (bad.length) throw new Error('同じ名前で人数の異なる会員グループがあります：' + bad.map(function (g) { return g.name; }).join('、'));
      var miss = r.groups.filter(function (g) { return S.gex[g.name] == null; });
      if (miss.length) await importCSV('tmpcustomergrp', ['会員グループ名', '備考'], miss.map(function (g) { return [g.name, 'SIS購入者クーポン ' + (r.only ? (r.sheetOnly ? '会員指定（' + r.only.join('・') + '）' : TRIAL) : (CFG.od1 ? CFG.od1 + 'から' + CFG.od2 + 'の購入会員' : '対象商品の購入会員（注文日の指定なし）')) + TERM + CFG.s + '〜' + CFG.f]; }), async function () { await refresh(); return miss.every(function (g) { return S.gex[g.name] != null; }); });
      await refresh();
      var empty = r.groups.filter(function (g) { return !S.gex[g.name]; });
      if (empty.length) { var rows = []; empty.forEach(function (g) { g.members.forEach(function (m) { rows.push([g.name, m]); }); }); await importCSV('tmpcustomergrpmember', ['会員グループ名', '会員番号'], rows, async function () { await refresh(); return empty.every(function (g) { return S.gex[g.name] === g.members.length; }); }); }
      await refresh();
      var ng = r.groups.filter(function (g) { return S.gex[g.name] !== g.members.length; });
      if (ng.length) throw new Error('会員グループの人数が一致しません：' + ng.map(function (g) { return g.name; }).join('、'));
      var sdt = dt(CFG.s), fdt = dt(CFG.f).replace(/:00$/, ':59');
      for (var c of r.coupons) { if (S.cex[c.id]) continue; log('クーポン作成 ' + c.id); await createCoupon({ id: c.id, name: c.name, amt: c.amt, group: c.group, s: sdt, f: fdt, min: CFG.min ? +CFG.min : 0, x: CFG.x || [] }); }
      await refresh(); preview();
      var cng = r.coupons.filter(function (c) { return !S.cex[c.id] || +S.cex[c.id].count !== c.n; });
      if (cng.length) throw new Error('クーポンの発行枚数が一致しません：' + cng.map(function (c) { return c.id; }).join('、'));
      var wantX = (CFG.x || []).slice().sort().join(',');
      for (var rc of r.coupons) { var rf = (await couponForm(rc.id)) || [];
        if (!rf.some(function (p) { return p[0] === 'is_coupon_return' && p[1] === '1'; })) throw new Error('クーポンは作成済みですが、「キャンセル・返品時にクーポンを戻す」が設定されていません（' + rc.id + '）。クーポンイベント管理でご確認ください');
        var gotX = rf.filter(function (p) { return /^x_goods_\d+$/.test(p[0]) && p[1].trim(); }).map(function (p) { return p[1].trim(); }).sort().join(',');
        if (gotX !== wantX) throw new Error('クーポンは作成済みですが、対象外商品が依頼シートと一致しません（' + rc.id + '）。クーポンイベント管理でご確認ください'); }
      if (CFG.min && r.coupons.length) { var ck = await couponForm(r.coupons[0].id), mv = ((ck || []).filter(function (p) { return p[0] === 'subtotal_min'; })[0] || [])[1]; if (String(mv || '').replace(/\D/g, '') !== String(+CFG.min)) throw new Error('クーポンは作成済みですが、利用条件「' + (+CFG.min).toLocaleString() + '円以上」が設定されていません（' + r.coupons[0].id + '）。クーポンイベント管理でご確認ください'); }
      $('.msg').innerHTML = '<div class="ok">クーポンを付与しました（お知らせメールは未送信です）</div>'; M.sel = CFG.title + ALL; await mailLoad();
    } catch (e) { log(e.message); $('.msg').innerHTML = '<div class="ng">処理を中止しました：' + esc(e.message) + '</div>'; await refresh().catch(function () {}); preview(); }
    $('.ld').disabled = false;
  };

  /* ---------- お知らせメール（付与とは別。送信は人が押す） ---------- */
  var MK = 'sis_buyercoupon_mail_v1', TMPL = '会員向け汎用メール(BackOffice)', EMAIL = /^[^@\s,<>]+@[^@\s,<>]+\.[^@\s,<>]+$/;
  var DEF = { sj: '【drug store’s WEBSHOP 限定福袋】お年玉クーポン付与のお知らせ', to: 'qoo.masuda@gmail.com, seki_yu@drugstores.co.jp, info@drugstores-shop.com', bd: ['いつもdrug store’s WEBをご利用いただきましてありがとうございます。', '', 'この度は、WEB限定お年玉クーポンチケット付き福袋をご注文いただき、誠にありがとうございます。', '', '福袋の特典であるお年玉クーポンを付与いたしましたので、マイページよりご確認ください。', '', '【クーポンご利用期間】', '{使える期間}', '', '【クーポンのご利用方法】', '下記ご利用ガイドの「クーポン及びクーポンコードについて」をご確認ください。', 'https://www.drugstores-shop.com/shop/pages/guide.aspx#guide_14', '', 'この度は福袋をご注文いただき、本当にありがとうございました！！', '2027年もお年玉クーポンを使って、drug store’s WEBでのお買い物をお楽しみいただければ幸いです♪', '', '今後ともdrug store’s WEBをよろしくお願いいたします。'].join('\n') };
  var M = { list: [], all: [], sel: '', cps: [], g: null, busy: false }, MC; try { MC = JSON.parse(localStorage.getItem(MK)) || {}; } catch (e) { MC = {}; }
  function msave() { try { localStorage.setItem(MK, JSON.stringify(MC)); } catch (e) {} }
  function cur() { var p = sheetPlan(M.sel.slice(0, M.sel.length - ALL.length)); return { sj: p ? p.sj : '', bd: p ? p.bd : '' }; } // 件名と本文は、いま貼り付けてある依頼シートからだけ。貼っていない・その企画がシートに無いときは空（古い文面や別の企画の文面を誤って送らないため）
  function jday(s) { var n = dnum(s), d = new Date(n * 864e5); return isNaN(n) ? '' : d.getUTCFullYear() + '年' + (d.getUTCMonth() + 1) + '月' + d.getUTCDate() + '日(' + '日月火水木金土'[d.getUTCDay()] + ')'; }
  function hm(s) { return (String(s).match(/(\d{1,2}:\d{2})/) || [])[1] || ''; }
  function termText(rm) { // グループの備考に残した使える期間 → 2027年1月1日(金)〜2027年6月30日(水)
    var m = String(rm || '').match(/(?:使える期間|有効期間)：([^〜～｜]+)[〜～]([^｜]+)/); if (!m) return '';
    var a = hm(m[1]), b = hm(m[2]);
    var A = jday(m[1]), B = jday(m[2]); if (A.split('年')[0] === B.split('年')[0]) B = B.replace(/^\d+年/, '');
    return A + (a && !/^0?0:00$/.test(a) ? ' ' + a : '') + '〜' + B + (b && b !== '23:59' ? ' ' + b : '');
  }
  function sentText(rm) { return (String(rm || '').match(/お知らせメール送信：([^｜]+)/) || [])[1] || ''; }
  async function gdetail(g) { var u = 'customergroup/' + g.href.replace(/^.*customergroup\//, ''), d = await doc(u), e = d.querySelector('[name=remarks]'); return { u: u, d: d, rm: e ? e.value : '' }; }
  async function remark(g, want) {
    var x = await gdetail(g), f = x.d.forms[0], fd = fdOf(f); fd.set('remarks', want(x.rm)); fd.set('cmdUpdate', f.querySelector('[name=cmdUpdate]').value);
    await (await fetch(BO + '/' + x.u, { method: 'POST', body: fd, credentials: 'include' })).text();
    if ((await gdetail(g)).rm !== want(x.rm)) throw new Error('会員グループの備考に記録できません');
  }
  async function mailLoad() {
    var all = (await groupList(ALL)).filter(function (g) { return g.name.slice(-ALL.length) === ALL; });
    var rms = await Promise.all(all.map(function (g) { return gdetail(g).then(function (x) { return x.rm; }); })); all.forEach(function (g, i) { g.rm = rms[i]; });
    M.all = all; M.list = all.filter(function (g) { return !sentText(g.rm) || g.rm.indexOf(TRIAL) >= 0; }); // 送信済みの企画は一覧に出さない（v1.20）。テスト付与は取り消せるよう残す
    if (SH && $('.ld') && !$('.ld').disabled) form(); // 完了した企画を「企画」の一覧から外す（v1.21）。確認・作成の途中は触らない
    if (!M.list.some(function (g) { return g.name === M.sel; })) M.sel = (M.list[0] || {}).name || '';
    await mailPick();
  }
  async function mailPick() {
    var g = M.list.filter(function (x) { return x.name === M.sel; })[0]; M.g = null; M.cps = [];
    if (g) { var t = g.name.slice(0, -ALL.length), x = await gdetail(g); M.g = { g: g, title: t, rm: x.rm }; M.cps = (await allCoupons()).filter(function (c) { return mine(c.name, t); }); }
    mailForm();
  }
  async function allCoupons() {
    var d = await doc('coupon/event_list.aspx?cmdSearch=1&pagesize=1000');
    return [].slice.call(d.querySelectorAll('tr')).map(function (tr) { return [].slice.call(tr.cells).map(function (c) { return c.textContent.trim().replace(/\s+/g, ' '); }); })
      .filter(function (c) { return c.length > 5 && c[1]; }).map(function (c) { return { id: c[1], name: c[2], count: +c[5] || 0 }; });
  }
  function mailForm() {
    if (!M.list.length) { $('.ml').innerHTML = '<h4>お知らせメール</h4><div class="mu">' + (M.all.length ? '未送信のお知らせメールはありません' : 'クーポンの付与後に、ここから送信できます') + '</div>'; return; }
    var x = M.g, sent = sentText(x.rm), n = M.cps.reduce(function (a, c) { return a + c.count; }, 0), c = cur();
    var st = sent ? '<span class="ok">送信済み（' + esc(sent) + '）</span>' : '<span class="wa">未送信</span>';
    var tm = termText(x.rm), fill = function (v) { return tm ? String(v || '').replace(/\{(?:使える期間|有効期間)\}/g, tm) : String(v || ''); }, ro = tm ? ' readonly' : ''; // 文面は依頼シートのもの。期間を入れた、実際に送る形で見せる
    $('.ml').innerHTML = '<h4>お知らせメール</h4><table>' +
      '<tr><td>送信対象</td><td><select class="ms">' + M.list.map(function (g) { return '<option' + (g.name === M.sel ? ' selected' : '') + ' value="' + esc(g.name) + '">' + esc(g.name.slice(0, -ALL.length)) + '（' + g.count + '名）</option>'; }).join('') + '</select><div>' + st + '　<span class="mu">クーポン ' + M.cps.length + '種・' + n + '枚</span></div></td></tr>' +
      '<tr><td>件名</td><td><input class="mj" style="width:100%"' + ro + ' value="' + esc(fill(c.sj)) + '"></td></tr>' +
      '<tr><td>本文</td><td><details><summary style="cursor:pointer">本文を表示</summary><textarea class="mb" rows="12"' + ro + '>' + esc(fill(c.bd)) + '</textarea></details></td></tr>' +
      '<tr><td>テスト送信先</td><td><input class="mt" style="width:100%" value="' + esc(MC.to || DEF.to) + '"></td></tr></table>' +
      '<div class="mm">' + (c.sj && c.bd ? '' : '<div class="wa">' + (SH && sheetPlan(x.title) ? 'この企画は依頼シートにメール件名・本文がないため、送信できません' : '依頼シートを貼り付けると、件名と本文が入力されます') + '</div>') + '</div><button class="mo stp"' + (sent || !M.cps.length || !c.sj || !c.bd ? ' disabled' : '') + '>③ 送信画面を開く</button>' +
      (sent && x.rm.indexOf(TRIAL) < 0 ? '' : '<button class="un">' + (x.rm.indexOf(TRIAL) < 0 ? '付与を取り消す' : 'テスト付与を取り消す') + '</button>');
    $('.ms').onchange = async function () { FOCUS = 'mail'; M.sel = this.value; await mailPick().catch(function (e) { $('.mm').innerHTML = '<div class="ng">' + esc(e.message) + '</div>'; }); };
    $('.mt').oninput = function () { MC.to = this.value; msave(); };
    $('.mo').onclick = mailOpen; if ($('.un')) $('.un').onclick = undo;
  }
  // メルカートのメールは「〜」「−」などの一部の文字を受け付けない（2026-12-27 本番で確認）。使える同じ形の文字に直し、直せない文字は送信画面を開く前に知らせる
  function okText(v) { return v.replace(/\u301c/g, '\uff5e').replace(/\u2212/g, '\uff0d').replace(/\u2014/g, '\u2015').replace(/\u2016/g, '\u2225').replace(/\u00a0/g, ' '); }
  function badChars(v) { var o = []; for (var c of v) { if (o.indexOf(c) >= 0) continue; try { sjis(c); } catch (e) { o.push(c); } } return o; }
  function mmsg(t, c) { var e = $('.mm'); if (e) e.innerHTML = '<div class="' + (c || 'mu') + '">' + esc(t) + '</div>'; }
  function mark(d, el) { if (!el) return; el.style.outline = '3px solid #fd7e14'; el.style.outlineOffset = '2px'; try { el.scrollIntoView({ block: 'center' }); } catch (e) {} }
  async function mailOpen() {
    var x = M.g, to = $('.mt').value.split(/[,、\s]+/).filter(function (v) { return v; }), sj = $('.mj').value.trim(), bd = $('.mb').value, tm = termText(x.rm);
    if (!to.length || to.some(function (v) { return !EMAIL.test(v); })) return mmsg('テスト送信先のメールアドレスを確認してください', 'ng');
    if (!sj || !bd.trim()) return mmsg('依頼シートを貼り付けてください（件名と本文は依頼シートから入力されます）', 'ng');
    if (/\{(?:使える期間|有効期間)\}/.test(sj + bd) && !tm) return mmsg('有効期間の記録がない会員グループです。本文の {有効期間} を実際の日付に書き換えてください', 'ng');
    sj = sj.replace(/\{(?:使える期間|有効期間)\}/g, tm); bd = bd.replace(/\{(?:使える期間|有効期間)\}/g, tm);
    sj = okText(sj); bd = okText(bd); var bad = badChars(sj + bd); if (bad.length) return mmsg('メールで使用できない文字があります：' + bad.join(' ') + '　件名・本文から削除してください', 'ng');
    var w = window.open('about:blank', '_blank'); if (!w) return mmsg('タブを開けません。アドレスバー右のポップアップ設定を「常に許可」にして、もう一度押してください', 'ng');
    $('.mo').disabled = true; if ($('.un')) $('.un').disabled = true;
    try {
      mmsg('準備中です…'); var now = await gdetail(x.g); if (sentText(now.rm)) throw new Error('このメールは送信済みです（' + sentText(now.rm) + '）');
      await mailPrep(w, x.g, sj, bd, to); mmsg('送信画面を開きました。オレンジ枠の「テスト送信する」から進めてください（まだ送信していません）', 'ok'); watch(w, x.g);
    } catch (e) { try { if (w.location.href === 'about:blank') w.close(); } catch (z) {} mmsg('処理を中止しました：' + e.message, 'ng'); $('.mo').disabled = false; if ($('.un')) $('.un').disabled = false; }
  }
  async function mailPrep(w, g, sj, bd, to) {
    var wait = async function (ok) { for (var k = 0; k < 120; k++) { await sleep(500); try { if (w.closed) throw new Error('タブが閉じられました'); var d = w.document; if (d.readyState === 'complete' && ok(d, w.location.pathname)) return d; } catch (e) { if (/閉じ/.test(e.message)) throw e; } } throw new Error('送信画面が進みません（ログインが切れている可能性があります）'); };
    var num = function (d) { return +(((d.body.innerText.match(/([\d,]+)\s*件/) || [])[1] || '0').replace(/,/g, '')); };
    w.location.href = BO + '/customer/search.aspx?cgname=' + encodeURIComponent(g.name) + '&disp.divcgname=open&max=30000';
    var d = await wait(function (d, p) { return /customer\/search/.test(p) && typeof w.doCmdMail === 'function'; });
    if (num(d) !== g.count) throw new Error('送信対象が' + num(d) + '名です（正しくは' + g.count + '名）');
    w.setTimeout(function () { w.doCmdMail(); }, 50);
    d = await wait(function (d, p) { return /cust_maillist/.test(p) && d.querySelector('select[name=mailtmpl]'); });
    var sel = d.querySelector('select[name=mailtmpl]'), o = [].slice.call(sel.options).filter(function (o) { return o.textContent.trim() === TMPL; })[0];
    if (!o) throw new Error('メールテンプレート「' + TMPL + '」が見つかりません');
    sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true }));
    w.setTimeout(function () { d.querySelector('[name=submitButton]').click(); }, 50);
    d = await wait(function (d) { var b = d.querySelector('[name=button]'); return b && /送信先を確定/.test(b.value); });
    var n = num(d); // メールアドレスのない人はBOが自動で外す
    if (!n || n > g.count) throw new Error('送信先が' + n + '名です（正しくは' + g.count + '名以下）');
    w.setTimeout(function () { d.querySelector('[name=button]').click(); }, 50);
    d = await wait(function (d) { var b = d.querySelector('[name=button]'); return b && /テスト送信/.test(b.value) && d.querySelector('[name=subject_text]'); });
    var f = d.querySelector('[name=button]').form, set = function (k, v) { var e = f.elements[k]; if (!e) throw new Error('送信画面に「' + k + '」の欄がありません'); e.value = v; e.dispatchEvent(new Event('change', { bubbles: true })); };
    var pick = function (k, v) { var e = f.elements[k]; if (w.jQuery) w.jQuery(e).val(v).trigger('change'); else set(k, v); };
    set('adminmail', to.join(',')); set('subject_text', sj);
    pick('body_select1', 'customername'); ['2', '3', '4', '5'].forEach(function (i) { pick('body_select' + i, ''); });
    await sleep(1500); // 定型文の差し替えを待ってから本文を入れる
    ['3', '4', '5'].forEach(function (i) { f.elements['body_text' + i].value = ''; });
    f.elements.body_text2.readOnly = false; set('body_text2', '\n' + bd + '\n');
    if (f.elements.subject_text.value !== sj || f.elements.body_text2.value.replace(/\r/g, '').trim() !== bd.trim()) throw new Error('件名または本文を入力できませんでした');
    if (n < g.count) { var e = d.createElement('div'); e.style.cssText = 'color:#e8590c;font-weight:bold'; e.textContent = 'メールアドレス未登録の' + (g.count - n) + '名には送信されません'; f.insertBefore(e, f.firstChild); }
    var bcc = ['mailbcc', 'mailbcc_mobile'].map(function (k) { return f.elements[k] ? String(f.elements[k].value || '').trim() : ''; }).filter(function (v) { return v; });
    if (bcc.length) { var w2 = d.createElement('div'); w2.style.cssText = 'color:#c92a2a;font-weight:bold'; w2.textContent = 'Bccに ' + bcc.join('、') + ' が設定されています。送信しない場合は削除してください'; f.insertBefore(w2, f.firstChild); }
    mark(d, d.querySelector('[name=button]'));
  }
  async function watch(w, g) { // テスト送信のあとの「本番送信する」に枠を付け、押されて次の画面に進んだら備考に記録する
    var saw = false;
    for (var k = 0; k < 3600; k++) { await sleep(1000);
      try { if (w.closed) break; var d = w.document; if (d.readyState !== 'complete' || !d.body) continue;
        var bs = [].slice.call(d.querySelectorAll('input[type=submit],input[type=button],button')).map(function (b) { return { b: b, t: (b.value || b.textContent || '').trim() }; });
        var bulk = bs.filter(function (x) { return /本番送信|一括送信|ユーザ.*送信/.test(x.t); })[0];
        if (bulk) { if (!bulk.b.style.outline) mark(d, bulk.b); saw = true; continue; }
        if (saw && /cust_maillist/.test(w.location.pathname) && !bs.some(function (x) { return /テスト送信|送信先を確定|メールリストで確定/.test(x.t); }) && !/エラー|失敗/.test(d.body.innerText)) {
          var t = new Date(Date.now() + 9 * 36e5), s = t.getUTCFullYear() + '/' + pad(t.getUTCMonth() + 1) + '/' + pad(t.getUTCDate()) + ' ' + pad(t.getUTCHours()) + ':' + pad(t.getUTCMinutes());
          await remark(g, function (r) { return r.replace(/｜お知らせメール送信：[^｜]*/, '') + SENT + s; }); await mailLoad(); if (S.res) preview(); $('.msg').innerHTML = '<div class="ok">「' + esc(g.name.slice(0, -ALL.length)) + '」のお知らせメールを送信しました（' + esc(s) + '）</div>'; return;
        } } catch (e) { log('送信の見張り ' + e.message); } }
    if ($('.mo')) { $('.mo').disabled = false; if ($('.un')) $('.un').disabled = false; mmsg('送信画面が閉じられました。未送信の場合は、もう一度開けます。送信済みの場合は「一括メール発行履歴」でご確認ください', 'wa'); }
  }
  var armed = '';
  async function undo() { // メールを送る前だけ。この企画のクーポンと会員グループを消す
    var x = M.g, b = $('.un'); if (armed !== x.title) { armed = x.title; b.textContent = 'もう一度押すと「' + x.title + '」のクーポン' + M.cps.length + '種を削除します'; b.style.cssText = 'background:#c92a2a;color:#fff'; return; }
    armed = ''; b.disabled = true; $('.mo').disabled = true; $('.go').disabled = true; $('.ld').disabled = true;
    try {
      var rm0 = (await gdetail(x.g)).rm; if (sentText(rm0) && rm0.indexOf(TRIAL) < 0) throw new Error('お知らせメールを送信済みです');
      var n = 0, k = 0; mmsg('取り消し中です…');
      for (var c of M.cps) { var u = 'coupon/event_detail.aspx?mode=update&coupon_type=1&coupon_event=' + encodeURIComponent(c.id), d = await doc(u), f = d.forms[0], fd = fdOf(f);
        if (new FormData(f).get('coupon_event') !== c.id || !mine(fd.get('name'), x.title)) throw new Error('クーポン ' + c.id + ' の内容が一致しません');
        fd.set('cmdDelete', f.querySelector('[name=cmdDelete]').value); await (await fetch(BO + '/' + u, { method: 'POST', body: fd, credentials: 'include' })).text(); n++; mmsg('取り消し中です… クーポン ' + n + '/' + M.cps.length); }
      var left = (await allCoupons()).filter(function (c) { return mine(c.name, x.title); }); if (left.length) throw new Error('削除できないクーポンが残っています：' + left.map(function (c) { return c.id; }).join('、'));
      for (var g of (await groupList(x.title + '_')).filter(function (g) { return g.name.indexOf(x.title + '_') === 0 && /^(\d+円\d+(-\d+)?|全員)$/.test(g.name.slice(x.title.length + 1)); })) {
        var y = await gdetail(g), f2 = y.d.forms[0], fd2 = fdOf(f2); fd2.set('cmdDelete', f2.querySelector('[name=cmdDelete]').value); await (await fetch(BO + '/' + y.u, { method: 'POST', body: fd2, credentials: 'include' })).text(); k++; }
      S.res = null; $('.pv').innerHTML = ''; $('.msg').innerHTML = ''; await mailLoad(); $('.msg').innerHTML = '<div class="ok">「' + esc(x.title) + '」を取り消しました（クーポン' + n + '種・会員グループ' + k + '個）</div>';
    } catch (e) { mmsg('取り消しを途中で中止しました：' + e.message, 'ng'); }
    $('.ld').disabled = false;
  }
  form();
  mailLoad().catch(function (e) { $('.ml').innerHTML = '<div class="ng">' + esc(e.message) + '</div>'; });
})();

/*!
 * セッション維持（keeper）— シーズプランニング様承認済み（メルカート経由）。本番用にも公開（2026-11-01）
 * メルカートBackOfficeを「枠（シェル）」に入れ、中の画面遷移をまたいで
 * 延長確認モーダルの「継続」ボタンを自動で押し続ける。OFFを押すかタブを閉じるまで有効。
 * ON中にもう一度メニューから選ぶ／右下の緑の表示を押す＝OFF。
 * 枠の中で開いたメニュー（sis.js）からの他ツールは、枠の中の画面に対して動く。
 * ON中は1時間ごとに、全商品の在庫数を店舗画面用のファイル（/js/usr/sis_stock.js）へ書き出す（在庫わずかバッジ用・#SP-4）。
 */
(() => {
  const VERSION = '2.2.0';
  const BTN = '#login_expiration_extension_continue_button';
  const STOP = /\/(logout|default|login)\.aspx/i;
  const COOLDOWN_MS = 10000;
  const EXTEND_EVERY_MS = 120000; // 警告（期限1分前）が出る前に、2分ごとに先回りで延長する

  if (window.top !== window) { try { window.top.__boKeeper && window.top.__boKeeper.off(); } catch (e) {} return; }
  if (window.__boKeeper) { window.__boKeeper.off(); return; }
  if (!/mercart-(bo|stg)\.net$/.test(location.hostname)) { alert('BackOfficeの画面で押してください'); return; }
  if (STOP.test(location.pathname)) { alert('ログイン後の画面で押してください'); return; }

  // 1) 今のページ自身のログアウトタイマーを止める（枠の外側が勝手にlogoutへ飛ばないように）
  const maxId = setTimeout(() => {}, 0);
  for (let i = 0; i <= maxId; i++) { clearTimeout(i); clearInterval(i); }

  // 2) ページを「全画面の枠＋同じURLのiframe」に置き換える
  const startUrl = location.href;
  const title = document.title;
  document.documentElement.innerHTML =
    '<head><meta charset="utf-8"><title></title></head><body style="margin:0;overflow:hidden"></body>';
  document.title = title;
  const frame = document.createElement('iframe');
  frame.src = startUrl;
  frame.style.cssText = 'position:fixed;inset:0;width:100vw;height:100vh;border:0';
  document.body.appendChild(frame);

  const pill = document.createElement('div');
  pill.style.cssText = 'position:fixed;right:12px;bottom:12px;z-index:2147483647;background:#fff;' +
    'color:#0a7a3d;border:1px solid #0a7a3d;border-radius:999px;padding:5px 12px;' +
    'font:12px/1.4 -apple-system,"Hiragino Sans",sans-serif;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,.08)';
  pill.title = 'クリックでOFF（元の画面に戻ります）';
  document.body.appendChild(pill);

  let clicks = 0, lastClick = Date.now(), lastAt = '—', timer = null;
  let snapAt = '';
  const render = () => { pill.textContent = `延長ON（OFFにするまで）｜延長${clicks}回・最後 ${lastAt}` + (snapAt ? `｜在庫 ${snapAt}` : ''); };

  // 3) 枠の中（入れ子フレーム含む）から継続ボタンを探して押す
  const docs = (win, out = []) => {
    try { out.push(win.document); for (let i = 0; i < win.frames.length; i++) docs(win.frames[i], out); } catch (e) {}
    return out;
  };
  const visible = (el) => !!(el && (el.offsetWidth || el.offsetHeight || el.getClientRects().length));
  const tick = () => {
    let inner;
    try { inner = frame.contentWindow.location; } catch (e) { return; }
    if (STOP.test(inner.pathname)) { off('ログアウトを検知したので停止しました'); return; }
    if (Date.now() - lastClick < COOLDOWN_MS) return;
    const due = Date.now() - lastClick >= EXTEND_EVERY_MS; // 先回り延長の時刻か
    for (const d of docs(frame.contentWindow)) {
      const el = d.querySelector(BTN);
      // 警告が出ていれば即、出ていなくても2分ごとに、公式の「続けて使用する」を押す（隠れていても延長リクエストが飛ぶ）
      if (el && (visible(el) || due)) {
        el.click(); clicks++; lastClick = Date.now(); lastAt = new Date().toLocaleTimeString();
        console.log('[BO Session Keeper] 継続ボタンを押しました', lastAt); render(); break;
      }
    }
  };

  // 3b) タブが裏にあるとタイマーが間引かれるため、ポーリングだけに頼らず
  //     モーダル表示（DOMの変化）そのものを検知して即押す
  const watched = new WeakSet();
  const watch = () => {
    for (const d of docs(frame.contentWindow)) {
      if (!d || !d.documentElement || watched.has(d)) continue;
      watched.add(d);
      // 念のため：ON中は「まもなくログアウト」のデスクトップ通知を出さない
      try {
        const N = function () { return { close() {}, addEventListener() {} }; };
        N.permission = 'denied'; N.requestPermission = () => Promise.resolve('denied');
        d.defaultView.Notification = N;
      } catch (e) {}
      new MutationObserver(tick).observe(d.documentElement, {
        childList: true, subtree: true, attributes: true, attributeFilter: ['style', 'class', 'open']
      });
    }
  };

  // 4) 中で画面遷移したら、アドレスバーとタブ名を中に合わせる（リロードしても同じ画面に戻れる）
  frame.addEventListener('load', () => {
    try {
      const w = frame.contentWindow;
      if (w.location.href !== location.href) history.replaceState(null, '', w.location.href);
      document.title = '⏱ ' + w.document.title;
      // target=_top のリンクで枠の外に出ないよう、枠の中に留める
      w.document.querySelectorAll('a[target="_top"],form[target="_top"]').forEach((a) => a.removeAttribute('target'));
    } catch (e) {}
    watch();
    tick();
  });

  const off = (msg) => {
    clearInterval(timer);
    window.__boKeeper = null;
    let url = startUrl;
    try { url = frame.contentWindow.location.href; } catch (e) {}
    if (msg) alert('BO Session Keeper: ' + msg);
    location.href = url; // 枠をやめて普通の画面に戻す
  };

  // 5) 在庫数を店舗画面へ書き出す（1時間に1回。何人・何タブでONでも、localStorageで1時間に1回にそろえる）
  const BO = location.pathname.match(/^\/[a-z]+/)[0], SNAP_KEY = 'sisStockSnapAt', SNAP_EVERY = 3600e3;
  const parseCSV = (t) => { const rows = []; let row = [], f = '', q = false;
    for (let i = 0; i < t.length; i++) { const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { f += '"'; i++; } else q = false; } else f += c; }
      else if (c === '"') q = true; else if (c === ',') { row.push(f); f = ''; }
      else if (c === '\n') { row.push(f.replace(/\r$/, '')); rows.push(row); row = []; f = ''; } else f += c; }
    if (f || row.length) { row.push(f); rows.push(row); } return rows; };
  const upload = (dir, name, text) => new Promise((ok, ng) => { // BOの［ファイル管理］を裏で開いて置く（KPI取得と同じ方法）
    const fr = document.createElement('iframe'); fr.style.cssText = 'position:fixed;left:-10000px;top:0;width:1200px;height:800px';
    fr.src = BO + '/file_explorer/file_explorer.aspx#/files/' + dir;
    const end = (e) => { fr.remove(); e ? ng(e) : ok(); };
    fr.onload = () => { const w = fr.contentWindow, d = fr.contentDocument; let n = 0;
      const iv = setInterval(() => { const inp = d && d.querySelector('input#userFile');
        if (!inp) { if (++n > 80) { clearInterval(iv); end(new Error('ファイル管理が開けない')); } return; }
        clearInterval(iv); w.confirm = () => true;
        const dt = new w.DataTransfer(); dt.items.add(new w.File([text], name, { type: 'application/javascript' }));
        inp.files = dt.files; inp.dispatchEvent(new w.Event('change', { bubbles: true }));
        const bytes = String(new TextEncoder().encode(text).length); let m = 0;
        const iv2 = setInterval(() => { const tx = d.body.innerText.replace(/\s+/g, ' '), i = tx.lastIndexOf(name + ' ');
          if (i >= 0 && tx.slice(i, i + name.length + 40).indexOf(' ' + bytes) >= 0) { clearInterval(iv2); setTimeout(() => end(), 500); }
          else if (++m > 40) { clearInterval(iv2); end(new Error('置けたか確認できない')); } }, 500); }, 250); };
    document.body.appendChild(fr); });
  const snap = async (force) => {
    try {
      const last = +localStorage.getItem(SNAP_KEY) || 0;
      if (!force && Date.now() - last < SNAP_EVERY) return;
      localStorage.setItem(SNAP_KEY, String(Date.now()));
      const fd = new URLSearchParams([['view.goods', '1'], ['view.qty', '1'], ['mode', 'CSV'], ['max', '200000']]);
      const r = await fetch(BO + '/goods/search.aspx', { method: 'POST', body: fd, credentials: 'include', cache: 'no-store' });
      if (/html/.test(r.headers.get('content-type') || '')) throw new Error('商品検索のCSVが取れない');
      const a = parseCSV(new TextDecoder('shift_jis').decode(await r.arrayBuffer())), h = a[0] || [], gi = h.indexOf('商品コード'), qi = h.indexOf('在庫数');
      if (gi < 0 || qi < 0) throw new Error('商品コード・在庫数の列がない');
      const stock = {}; a.slice(1).forEach((c) => { const q = parseInt(c[qi], 10); if (c[gi] && q >= 1) stock[c[gi].trim()] = q; });
      const d = new Date(), p = (n) => ('0' + n).slice(-2), at = d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
      await upload('js/usr/', 'sis_stock.js', '/* SIS 在庫わずかバッジ用の在庫数（セッション維持ON中に1時間ごと自動で作成。手で直さない） */window.SIS_STOCK=' + JSON.stringify({ at: at, stock: stock }) + ';');
      snapAt = at.slice(11); render(); console.log('[BO Session Keeper] 在庫数を書き出しました', at, Object.keys(stock).length + '件');
    } catch (e) { localStorage.setItem(SNAP_KEY, String(Date.now() - SNAP_EVERY + 600e3)); console.warn('[BO Session Keeper] 在庫数の書き出しに失敗（10分後に再試行）', e); }
  };
  setTimeout(() => snap(false), 5000);
  setInterval(() => snap(false), 300000);

  window.__boKeeper = { off: () => off(), snap: () => snap(true), version: VERSION, frame, stats: () => ({ clicks, lastAt }) };
  pill.addEventListener('click', () => off());
  timer = setInterval(() => { watch(); tick(); }, 2000);
  render();
  console.log('[BO Session Keeper] ON', VERSION);
})();

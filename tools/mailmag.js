(function(){
var W=window,D=document,ROOT=location.origin+'/'+location.pathname.split('/')[1]+'/';
var lk=[].slice.call(D.querySelectorAll('a[href*="reservation.aspx"]')).filter(function(a){return /mail/i.test(a.href);})[0];
var URL1=lk?lk.href.split('?')[0]:ROOT+'mailnews/reservation.aspx';
function el(t,css,txt){var e=D.createElement(t);if(css)e.style.cssText=css;if(txt)e.textContent=txt;return e;}
var old=D.getElementById('dsOne');if(old)old.remove();
var box=el('div','position:fixed;inset:0;z-index:2147483000;background:#fff;display:flex;flex-direction:column');box.id='dsOne';
var bar=el('div','display:flex;gap:12px;align-items:center;padding:8px 12px;font:14px/1.5 sans-serif;color:#fff;background:#344054');
var st=el('div','flex:1');var x=el('button','padding:4px 12px','閉じる');x.onclick=function(){box.remove();};
bar.appendChild(st);bar.appendChild(x);box.appendChild(bar);D.body.appendChild(box);
function say2(a,b,kind){st.textContent='';var x=D.createElement('div');x.style.cssText='font-size:16px;font-weight:bold';x.textContent=a;st.appendChild(x);if(b){var y=D.createElement('div');y.style.cssText='font-size:13px;opacity:.9';y.textContent=b;st.appendChild(y);}bar.style.background=kind=='ng'?'#b42318':kind=='ok'?'#1a7f37':'#344054';}
function say(t,kind){st.textContent=t;bar.style.background=kind=='ng'?'#b42318':kind=='ok'?'#1a7f37':'#344054';}
function parse(t){t=(t||'').trim();if(t.charAt(0)=='"'&&t.charAt(t.length-1)=='"'){t=t.slice(1,-1).replace(/""/g,'"');}
 var d=JSON.parse(t);if(!d||d.v!==1||!d.html||!d.subject||!d.name||!d.date||!d.time)throw new Error('シートの「BO入力データ」ではありません');return d;}
function ask(){var p=el('div','margin:40px auto;width:560px;max-width:92vw;font:14px sans-serif');
 p.appendChild(el('b',null,'メルマガ依頼シートの「BO入力データ」セルをコピーしてから、ここに貼り付け'));
 var ta=el('textarea','display:block;width:100%;height:160px;margin:10px 0;font:12px monospace');var go=el('button','padding:8px 18px','流し込む');
 p.appendChild(ta);p.appendChild(go);box.appendChild(p);ta.focus();
 go.onclick=function(){var d;try{d=parse(ta.value);}catch(e){say2('⛔ 失敗[v2.5]：'+e.message,'この後の流れ：［閉じる］→ もう一度ブックマークを押す。送信・登録はされていません','ng');return;}p.remove();names(d).then(run,function(e){say2('⛔ 失敗[v2.5]：'+e.message,'この後の流れ：画面の赤字を直して手で続ける、または［閉じる］→ もう一度ブックマークを押す。送信・登録はされていません','ng');});};}
function csv(t){var R=[],r=[],f='',q=false;for(var i=0;i<t.length;i++){var c=t[i];if(q){if(c=='"'){if(t[i+1]=='"'){f+='"';i++;}else q=false;}else f+=c;}else if(c=='"')q=true;else if(c==','){r.push(f);f='';}else if(c=='\n'){r.push(f.replace(/\r$/,''));R.push(r);r=[];f='';}else f+=c;}if(f||r.length){r.push(f.replace(/\r$/,''));R.push(r);}return R;}
function esc(s){return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');}
// 公開前の商品（シートが商品名を取れなかったもの）は <span data-bo-name="商品コード"></span> で来る。BOの商品データから商品名を入れる
async function names(d){
 var re=/<span data-bo-name="([^"]+)"><\/span>/g,m,cs=[];while((m=re.exec(d.html)))if(cs.indexOf(m[1])<0)cs.push(m[1]);
 if(!cs.length)return d;
 say('公開前の商品 '+cs.length+'件の商品名をBOから読んでいます（20〜30秒）…');
 var G=new URLSearchParams([['table','tmpgoods'],['format','CSV'],['header','1'],['export.x','実行']]);
 var q=csv(new TextDecoder('shift_jis').decode(await (await fetch(ROOT+'import/exp_goods.aspx',{method:'POST',body:G,credentials:'include'})).arrayBuffer()));
 var h=q[0]||[],ic=h.indexOf('商品コード'),iname=h.indexOf('商品名'),iimg=h.indexOf('S画像ファイル');
 if(ic<0||iname<0||iimg<0)throw new Error('BOの商品データを読めません（ログイン切れの可能性）');
 var nm={},im={};for(var i=1;i<q.length;i++){var k=(q[i][ic]||'').trim();if(k&&!nm[k]){nm[k]=(q[i][iname]||'').trim();im[k]=(q[i][iimg]||'').trim();}}
 var miss=cs.filter(function(c){return !nm[c];});
 if(miss.length)throw new Error('PICK UPの商品コードがBOにありません：'+miss.join('、')+'（依頼シートのコードを確認）');
 // 公開前の商品は、シートがカラー別の画像を取れず「-sa」で代用している。BOの「S画像ファイル」（そのカラーの画像）に差し替える
 var blk=d.html.split('<td width="33.33%"');
 for(var b=1;b<blk.length;b++){var mm=blk[b].match(/data-bo-name="([^"]+)"/);if(mm&&im[mm[1]])blk[b]=blk[b].replace(/(\/img\/goods\/s\/)[^"]+/i,'$1'+im[mm[1]]);}
 d.html=blk.join('<td width="33.33%"');
 cs.forEach(function(c){
  d.html=d.html.split('<span data-bo-name="'+c+'"></span>').join(esc(nm[c]));
  var rx=new RegExp('・[^\\n]*(\\n  [^\\n]*/g'+c.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'/)','g');
  d.text=d.text.replace(rx,function(a,u){return '・'+nm[c]+u;});});
 return d;}
function run(d){
 say('予約配信の画面を開いています…');
 var f=el('iframe','flex:1;border:0;width:100%');box.appendChild(f);var stage=0,tries=0,filled=false;
 f.onload=function(){var g;try{g=f.contentDocument;if(!g||!g.body)throw 0;}catch(e){say('BOの画面を読み込めません（ログイン切れの可能性）。ログインし直して、もう一度押してください。','ng');return;}
  var q=function(s){return g.querySelector(s);};
  try{
   if(q('#mail_body')){
    if(filled&&q('#mail_body').value){say2('🧪 テスト配信後の画面です（まだ登録はされていません）','この後の流れ：①届いたテストメールを確認 → ②［次へ］→ 確認画面で［登録する］ ｜ 手で直した箇所はそのまま残しています');return;}
    step2(g,q,d);filled=true;return;}
   if(filled){after(g,d);return;}
   if(q('input[name=delivery_name]')){
    if(stage>0&&++tries>2)throw new Error('基本設定から先に進めません。画面の赤字エラーを確認してください');
    stage=1;step1(g,q,d);return;}
   if(q('input[type=password]'))throw new Error('ログイン画面です。BOにログインしてから押してください');
   if(stage==0){stage=-1;f.src=URL1;return;}
   throw new Error('予約配信の画面を開けませんでした（'+g.title+'）。BOのトップ画面で押し直してください');
  }catch(e){say2('⛔ 失敗[v2.5]：'+e.message,'この後の流れ：画面の赤字を直して手で続ける、または［閉じる］→ もう一度ブックマークを押す。送信・登録はされていません','ng');}};
 f.src=URL1;}
function after(g,d){
 var tx=(g.body.innerText||'').replace(/\s+/g,'');
 var rb0=[].slice.call(g.querySelectorAll('input[type=button],input[type=submit],button')).filter(function(b){return (b.value||b.textContent).replace(/\s/g,'')==='登録する';})[0];
 if(rb0){
  var hh=String(+d.time.slice(0,2))+'時00分',miss=[];
  if(tx.indexOf(d.name.replace(/\s+/g,''))<0)miss.push('予約名');if(tx.indexOf(d.date)<0)miss.push('配信日 '+d.date);if(tx.indexOf(hh)<0)miss.push('配信時刻 '+hh);
  var rb=rb0;rb.style.outline='4px solid #f79009';
  if(miss.length){say2('⚠ 確認画面：シートと違う項目があります（'+miss.join('・')+'）','この後の流れ：［戻る］で直してから［登録する］。まだ登録はされていません','ng');return;}
  say2('👀 確認画面です（まだ登録はされていません）','この後の流れ：内容を見て、オレンジ枠の［登録する］を押す ｜ 予約名・'+d.date+'・'+hh+' はシートと一致しています','ok');return;}
 say2('ℹ 入力は済んでいます（登録の確定はBOの画面で確認してください）','この後の流れ：［登録する］を押した後なら ①予約一覧で「配信待ち」を確認 → ②シート「メルマガ出力」の［予約した☑］にチェック → ③この帯は［閉じる］');}
function btn(g,label){return [].slice.call(g.querySelectorAll('input[type=button],input[type=submit],button')).filter(function(b){return (b.value||b.textContent).trim()===label;})[0];}
function step1(g,q,d){
 var n=q('input[name=delivery_name]'),dt=q('input[name=delivery_estimate_date]'),tm=q('select[name=delivery_estimate_time]');
 if(!n||!dt||!tm)throw new Error('基本設定の入力欄が見つかりません');
 var dom=q('input[name=domain_target][value="0"]'),cr=q('input[name=customer_regist][value="0"]');if(dom)dom.checked=true;if(cr)cr.checked=true;
 n.value=d.name;dt.value=d.date;tm.value=d.time;
 if(tm.value!==d.time)throw new Error('配信時刻 '+d.time+' を選べません（9〜22時の正時のみ）');
 if(n.value!==d.name||dt.value!==d.date)throw new Error('予約名／配信日が正しく入りませんでした');
 say('基本設定を入れました。内容設定へ進みます…');
 var nx=btn(g,'次へ');if(!nx)throw new Error('［次へ］が見つかりません');nx.click();}
function pick(s,w){if(!s)return false;for(var i=0;i<s.options.length;i++){if(s.options[i].text.indexOf(w)>=0){s.value=s.options[i].value;return true;}}return false;}
function step2(g,q,d){
 var r=g.getElementById('is_html_mail_2');if(!r)throw new Error('「HTMLメール」の選択肢が見つかりません');r.click();
 q('#mail_subject').value=d.subject;q('#mail_body').value=d.html;q('#mail_body_alt').value=d.text;
 var ok1=pick(q('select[name=signature]'),'HTML用署名'),ok2=pick(q('select[name=signature_alt]'),'お問い合わせ用署名');
 var it=q('input[name=image_tag][value="0"]');if(it)it.checked=true;
 var mp=g.getElementById('mobile_is_pc_1');if(mp&&!mp.checked)mp.click();
 var tt=q('input[name=test_mail_to]');if(tt)tt.value=d.test;
 var bad=[];if(q('#mail_subject').value!==d.subject)bad.push('件名');if(q('#mail_body').value!==d.html)bad.push('HTML本文');
 if(q('#mail_body_alt').value!==d.text)bad.push('テキスト本文');if(!ok1||!ok2)bad.push('署名');if(tt&&tt.value!==d.test)bad.push('テスト配信先');
 if(bad.length)throw new Error(bad.join('・')+' が正しく入りませんでした');
 var tb=btn(g,'テスト配信');if(tb){tb.style.outline='4px solid #f79009';tb.scrollIntoView({block:'center'});}
 var n=d.test.split(/[,\s]+/).filter(Boolean).length,wd='日月火水木金土'.charAt(new Date(d.date).getDay());
 say2('✅ 入力完了（まだ送信・登録はされていません）','この後の流れ：①オレンジ枠の［テスト配信］→ ②届いたメールを確認 → ③［次へ］→［登録する］→ ④予約一覧で「配信待ち」を確認 ｜ 確認：'+d.date.slice(5).replace('/','月').replace(/^0/,'')+'日('+wd+') '+String(+d.time.slice(0,2))+':00 配信・テスト送信先 '+n+'件','ok');}
function start(){ if(navigator.clipboard&&navigator.clipboard.readText){navigator.clipboard.readText().then(function(t){var d;try{d=parse(t);}catch(e){ask();return;}names(d).then(run,function(e){say2('⛔ 失敗[v2.5]：'+e.message,'この後の流れ：［閉じる］→ もう一度ブックマークを押す。送信・登録はされていません','ng');});},function(){ask();});}else{ask();} }
start();
})();

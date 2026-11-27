/* =========================================================
   干涉與繞射｜電子教科書（教師上課投影用）
   - 書本式：左側目錄、右側內文；每節依 02 教案時間段落分段
   - 教師模式：顯示教案備註、教師提示（參考答案）、卡住時追問、教師備課頁
   - 實拍照片預設蓋住，由老師按「揭示」才顯示（先預測再揭圖）
   - 學生作答以紙本學習單為主，可列印 A4 學習單
   ========================================================= */
(function () {
  const D = window.DATA;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const store = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch (e) {} } };
  const revealed = new Set();
  const NUM = ['①', '②', '③', '④', '⑤', '⑥'];

  /* ---------- 共用元件 ---------- */
  const badge = (k, t) => `<span class="badge ${k}">${t}</span>`;
  const B = { real: badge('real', '實拍證據'), model: badge('model', '模型示意'), analog: badge('analog', '水波類比'), device: badge('plain', '器材照片'), ext: badge('plain', '延伸照片') };
  // 教師提示：只在教師模式出現，而且預設收合
  const tip = (title, html) => `<details class="tip t-only"><summary>教師提示｜${title}</summary><div class="tip-body">${html}</div></details>`;
  const dl = rows => `<dl>${rows.filter(r => r[1]).map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('')}</dl>`;
  const callout = (html, cls = '') => `<div class="callout ${cls}">${html}</div>`;

  function cardTip(cid) {
    const c = D.cards.find(x => x.id === cid);
    return tip(`題目卡 ${c.id}（${c.func}）`, dl([['學習目標', c.goal], ['核心概念', c.concepts], ['預期證據', `${c.evidence}<br><span class="muted">保存：${c.keep}</span>`], ['答案要素', c.answer], ['常見迷思', c.mis]])
      + `<div class="crit"><div><b>達成</b>${c.crit.ok}</div><div><b>發展中</b>${c.crit.dev}</div><div><b>待支持</b>${c.crit.need}</div></div>${c.ref ? `<p class="muted small">條件核對：${c.ref}</p>` : ''}`);
  }
  function core(cid) { const c = D.cards.find(x => x.id === cid); return `<div class="coreq"><span class="lbl">核心問題</span><p>${c.q}</p></div>${cardTip(cid)}`; }
  function reading(nodeId, paras) {
    const n = D.nodes.find(x => x.id === nodeId), body = paras ? paras.map(i => n.body[i]) : n.body;
    return `<article class="reading"><h2><span class="nn">知識節點 ${n.n}</span>${n.title}</h2>
      <p class="keyline">${n.understanding}</p>${body.map(p => `<p>${p}</p>`).join('')}
      ${paras && paras.length < n.body.length ? '' : `<p class="cond"><b>成立條件：</b>${n.conditions}</p>
      <p class="ref">查核依據：<a href="${n.ref.url}" target="_blank" rel="noopener">${n.ref.t}</a>（${n.ref.checked}）</p>`}</article>`;
  }
  // 卡住時追問（10）：老師一次點開一層
  function ladder(did) {
    const d = D.difficulties.find(x => x.id === did), L = D.ladders[did];
    const steps = L ? L.steps : [{ lv: '引導', q: d.guide, mat: '' }];
    return `<details class="tip ladder t-only"><summary>卡住時追問｜${d.t}</summary><div class="tip-body">
      <p><b>學生表現：</b>${L ? L.show : d.say}</p>${L ? `<p><b>學習重點：</b>${L.focus}</p>` : ''}
      <ol class="rungs">${steps.map((s, i) => `<li ${i ? 'hidden' : ''}><b>${s.lv}</b>　${s.q}${s.mat ? `<span class="muted">（對照：${s.mat}）</span>` : ''}</li>`).join('')}</ol>
      ${steps.length > 1 ? '<button type="button" class="tbtn sm" data-rung>顯示下一層提示</button>' : ''}
      <p class="muted small">改善判準：${d.ok}　｜　一次只給一層，依學生回應調整；仍卡住時由老師個別協助。</p></div></details>`;
  }
  const photoPath = p => D.photoAlias[p] || p;
  const photoUrl = p => encodeURI('assets/圖片與照片/' + photoPath(p));
  function photo(path, cap, kind = 'real', note = '', veil = false) {
    const a = D.assets.find(x => x.path === path) || { src: '' }, page = D.photoPages[photoPath(path)], vid = 'v:' + path;
    const k = kind === 'real' ? B.real : kind === 'device' ? B.device : kind === 'ext' ? B.ext : B.model;
    const covered = veil && !revealed.has(vid);
    return `<figure class="photo${covered ? ' veiled' : ''}" data-vid="${esc(vid)}">
      <div class="frame"><img src="${photoUrl(path)}" alt="${esc(cap)}" loading="lazy">
        ${veil ? `<div class="veil"><span>${esc(cap)}</span><button type="button" class="tbtn primary" data-reveal>揭示實拍</button><small>先完成預測，再揭示</small></div>` : ''}</div>
      <figcaption>${k} <b>${esc(cap)}</b>　<span class="muted">${esc(a.src.replace('｜Wikimedia', ''))}</span>${page ? ` <a href="${page}" target="_blank" rel="noopener">來源</a>` : ''}${note ? `<br><span class="muted">${note}</span>` : ''}</figcaption></figure>`;
  }
  const sim = name => `<div data-sim="${name}"></div>`;
  function tnote(L, i) {
    const r = L.timeline[i];
    return `<aside class="tnote t-only"><b>教案 ${r.t}</b><span><i>教師</i>${r.teacher}</span><span><i>學生</i>${r.student}</span><span><i>評量</i>${r.ev}</span><span><i>教材</i>${r.mat}</span></aside>`;
  }

  /* ---------- SVG 圖 ---------- */
  function compFigure() {
    const col = (x0, hb, title, eq) => {
      const pw = 340, X = x => x0 + x / 100 * pw, Yt = v => 105 - v * 26, Yb = v => 290 - v * 26;
      const path = (hh, Y) => { let d = ''; for (let i = 0; i <= 100; i++) { const y = Math.abs(i - 50) < 10 ? hh * 0.5 * (1 + Math.cos(Math.PI * (i - 50) / 10)) : 0; d += (i ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(y).toFixed(1) + ' '; } return d; };
      return `<text x="${x0}" y="30" font-size="18" font-weight="700" fill="currentColor">${title}</text>
        <text x="${x0}" y="52" font-size="13" fill="currentColor" opacity=".65">分波模型（A 實線／B 虛線）</text>
        <line x1="${X(0)}" x2="${X(100)}" y1="${Yt(0)}" y2="${Yt(0)}" stroke="currentColor" opacity=".3"/>
        <path d="${path(1, Yt)}" fill="none" stroke="#1f6f78" stroke-width="2"/>
        <path d="${path(hb, Yt)}" fill="none" stroke="#b5522b" stroke-width="2" stroke-dasharray="6 5"/>
        <text x="${x0}" y="205" font-size="13" fill="currentColor" opacity=".65">完全重疊當下的合成繩形</text>
        <line x1="${X(0)}" x2="${X(100)}" y1="${Yb(0)}" y2="${Yb(0)}" stroke="currentColor" opacity=".3"/>
        <path d="${path(1 + hb, Yb)}" fill="none" stroke="currentColor" stroke-width="3.5"/>
        <line x1="${X(50)}" x2="${X(50)}" y1="60" y2="330" stroke="currentColor" stroke-dasharray="2 4" opacity=".5"/>
        <text x="${X(50) + 6}" y="330" font-size="13" fill="currentColor">P</text>
        <text x="${x0}" y="362" font-size="16" fill="currentColor">P：${eq}</text>`;
    };
    return `<svg viewBox="0 0 800 400" role="img" aria-label="兩種完全重疊的比較" class="fig">${col(20, 1, '同向位移', '＋1 ＋ 1 ＝ ＋2')}${col(430, -1, '反向位移', '＋1 − 1 ＝ 0')}
      <text x="20" y="392" font-size="13" fill="currentColor" opacity=".65">理想線性介質中的模型示意。只在完全重疊當下相消，之後兩脈衝仍各自傳播。</text></svg>`;
  }
  function setupFigure(kind) {
    return `<svg viewBox="0 0 760 180" class="fig" role="img" aria-label="實驗架設空間位置示意">
      <line x1="20" y1="140" x2="740" y2="140" stroke="currentColor" opacity=".25" stroke-width="6" stroke-linecap="round"/>
      <rect x="40" y="70" width="90" height="50" rx="6" fill="none" stroke="currentColor" stroke-width="2"/><text x="85" y="100" text-anchor="middle" font-size="15" fill="currentColor">雷射光源</text>
      <rect x="300" y="40" width="10" height="100" fill="currentColor"/><text x="305" y="30" text-anchor="middle" font-size="15" fill="currentColor">${kind === 'double' ? '雙狹縫' : '單狹縫'}</text>
      ${kind === 'double' ? '<rect x="300" y="78" width="10" height="5" fill="var(--bg)"/><rect x="300" y="92" width="10" height="5" fill="var(--bg)"/>' : '<rect x="300" y="82" width="10" height="10" fill="var(--bg)"/>'}
      <rect x="640" y="20" width="14" height="120" fill="none" stroke="currentColor" stroke-width="2"/><text x="647" y="14" text-anchor="middle" font-size="15" fill="currentColor">屏幕</text>
      <text x="380" y="170" text-anchor="middle" font-size="13" fill="currentColor" opacity=".65">只呈現器材位置，不畫光線路徑；未依比例</text></svg>`;
  }

  /* ---------- 學習單題目（螢幕顯示與列印共用） ---------- */
  const t03 = (ans, guide) => ({ title: '參考答案與判讀（03）', html: dl([['參考答案', ans], ['常見錯誤與引導', guide]]) });
  const tEv = (L, i) => ({ title: '判讀重點（02 教案）', html: dl([['評量／證據', D.lessons[L - 1].timeline[i].ev]]) });
  const QS = {
    L1Q1: { lesson: 1, no: 'Q1', text: '一條理想的長繩上，兩個相同的向上脈衝正相向傳播。它們相遇之後會怎樣？', sub: '先依直覺預測，並寫下一項理由。不以預測正誤評分。', opts: ['互相反彈回去', '合併成一個、不再分開', '互相抵消後消失', '穿過彼此、各自繼續前進', '其他：＿＿＿＿'], fields: [['我這樣預測，因為', 2]], card: 'C1' },
    L1Q2: { lesson: 1, no: 'Q2', text: '畫出你預測的繩形：完全重疊當下，以及通過之後。', sub: '保留初稿；看完模擬後到 Q3 比較。', draw: ['① 完全重疊當下', '② 通過之後'], card: 'C1' },
    L1Q3: { lesson: 1, no: 'Q3', text: '用「疊加」解釋你看到的兩種完全重疊，並說明兩個脈衝通過後的狀態。', sub: '提示：要寫出「同一位置、同一時刻」。', fields: [['同向時…；等大反向時…；通過之後…', 4], ['和 Q1、Q2 的預測比較，我保留／修正了什麼？', 2]], card: 'C1' },
    L1Q4: { lesson: 1, no: 'Q4', text: '水槽中兩個同步振動的點波源。A 點在兩波源的中垂線上，B 點在 A 的旁邊。一段時間內，哪一點的起伏比較大？', sub: '先預測，再看模擬。', opts: ['A 點較大', 'B 點較大', '差不多', '不確定'], fields: [['理由', 1]], card: 'C2' },
    L1Q5: { lesson: 1, no: 'Q5', text: '選點觀察：在模擬中選一個觀察點 P，記錄它一段時間的起伏。', sub: '同時看下方的起伏紀錄，不要只看單一畫面的顏色。', fields: [['我選的位置（例如：靠近 A、在兩條亮帶之間…）', 1]], optLabel: 'P 點比較像', opts: ['振幅很大（腹線附近）', '幾乎不動（節線附近）', '介於兩者之間'], fields2: [['讀出的振幅約為', 1]], card: 'C2' },
    L1Q6: { lesson: 1, no: 'Q6', text: '比較 Q4 的預測與觀察結果。A、B 兩點的振幅各是多少？亮處一定是腹線嗎？', fields: [['', 3]], card: 'C2' },
    L1Q7: { lesson: 1, no: 'Q7', text: '寫一段水波干涉的 CER：為什麼兩個同步波源會形成位置穩定的腹線與節線？', fields: [['主張 Claim', 2], ['證據 Evidence（請註明是模擬或實驗）', 2], ['推理 Reasoning（連到疊加原理）', 3]], card: 'C2' },
    L1Q8: { lesson: 1, no: 'Q8', text: '哪一項觀察讓你改變了想法？改變了什麼？', fields: [['', 3]], ans: tEv(1, 2) },

    L2W: { lesson: 2, no: '修訂', text: '回看第 1 節 Q7 的水波 CER：哪項觀察支持腹線、節線？檢查你的證據與推理，寫下修訂。', fields: [['我修訂了…，因為…', 3]], ans: tEv(2, 0) },
    L2Q1: { lesson: 2, no: 'Q1', text: '你預測屏幕上會看到什麼？先勾選，再畫出中央與左右兩側的明暗分布，並寫出一項理由。', sub: '深色代表暗，留白代表亮。', opts: ['主要只有兩條亮紋', '整片亮度差不多', '多條明暗相間的條紋', '其他：＿＿＿＿'], draw: ['我的屏幕圖樣預測'], fields: [['我這樣預測，因為', 2]],
      ans: t03('Q1 不以預測正誤評分。完成要素為：畫出面向屏幕的完整分布，並保留至少一項可理解的理由。即使預測兩條亮紋，只要理由清楚，也可進入觀察活動。', '若只畫兩條狹縫，追問：「這是開口的樣子，還是屏幕上看到的樣子？」若先擦掉預測，提醒：「請保留初稿，等觀察後再比較。」') },
    L2Q2: { lesson: 2, no: 'Q2', text: '勾選資料來源，畫出中央與左右兩側的明暗分布，並寫出兩個觀察特徵。', optLabel: '資料來源', opts: ['現場示範', '有來源的實拍照片／影片', '僅理想模型'], draw: ['我的觀察'], fields: [['特徵一', 1], ['特徵二', 1]],
      ans: t03('依所用資料描述兩項特徵，例如明暗交替、左右近似對稱；中央附近亮紋間距近似相等。僅觀看模型時，應標為模型結果。', '若以波面弧線當屏幕實拍，追問：「這個畫面是實際紀錄，還是用來解釋的模型？」') },
    L2Q3: { lesson: 2, no: 'Q3', text: '與 Q1 比較後，你保留或修正哪一點？請引用一項觀察。', opts: ['大致相同', '部分相同', '不同'], fields: [['我保留／修正', 1], ['依據是', 1]],
      ans: t03('指出保留或修改的內容，且能連到觀察；不要求每人一定改變想法。', '若只寫「不同」，追問：「哪個觀察讓你修改哪一部分？」') },
    L2Q4: { lesson: 2, no: 'Q4', text: '依兩個相干次波源的模型，完成 B（亮紋）與 D（暗紋）兩處的判斷。', sub: '以同偏振、相干且在觀察處等振幅的兩列光波作理想化討論。', bd: true, fields: [['請用 2–3 句說明：兩列光波都能到達屏幕，為何仍有亮紋與暗紋？', 3]],
      ans: { title: '參考答案與判讀（03）', html: dl([['參考答案', 'B：同相、建設性干涉、光強較強。D：反相、破壞性干涉，等振幅理想情況下光強為零。'], ['判讀重點', '學生是否以相位關係及疊加解釋明暗，而非只寫亮暗名稱。實際暗紋可能受背景光或振幅不等影響。'], ['常見錯誤與引導', '若認為 D 處沒有任何光波到達，追問：「從兩條狹縫出發的波能否都到達 D？到達後如何疊加？」若說能量消失，追問：「其他屏幕位置的亮度有何變化？」']]) } },
    L2Q5: { lesson: 2, no: 'Q5', text: '比較水波干涉與光的雙狹縫干涉，各寫一項可觀察的量，再寫一項共同規則。', fields: [['水波可觀察', 1], ['光的雙狹縫可觀察', 1], ['共同規則', 1]],
      ans: t03('水波可看水面起伏；屏幕呈現時間平均的光強分布。共同規則為波的疊加與建設性／破壞性干涉。', '若把水面瞬時位移直接當成光強，追問：「兩種活動各自直接看到的是什麼？」') },
    L2Q6: { lesson: 2, no: 'Q6', text: '請用 4–5 句解釋雙狹縫亮暗紋。', sub: '依序說明：兩個次波源 → 光波疊加 → 亮紋 → 暗紋 → 與 Q2 觀察的連結。', fields: [['因為……所以……', 5]],
      ans: t03('兩窄縫可視為相干次波源。兩列光波在屏幕各處疊加。同相處增強形成亮紋。反相處減弱，等振幅時可完全相消形成暗紋。這可解釋 Q2 的明暗分布；若 Q2 僅模型，應註明尚待實際觀察支持。', '若 Q6 只有名詞列表，追問：「請用『因為……所以……』連起相位、疊加與亮暗。」') },

    L3W: { lesson: 3, no: '修訂', text: '回看第 2 節 Q6：你的解釋中，有沒有哪一句把模型當成實驗證據？補上證據或推理。', fields: [['', 3]], ans: tEv(3, 0) },
    L3Q1: { lesson: 3, no: 'Q1', text: '先比實拍，再比次波源分布：單狹縫與雙狹縫的圖樣有什麼不同？共同的原理是什麼？', fields: [['單狹縫：中央與兩側亮紋', 2], ['雙狹縫：中央附近的明暗排列', 2], ['單狹縫的次波源分布', 1], ['雙狹縫的次波源分布', 1], ['共同原理', 2]], card: 'C5' },
    L3Q3: { lesson: 3, no: 'Q3', text: '透明薄膜沒有彩色顏料，為什麼仍會出現彩色區帶？到達眼睛的是哪兩路光？', sub: '可複選。', opts: ['上表面直接反射的光', '進入薄膜、由下表面反射再穿出的光', '膜中顏料發出的光', '只有折射造成的色散'], fields: [['用干涉說明色彩的成因', 3]], card: 'C6' },
    L3Q5a: { lesson: 3, no: 'Q5①', text: '回看雙狹縫與單狹縫實拍：直進模型漏掉了什麼？用兩項光學觀察，論證光具有波動行為。', fields: [['主張', 2], ['證據一（寫出觀察與來源）', 2], ['證據二（寫出觀察與來源）', 2], ['推理：比較直進模型與波動模型的解釋力', 3], ['界限：這個結論不能說明什麼？', 2]], card: 'C7' },
    L3Q5b: { lesson: 3, no: 'Q5②', text: '哪項證據改變了你的想法？', fields: [['本單元之前，我認為', 2], ['現在，我認為', 2], ['若用過 AI：我採納或拒絕了哪些回饋？理由是？', 2]], ans: tEv(3, 4) }
  };
  const WS_ORDER = { 1: ['L1Q1', 'L1Q2', 'L1Q3', 'L1Q4', 'L1Q5', 'L1Q6', 'L1Q7', 'L1Q8'], 2: ['L2W', 'L2Q1', 'L2Q2', 'L2Q3', 'L2Q4', 'L2Q5', 'L2Q6'], 3: ['L3W', 'L3Q1', 'L3Q3', 'L3Q5a', 'L3Q5b'] };
  const box = '<span class="box"></span>';
  function bdTable(print) {
    const cells = [['同相', '反相'], ['建設性', '破壞性'], ['較強', '理想下為零']];
    return `<table class="bd"><thead><tr><th></th><th>相位</th><th>干涉</th><th>光強</th></tr></thead><tbody>${[['B', 'B 亮紋'], ['D', 'D 暗紋']].map(([, l]) => `<tr><th>${l}</th>${cells.map(c => `<td>${c.map(x => `${box}${x}`).join('　')}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  }
  function Q(id) {
    const q = QS[id];
    const opts = q.opts ? `${q.optLabel ? `<p class="flabel">${q.optLabel}</p>` : ''}<ul class="opts">${q.opts.map(o => `<li>${box}${o}</li>`).join('')}</ul>` : '';
    const prompts = arr => arr ? arr.filter(f => f[0]).map(f => `<li>${f[0]}</li>`).join('') : '';
    const fl = prompts(q.fields) + prompts(q.fields2) + (q.draw ? q.draw.map(d => `<li>作圖：${d}</li>`).join('') : '');
    const ans = q.card ? cardTip(q.card) : q.ans ? tip(q.ans.title, q.ans.html) : '';
    return `<div class="q" id="${id}"><div class="qhead"><span class="qno">${q.no}</span><div><p class="qtext">${q.text}</p>${q.sub ? `<p class="qsub">${q.sub}</p>` : ''}</div></div>
      <div class="qbody">${q.bd ? bdTable() : ''}${opts}${fl ? `<ul class="prompts">${fl}</ul><p class="muted small">請寫在紙本學習單上。</p>` : ''}</div>${ans}</div>`;
  }
  function printQ(id) {
    const q = QS[id];
    const lines = n => `<div class="lines">${'<i></i>'.repeat(n)}</div>`;
    const fields = arr => (arr || []).map(f => `${f[0] ? `<p class="flabel">${f[0]}</p>` : ''}${lines(f[1])}`).join('');
    return `<section class="pq"><p class="qtext"><b>${q.no}</b>　${q.text}</p>${q.sub ? `<p class="qsub">${q.sub}</p>` : ''}
      ${q.bd ? bdTable(true) : ''}
      ${q.opts ? `${q.optLabel ? `<p class="flabel">${q.optLabel}</p>` : ''}<p class="popts">${q.opts.map(o => `${box}${o}`).join('　')}</p>` : ''}
      ${q.draw ? `<div class="draws">${q.draw.map(d => `<div><p class="flabel">${d}</p><div class="drawbox"><span>左</span><span>中央</span><span>右</span></div></div>`).join('')}</div>` : ''}
      ${fields(q.fields)}${fields(q.fields2)}</section>`;
  }
  function worksheet(n) {
    const L = D.lessons[n - 1];
    return `<div class="ws"><header><h1>干涉與繞射　第 ${n} 節學習單</h1><p>${L.title}｜核心問題：${L.q}</p><p class="who">班級＿＿＿＿　座號＿＿＿＿　姓名＿＿＿＿＿＿＿＿</p></header>${WS_ORDER[n].map(printQ).join('')}</div>`;
  }

  /* ---------- 頁面內容 ---------- */
  const P2 = '第2節/真實實驗照片/', P3 = '第3節/真實照片/', PX = P3 + '教科書補充/';
  const lessonIntro = n => {
    const L = D.lessons[n - 1], nodes = L.nodes.map(id => D.nodes.find(x => x.id === id));
    return `<div class="intro"><div><span class="lbl">本節核心問題</span><p class="big">${L.q}</p></div>
      <div class="intro-meta"><div><span class="lbl">知識節點</span>${nodes.map(x => `${x.n}　${x.title}`).join('<br>')}</div>
      <div><span class="lbl">學習目標</span>${L.goals.map(g => `${g}. ${D.unit.goals[g - 1].t}`).join('<br>')}</div>
      <div><span class="lbl">本節銜接</span>${L.bridge}</div></div></div>
      ${tip(`第 ${n} 節專業說明與易誤解處（02）`, dl([['產出與教材', L.output], ['專業說明', L.pro], ['條件與誤解', L.caution]]))}`;
  };

  const CLS = [['肥皂泡', '薄膜干涉', P3 + '肥皂泡薄膜干涉_Pksois23_CC-BY-SA-4.0.jpg', '上下表面兩路反射光干涉'], ['水面油膜', '薄膜干涉', P3 + '水面油膜_gambier20_CC-BY-2.0.jpg', '油膜上下界面反射光'], ['光碟表面的彩虹色', '繞射（週期結構）', P3 + '光碟繞射_Hapecko_CC-BY-SA-4.0.jpg', '週期結構的繞射，不歸為薄膜干涉'], ['抗反射鏡片', '薄膜干涉', P3 + '一般鏡片與抗反射鏡片_Maximilian-Schoenherr_CC0.jpg', '鍍膜在設計波長與角度範圍內降低反射'], ['牛頓環', '薄膜干涉', PX + '牛頓環_Ulfbastel_PD.jpg', '與薄空氣膜的干涉有關'], ['望遠鏡影像的繞射尖峰', '繞射（週期結構）', PX + '望遠鏡繞射尖峰_ESA-Hubble_CC-BY-4.0.jpg', '尖峰不是恆星真實外形'], ['孔雀羽毛的結構色', '可能多種機制', PX + '孔雀羽毛_Bernard-Spragg_CC0.jpg', '可能同時涉及干涉、繞射與散射'], ['藍閃蝶的結構色', '可能多種機制', PX + '藍閃蝶_Alias0591_CC-BY-2.0.jpg', '可能同時涉及干涉、繞射與散射']];
  function classify() {
    return `<div class="q"><div class="qhead"><span class="qno">分類</span><div><p class="qtext">生活中的干涉與繞射：下列現象屬於哪一類？</p><p class="qsub">選項：薄膜干涉／繞射（週期結構）／可能多種機制。機制需個別判斷。</p></div></div>
      <div class="cls">${CLS.map(([n, ans, p, why], i) => { const a = D.assets.find(x => x.path === p) || { src: '' }; const rid = 'cls' + i; return `<figure><img src="${photoUrl(p)}" alt="${n}" loading="lazy"><figcaption><b>${i + 1}. ${n}</b><span class="muted small">${esc(a.src.replace('｜Wikimedia', ''))}</span>
        <span class="t-only">${revealed.has(rid) ? `<span class="ans">${ans}：${why}</span>` : `<button type="button" class="tbtn sm" data-show="${rid}">揭示答案</button>`}</span></figcaption></figure>`; }).join('')}</div></div>`;
  }

  function testPaper(k) {
    const T = D.tests[k], bp = D.blueprints.find(b => b.id === k);
    const items = T.items.map(it => `<li class="titem"><p class="qtext"><b>${it.n}.</b>　${it.q}　<span class="muted">（${it.pts} 分）</span></p>
      ${it.type === 'mc' ? `<ol class="mc">${it.opts.map((o, i) => `<li><span class="L">(${'ABCD'[i]})</span>${o}</li>`).join('')}</ol>` : '<div class="lines">' + '<i></i>'.repeat(4) + '</div>'}
      <div class="key t-only">${it.type === 'mc' ? `答案 (${'ABCD'[it.ans]})　${it.why}` : `評分規準：${it.rubric.join('；')}`}　<span class="muted">｜細目：${bp.rows[it.row][0]}・${it.lv}</span></div></li>`).join('');
    return `<div class="paper"><header><h2>干涉與繞射　${T.name}</h2><p>施測時機：${T.when}　作答時間：${T.time}　共 ${bp.count} 題／${bp.total} 分</p><p class="who">班級＿＿＿＿　座號＿＿＿＿　姓名＿＿＿＿＿＿＿＿</p></header><ol class="titems">${items}</ol></div>`;
  }
  function blueprint(k) {
    const bp = D.blueprints.find(b => b.id === k);
    return `<details class="tip t-only"><summary>教師提示｜雙向細目表（06）：${bp.name}</summary><div class="tip-body">
      <p>${bp.scope}　${bp.time}；共 ${bp.count} 題／${bp.total} 分。</p>
      <div class="tw"><table><thead><tr><th>學習目標與知識節點</th>${D.levels.map(l => `<th>${l}</th>`).join('')}<th>題數</th><th>配分</th><th>占分比</th></tr></thead><tbody>
      ${bp.rows.map(r => `<tr><td>${r[0]}</td>${r[1].map(c => `<td class="c">${c.length ? c.join('、') : '—'}</td>`).join('')}<td class="c">${r[2]}</td><td class="c">${r[3]}</td><td class="c">${(r[3] / bp.total * 100).toFixed(1)}%</td></tr>`).join('')}
      <tr class="sum"><td>合計</td>${bp.sums.map(s => `<td class="c">${s[0]} 題<br>${s[1]} 分</td>`).join('')}<td class="c">${bp.count}</td><td class="c">${bp.total}</td><td class="c">100%</td></tr></tbody></table></div>
      <p class="muted small">${bp.note}　層次依據：《十二年國民基本教育課程綱要－自然科學領域》表二。</p></div></details>`;
  }

  const table = (head, rows) => `<div class="tw"><table><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;

  /* =========================================================
     AI 指引：ACT01 AI 追問（依 08 A01 與 10 分層提示的離線規則庫，不連外）
     規則：每次 1 個主問題、最多 3 句、不揭答案、不代答；
     L1 釐清想法 → L2 回看證據 → L3 連結說明；仍卡在同一錯誤 → 轉教師。
     ========================================================= */
  const ACT_KEY = 'idw-act01';
  const actBlank = () => ({ B: {}, D: {}, text: '', msgs: [], level: 0, err: null, handoff: false, closed: false });
  let act = (() => { try { return Object.assign(actBlank(), JSON.parse(store.get(ACT_KEY)) || {}); } catch (e) { return actBlank(); } })();
  const saveAct = () => store.set(ACT_KEY, JSON.stringify(act));
  const aiOn = () => store.get('idw-ai') !== '0';
  const AI_LADDERS = {
    noLight: D.ladders.D3.steps.map(s => s.q),
    phase: ['你判斷 B、D 的相位，是根據模型中的哪個畫面？', '在模型選 D 點，比較來自 S₁ 與 S₂ 的兩個相位指針：它們的步調一樣嗎？', '兩路振動步調的關係，如何決定該點的合成振幅與亮度？'],
    modelPhoto: ['你提到的圓弧或線條，是來自實拍還是模型？', '把實拍和模型並排：實拍照片能直接告訴你哪些事？', '你的解釋中，哪一句是觀察證據、哪一句是模型說明？請分開寫。'],
    noEvidence: ['你的解釋用到了哪一項觀察？', '回看實拍：屏幕上哪項亮暗特徵需要解釋？', '兩列光波到達 B、D 時的相位關係，如何連到你看到的亮暗？']
  };
  const AI_LV = ['L1 釐清想法', 'L2 回看證據', 'L3 連結說明'];
  const actComplete = () => ['phase', 'inter', 'int'].every(k => act.B[k] && act.D[k]) && act.text.trim().length > 0;
  function aiDiagnose(said) {
    const text = act.text + ' ' + (said || '');
    if (/沒(有)?光|無光|光沒|沒到|到不了|擋住|照不到|沒有.*到達/.test(text) && !/都(能|會|有)?到|兩路.*到|都到達/.test(text)) return 'noLight';
    if (/圓弧|弧線|光沿.*弧|光路/.test(text)) return 'modelPhoto';
    if (act.B.phase === '反相' || act.D.phase === '同相' || act.B.inter === '破壞性' || act.D.inter === '建設性' || act.B.int === '理想下為零' || act.D.int === '較強') return 'phase';
    if (!/(同相|反相|相位|疊加|步調)/.test(text) || !/(觀察|實拍|屏幕|亮暗|條紋|照片)/.test(text)) return 'noEvidence';
    return null;
  }
  function aiPush(who, text, lv) { act.msgs.push({ who, text, lv: lv || '', ts: new Date().toISOString() }); saveAct(); }
  function aiTurn(said) {
    if (act.handoff) return;
    if (/答案|直接給|告訴我|幫我寫|標準解/.test(said || '')) { aiPush('ai', D.plan08.ai.examples[1].good, '不代答'); return; }
    const err = aiDiagnose(said);
    if (!err) { act.closed = true; act.err = null; act.level = 0; aiPush('ai', '你的解釋已經連到相位、疊加與觀察。請自行修訂 Q4，並寫下保留或修改的理由。', '完成'); return; }
    if (err !== act.err) { act.err = err; act.level = 0; }
    if (act.level >= 3) { act.handoff = true; aiPush('sys', '已連續兩層提示仍卡在同一處，已標記「請老師協助」。你的作答與提示歷程都已保留。'); return; }
    aiPush('ai', AI_LADDERS[err][act.level], AI_LV[act.level]); act.level++;
  }
  function aiPanel() {
    const toggle = `<span class="t-only"><button type="button" class="tbtn sm" data-ai-toggle>${aiOn() ? '關閉學生端 AI 追問' : '開啟學生端 AI 追問'}</button></span>`;
    if (!aiOn()) return `<section class="aibox off"><div class="aihead"><h3>AI 追問｜ACT01</h3>${toggle}</div><p>學生端 AI 追問目前關閉，由教師依「卡住時追問」口頭追問（02 替代方案：AI 未啟用時由教師追問）。</p></section>`;
    const sg = (row, k, opts) => `<div class="segbtn" data-act="${row}.${k}">${opts.map(o => `<button type="button" data-v="${o}" class="${act[row][k] === o ? 'on' : ''}">${o}</button>`).join('')}</div>`;
    return `<section class="aibox" id="aibox">
      <div class="aihead"><h3>AI 追問｜ACT01 解釋雙狹縫亮暗紋</h3><span class="badge plain">離線規則庫・不連外</span>${toggle}</div>
      <p class="muted small">先完成 Q4 的選項與解釋，才能請 AI 追問。AI 每次只問一個問題、最多 3 句、不給答案；連續兩層提示仍卡在同一處，會轉請老師協助。AI 不是完成活動的必要條件。</p>
      <div class="aigrid"><div>
        <div class="tw"><table class="act"><thead><tr><th></th><th>相位</th><th>干涉</th><th>光強</th></tr></thead><tbody>
          <tr><th>B 亮紋</th><td>${sg('B', 'phase', ['同相', '反相'])}</td><td>${sg('B', 'inter', ['建設性', '破壞性'])}</td><td>${sg('B', 'int', ['較強', '理想下為零'])}</td></tr>
          <tr><th>D 暗紋</th><td>${sg('D', 'phase', ['同相', '反相'])}</td><td>${sg('D', 'inter', ['建設性', '破壞性'])}</td><td>${sg('D', 'int', ['較強', '理想下為零'])}</td></tr></tbody></table></div>
        <label class="flabel" for="actText">兩列光波都能到達屏幕，為何仍有亮紋與暗紋？（2–3 句）</label>
        <textarea id="actText" rows="4">${esc(act.text)}</textarea>
        <div class="btnrow"><button type="button" class="tbtn primary" id="askAI">請 AI 追問</button><button type="button" class="tbtn" id="actReset">重新開始</button><button type="button" class="tbtn" id="actDl">下載本次紀錄</button></div>
        <p class="muted small" id="aiState"></p></div>
        <div class="chatcol"><div class="chat" id="chat"></div>
          <div class="chatin" id="chatIn"><input type="text" id="chatText" placeholder="回答 AI 的問題…" aria-label="回答 AI 的問題"><button type="button" class="tbtn" id="chatSend">送出</button></div></div></div></section>`;
  }
  function bindAI(root) {
    const box = $('#aibox', root); if (!box) return;
    const chat = $('#chat', box), chatIn = $('#chatIn', box);
    const paint = () => {
      chat.innerHTML = act.msgs.length ? act.msgs.map(m => `<div class="msg ${m.who}">${m.lv ? `<span class="lv">${m.lv}</span>` : ''}${esc(m.text)}</div>`).join('') : '<p class="muted small">AI 的追問會出現在這裡。</p>';
      chat.scrollTop = chat.scrollHeight;
      chatIn.hidden = !act.msgs.length || act.handoff || act.closed;
      const ok = actComplete();
      $('#askAI', box).disabled = !ok || act.handoff;
      $('#aiState', box).textContent = act.handoff ? '已標記「請老師協助」。' : ok ? '可以請 AI 追問；也可以略過，直接修訂。' : '請先完成選項與解釋。';
    };
    $$('[data-act]', box).forEach(sg => sg.addEventListener('click', e => { const v = e.target.dataset.v; if (!v) return; const [r, k] = sg.dataset.act.split('.'); act[r][k] = v; saveAct(); $$('button', sg).forEach(b => b.classList.toggle('on', b.dataset.v === v)); paint(); }));
    $('#actText', box).addEventListener('input', e => { act.text = e.target.value; saveAct(); paint(); });
    $('#askAI', box).addEventListener('click', () => { act.closed = false; aiTurn(''); paint(); });
    const send = () => { const inp = $('#chatText', box), t = inp.value.trim(); if (!t) return; inp.value = ''; aiPush('me', t); aiTurn(t); paint(); };
    $('#chatSend', box).addEventListener('click', send);
    $('#chatText', box).addEventListener('keydown', e => { if (e.key === 'Enter') send(); });
    $('#actReset', box).addEventListener('click', () => { act = actBlank(); saveAct(); render(); });
    $('#actDl', box).addEventListener('click', () => {
      const data = { activity: 'ACT01', question: '第2節學習單 Q4', draft: { B: act.B, D: act.D, text: act.text }, dialog: act.msgs, handoff: act.handoff, version: '電子教科書（依範例 v1.0／115.09.04）', downloaded: new Date().toISOString() };
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })); a.download = 'ACT01_紀錄.json'; a.click(); URL.revokeObjectURL(a.href);
    });
    paint();
  }

  /* =========================================================
     試題評量：線上作答（選擇題自動計分；開放題依規準由老師勾選給分）
     ========================================================= */
  const testState = k => { try { return Object.assign({ a: {}, r: {}, done: false }, JSON.parse(store.get('idw-test-' + k)) || {}); } catch (e) { return { a: {}, r: {}, done: false }; } };
  const testSave = (k, st) => store.set('idw-test-' + k, JSON.stringify(st));
  const rubPts = s => { const m = s.match(/（(\d+) 分）/); return m ? +m[1] : 1; };
  function testScore(k) {
    const T = D.tests[k], st = testState(k), byRow = {}, byLv = {};
    let got = 0, total = 0;
    T.items.forEach(it => {
      const g = it.type === 'mc' ? (+st.a[it.n] === it.ans ? it.pts : 0) : Math.min(it.pts, it.rubric.reduce((s, r, i) => s + ((st.r[it.n] || {})[i] ? rubPts(r) : 0), 0));
      got += g; total += it.pts;
      (byRow[it.row] = byRow[it.row] || [0, 0]); byRow[it.row][0] += g; byRow[it.row][1] += it.pts;
      (byLv[it.lv] = byLv[it.lv] || [0, 0]); byLv[it.lv][0] += g; byLv[it.lv][1] += it.pts;
    });
    return { got, total, byRow, byLv, done: st.done };
  }
  function testOnline(k) {
    const T = D.tests[k], bp = D.blueprints.find(b => b.id === k), st = testState(k), showKey = st.done && !T.diag;
    const items = T.items.map(it => {
      const head = `<p class="qtext"><b>${it.n}.</b>　${it.q}　<span class="muted">（${it.pts} 分）</span></p>`;
      if (it.type === 'mc') {
        const pick = st.a[it.n];
        return `<li class="titem">${head}<div class="mc on">${it.opts.map((o, i) => `<label class="${showKey && i === it.ans ? 'right' : ''}${showKey && +pick === i && i !== it.ans ? ' wrong' : ''}"><input type="radio" name="t-${k}-${it.n}" value="${i}" data-test="${k}" data-n="${it.n}" ${+pick === i && pick !== undefined ? 'checked' : ''} ${st.done ? 'disabled' : ''}><span class="L">(${'ABCD'[i]})</span>${o}</label>`).join('')}</div>
          ${showKey ? `<p class="fb ${+pick === it.ans ? 'ok' : 'no'}">${+pick === it.ans ? '答對' : '答錯'}｜正解 (${'ABCD'[it.ans]})　${it.why}</p>` : ''}</li>`;
      }
      return `<li class="titem">${head}<textarea rows="3" data-test="${k}" data-n="${it.n}" ${st.done ? 'readonly' : ''} aria-label="第 ${it.n} 題作答">${esc(st.a[it.n] || '')}</textarea>
        ${st.done ? `<div class="rub"><p><b>評分規準（由老師勾選給分）</b></p>${it.rubric.map((r, i) => `<label><input type="checkbox" data-rub="${k}" data-n="${it.n}" data-i="${i}" ${(st.r[it.n] || {})[i] ? 'checked' : ''}> ${r}</label>`).join('')}</div>` : ''}</li>`;
    }).join('');
    let result = '';
    if (st.done) {
      const sc = testScore(k);
      result = `<div class="result"><h3>作答結果：${sc.got}／${sc.total} 分</h3>
        <div class="tw"><table><thead><tr><th>學習目標與知識節點（06 細目）</th><th>得分</th><th>配分</th></tr></thead><tbody>${bp.rows.map((r, i) => `<tr><td>${r[0]}</td><td class="c">${(sc.byRow[i] || [0])[0]}</td><td class="c">${(sc.byRow[i] || [0, 0])[1]}</td></tr>`).join('')}</tbody></table></div>
        ${T.diag ? '<p class="muted small">前測是起點診斷，不公布答案、不列平時成績；上完三節課後再和後測比較。</p>' : ''}
        ${k === 'post' ? compareTests() : ''}
        <button type="button" class="tbtn" data-test-reset="${k}">清除作答，重新開始</button></div>`;
    }
    return `<div class="paper online"><header><h2>干涉與繞射　${T.name}（線上作答）</h2><p>${T.intro}</p></header><ol class="titems">${items}</ol>
      ${st.done ? result : `<div class="btnrow"><button type="button" class="tbtn primary lg" data-test-submit="${k}">交卷並計分</button></div><p class="muted small">選擇題自動計分；開放題交卷後由老師依規準勾選給分。作答只存在這台裝置的瀏覽器。</p>`}</div>`;
  }
  function compareTests() {
    const a = testScore('pre'), b = testScore('post');
    if (!a.done) return '<p class="muted small">尚未完成前測，無法比較。</p>';
    const pct = (x) => x && x[1] ? Math.round(x[0] / x[1] * 100) + '%' : '—';
    return `<h3>前測與後測比較</h3><div class="tw"><table><thead><tr><th>認知層次</th><th>前測得分率</th><th>後測得分率</th></tr></thead><tbody>
      ${D.levels.filter(l => a.byLv[l] || b.byLv[l]).map(l => `<tr><td>${l}</td><td class="c">${pct(a.byLv[l])}</td><td class="c">${pct(b.byLv[l])}</td></tr>`).join('')}
      <tr class="sum"><td>總分</td><td class="c">${a.got}／${a.total}</td><td class="c">${b.got}／${b.total}</td></tr></tbody></table></div>`;
  }
  const testMode = () => store.get('idw-testmode') || 'paper';
  function testBlock(k, note) {
    const m = testMode();
    return `${callout(note)}<div class="segbtn mode" role="group" aria-label="作答方式"><button type="button" data-testmode="paper" class="${m === 'paper' ? 'on' : ''}">紙本試卷（投影／列印）</button><button type="button" data-testmode="online" class="${m === 'online' ? 'on' : ''}">線上作答</button></div>
      ${blueprint(k)}${m === 'online' ? testOnline(k) : testPaper(k)}`;
  }

  /* ---------- 學習單預覽 ---------- */
  const wsPreview = n => `<p>學生以紙本作答。下方為 A4 版面預覽，按右上角「列印第 ${n} 節學習單」即可列印。</p><div class="wsprev">${worksheet(n)}</div>`;

  /* ---------- 整合數位：課程元素地圖 ---------- */
  function elementMap() {
    const L = (h, t) => `<a href="#/${h}">${t}</a>`;
    const rows = [
      ['教材文本', `各節「知識節點」課文：${L('l1/1', '01 波的疊加')}、${L('l2/4', '02 雙狹縫干涉')}、${L('l3/2', '03 單狹縫繞射')}、${L('l3/3', '04 薄膜干涉')}`, '01'],
      ['素材', `實拍照片、互動模擬、章首圖；${L('assets/1', '素材與授權')}、${L('assets/2', '需求腳本')}`, '07A、07B'],
      ['學習活動', `${L('l1/1', '第 1 節')}（3 段）、${L('l2/1', '第 2 節')}（5 段）、${L('l3/1', '第 3 節')}（5 段），依教案時間分段`, '02、03、05'],
      ['學習單', `${L('ws/1', '學習單')}：三節 A4 預覽與列印`, '03'],
      ['試題評量', `${L('test/1', '前測')}、${L('test/2', '隨堂測驗')}、${L('test/3', '後測')}：紙本列印與線上作答、細目得分、前後測比較`, '05、06'],
      ['AI 指引', `${L('ai/1', 'AI 指引')}：使用界線與追問規則；${L('l2/4', '第 2 節 ④ AI 追問')}（ACT01）`, '02、08、10'],
      ['教師引導', '教師模式：教案備註、教師提示、卡住時追問、教師備課頁', '02、05、10'],
      ['教師投影片', '每一段頁首的「投影片」按鈕：16:9 全螢幕，← → 換頁', '02'],
      ['整合數位', '以上元素整合在同一個網站，可投影、可列印、可離線開啟', '08']
    ];
    return `<div class="tw emap"><table><thead><tr><th>課程元素</th><th>在這本電子教科書的位置</th><th>來源文件</th></tr></thead><tbody>${rows.map(r => `<tr><th>${r[0]}</th><td>${r[1]}</td><td class="c">${r[2]}</td></tr>`).join('')}</tbody></table></div>`;
  }

  /* =========================================================
     學生閱讀補充：關鍵詞、重點整理、常見迷思、名詞解釋（皆取自 01、02、05、10 原文）
     ========================================================= */
  const GLOSS = [
    { t: '位移', l: 1, d: '某一時刻偏離平衡位置的程度。', src: '01' },
    { t: '振幅', l: 1, d: '週期振動中偏離平衡位置的最大程度。某一刻位移為零，不能據此認定振幅為零。', src: '01' },
    { t: '疊加原理', l: 1, d: '在理想線性介質中，同一位置、同一時刻的合位移等於各波位移之和。', src: '01、05' },
    { t: '完全建設性干涉', l: 1, d: '同一位置的兩列同頻率週期波振動步調相同，合振幅最大。', src: '01' },
    { t: '完全破壞性干涉', l: 1, d: '兩列波振幅相等且振動步調恰好相反，合振幅為零。', src: '01' },
    { t: '腹線與節線', l: 1, d: '振幅極大或極小的位置連成的線，位置穩定，不是向外移動的波前。', src: '05' },
    { t: '惠更斯原理', l: 2, d: '波面上各點可視為發出次波的波源，次波包絡形成新波面。', src: '01、02' },
    { t: '相干波源', l: 2, d: '頻率相同，並保持固定相位關係的波源；同一穩定單色光適當照明兩縫時，兩縫即為相干波源。', src: '01' },
    { t: '相位', l: 2, d: '描述週期振動進行到哪個階段。', src: '01' },
    { t: '時間平均光強度', l: 2, d: '眼睛無法追蹤光的快速振動，看到的是時間平均的光強度，因此形成亮紋與暗紋。', src: '01' },
    { t: '遠場', l: 3, d: '屏幕足夠遠，使縫內各處到同一觀察點的傳播方向可近似平行。', src: '01' },
    { t: '次波源分布', l: 3, d: '雙狹縫可近似為兩個分立次波源；單狹縫為縫內連續分布的次波源。', src: '02' },
    { t: '折射率', l: 3, d: '反映光在介質中的傳播速度。', src: '01' },
    { t: '薄膜干涉', l: 3, d: '透明薄膜上、下表面的反射光重疊所產生的干涉；結果與膜厚、折射率、觀察角度、波長及反射相位有關。', src: '01' }
  ];
  const SUMMARY = {
    1: ['在理想線性介質中，同一位置、同一時刻的合位移等於各波位移之和。', '兩列脈衝相遇時只是暫時重疊；相遇結束後，仍各自沿原方向傳播。', '位移是某一時刻的偏離，振幅是週期振動中的最大偏離；判斷振幅要看一段時間的起伏。', '兩個同頻率、相位關係固定的波源，形成位置穩定的腹線與節線。'],
    2: ['依惠更斯原理，兩條窄縫可視為兩個相干次波源。', '兩列光波同相到達處互相增強，形成亮紋；反相到達處互相減弱，等振幅時可完全相消，形成暗紋。', '屏幕呈現的是時間平均的光強度；暗紋不表示兩列光波都未到達。', '直進模型無法說明實拍中多條明暗交替的分布，這是光具有波動性的證據。'],
    3: ['單狹縫遠場圖樣：中央亮紋較寬較亮，兩側較窄、逐漸變弱；這不是狹縫影像的單純放大。', '雙狹縫與單狹縫的次波源分布不同，但都運用波的疊加。', '薄膜色彩來自上、下表面兩路反射光的干涉，不是顏料。', '干涉與繞射共同支持光在這些情境中具有波動行為；這不等於否定光的粒子性。']
  };
  const MYTHS = {
    1: [['「兩個波撞到後，會一起彈回去。」', '兩個脈衝相遇時位移暫時相加；通過後仍各自沿原方向傳播。'], ['「這一刻是零，所以振幅是零。」', '某一刻位移為零，不能據此認定振幅為零；要看完整週期的最大位移。']],
    2: [['「D 點是暗的，所以沒有光到達。」', '兩條狹縫的光都到達 D，反相疊加使合成振幅減小，才形成暗紋。'], ['「照片裡的光沿圓弧前進。」', '波面弧線是解釋用的模型，不是可見光路；實拍呈現的是屏幕上的亮度分布。']],
    3: [['「干涉和繞射的原理完全不同。」', '兩者都運用次波疊加；差別在次波源是兩個分立的，還是縫內連續分布的。'], ['「肥皂膜的顏色來自顏料。」', '顏色來自上、下表面兩路反射光的干涉，使不同波長增強或減弱。']]
  };
  const keywords = n => `<div class="kw"><span class="lbl">本節關鍵詞</span><dl>${GLOSS.filter(g => g.l === n).map(g => `<dt>${g.t}</dt><dd>${g.d}</dd>`).join('')}</dl></div>`;
  const recap = n => `<div class="recap"><span class="lbl">上一節重點回顧（第 ${n} 節）</span><ul>${SUMMARY[n].map(x => `<li>${x}</li>`).join('')}</ul></div>`;
  const lessonEnd = n => `<h2>本節重點整理</h2><ol class="sumlist">${SUMMARY[n].map(x => `<li>${x}</li>`).join('')}</ol>
    <h2>常見迷思</h2><div class="mythgrid">${MYTHS[n].map(([w, r]) => `<div class="mythcard"><p class="wrong"><span>常見說法</span>${w}</p><p class="right"><span>正確想法</span>${r}</p></div>`).join('')}</div>`;

  const L1 = D.lessons[0], L2 = D.lessons[1], L3 = D.lessons[2];
  const BOOK = [
    { id: 'home', group: '單元與整合', title: '單元總覽', segs: [
      { t: '干涉與繞射', html: () => `
        <div class="hero"><p class="lead">${D.unit.conclusion}</p>
          <ul class="chips"><li>高中一年級必修物理</li><li>${D.unit.periods}</li><li>4 個知識節點</li><li>5 個互動模擬</li><li>前測・隨堂・後測</li></ul>
          <a class="tbtn primary lg" href="#/l1/1">開始第 1 節　→</a></div>
        <h2>課程元素地圖</h2>${elementMap()}
        <div class="grid2">${D.unit.coreQuestions.map((q, i) => `<div class="coreq"><span class="lbl">核心問題 ${i + 1}</span><p>${q}</p></div>`).join('')}</div>
        <h2>學習路徑</h2>
        <ol class="path">${D.unit.path.map(p => `<li><b>${p.k}</b><span>第 ${p.l} 節</span></li>`).join('')}</ol>
        <p>每一節都依「預測 → 觀察（先看實拍）→ 模型解釋 → 論證 → 修訂」進行。</p>
        <h2>三節課</h2>
        ${table(['節次', '本節功能', '核心問題', '教材／活動', '學生主要產出'], D.lessons.map(L => [`<a href="#/l${L.n}/1">第 ${L.n} 節　${L.title}</a>`, L.role, L.q, L.material, L.product]))}
        <h2>四個知識節點</h2>
        ${table(['節點', '核心知識', '銜接依據'], D.nodes.map(n => [`${n.n}　${n.title}`, n.core, n.bridge]))}
        <h2>證據的三種身分</h2>
        <div class="grid3"><div>${B.real}<p>真實光學觀察，是支持結論的主要證據，須可回查來源。</p></div><div>${B.model}<p>用來解釋的波前、次波源與理想圖樣；不能取代實拍。</p></div><div>${B.analog}<p>水波可直接看見起伏，用來類比；不是光的證據。</p></div></div>
        <h2>學習目標</h2><ol class="sumlist">${D.unit.goals.map(g => `<li>${g.t}</li>`).join('')}</ol>
        <h2>單元資料</h2>
        ${dl([['適用對象', D.unit.audience], ['節數', D.unit.periods], ['先備知識', D.unit.prior], ['內容範圍', D.unit.scope], ['學習表現', D.unit.performance.map(p => `${p.code} ${p.t}`).join('；')], ['學習內容', D.unit.content.map(p => `${p.code} ${p.t}`).join('；')], ['設計者', `${D.unit.designer}（${D.unit.version}）`]])}
        ${tip('學習目標與評量對應（02）', table(['序', '學習目標', '可觀察證據', '達成規準'], D.unit.goals.map(g => [g.n, g.t, g.ev, g.ok])) + dl([['設計理念', D.unit.idea], ['實施條件', D.unit.conditions], ['教學準備', D.unit.prep], ['工具與 AI', D.unit.ai], ['替代方案', D.unit.fallback]]))}` }
    ] },
    { id: 'l1', group: '學習活動與教材文本', lesson: 1, title: `第 1 節　${L1.title}`, segs: [
      { t: '繩波疊加', time: L1.timeline[0].t, html: () => `${lessonIntro(1)}${keywords(1)}${tnote(L1, 0)}
        ${callout(`<b>先備：</b>位移、振幅、週期。<b>位移</b>是某一時刻偏離平衡位置的程度；<b>振幅</b>是週期振動中的最大偏離。`)}
        ${core('C1')}
        <h2>預測</h2>${Q('L1Q1')}${Q('L1Q2')}${ladder('D1')}
        <h2>觀察</h2>${sim('superposition')}
        <figure class="figbox">${compFigure()}<figcaption>${B.model} 07B 比較圖：上下分區，避免把分波與合成繩形誤認成三條繩子；兩欄共用相同刻度。</figcaption></figure>
        <h2>解釋</h2>${Q('L1Q3')}${reading('N01', [0, 1, 2])}` },
      { t: '水波干涉', time: L1.timeline[1].t, html: () => `${tnote(L1, 1)}${core('C2')}
        <h2>預測</h2>${Q('L1Q4')}
        <h2>觀察</h2>${sim('ripple')}${Q('L1Q5')}${Q('L1Q6')}${ladder('D2')}
        ${reading('N01')}` },
      { t: '腹線、節線與反思', time: L1.timeline[2].t, html: () => `${tnote(L1, 2)}
        ${callout('<b>命名：</b>振幅極大的位置連成<b>腹線</b>，振幅極小的位置連成<b>節線</b>。它們位置穩定，<b>不是向外移動的波前</b>。', 'key')}
        <h2>論證</h2>${Q('L1Q7')}<h2>反思</h2>${Q('L1Q8')}
        ${lessonEnd(1)}
        ${callout('<b>下一節：</b>水波的「振幅增減」，在光上會變成什麼？第 2 節把它連到<b>光的明暗</b>。')}` }
    ] },
    { id: 'l2', group: '學習活動與教材文本', lesson: 2, title: `第 2 節　${L2.title}`, segs: [
      { t: '修訂水波 CER', time: L2.timeline[0].t, html: () => `${lessonIntro(2)}${recap(1)}${keywords(2)}${tnote(L2, 0)}${Q('L2W')}
        ${callout('<b>銜接：</b>水波的振幅增減，本節要連到<b>光的明暗</b>。')}` },
      { t: '預測', time: L2.timeline[1].t, html: () => `${tnote(L2, 1)}
        <figure class="figbox">${setupFigure('double')}</figure>
        <div class="grid2">${photo(P2 + '光凳器材組_Waifer-X_Cuesta-College_CC-BY-2.0.jpg', '光凳器材組', 'device', '實驗前器材辨認；不宣稱照片為本次實驗組。')}${photo(P2 + '光凳實際架設_Cantons-de-lEst_CC-BY-SA-4.0.jpg', '光凳實際架設', 'device', '建立光源、狹縫、屏幕的空間配置概念。')}</div>
        ${callout('一束穩定紅色雷射光通過相近的雙狹縫，遠方屏幕會出現什麼分布？本節先作定性預測。<br><span class="muted">雷射由教師操作，不直視、不指向他人或鏡面。</span>')}
        ${Q('L2Q1')}${core('C3')}` },
      { t: '觀察與比較', time: L2.timeline[2].t, html: () => `${tnote(L2, 2)}
        ${photo(P2 + '雙狹縫干涉_紅光實拍_Bryan-Tong-Minh_PD.jpg', '632.8 nm 紅光雙狹縫實拍', 'real', '本節觀察的主要證據；先於理想模型呈現。', true)}
        ${callout('先記錄屏幕實際的亮暗分布，再與 Q1 的預測比較。模擬只協助辨認規律，不能取代實拍。')}
        ${Q('L2Q2')}${Q('L2Q3')}${ladder('D4')}
        <h2>用模型比較</h2>${sim('doubleslit')}` },
      { t: '解釋亮暗', time: L2.timeline[3].t, html: () => `${tnote(L2, 3)}${reading('N02')}${core('C4')}
        ${sim('doubleslit')}${Q('L2Q4')}${ladder('D3')}
        <h2>AI 追問（ACT01）</h2>${aiPanel()}` },
      { t: '比較與統整', time: L2.timeline[4].t, html: () => `${tnote(L2, 4)}
        ${callout('回看第 1 節水波紀錄，以及本節 Q2 的觀察與 Q4 的解釋。區分真實觀察與模型，不新增公式。')}
        ${Q('L2Q5')}${Q('L2Q6')}
        ${lessonEnd(2)}
        ${callout('<b>下一節：</b>由<b>兩個</b>次波源，推進到縫內<b>許多</b>次波源。')}` }
    ] },
    { id: 'l3', group: '學習活動與教材文本', lesson: 3, title: `第 3 節　${L3.title}`, segs: [
      { t: '修訂光的 CER', time: L3.timeline[0].t, html: () => `${lessonIntro(3)}${recap(2)}${keywords(3)}${tnote(L3, 0)}${Q('L3W')}
        ${callout('<b>銜接：</b>由兩個次波源，推進到縫內許多次波源。')}` },
      { t: '單狹縫與雙狹縫', time: L3.timeline[1].t, html: () => `${tnote(L3, 1)}
        <figure class="figbox">${setupFigure('single')}</figure>
        <div class="grid2">${photo(P3 + '可調式單狹縫器_Jan-Krieger_CC-BY-SA-3.0.jpg', '可調式單狹縫器', 'device', '器材辨認；照片尺度不代表課堂狹縫尺度。')}${photo(P3 + '光凳實際架設_Cantons-de-lEst_CC-BY-SA-4.0.jpg', '光凳實際架設', 'device', '單狹縫實驗的器材配置參照。')}</div>
        <h2>先比實拍</h2>
        <div class="grid2">${photo(P3 + '單狹縫繞射_藍光雷射_Xyqorophibian_CC-BY-SA-4.0.jpg', '單狹縫繞射（藍光雷射）實拍', 'real', '', true)}${photo(P2 + '雙狹縫干涉_紅光實拍_Bryan-Tong-Minh_PD.jpg', '雙狹縫干涉（紅光）實拍', 'real', '', true)}</div>
        <h2>再比次波源分布</h2>${sim('slits')}
        ${Q('L3Q1')}${core('C5')}${ladder('D5')}${reading('N03')}` },
      { t: '薄膜的色彩', time: L3.timeline[2].t, html: () => `${tnote(L3, 2)}
        <div class="grid3">${photo(P3 + '肥皂膜薄膜干涉_Yaroslav-Ulyushin_CC-BY-4.0.jpg', '肥皂膜', 'real', '膜厚不均，色彩分布不同。')}${photo(P3 + '肥皂泡薄膜干涉_Pksois23_CC-BY-SA-4.0.jpg', '肥皂泡')}${photo(P3 + '水面油膜_gambier20_CC-BY-2.0.jpg', '水面油膜', 'real', '連結上下界面反射光。')}</div>
        ${sim('thinfilm')}${Q('L3Q3')}${core('C6')}${reading('N04', [0, 1, 2])}
        <div class="grid2">${photo(P3 + '一般鏡片與抗反射鏡片_Maximilian-Schoenherr_CC0.jpg', '一般鏡片與抗反射鏡片', 'real', '在設計的波長與角度範圍內降低反射。')}${photo(PX + '牛頓環_Ulfbastel_PD.jpg', '牛頓環', 'ext', '與薄空氣膜的干涉有關。')}</div>
        ${classify()}` },
      { t: '光的波動性論證', time: L3.timeline[3].t, html: () => `${tnote(L3, 3)}${core('C7')}
        <div class="grid2">${photo(P2 + '雙狹縫干涉_紅光實拍_Bryan-Tong-Minh_PD.jpg', '雙狹縫干涉（紅光）實拍')}${photo(P3 + '單狹縫繞射_藍光雷射_Xyqorophibian_CC-BY-SA-4.0.jpg', '單狹縫繞射（藍光雷射）實拍')}</div>
        ${Q('L3Q5a')}
        <article class="reading"><h2><span class="nn">知識節點 04</span>單元統整</h2><p>${D.nodes[3].body[3]}</p><p class="cond"><b>成立條件：</b>${D.nodes[3].conditions}</p></article>` },
      { t: '反思', time: L3.timeline[4].t, html: () => `${tnote(L3, 4)}${Q('L3Q5b')}
        ${lessonEnd(3)}
        ${callout('課後：<a href="#/test/2">第 3 節隨堂測驗</a>（10～12 分鐘）；三節課結束後施測<a href="#/test/3">後測</a>。')}` }
    ] },
    { id: 'wrap', group: '學習活動與教材文本', title: '單元統整', segs: [
      { t: '一個原理，四種現象', html: () => `<p class="lead">${D.unit.conclusion}</p>
        <p>所有現象都回到同一件事：<b>同一位置、同一時刻的波疊加</b>，振動步調決定增強或減弱。</p>
        ${table(['現象', '說明', '身分'], [['繩波', '兩脈衝位移相加；通過後各自前進。', B.model], ['水波', '同調波源 → 穩定的腹線與節線。', B.analog], ['雙狹縫', '兩個分立次波源 → 明暗交替。', B.real], ['單狹縫・薄膜', '連續次波源／兩路反射光 → 繞射圖樣與色彩。', B.real]])}
        <h2>哪些是證據？哪些是模型？</h2>
        ${table(['素材', '身分', '能說明什麼', '不能說明什麼'], [['雙狹縫紅光實拍', B.real, '屏幕上多條明暗交替、左右近似對稱。', '不直接顯示波面或相位。'], ['單狹縫藍光實拍', B.real, '中央亮紋較寬較亮，兩側漸弱。', '不是狹縫的放大影像。'], ['肥皂膜、油膜照片', B.real, '透明薄膜呈現彩色區帶。', '照片本身不顯示兩路反射光。'], ['次波模型、波前圖、理想圖樣', B.model, '用相位與疊加解釋亮暗。', '波前弧線不是可見光路；不能取代實拍。'], ['水波模擬', B.analog, '直接看到起伏，建立疊加與腹線節線概念。', '不是光的證據；水面位移 ≠ 屏幕光強。']])}
        ${callout('<b>結論的界限：</b>干涉與繞射支持光在這些情境中具有波動行為；這<b>不等於否定光的粒子性</b>，也不能據此說明光的全部性質。', 'key')}` },
      { t: '迷思判斷', html: () => `<p>判斷每一句是對還是錯，並說出理由。（取自題目卡的常見迷思與學生語句）</p>
        <ol class="myths">${D.mythQuiz.map((m, i) => { const rid = 'myth' + i; return `<li><p>${m.s}</p><span class="t-only">${revealed.has(rid) ? `<span class="ans"><b>${m.a ? '對' : '錯'}</b>　${m.why}<span class="muted">（${m.src}）</span></span>` : `<button type="button" class="tbtn sm" data-show="${rid}">揭示答案</button>`}</span></li>`; }).join('')}</ol>` },
      { t: '名詞解釋', html: () => `<p>本單元的關鍵名詞，依出現的節次排列。說明取自核心教材文本（01）與教案（02）。</p>
        ${[1, 2, 3].map(n => `<h2>第 ${n} 節　${D.lessons[n - 1].title}</h2><dl class="gloss">${GLOSS.filter(g => g.l === n).map(g => `<dt>${g.t}</dt><dd>${g.d}<span class="muted small">（${g.src}）</span></dd>`).join('')}</dl>`).join('')}` }
    ] },
    { id: 'ws', group: '學習單', title: '學習單', segs: [1, 2, 3].map(n => ({ t: `第 ${n} 節學習單`, ws: n, html: () => wsPreview(n) })) },
    { id: 'ai', group: 'AI 指引', title: 'AI 指引', segs: [
      { t: 'AI 使用界線', html: () => `<p class="lead">AI 在本單元只負責<b>追問</b>，不代答。學生要先自己預測、觀察與解釋，AI 才在解釋階段協助查核證據。</p>
        ${table(['學習階段', 'AI 可以做', 'AI 不可以做'], [['預測', '請學生寫下理由', '揭露答案或屏幕圖樣'], ['觀察', '請學生描述看到的特徵、標示資料來源', '替學生解釋現象'], ['解釋', '一次問一個問題，引導連到相位、疊加與證據', '給出可直接繳交的完整答案'], ['論證與反思', '請學生說明採納或拒絕 AI 回饋的理由', '代替學生下結論']])}
        ${dl([['依據（02）', D.unit.ai], ['替代方案（02）', D.unit.fallback], ['評量對應（06）', '前測與後測第 6 題「查核 AI 回饋的證據來源」（評鑑層次）。'], ['反思（02）', '第 3 節 Q5②：若用過 AI，寫下採納或拒絕了哪些回饋、理由是什麼。']])}
        ${callout('<b>學生使用 AI 的三個提醒：</b>① 先寫自己的答案再問 AI；② AI 的說法要回到實拍或模型查核；③ 寫下你採納或拒絕的理由。', 'key')}` },
      { t: '追問規則與範例', html: () => { const P = D.plan08; return `<p>依 08 規劃，第 2 節 Q4「解釋雙狹縫亮暗紋」為數位活動 ACT01，採教材內 AI 對話。<a href="#/l2/4">前往第 2 節 ④ 使用 AI 追問 →</a></p>
        ${dl([['使用模式', P.ai.mode], ['啟動條件', P.ai.trigger], ['帶入資料', P.ai.input], ['回覆與修訂', P.ai.reply], ['停止與備援', P.ai.stop]])}
        <h2>回應檢查例</h2>${table(['學生輸入', '可接受的引導', '不應出現的回覆'], P.ai.examples.map(e => [e.in, e.good, e.bad]))}
        <h2>分層追問（10）</h2><p>AI 與老師使用同一套分層提示：L1 釐清想法 → L2 回看證據 → L3 連結說明，一次只給一層。</p>
        ${table(['提示層次', '提問或行動', '對照材料'], D.ladders.D3.steps.map(s => [s.lv, s.q, s.mat]))}
        <p class="muted small">本網站的 AI 追問使用離線規則庫（不連外、不需 API 金鑰），依上述規則判斷常見錯誤（暗紋等於沒有光、相位判斷錯誤、把模型當實拍、缺少觀察證據）並逐層追問。08 引用的完整「AI 回應與診斷規範」（A01）本次未附。</p>`; } },
      { t: '數位整合與驗收', html: () => { const P = D.plan08; return `<h2>教材與素材對照</h2>${table(['編號', '教材位置', '檔案／素材', '使用方式'], P.materials.map(m => [m.id, m.where, m.file, m.how]))}
        <h2>學生操作流程</h2>${table(['步驟', '呈現內容', '學生操作', '系統回應與下一步', '需留紀錄'], P.flow.map(f => [f.s, f.show, f.op, f.resp, f.rec]))}
        <h2>學習紀錄</h2><p>${P.records}　本網站可在 AI 追問面板按「下載本次紀錄」取得 JSON。</p>
        <h2>驗收情境</h2>${table(['序', '測試情境', '預期結果'], P.tests.map((t, i) => [i + 1, t.t, t.expect]))}`; } }
    ] },
    { id: 'test', group: '試題評量', title: '前測・隨堂・後測', segs: [
      { t: '前測', html: () => testBlock('pre', '教學前的起點診斷，不列平時成績。依 06 雙向細目表編寫的示範題，正式施測前請命題與審題教師審訂或替換。') },
      { t: '第 3 節隨堂測驗', html: () => testBlock('quiz3', '第 3 節「光的繞射與生活應用」課後施測。依 06 雙向細目表編寫的示範題，正式施測前請命題與審題教師審訂或替換。') },
      { t: '後測', html: () => testBlock('post', '完成三節課後施測，可和前測比較。依 06 雙向細目表編寫的示範題，正式施測前請命題與審題教師審訂或替換。') }
    ] },
    { id: 'extend', group: '素材與延伸', title: '延伸學習', segs: [
      { t: '三階段學習進程與資源', html: () => `<p>高一先用現象圖；高中量化及大一內容依學生先備選讀。</p>
        ${table(['規劃面向', ...D.progression.cols], D.progression.rows)}
        <h2>延伸資源</h2>
        ${[1, 2].map(s => `<h3>${s === 1 ? '第一進階年段：高中量化' : '第二進階年段：大一波動光學'}</h3>${table(['資源', '內容摘要', '來源', '用途／先備'], D.resources.filter(r => r.stage === s).map(r => [r.url ? `<a href="${r.url}" target="_blank" rel="noopener">${r.t}</a>` : r.t, r.d, r.src, `${r.use}；先備：${r.pre}`]))}`).join('')}` }
    ] },
    { id: 'assets', group: '素材與延伸', title: '素材與授權', segs: [
      { t: '模擬與照片', html: () => `<h2>互動模擬（本教材以 Canvas 重新實作，皆為模型示意）</h2>
        ${table(['原檔（07A）', '節次與用途', '原需求與來源'], D.sims.map(s => [s.file, `第 ${s.lesson} 節：${s.use}`, s.need]))}
        <p class="muted small">另新增「單狹縫與雙狹縫」比較模擬，用於第 3 節。</p>
        <h2>實拍照片（Wikimedia Commons）</h2>
        ${table(['照片', '用途', '作者｜授權', '來源'], D.assets.filter(a => D.photoPages[a.path]).map(a => [`<img class="thumb" src="${photoUrl(a.path)}" alt="" loading="lazy"> ${a.path.split('/').pop().split('_')[0]}`, a.use, a.src.replace('｜Wikimedia', ''), `<a href="${D.photoPages[a.path]}" target="_blank" rel="noopener">Commons</a>`]))}
        <h2>本教材自製圖</h2>
        ${table(['07A 素材', '本電子教科書的呈現方式'], Object.entries(D.redo).map(([k, v]) => [k, v.note.replace('首頁「水波槽」主視覺', '單元總覽頁').replace(/SIM 0\d /g, '').replace('暗房', '雙狹縫次波模型').replace('拉狹縫', '單狹縫與雙狹縫模擬').replace('吹泡泡', '薄膜干涉模擬').replace('水波槽', '水波槽模擬')]))}
        <p class="muted small">CC BY-SA 照片的衍生使用請沿用相同授權。</p>` },
      { t: '需求腳本（07B）', html: () => `<h2>圖片：${D.figureSpec.title}</h2><ul>${D.figureSpec.items.map(x => `<li>${x}</li>`).join('')}</ul>
        <figure class="figbox">${compFigure()}</figure><p><b>易誤解處：</b></p><ul>${D.figureSpec.pitfalls.map(x => `<li>${x}</li>`).join('')}</ul>
        <h2>動畫：兩個脈衝相遇（36 秒）</h2>
        ${table(['鏡號', '時間', '畫面', '旁白與字幕', '動作與轉場'], D.storyboard.map(s => [s.id, `${s.t[0]}–${s.t[1]} 秒`, s.scene, s.say, s.act]))}
        <p class="muted small">第 1 節繩波模擬中的「36 秒分鏡動畫」依此腳本製作。</p>
        <h2>模擬參數：可調脈衝高度的疊加模擬</h2>
        ${table(['參數', '權限', '預設值', '範圍', '作用與限制'], D.simParams)}` }
    ] },
    { id: 'teacher', group: '教師引導', title: '教師備課', teacherOnly: true, segs: [
      { t: '教案總表', html: () => `<h2>學習目標與評量對應</h2>${table(['序', '學習目標', '可觀察證據', '達成規準'], D.unit.goals.map(g => [g.n, g.t, g.ev, g.ok]))}
        ${D.lessons.map(L => `<h2>第 ${L.n} 節　${L.title}（${L.time}）</h2><p>${L.bridge}　產出與教材：${L.output}</p>${table(['時間', '教師活動與提問', '學生活動與預期表現', '評量／證據', '教材／備註'], L.timeline.map(r => [r.t, r.teacher, r.student, r.ev, r.mat]))}${dl([['專業說明', L.pro], ['條件與誤解', L.caution]])}`).join('')}
        <h2>評量與學習紀錄</h2>${table(['評量時機', '學生任務／題目', '判斷標準', '記錄位置'], D.assessPlan.map(a => [a.when, a.task, a.rule, a.where]))}
        <h2>附件與交付</h2>${table(['序', '附件／素材', '用途', '作者／來源授權', '位置'], D.attachments.map(a => [a.n, a.name, a.use, a.src, a.loc]))}
        <p><b>課前交付檢核：</b>${D.delivery.map(x => `□ ${x}`).join('　')}</p>` },
      { t: '核心題目卡', html: () => `${dl([['主要學習目標', D.cardsMeta.goal], ['內容範圍與邊界', D.cardsMeta.scope], ['題數', D.cardsMeta.count], ['主要功能', D.cardsMeta.funcs], ['使用階段', D.cardsMeta.stages], ['學生證據', D.cardsMeta.evidence]])}
        ${D.cards.map(c => `<div class="card"><h3>${c.id}　第 ${c.lesson} 節・${c.stage}・${c.func}</h3><p class="big">${c.q}</p>${dl([['學習目標', c.goal], ['核心概念', c.concepts], ['預期證據', c.evidence], ['保存', c.keep], ['答案要素', c.answer], ['常見迷思', c.mis], ['達成', c.crit.ok], ['發展中', c.crit.dev], ['待支持', c.crit.need], ['條件核對', c.ref || '']])}</div>`).join('')}` },
      { t: '學習困難與分層提示', html: () => `<p>${'一次給一層提示，依學生回應調整。學生語句為情境示範，非實測紀錄。'}</p>
        ${table(['節次', '學習困難', '學生表現', '引導方式', '改善判準'], D.difficulties.map(d => [`第 ${d.lesson} 節`, d.t, d.say, d.guide, d.ok]))}
        ${Object.values(D.ladders).map(L => `<h2>${L.title}（${L.where}）</h2><p><b>學生表現：</b>${L.show}<br><b>學習重點：</b>${L.focus}</p>${table(['提示層次', '提問或行動', '對照材料'], L.steps.map(s => [s.lv, s.q, s.mat]))}`).join('')}
        <p class="muted small">設計參考：教育部診斷教學案例（2020）、國教院自然科補充教材示例（2013）。本表依教材需求自編，非教育部制式表單。</p>` }
    ] }
  ];

  /* ---------- 章首圖：只用不會劇透的照片（雙狹縫、單狹縫實拍留到觀察時才揭示） ---------- */
  function moire() {
    const ring = (cx, cy) => Array.from({ length: 34 }, (_, k) => `<circle cx="${cx}" cy="${cy}" r="${14 + k * 16}"/>`).join('');
    return `<svg viewBox="0 0 1000 260" preserveAspectRatio="xMidYMid slice" role="img" aria-label="兩個波源的同心圓波前（模型示意）"><rect width="1000" height="260" fill="#173f46"/>
      <g fill="none" stroke="#9fd3d9" stroke-width="5" opacity=".55">${ring(440, 130)}</g><g fill="none" stroke="#9fd3d9" stroke-width="5" opacity=".55">${ring(560, 130)}</g>
      <circle cx="440" cy="130" r="7" fill="#fff"/><circle cx="560" cy="130" r="7" fill="#fff"/></svg>`;
  }
  const COVERS = {
    home: [P3 + '肥皂泡薄膜干涉_Pksois23_CC-BY-SA-4.0.jpg', '肥皂泡上的薄膜干涉色彩', 'real'],
    l1: [null, '兩個波源的同心圓波前：重疊處形成疊紋', 'model'],
    l2: [P2 + '光凳實際架設_Cantons-de-lEst_CC-BY-SA-4.0.jpg', '光凳上的光學實驗架設', 'device'],
    l3: [P3 + '水面油膜_gambier20_CC-BY-2.0.jpg', '水面油膜的彩色區帶', 'real'],
    wrap: [PX + '牛頓環_Ulfbastel_PD.jpg', '牛頓環：薄空氣膜的干涉', 'ext'],
    extend: [PX + '望遠鏡繞射尖峰_ESA-Hubble_CC-BY-4.0.jpg', '望遠鏡影像中的繞射尖峰（尖峰不是恆星真實外形）', 'ext']
  };
  function cover(id) {
    const cv = COVERS[id]; if (!cv) return '';
    const [path, cap, kind] = cv, k = kind === 'real' ? B.real : kind === 'device' ? B.device : kind === 'ext' ? B.ext : B.model;
    const a = path ? (D.assets.find(x => x.path === path) || { src: '' }) : { src: '本教材自製' }, page = path && D.photoPages[photoPath(path)];
    return `<figure class="cover">${path ? `<img src="${photoUrl(path)}" alt="${esc(cap)}">` : moire()}
      <figcaption>${k} ${esc(cap)}<span>${esc(a.src.replace('｜Wikimedia', ''))}${page ? ` · <a href="${page}" target="_blank" rel="noopener">來源</a>` : ''}</span></figcaption></figure>`;
  }

  /* ---------- 路由與畫面 ---------- */
  const flat = () => BOOK.filter(c => !c.teacherOnly || isTeacher()).flatMap(c => c.segs.map((s, i) => ({ c, i })));
  const isTeacher = () => document.body.classList.contains('teacher');
  function parse() { const m = location.hash.match(/^#\/(\w+)(?:\/(\d+))?/); const c = BOOK.find(x => x.id === (m && m[1])) || BOOK[0]; return { c, i: Math.min(c.segs.length, Math.max(1, +(m && m[2]) || 1)) - 1 }; }
  function toc(cur) {
    let g = '';
    $('#toc').innerHTML = `<ol class="toc">${BOOK.map(c => {
      const grp = c.group !== g ? `<li class="grp${c.teacherOnly ? ' t-only' : ''}">${(g = c.group)}</li>` : '';
      const name = c.lesson ? `<small>第 ${c.lesson} 節</small>${D.lessons[c.lesson - 1].title}` : c.title;
      return `${grp}<li class="ch${c === cur.c ? ' cur' : ''}${c.teacherOnly ? ' t-only' : ''}"><a href="#/${c.id}/1">${name}</a>${c.segs.length > 1 ? `<ol>${c.segs.map((s, i) => `<li class="${c === cur.c && i === cur.i ? 'on' : ''}"><a href="#/${c.id}/${i + 1}">${c.lesson ? `<span class="sn">${NUM[i]}</span>` : ''}<span class="st">${s.t}</span>${s.time ? `<span class="tm">${s.time}</span>` : ''}</a></li>`).join('')}</ol>` : ''}</li>`;
    }).join('')}</ol>`;
    const on = $('#toc li.on') || $('#toc li.ch.cur'); if (on) on.scrollIntoView({ block: 'nearest' });
  }
  function render() {
    const cur = parse(), { c, i } = cur, s = c.segs[i];
    toc(cur);
    const list = flat(), k = list.findIndex(x => x.c === c && x.i === i), prev = list[k - 1], next = list[k + 1];
    const nm = x => `${x.c.lesson ? `第 ${x.c.lesson} 節 ` : x.c.segs.length > 1 ? x.c.title + '：' : ''}${x.c.lesson ? NUM[x.i] + ' ' : ''}${x.c.segs[x.i].t}`;
    const blocked = c.teacherOnly && !isTeacher();
    $('#page').innerHTML = `${i === 0 && !blocked ? cover(c.id) : ''}<header class="seg-head"><p class="crumb">${c.title}${c.segs.length > 1 ? `　${i + 1}／${c.segs.length}` : ''}</p>
        <h1>${c.lesson ? `<span class="no">${NUM[i]}</span>` : ''}${s.t}${s.time ? `<span class="time">${s.time}</span>` : ''}</h1>
        <div class="head-tools">${blocked ? '' : '<button type="button" class="tbtn sm primary" data-deck-open title="以 16:9 投影片播放這一段">▶ 投影片</button>'}${c.lesson || s.ws ? `<button type="button" class="tbtn sm" data-print-ws="${c.lesson || s.ws}">列印第 ${c.lesson || s.ws} 節學習單</button>` : c.id === 'test' && testMode() === 'paper' ? '<button type="button" class="tbtn sm" data-print-page>列印本份試卷</button>' : ''}</div></header>
      <div class="seg-body">${blocked ? callout('這一頁是教師備課內容，請開啟右上角的「教師模式」。') : s.html()}</div>
      <nav class="pager">${prev ? `<a href="#/${prev.c.id}/${prev.i + 1}" class="prev"><small>← 上一段</small>${nm(prev)}</a>` : '<span></span>'}${next ? `<a href="#/${next.c.id}/${next.i + 1}" class="next"><small>下一段 →</small>${nm(next)}</a>` : '<span></span>'}</nav>`;
    $$('[data-sim]', $('#page')).forEach(el => SIMS[el.dataset.sim](el));
    bindAI($('#page'));
    document.title = `${c.segs.length > 1 ? s.t + '｜' : ''}${c.title}｜干涉與繞射`;
    $('#page').scrollTop = 0; window.scrollTo(0, 0);
    document.body.classList.remove('toc-open');
  }

  /* =========================================================
     教師投影片：由目前這一段自動產生 16:9 投影片（不含教師提示）
     ========================================================= */
  let deck = null;
  function buildSlides() {
    const head = $('#page .seg-head'), body = $('#page .seg-body'), slides = [];
    const clean = el => { const c = el.cloneNode(true); $$('.t-only, details.tip, .tnote, .qbody > .muted.small, script, [data-sim]', c).forEach(x => x.parentNode.removeChild(x)); return c.outerHTML; };
    slides.push({ html: `<div class="s-title"><p class="s-crumb">${$('.crumb', head).textContent}</p><h1>${$('h1', head).innerHTML}</h1><p class="s-brand">干涉與繞射｜高一物理</p></div>` });
    let pend = '';
    const push = html => { slides.push({ html: `${pend ? `<h3 class="s-h">${pend}</h3>` : ''}${html}` }); pend = ''; };
    [...body.children].forEach(el => {
      if (el.matches('.t-only, details.tip, .tnote, .wsprev')) return;
      if (el.matches('h2')) { pend = el.textContent; return; }
      if (el.matches('[data-sim]')) { slides.push({ sim: el.dataset.sim, h: pend }); pend = ''; return; }
      if (el.matches('.intro')) return push(`<div class="s-core"><span>本節核心問題</span><p>${$('.big', el).textContent}</p></div>`);
      if (el.matches('.coreq')) return push(`<div class="s-core"><span>${$('.lbl', el).textContent}</span><p>${$('p', el).textContent}</p></div>`);
      if (el.matches('.hero')) return push(`<div class="s-core"><p>${$('.lead', el).textContent}</p></div>`);
      if (el.matches('.reading')) { const h = $('h2', el); return push(`<div class="s-read"><span>${$('.nn', el).textContent}</span><h2>${h.lastChild.textContent}</h2>${$('.keyline', el) ? `<p class="keyline">${$('.keyline', el).innerHTML}</p>` : ''}${$('.cond', el) ? `<p class="cond">${$('.cond', el).innerHTML}</p>` : ''}</div>`); }
      if (el.matches('.aibox')) return push('<div class="s-core"><span>AI 追問（ACT01）</span><p>完成 Q4 的選項與解釋後，可請 AI 一次追問一個問題；AI 不給答案。</p></div>');
      push(clean(el));
    });
    return slides;
  }
  function fitSlide() { if (!deck) return; const box = $('.s-in', deck.el), z = $('.s-z', box); if (z) z.style.zoom = (box.clientWidth / 1000).toFixed(3); }
  function showSlide(i) {
    const d = deck; d.i = Math.max(0, Math.min(d.slides.length - 1, i));
    const s = d.slides[d.i], box = $('.s-in', d.el);
    box.className = 's-in' + (s.sim ? ' sim-slide' : '');
    box.innerHTML = s.sim ? `${s.h ? `<h3 class="s-h">${s.h}</h3>` : ''}<div class="s-sim"></div>` : `<div class="s-z">${s.html}</div>`;
    if (s.sim) SIMS[s.sim]($('.s-sim', box)); else fitSlide();
    $('.deck-n', d.el).textContent = `${d.i + 1} ／ ${d.slides.length}`;
  }
  function openDeck() {
    const el = document.createElement('div'); el.id = 'deck';
    el.innerHTML = `<div class="slide"><div class="s-in"></div></div><div class="deck-bar"><button type="button" class="tbtn" data-deck="prev" aria-label="上一張">←</button><span class="deck-n"></span><button type="button" class="tbtn" data-deck="next" aria-label="下一張">→</button><span class="deck-tip">← → 換頁・Esc 離開</span><button type="button" class="tbtn" data-deck="close">離開投影片</button></div>`;
    document.body.appendChild(el); document.body.classList.add('deck-on');
    deck = { el, slides: buildSlides(), i: 0, wasFull: false };
    showSlide(0);
    if (el.requestFullscreen) el.requestFullscreen().catch(() => {});
  }
  function closeDeck() {
    if (!deck) return; const el = deck.el; deck = null; el.parentNode.removeChild(el); document.body.classList.remove('deck-on');
    if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  }
  document.addEventListener('fullscreenchange', () => {
    if (!deck) return;
    if (document.fullscreenElement === deck.el) { deck.wasFull = true; setTimeout(fitSlide, 60); }
    else if (!document.fullscreenElement && deck.wasFull) closeDeck();
  });
  window.addEventListener('resize', fitSlide);

  /* ---------- 事件 ---------- */
  const rerender = () => { const y = window.scrollY; render(); window.scrollTo(0, y); };
  document.addEventListener('click', e => {
    const dk = e.target.closest('[data-deck]');
    if (dk) { const a = dk.dataset.deck; if (a === 'close') closeDeck(); else showSlide(deck.i + (a === 'next' ? 1 : -1)); return; }
    if (e.target.closest('[data-deck-open]')) { openDeck(); return; }
    if (e.target.closest('[data-ai-toggle]')) { store.set('idw-ai', aiOn() ? '0' : '1'); rerender(); return; }
    const tm = e.target.closest('[data-testmode]');
    if (tm) { store.set('idw-testmode', tm.dataset.testmode); rerender(); return; }
    const ts = e.target.closest('[data-test-submit]');
    if (ts) { const k = ts.dataset.testSubmit, st = testState(k); const miss = D.tests[k].items.filter(it => it.type === 'mc' && st.a[it.n] === undefined).length; if (miss && !confirm(`還有 ${miss} 題選擇題沒作答，確定交卷？`)) return; st.done = true; testSave(k, st); rerender(); return; }
    const tr = e.target.closest('[data-test-reset]');
    if (tr) { if (!confirm('清除這份測驗的作答與給分？')) return; store.set('idw-test-' + tr.dataset.testReset, ''); rerender(); return; }
    const r = e.target.closest('[data-reveal]');
    if (r) { const f = r.closest('.photo'); revealed.add(f.dataset.vid); f.classList.remove('veiled'); return; }
    const sh = e.target.closest('[data-show]');
    if (sh) { revealed.add(sh.dataset.show); const keep = window.scrollY; render(); window.scrollTo(0, keep); return; }
    const rung = e.target.closest('[data-rung]');
    if (rung) { const next = $$('.rungs li[hidden]', rung.closest('.tip-body'))[0]; if (next) next.hidden = false; if (!$$('.rungs li[hidden]', rung.closest('.tip-body')).length) rung.disabled = true; return; }
    const pw = e.target.closest('[data-print-ws]');
    if (pw) { $('#print-area').innerHTML = worksheet(+pw.dataset.printWs); document.body.classList.add('print-ws'); window.print(); return; }
    if (e.target.closest('[data-print-page]')) { window.print(); return; }
    const img = e.target.closest('.photo:not(.veiled) img, .cls img');
    if (img) { const lb = document.createElement('div'); lb.className = 'lightbox'; lb.innerHTML = `<img src="${img.src}" alt=""><span>點一下關閉</span>`; lb.addEventListener('click', () => lb.remove()); document.body.appendChild(lb); }
  });
  document.addEventListener('change', e => {
    const t = e.target;
    if (t.dataset.test && t.type === 'radio') { const st = testState(t.dataset.test); st.a[t.dataset.n] = +t.value; testSave(t.dataset.test, st); }
    if (t.dataset.rub) { const k = t.dataset.rub, st = testState(k); (st.r[t.dataset.n] = st.r[t.dataset.n] || {})[t.dataset.i] = t.checked; testSave(k, st); rerender(); }
  });
  document.addEventListener('input', e => { const t = e.target; if (t.dataset.test && t.tagName === 'TEXTAREA') { const st = testState(t.dataset.test); st.a[t.dataset.n] = t.value; testSave(t.dataset.test, st); } });
  window.addEventListener('afterprint', () => { document.body.classList.remove('print-ws'); $('#print-area').innerHTML = ''; });
  document.addEventListener('keydown', e => {
    if (deck) { if (/INPUT|TEXTAREA/.test(e.target.tagName)) return; if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); showSlide(deck.i + 1); } if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); showSlide(deck.i - 1); } if (e.key === 'Escape') closeDeck(); return; }
    if (document.fullscreenElement || e.altKey || e.ctrlKey || e.metaKey) return;
    if (/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight') { const a = $('.pager .next'); if (a) location.hash = a.getAttribute('href'); }
    if (e.key === 'ArrowLeft') { const a = $('.pager .prev'); if (a) location.hash = a.getAttribute('href'); }
    if (e.key === 'Escape') { const lb = $('.lightbox'); if (lb) lb.remove(); }
  });

  /* ---------- 工具列：教師模式、字級、明暗、目錄 ---------- */
  function setTeacher(on) { document.body.classList.toggle('teacher', on); $('#teacherSw').checked = on; store.set('idw-teacher', on ? '1' : ''); }
  $('#teacherSw').addEventListener('change', e => { setTeacher(e.target.checked); render(); });
  setTeacher(store.get('idw-teacher') === '1');
  const SIZES = [100, 112, 125, 140];
  function setSize(i) { document.documentElement.style.setProperty('--scale', SIZES[i] / 100); $('#fontBtn').textContent = `字級 ${SIZES[i]}%`; store.set('idw-size', i); }
  let si = +(store.get('idw-size') || 0); setSize(si);
  $('#fontBtn').addEventListener('click', () => { si = (si + 1) % SIZES.length; setSize(si); window.dispatchEvent(new Event('resize')); });
  const curTheme = () => document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
  function paintTheme() { $('#themeBtn').textContent = curTheme() === 'dark' ? '淺色' : '深色'; }
  const savedTheme = store.get('idw-theme'); if (savedTheme) document.documentElement.dataset.theme = savedTheme; paintTheme();
  $('#themeBtn').addEventListener('click', () => { const t = curTheme() === 'dark' ? 'light' : 'dark'; document.documentElement.dataset.theme = t; store.set('idw-theme', t); paintTheme(); });
  $('#tocBtn').addEventListener('click', () => { if (matchMedia('(max-width: 900px)').matches) document.body.classList.toggle('toc-open'); else document.body.classList.toggle('toc-hidden'); });

  window.addEventListener('hashchange', () => { if (deck) closeDeck(); render(); });
  render();
})();

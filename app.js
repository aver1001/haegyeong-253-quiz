/* =====================================================================
   해양경찰 253기 문제풀이 — 앱 로직 (순수 JS, 빌드 불필요)
   화면: 홈 / 단원선택 / 학습 / 시험설정 / 시험 / 결과 / 오답노트 / 즐겨찾기
   저장: localStorage (오답, 즐겨찾기, 단원별 통계, 테마)
   ===================================================================== */
(function () {
  "use strict";

  /* ---------- 안정적인 문제 ID (문제 텍스트 해시) ---------- */
  function qid(q) {
    var s = q.unit + "|" + q.q;
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
    return "q" + (h >>> 0).toString(36);
  }
  QUESTIONS.forEach(function (q) { q.id = qid(q); });

  var BY_ID = {};
  QUESTIONS.forEach(function (q) { BY_ID[q.id] = q; });

  /* ---------- 저장소 ---------- */
  var LS = {
    get: function (k, d) {
      try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); }
      catch (e) { return d; }
    },
    set: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };
  var K_WRONG = "hg253_wrong", K_BM = "hg253_bookmarks",
      K_STATS = "hg253_stats", K_THEME = "hg253_theme";

  var store = {
    wrong: LS.get(K_WRONG, {}),      // { id: true }
    bm: LS.get(K_BM, {}),            // { id: true }
    stats: LS.get(K_STATS, {})       // { unit: {seen, correct} }
  };
  function saveWrong() { LS.set(K_WRONG, store.wrong); }
  function saveBm() { LS.set(K_BM, store.bm); }
  function saveStats() { LS.set(K_STATS, store.stats); }

  function markResult(q, correct) {
    var s = store.stats[q.unit] || (store.stats[q.unit] = { seen: 0, correct: 0 });
    s.seen++; if (correct) s.correct++;
    saveStats();
    if (correct) { if (store.wrong[q.id]) { delete store.wrong[q.id]; saveWrong(); } }
    else { store.wrong[q.id] = true; saveWrong(); }
  }
  function toggleBm(id) {
    if (store.bm[id]) delete store.bm[id]; else store.bm[id] = true;
    saveBm(); return !!store.bm[id];
  }

  /* ---------- 단답형 채점(느슨한 매칭) ---------- */
  function norm(s) {
    return (s || "").toString().toLowerCase()
      .replace(/\s+/g, "")
      .replace(/[.,·…∙‧・/()\[\]{}'"“”‘’\-–—~!?:;]/g, "");
  }
  function checkShort(q, input) {
    var cand = [q.a].concat(q.accept || []);
    var n = norm(input);
    if (!n) return false;
    for (var i = 0; i < cand.length; i++) {
      var c = norm(cand[i]);
      if (!c) continue;
      if (n === c) return true;
      if (c.length >= 4 && (n.indexOf(c) >= 0 || c.indexOf(n) >= 0)) return true;
    }
    return false;
  }

  /* ---------- 유틸 ---------- */
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function esc(s) {
    return (s || "").toString()
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }
  function countByUnit(u) {
    var n = 0; QUESTIONS.forEach(function (q) { if (q.unit === u) n++; }); return n;
  }
  var app = document.getElementById("app");
  function setView(node) {
    app.innerHTML = "";
    app.appendChild(node);
    window.scrollTo(0, 0);
  }
  function toast(msg) {
    var t = document.getElementById("__toast");
    if (!t) { t = el("div", "toast"); t.id = "__toast"; document.body.appendChild(t); }
    t.textContent = msg; t.classList.add("show");
    clearTimeout(t._t); t._t = setTimeout(function () { t.classList.remove("show"); }, 1600);
  }

  /* =====================================================================
     홈 화면
     ===================================================================== */
  function renderHome() {
    var wrongN = Object.keys(store.wrong).length;
    var bmN = Object.keys(store.bm).length;
    var totalSeen = 0, totalCorrect = 0;
    Object.keys(store.stats).forEach(function (u) {
      totalSeen += store.stats[u].seen; totalCorrect += store.stats[u].correct;
    });
    var acc = totalSeen ? Math.round(totalCorrect / totalSeen * 100) : 0;

    var v = el("div");
    var hero = el("div", "h-hero");
    hero.innerHTML =
      '<div class="eyebrow">Korea Coast Guard · 253rd</div>' +
      '<h1>해양경찰 253기 필기시험</h1>' +
      '<p>단원별·전체 문제풀이와 실전 모의시험으로 합격을 준비하세요.</p>';
    v.appendChild(hero);

    var stat = el("div", "stat-row");
    stat.innerHTML =
      '<div class="stat"><div class="v">' + QUESTIONS.length + '</div><div class="l">전체 문항</div></div>' +
      '<div class="stat"><div class="v ' + (acc >= 70 ? '' : 'accent') + '">' + acc + '%</div><div class="l">평균 정답률</div></div>' +
      '<div class="stat"><div class="v accent">' + wrongN + '</div><div class="l">오답 노트</div></div>';
    v.appendChild(stat);

    v.appendChild(secTitle("학습"));
    var grid = el("div", "mode-grid");

    grid.appendChild(modeCard("📚", "학습 모드", "단원을 골라 한 문제씩 풀고 즉시 정답·해설을 확인합니다.", "cyan", null, function () {
      renderUnitSelect("study");
    }));
    grid.appendChild(modeCard("📝", "시험 모드", "랜덤 출제로 실전처럼. 점수와 단원별 분석을 제공합니다.", "", null, function () {
      renderExamSetup();
    }));
    grid.appendChild(modeCard("🔁", "오답 노트", "틀린 문제만 모아 다시 풉니다.", "cyan", wrongN || null, function () {
      startWrong();
    }));
    grid.appendChild(modeCard("⭐", "즐겨찾기", "북마크한 문제를 복습합니다.", "", bmN || null, function () {
      startBookmarks();
    }));
    v.appendChild(grid);

    // 전체 한 번에 풀기
    var allCard = modeCard("🌊", "전체 문제 한 번에 풀기",
      "16개 전 단원 " + QUESTIONS.length + "문항을 순서대로 학습합니다.", "", null, function () {
        startStudy(UNITS.slice());
      });
    allCard.classList.add("full");
    v.appendChild(secTitle("빠른 시작"));
    v.appendChild(allCard);

    if (wrongN || bmN || totalSeen) {
      var reset = el("div", "", '<button class="link-btn" id="resetBtn">학습 기록 초기화</button>');
      reset.style.textAlign = "center"; reset.style.marginTop = "18px";
      reset.querySelector("#resetBtn").onclick = function () {
        if (confirm("오답 노트·즐겨찾기·통계를 모두 지울까요?")) {
          store.wrong = {}; store.bm = {}; store.stats = {};
          saveWrong(); saveBm(); saveStats(); toast("초기화되었습니다"); renderHome();
        }
      };
      v.appendChild(reset);
    }
    setView(v);
  }

  function secTitle(t) { return el("div", "section-title", esc(t)); }
  function modeCard(ico, title, sub, extraCls, badge, onClick) {
    var c = el("button", "mode-card " + (extraCls || ""));
    c.innerHTML =
      (badge ? '<span class="mc-badge">' + badge + '</span>' : '') +
      '<span class="mc-ico">' + ico + '</span>' +
      '<div class="mc-title">' + esc(title) + '</div>' +
      '<div class="mc-sub">' + esc(sub) + '</div>';
    c.onclick = onClick;
    return c;
  }

  /* =====================================================================
     단원 선택 (학습 모드용)
     ===================================================================== */
  var selUnits = {};
  function renderUnitSelect(mode) {
    UNITS.forEach(function (u) { if (!(u in selUnits)) selUnits[u] = false; });

    var v = el("div");
    var p = el("div", "panel");
    p.appendChild(el("h2", "panel-h", "단원 선택"));
    p.appendChild(el("p", "panel-d", "풀고 싶은 단원을 선택하세요. 여러 개 선택할 수 있습니다."));

    var tools = el("div", "unit-tools");
    var allBtn = el("button", "btn btn-ghost", "전체 선택");
    var clrBtn = el("button", "btn btn-ghost", "선택 해제");
    allBtn.style.flex = clrBtn.style.flex = "1";
    allBtn.style.padding = clrBtn.style.padding = "10px";
    tools.appendChild(allBtn); tools.appendChild(clrBtn);
    p.appendChild(tools);

    var chips = el("div", "chips");
    UNITS.forEach(function (u) {
      var n = countByUnit(u);
      var chip = el("button", "chip" + (selUnits[u] ? " on" : ""),
        esc(u) + ' <span class="cnt">' + n + '</span>');
      chip.onclick = function () {
        selUnits[u] = !selUnits[u];
        chip.classList.toggle("on", selUnits[u]);
        updateStart();
      };
      chips.appendChild(chip);
    });
    p.appendChild(chips);
    v.appendChild(p);

    allBtn.onclick = function () {
      UNITS.forEach(function (u) { selUnits[u] = true; });
      renderUnitSelect(mode);
    };
    clrBtn.onclick = function () {
      UNITS.forEach(function (u) { selUnits[u] = false; });
      renderUnitSelect(mode);
    };

    var startBtn = el("button", "btn btn-primary btn-block btn-lg", "학습 시작");
    startBtn.style.marginTop = "16px";
    startBtn.onclick = function () {
      var chosen = UNITS.filter(function (u) { return selUnits[u]; });
      if (!chosen.length) { toast("단원을 1개 이상 선택하세요"); return; }
      startStudy(chosen);
    };
    v.appendChild(startBtn);

    var back = el("button", "btn btn-ghost btn-block", "← 홈으로");
    back.style.marginTop = "10px";
    back.onclick = renderHome;
    v.appendChild(back);

    function updateStart() {
      var n = UNITS.filter(function (u) { return selUnits[u]; })
        .reduce(function (s, u) { return s + countByUnit(u); }, 0);
      startBtn.textContent = n ? ("학습 시작 (" + n + "문항)") : "학습 시작";
    }
    setView(v);
    updateStart();
  }

  /* =====================================================================
     학습 모드 (즉시 채점, 자유 이동, 힌트, 북마크)
     ===================================================================== */
  var study = null;
  function startStudy(units) {
    var pool = QUESTIONS.filter(function (q) { return units.indexOf(q.unit) >= 0; });
    pool = shuffle(pool);
    study = { list: pool, i: 0, answered: {}, units: units };
    renderStudy();
  }
  function startWrong() {
    var ids = Object.keys(store.wrong);
    if (!ids.length) { renderEmpty("오답 노트가 비어 있어요", "문제를 풀다 틀리면 자동으로 모입니다.", "🔁"); return; }
    var pool = ids.map(function (id) { return BY_ID[id]; }).filter(Boolean);
    study = { list: shuffle(pool), i: 0, answered: {}, units: null, mode: "wrong" };
    renderStudy();
  }
  function startBookmarks() {
    var ids = Object.keys(store.bm);
    if (!ids.length) { renderEmpty("즐겨찾기가 비어 있어요", "문제 화면에서 ⭐ 버튼으로 추가하세요.", "⭐"); return; }
    var pool = ids.map(function (id) { return BY_ID[id]; }).filter(Boolean);
    study = { list: shuffle(pool), i: 0, answered: {}, units: null, mode: "bm" };
    renderStudy();
  }

  function renderStudy() {
    var st = study, q = st.list[st.i];
    var rec = st.answered[st.i]; // {picked, correct, hintOpen}
    if (!rec) rec = st.answered[st.i] = { picked: null, correct: null, hintOpen: false };

    var v = el("div");

    // 상단 진행
    var top = el("div", "quiz-top");
    var modeLabel = st.mode === "wrong" ? "오답 노트" : st.mode === "bm" ? "즐겨찾기" : "학습 모드";
    var pw = el("div", "progress-wrap");
    pw.innerHTML =
      '<div class="progress-meta"><span class="unit-tag">' + esc(modeLabel) + '</span>' +
      '<span>' + (st.i + 1) + ' / ' + st.list.length + '</span></div>' +
      '<div class="bar"><i style="width:' + ((st.i + 1) / st.list.length * 100) + '%"></i></div>';
    top.appendChild(pw);
    var exit = el("button", "exit-btn", "✕");
    exit.onclick = function () { if (confirm("학습을 종료하고 홈으로 갈까요?")) renderHome(); };
    top.appendChild(exit);
    v.appendChild(top);

    // 문제 카드
    var card = el("div", "qcard");
    var meta = el("div", "qmeta");
    meta.innerHTML =
      '<span class="tag unit">' + esc(q.unit) + '</span>' +
      '<span class="tag ' + q.type + '">' + (q.type === "mc" ? "객관식" : "단답형") + '</span>' +
      '<span class="qnum">문항 ' + (st.i + 1) + '</span>';
    card.appendChild(meta);
    card.appendChild(el("div", "qtext", esc(q.q)));

    var answered = rec.correct !== null;

    if (q.type === "mc") {
      var ch = el("div", "choices");
      q.choices.forEach(function (text, idx) {
        var b = el("button", "choice");
        b.innerHTML = '<span class="mk">' + String.fromCharCode(65 + idx) + '</span>' +
                      '<span class="ct">' + esc(text) + '</span>';
        if (answered) {
          b.disabled = true;
          if (idx === q.answer) { b.classList.add("correct");
            b.appendChild(el("span", "res-ico", "✓")); }
          if (idx === rec.picked && rec.picked !== q.answer) { b.classList.add("wrong");
            b.appendChild(el("span", "res-ico", "✕")); }
        } else {
          b.onclick = function () {
            rec.picked = idx; rec.correct = (idx === q.answer);
            markResult(q, rec.correct);
            renderStudy();
          };
        }
        ch.appendChild(b);
      });
      card.appendChild(ch);
    } else {
      var sw = el("div", "short-wrap");
      var inp = el("input", "short-in");
      inp.type = "text"; inp.placeholder = "정답을 입력하세요"; inp.autocomplete = "off";
      if (answered) {
        inp.value = rec.picked || ""; inp.disabled = true;
        inp.classList.add(rec.correct ? "correct" : "wrong");
      } else {
        var submit = el("button", "btn btn-cyan btn-block", "제출");
        inp.addEventListener("keydown", function (e) { if (e.key === "Enter") submit.click(); });
        submit.onclick = function () {
          var val = inp.value.trim();
          if (!val) { toast("정답을 입력하세요"); return; }
          rec.picked = val; rec.correct = checkShort(q, val);
          markResult(q, rec.correct);
          renderStudy();
        };
        sw.appendChild(inp); sw.appendChild(submit);
        card.appendChild(sw);
      }
      if (answered) { sw.appendChild(inp); card.appendChild(sw); }
    }

    // 피드백
    if (answered) {
      var fb = el("div", "feedback " + (rec.correct ? "ok" : "bad"));
      var ansText = q.type === "mc"
        ? (String.fromCharCode(65 + q.answer) + ". " + q.choices[q.answer])
        : q.a;
      fb.innerHTML =
        '<div class="fb-h">' + (rec.correct ? "✓ 정답입니다" : "✕ 오답입니다") + '</div>' +
        (rec.correct ? '' : '<div class="fb-ans">정답: ' + esc(ansText) + '</div>') +
        (q.hint ? '<div class="fb-hint">💡 ' + esc(q.hint) + '</div>' : '');
      card.appendChild(fb);
    }

    // 힌트 박스 (미답 상태에서 열람)
    if (!answered && rec.hintOpen && q.hint) {
      card.appendChild(el("div", "hint-box",
        '<div class="hh">💡 힌트</div>' + esc(q.hint)));
    }

    // 액션 (힌트/북마크)
    var acts = el("div", "qactions");
    if (!answered && q.hint) {
      var hintBtn = el("button", "act" + (rec.hintOpen ? " on" : ""),
        "💡 " + (rec.hintOpen ? "힌트 닫기" : "힌트"));
      hintBtn.onclick = function () { rec.hintOpen = !rec.hintOpen; renderStudy(); };
      acts.appendChild(hintBtn);
    }
    acts.appendChild(el("span", "spacer"));
    var isBm = !!store.bm[q.id];
    var bmBtn = el("button", "act bm" + (isBm ? " on" : ""), (isBm ? "⭐ 저장됨" : "☆ 즐겨찾기"));
    bmBtn.onclick = function () {
      var now = toggleBm(q.id);
      bmBtn.className = "act bm" + (now ? " on" : "");
      bmBtn.textContent = now ? "⭐ 저장됨" : "☆ 즐겨찾기";
      toast(now ? "즐겨찾기에 추가" : "즐겨찾기에서 제거");
    };
    acts.appendChild(bmBtn);
    card.appendChild(acts);

    v.appendChild(card);

    // 이동 버튼
    var nav = el("div", "navbtns");
    var prev = el("button", "btn btn-ghost", "← 이전");
    prev.disabled = st.i === 0;
    prev.onclick = function () { st.i--; renderStudy(); };
    nav.appendChild(prev);

    if (st.i < st.list.length - 1) {
      var next = el("button", "btn btn-primary", "다음 →");
      next.onclick = function () { st.i++; renderStudy(); };
      nav.appendChild(next);
    } else {
      var done = el("button", "btn btn-primary", "학습 종료");
      done.onclick = function () { studySummary(); };
      nav.appendChild(done);
    }
    v.appendChild(nav);
    setView(v);
  }

  function studySummary() {
    var st = study;
    var answered = Object.keys(st.answered).filter(function (k) { return st.answered[k].correct !== null; });
    var correct = answered.filter(function (k) { return st.answered[k].correct; }).length;
    var total = answered.length;
    var v = el("div");
    var hero = el("div", "score-hero");
    var pct = total ? Math.round(correct / total * 100) : 0;
    hero.innerHTML =
      '<div class="score-ring" style="--deg:' + (pct * 3.6) + 'deg"><div class="sr-in">' +
      '<div class="sr-pct">' + pct + '%</div><div class="sr-lbl">정답률</div></div></div>' +
      '<h2>학습을 마쳤어요</h2>' +
      '<div class="sline">총 <b>' + total + '</b>문항 중 <b>' + correct + '</b>문항 정답</div>';
    v.appendChild(hero);
    var row = el("div", "btn-row");
    var again = el("button", "btn btn-cyan", "다시 풀기");
    again.onclick = function () { st.i = 0; st.answered = {}; st.list = shuffle(st.list); renderStudy(); };
    var home = el("button", "btn btn-primary", "홈으로");
    home.onclick = renderHome;
    row.appendChild(again); row.appendChild(home);
    v.appendChild(row);
    setView(v);
  }

  /* =====================================================================
     시험 모드 설정
     ===================================================================== */
  var examCfg = { count: 20, units: null };
  function renderExamSetup() {
    var v = el("div");
    var p = el("div", "panel");
    p.appendChild(el("h2", "panel-h", "시험 모드"));
    p.appendChild(el("p", "panel-d", "전체 문제 중 무작위로 출제됩니다. 모든 문항을 푼 뒤 점수와 단원별 분석을 확인하세요."));

    p.appendChild(el("div", "section-title", "문항 수"));
    var counts = [10, 20, 30, 50];
    var grid = el("div", "opt-grid");
    counts.forEach(function (c) {
      var o = el("button", "opt" + (examCfg.count === c ? " on" : ""),
        c + '<span class="opt-l">문항</span>');
      o.onclick = function () {
        examCfg.count = c; custom.value = "";
        grid.querySelectorAll(".opt").forEach(function (x) { x.classList.remove("on"); });
        o.classList.add("on");
      };
      grid.appendChild(o);
    });
    p.appendChild(grid);
    var custom = el("input", "num-in");
    custom.type = "number"; custom.min = "1"; custom.max = String(QUESTIONS.length);
    custom.placeholder = "직접 입력 (예: 25)";
    custom.oninput = function () {
      var n = parseInt(custom.value, 10);
      grid.querySelectorAll(".opt").forEach(function (x) { x.classList.remove("on"); });
      if (n > 0) examCfg.count = Math.min(n, QUESTIONS.length);
    };
    p.appendChild(custom);
    v.appendChild(p);

    // 출제 범위
    UNITS.forEach(function (u) { if (!(u in selUnits)) selUnits[u] = false; });
    var p2 = el("div", "panel");
    p2.appendChild(el("h2", "panel-h", "출제 범위"));
    p2.appendChild(el("p", "panel-d", "선택한 단원에서만 출제합니다. 선택하지 않으면 전체에서 출제됩니다."));
    var chips = el("div", "chips");
    UNITS.forEach(function (u) {
      var chip = el("button", "chip" + (selUnits[u] ? " on" : ""),
        esc(u) + ' <span class="cnt">' + countByUnit(u) + '</span>');
      chip.onclick = function () { selUnits[u] = !selUnits[u]; chip.classList.toggle("on", selUnits[u]); };
      chips.appendChild(chip);
    });
    p2.appendChild(chips);
    v.appendChild(p2);

    var startBtn = el("button", "btn btn-primary btn-block btn-lg", "시험 시작");
    startBtn.style.marginTop = "16px";
    startBtn.onclick = function () {
      var units = UNITS.filter(function (u) { return selUnits[u]; });
      startExam(examCfg.count, units.length ? units : null);
    };
    v.appendChild(startBtn);
    var back = el("button", "btn btn-ghost btn-block", "← 홈으로");
    back.style.marginTop = "10px"; back.onclick = renderHome;
    v.appendChild(back);
    setView(v);
  }

  /* =====================================================================
     시험 진행
     ===================================================================== */
  var exam = null;
  function startExam(count, units) {
    var pool = units ? QUESTIONS.filter(function (q) { return units.indexOf(q.unit) >= 0; }) : QUESTIONS.slice();
    if (!pool.length) { toast("출제할 문제가 없습니다"); return; }
    var n = Math.min(count, pool.length);
    exam = { list: shuffle(pool).slice(0, n), i: 0, answers: {} };
    renderExam();
  }

  function renderExam() {
    var ex = exam, q = ex.list[ex.i];
    var cur = ex.answers[ex.i]; // mc: index, short: string
    var v = el("div");

    var top = el("div", "quiz-top");
    var pw = el("div", "progress-wrap");
    var doneN = Object.keys(ex.answers).length;
    pw.innerHTML =
      '<div class="progress-meta"><span class="unit-tag">시험 모드</span>' +
      '<span>' + (ex.i + 1) + ' / ' + ex.list.length + ' · 응답 ' + doneN + '</span></div>' +
      '<div class="bar"><i style="width:' + ((ex.i + 1) / ex.list.length * 100) + '%"></i></div>';
    top.appendChild(pw);
    var exit = el("button", "exit-btn", "✕");
    exit.onclick = function () { if (confirm("시험을 중단하고 홈으로 갈까요? 기록은 저장되지 않습니다.")) renderHome(); };
    top.appendChild(exit);
    v.appendChild(top);

    var card = el("div", "qcard");
    card.appendChild((function () {
      var m = el("div", "qmeta");
      m.innerHTML = '<span class="tag ' + q.type + '">' + (q.type === "mc" ? "객관식" : "단답형") +
        '</span><span class="qnum">문항 ' + (ex.i + 1) + '</span>';
      return m;
    })());
    card.appendChild(el("div", "qtext", esc(q.q)));

    if (q.type === "mc") {
      var ch = el("div", "choices");
      q.choices.forEach(function (text, idx) {
        var b = el("button", "choice" + (cur === idx ? " sel" : ""));
        b.innerHTML = '<span class="mk">' + String.fromCharCode(65 + idx) + '</span><span>' + esc(text) + '</span>';
        b.onclick = function () {
          ex.answers[ex.i] = idx;
          if (ex.i < ex.list.length - 1) { ex.i++; renderExam(); } else renderExam();
        };
        ch.appendChild(b);
      });
      card.appendChild(ch);
    } else {
      var sw = el("div", "short-wrap");
      var inp = el("input", "short-in");
      inp.type = "text"; inp.placeholder = "정답 입력"; inp.autocomplete = "off";
      inp.value = cur || "";
      inp.oninput = function () { ex.answers[ex.i] = inp.value.trim(); };
      sw.appendChild(inp); card.appendChild(sw);
    }
    v.appendChild(card);

    var nav = el("div", "navbtns");
    var prev = el("button", "btn btn-ghost", "← 이전");
    prev.disabled = ex.i === 0;
    prev.onclick = function () { ex.i--; renderExam(); };
    nav.appendChild(prev);
    if (ex.i < ex.list.length - 1) {
      var next = el("button", "btn btn-primary", "다음 →");
      next.onclick = function () { ex.i++; renderExam(); };
      nav.appendChild(next);
    } else {
      var submit = el("button", "btn btn-primary", "제출하고 채점");
      submit.onclick = function () {
        var unanswered = ex.list.length - Object.keys(ex.answers).length;
        if (unanswered > 0 && !confirm(unanswered + "문항이 미응답입니다. 제출할까요?")) return;
        gradeExam();
      };
      nav.appendChild(submit);
    }
    v.appendChild(nav);

    setView(v);
  }

  function gradeExam() {
    var ex = exam;
    var correct = 0;
    var perUnit = {};
    var review = [];
    ex.list.forEach(function (q, i) {
      var ans = ex.answers[i];
      var ok;
      if (q.type === "mc") ok = (ans === q.answer);
      else ok = (ans != null && checkShort(q, ans));
      if (ok) correct++;
      markResult(q, ok);
      var pu = perUnit[q.unit] || (perUnit[q.unit] = { t: 0, c: 0 });
      pu.t++; if (ok) pu.c++;
      review.push({ q: q, ans: ans, ok: ok });
    });
    renderExamResult(correct, ex.list.length, perUnit, review);
  }

  function renderExamResult(correct, total, perUnit, review) {
    var pct = total ? Math.round(correct / total * 100) : 0;
    var v = el("div");

    var hero = el("div", "score-hero");
    var grade = pct >= 90 ? "탁월합니다 🎉" : pct >= 70 ? "합격권입니다 👍" :
                pct >= 50 ? "조금 더 다듬어요 💪" : "복습이 필요해요 📖";
    hero.innerHTML =
      '<div class="score-ring" style="--deg:' + (pct * 3.6) + 'deg"><div class="sr-in">' +
      '<div class="sr-pct">' + pct + '%</div><div class="sr-lbl">' + correct + ' / ' + total + '</div></div></div>' +
      '<h2>' + grade + '</h2>' +
      '<div class="sline">총 <b>' + total + '</b>문항 중 <b>' + correct + '</b>문항 정답</div>';
    v.appendChild(hero);

    // 단원별 분석
    var units = Object.keys(perUnit);
    if (units.length) {
      var us = el("div", "panel unit-stats");
      us.appendChild(el("h2", "panel-h", "단원별 정답률"));
      units.forEach(function (u) {
        var d = perUnit[u], p = Math.round(d.c / d.t * 100);
        var row = el("div", "ustat");
        row.innerHTML =
          '<span class="un">' + esc(u) + '</span>' +
          '<span class="ub"><i style="width:' + p + '%"></i></span>' +
          '<span class="uv">' + d.c + '/' + d.t + '</span>';
        us.appendChild(row);
      });
      v.appendChild(us);
    }

    // 오답 우선 리뷰
    var wrongList = review.filter(function (r) { return !r.ok; });
    v.appendChild(el("div", "section-title", wrongList.length ? ("틀린 문제 " + wrongList.length + "개") : "전부 정답! 🎯"));
    (wrongList.length ? wrongList : review).forEach(function (r) {
      v.appendChild(reviewItem(r));
    });

    var row = el("div", "btn-row");
    var retry = el("button", "btn btn-cyan", "다시 시험");
    retry.onclick = function () { renderExamSetup(); };
    var home = el("button", "btn btn-primary", "홈으로");
    home.onclick = renderHome;
    row.appendChild(retry); row.appendChild(home);
    v.appendChild(row);

    if (wrongList.length) {
      var toWrong = el("button", "btn btn-ghost btn-block", "🔁 틀린 문제 오답노트로 풀기");
      toWrong.style.marginTop = "10px";
      toWrong.onclick = startWrong;
      v.appendChild(toWrong);
    }
    setView(v);
  }

  function reviewItem(r) {
    var q = r.q;
    var item = el("div", "review-item" + (r.ok ? " ok" : ""));
    var yourText, ansText;
    if (q.type === "mc") {
      yourText = (r.ans == null) ? "(미응답)" : (String.fromCharCode(65 + r.ans) + ". " + q.choices[r.ans]);
      ansText = String.fromCharCode(65 + q.answer) + ". " + q.choices[q.answer];
    } else {
      yourText = (r.ans == null || r.ans === "") ? "(미응답)" : r.ans;
      ansText = q.a;
    }
    var html =
      '<div class="ri-q">' + esc(q.q) + '</div>' +
      '<div class="ri-line you' + (r.ok ? '' : ' bad') + '">내 답: <b>' + esc(yourText) + '</b></div>';
    if (!r.ok) html += '<div class="ri-line ans">정답: <b>' + esc(ansText) + '</b></div>';
    if (q.hint) html += '<div class="ri-hint">💡 ' + esc(q.hint) + '</div>';
    item.innerHTML = html;
    return item;
  }

  /* =====================================================================
     빈 상태
     ===================================================================== */
  function renderEmpty(title, sub, ico) {
    var v = el("div");
    var e = el("div", "empty");
    e.innerHTML = '<span class="e-ico">' + (ico || "📭") + '</span>' +
      '<h2 style="margin:0 0 6px;font-size:18px">' + esc(title) + '</h2>' +
      '<p>' + esc(sub) + '</p>';
    var home = el("button", "btn btn-primary", "홈으로");
    home.onclick = renderHome;
    e.appendChild(home);
    v.appendChild(e);
    setView(v);
  }

  /* =====================================================================
     테마 토글
     ===================================================================== */
  function applyTheme(t) {
    document.body.classList.toggle("light", t === "light");
    var btn = document.getElementById("themeBtn");
    if (btn) btn.textContent = (t === "light") ? "☀️" : "🌙";
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", t === "light" ? "#eef3f9" : "#0a1726");
  }
  var theme = LS.get(K_THEME, "dark");
  applyTheme(theme);
  document.getElementById("themeBtn").onclick = function () {
    theme = (theme === "light") ? "dark" : "light";
    LS.set(K_THEME, theme); applyTheme(theme);
  };
  document.getElementById("brandBtn").onclick = renderHome;

  /* ---------- 시작 ---------- */
  document.getElementById("footTotal").textContent = QUESTIONS.length;
  renderHome();
})();

/* ==========================================================================
   Ôn tập Sinh học 12 – Học kì I (Đề số 1 – 6)
   Clean Single-Column Practice, Official 45-Min Timed Exam & Analytics Engine
   ========================================================================== */

(function () {
  "use strict";

  const META = window.SINH12_META;
  const ALL_QUESTIONS = [
    ...(window.SINH12_DE_1_2 || []),
    ...(window.SINH12_DE_3_4 || []),
    ...(window.SINH12_DE_5_6 || [])
  ];
  const Q_MAP = new Map(ALL_QUESTIONS.map((q) => [q.id, q]));
  const EXAM_MAP = new Map(META.exams.map((e) => [e.id, e]));

  const STORAGE_KEY = "sinh12_clean_study_v1";

  // ==================== STATE ====================
  const state = {
    theme: "light",
    activeTab: "practice", // practice | exam | stats

    // Practice filters
    typeFilter: "all", // all | 1 | 2 | 3 | wrong | star
    examFilter: "all", // all | 1..6
    searchQuery: "",
    shuffleQuestions: false,
    shuffleOptions: false,
    paletteOpen: false,

    shuffledOrder: [],
    optionOrders: {}, // { [qid]: [0..3] }

    filteredIds: [],
    currentIndex: 0,

    // Persistent progress (stores canonical option index for Part 1)
    progress: {},
    bookmarks: new Set(),
    streak: 0,
    bestStreak: 0,
    examHistory: [],

    // Active Timed Exam
    exam: null,
    examTimerId: null,

    confirmCallback: null
  };

  // ==================== DOM & UTILS ====================
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function stripHtml(html) {
    return String(html ?? "").replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  }

  function shuffleArray(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
  }

  function formatDurationText(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return m > 0 ? `${m}p ${String(r).padStart(2, "0")}s` : `${r} giây`;
  }

  function formatScore(val) {
    return Number(val).toFixed(2).replace(".", ",");
  }

  function formatShortDate(ts) {
    const d = new Date(ts);
    const p = (n) => String(n).padStart(2, "0");
    return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
  }

  let toastTimer = null;
  function showToast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.add("hidden"), 2300);
  }

  // ==================== SCORING HELPERS ====================
  function normalizeNumeric(val) {
    return String(val ?? "").trim().replace(/\s+/g, "").replace(",", ".");
  }

  function checkShortAnswer(q, userVal) {
    const norm = normalizeNumeric(userVal);
    if (!norm) return false;
    const accepted = (q.accepted || [q.answer]).map(normalizeNumeric);
    if (accepted.includes(norm)) return true;
    const n = Number(norm);
    if (!Number.isNaN(n)) {
      return accepted.some((acc) => {
        const an = Number(acc);
        return !Number.isNaN(an) && Math.abs(n - an) < 1e-6;
      });
    }
    return false;
  }

  function part2Ratio(correctSub) {
    if (correctSub === 4) return 1.0;
    if (correctSub === 3) return 0.5;
    if (correctSub === 2) return 0.25;
    if (correctSub === 1) return 0.1;
    return 0;
  }

  function evaluateQuestion(q, userAnswer) {
    if (q.part === 1) {
      if (userAnswer === null || userAnswer === undefined) {
        return { status: "err", ratio: 0, answered: false };
      }
      const ok = userAnswer === q.answer;
      return { status: ok ? "ok" : "err", ratio: ok ? 1 : 0, answered: true };
    }
    if (q.part === 2) {
      const obj = userAnswer && typeof userAnswer === "object" ? userAnswer : {};
      let correctSub = 0;
      let pickedSub = 0;
      q.statements.forEach((st) => {
        if (obj[st.key] === true || obj[st.key] === false) {
          pickedSub++;
          if (obj[st.key] === st.answer) correctSub++;
        }
      });
      const ratio = part2Ratio(correctSub);
      const status = correctSub === 4 ? "ok" : correctSub > 0 ? "partial" : "err";
      return { status, ratio, correctSub, pickedSub, answered: pickedSub > 0 };
    }
    if (q.part === 3) {
      const answered = String(userAnswer ?? "").trim().length > 0;
      const ok = answered && checkShortAnswer(q, userAnswer);
      return { status: ok ? "ok" : "err", ratio: ok ? 1 : 0, answered };
    }
    return { status: "err", ratio: 0, answered: false };
  }

  function isAnswerComplete(q, userAnswer) {
    if (q.part === 1) return userAnswer !== null && userAnswer !== undefined;
    if (q.part === 2) {
      if (!userAnswer || typeof userAnswer !== "object") return false;
      return q.statements.every((st) => userAnswer[st.key] === true || userAnswer[st.key] === false);
    }
    if (q.part === 3) return String(userAnswer ?? "").trim().length > 0;
    return false;
  }

  function getOptionOrder(qid) {
    if (!state.shuffleOptions) return [0, 1, 2, 3];
    if (!state.optionOrders[qid]) {
      state.optionOrders[qid] = shuffleArray([0, 1, 2, 3]);
    }
    return state.optionOrders[qid];
  }

  // ==================== STORAGE ====================
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.theme === "dark" || saved.theme === "light") state.theme = saved.theme;
      if (saved.progress && typeof saved.progress === "object") state.progress = saved.progress;
      if (Array.isArray(saved.bookmarks)) state.bookmarks = new Set(saved.bookmarks);
      if (typeof saved.streak === "number") state.streak = saved.streak;
      if (typeof saved.bestStreak === "number") state.bestStreak = saved.bestStreak;
      if (Array.isArray(saved.examHistory)) state.examHistory = saved.examHistory;
    } catch (_) {
      // Ignore storage errors
    }
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          theme: state.theme,
          progress: state.progress,
          bookmarks: [...state.bookmarks],
          streak: state.streak,
          bestStreak: state.bestStreak,
          examHistory: state.examHistory.slice(0, 20)
        })
      );
    } catch (_) {
      // Ignore quota errors
    }
  }

  // ==================== THEME ====================
  function applyTheme() {
    document.body.setAttribute("data-theme", state.theme);
    const isDark = state.theme === "dark";
    $("#themeToggleIcon").textContent = isDark ? "☀️" : "🌙";
    $("#themeToggleText").textContent = isDark ? "Sáng" : "Tối";
  }

  // ==================== HEADER STATS ====================
  function renderHeaderStats() {
    let done = 0;
    let ok = 0;
    let wrong = 0;
    ALL_QUESTIONS.forEach((q) => {
      const rec = state.progress[q.id];
      if (rec && rec.checked) {
        done++;
        if (rec.status === "ok") ok++;
        else wrong++;
      }
    });
    const pct = done > 0 ? Math.round((ok / done) * 100) : 0;
    $("#statDoneText").textContent = `${done}/${ALL_QUESTIONS.length}`;
    $("#statCorrectText").textContent = ok;
    $("#statPctText").textContent = `(${pct}%)`;

    $("#cntAll").textContent = ALL_QUESTIONS.length;
    $("#cntP1").textContent = ALL_QUESTIONS.filter((q) => q.part === 1).length;
    $("#cntP2").textContent = ALL_QUESTIONS.filter((q) => q.part === 2).length;
    $("#cntP3").textContent = ALL_QUESTIONS.filter((q) => q.part === 3).length;
    $("#cntWrong").textContent = wrong;
    $("#cntStar").textContent = state.bookmarks.size;
  }

  // ==================== TAB SWITCHING ====================
  function switchTab(tab) {
    state.activeTab = tab;
    $$(".mode-tabs .pill").forEach((b) => {
      const active = b.dataset.tab === tab;
      b.classList.toggle("pill-active", active);
      b.classList.toggle("pill-idle", !active);
    });

    $("#view-practice").classList.toggle("hidden", tab !== "practice");
    $("#view-exam").classList.toggle("hidden", tab !== "exam");
    $("#view-stats").classList.toggle("hidden", tab !== "stats");

    if (tab === "practice") {
      rebuildFilteredList(true);
      renderPracticeView();
    } else if (tab === "exam") {
      renderExamView();
    } else if (tab === "stats") {
      renderStatsView();
    }
    updateMobileBottomBar();
  }

  // ==================== PRACTICE MODE ====================
  function renderExamFilterRow() {
    const row = $("#examFilterRow");
    const pills = [
      `<button type="button" class="pill pill-sm ${state.examFilter === "all" ? "pill-active" : "pill-idle"}" data-exam="all">Tất cả đề</button>`
    ];
    META.exams.forEach((ex) => {
      const active = Number(state.examFilter) === ex.id;
      pills.push(
        `<button type="button" class="pill pill-sm ${active ? "pill-active" : "pill-idle"}" data-exam="${ex.id}">${escapeHtml(ex.shortName)}</button>`
      );
    });
    row.innerHTML = pills.join("");

    row.querySelectorAll("[data-exam]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.examFilter = btn.dataset.exam === "all" ? "all" : Number(btn.dataset.exam);
        renderExamFilterRow();
        rebuildFilteredList(false);
        renderPracticeView();
      });
    });
  }

  function rebuildFilteredList(preserveCurrentQid) {
    const prevQid = preserveCurrentQid ? state.filteredIds[state.currentIndex] : null;
    const baseOrder =
      state.shuffleQuestions && state.shuffledOrder.length === ALL_QUESTIONS.length
        ? state.shuffledOrder
        : ALL_QUESTIONS.map((q) => q.id);

    const kw = state.searchQuery.trim().toLowerCase();

    state.filteredIds = baseOrder.filter((qid) => {
      const q = Q_MAP.get(qid);
      if (!q) return false;

      if (state.typeFilter === "1" || state.typeFilter === "2" || state.typeFilter === "3") {
        if (q.part !== Number(state.typeFilter)) return false;
      } else if (state.typeFilter === "wrong") {
        const rec = state.progress[qid];
        if (!rec || !rec.checked || rec.status === "ok") return false;
      } else if (state.typeFilter === "star") {
        if (!state.bookmarks.has(qid)) return false;
      }

      if (state.examFilter !== "all" && q.exam !== Number(state.examFilter)) {
        return false;
      }

      if (kw) {
        const hay = [
          `đề số ${q.exam}`,
          stripHtml(q.prompt),
          q.options ? q.options.map(stripHtml).join(" ") : "",
          q.statements ? q.statements.map((s) => stripHtml(s.text)).join(" ") : "",
          q.explanation ? stripHtml(q.explanation) : ""
        ].join(" ");
        if (!hay.includes(kw)) return false;
      }

      return true;
    });

    if (prevQid) {
      const idx = state.filteredIds.indexOf(prevQid);
      state.currentIndex = idx !== -1 ? idx : 0;
    } else {
      state.currentIndex = 0;
    }
  }

  function renderPracticeView() {
    renderHeaderStats();

    $$("#typeFilterRow .pill").forEach((b) => {
      const active = b.dataset.type === String(state.typeFilter);
      b.classList.toggle("pill-active", active);
      b.classList.toggle("pill-idle", !active);
    });

    $("#paletteCountText").textContent = state.filteredIds.length;
    $("#practicePalettePanel").classList.toggle("hidden", !state.paletteOpen);
    $("#togglePaletteBtn").classList.toggle("tint-primary", state.paletteOpen);

    if (state.paletteOpen) {
      renderPracticePalette();
    }

    const card = $("#practiceQuestionCard");
    if (state.filteredIds.length === 0) {
      card.innerHTML = `
        <div class="empty-box">
          <h3>Không tìm thấy câu hỏi phù hợp</h3>
          <p>Thử đổi bộ lọc đề, dạng câu hỏi hoặc xóa từ khóa tìm kiếm.</p>
          <button type="button" class="btn-primary" id="clearPracticeFilterBtn">Hiện tất cả 168 câu</button>
        </div>
      `;
      const btn = $("#clearPracticeFilterBtn");
      if (btn) {
        btn.addEventListener("click", () => {
          state.typeFilter = "all";
          state.examFilter = "all";
          state.searchQuery = "";
          $("#searchInput").value = "";
          renderExamFilterRow();
          rebuildFilteredList(false);
          renderPracticeView();
        });
      }
      updateMobileBottomBar();
      return;
    }

    if (state.currentIndex >= state.filteredIds.length) state.currentIndex = state.filteredIds.length - 1;
    if (state.currentIndex < 0) state.currentIndex = 0;

    const qid = state.filteredIds[state.currentIndex];
    const q = Q_MAP.get(qid);
    const rec = state.progress[qid] || { answer: null, checked: false };
    const optionOrder = q.part === 1 ? getOptionOrder(qid) : null;

    card.innerHTML = buildQuestionCardHtml({
      q,
      index: state.currentIndex,
      total: state.filteredIds.length,
      userAnswer: rec.answer,
      revealed: Boolean(rec.checked),
      optionOrder,
      isExam: false
    });

    bindPracticeCardEvents(card, q);
    updateMobileBottomBar();
  }

  function renderPracticePalette() {
    const grid = $("#practicePaletteGrid");
    grid.innerHTML = state.filteredIds
      .map((qid, idx) => {
        const rec = state.progress[qid];
        const cls = [];
        if (rec && rec.checked) {
          cls.push(rec.status === "ok" ? "dot-ok" : rec.status === "partial" ? "dot-partial" : "dot-err");
        }
        if (idx === state.currentIndex) cls.push("dot-current");
        const star = state.bookmarks.has(qid) ? '<span class="dot-star">★</span>' : "";
        return `<button type="button" class="nav-dot ${cls.join(" ")}" data-pidx="${idx}">${idx + 1}${star}</button>`;
      })
      .join("");

    grid.querySelectorAll("[data-pidx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.currentIndex = Number(btn.dataset.pidx);
        renderPracticeView();
      });
    });
  }

  // ==================== QUESTION CARD BUILDER ====================
  function buildQuestionCardHtml({ q, index, total, userAnswer, revealed, optionOrder, isExam }) {
    const pct = total > 0 ? Math.round(((index + 1) / total) * 100) : 0;
    const isStar = state.bookmarks.has(q.id);

    const typeMeta =
      q.part === 1
        ? { label: "Phần I · Trắc nghiệm", cls: "tint-primary" }
        : q.part === 2
          ? { label: "Phần II · Đúng / Sai", cls: "tint-warning" }
          : { label: "Phần III · Trả lời ngắn", cls: "tint-purple" };

    const ev = revealed ? evaluateQuestion(q, userAnswer) : null;
    let bodyHtml = "";

    // ---- PART 1: MCQ ----
    if (q.part === 1) {
      const letters = ["A", "B", "C", "D"];
      const order = optionOrder || [0, 1, 2, 3];
      const correctDispIdx = order.indexOf(q.answer);

      bodyHtml = `
        <div class="mcq-list">
          ${order
            .map((origIdx, dispIdx) => {
              const selected = userAnswer === origIdx;
              const isCorrect = origIdx === q.answer;
              let cls = "";
              let mark = "";
              if (revealed) {
                if (isCorrect) {
                  cls = "opt-correct";
                  mark = "✓";
                } else if (selected && !isCorrect) {
                  cls = "opt-wrong";
                  mark = "✕";
                }
              } else if (selected) {
                cls = "opt-selected";
              }
              return `
                <button type="button" class="mcq-opt ${cls}" data-action="pick-p1" data-opt="${dispIdx}" data-orig="${origIdx}" ${revealed ? "disabled" : ""}>
                  <span class="mcq-opt-main">
                    <span class="opt-letter">${letters[dispIdx]}</span>
                    <span>${q.options[origIdx]}</span>
                  </span>
                  ${mark ? `<span class="opt-mark">${mark}</span>` : ""}
                </button>
              `;
            })
            .join("")}
        </div>
      `;

      if (revealed) {
        const ok = ev.status === "ok";
        bodyHtml += `
          <div class="feedback-box ${ok ? "tint-success" : "tint-error"}">
            <div class="feedback-head">
              ${ok ? `✓ Chính xác! Đáp án đúng: ${letters[correctDispIdx]}` : `✕ Chưa chính xác. Đáp án đúng: ${letters[correctDispIdx]}`}
            </div>
            <div class="feedback-body"><strong>Giải thích:</strong> ${q.explanation}</div>
          </div>
        `;
      }
    }

    // ---- PART 2: TRUE / FALSE ----
    if (q.part === 2) {
      const map = userAnswer && typeof userAnswer === "object" ? userAnswer : {};
      const pickedCount = q.statements.filter((st) => map[st.key] === true || map[st.key] === false).length;

      bodyHtml = `
        <div class="tf-list">
          ${q.statements
            .map((st) => {
              const pick = map[st.key];
              let rowCls = "";
              let tCls = pick === true ? "tf-picked" : "";
              let fCls = pick === false ? "tf-picked" : "";

              if (revealed) {
                const ok = pick === st.answer;
                rowCls = ok ? "tf-ok" : "tf-err";
                tCls = st.answer === true ? "tf-right" : pick === true ? "tf-wrong" : "";
                fCls = st.answer === false ? "tf-right" : pick === false ? "tf-wrong" : "";
              }

              return `
                <div class="tf-row ${rowCls}">
                  <div class="tf-row-top">
                    <div class="tf-stmt"><strong class="st-key">${st.key})</strong> ${st.text}</div>
                    <div class="tf-btns">
                      <button type="button" class="tf-btn ${tCls}" data-action="pick-p2" data-st="${st.key}" data-val="true" ${revealed ? "disabled" : ""}>Đúng</button>
                      <button type="button" class="tf-btn ${fCls}" data-action="pick-p2" data-st="${st.key}" data-val="false" ${revealed ? "disabled" : ""}>Sai</button>
                    </div>
                  </div>
                  ${
                    revealed
                      ? `<div class="tf-exp-inline">
                           <strong class="${pick === st.answer ? "text-success" : "text-error"}">
                             ${pick === st.answer ? "✓ Đúng" : "✕ Sai"} (Đáp án: ${st.answer ? "Đúng" : "Sai"})
                           </strong> — ${st.explanation}
                         </div>`
                      : ""
                  }
                </div>
              `;
            })
            .join("")}
        </div>
      `;

      if (!revealed && !isExam) {
        bodyHtml += `
          <div class="tf-action-bar">
            <span class="muted">Đã chọn <strong>${pickedCount}/4</strong> ý</span>
            <button type="button" class="btn-primary btn-sm" data-action="check-p2" ${pickedCount < 4 ? "disabled" : ""}>
              Kiểm tra đáp án
            </button>
          </div>
        `;
      } else if (revealed) {
        const cls = ev.correctSub === 4 ? "tint-success" : ev.correctSub > 0 ? "tint-warning" : "tint-error";
        bodyHtml += `
          <div class="feedback-box ${cls}">
            <div class="feedback-head">
              ${ev.correctSub}/4 ý đúng · Điểm câu (chuẩn Bộ GD): ${formatScore(ev.ratio)} / 1,00 điểm
            </div>
          </div>
        `;
      }
    }

    // ---- PART 3: SHORT ANSWER ----
    if (q.part === 3) {
      const val = userAnswer !== null && userAnswer !== undefined ? String(userAnswer) : "";
      const inpCls = revealed ? (ev.status === "ok" ? "input-ok" : "input-err") : "";

      bodyHtml = `
        <div class="short-row">
          <input
            type="text"
            inputmode="decimal"
            class="short-input ${inpCls}"
            placeholder="Nhập đáp số..."
            value="${escapeHtml(val)}"
            data-action="input-p3"
            ${revealed ? "disabled" : ""}
          />
          ${q.unit ? `<span class="short-unit">${escapeHtml(q.unit)}</span>` : ""}
          ${
            !revealed && !isExam
              ? `<button type="button" class="btn-primary btn-sm" data-action="check-p3">Kiểm tra đáp án</button>`
              : ""
          }
        </div>
        ${!revealed ? `<p class="short-hint">Chỉ nhập số (hỗ trợ cả dấu phẩy và dấu chấm, VD: 37,5 hoặc 37.5).</p>` : ""}
      `;

      if (revealed) {
        const ok = ev.status === "ok";
        bodyHtml += `
          <div class="feedback-box ${ok ? "tint-success" : "tint-error"}">
            <div class="feedback-head">
              ${ok ? `✓ Chính xác!` : `✕ Chưa chính xác.`} Đáp án đúng: ${escapeHtml(q.answer)} ${escapeHtml(q.unit || "")}
            </div>
            <div class="feedback-body"><strong>Giải thích:</strong> ${q.explanation}</div>
          </div>
        `;
      }
    }

    const shortcutText =
      q.part === 1
        ? "Phím tắt: A–D / 1–4 chọn đáp án · ← / → chuyển câu" + (isExam ? "" : " · G bảng câu")
        : "Phím tắt: ← / → chuyển câu" + (isExam ? "" : " · G bảng câu");

    return `
      <div class="card-progress-track">
        <div class="card-progress-fill" style="width:${pct}%"></div>
      </div>
      <div class="question-inner">
        <div class="q-top-bar">
          <div class="q-meta-left">
            <span class="q-idx-pill">Câu ${index + 1}/${total}</span>
            <span class="q-type-pill ${typeMeta.cls}">${typeMeta.label}</span>
            <span class="q-topic-text">Đề số ${q.exam} · Câu ${q.number}</span>
          </div>
          <div class="q-meta-right">
            ${!isExam && revealed ? `<button type="button" class="btn-soft btn-sm" data-action="redo">Làm lại</button>` : ""}
            <button type="button" class="btn-bookmark ${isStar ? "active" : ""}" data-action="bookmark">
              ${isStar ? "★ Đã đánh dấu" : "☆ Đánh dấu"}
            </button>
          </div>
        </div>

        <p class="q-stem ${q.part === 2 ? "q-stem-boxed" : ""}">${q.prompt}</p>
        ${bodyHtml}

        <div class="q-footer">
          <button type="button" class="btn-soft" data-action="prev" ${index === 0 ? "disabled" : ""}>← Câu trước</button>
          <span class="shortcut-hint">${shortcutText}</span>
          <button type="button" class="btn-primary" data-action="next" ${index >= total - 1 ? "disabled" : ""}>Câu tiếp →</button>
        </div>
      </div>
    `;
  }

  function recordPracticeCheck(q, answer) {
    const ev = evaluateQuestion(q, answer);
    state.progress[q.id] = {
      answer,
      checked: true,
      status: ev.status,
      ratio: ev.ratio,
      correctSub: ev.correctSub
    };

    if (ev.status === "ok") {
      state.streak += 1;
      if (state.streak > state.bestStreak) state.bestStreak = state.streak;
    } else {
      state.streak = 0;
    }
    saveState();
  }

  function bindPracticeCardEvents(card, q) {
    card.querySelectorAll('[data-action="pick-p1"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        recordPracticeCheck(q, Number(btn.dataset.orig));
        renderPracticeView();
      });
    });

    card.querySelectorAll('[data-action="pick-p2"]').forEach((btn) => {
      btn.addEventListener("click", () => {
        const st = btn.dataset.st;
        const val = btn.dataset.val === "true";
        const cur = state.progress[q.id] || { answer: {}, checked: false };
        const ansObj = cur.answer && typeof cur.answer === "object" ? { ...cur.answer } : {};
        ansObj[st] = val;
        state.progress[q.id] = { ...cur, answer: ansObj, checked: false };
        saveState();
        renderPracticeView();
      });
    });

    const checkP2 = card.querySelector('[data-action="check-p2"]');
    if (checkP2) {
      checkP2.addEventListener("click", () => {
        const cur = state.progress[q.id];
        if (!cur || !cur.answer) return;
        recordPracticeCheck(q, cur.answer);
        renderPracticeView();
      });
    }

    const inpP3 = card.querySelector('[data-action="input-p3"]');
    if (inpP3) {
      inpP3.addEventListener("input", () => {
        const cur = state.progress[q.id] || { answer: "", checked: false };
        state.progress[q.id] = { ...cur, answer: inpP3.value, checked: false };
      });
      inpP3.addEventListener("keydown", (e) => {
        if (e.key === "Enter") {
          const val = inpP3.value.trim();
          if (!val) {
            showToast("Hãy nhập đáp số trước khi kiểm tra!");
            return;
          }
          recordPracticeCheck(q, val);
          renderPracticeView();
        }
      });
    }

    const checkP3 = card.querySelector('[data-action="check-p3"]');
    if (checkP3 && inpP3) {
      checkP3.addEventListener("click", () => {
        const val = inpP3.value.trim();
        if (!val) {
          showToast("Hãy nhập đáp số trước khi kiểm tra!");
          inpP3.focus();
          return;
        }
        recordPracticeCheck(q, val);
        renderPracticeView();
      });
    }

    const redoBtn = card.querySelector('[data-action="redo"]');
    if (redoBtn) {
      redoBtn.addEventListener("click", () => {
        delete state.progress[q.id];
        saveState();
        renderPracticeView();
      });
    }

    const starBtn = card.querySelector('[data-action="bookmark"]');
    if (starBtn) {
      starBtn.addEventListener("click", () => {
        if (state.bookmarks.has(q.id)) state.bookmarks.delete(q.id);
        else state.bookmarks.add(q.id);
        saveState();
        renderPracticeView();
      });
    }

    const prevBtn = card.querySelector('[data-action="prev"]');
    const nextBtn = card.querySelector('[data-action="next"]');
    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        if (state.currentIndex > 0) {
          state.currentIndex--;
          renderPracticeView();
        }
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        if (state.currentIndex < state.filteredIds.length - 1) {
          state.currentIndex++;
          renderPracticeView();
        }
      });
    }
  }

  // ==================== TIMED EXAM MODE ====================
  function populateExamSourceSelect() {
    const sel = $("#examSourceSelect");
    META.exams.forEach((ex) => {
      const opt = document.createElement("option");
      opt.value = String(ex.id);
      opt.textContent = `${ex.title} — 28 câu chuẩn (18 TN · 4 Đ/S · 6 TLN)`;
      sel.appendChild(opt);
    });
    sel.value = "1";
  }

  function getExamSourcePool() {
    const val = $("#examSourceSelect").value;
    if (val === "all") return ALL_QUESTIONS;
    const eid = Number(val);
    return ALL_QUESTIONS.filter((q) => q.exam === eid);
  }

  function syncExamSetupLimits() {
    const pool = getExamSourcePool();
    const max1 = pool.filter((q) => q.part === 1).length;
    const max2 = pool.filter((q) => q.part === 2).length;
    const max3 = pool.filter((q) => q.part === 3).length;

    $("#maxP1Hint").textContent = max1;
    $("#maxP2Hint").textContent = max2;
    $("#maxP3Hint").textContent = max3;

    const i1 = $("#examP1Count");
    const i2 = $("#examP2Count");
    const i3 = $("#examP3Count");
    i1.max = max1;
    i2.max = max2;
    i3.max = max3;
    if (Number(i1.value) > max1) i1.value = max1;
    if (Number(i2.value) > max2) i2.value = max2;
    if (Number(i3.value) > max3) i3.value = max3;

    const total = (Number(i1.value) || 0) + (Number(i2.value) || 0) + (Number(i3.value) || 0);
    const mins = Number($("#examTimeSelect").value) || 45;
    $("#examSetupSummary").innerHTML = `Tổng cộng: <strong>${total} câu</strong> · ${mins} phút`;
    $("#startExamBtn").disabled = total === 0;
  }

  function applyExamPreset(key) {
    $$("#examPresetRow .preset-chip").forEach((c) => c.classList.toggle("active", c.dataset.preset === key));
    $("#examTimeSelect").value = "45";
    $("#examP1Count").value = 18;
    $("#examP2Count").value = 4;
    $("#examP3Count").value = 6;

    if (key === "mix") {
      $("#examSourceSelect").value = "all";
      $("#examShuffleOptChk").checked = true;
    } else {
      const id = key.replace("de", "");
      $("#examSourceSelect").value = id;
      $("#examShuffleOptChk").checked = false;
    }
    syncExamSetupLimits();
  }

  function sampleBalanced(pool, count, shouldShuffle) {
    if (count <= 0 || pool.length === 0) return [];
    if (count >= pool.length) return shouldShuffle ? shuffleArray(pool) : pool.slice();
    if (!shouldShuffle) return pool.slice(0, count);

    const byExam = new Map();
    pool.forEach((q) => {
      if (!byExam.has(q.exam)) byExam.set(q.exam, []);
      byExam.get(q.exam).push(q);
    });
    const queues = shuffleArray([...byExam.values()].map((l) => shuffleArray(l)));
    const out = [];
    let round = 0;
    while (out.length < count) {
      let moved = false;
      for (const list of queues) {
        if (round < list.length && out.length < count) {
          out.push(list[round]);
          moved = true;
        }
      }
      if (!moved) break;
      round++;
    }
    return shuffleArray(out);
  }

  function startTimedExam(directExamId) {
    if (directExamId) {
      applyExamPreset(`de${directExamId}`);
    }

    const pool = getExamSourcePool();
    const c1 = Math.max(0, parseInt($("#examP1Count").value, 10) || 0);
    const c2 = Math.max(0, parseInt($("#examP2Count").value, 10) || 0);
    const c3 = Math.max(0, parseInt($("#examP3Count").value, 10) || 0);
    const mins = Math.max(1, parseInt($("#examTimeSelect").value, 10) || 45);
    const shuffle = $("#examShuffleOptChk").checked;

    const p1 = sampleBalanced(pool.filter((q) => q.part === 1), c1, shuffle);
    const p2 = sampleBalanced(pool.filter((q) => q.part === 2), c2, shuffle);
    const p3 = sampleBalanced(pool.filter((q) => q.part === 3), c3, shuffle);
    const selected = [...p1, ...p2, ...p3];
    if (selected.length === 0) {
      showToast("Vui lòng chọn ít nhất 1 câu hỏi!");
      return;
    }

    const srcVal = $("#examSourceSelect").value;
    const title = srcVal === "all" ? `Đề trộn ngẫu nhiên (${selected.length} câu)` : `Đề số ${srcVal} (${selected.length} câu)`;

    stopExamTimer();
    state.exam = {
      title,
      durationSec: mins * 60,
      remainingSec: mins * 60,
      elapsedSec: 0,
      items: selected.map((q) => ({
        qid: q.id,
        optionOrder: q.part === 1 ? (shuffle ? shuffleArray([0, 1, 2, 3]) : [0, 1, 2, 3]) : null
      })),
      answers: {},
      currentIndex: 0,
      submitted: false,
      result: null
    };

    if (state.activeTab !== "exam") {
      switchTab("exam");
    } else {
      renderExamView();
    }
    startExamTimer();
  }

  function stopExamTimer() {
    if (state.examTimerId) {
      clearInterval(state.examTimerId);
      state.examTimerId = null;
    }
  }

  function startExamTimer() {
    stopExamTimer();
    if (!state.exam || state.exam.submitted) return;
    updateExamTimerUI();

    state.examTimerId = setInterval(() => {
      if (!state.exam || state.exam.submitted) {
        stopExamTimer();
        return;
      }
      state.exam.elapsedSec += 1;
      state.exam.remainingSec = Math.max(0, state.exam.remainingSec - 1);
      updateExamTimerUI();
      if (state.exam.remainingSec === 0) {
        stopExamTimer();
        showToast("Hết thời gian! Hệ thống tự động nộp bài.");
        gradeTimedExam();
      }
    }, 1000);
  }

  function updateExamTimerUI() {
    if (!state.exam) return;
    const badge = $("#examTimerBadge");
    badge.classList.remove("tint-primary", "tint-warning", "tint-error", "tint-success");
    if (state.exam.submitted) {
      badge.classList.add("tint-success");
      badge.textContent = `✓ ${formatDurationText(state.exam.elapsedSec)}`;
      return;
    }
    badge.textContent = `⏱ ${formatMMSS(state.exam.remainingSec)}`;
    if (state.exam.remainingSec <= 60) badge.classList.add("tint-error");
    else if (state.exam.remainingSec <= 300) badge.classList.add("tint-warning");
    else badge.classList.add("tint-primary");
  }

  function renderExamView() {
    const setupCard = $("#examSetupCard");
    const ctrlCard = $("#examControlCard");
    const qCard = $("#examQuestionCard");

    if (!state.exam) {
      setupCard.classList.remove("hidden");
      ctrlCard.classList.add("hidden");
      qCard.classList.add("hidden");
      syncExamSetupLimits();
      renderRecentHistory();
      updateMobileBottomBar();
      return;
    }

    setupCard.classList.add("hidden");
    ctrlCard.classList.remove("hidden");
    qCard.classList.remove("hidden");

    const ex = state.exam;
    updateExamTimerUI();
    $("#examPaletteTitle").textContent = `${ex.title} — Danh sách câu hỏi`;

    const answeredCount = ex.items.filter((it) => isAnswerComplete(Q_MAP.get(it.qid), ex.answers[it.qid])).length;
    $("#examAnsweredLabel").innerHTML = ex.submitted
      ? `Hoàn thành: <strong>${ex.result.fullCorrect}/${ex.items.length}</strong> câu đúng trọn`
      : `Đã chọn: <strong>${answeredCount}/${ex.items.length}</strong> câu`;

    const actionBox = $("#examActionBtns");
    if (ex.submitted) {
      actionBox.innerHTML = `
        <button type="button" class="btn-primary btn-sm" id="examNewBtn">Chọn đề khác</button>
        <button type="button" class="btn-soft btn-sm" id="examExitAfterBtn">Về ôn luyện</button>
      `;
      $("#examNewBtn").addEventListener("click", () => {
        state.exam = null;
        renderExamView();
      });
      $("#examExitAfterBtn").addEventListener("click", () => {
        state.exam = null;
        switchTab("practice");
      });
    } else {
      actionBox.innerHTML = `
        <button type="button" class="btn-primary btn-sm" id="examSubmitBtn">Nộp bài</button>
        <button type="button" class="btn-soft btn-sm" id="examExitBtn">Thoát</button>
      `;
      $("#examSubmitBtn").addEventListener("click", promptSubmitExam);
      $("#examExitBtn").addEventListener("click", () => {
        openConfirmModal(
          "Thoát bài thi?",
          "Bài thi hiện tại chưa được nộp. Bạn có chắc muốn thoát ra màn hình chọn đề?",
          () => {
            stopExamTimer();
            state.exam = null;
            renderExamView();
          }
        );
      });
    }

    const resBox = $("#examResultBox");
    if (ex.submitted && ex.result) {
      resBox.classList.remove("hidden");
      const r = ex.result;
      resBox.innerHTML = `
        <div class="result-grid-4">
          <div class="res-cell">
            <span>Tổng điểm (thang 10)</span>
            <strong style="color:var(--primary)">${formatScore(r.score10)} / 10</strong>
            <small>${r.fullCorrect}/${ex.items.length} câu đúng trọn</small>
          </div>
          <div class="res-cell">
            <span>Phần I · Trắc nghiệm</span>
            <strong>${r.byPart[1].count > 0 ? `${r.byPart[1].fullCorrect}/${r.byPart[1].count}` : "—"}</strong>
            <small>${r.byPart[1].count > 0 ? `${formatScore(r.byPart[1].score10)} điểm` : "Không chọn"}</small>
          </div>
          <div class="res-cell">
            <span>Phần II · Đúng / Sai</span>
            <strong>${r.byPart[2].count > 0 ? `${r.byPart[2].subCorrect}/${r.byPart[2].count * 4} ý` : "—"}</strong>
            <small>${r.byPart[2].count > 0 ? `${formatScore(r.byPart[2].score10)} điểm` : "Không chọn"}</small>
          </div>
          <div class="res-cell">
            <span>Phần III · Trả lời ngắn</span>
            <strong>${r.byPart[3].count > 0 ? `${r.byPart[3].fullCorrect}/${r.byPart[3].count}` : "—"}</strong>
            <small>${r.byPart[3].count > 0 ? `${formatScore(r.byPart[3].score10)} điểm` : "Không chọn"}</small>
          </div>
        </div>
      `;
    } else {
      resBox.classList.add("hidden");
    }

    $("#examPaletteLegend").innerHTML = ex.submitted
      ? `<span><i class="swatch sw-ok"></i> Đúng</span><span><i class="swatch sw-partial"></i> 1 phần</span><span><i class="swatch sw-err"></i> Sai</span>`
      : `<span><i class="swatch sw-primary"></i> Đã chọn</span><span><i class="swatch sw-idle"></i> Chưa chọn</span>`;

    const grid = $("#examPaletteGrid");
    grid.innerHTML = ex.items
      .map((it, idx) => {
        const q = Q_MAP.get(it.qid);
        const cls = [];
        if (ex.submitted) {
          const ev = evaluateQuestion(q, ex.answers[it.qid]);
          cls.push(ev.status === "ok" ? "dot-ok" : ev.status === "partial" ? "dot-partial" : "dot-err");
        } else if (isAnswerComplete(q, ex.answers[it.qid])) {
          cls.push("dot-answered");
        }
        if (idx === ex.currentIndex) cls.push("dot-current");
        const star = state.bookmarks.has(it.qid) ? '<span class="dot-star">★</span>' : "";
        return `<button type="button" class="nav-dot ${cls.join(" ")}" data-eidx="${idx}">${idx + 1}${star}</button>`;
      })
      .join("");

    grid.querySelectorAll("[data-eidx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        ex.currentIndex = Number(btn.dataset.eidx);
        renderExamView();
      });
    });

    const curItem = ex.items[ex.currentIndex];
    const curQ = Q_MAP.get(curItem.qid);
    qCard.innerHTML = buildQuestionCardHtml({
      q: curQ,
      index: ex.currentIndex,
      total: ex.items.length,
      userAnswer: ex.answers[curItem.qid],
      revealed: ex.submitted,
      optionOrder: curItem.optionOrder,
      isExam: true
    });

    bindExamCardEvents(qCard, curItem, curQ);
    updateMobileBottomBar();
  }

  function bindExamCardEvents(card, item, q) {
    const ex = state.exam;

    if (!ex.submitted) {
      card.querySelectorAll('[data-action="pick-p1"]').forEach((btn) => {
        btn.addEventListener("click", () => {
          ex.answers[item.qid] = Number(btn.dataset.orig);
          renderExamView();
        });
      });

      card.querySelectorAll('[data-action="pick-p2"]').forEach((btn) => {
        btn.addEventListener("click", () => {
          const st = btn.dataset.st;
          const val = btn.dataset.val === "true";
          const cur = ex.answers[item.qid] && typeof ex.answers[item.qid] === "object" ? { ...ex.answers[item.qid] } : {};
          cur[st] = val;
          ex.answers[item.qid] = cur;
          renderExamView();
        });
      });

      const inp = card.querySelector('[data-action="input-p3"]');
      if (inp) {
        inp.addEventListener("input", () => {
          ex.answers[item.qid] = inp.value;
          const answeredCount = ex.items.filter((it) => isAnswerComplete(Q_MAP.get(it.qid), ex.answers[it.qid])).length;
          $("#examAnsweredLabel").innerHTML = `Đã chọn: <strong>${answeredCount}/${ex.items.length}</strong> câu`;
          const dot = $(`#examPaletteGrid [data-eidx="${ex.currentIndex}"]`);
          if (dot) dot.classList.toggle("dot-answered", inp.value.trim().length > 0);
        });
      }
    }

    const starBtn = card.querySelector('[data-action="bookmark"]');
    if (starBtn) {
      starBtn.addEventListener("click", () => {
        if (state.bookmarks.has(q.id)) state.bookmarks.delete(q.id);
        else state.bookmarks.add(q.id);
        saveState();
        renderHeaderStats();
        renderExamView();
      });
    }

    const prevBtn = card.querySelector('[data-action="prev"]');
    const nextBtn = card.querySelector('[data-action="next"]');
    if (prevBtn) {
      prevBtn.addEventListener("click", () => {
        if (ex.currentIndex > 0) {
          ex.currentIndex--;
          renderExamView();
        }
      });
    }
    if (nextBtn) {
      nextBtn.addEventListener("click", () => {
        if (ex.currentIndex < ex.items.length - 1) {
          ex.currentIndex++;
          renderExamView();
        }
      });
    }
  }

  function promptSubmitExam() {
    const ex = state.exam;
    if (!ex || ex.submitted) return;
    const done = ex.items.filter((it) => isAnswerComplete(Q_MAP.get(it.qid), ex.answers[it.qid])).length;
    const left = ex.items.length - done;
    const msg =
      left > 0
        ? `Bạn mới hoàn thành ${done}/${ex.items.length} câu (còn ${left} câu chưa làm đủ). Bạn vẫn muốn nộp bài và chấm điểm ngay?`
        : `Bạn đã trả lời đủ ${ex.items.length}/${ex.items.length} câu. Xác nhận nộp bài và xem kết quả?`;

    openConfirmModal("Nộp bài thi?", msg, gradeTimedExam);
  }

  function gradeTimedExam() {
    stopExamTimer();
    const ex = state.exam;
    if (!ex || ex.submitted) return;

    let maxW = 0;
    let earnedW = 0;
    let fullCorrect = 0;
    const byPart = {
      1: { count: 0, fullCorrect: 0, subCorrect: 0, earnedW: 0, score10: 0 },
      2: { count: 0, fullCorrect: 0, subCorrect: 0, earnedW: 0, score10: 0 },
      3: { count: 0, fullCorrect: 0, subCorrect: 0, earnedW: 0, score10: 0 }
    };

    ex.items.forEach((it) => {
      const q = Q_MAP.get(it.qid);
      const ev = evaluateQuestion(q, ex.answers[it.qid]);
      const w = q.part === 2 ? 4 : 1; // 18*1 + 4*4 + 6*1 = 40 units => P1=0.25, P2=1.0, P3=0.25!
      maxW += w;
      earnedW += w * ev.ratio;
      if (ev.status === "ok") fullCorrect++;

      byPart[q.part].count++;
      byPart[q.part].earnedW += w * ev.ratio;
      if (ev.status === "ok") byPart[q.part].fullCorrect++;
      if (q.part === 2) byPart[q.part].subCorrect += ev.correctSub || 0;

      state.progress[q.id] = {
        answer: ex.answers[it.qid] ?? null,
        checked: true,
        status: ev.status,
        ratio: ev.ratio,
        correctSub: ev.correctSub
      };
    });

    const score10 = maxW > 0 ? Math.round((earnedW / maxW) * 1000) / 100 : 0;
    [1, 2, 3].forEach((p) => {
      byPart[p].score10 = maxW > 0 ? Math.round((byPart[p].earnedW / maxW) * 1000) / 100 : 0;
    });

    ex.submitted = true;
    ex.result = { score10, fullCorrect, byPart };

    state.examHistory.unshift({
      at: Date.now(),
      title: ex.title,
      score10,
      fullCorrect,
      total: ex.items.length,
      elapsedSec: ex.elapsedSec
    });

    saveState();
    renderHeaderStats();
    renderExamView();
    showToast(`Đã chấm bài: ${formatScore(score10)} / 10 điểm`);
  }

  function renderRecentHistory() {
    const box = $("#recentExamHistory");
    if (state.examHistory.length === 0) {
      box.classList.add("hidden");
      return;
    }
    box.classList.remove("hidden");
    box.innerHTML = `
      <h3>Lịch sử thi thử gần đây</h3>
      ${state.examHistory
        .slice(0, 6)
        .map(
          (h) => `
          <div class="history-row">
            <span><strong>${escapeHtml(h.title)}</strong> · ${formatShortDate(h.at)}</span>
            <span>
              <strong style="color:var(--primary)">${formatScore(h.score10)} đ</strong>
              <span class="muted"> (${h.fullCorrect}/${h.total} câu · ${formatDurationText(h.elapsedSec)})</span>
            </span>
          </div>`
        )
        .join("")}
    `;
  }

  // ==================== STATISTICS VIEW ====================
  function renderStatsView() {
    let done = 0;
    let ok = 0;
    let wrong = 0;
    ALL_QUESTIONS.forEach((q) => {
      const r = state.progress[q.id];
      if (r && r.checked) {
        done++;
        if (r.status === "ok") ok++;
        else wrong++;
      }
    });
    const donePct = Math.round((done / ALL_QUESTIONS.length) * 100);
    const accPct = done > 0 ? Math.round((ok / done) * 100) : 0;

    $("#statsKpiGrid").innerHTML = `
      <div class="kpi-card">
        <span>Tiến độ chung</span>
        <strong>${done}/${ALL_QUESTIONS.length}</strong>
        <small>${donePct}% tổng số câu</small>
      </div>
      <div class="kpi-card">
        <span>Tỉ lệ chính xác</span>
        <strong class="text-success">${accPct}%</strong>
        <small>${ok} câu đúng trọn vẹn</small>
      </div>
      <div class="kpi-card">
        <span>Câu cần ôn lại (sai)</span>
        <strong class="text-error">${wrong}</strong>
        <small>${state.bookmarks.size} câu đang đánh dấu ★</small>
      </div>
      <div class="kpi-card">
        <span>Chuỗi đúng dài nhất</span>
        <strong style="color:var(--primary)">${state.bestStreak}</strong>
        <small>Chuỗi hiện tại: ${state.streak}</small>
      </div>
    `;

    $("#examStatsGrid").innerHTML = META.exams
      .map((ex) => {
        const qs = ALL_QUESTIONS.filter((q) => q.exam === ex.id);
        let eDone = 0;
        let eOk = 0;
        qs.forEach((q) => {
          const r = state.progress[q.id];
          if (r && r.checked) {
            eDone++;
            if (r.status === "ok") eOk++;
          }
        });
        const ePct = qs.length > 0 ? Math.round((eDone / qs.length) * 100) : 0;
        const eAcc = eDone > 0 ? Math.round((eOk / eDone) * 100) : 0;

        return `
          <div class="topic-stat-card">
            <div class="ts-head">
              <div>
                <h3>${escapeHtml(ex.title)}</h3>
                <div class="ts-sub">18 TN · 4 Đ/S · 6 Trả lời ngắn (28 câu · 10 điểm)</div>
              </div>
            </div>
            <p class="ts-summary">${escapeHtml(ex.summary)}</p>
            <div class="bar-track">
              <div class="bar-fill" style="width:${ePct}%"></div>
            </div>
            <div class="ts-meta">
              <span>Đã làm: <strong>${eDone}/${qs.length}</strong> (${ePct}%)</span>
              <span>Đúng: <strong class="text-success">${eOk} (${eAcc}%)</strong></span>
            </div>
            <div class="ts-btns">
              <button type="button" class="btn-soft btn-sm" data-study-exam="${ex.id}">Ôn từng câu</button>
              <button type="button" class="btn-primary btn-sm" data-timed-exam="${ex.id}">Thi bấm giờ (45p)</button>
            </div>
          </div>
        `;
      })
      .join("");

    $$("[data-study-exam]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.examFilter = Number(btn.dataset.studyExam);
        state.typeFilter = "all";
        renderExamFilterRow();
        switchTab("practice");
      });
    });

    $$("[data-timed-exam]").forEach((btn) => {
      btn.addEventListener("click", () => {
        startTimedExam(Number(btn.dataset.timedExam));
      });
    });
  }

  // ==================== MOBILE BOTTOM BAR ====================
  function updateMobileBottomBar() {
    const bar = $("#mobileBottomBar");
    let total = 0;
    let idx = 0;

    if (state.activeTab === "practice" && state.filteredIds.length > 0) {
      total = state.filteredIds.length;
      idx = state.currentIndex;
    } else if (state.activeTab === "exam" && state.exam) {
      total = state.exam.items.length;
      idx = state.exam.currentIndex;
    }

    if (total === 0) {
      bar.classList.add("hidden");
      return;
    }

    bar.classList.remove("hidden");
    $("#mobilePosText").textContent = `${idx + 1} / ${total}`;
    $("#mobilePrevBtn").disabled = idx === 0;
    $("#mobileNextBtn").disabled = idx >= total - 1;
  }

  // ==================== MODALS ====================
  function openModal(id) {
    $(`#${id}`).classList.remove("hidden");
  }

  function closeModal(id) {
    $(`#${id}`).classList.add("hidden");
  }

  function openConfirmModal(title, message, onConfirm) {
    $("#confirmTitle").textContent = title;
    $("#confirmMessage").textContent = message;
    state.confirmCallback = onConfirm;
    openModal("confirmModal");
  }

  function populateReferenceModal() {
    $("#refModalBody").innerHTML = META.formulaSections
      .map(
        (sec) => `
        <div class="ref-block">
          <h4>${escapeHtml(sec.title)}</h4>
          <ul class="ref-list">
            ${sec.items.map((it) => `<li>${it}</li>`).join("")}
          </ul>
        </div>`
      )
      .join("");
  }

  // ==================== EVENTS ====================
  function bindEvents() {
    $("#themeToggleBtn").addEventListener("click", () => {
      state.theme = state.theme === "dark" ? "light" : "dark";
      applyTheme();
      saveState();
    });

    $("#openRefBtn").addEventListener("click", () => openModal("refModal"));

    $("#resetProgressBtn").addEventListener("click", () => {
      openConfirmModal(
        "Đặt lại toàn bộ tiến độ?",
        "Tất cả đáp án đã làm, câu đánh dấu ★ và lịch sử thi thử sẽ được xóa về trạng thái ban đầu.",
        () => {
          state.progress = {};
          state.bookmarks.clear();
          state.streak = 0;
          state.bestStreak = 0;
          state.examHistory = [];
          saveState();
          renderHeaderStats();
          if (state.activeTab === "practice") {
            rebuildFilteredList(false);
            renderPracticeView();
          } else if (state.activeTab === "stats") {
            renderStatsView();
          } else {
            renderRecentHistory();
          }
          showToast("Đã đặt lại toàn bộ tiến độ!");
        }
      );
    });

    $$(".mode-tabs .pill").forEach((btn) => {
      btn.addEventListener("click", () => switchTab(btn.dataset.tab));
    });

    $$("#typeFilterRow .pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.typeFilter = btn.dataset.type;
        rebuildFilteredList(false);
        renderPracticeView();
      });
    });

    $("#shuffleQuestionsChk").addEventListener("change", (e) => {
      state.shuffleQuestions = e.target.checked;
      if (state.shuffleQuestions) {
        state.shuffledOrder = shuffleArray(ALL_QUESTIONS.map((q) => q.id));
      }
      rebuildFilteredList(false);
      renderPracticeView();
    });

    $("#shuffleOptionsChk").addEventListener("change", (e) => {
      state.shuffleOptions = e.target.checked;
      state.optionOrders = {};
      renderPracticeView();
    });

    $("#togglePaletteBtn").addEventListener("click", () => {
      state.paletteOpen = !state.paletteOpen;
      renderPracticeView();
    });

    $("#searchInput").addEventListener("input", (e) => {
      state.searchQuery = e.target.value;
      rebuildFilteredList(false);
      renderPracticeView();
    });

    $$("#examPresetRow .preset-chip").forEach((btn) => {
      btn.addEventListener("click", () => applyExamPreset(btn.dataset.preset));
    });
    ["#examSourceSelect", "#examTimeSelect", "#examP1Count", "#examP2Count", "#examP3Count"].forEach((sel) => {
      $(sel).addEventListener("input", syncExamSetupLimits);
      $(sel).addEventListener("change", syncExamSetupLimits);
    });
    $("#startExamBtn").addEventListener("click", () => startTimedExam());

    $("#mobilePrevBtn").addEventListener("click", () => {
      if (state.activeTab === "practice" && state.currentIndex > 0) {
        state.currentIndex--;
        renderPracticeView();
      } else if (state.activeTab === "exam" && state.exam && state.exam.currentIndex > 0) {
        state.exam.currentIndex--;
        renderExamView();
      }
    });
    $("#mobileNextBtn").addEventListener("click", () => {
      if (state.activeTab === "practice" && state.currentIndex < state.filteredIds.length - 1) {
        state.currentIndex++;
        renderPracticeView();
      } else if (state.activeTab === "exam" && state.exam && state.exam.currentIndex < state.exam.items.length - 1) {
        state.exam.currentIndex++;
        renderExamView();
      }
    });

    $$("[data-close-modal]").forEach((btn) => {
      btn.addEventListener("click", () => closeModal(btn.dataset.closeModal));
    });
    $$(".modal-backdrop").forEach((bg) => {
      bg.addEventListener("click", (e) => {
        if (e.target === bg) bg.classList.add("hidden");
      });
    });
    $("#confirmOkBtn").addEventListener("click", () => {
      const cb = state.confirmCallback;
      state.confirmCallback = null;
      closeModal("confirmModal");
      if (typeof cb === "function") cb();
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        $$(".modal-backdrop").forEach((m) => m.classList.add("hidden"));
        return;
      }
      const tag = document.activeElement ? document.activeElement.tagName : "";
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (state.activeTab === "practice") {
        if (e.key === "ArrowLeft" && state.currentIndex > 0) {
          state.currentIndex--;
          renderPracticeView();
        } else if (e.key === "ArrowRight" && state.currentIndex < state.filteredIds.length - 1) {
          state.currentIndex++;
          renderPracticeView();
        } else if (e.key.toLowerCase() === "g") {
          state.paletteOpen = !state.paletteOpen;
          renderPracticeView();
        } else {
          const map = { a: 0, b: 1, c: 2, d: 3, "1": 0, "2": 1, "3": 2, "4": 3 };
          const k = e.key.toLowerCase();
          if (k in map && state.filteredIds.length > 0) {
            const q = Q_MAP.get(state.filteredIds[state.currentIndex]);
            const rec = state.progress[q.id];
            if (q && q.part === 1 && (!rec || !rec.checked)) {
              const btn = $(`#practiceQuestionCard [data-action="pick-p1"][data-opt="${map[k]}"]`);
              if (btn) btn.click();
            }
          }
        }
      } else if (state.activeTab === "exam" && state.exam) {
        const ex = state.exam;
        if (e.key === "ArrowLeft" && ex.currentIndex > 0) {
          ex.currentIndex--;
          renderExamView();
        } else if (e.key === "ArrowRight" && ex.currentIndex < ex.items.length - 1) {
          ex.currentIndex++;
          renderExamView();
        } else if (!ex.submitted) {
          const map = { a: 0, b: 1, c: 2, d: 3, "1": 0, "2": 1, "3": 2, "4": 3 };
          const k = e.key.toLowerCase();
          if (k in map) {
            const cur = ex.items[ex.currentIndex];
            const q = Q_MAP.get(cur.qid);
            if (q && q.part === 1) {
              const btn = $(`#examQuestionCard [data-action="pick-p1"][data-opt="${map[k]}"]`);
              if (btn) btn.click();
            }
          }
        }
      }
    });
  }

  // ==================== INIT ====================
  function init() {
    loadState();
    applyTheme();
    populateReferenceModal();
    populateExamSourceSelect();
    renderExamFilterRow();
    syncExamSetupLimits();
    bindEvents();
    rebuildFilteredList(false);
    renderPracticeView();
  }

  init();
})();

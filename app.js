"use strict";

const STORAGE_KEYS = {
  currentUser: "currentUser",
  currentRole: "currentRole",
  profiles: "sudoIraqUserProfiles",
  legacyUsername: "sudoIraqUsername",
  legacySolved: "sudoIraqSolvedChallenges"
};
const ADMIN_USERNAME = "sudoiraq";
const ADMIN_PASSWORD = "sudoiraq";

const challenges = [
  { id: 1, name: "The Forgotten Square", category: "Geolocation", difficulty: "Easy", points: 100, description: "A photograph. No coordinates. Only what the camera saw.", active: true },
  { id: 2, name: "The Condor", category: "Person OSINT", difficulty: "Easy", points: 200, description: "Identify the person behind a legendary cybersecurity alias.", active: true },
  { id: 3, name: "Find The Vulnerability", category: "Vulnerability OSINT", difficulty: "Medium", points: 300, description: "Trace a critical Java security advisory to its CVE identifier.", active: true },
  { id: 4, name: "The President's Son", category: "Person OSINT", difficulty: "Medium", points: 400, description: "Connect public records and biography clues to a full identity.", active: true },
  { id: 5, name: "Follow The Name", category: "Social Media OSINT", difficulty: "Medium", points: 500, description: "Pivot from a repeated identity to a hidden trace in public sources.", active: true }
];

const answerKeys = {
  1: ["القشلة", "مبنى القشلة"],
  2: ["06/08/1963"],
  3: ["CVE-2021-44228"],
  4: ["john f kennedy jr", "john f. kennedy jr.", "john fitzgerald kennedy jr", "john fitzgerald kennedy jr."],
  5: ["sudo{pwn}"]
};

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];

function loadProgress() {
  const username = getUsername();
  if (!username) return [];
  const profiles = loadProfiles();
  const value = profiles[username]?.solved || [];
  return Array.isArray(value) ? value.filter((id) => Number.isInteger(id) && id >= 1 && id <= challenges.length) : [];
}

function loadProfiles() {
  try {
    const profiles = JSON.parse(localStorage.getItem(STORAGE_KEYS.profiles) || "{}");
    return profiles && typeof profiles === "object" && !Array.isArray(profiles) ? profiles : {};
  } catch {
    return {};
  }
}

function saveProgress(solved) {
  const username = getUsername();
  if (!username) return;
  const profiles = loadProfiles();
  profiles[username] = { ...(profiles[username] || {}), solved: [...new Set(solved)], hints: profiles[username]?.hints || [] };
  localStorage.setItem(STORAGE_KEYS.profiles, JSON.stringify(profiles));
}

function getUsername() {
  return localStorage.getItem(STORAGE_KEYS.currentUser) || "";
}

function isAdmin() {
  return localStorage.getItem(STORAGE_KEYS.currentRole) === "admin" && getUsername() === ADMIN_USERNAME;
}

function ensureProfile(username, password = "") {
  const profiles = loadProfiles();
  if (!profiles[username]) {
    profiles[username] = { solved: [], hints: [], password, createdAt: new Date().toISOString() };
    localStorage.setItem(STORAGE_KEYS.profiles, JSON.stringify(profiles));
  }
}

function findProfileUsername(value, profiles = loadProfiles()) {
  const normalized = String(value).toLowerCase();
  return Object.keys(profiles).find((username) => username.toLowerCase() === normalized) || "";
}

function migrateLegacyData() {
  const legacyUser = localStorage.getItem(STORAGE_KEYS.legacyUsername);
  if (!legacyUser) return;
  let legacySolved = [];
  try { legacySolved = JSON.parse(localStorage.getItem(STORAGE_KEYS.legacySolved) || "[]"); } catch { legacySolved = []; }
  const profiles = loadProfiles();
  if (!profiles[legacyUser]) profiles[legacyUser] = { solved: Array.isArray(legacySolved) ? legacySolved : [], hints: [] };
  localStorage.setItem(STORAGE_KEYS.profiles, JSON.stringify(profiles));
  if (legacyUser !== ADMIN_USERNAME) {
    localStorage.setItem(STORAGE_KEYS.currentUser, legacyUser);
    localStorage.setItem(STORAGE_KEYS.currentRole, "player");
  } else {
    localStorage.removeItem(STORAGE_KEYS.currentUser);
    localStorage.removeItem(STORAGE_KEYS.currentRole);
  }
  localStorage.removeItem(STORAGE_KEYS.legacyUsername);
  localStorage.removeItem(STORAGE_KEYS.legacySolved);
}

function login(event) {
  event.preventDefault();
  let username = $("#username").value.trim();
  const password = $("#password").value;
  if (!username || !password) return;
  if (username.toLowerCase() === ADMIN_USERNAME && (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD)) {
    $("#login-error").textContent = "Invalid administrator credentials.";
    $("#password").value = "";
    $("#password").focus();
    return;
  }
  const adminLogin = username === ADMIN_USERNAME && password === ADMIN_PASSWORD;
  if (!adminLogin) {
    const profiles = loadProfiles();
    const registeredUsername = findProfileUsername(username, profiles);
    if (!registeredUsername) {
      $("#login-error").textContent = "Account not found. Register a new member first.";
      return;
    }
    username = registeredUsername;
    const profile = profiles[username];
    if (profile.password && profile.password !== password) {
      $("#login-error").textContent = "Incorrect username or password.";
      $("#password").value = "";
      $("#password").focus();
      return;
    }
    if (!profile.password) {
      profile.password = password;
      profile.createdAt = profile.createdAt || new Date().toISOString();
      localStorage.setItem(STORAGE_KEYS.profiles, JSON.stringify(profiles));
    }
  }
  $("#login-error").textContent = "";
  localStorage.setItem(STORAGE_KEYS.currentUser, username);
  localStorage.setItem(STORAGE_KEYS.currentRole, adminLogin ? "admin" : "player");
  ensureProfile(username);
  showApp();
  showPage("dashboard");
}

function register(event) {
  event.preventDefault();
  const username = $("#register-username").value.trim();
  const password = $("#register-password").value;
  const confirmPassword = $("#register-confirm").value;
  if (username.toLowerCase() === ADMIN_USERNAME) {
    $("#login-error").textContent = "This username is reserved.";
    return;
  }
  if (password !== confirmPassword) {
    $("#login-error").textContent = "Passwords do not match.";
    return;
  }
  const profiles = loadProfiles();
  if (findProfileUsername(username, profiles)) {
    $("#login-error").textContent = "Username already registered.";
    return;
  }
  profiles[username] = { solved: [], hints: [], password, createdAt: new Date().toISOString() };
  localStorage.setItem(STORAGE_KEYS.profiles, JSON.stringify(profiles));
  localStorage.setItem(STORAGE_KEYS.currentUser, username);
  localStorage.setItem(STORAGE_KEYS.currentRole, "player");
  $("#login-error").textContent = "";
  $("#register-form").reset();
  showApp();
  showPage("dashboard");
}

function showAuthView(view) {
  const isRegister = view === "register";
  $("#login-form").classList.toggle("is-hidden", isRegister);
  $("#register-form").classList.toggle("is-hidden", !isRegister);
  $("#login-tab").classList.toggle("active", !isRegister);
  $("#register-tab").classList.toggle("active", isRegister);
  $("#login-tab").setAttribute("aria-selected", String(!isRegister));
  $("#register-tab").setAttribute("aria-selected", String(isRegister));
  $("#login-error").textContent = "";
  window.setTimeout(() => (isRegister ? $("#register-username") : $("#username")).focus(), 30);
}

function logout() {
  localStorage.removeItem(STORAGE_KEYS.currentUser);
  localStorage.removeItem(STORAGE_KEYS.currentRole);
  $("#app-view").classList.add("is-hidden");
  $("#login-view").classList.remove("is-hidden");
  $("#login-form").reset();
  $("#register-form").reset();
  $("#login-error").textContent = "";
  showAuthView("login");
  closeMenu();
  setTimeout(() => $("#username").focus(), 50);
}

function showApp() {
  const username = getUsername();
  if (!username) return;
  $("#login-view").classList.add("is-hidden");
  $("#app-view").classList.remove("is-hidden");
  $("#welcome-username").textContent = username;
  $("#header-username").textContent = username;
  $("#header-avatar").textContent = username.slice(0, 2).toUpperCase();
  const admin = isAdmin();
  $("#admin-badge").classList.toggle("is-hidden", !admin);
  $("#admin-access-label").classList.toggle("is-hidden", !admin);
  $("#admin-panel").classList.toggle("is-hidden", !admin);
  $("#admin-sidebar-controls").classList.toggle("is-hidden", !admin);
  $("#admin-panel-username").textContent = username;
  updateProgress();
  loadChallenges();
  renderScoreboard();
}

function showPage(page) {
  const target = $(`#${page}-page`);
  if (!target) return;
  $$(".page").forEach((item) => item.classList.remove("active-page"));
  target.classList.add("active-page");
  const isChallengePage = page.startsWith("challenge") && page !== "challenges";
  const navPage = isChallengePage ? "challenges" : page;
  $$(".nav-item[data-page]").forEach((item) => item.classList.toggle("active", item.dataset.page === navPage));
  const fileNumber = page === "challenge" ? "01" : String(page.replace("challenge", "")).padStart(2, "0");
  $("#breadcrumb-current").textContent = isChallengePage ? `challenges / file-${fileNumber}` : page;
  closeMenu();
  window.scrollTo({ top: 0, behavior: "smooth" });
  if (page === "scoreboard") renderScoreboard();
}

function loadChallenges() {
  const solved = loadProgress();
  $("#challenge-grid").innerHTML = challenges.map((challenge) => {
    const isSolved = solved.includes(challenge.id);
    const difficulty = challenge.difficulty.toLowerCase();
    return `<article class="challenge-card ${challenge.active ? "" : "locked"} ${isSolved ? "solved-card" : ""}" ${challenge.active ? `data-open-challenge="${challenge.id}" tabindex="0"` : ""}>
      <div class="challenge-card-top"><span class="challenge-index">${String(challenge.id).padStart(2, "0")}</span><span class="badge ${isSolved ? "solved" : challenge.active ? "unsolved" : ""}">${isSolved ? "SOLVED ✓" : challenge.active ? "UNSOLVED" : "COMING SOON"}</span></div>
      <div class="badge-row"><span class="badge category">${challenge.category.toUpperCase()}</span><span class="badge ${difficulty}">${challenge.difficulty.toUpperCase()}</span></div>
      <h3>${challenge.name}</h3><p>${challenge.description}</p>
      <div class="challenge-card-footer"><strong>${challenge.points} <small>PTS</small></strong><button ${challenge.active ? "" : "disabled"}>${isSolved ? "Review file →" : challenge.active ? "Start investigation →" : "Locked"}</button></div>
    </article>`;
  }).join("");
  bindChallengeCards();
}

function bindChallengeCards() {
  $$('[data-open-challenge]').forEach((card) => {
    const id = Number(card.dataset.openChallenge);
    card.addEventListener("click", () => openChallenge(id));
    card.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") { event.preventDefault(); openChallenge(id); }
    });
  });
}

function openChallenge(id) {
  const challenge = challenges.find((item) => item.id === id);
  if (!challenge || !challenge.active) return;
  showPage(id === 1 ? "challenge" : `challenge${id}`);
  const solved = loadProgress().includes(id);
  updateChallengeState(id, solved);
}

function normalizeArabic(text) {
  return String(text)
    .normalize("NFKC")
    .trim()
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/ـ/g, "")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .replace(/\s+/g, " ");
}

function normalizeCVE(value) {
  return String(value).trim().toUpperCase();
}

function normalizePersonName(value) {
  return String(value)
    .trim()
    .toLowerCase()
    .replace(/[.,]/g, "")
    .replace(/\s+/g, " ");
}

function normalizeFlag(value) {
  return String(value).trim();
}

function checkAnswer(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const challengeId = Number(form.dataset.challengeId);
  const input = form.querySelector("input");
  let value;
  let normalizeAnswer;
  if (challengeId === 1) {
    value = normalizeArabic(input.value);
    normalizeAnswer = normalizeArabic;
  } else if (challengeId === 2) {
    value = input.value.trim().replace(/\s+/g, "");
    normalizeAnswer = (answer) => answer;
  } else if (challengeId === 3) {
    value = normalizeCVE(input.value);
    normalizeAnswer = normalizeCVE;
  } else if (challengeId === 4) {
    value = normalizePersonName(input.value);
    normalizeAnswer = normalizePersonName;
  } else {
    value = normalizeFlag(input.value);
    normalizeAnswer = normalizeFlag;
  }
  const valid = answerKeys[challengeId].some((answer) => normalizeAnswer(answer) === value);
  const message = form.parentElement.querySelector(".answer-message");
  message.className = "answer-message show";
  if (valid) {
    const solved = loadProgress();
    if (!solved.includes(challengeId)) {
      solved.push(challengeId);
      saveProgress(solved);
    }
    message.classList.add("success");
    const successTitles = { 1: "تم حل التحدي بنجاح ✅", 2: "تم حل التحدي بنجاح ✅", 3: "تم تحديد الثغرة بنجاح ✅<small>Challenge 03 Solved</small>", 4: "تم تحديد الشخصية بنجاح ✅<small>Challenge 04 Solved</small>", 5: "تم العثور على الأثر المخفي بنجاح ✅<small>Challenge 05 Solved · Investigation Complete</small>" };
    message.innerHTML = `${successTitles[challengeId]}<strong>+${challenges.find((item) => item.id === challengeId).points} Points</strong>`;
    updateChallengeState(challengeId, true);
    updateProgress();
    loadChallenges();
    renderScoreboard();
  } else {
    message.classList.add("error");
    const errorMessages = {
      1: "الإجابة غير صحيحة، حاول مرة أخرى.",
      2: "الإجابة غير صحيحة، تأكد من المصادر وحاول مرة أخرى.",
      3: "رقم CVE غير صحيح. راجع الأدلة وابحث مرة أخرى.",
      4: "الإجابة غير صحيحة. حاول ربط الأدلة ببعضها وابحث مرة أخرى.",
      5: "الفلاك غير صحيح. راجع نقطة البداية ومسار البحث مرة أخرى."
    };
    message.textContent = errorMessages[challengeId];
  }
}

function updateChallengeState(challengeId, isSolved) {
  const suffix = challengeId === 1 ? "" : `-${challengeId}`;
  const status = $(`#detail-status${suffix}`);
  const input = $(`#answer-input${suffix}`);
  const button = $(`#answer-btn${suffix}`);
  const message = $(`#answer-message${suffix}`);
  status.textContent = isSolved ? "SOLVED ✓" : "UNSOLVED";
  status.className = `badge ${isSolved ? "solved" : "unsolved"}`;
  input.disabled = isSolved;
  button.disabled = isSolved;
  if (isSolved) {
    message.className = "answer-message show success";
    const solvedTitles = { 1: "تم حل التحدي بنجاح ✅", 2: "تم حل التحدي بنجاح ✅", 3: "تم تحديد الثغرة بنجاح ✅<small>Challenge 03 Solved</small>", 4: "تم تحديد الشخصية بنجاح ✅<small>Challenge 04 Solved</small>", 5: "تم العثور على الأثر المخفي بنجاح ✅<small>Challenge 05 Solved · Investigation Complete</small>" };
    message.innerHTML = `${solvedTitles[challengeId]}<strong>${challenges.find((item) => item.id === challengeId).points} Points secured</strong>`;
  } else {
    message.className = "answer-message";
    message.textContent = "";
    input.value = "";
  }
}

function updateProgress() {
  const solved = loadProgress();
  const score = solved.reduce((total, id) => total + (challenges.find((item) => item.id === id)?.points || 0), 0);
  const percentage = Math.round((solved.length / challenges.length) * 100);
  $("#solved-stat").innerHTML = `${solved.length} <em>/ 5</em>`;
  $("#score-stat").textContent = score.toLocaleString();
  $("#progress-stat").textContent = `${percentage}%`;
  $("#progress-label").textContent = `${percentage}%`;
  $("#progress-solved-text").textContent = solved.length;
  $("#archive-solved").textContent = solved.length;
  $("#completion-banner").classList.toggle("is-hidden", solved.length !== challenges.length);
  requestAnimationFrame(() => { $("#progress-bar").style.width = `${percentage}%`; });
  $$(".milestones span").forEach((item, index) => item.classList.toggle("reached", index * 20 <= percentage));
}

function showHint(event) {
  const button = event.currentTarget;
  const hint = document.getElementById(button.getAttribute("aria-controls"));
  hint.classList.toggle("is-hidden");
  button.textContent = hint.classList.contains("is-hidden") ? "⌁ عرض تلميح" : "× إخفاء التلميح";
  button.setAttribute("aria-expanded", String(!hint.classList.contains("is-hidden")));
}

function renderScoreboard() {
  const username = getUsername() || "Operator";
  const profiles = loadProfiles();
  const rows = Object.entries(profiles).map(([player, profile]) => {
    const solved = Array.isArray(profile.solved) ? profile.solved : [];
    const score = solved.reduce((total, id) => total + (challenges.find((item) => item.id === id)?.points || 0), 0);
    return { player, solved: solved.length, score, current: player === username, admin: player === ADMIN_USERNAME };
  }).sort((a, b) => b.score - a.score || b.solved - a.solved || a.player.localeCompare(b.player));
  const topThree = rows.slice(0, 3).map((row, index) => ({ ...row, rank: index + 1 }));
  const podiumOrder = topThree.length === 3 ? [topThree[1], topThree[0], topThree[2]] : topThree.length === 2 ? [topThree[1], topThree[0]] : topThree;
  $("#podium-body").className = `podium count-${podiumOrder.length}`;
  $("#podium-body").innerHTML = podiumOrder.map((row) => `<article class="${row.rank === 1 ? "first" : ""}">
    ${row.rank === 1 ? '<span class="crown">⌃</span>' : ""}<span class="podium-rank">${row.rank}</span><div class="podium-avatar">${escapeHTML(row.player.slice(0, 2).toUpperCase())}</div><h3>${escapeHTML(row.player)}</h3><p>${row.solved} solved</p><strong>${row.score.toLocaleString()}</strong>
  </article>`).join("");
  $("#scoreboard-body").innerHTML = rows.map((row, index) => `<div class="score-row ${row.current ? "current" : ""}">
    <span class="rank">#${String(index + 1).padStart(2, "0")}</span>
    <span class="player-cell"><span class="mini-avatar">${escapeHTML(row.player.slice(0, 2).toUpperCase())}</span><span>${escapeHTML(row.player)}${row.admin ? '<small class="score-admin-label">ADMIN</small>' : ""}${row.current ? '<small class="you-label">YOU</small>' : ""}</span></span>
    <span class="solved-cell">${row.solved} / 5</span><span class="score-cell">${row.score.toLocaleString()}</span>
  </div>`).join("");
}

function escapeHTML(value) {
  return String(value).replace(/[&<>'"]/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "'": "&#39;", '"': "&quot;" }[char]));
}

function openImageModal() {
  $("#image-modal").classList.add("open");
  $("#image-modal").setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  $("#modal-close").focus();
}

function closeImageModal() {
  $("#image-modal").classList.remove("open");
  $("#image-modal").setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
  $("#evidence-button").focus();
}

function toggleMenu() {
  const open = $("#sidebar").classList.toggle("open");
  $("#sidebar-overlay").classList.toggle("open", open);
  $("#menu-btn").setAttribute("aria-expanded", String(open));
}

function closeMenu() {
  $("#sidebar").classList.remove("open");
  $("#sidebar-overlay").classList.remove("open");
  $("#menu-btn").setAttribute("aria-expanded", "false");
}

let resetMode = "mine";

function openResetModal(mode) {
  if (!isAdmin()) return;
  resetMode = mode;
  const isAll = mode === "all";
  $("#reset-modal-title").textContent = isAll ? "Reset All Local Progress?" : "Reset Dashboard?";
  $("#reset-modal-copy").textContent = isAll
    ? "This action will reset all locally stored CTF progress."
    : "سيتم حذف تقدم التحديات والنقاط وحالة التحديات المخزنة محلياً.";
  $("#reset-modal-question").textContent = isAll ? "Type RESET to continue." : "هل أنت متأكد من المتابعة؟";
  $("#reset-confirm-wrap").classList.toggle("is-hidden", !isAll);
  $("#reset-confirm-input").value = "";
  $("#confirm-reset-btn").disabled = isAll;
  $("#confirm-reset-btn").textContent = isAll ? "Confirm Reset" : "Reset";
  $("#reset-modal").classList.add("open");
  $("#reset-modal").setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
  (isAll ? $("#reset-confirm-input") : $("#cancel-reset-btn")).focus();
}

function closeResetModal() {
  $("#reset-modal").classList.remove("open");
  $("#reset-modal").setAttribute("aria-hidden", "true");
  document.body.style.overflow = "";
}

function resetMyProgress() {
  saveProgress([]);
  const profiles = loadProfiles();
  if (profiles[getUsername()]) profiles[getUsername()].hints = [];
  localStorage.setItem(STORAGE_KEYS.profiles, JSON.stringify(profiles));
}

function resetAllCTFData() {
  if (!isAdmin()) return;
  const profiles = loadProfiles();
  Object.keys(profiles).forEach((username) => {
    profiles[username] = { ...profiles[username], solved: [], hints: [] };
  });
  localStorage.setItem(STORAGE_KEYS.profiles, JSON.stringify(profiles));
  localStorage.removeItem(STORAGE_KEYS.legacySolved);
}

function refreshAfterReset() {
  $$(".hint-box").forEach((hint) => hint.classList.add("is-hidden"));
  $$(".hint-btn").forEach((button) => {
    button.textContent = "⌁ عرض تلميح";
    button.setAttribute("aria-expanded", "false");
  });
  challenges.forEach((challenge) => updateChallengeState(challenge.id, false));
  updateProgress();
  loadChallenges();
  renderScoreboard();
  showPage("dashboard");
  const toast = $("#reset-toast");
  toast.classList.add("show");
  window.setTimeout(() => toast.classList.remove("show"), 4200);
}

function confirmReset() {
  if (!isAdmin()) return;
  if (resetMode === "all") {
    if ($("#reset-confirm-input").value !== "RESET") return;
    resetAllCTFData();
  } else {
    resetMyProgress();
  }
  closeResetModal();
  refreshAfterReset();
}

function init() {
  migrateLegacyData();
  $("#login-form").addEventListener("submit", login);
  $("#register-form").addEventListener("submit", register);
  $$("[data-auth-view]").forEach((button) => button.addEventListener("click", () => showAuthView(button.dataset.authView)));
  $("#logout-btn").addEventListener("click", logout);
  $$(".answer-form").forEach((form) => form.addEventListener("submit", checkAnswer));
  $$(".hint-btn").forEach((button) => button.addEventListener("click", showHint));
  $("#evidence-button").addEventListener("click", openImageModal);
  $("#modal-close").addEventListener("click", closeImageModal);
  $("#image-modal").addEventListener("click", (event) => { if (event.target === $("#image-modal")) closeImageModal(); });
  $("#menu-btn").addEventListener("click", toggleMenu);
  $("#sidebar-overlay").addEventListener("click", closeMenu);
  $$("[data-reset]").forEach((button) => button.addEventListener("click", () => openResetModal(button.dataset.reset)));
  $("#cancel-reset-btn").addEventListener("click", closeResetModal);
  $("#confirm-reset-btn").addEventListener("click", confirmReset);
  $("#reset-confirm-input").addEventListener("input", (event) => { $("#confirm-reset-btn").disabled = event.target.value !== "RESET"; });
  $("#reset-modal").addEventListener("click", (event) => { if (event.target === $("#reset-modal")) closeResetModal(); });
  $$('[data-page]').forEach((button) => button.addEventListener("click", () => showPage(button.dataset.page)));
  $$('[data-go]').forEach((button) => button.addEventListener("click", () => showPage(button.dataset.go)));
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && $("#image-modal").classList.contains("open")) closeImageModal();
    if (event.key === "Escape" && $("#reset-modal").classList.contains("open")) closeResetModal();
    if (event.key === "Escape") closeMenu();
  });
  if (getUsername()) { showApp(); showPage("dashboard"); } else { $("#username").focus(); }
}

document.addEventListener("DOMContentLoaded", init);

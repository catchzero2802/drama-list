/* ═══════════════════════════════════════════════════════════
   JOLENE'S DRAMA LIST — app.js (complete final version)
   ═══════════════════════════════════════════════════════════ */

const TMDB_API_KEY   = "ba8ddf8e7b60437308efe36024b1c3d6";
const ADMIN_PASSWORD = "210326";
const YOUTUBE_API_KEY = "AIzaSyAQLbQiplp348fWJS6Br8LEDGDplNn3q7Y";

const firebaseConfig = {
  apiKey: "AIzaSyBf9paX6A8wndbNXQeYop8pkfKC_vFMeOk",
  authDomain: "drama-list-810d4.firebaseapp.com",
  databaseURL: "https://drama-list-810d4-default-rtdb.asia-southeast1.firebasedatabase.app",
  projectId: "drama-list-810d4",
  storageBucket: "drama-list-810d4.firebasestorage.app",
  messagingSenderId: "198560796882",
  appId: "1:198560796882:web:77b4190e79803320c3dd0b"
};

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-app.js";
import { getDatabase, ref, onValue, set, remove, update } from "https://www.gstatic.com/firebasejs/10.12.0/firebase-database.js";

const firebaseApp = initializeApp(firebaseConfig);
const db          = getDatabase(firebaseApp);
const dramasRef   = ref(db, "dramas");

let dramas = {}, isAdmin = false, currentSort = "added";
let filterStatus = "", filterCountry = "", filterMood = "";
let dotdId = "";
let lastMatches = [];
let noteClicks = 0;

// moods she can tag a drama with
const MOODS = [
  { key:"cried",      emoji:"😭", label:"Cried" },
  { key:"funny",      emoji:"😂", label:"Funny" },
  { key:"binge",      emoji:"🔥", label:"Binge-worthy" },
  { key:"heartbreak", emoji:"💔", label:"Heartbreaking" }
];

onValue(dramasRef, (snapshot) => {
  const prev = Object.keys(dramas).length;
  dramas = snapshot.val() || {};
  const curr = Object.keys(dramas).length;
  if (curr > prev && prev > 0) checkMilestone(curr);
  render();
  renderDotd();
});

// ── Dark mode ────────────────────────────────────────────────
function toggleDark() {
  document.body.classList.toggle("dark");
  const on = document.body.classList.contains("dark");
  document.getElementById("darkBtn").textContent = on ? "☀️" : "🌙";
  localStorage.setItem("dark", on);
}
if (localStorage.getItem("dark") === "true") {
  document.body.classList.add("dark");
  document.getElementById("darkBtn").textContent = "☀️";
}

// ── Birthday note ────────────────────────────────────────────
function revealNote() {
  noteClicks++;
  if (noteClicks >= 3) {
    document.getElementById("noteBg").classList.add("open");
    noteClicks = 0;
  } else {
    showToast("✿ click " + (3 - noteClicks) + " more times...");
  }
}
function closeNote() { document.getElementById("noteBg").classList.remove("open"); }

// ── Password modal ────────────────────────────────────────────
function openPasswordModal() {
  if (isAdmin) { setAdmin(false); return; }
  document.getElementById("modalBg").classList.add("open");
  document.getElementById("pwInput").value = "";
  document.getElementById("pwErr").textContent = "";
  setTimeout(() => document.getElementById("pwInput").focus(), 120);
}
function closePasswordModal() { document.getElementById("modalBg").classList.remove("open"); }
function checkPassword() {
  if (document.getElementById("pwInput").value === ADMIN_PASSWORD) {
    closePasswordModal(); setAdmin(true);
  } else {
    document.getElementById("pwErr").textContent = "Wrong password — try again";
    document.getElementById("pwInput").value = "";
    document.getElementById("pwInput").focus();
  }
}
function setAdmin(v) {
  isAdmin = v;
  const btn = document.getElementById("adminToggle");
  const panel = document.getElementById("addPanel");
  document.querySelector(".page-wrap").classList.toggle("admin-mode", v);
  if (v) { btn.textContent = "🔓 done editing"; btn.classList.add("active"); panel.classList.add("open"); document.getElementById("titleInput").focus(); }
  else   { btn.textContent = "🔒 manage list";  btn.classList.remove("active"); panel.classList.remove("open"); }
  render();
  renderActors();
}

// ── Helpers ───────────────────────────────────────────────────
function mapCountry(codes) {
  if (!codes || !codes.length) return "Other";
  const m = { KR:"Korean", CN:"Chinese", JP:"Japanese", TH:"Thai", TW:"Taiwanese", HK:"Chinese" };
  return m[codes[0]] || "Other";
}
function mapGenres(ids) {
  const m = {10759:"Action",16:"Animation",35:"Comedy",80:"Crime",99:"Documentary",18:"Drama",10751:"Family",10762:"Kids",9648:"Mystery",10763:"News",10764:"Reality",10765:"Sci-Fi",10766:"Soap",10767:"Talk",10768:"War",37:"Western",10749:"Romance",27:"Horror",53:"Thriller",14:"Fantasy",36:"History",10402:"Music"};
  return (ids||[]).slice(0,3).map(id=>m[id]).filter(Boolean);
}
function countryEmoji(c) {
  const m = {Korean:"🇰🇷",Chinese:"🇨🇳",Japanese:"🇯🇵",Thai:"🇹🇭",Taiwanese:"🇹🇼"};
  return m[c]||"🎭";
}
function escHtml(s) {
  return (s||"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function showToast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.classList.add("show");
  setTimeout(()=>t.classList.remove("show"),2600);
}
function spawnPetals() {
  const c = document.getElementById("petals");
  ["🌸","🌺","✿","❀","🌷"].forEach(s=>{
    for(let i=0;i<3;i++){
      const el = document.createElement("span");
      el.className = "petal"; el.textContent = s;
      el.style.left = Math.random()*100+"%";
      el.style.fontSize = (11+Math.random()*12)+"px";
      el.style.animationDuration = (3.5+Math.random()*5)+"s";
      el.style.animationDelay = (Math.random()*6)+"s";
      c.appendChild(el);
    }
  });
}

// ── TMDB fetch ────────────────────────────────────────────────
async function fetchTMDB(title) {
  if (!TMDB_API_KEY || TMDB_API_KEY === "PASTE_YOUR_TMDB_KEY_HERE")
    return { poster:"", year:new Date().getFullYear(), country:"Korean", genres:[], seasons:{} };
  try {
    const res  = await fetch(`https://api.themoviedb.org/3/search/multi?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(title)}&language=en-US`);
    const data = await res.json();
    const results = (data.results||[]).filter(r=>r.poster_path);
    if (!results.length) return { poster:"", year:new Date().getFullYear(), country:"Korean", genres:[], seasons:{} };
    const best    = results.find(r=>r.media_type==="tv") || results[0];
    const poster  = `https://image.tmdb.org/t/p/w300${best.poster_path}`;
    const dateStr = best.first_air_date || best.release_date || "";
    const year    = dateStr ? parseInt(dateStr.slice(0,4)) : new Date().getFullYear();
    const country = mapCountry(best.origin_country);
    const genres  = mapGenres(best.genre_ids);
    const tmdbId  = best.id;
    let seasons = {};
    if (best.media_type === "tv" && tmdbId) {
      try {
        const showRes  = await fetch(`https://api.themoviedb.org/3/tv/${tmdbId}?api_key=${TMDB_API_KEY}&language=en-US`);
        const showData = await showRes.json();
        const realSeasons = (showData.seasons||[]).filter(s=>s.season_number>0);
        if (realSeasons.length > 1) {
          realSeasons.forEach(s => {
            const sId = "s_"+s.season_number;
            seasons[sId] = { id:sId, num:s.season_number, poster:s.poster_path?`https://image.tmdb.org/t/p/w300${s.poster_path}`:poster, status:"", episodes:"", totalEpisodes:s.episode_count||"", rating:0 };
          });
        }
      } catch(e) {}
    }
    return { poster, year, country, genres, seasons };
  } catch(e) { return { poster:"", year:new Date().getFullYear(), country:"Korean", genres:[], seasons:{} }; }
}

// ── Add drama ─────────────────────────────────────────────────
async function addDrama() {
  const title = document.getElementById("titleInput").value.trim();
  if (!title) { showToast("✦ Please enter a drama title"); return; }
  const exists = Object.values(dramas).find(d=>d.title.toLowerCase()===title.toLowerCase());
  if (exists) { showToast("✦ Already in the list!"); return; }
  const btn = document.getElementById("addBtn");
  btn.disabled = true; btn.textContent = "Fetching info...";
  const [tmdb, yt] = await Promise.all([fetchTMDB(title), searchOST(title, 1)]);
  const ost = yt.items.length ? ytUrl(yt.items[0].id) : "";
  const manualYear    = parseInt(document.getElementById("yearInput").value);
  const manualCountry = document.getElementById("countryInput").value;
  const id = "d_"+Date.now();
  await set(ref(db,`dramas/${id}`), { id, title, year:manualYear||tmdb.year, country:manualCountry||tmdb.country, genres:tmdb.genres, fav:false, addedAt:Date.now(), poster:tmdb.poster, status:"", rating:0, episodes:"", totalEpisodes:"", rewatches:0, notes:"", ost, seasons:tmdb.seasons||{} });
  document.getElementById("titleInput").value = "";
  document.getElementById("yearInput").value = "";
  document.getElementById("countryInput").value = "";
  showToast("✓ Added: "+title+(tmdb.poster?" 🖼":"")+(ost?" 🎵":"")+ytNote(yt));
  btn.disabled = false; btn.textContent = "+ Add";
}

// ── Bulk add ──────────────────────────────────────────────────
async function bulkAdd() {
  const raw = document.getElementById("bulkInput").value.trim();
  if (!raw) { showToast("✦ Paste some drama titles first"); return; }
  const lines = [...new Set(raw.split("\n").map(l=>l.trim()).filter(l=>l.length>0))];
  const existingTitles = Object.values(dramas).map(d=>d.title.toLowerCase());
  const toAdd = lines.filter(l=>!existingTitles.includes(l.toLowerCase()));
  const skipped = lines.length - toAdd.length;
  if (!toAdd.length) { showToast("All dramas already in the list!"); return; }
  const btn = document.getElementById("bulkBtn");
  const progress = document.getElementById("bulkProgress");
  btn.disabled = true;
  progress.innerHTML = `<div>Adding <strong>${toAdd.length}</strong> dramas${skipped?` (${skipped} skipped)`:""}... 🌸</div><div class="prog-bar-wrap"><div class="prog-bar" id="progBar" style="width:0%"></div></div>`;
  let done = 0;
  for (const title of toAdd) {
    const tmdb = await fetchTMDB(title);
    const id = "d_"+Date.now()+"_"+Math.random().toString(36).slice(2,6);
    await set(ref(db,`dramas/${id}`), { id, title, year:tmdb.year, country:tmdb.country, genres:tmdb.genres, fav:false, addedAt:Date.now()-(toAdd.length-done)*10, poster:tmdb.poster, status:"", rating:0, episodes:"", totalEpisodes:"", rewatches:0, notes:"", ost:"", seasons:tmdb.seasons||{} });
    done++;
    document.getElementById("progBar").style.width = Math.round(done/toAdd.length*100)+"%";
    progress.querySelector("div").textContent = `Added ${done} of ${toAdd.length}${skipped?` (${skipped} skipped)`:""}... 🌸`;
    await new Promise(r=>setTimeout(r,300));
  }
  progress.innerHTML = `✓ Done! Added <strong>${done}</strong> dramas${skipped?`, skipped ${skipped} duplicates`:""} 🎉${ytReady()?`<br>🎵 Tap “Find missing OSTs” below to add their theme songs.`:""}`;
  document.getElementById("bulkInput").value = "";
  btn.disabled = false;
  showToast(`✓ Imported ${done} dramas!`);
}

// ── Detail modal ──────────────────────────────────────────────
let currentDetailId = "";
let currentTab = "info";

function openDetail(id) {
  currentDetailId = id;
  currentTab = "info";
  renderDetail();
  document.getElementById("detailBg").classList.add("open");
}

function closeDetail() {
  document.getElementById("detailBg").classList.remove("open");
  currentDetailId = "";
}

function switchTab(tab) {
  currentTab = tab;
  renderDetail();
}

function renderDetail() {
  const id = currentDetailId;
  const d  = dramas[id];
  if (!d) return;
  if (currentTab === "edit" && !isAdmin) currentTab = "info";
  const genreHTML  = (d.genres||[]).map(g=>`<span class="detail-genre">${g}</span>`).join("");
  const posterHTML = d.poster ? `<img src="${d.poster}" style="width:100%;border-radius:10px" onerror="this.style.display='none'">` : `<div class="detail-poster-ph">${countryEmoji(d.country)}</div>`;
  const ratingHTML = [1,2,3,4,5].map(i=>`<span class="detail-star" onclick="setRating('${id}',${i})" id="star_${id}_${i}">${i<=(d.rating||0)?"★":"☆"}</span>`).join("");
  const seasons    = d.seasons || {};
  const seasonCount= Object.keys(seasons).length;
  const infoActive    = currentTab==="info"    ? "active":"";
  const seasonsActive = currentTab==="seasons" ? "active":"";
  const editActive    = currentTab==="edit"    ? "active":"";
  let seasonsHTML = "";
  if (currentTab === "seasons") {
    const seasonList = Object.values(seasons).sort((a,b)=>a.num-b.num);
    seasonsHTML = `<div class="seasons-list">${seasonList.map(s=>seasonRowHTML(id,s)).join("")}</div>${isAdmin?`<button class="btn-add-season" onclick="addSeason('${id}')">+ Add Season</button>`:""}`;
  }
  const moodsOn   = d.moods || {};
  const moodChips = MOODS
    .filter(m => isAdmin || moodsOn[m.key])
    .map(m => `<button class="mood-chip ${moodsOn[m.key]?"active":""}" id="mood_${id}_${m.key}" ${isAdmin?`onclick="toggleMood('${id}','${m.key}')"`:"disabled"}>${m.emoji} ${m.label}</button>`)
    .join("");
  const moodsHTML = moodChips ? `<div class="detail-field" style="margin-bottom:14px"><div class="detail-label">How it felt</div><div class="mood-chips">${moodChips}</div></div>` : "";

  const countryOptions = ["Korean","Chinese","Japanese","Thai","Taiwanese","Other"]
    .map(c => `<option value="${c}" ${d.country===c?"selected":""}>${c==="Other"?"🌐":countryEmoji(c)} ${c}</option>`).join("");
  const editHTML = (currentTab === "edit" && isAdmin) ? `
    <div class="detail-field" style="margin-bottom:12px">
      <div class="detail-label">Title</div>
      <input class="detail-input" id="edit_title" type="text" value="${escHtml(d.title)}">
    </div>
    <div class="detail-row">
      <div class="detail-field">
        <div class="detail-label">Year</div>
        <input class="detail-input" id="edit_year" type="number" value="${d.year||""}">
      </div>
      <div class="detail-field">
        <div class="detail-label">Country</div>
        <select class="detail-select" id="edit_country">${countryOptions}</select>
      </div>
    </div>
    <button class="detail-save" style="margin-top:0" onclick="saveEdits('${id}')">Save details ✦</button>
    <div class="edit-divider"><span>wrong poster or info?</span></div>
    <button class="btn-find" onclick="findMatches('${id}')">🔍 Find the right match on TMDB</button>
    <div class="match-grid" id="matchGrid"></div>
    <div class="detail-label" style="margin-top:14px">…or paste your own poster image link</div>
    <div class="ost-input-row">
      <input class="detail-input" id="edit_posterUrl" type="url" placeholder="https://…">
      <button class="play-ost-btn" onclick="usePosterUrl('${id}')">Use</button>
    </div>` : "";

  const infoHTML = currentTab === "info" ? `
    <div class="detail-row">
      <div class="detail-field">
        <div class="detail-label">Overall Status</div>
        <select class="detail-select" id="det_status" onchange="saveField('${id}','status',this.value)">
          <option value="" ${!d.status?"selected":""}>— Not set —</option>
          <option value="Completed" ${d.status==="Completed"?"selected":""}>✅ Completed</option>
          <option value="Watching" ${d.status==="Watching"?"selected":""}>▶️ Watching</option>
          <option value="Plan to Watch" ${d.status==="Plan to Watch"?"selected":""}>📌 Plan to Watch</option>
          <option value="Dropped" ${d.status==="Dropped"?"selected":""}>❌ Dropped</option>
        </select>
      </div>
      <div class="detail-field">
        <div class="detail-label">Rewatches</div>
        <div style="display:flex;gap:6px;align-items:center">
          <button onclick="changeRewatch('${id}',-1)" style="background:var(--surface2);border:1.5px solid var(--border);border-radius:8px;width:30px;height:30px;cursor:pointer;font-size:16px;color:var(--text)">−</button>
          <span id="rewatch_${id}" style="font-size:16px;font-weight:500;min-width:20px;text-align:center">${d.rewatches||0}</span>
          <button onclick="changeRewatch('${id}',1)" style="background:var(--surface2);border:1.5px solid var(--border);border-radius:8px;width:30px;height:30px;cursor:pointer;font-size:16px;color:var(--text)">+</button>
        </div>
      </div>
    </div>
    ${moodsHTML}
    <div class="detail-field" style="margin-bottom:14px">
      <div class="detail-label">Personal notes</div>
      <textarea class="detail-textarea" id="det_notes" placeholder="Your thoughts...">${escHtml(d.notes||"")}</textarea>
    </div>
    <div class="detail-field">
      <div class="detail-label">OST (YouTube link)</div>
      <div class="ost-input-row">
        <input class="detail-input" id="det_ost" type="url" placeholder="Paste YouTube URL..." value="${escHtml(d.ost||"")}">
        <button class="play-ost-btn" onclick="playOST('${id}')">▶ Play</button>
        ${isAdmin?`<button class="play-ost-btn" onclick="findOstFor('${id}')" title="Find a theme song on YouTube">🔎</button>`:""}
      </div>
      <div class="ost-results" id="ostResults"></div>
    </div>
    <button class="detail-save" onclick="saveDetail('${id}')">Save changes ✦</button>` : "";
  document.getElementById("detailContent").innerHTML = `
    <div class="detail-top">
      <div class="detail-poster">${posterHTML}</div>
      <div class="detail-info">
        <div class="detail-title">${escHtml(d.title)}</div>
        <div class="detail-sub">${d.year}${d.country?" · "+d.country:""}${seasonCount?` · ${seasonCount} season${seasonCount>1?"s":""}`:""}</div>
        <div class="detail-genres">${genreHTML}</div>
        <div class="detail-label" style="margin-top:8px">Overall Rating</div>
        <div class="detail-stars">${ratingHTML}</div>
      </div>
    </div>
    <div class="detail-tabs">
      <button class="detail-tab ${infoActive}" onclick="switchTab('info')">Info</button>
      <button class="detail-tab ${seasonsActive}" onclick="switchTab('seasons')">Seasons ${seasonCount?`<span class="season-count">${seasonCount}</span>`:""}</button>
      ${isAdmin?`<button class="detail-tab ${editActive}" onclick="switchTab('edit')">✎ Edit</button>`:""}
    </div>
    ${infoHTML}${seasonsHTML}${editHTML}`;
}

function seasonRowHTML(dramaId, s) {
  const scMap = {"Completed":"Completed","Watching":"Watching","Plan to Watch":"PlantoWatch","Dropped":"Dropped"};
  const sc = s.status ? `status-${scMap[s.status]||""}` : "";
  return `
    <div class="season-row" id="srow_${s.id}">
      <div class="season-poster" onclick="openPosterLightbox('${s.poster||""}')" style="cursor:${s.poster?'pointer':'default'}">
        ${s.poster?`<img src="${s.poster}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">` : ""}
        <div style="${s.poster?"display:none;":""}width:100%;height:100%;background:linear-gradient(135deg,var(--pink),var(--gold));display:flex;align-items:center;justify-content:center;font-size:16px;border-radius:6px">S${s.num}</div>
      </div>
      <div class="season-info">
        <div class="season-title">Season ${s.num}</div>
        <div style="display:flex;gap:6px;align-items:center;margin-top:4px;flex-wrap:wrap">
          ${s.status?`<span class="status-tag ${sc}" style="font-size:10px">${s.status}</span>`:""}
          ${s.episodes?`<span style="font-size:11px;color:var(--muted)">Ep ${s.episodes}${s.totalEpisodes?"/"+s.totalEpisodes:""}</span>`:""}
        </div>
        <div style="display:flex;gap:2px;margin-top:3px">${[1,2,3,4,5].map(i=>`<span style="font-size:11px;color:var(--accent2)">${i<=(s.rating||0)?"★":"☆"}</span>`).join("")}</div>
      </div>
      ${isAdmin?`<button class="season-edit-btn" onclick="openSeasonEdit('${dramaId}','${s.id}')">✎</button>`:""}
    </div>`;
}

async function addSeason(dramaId) {
  const d = dramas[dramaId]; if (!d) return;
  const seasons = d.seasons || {};
  const nextNum = Object.keys(seasons).length + 1;
  const sId = "s_"+Date.now();
  let poster = d.poster || "";
  if (TMDB_API_KEY && TMDB_API_KEY !== "PASTE_YOUR_TMDB_KEY_HERE") {
    try {
      const res  = await fetch(`https://api.themoviedb.org/3/search/tv?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(d.title)}&language=en-US`);
      const data = await res.json();
      const show = data.results?.[0];
      if (show) {
        const sRes  = await fetch(`https://api.themoviedb.org/3/tv/${show.id}/season/${nextNum}?api_key=${TMDB_API_KEY}&language=en-US`);
        const sData = await sRes.json();
        if (sData.poster_path) poster = `https://image.tmdb.org/t/p/w300${sData.poster_path}`;
      }
    } catch(e) {}
  }
  await set(ref(db,`dramas/${dramaId}/seasons/${sId}`), { id:sId, num:nextNum, poster, status:"", episodes:"", totalEpisodes:"", rating:0 });
  showToast(`✓ Season ${nextNum} added!`);
}

let currentSeasonId = "", currentSeasonDrama = "";

function openSeasonEdit(dramaId, sId) {
  currentSeasonDrama = dramaId; currentSeasonId = sId;
  const s = dramas[dramaId]?.seasons?.[sId]; if (!s) return;
  document.getElementById("sNum").textContent = `Season ${s.num}`;
  document.getElementById("sStatus").value = s.status || "";
  document.getElementById("sEp").value = s.episodes || "";
  document.getElementById("sTep").value = s.totalEpisodes || "";
  document.getElementById("sRatingVal").textContent = s.rating || 0;
  renderSeasonStars(s.rating || 0);
  document.getElementById("seasonEditBg").classList.add("open");
}
function closeSeasonEdit() { document.getElementById("seasonEditBg").classList.remove("open"); }
function renderSeasonStars(val) { document.querySelectorAll(".s-star").forEach((el,i)=>{ el.textContent = i < val ? "★" : "☆"; }); }
function setSeasonRating(val) {
  const current = parseInt(document.getElementById("sRatingVal").textContent) || 0;
  const newVal = current === val ? 0 : val;
  document.getElementById("sRatingVal").textContent = newVal;
  renderSeasonStars(newVal);
}
async function saveSeasonEdit() {
  const status = document.getElementById("sStatus").value;
  const episodes = document.getElementById("sEp").value;
  const totalEpisodes = document.getElementById("sTep").value;
  const rating = parseInt(document.getElementById("sRatingVal").textContent) || 0;
  await set(ref(db,`dramas/${currentSeasonDrama}/seasons/${currentSeasonId}/status`), status);
  await set(ref(db,`dramas/${currentSeasonDrama}/seasons/${currentSeasonId}/episodes`), episodes);
  await set(ref(db,`dramas/${currentSeasonDrama}/seasons/${currentSeasonId}/totalEpisodes`), totalEpisodes);
  await set(ref(db,`dramas/${currentSeasonDrama}/seasons/${currentSeasonId}/rating`), rating);
  closeSeasonEdit(); showToast("✓ Season saved!"); renderDetail();
}
async function deleteSeasonEdit() {
  if (!confirm("Remove this season?")) return;
  await remove(ref(db,`dramas/${currentSeasonDrama}/seasons/${currentSeasonId}`));
  closeSeasonEdit(); showToast("Season removed"); renderDetail();
}

async function saveField(id, field, value) { await set(ref(db,`dramas/${id}/${field}`), value); }

async function setRating(id, val) {
  const current = dramas[id]?.rating || 0;
  const newRating = current === val ? 0 : val;
  await set(ref(db,`dramas/${id}/rating`), newRating);
  for (let i=1;i<=5;i++) { const el=document.getElementById(`star_${id}_${i}`); if(el) el.textContent=i<=newRating?"★":"☆"; }
}
async function changeRewatch(id, delta) {
  const newVal = Math.max(0,(dramas[id]?.rewatches||0)+delta);
  await set(ref(db,`dramas/${id}/rewatches`), newVal);
  const el = document.getElementById(`rewatch_${id}`); if(el) el.textContent = newVal;
}
async function saveDetail(id) {
  await set(ref(db,`dramas/${id}/notes`), document.getElementById("det_notes")?.value||"");
  await set(ref(db,`dramas/${id}/ost`), document.getElementById("det_ost")?.value||"");
  showToast("✓ Saved!"); closeDetail();
}

// ── OST Player ────────────────────────────────────────────────
function playOST(id) {
  const ost = document.getElementById("det_ost")?.value || dramas[id]?.ost || "";
  if (!ost) { showToast("✦ Paste a YouTube URL first"); return; }
  const ytId = (ost.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([a-zA-Z0-9_-]{11})/)||[])[1];
  if (!ytId) { showToast("✦ Couldn't read that YouTube URL"); return; }
  document.getElementById("ostTitle").textContent = "🎵 "+(dramas[id]?.title||"OST");
  document.getElementById("ostFrame").innerHTML = `<iframe width="100%" height="200" src="https://www.youtube.com/embed/${ytId}?autoplay=1" frameborder="0" allow="autoplay;encrypted-media" allowfullscreen></iframe>`;
  document.getElementById("ostPlayer").style.display = "block";
  closeDetail();
}
function closeOST() { document.getElementById("ostPlayer").style.display="none"; document.getElementById("ostFrame").innerHTML=""; }

// ── Random pick ───────────────────────────────────────────────
function randomPick() {
  const planList = Object.values(dramas).filter(d=>d.status==="Plan to Watch");
  const pool = planList.length ? planList : Object.values(dramas);
  if (!pool.length) { showToast("Add some dramas first!"); return; }
  const d = pool[Math.floor(Math.random()*pool.length)];
  document.getElementById("randomContent").innerHTML = `
    ${d.poster?`<img src="${d.poster}" style="width:120px;border-radius:12px;margin-bottom:12px">`:""}
    <p style="font-family:'Cormorant Garamond',serif;font-size:20px;font-weight:600">${escHtml(d.title)}</p>
    <p style="font-size:13px;color:var(--muted);margin-top:4px">${d.year}${d.country?" · "+d.country:""}</p>
    ${planList.length?`<p style="font-size:12px;color:var(--accent);margin-top:8px">from your Plan to Watch list ✦</p>`:""}`;
  document.getElementById("randomBg").classList.add("open");
}
function closeRandom() { document.getElementById("randomBg").classList.remove("open"); }

// ── Favourites & Delete ───────────────────────────────────────
async function toggleFav(id, e) {
  e.stopPropagation();
  const d = dramas[id]; if (!d) return;
  await set(ref(db,`dramas/${id}/fav`), !d.fav);
}
async function deleteDrama(id, e) {
  e.stopPropagation();
  if (!confirm("Remove this drama?")) return;
  await remove(ref(db,`dramas/${id}`)); showToast("Drama removed");
}

// ── Sort & Filters ────────────────────────────────────────────
function setSort(s) {
  currentSort = s;
  document.querySelectorAll(".filter-btn[data-sort]").forEach(b=>b.classList.toggle("active",b.dataset.sort===s));
  render();
}
function setStatusFilter(val) {
  filterStatus = filterStatus===val ? "" : val;
  document.querySelectorAll(".status-filter-btn").forEach(b=>b.classList.toggle("active",b.dataset.val===filterStatus));
  render();
}
function setCountryFilter(val) {
  filterCountry = filterCountry===val ? "" : val;
  document.querySelectorAll(".country-filter-btn").forEach(b=>b.classList.toggle("active",b.dataset.val===filterCountry));
  render();
}
function clearFilters() {
  filterStatus=""; filterCountry=""; filterMood="";
  document.getElementById("searchInput").value="";
  document.querySelectorAll(".status-filter-btn,.country-filter-btn,.mood-filter-btn").forEach(b=>b.classList.remove("active"));
  render();
}

// ── Render ────────────────────────────────────────────────────
function render() {
  const q = (document.getElementById("searchInput")?.value||"").toLowerCase().trim();
  let list = Object.values(dramas);
  if (q)             list = list.filter(d=>d.title.toLowerCase().includes(q)||(d.country||"").toLowerCase().includes(q)||(d.genres||[]).some(g=>g.toLowerCase().includes(q)));
  if (filterStatus)  list = list.filter(d=>(d.status||"")===filterStatus);
  if (filterCountry) list = list.filter(d=>(d.country||"")===filterCountry);
  if (filterMood)    list = list.filter(d=>d.moods && d.moods[filterMood]);
  switch(currentSort) {
    case "alpha":  list.sort((a,b)=>a.title.localeCompare(b.title)); break;
    case "year":   list.sort((a,b)=>b.year-a.year); break;
    case "fav":    list.sort((a,b)=>(b.fav?1:0)-(a.fav?1:0)); break;
    case "rating": list.sort((a,b)=>(b.rating||0)-(a.rating||0)); break;
    default:       list.sort((a,b)=>b.addedAt-a.addedAt);
  }
  const grid = document.getElementById("grid");
  grid.innerHTML = "";
  if (!list.length) {
    const hasFilter = q||filterStatus||filterCountry||filterMood;
    grid.innerHTML = `<div class="empty-state"><div class="es-emoji">🎭</div><p>${hasFilter?"No dramas found":"No dramas yet"}</p><span>${hasFilter?"Try a different filter":"Add your first drama above!"}</span>${hasFilter?`<br><button onclick="clearFilters()" style="margin-top:14px;background:var(--accent);color:#fff;border:none;border-radius:50px;padding:9px 22px;font-size:13px;font-family:'DM Sans',sans-serif;cursor:pointer">Clear filters</button>`:""}</div>`;
  } else {
    list.forEach((d,i)=>{
      const card = document.createElement("div");
      card.className = "drama-card";
      card.style.animationDelay = (i*0.03)+"s";
      card.onclick = ()=>openDetail(d.id);
      const phStyle = d.poster?"display:none":"";
      const starsHTML = [1,2,3,4,5].map(i=>`<span class="star">${i<=(d.rating||0)?"★":"☆"}</span>`).join("");
      const scMap = {"Completed":"Completed","Watching":"Watching","Plan to Watch":"PlantoWatch","Dropped":"Dropped"};
      const statusClass = d.status?`status-${scMap[d.status]||d.status.replace(/\s+/g,"")}` : "";
      const genreTags = (d.genres||[]).slice(0,2).map(g=>`<span class="genre-tag">${g}</span>`).join("");
      const seasonCount = Object.keys(d.seasons||{}).length;
      const moodEmojis = MOODS.filter(m=>d.moods&&d.moods[m.key]).map(m=>m.emoji).join("");
      card.innerHTML = `
        ${d.poster?`<img class="drama-poster" src="${d.poster}" alt="${escHtml(d.title)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">` :""}
        <div class="poster-placeholder" style="${phStyle}">
          <span class="ph-emoji">${countryEmoji(d.country)}</span>
          <p class="ph-title">${escHtml(d.title)}</p>
        </div>
        ${d.fav?`<div class="fav-badge">★</div>`:""}
        <button class="delete-btn" onclick="deleteDrama('${d.id}',event)">✕</button>
        <div class="drama-info">
          <div class="drama-title">${escHtml(d.title)}</div>
          <div class="genre-tags">${genreTags}</div>
          ${d.status?`<div class="status-badge"><span class="status-tag ${statusClass}">${d.status}</span></div>`:""}
          <div class="drama-meta">
            <span class="drama-year">${d.year}${d.country?" · "+d.country:""}${seasonCount>1?" · "+seasonCount+"S":""}</span>
            <button class="fav-btn" onclick="toggleFav('${d.id}',event)">${d.fav?"★":"☆"}</button>
          </div>
          <div class="stars-row">${starsHTML}${moodEmojis?`<span class="card-moods">${moodEmojis}</span>`:""}</div>
        </div>`;
      grid.appendChild(card);
    });
  }
  const all = Object.values(dramas);
  document.getElementById("statsRow").innerHTML = `
    <div class="stat-card"><div class="stat-num">${all.length}</div><div class="stat-label">Total</div></div>
    <div class="stat-card"><div class="stat-num">${all.filter(d=>d.fav).length}</div><div class="stat-label">Favourites</div></div>
    <div class="stat-card"><div class="stat-num">${all.filter(d=>d.status==="Watching").length}</div><div class="stat-label">Watching</div></div>
    <div class="stat-card"><div class="stat-num">${all.filter(d=>d.status==="Plan to Watch").length}</div><div class="stat-label">Plan to Watch</div></div>`;
}

// ── Drama of the day ──────────────────────────────────────────
function dotdPool() {
  const all  = Object.values(dramas).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
  const favs = all.filter(d=>d.fav);
  return favs.length ? favs : all;
}
function pickDotd() {
  const pool = dotdPool();
  if (!pool.length) return "";
  const day = Math.floor((Date.now() - new Date().getTimezoneOffset()*60000) / 86400000);
  return pool[day % pool.length].id;
}
function renderDotd() {
  const el = document.getElementById("dotd");
  if (!el) return;
  if (!dotdId || !dramas[dotdId]) dotdId = pickDotd();
  const d = dramas[dotdId];
  if (!d) { el.innerHTML = ""; return; }
  const stars  = [1,2,3,4,5].map(i=>i<=(d.rating||0)?"★":"☆").join("");
  const genres = (d.genres||[]).slice(0,3).map(g=>`<span class="genre-tag">${g}</span>`).join("");
  const moods  = MOODS.filter(m=>d.moods&&d.moods[m.key]).map(m=>m.emoji).join(" ");
  const note   = (d.notes||"").trim();
  el.innerHTML = `
    <div class="dotd-card" onclick="openDetail('${d.id}')">
      <div class="dotd-poster">${d.poster?`<img src="${d.poster}" alt="" onerror="this.style.display='none'">`:countryEmoji(d.country)}</div>
      <div class="dotd-body">
        <div class="dotd-eyebrow">✦ drama of the day${d.fav?" · one of her favourites":""}</div>
        <div class="dotd-title">${escHtml(d.title)}</div>
        <div class="dotd-sub">${d.year}${d.country?" · "+d.country:""}</div>
        ${genres?`<div class="genre-tags">${genres}</div>`:""}
        <div class="dotd-stars">${stars}${moods?` <span class="dotd-moods">${moods}</span>`:""}</div>
        ${note?`<div class="dotd-note">“${escHtml(note.length>140?note.slice(0,140)+"…":note)}”</div>`:""}
      </div>
      <button class="dotd-shuffle" onclick="shuffleDotd(event)" title="Show another">🔀</button>
    </div>`;
}
function shuffleDotd(e) {
  if (e) e.stopPropagation();
  const pool   = dotdPool();
  const others = pool.filter(d=>d.id!==dotdId);
  const from   = others.length ? others : pool;
  if (!from.length) return;
  dotdId = from[Math.floor(Math.random()*from.length)].id;
  renderDotd();
}

// ── Moods ─────────────────────────────────────────────────────
async function toggleMood(id, key) {
  if (!isAdmin) return;
  const on = !!(dramas[id] && dramas[id].moods && dramas[id].moods[key]);
  await set(ref(db, `dramas/${id}/moods/${key}`), on ? null : true);
  const chip = document.getElementById(`mood_${id}_${key}`);
  if (chip) chip.classList.toggle("active", !on);
}
function setMoodFilter(val) {
  filterMood = filterMood===val ? "" : val;
  document.querySelectorAll(".mood-filter-btn").forEach(b=>b.classList.toggle("active",b.dataset.val===filterMood));
  render();
}

// ── Fix a wrong match (Edit tab, admin only) ──────────────────
async function fetchSeasonsFor(tmdbId, fallbackPoster) {
  const seasons = {};
  try {
    const res  = await fetch(`https://api.themoviedb.org/3/tv/${tmdbId}?api_key=${TMDB_API_KEY}&language=en-US`);
    const data = await res.json();
    const real = (data.seasons||[]).filter(s=>s.season_number>0);
    if (real.length > 1) real.forEach(s => {
      const sId = "s_"+s.season_number;
      seasons[sId] = { id:sId, num:s.season_number, poster:s.poster_path?`https://image.tmdb.org/t/p/w300${s.poster_path}`:fallbackPoster, status:"", episodes:"", totalEpisodes:s.episode_count||"", rating:0 };
    });
  } catch(e) {}
  return seasons;
}

async function saveEdits(id) {
  if (!isAdmin) return;
  const d = dramas[id]; if (!d) return;
  const title   = (document.getElementById("edit_title")?.value||"").trim();
  const year    = parseInt(document.getElementById("edit_year")?.value) || d.year || new Date().getFullYear();
  const country = document.getElementById("edit_country")?.value || d.country || "Other";
  if (!title) { showToast("✦ Title can't be empty"); return; }
  const clash = Object.values(dramas).find(x=>x.id!==id && x.title.toLowerCase()===title.toLowerCase());
  if (clash) { showToast("✦ Another drama already has that title"); return; }
  await update(ref(db,`dramas/${id}`), { title, year, country });
  showToast("✓ Details saved");
  renderDetail();
}

async function findMatches(id) {
  if (!isAdmin) return;
  const grid = document.getElementById("matchGrid");
  const q = (document.getElementById("edit_title")?.value || dramas[id]?.title || "").trim();
  if (!q) { showToast("✦ Type a title first"); return; }
  grid.innerHTML = `<div class="match-msg">Searching…</div>`;
  try {
    const res  = await fetch(`https://api.themoviedb.org/3/search/multi?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(q)}&language=en-US`);
    const data = await res.json();
    lastMatches = (data.results||[]).filter(r=>(r.media_type==="tv"||r.media_type==="movie") && r.poster_path).slice(0,8);
  } catch(e) {
    lastMatches = [];
    grid.innerHTML = `<div class="match-msg">Couldn't reach TMDB — try again.</div>`;
    return;
  }
  if (!lastMatches.length) { grid.innerHTML = `<div class="match-msg">No results — try a different spelling.</div>`; return; }
  grid.innerHTML = lastMatches.map((m,i)=>{
    const date = m.first_air_date || m.release_date || "";
    return `<button class="match-card" onclick="applyMatch('${id}',${i})">
      <img src="https://image.tmdb.org/t/p/w185${m.poster_path}" alt="">
      <span class="match-title">${escHtml(m.name||m.title||"")}</span>
      <span class="match-sub">${date.slice(0,4)}${date?" · ":""}${mapCountry(m.origin_country)}</span>
    </button>`;
  }).join("");
}

async function applyMatch(id, i) {
  if (!isAdmin) return;
  const m = lastMatches[i], d = dramas[id];
  if (!m || !d) return;
  const poster  = `https://image.tmdb.org/t/p/w300${m.poster_path}`;
  const date    = m.first_air_date || m.release_date || "";
  const country = mapCountry(m.origin_country);
  const changes = { poster, genres: mapGenres(m.genre_ids) };
  if (date)               changes.year    = parseInt(date.slice(0,4)) || d.year;
  if (country !== "Other") changes.country = country;
  // only add seasons if she hasn't started tracking any
  if (m.media_type === "tv" && !Object.keys(d.seasons||{}).length) {
    const seasons = await fetchSeasonsFor(m.id, poster);
    if (Object.keys(seasons).length) changes.seasons = seasons;
  }
  await update(ref(db,`dramas/${id}`), changes);
  showToast("✓ Updated from TMDB");
  renderDetail();
}

async function usePosterUrl(id) {
  if (!isAdmin) return;
  const url = (document.getElementById("edit_posterUrl")?.value||"").trim();
  if (!/^https?:\/\//i.test(url)) { showToast("✦ Paste a full image link (https://…)"); return; }
  await update(ref(db,`dramas/${id}`), { poster: url });
  showToast("✓ Poster updated");
  renderDetail();
}

// ── Theme songs from YouTube ─────────────────────────────────
function ytReady() { return !!YOUTUBE_API_KEY && YOUTUBE_API_KEY !== "PASTE_YOUR_YOUTUBE_KEY_HERE"; }
function ytUrl(id) { return `https://www.youtube.com/watch?v=${id}`; }
function decodeHtml(s) { const t = document.createElement("textarea"); t.innerHTML = s || ""; return t.value; }

async function searchOST(title, max = 5) {
  if (!ytReady()) return { items: [], error: "nokey" };
  try {
    const url = `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&videoSyndicated=true&maxResults=${max}&q=${encodeURIComponent(title + " OST")}&key=${YOUTUBE_API_KEY}`;
    const res  = await fetch(url);
    const data = await res.json();
    if (data.error) {
      const reason = (data.error.errors && data.error.errors[0] && data.error.errors[0].reason) || "";
      return { items: [], error: /quota|limit/i.test(reason) ? "quota" : "api", message: data.error.message || "" };
    }
    const items = (data.items||[]).filter(it=>it.id && it.id.videoId).map(it=>({
      id: it.id.videoId,
      title: decodeHtml(it.snippet.title),
      channel: decodeHtml(it.snippet.channelTitle),
      thumb: ((it.snippet.thumbnails && (it.snippet.thumbnails.medium || it.snippet.thumbnails.default)) || {}).url || ""
    }));
    return { items, error: "" };
  } catch(e) { return { items: [], error: "network" }; }
}

function ytNote(r) {
  if (!r || !r.error || r.error === "nokey" || r.error === "network") return "";
  return r.error === "quota" ? " · OST search limit reached today" : " · OST search failed (check key)";
}
function ytErrorText(r) {
  if (r.error === "quota")   return "YouTube's daily search limit is used up — try again tomorrow.";
  if (r.error === "network") return "Couldn't reach YouTube — check your connection.";
  if (r.error === "nokey")   return "Add your YouTube key to app.js first.";
  return "YouTube refused the request" + (r.message ? " (" + escHtml(r.message) + ")" : "") + ". Check the key settings.";
}

let lastOst = [];
async function findOstFor(id) {
  if (!isAdmin) return;
  const box = document.getElementById("ostResults");
  const d = dramas[id];
  if (!d || !box) return;
  box.innerHTML = `<div class="ost-msg">Searching YouTube…</div>`;
  const r = await searchOST(d.title, 5);
  if (r.error) { box.innerHTML = `<div class="ost-msg">${ytErrorText(r)}</div>`; return; }
  if (!r.items.length) { box.innerHTML = `<div class="ost-msg">No results — try pasting a link instead.</div>`; return; }
  lastOst = r.items;
  box.innerHTML = r.items.map((v,i)=>`
    <button class="ost-result" onclick="pickOst('${id}',${i})">
      <img src="${escHtml(v.thumb)}" alt="">
      <span><span class="ost-result-title">${escHtml(v.title)}</span><br><span class="ost-result-sub">${escHtml(v.channel)}</span></span>
    </button>`).join("");
}
async function pickOst(id, i) {
  if (!isAdmin) return;
  const v = lastOst[i]; if (!v) return;
  await set(ref(db, `dramas/${id}/ost`), ytUrl(v.id));
  const input = document.getElementById("det_ost");
  if (input) input.value = ytUrl(v.id);
  const box = document.getElementById("ostResults");
  if (box) box.innerHTML = `<div class="ost-msg">✓ Linked — tap ▶ Play to listen</div>`;
  showToast("✓ Theme song linked");
}

async function fillMissingOSTs() {
  if (!isAdmin) return;
  const progress = document.getElementById("ostProgress");
  if (!ytReady()) { progress.textContent = "Add your YouTube key to app.js first."; return; }
  const missing = Object.values(dramas).filter(d=>!d.ost).sort((a,b)=>(b.addedAt||0)-(a.addedAt||0));
  if (!missing.length) { progress.textContent = "✓ Every drama already has a theme song 🎵"; return; }
  const btn   = document.getElementById("ostBtn");
  const batch = missing.slice(0, 90);   // stay under YouTube's daily limit
  btn.disabled = true;
  progress.innerHTML = `<div>Searching…</div><div class="prog-bar-wrap"><div class="prog-bar" id="ostBar" style="width:0%"></div></div>`;
  let done = 0, found = 0, stop = null;
  for (const d of batch) {
    const r = await searchOST(d.title, 1);
    if (r.error) { stop = r; break; }
    if (r.items.length) { await set(ref(db, `dramas/${d.id}/ost`), ytUrl(r.items[0].id)); found++; }
    done++;
    document.getElementById("ostBar").style.width = Math.round(done/batch.length*100) + "%";
    progress.querySelector("div").textContent = `Checked ${done} of ${batch.length}… 🎵`;
  }
  const left = missing.length - found;
  progress.innerHTML = `${stop ? ytErrorText(stop) + "<br>" : ""}✓ Linked <strong>${found}</strong> theme song${found===1?"":"s"}${left>0?` · ${left} still without one${stop && stop.error==="quota" ? " — try again tomorrow" : ""}`:""}`;
  btn.disabled = false;
  showToast(`🎵 Linked ${found} theme song${found===1?"":"s"}`);
}

// ── Confetti ──────────────────────────────────────────────────
function checkMilestone(count) {
  if ([10,50,100,200].includes(count)) { showToast(`🎉 ${count} dramas! Amazing!`); launchConfetti(); }
}
function launchConfetti() {
  const canvas = document.getElementById("confetti");
  const ctx = canvas.getContext("2d");
  canvas.style.display = "block";
  canvas.width = window.innerWidth; canvas.height = window.innerHeight;
  const pieces = Array.from({length:120},()=>({ x:Math.random()*canvas.width, y:-10, r:4+Math.random()*6, d:2+Math.random()*3, color:["#c9624a","#e8a87c","#f0d4a8","#f7e8e4","#a8d8c8"][Math.floor(Math.random()*5)], tilt:Math.random()*10-5, tiltAngle:0 }));
  let frame = 0;
  const anim = setInterval(()=>{
    ctx.clearRect(0,0,canvas.width,canvas.height);
    pieces.forEach(p=>{ p.tiltAngle+=0.05; p.y+=p.d; p.tilt=Math.sin(p.tiltAngle)*12; ctx.beginPath(); ctx.lineWidth=p.r; ctx.strokeStyle=p.color; ctx.moveTo(p.x+p.tilt+p.r/2,p.y); ctx.lineTo(p.x+p.tilt,p.y+p.tilt+p.r/2); ctx.stroke(); if(p.y>canvas.height){p.y=-10;p.x=Math.random()*canvas.width;} });
    if(++frame>180){clearInterval(anim);ctx.clearRect(0,0,canvas.width,canvas.height);canvas.style.display="none";}
  },16);
}

// ── Favourites (editable cards) ───────────────────────────────
// The three original cards stay as starting points, but every card's label, emoji,
// name, photo and note can be edited, cards can be removed, and she can add more.
const ACTOR_DEFAULTS = [
  { key:"fav",       emoji:"🌟", title:"Favourite Actor" },
  { key:"handsome",  emoji:"👑", title:"Most Handsome"   },
  { key:"beautiful", emoji:"🌸", title:"Most Beautiful"  }
];
const MAX_FAVS = 6;
const FAV_IDEAS = [
  { emoji:"💕", title:"Favourite Couple" },
  { emoji:"🎬", title:"Favourite Drama" },
  { emoji:"🎵", title:"Favourite OST" },
  { emoji:"😈", title:"Best Villain" },
  { emoji:"😭", title:"Made Me Cry Most" },
  { emoji:"🤝", title:"Best Friendship" },
  { emoji:"🎥", title:"Favourite Director" },
  { emoji:"💬", title:"Favourite Quote" }
];
let actorData = {};
const actorsRef = ref(db,"actors");
onValue(actorsRef, (snapshot)=>{ actorData = snapshot.val()||{}; renderActors(); });

function favCards() {
  const cards = [];
  ACTOR_DEFAULTS.forEach(def => {
    const a = actorData[def.key] || {};
    if (a.removed) return;
    cards.push({ key:def.key, emoji:a.emoji||def.emoji, title:a.title||def.title, name:a.name||"", photo:a.photo||"", note:a.note||"" });
  });
  Object.entries(actorData)
    .filter(([k,a]) => !ACTOR_DEFAULTS.some(d=>d.key===k) && a && typeof a === "object" && !a.removed)
    .sort((x,y)=>(x[1].order||0)-(y[1].order||0))
    .forEach(([k,a]) => cards.push({ key:k, emoji:a.emoji||"✨", title:a.title||"Favourite", name:a.name||"", photo:a.photo||"", note:a.note||"" }));
  return cards;
}

function renderActors() {
  const section = document.getElementById("actorsSection"); if (!section) return;
  const cards = favCards();
  section.innerHTML = cards.map(c=>`
      <div class="actor-card">
        <div class="actor-photo-wrap">
          ${c.photo?`<img src="${escHtml(c.photo)}" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">` :""}
          <div class="actor-photo-placeholder" style="${c.photo?"display:none":""}">${escHtml(c.emoji)}</div>
          <button class="actor-edit-btn" onclick="openActorModal('${c.key}')">✎</button>
        </div>
        <div class="actor-body">
          <div class="actor-crown">${escHtml(c.emoji)}</div>
          <div class="actor-role">${escHtml(c.title)}</div>
          <div class="actor-name">${escHtml(c.name||"Not set yet")}</div>
          ${c.note?`<div class="actor-note">${escHtml(c.note)}</div>`:""}
        </div>
      </div>`).join("")
    + (isAdmin && cards.length < MAX_FAVS ? `<button class="actor-add" onclick="openActorModal('__new')">＋ Add a favourite</button>` : "");
}

let currentActorSlot = "";
function openActorModal(key) {
  if (!isAdmin) return;
  const isNew = key === "__new";
  const c = isNew ? { emoji:"✨", title:"", name:"", photo:"", note:"" } : favCards().find(x=>x.key===key);
  if (!c) return;
  currentActorSlot = key;
  document.getElementById("actorModalTitle").textContent = isNew ? "Add a favourite" : "Edit favourite";
  document.getElementById("actorEmojiInput").value = c.emoji;
  document.getElementById("actorTitleInput").value = c.title;
  document.getElementById("actorNameInput").value  = c.name;
  document.getElementById("actorPhotoInput").value = c.photo;
  document.getElementById("actorNoteInput").value  = c.note;
  document.getElementById("actorRemoveBtn").style.display = isNew ? "none" : "block";
  document.getElementById("favIdeas").innerHTML = FAV_IDEAS.map((f,i)=>`<button type="button" class="mood-chip" onclick="pickFavIdea(${i})">${f.emoji} ${f.title}</button>`).join("");
  document.getElementById("favMatchGrid").innerHTML = "";
  updateActorPreview();
  document.getElementById("actorBg").classList.add("open");
}
function pickFavIdea(i) {
  const f = FAV_IDEAS[i]; if (!f) return;
  document.getElementById("actorEmojiInput").value = f.emoji;
  document.getElementById("actorTitleInput").value = f.title;
  updateActorPreview();
}
// find a photo on TMDB (actors, dramas and movies all work)
let lastFavMatches = [];
async function findFavPhoto() {
  if (!isAdmin) return;
  const grid = document.getElementById("favMatchGrid");
  const q = document.getElementById("actorNameInput").value.trim();
  if (!q) { showToast("✦ Type a name first"); return; }
  grid.innerHTML = `<div class="match-msg">Searching…</div>`;
  try {
    const res  = await fetch(`https://api.themoviedb.org/3/search/multi?api_key=${TMDB_API_KEY}&query=${encodeURIComponent(q)}&language=en-US`);
    const data = await res.json();
    lastFavMatches = (data.results||[])
      .filter(r => ["person","tv","movie"].includes(r.media_type) && (r.profile_path || r.poster_path))
      .slice(0, 6);
  } catch(e) {
    lastFavMatches = [];
    grid.innerHTML = `<div class="match-msg">Couldn't reach TMDB — try again.</div>`;
    return;
  }
  if (!lastFavMatches.length) { grid.innerHTML = `<div class="match-msg">No photos found — try a different spelling.</div>`; return; }
  grid.innerHTML = lastFavMatches.map((m,i)=>{
    const img = m.profile_path || m.poster_path;
    const sub = m.media_type === "person"
      ? ((m.known_for||[]).map(k=>k.name||k.title).filter(Boolean).slice(0,2).join(", ") || "actor")
      : (((m.first_air_date||m.release_date||"").slice(0,4)) + (m.first_air_date||m.release_date ? " · " : "") + (m.media_type==="tv" ? "drama" : "movie"));
    return `<button type="button" class="match-card" onclick="pickFavPhoto(${i})">
      <img src="https://image.tmdb.org/t/p/w185${img}" alt="">
      <span class="match-title">${escHtml(m.name||m.title||"")}</span>
      <span class="match-sub">${escHtml(sub)}</span>
    </button>`;
  }).join("");
}
function pickFavPhoto(i) {
  if (!isAdmin) return;
  const m = lastFavMatches[i]; if (!m) return;
  document.getElementById("actorPhotoInput").value = `https://image.tmdb.org/t/p/w342${m.profile_path || m.poster_path}`;
  const nameInput = document.getElementById("actorNameInput");
  if (!nameInput.value.trim()) nameInput.value = m.name || m.title || "";
  updateActorPreview();
  document.getElementById("favMatchGrid").innerHTML = `<div class="match-msg">✓ Photo added — tap Save</div>`;
}
function closeActorModal() { document.getElementById("actorBg").classList.remove("open"); }
function updateActorPreview() {
  const url = document.getElementById("actorPhotoInput").value.trim();
  const preview = document.getElementById("actorPreviewImg");
  const ph = document.getElementById("actorPreviewPh");
  ph.textContent = document.getElementById("actorEmojiInput").value.trim() || "👤";
  if (url) { preview.src=url; preview.style.display="block"; ph.style.display="none"; }
  else { preview.style.display="none"; ph.style.display="flex"; }
}
async function saveActor() {
  if (!isAdmin) return;
  const emoji = document.getElementById("actorEmojiInput").value.trim() || "✨";
  const title = document.getElementById("actorTitleInput").value.trim();
  const name  = document.getElementById("actorNameInput").value.trim();
  const photo = document.getElementById("actorPhotoInput").value.trim();
  const note  = document.getElementById("actorNoteInput").value.trim();
  if (!title) { showToast("✦ Give the card a label"); return; }
  let key = currentActorSlot;
  const data = { emoji, title, name, photo, note };
  if (key === "__new") {
    if (favCards().length >= MAX_FAVS) { showToast(`✦ Up to ${MAX_FAVS} favourites`); return; }
    key = "c_" + Date.now();
    data.order = Date.now();
  } else if (!ACTOR_DEFAULTS.some(d=>d.key===key)) {
    data.order = (actorData[key] && actorData[key].order) || Date.now();
  }
  await set(ref(db,`actors/${key}`), data);
  closeActorModal(); showToast("✓ Saved!");
}
async function removeActor() {
  if (!isAdmin) return;
  const key = currentActorSlot;
  if (!key || key === "__new") return;
  if (!confirm("Remove this card?")) return;
  if (ACTOR_DEFAULTS.some(d=>d.key===key)) await set(ref(db,`actors/${key}`), { removed:true });
  else await remove(ref(db,`actors/${key}`));
  closeActorModal(); showToast("Card removed");
}

// ── Poster Lightbox ───────────────────────────────────────────
function openPosterLightbox(url) {
  if (!url) return;
  document.getElementById("lightboxImg").src = url;
  document.getElementById("lightboxBg").classList.add("open");
}
function closeLightbox() { document.getElementById("lightboxBg").classList.remove("open"); }

// ── Guinea Pig ────────────────────────────────────────────────
(function() {
  const gp = document.getElementById("guineaPig");
  if (!gp) return;
  const img = gp.querySelector("img");
  let direction = 1, running = false;

  function runAcross() {
    if (running) return;
    running = true;
    const duration = 7000 + Math.random()*4000;

    if (direction === 1) {
      // running right — head faces right (default SVG orientation)
      img.style.transform = "scaleX(1)";
      gp.style.transition = "none";
      gp.style.left = "-80px";
      setTimeout(()=>{ gp.style.transition=`left ${duration}ms linear`; gp.style.left="calc(100vw + 80px)"; }, 50);
      // stop midway to sniff
      const stopAt = (20+Math.random()*50)+"vw";
      setTimeout(()=>{
        gp.style.transition="left 0.5s ease-out"; gp.style.left=stopAt;
        setTimeout(()=>{
          gp.style.bottom="18px"; setTimeout(()=>{ gp.style.bottom="10px";
          setTimeout(()=>{ gp.style.bottom="16px"; setTimeout(()=>{ gp.style.bottom="10px";
          setTimeout(()=>{ gp.style.transition=`left ${duration*0.5}ms linear`; gp.style.left="calc(100vw + 80px)"; },300);
          },200);},200);},200);
        },400);
      }, duration*0.4);

    } else {
      // running left — flip SVG so head still faces the direction of travel
      img.style.transform = "scaleX(-1)";
      gp.style.transition = "none";
      gp.style.left = "calc(100vw + 80px)";
      setTimeout(()=>{ gp.style.transition=`left ${duration}ms linear`; gp.style.left="-80px"; }, 50);
      const stopAt = (30+Math.random()*50)+"vw";
      setTimeout(()=>{
        gp.style.transition="left 0.5s ease-out"; gp.style.left=stopAt;
        setTimeout(()=>{
          gp.style.bottom="18px"; setTimeout(()=>{ gp.style.bottom="10px";
          setTimeout(()=>{ gp.style.bottom="16px"; setTimeout(()=>{ gp.style.bottom="10px";
          setTimeout(()=>{ gp.style.transition=`left ${duration*0.5}ms linear`; gp.style.left="-80px"; },300);
          },200);},200);},200);
        },400);
      }, duration*0.4);
    }

    setTimeout(()=>{ direction = direction===1?-1:1; running=false; }, duration+1500);
  }

  window.gpSqueak = function() { showToast("maomao: 看屁看 🐾"); if(!running) runAcross(); };
  setTimeout(()=>{ runAcross(); setInterval(()=>{ if(!running) runAcross(); }, 30000+Math.random()*20000); }, 4000);
})();

// ── Event Listeners ───────────────────────────────────────────
document.getElementById("modalBg").addEventListener("click",function(e){if(e.target===this)closePasswordModal()});
document.getElementById("detailBg").addEventListener("click",function(e){if(e.target===this)closeDetail()});
document.getElementById("randomBg").addEventListener("click",function(e){if(e.target===this)closeRandom()});
document.getElementById("noteBg").addEventListener("click",function(e){if(e.target===this)closeNote()});
document.getElementById("seasonEditBg").addEventListener("click",function(e){if(e.target===this)closeSeasonEdit()});
document.getElementById("actorBg").addEventListener("click",function(e){if(e.target===this)closeActorModal()});
document.getElementById("lightboxBg").addEventListener("click", closeLightbox);
document.getElementById("searchInput").addEventListener("input", render);
document.querySelectorAll(".filter-btn[data-sort]").forEach(btn=>btn.addEventListener("click",()=>setSort(btn.dataset.sort)));

// ── Expose to HTML ────────────────────────────────────────────
window.openPasswordModal=openPasswordModal; window.closePasswordModal=closePasswordModal;
window.checkPassword=checkPassword; window.addDrama=addDrama; window.bulkAdd=bulkAdd;
window.toggleFav=toggleFav; window.deleteDrama=deleteDrama; window.setSort=setSort;
window.openDetail=openDetail; window.closeDetail=closeDetail; window.saveDetail=saveDetail;
window.saveField=saveField; window.setRating=setRating; window.changeRewatch=changeRewatch;
window.playOST=playOST; window.closeOST=closeOST; window.randomPick=randomPick;
window.closeRandom=closeRandom; window.toggleDark=toggleDark; window.revealNote=revealNote;
window.closeNote=closeNote; window.setStatusFilter=setStatusFilter;
window.setCountryFilter=setCountryFilter; window.clearFilters=clearFilters;
window.render=render; window.openActorModal=openActorModal;
window.closeActorModal=closeActorModal; window.saveActor=saveActor;
window.updateActorPreview=updateActorPreview; window.removeActor=removeActor; window.pickFavIdea=pickFavIdea; window.findFavPhoto=findFavPhoto; window.pickFavPhoto=pickFavPhoto; window.switchTab=switchTab;
window.addSeason=addSeason; window.openSeasonEdit=openSeasonEdit;
window.closeSeasonEdit=closeSeasonEdit; window.setSeasonRating=setSeasonRating;
window.saveSeasonEdit=saveSeasonEdit; window.deleteSeasonEdit=deleteSeasonEdit;
window.openPosterLightbox=openPosterLightbox; window.closeLightbox=closeLightbox;
window.toggleMood=toggleMood; window.setMoodFilter=setMoodFilter; window.shuffleDotd=shuffleDotd;
window.saveEdits=saveEdits; window.findMatches=findMatches; window.applyMatch=applyMatch; window.usePosterUrl=usePosterUrl;
window.findOstFor=findOstFor; window.pickOst=pickOst; window.fillMissingOSTs=fillMissingOSTs;

spawnPetals();

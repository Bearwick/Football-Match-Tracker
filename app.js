"use strict";

const API = "https://site.api.espn.com/apis/site/v2/sports/soccer";
const STORAGE_KEY = "matchbook-attended-v1";
const competitions = {
  "eng.1": "Premier League",
  "uefa.champions": "Champions League",
  "eng.league_cup": "Carabao Cup",
  "eng.fa": "FA Cup"
};
const $ = (selector) => document.querySelector(selector);
let saved = [];
let results = [];
let activeRequest = 0;
let requestedSearch = null;
let currentMatch = null;

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[character]);
}

function formatDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return "Date unavailable";
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return "Date unavailable";
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(parsed);
}

function score(match) {
  return match.intHomeScore != null && match.intHomeScore !== "" && match.intAwayScore != null && match.intAwayScore !== ""
    ? `${match.intHomeScore} – ${match.intAwayScore}`
    : "Score unavailable";
}

function normalizeEvent(event, league, season) {
  const competition = event.competitions?.[0] || {};
  const home = competition.competitors?.find((team) => team.homeAway === "home");
  const away = competition.competitors?.find((team) => team.homeAway === "away");
  const completed = event.status?.type?.completed === true || event.status?.type?.state === "post";
  return {
    idEvent: event.id,
    idLeague: league,
    strHomeTeam: home?.team?.displayName,
    strAwayTeam: away?.team?.displayName,
    intHomeScore: completed ? home?.score : null,
    intAwayScore: completed ? away?.score : null,
    dateEvent: event.date?.slice(0, 10),
    strTime: event.date?.slice(11, 16),
    strVenue: competition.venue?.fullName,
    strSeason: season
  };
}

function matchName(match) {
  return `${match.strHomeTeam || "Home team"} vs ${match.strAwayTeam || "Away team"}`;
}

function competitionName(match) {
  return competitions[match.idLeague] || match.strLeague || "Competition unavailable";
}

function showStorageError() {
  const message = $("#storage-message");
  message.hidden = false;
  message.textContent = "Your browser couldn't access local storage. Changes may not be saved after you leave this page.";
}

try {
  const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
  if (Array.isArray(stored)) saved = stored.filter((match) => match && match.idEvent);
} catch {
  showStorageError();
}

function persist() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved));
    return true;
  } catch {
    showStorageError();
    return false;
  }
}

function isSaved(match) {
  return saved.some((item) => String(item.idEvent) === String(match.idEvent));
}

function card(match, collection) {
  const name = escapeHtml(matchName(match));
  const id = escapeHtml(match.idEvent);
  return `<article class="match-card">
    <button class="match-main" type="button" data-details="${id}" data-source="${collection ? "saved" : "results"}" aria-label="View details for ${name}">
      <span class="match-meta">${escapeHtml(competitionName(match))} &nbsp; / &nbsp; ${escapeHtml(formatDate(match.dateEvent))}</span>
      <span class="match-title">${name}</span>
    </button>
    <span class="match-score">${escapeHtml(score(match))}</span>
    <button class="card-action" type="button" data-toggle="${id}" data-source="${collection ? "saved" : "results"}">${isSaved(match) ? "Remove" : "+ Add match"}</button>
  </article>`;
}

function renderSaved() {
  const ordered = [...saved].sort((a, b) => (b.dateEvent || "").localeCompare(a.dateEvent || ""));
  $("#match-count").textContent = String(saved.length).padStart(2, "0");
  $("#competition-count").textContent = String(new Set(saved.map((match) => match.idLeague || match.strLeague).filter(Boolean)).size).padStart(2, "0");
  $("#saved-matches").innerHTML = ordered.length
    ? ordered.map((match) => card(match, true)).join("")
    : `<div class="empty-state"><div><span class="empty-icon">✳</span><h3>Your story starts here.</h3><p>No matches in your collection just yet.</p><a href="#find">Find your first match ↗</a></div></div>`;
}

function renderResults() {
  const query = $("#filter").value.trim().toLowerCase();
  const filtered = results.filter((match) => `${match.strHomeTeam || ""} ${match.strAwayTeam || ""}`.toLowerCase().includes(query));
  $("#results").innerHTML = filtered.map((match) => card(match, false)).join("");
  $("#results-count").textContent = results.length ? `(${filtered.length})` : "";
  if (results.length) $("#results-message").textContent = filtered.length ? "" : "No matches found for that team.";
  $("#results-message").hidden = !$("#results-message").textContent;
}

function toggleMatch(match) {
  if (isSaved(match)) saved = saved.filter((item) => String(item.idEvent) !== String(match.idEvent));
  else saved.push(match);
  persist();
  renderSaved();
  renderResults();
  if (currentMatch && String(currentMatch.idEvent) === String(match.idEvent)) renderDialog(match);
}

function renderDialog(match) {
  currentMatch = match;
  const details = [
    ["COMPETITION", competitionName(match)],
    ["DATE", formatDate(match.dateEvent)],
    ["VENUE", match.strVenue || "Not available"],
    ["SEASON", match.strSeason || "Not available"],
    ["ROUND", match.intRound ? `Round ${match.intRound}` : "Not available"],
    ["KICK-OFF", match.strTime ? `${match.strTime.slice(0, 5)} UTC` : "Not available"]
  ];
  $("#dialog-content").innerHTML = `<h2 class="dialog-title" id="dialog-title">${escapeHtml(matchName(match))}</h2>
    <p class="dialog-score">${escapeHtml(score(match))}</p>
    <dl class="detail-grid">${details.map(([label, value]) => `<div><dt>${label}</dt><dd>${escapeHtml(value)}</dd></div>`).join("")}</dl>
    <button class="primary-button" id="dialog-toggle" type="button">${isSaved(match) ? "Remove from my matches" : "Add to my matches"} <span>${isSaved(match) ? "−" : "+"}</span></button>`;
}

const seasonSelect = $("#season");
const now = new Date();
const currentSeason = now.getFullYear() - (now.getMonth() < 6 ? 1 : 0);
for (let year = currentSeason; year >= 1900; year--) {
  seasonSelect.add(new Option(`${year} / ${year + 1}`, `${year}-${year + 1}`));
}

async function findMatches() {
  const request = ++activeRequest;
  results = [];
  const league = $("#competition").value;
  const season = seasonSelect.value;
  requestedSearch = `${league}:${season}`;
  $("#results-message").textContent = "Loading matches…";
  renderResults();
  const year = Number(season.slice(0, 4));
  const url = new URL(`${API}/${league}/scoreboard`);
  url.searchParams.set("dates", `${year}0701-${year + 1}0630`);
  url.searchParams.set("limit", "1000");
  try {
    const response = await fetch(url);
    if (!response.ok) throw new Error("Request failed");
    const data = await response.json();
    if (request !== activeRequest) return;
    if (data.events != null && !Array.isArray(data.events)) throw new Error("Invalid response");
    const today = new Date();
    const localDate = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
    results = (data.events || []).filter((event) => event && event.id).map((event) => normalizeEvent(event, league, season))
      .filter((match) => match.dateEvent && match.dateEvent <= localDate)
      .sort((a, b) => b.dateEvent.localeCompare(a.dateEvent));
    $("#results-message").textContent = results.length ? "" : "No past matches found for this season. Try another season or competition.";
  } catch {
    if (request !== activeRequest) return;
    $("#results-message").textContent = "We couldn't load matches. Check your connection and try again; the data provider may be unavailable.";
  }
  renderResults();
}

$("#search-form").addEventListener("submit", (event) => {
  event.preventDefault();
  findMatches();
});

$("#filter").addEventListener("input", () => {
  const search = `${$("#competition").value}:${seasonSelect.value}`;
  if ($("#filter").value.trim() && requestedSearch !== search) findMatches();
  else renderResults();
});
for (const select of [$("#competition"), seasonSelect]) {
  select.addEventListener("change", () => {
    activeRequest++;
    requestedSearch = null;
    results = [];
    if ($("#filter").value.trim()) findMatches();
    else {
      $("#results-message").textContent = "Enter a team or select Find matches to load fixtures.";
      renderResults();
    }
  });
}
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-details], [data-toggle]");
  if (!button) return;
  const source = button.dataset.source === "saved" ? saved : results;
  const match = source.find((item) => String(item.idEvent) === (button.dataset.details || button.dataset.toggle));
  if (!match) return;
  if (button.dataset.details) {
    renderDialog(match);
    $("#match-dialog").showModal();
  } else {
    toggleMatch(match);
  }
});
$("#close-dialog").addEventListener("click", () => $("#match-dialog").close());
$("#match-dialog").addEventListener("close", () => { currentMatch = null; });
$("#dialog-content").addEventListener("click", (event) => {
  if (event.target.closest("#dialog-toggle") && currentMatch) toggleMatch(currentMatch);
});

renderSaved();

const film = document.querySelector("#demo-video");
const filmDeck = document.querySelector("#film-deck");
const filmPlayer = document.querySelector("#film-player");
const filmToggle = document.querySelector("#film-toggle");
const filmUtilities = document.querySelector("#film-utilities");
const filmChapters = document.querySelector("#film-chapters");
const filmChapterTip = document.querySelector("#film-chapter-tip");
const filmMute = document.querySelector("#film-mute");
const filmFullscreen = document.querySelector("#film-fullscreen");

const filmDuration = 105;
const tasks = [
  [8, "Stitching"],
  [17, "Super-resolution"],
  [24, "Depth estimation"],
  [31, "Surface normals"],
  [39, "Instance segmentation"],
  [47, "Scene understanding"],
  [52, "Inpainting"],
  [64, "Outpainting"],
  [77, "Object addition"],
  [87, "Object erasure"],
];

// Reference geometry from the V19 render_video.py progress_bar function.
const firstTask = tasks[0][0];
const lastTaskEnd = 97;
const railFadeEnd = 94.38 + 0.72;
const frameWidth = 1920;
const leftEdge = 68;
const rightEdge = 1852;
const chapterGap = 7;
const bandY = (1030 + 1.5) / 1080 * 100;
const totalTrackWidth = rightEdge - leftEdge - chapterGap * (tasks.length - 1);

let currentX = leftEdge;
const chapters = tasks.map(([start, title], index) => {
  const end = tasks[index + 1]?.[0] ?? lastTaskEnd;
  const width = totalTrackWidth * (end - start) / (lastTaskEnd - firstTask);
  const slot = { start, end, title, x: currentX, width };
  currentX += width + chapterGap;
  return slot;
});

function chapterFromPointer(clientX) {
  const bounds = filmPlayer.getBoundingClientRect();
  const x = (clientX - bounds.left) / bounds.width * frameWidth;
  return chapters.find((slot) => x < slot.x + slot.width + chapterGap / 2) ?? chapters.at(-1);
}

function showChapterTip(slot) {
  filmChapterTip.textContent = slot.title;
  filmChapterTip.style.setProperty("--tip-x", `${(slot.x + slot.width / 2) / frameWidth * 100}%`);
  filmChapterTip.hidden = false;
}

function hideChapterTip() {
  filmChapterTip.hidden = true;
}

filmPlayer.style.setProperty("--film-rail-y", `${bandY}%`);
const chapterButtons = chapters.map((slot) => {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "film-chapter";
  button.dataset.time = String(slot.start);
  button.setAttribute("aria-label", `Jump to ${slot.title}`);
  button.style.left = `${(slot.x - chapterGap / 2) / frameWidth * 100}%`;
  button.style.width = `${(slot.width + chapterGap) / frameWidth * 100}%`;
  button.addEventListener("pointerenter", () => showChapterTip(slot));
  button.addEventListener("pointerleave", hideChapterTip);
  button.addEventListener("focus", () => showChapterTip(slot));
  button.addEventListener("blur", hideChapterTip);
  filmChapters.append(button);
  return button;
});

let pendingDrag;
let pendingSeek;
let seekFrame;

function syncChapters() {
  const time = film.currentTime;
  const isVisible = time >= firstTask && time < railFadeEnd;
  filmChapters.hidden = !isVisible && !pendingDrag;
  if (filmChapters.hidden) hideChapterTip();
  chapters.forEach(({ start, end }, index) => {
    if (time >= start && time < end) chapterButtons[index].setAttribute("aria-current", "step");
    else chapterButtons[index].removeAttribute("aria-current");
  });
}

function seekFilm(time) {
  const target = Math.max(0, Math.min(Number.isFinite(film.duration) ? film.duration : filmDuration, time));
  if (film.readyState < HTMLMediaElement.HAVE_METADATA) {
    pendingSeek = target;
    return;
  }
  film.currentTime = target;
  syncChapters();
}
film.addEventListener("loadedmetadata", () => {
  if (pendingSeek === undefined) return;
  const target = pendingSeek;
  pendingSeek = undefined;
  seekFilm(target);
});

function timeFromPointer(clientX) {
  const bounds = filmPlayer.getBoundingClientRect();
  const x = (clientX - bounds.left) / bounds.width * frameWidth;
  const slot = chapterFromPointer(clientX);
  const fraction = Math.max(0, Math.min(1, (x - slot.x) / slot.width));
  return slot.start + fraction * (slot.end - slot.start);
}

filmChapters.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  event.preventDefault();
  filmChapters.setPointerCapture(event.pointerId);
  pendingDrag = { id: event.pointerId, x: event.clientX, moved: false };
});
filmChapters.addEventListener("pointermove", (event) => {
  if (pendingDrag?.id !== event.pointerId) return;
  if (!pendingDrag.moved && Math.abs(event.clientX - pendingDrag.x) < 5) return;
  if (!pendingDrag.moved) {
    pendingDrag.moved = true;
    hideChapterTip();
  }
  pendingDrag.x = event.clientX;
  if (seekFrame === undefined) {
    seekFrame = requestAnimationFrame(() => {
      seekFrame = undefined;
      if (pendingDrag) seekFilm(timeFromPointer(pendingDrag.x));
    });
  }
});
function finishFilmDrag(event) {
  if (pendingDrag?.id !== event.pointerId) return;
  const drag = pendingDrag;
  pendingDrag = undefined;
  cancelAnimationFrame(seekFrame);
  seekFrame = undefined;
  if (event.type === "pointerup") {
    if (drag.moved) seekFilm(timeFromPointer(event.clientX));
    else jumpToChapter(chapterFromPointer(event.clientX).start);
  }
  syncChapters();
}
filmChapters.addEventListener("pointerup", finishFilmDrag);
filmChapters.addEventListener("pointercancel", finishFilmDrag);
filmChapters.addEventListener("lostpointercapture", finishFilmDrag);
filmChapters.addEventListener("click", (event) => {
  const button = event.target.closest("[data-time]");
  if (event.detail === 0 && button) jumpToChapter(Number(button.dataset.time));
});

function syncFilmToggle() {
  filmToggle.toggleAttribute("data-playing", !film.paused);
  filmToggle.setAttribute("aria-label", film.paused ? "Play film" : "Pause film");
}
function playFilm({ restart = true } = {}) {
  if (restart && film.ended && pendingSeek === undefined) seekFilm(0);
  film.play().catch(syncFilmToggle);
}
function jumpToChapter(start) {
  seekFilm(start);
  playFilm({ restart: false });
}
function toggleFilm() {
  if (film.paused) playFilm();
  else film.pause();
}
filmToggle.addEventListener("click", toggleFilm);
film.addEventListener("click", toggleFilm);
for (const event of ["play", "pause", "ended"]) film.addEventListener(event, syncFilmToggle);
for (const event of ["timeupdate", "loadedmetadata", "seeked"]) film.addEventListener(event, syncChapters);

function syncFilmAudio() {
  const label = film.muted ? "Unmute film" : "Mute film";
  filmMute.setAttribute("aria-label", label);
  filmMute.setAttribute("aria-pressed", String(film.muted));
  filmMute.title = label;
}
filmMute.addEventListener("click", () => { film.muted = !film.muted; });
film.addEventListener("volumechange", syncFilmAudio);

function syncFilmFullscreen() {
  const expanded = document.fullscreenElement === filmDeck || filmDeck.hasAttribute("data-expanded");
  const label = expanded ? "Exit fullscreen" : "Enter fullscreen";
  filmFullscreen.setAttribute("aria-label", label);
  filmFullscreen.title = label;
}
filmFullscreen.addEventListener("click", async () => {
  if (document.fullscreenElement === filmDeck) {
    await document.exitFullscreen();
    return;
  }
  if (!filmDeck.hasAttribute("data-expanded") && document.fullscreenEnabled && filmDeck.requestFullscreen) {
    const entered = await filmDeck.requestFullscreen().then(() => true, () => false);
    if (entered) return;
  }
  filmDeck.toggleAttribute("data-expanded");
  syncFilmFullscreen();
});
document.addEventListener("fullscreenchange", syncFilmFullscreen);
filmDeck.addEventListener("keydown", (event) => {
  const skips = { ArrowLeft: film.currentTime - 5, ArrowRight: film.currentTime + 5, Home: 0, End: filmDuration };
  if (Object.hasOwn(skips, event.key)) {
    event.preventDefault();
    seekFilm(skips[event.key]);
    if (filmChapters.hidden && filmChapters.contains(document.activeElement)) filmToggle.focus();
  }

  if (!filmDeck.hasAttribute("data-expanded")) return;
  if (event.key === "Escape") {
    filmDeck.removeAttribute("data-expanded");
    syncFilmFullscreen();
    filmFullscreen.focus({ preventScroll: true });
  }
  if (event.key === "Tab") {
    const buttons = [...filmDeck.querySelectorAll("button")].filter((button) => button.offsetWidth);
    const first = buttons[0];
    const last = buttons[buttons.length - 1];
    if (document.activeElement !== (event.shiftKey ? first : last)) return;
    event.preventDefault();
    (event.shiftKey ? last : first).focus();
  }
});

film.controls = false;
filmToggle.hidden = false;
filmUtilities.hidden = false;
syncFilmToggle();
syncFilmAudio();
syncChapters();

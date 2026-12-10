const opening = document.querySelector("#opening");
const sceneSection = document.querySelector("#scene");
const openingMode = document.documentElement.dataset.opening;

if (openingMode === "film") {
  opening.after(sceneSection);
  opening.append(document.querySelector("#film"));
  document.querySelector('meta[name="theme-color"]').content = "#101d18";
}
for (const link of document.querySelectorAll("[data-preview]")) {
  if (link.dataset.preview === openingMode) link.setAttribute("aria-current", "page");
  else link.removeAttribute("aria-current");
}

const scenePanorama = { file: "panorama", label: "Input panorama", alt: "Input panorama of the V19 demonstration room" };
const sceneExamples = {
  photography: [
    {
      id: "stitching", name: "Stitching",
      input: { file: "stitch-combined", label: "Top + bottom (ERP)" },
      output: { file: "stitched", label: "Stitched panorama" },
      note: "Compare the two projected fisheye views with the stitched panorama.",
    },
    {
      id: "super-resolution", name: "Super-resolution",
      input: { file: "sr-input-panorama", label: "Low resolution" },
      output: { file: "sr-result-panorama", label: "Super-resolution" },
      split: 27,
      note: "Look at the window frames and the edges of the dining furniture.",
    },
  ],
  perception: [
    {
      id: "depth", name: "Depth",
      output: { file: "depth", label: "Depth estimation" },
      note: "Drag across the room to compare the input and Lorikeet’s depth estimate.",
    },
    {
      id: "normals", name: "Normals",
      output: { file: "normals", label: "Surface normals" },
      note: "Compare how the normals capture the curved wall and the faces of the shelves.",
    },
    {
      id: "instances", name: "Instances",
      output: { file: "instances", label: "Instance segmentation" },
      note: "Colors separate individual objects, including the chairs and the objects on the table.",
    },
    {
      id: "understanding", name: "Understanding",
      quote: "The floor is covered with hexagonal tiles, on which furniture such as bookshelves, tables, and chairs are placed.",
    },
  ],
  editing: [
    {
      id: "inpainting", name: "Inpainting",
      input: { file: "inpainting-input", label: "Masked input" },
      output: { file: "inpainting-result", label: "Restored panorama" },
      split: 77,
      outline: "inpainting-outline",
      note: "The dashed outline traces the area to restore.",
    },
    {
      id: "outpainting", name: "Outpainting",
      input: { file: "outpainting-input", label: "Partial input" },
      output: { file: "outpainting-result", label: "Expanded panorama" },
      split: 44,
      outline: "outpainting-outline",
      note: "The dashed outline traces the observed region of the panorama.",
    },
    {
      id: "addition", name: "Object addition",
      output: { file: "scene-addition", label: "Plant added" },
      split: 36,
      outline: "scene-addition-outline",
      note: "Add a green houseplant in a white flowerpot to the left of the small table lamp.",
    },
    {
      id: "erasure", name: "Object erasure",
      output: { file: "scene-erasure", label: "Mirror removed" },
      split: 83,
      outline: "scene-erasure-outline",
      note: "Remove the rectangular wall mirror above the long black table on the right.",
    },
  ],
};

const sceneFigure = sceneSection.querySelector(".scene-figure");
const sceneStage = sceneSection.querySelector(".scene-wipe");
const sceneWipe = bindWipe(sceneStage);
const sceneDissolve = sceneStage.querySelector(".scene-dissolve");
const sceneGroups = document.querySelector("#scene-groups");
const sceneTasks = document.querySelector("#scene-tasks");
const sceneNote = document.querySelector("#scene-note");
const sceneTour = document.querySelector("#scene-tour");
const sceneTourLabel = document.querySelector("#scene-tour-label");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const tourSteps = [
  { group: "perception", example: sceneExamples.perception[0] },
  ...Object.entries(sceneExamples).flatMap(([group, examples]) => (
    examples.filter((example) => example.id !== "depth").map((example) => ({ group, example }))
  )),
];

const stepByTask = new Map(tourSteps.map(({ example }, index) => [example.id, index]));
const tourLabels = { idle: "Play demo", playing: "Pause demo", paused: "Resume demo", ended: "Replay demo" };
const decodedSceneImages = new Map();
const sweepDuration = 2750;
const settleDuration = 1300;
const dissolveDuration = 580;
const captionDuration = 4350;

let selectedIndex;
let sceneVisible = false;
let automaticPending = openingMode === "scene" && !reducedMotion.matches;
let tourStatus = "idle";
let stepsRemaining = 0;
let step = null;
let pendingStep = null;
let frame = 0;
let lastFrameAt = null;

function selectSceneExample(index, split) {
  const { group, example } = tourSteps[index];
  const previous = tourSteps[selectedIndex];
  const input = example.input || scenePanorama;
  const output = example.output && { ...example.output, alt: `${example.output.label} for the demonstration room` };
  const defaultSplit = example.split ?? 39;
  const keepSplit = group === "perception" && previous?.group === group && previous.example.output
    && sceneWipe.getSplit() > 2 && sceneWipe.getSplit() < 98;
  sceneWipe.show(
    output || input,
    output && { ...input, alt: input.alt || `${input.label} for the same room` },
    { split: split ?? (keepSplit ? sceneWipe.getSplit() : defaultSplit), outline: example.outline, resetSplit: true },
  );

  if (previous?.group !== group) {
    const category = sceneGroups.querySelector(`[data-scene-group="${group}"]`);
    updateSelection(sceneGroups, category);
    sceneTasks.replaceChildren(...sceneExamples[group].map((task) => {
      const button = createElement("button", "", task.name);
      button.type = "button";
      button.dataset.sceneTask = task.id;
      button.setAttribute("aria-controls", "scene");
      return button;
    }));
  }
  updateSelection(sceneTasks, sceneTasks.querySelector(`[data-scene-task="${example.id}"]`));
  sceneFigure.dataset.activeGroup = group;
  sceneNote.textContent = example.quote ? `“${example.quote}” — Lorikeet` : example.note;
  selectedIndex = index;
}

function holdSceneFrame() {
  const images = [...sceneStage.querySelectorAll(":scope > img")].filter((image) => (
    !image.hidden && (!sceneStage.hasAttribute("data-single") || !image.classList.contains("wipe-result"))
  ));
  sceneDissolve.style.setProperty("--split", `${sceneWipe.getSplit()}%`);
  sceneDissolve.toggleAttribute("data-fully-before", sceneWipe.getSplit() === 0);
  sceneDissolve.toggleAttribute("data-fully-after", sceneWipe.getSplit() === 100);
  sceneDissolve.style.opacity = "1";
  sceneDissolve.replaceChildren(...images.map((image) => image.cloneNode()));
  sceneDissolve.hidden = false;
  sceneStage.setAttribute("data-dissolving", "");
}

function clearDissolve() {
  if (sceneDissolve.hidden) return;
  sceneDissolve.hidden = true;
  sceneStage.removeAttribute("data-dissolving");
  sceneDissolve.replaceChildren();
}

function prepareTourStep(example) {
  const files = [example.input?.file || scenePanorama.file, example.output?.file, example.outline];
  return Promise.all(files.filter(Boolean).map((file) => {
    if (!decodedSceneImages.has(file)) {
      const image = createImage(resultPath(file), "");
      decodedSceneImages.set(file, image.decode().then(() => image, () => null));
    }
    return decodedSceneImages.get(file);
  }));
}

function setTourStatus(status) {
  tourStatus = status;
  sceneFigure.dataset.tour = status;
  const label = status === "ended" && selectedIndex !== 0 ? "Continue demo" : tourLabels[status];
  sceneTourLabel.textContent = label;
  sceneTour.title = label;
  sceneNote.setAttribute("aria-live", status === "playing" ? "off" : "polite");
}

function stopClock() {
  cancelAnimationFrame(frame);
  frame = 0;
  lastFrameAt = null;
}

function takeOverTour() {
  automaticPending = false;
  stopClock();
  step = null;
  pendingStep = null;
  clearDissolve();
  sceneFigure.style.removeProperty("--tour-progress");
  if (tourStatus !== "idle") setTourStatus("paused");
}

function pauseTour() {
  stopClock();
  setTourStatus("paused");
}

function scheduleStep(index, from, dissolve) {
  const request = { index, from, dissolve, ready: false };
  pendingStep = request;
  prepareTourStep(tourSteps[index].example).then(() => {
    if (pendingStep !== request) return;
    request.ready = true;
    queueTour();
  });
}

function beginStep({ index, from, dissolve }) {
  const { example } = tourSteps[index];
  const fade = dissolve && !reducedMotion.matches;
  const sweep = example.output && !reducedMotion.matches && from < 100
    ? Math.max(370, sweepDuration * (1 - from / 100))
    : 0;
  const lead = fade ? dissolveDuration + 160 : 0;
  if (fade) holdSceneFrame();
  selectSceneExample(index, reducedMotion.matches && example.output ? 100 : from);
  sceneFigure.style.setProperty("--tour-progress", "0%");
  step = {
    from,
    sweep,
    lead,
    duration: example.output ? lead + sweep + settleDuration : captionDuration,
    elapsed: 0,
  };
  lastFrameAt = null;
  const following = tourSteps[(index + 1) % tourSteps.length];
  if (stepsRemaining > 1) prepareTourStep(following.example);
}

function queueTour() {
  if (tourStatus !== "playing" || !sceneVisible || document.hidden) return;
  if (pendingStep) {
    if (!pendingStep.ready) return;
    beginStep(pendingStep);
    pendingStep = null;
  }
  if (step && !frame) frame = requestAnimationFrame(animateTour);
}

function animateTour(now) {
  frame = 0;
  if (tourStatus !== "playing" || !sceneVisible || document.hidden || !step) return;
  if (lastFrameAt !== null) step.elapsed += Math.min(52, now - lastFrameAt);
  lastFrameAt = now;

  if (!sceneDissolve.hidden) {
    const fade = Math.min(1, step.elapsed / dissolveDuration);
    sceneDissolve.style.opacity = 1 - fade * fade * (3 - 2 * fade);
    if (fade === 1) clearDissolve();
  }
  if (step.sweep) {
    const t = Math.max(0, Math.min(1, (step.elapsed - step.lead) / step.sweep));
    const eased = t ** 3 * (10 + t * (-15 + 6 * t));
    sceneWipe.setSplit(step.from + (100 - step.from) * eased);
  }
  const completion = Math.min(1, step.elapsed / step.duration);
  sceneFigure.style.setProperty("--tour-progress", `${completion * 100}%`);
  if (completion < 1) {
    queueTour();
  } else if (--stepsRemaining > 0) {
    step = null;
    scheduleStep((selectedIndex + 1) % tourSteps.length, 0, true);
  } else {
    step = null;
    stopClock();
    setTourStatus("ended");
  }
}

function startTour(rewind = false) {
  stepsRemaining = tourSteps.length;
  setTourStatus("playing");
  scheduleStep(selectedIndex, rewind ? 0 : sceneWipe.getSplit(), rewind);
}

function updateTourVisibility() {
  if (!sceneVisible || document.hidden) {
    stopClock();
    return;
  }
  if (automaticPending) {
    automaticPending = false;
    if (tourStatus === "idle" && !reducedMotion.matches) {
      startTour(true);
      return;
    }
  }
  queueTour();
}

sceneGroups.addEventListener("click", (event) => {
  const button = event.target.closest("[data-scene-group]");
  if (!button) return;
  takeOverTour();
  if (button.getAttribute("aria-pressed") === "true") return;
  selectSceneExample(stepByTask.get(sceneExamples[button.dataset.sceneGroup][0].id));
});
sceneTasks.addEventListener("click", (event) => {
  const button = event.target.closest("[data-scene-task]");
  if (!button) return;
  takeOverTour();
  if (button.getAttribute("aria-pressed") === "true") return;
  selectSceneExample(stepByTask.get(button.dataset.sceneTask));
});
sceneStage.addEventListener("pointerdown", takeOverTour, { capture: true });
sceneStage.addEventListener("input", takeOverTour);
sceneFigure.addEventListener("focusin", (event) => {
  if (sceneTour.contains(event.target) || !event.target.matches(":focus-visible")) return;
  automaticPending = false;
  if (tourStatus === "playing") pauseTour();
});
sceneTour.addEventListener("click", () => {
  automaticPending = false;
  if (tourStatus === "playing") {
    pauseTour();
  } else if (tourStatus === "paused" && (step || pendingStep)) {
    setTourStatus("playing");
    queueTour();
  } else {
    startTour(tourStatus === "ended" && selectedIndex === 0);
  }
});
document.addEventListener("visibilitychange", updateTourVisibility);
reducedMotion.addEventListener("change", () => {
  if (reducedMotion.matches) takeOverTour();
});

const sceneObserver = new IntersectionObserver(([entry]) => {
  sceneVisible = entry.intersectionRatio >= 0.38;
  updateTourVisibility();
}, { threshold: 0.38 });
sceneObserver.observe(sceneFigure);

selectSceneExample(0);
setTourStatus("idle");
sceneTour.hidden = false;

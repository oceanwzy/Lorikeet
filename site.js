const resultPath = (name) => `assets/results/${name}.webp`;

const perception = {
  depth: { title: "Depth estimation", label: "Depth estimate", description: "Estimate scene depth across the full panorama." },
  normals: { title: "Surface normals", label: "Surface normals", description: "Predict the orientation of room surfaces and objects." },
  instances: { title: "Instance segmentation", label: "Instance segmentation", description: "Distinguish individual objects across the panorama." },
};

function compare(input, inputLabel, output, outputLabel = "Lorikeet", split = 50) {
  return { left: { [input]: inputLabel }, right: { [output]: outputLabel }, split };
}

const results = {
  photography: [
    {
      key: "stitching",
      title: "Stitching",
      name: "Demo room",
      description: "The two projected fisheye inputs share an ERP canvas. Cyan and amber show the bounds of the top and bottom views.",
      views: {
        panorama: {
          left: { "stitch-combined": "Top + bottom (ERP)", "stitch-top": "Top view (ERP)", "stitch-bottom": "Bottom view (ERP)", fisheye: "Dual-fisheye" },
          right: { stitched: "Stitched panorama" },
          split: 49,
        },
      },
    },
    {
      key: "super-resolution",
      title: "Super-resolution",
      name: "Window detail",
      description: "Compare the low-resolution input with the recovered window and furniture details.",
      views: {
        detail: compare("sr-input", "Low resolution", "sr-result"),
        panorama: compare("sr-input-panorama", "Low resolution", "sr-result-panorama", "Lorikeet", 29),
      },
    },
  ],
  perception: [
    ...Object.entries(perception).map(([key, task]) => ({
      ...task,
      key,
      name: "Demo room",
      views: { panorama: compare("panorama", "Input panorama", key, task.label, 61) },
    })),
    {
      key: "scene-understanding",
      title: "Scene understanding",
    },
  ],
  editing: [
    { key: "addition", title: "Object addition" },
    { key: "erasure", title: "Object erasure" },
    {
      key: "inpainting",
      title: "Inpainting",
      name: "Demo room",
      description: "Fill masked areas within an existing panorama.",
      views: { panorama: { ...compare("inpainting-input", "Masked input", "inpainting-result", "Lorikeet", 80), outline: "inpainting-outline" } },
    },
    {
      key: "outpainting",
      title: "Outpainting",
      name: "Demo room",
      description: "Extend a partial observation to a full scene.",
      views: { panorama: { ...compare("outpainting-input", "Partial input", "outpainting-result", "Lorikeet", 42), outline: "outpainting-outline" } },
    },
  ],
};

const figures = {
  qualitative: {
    title: "Full qualitative comparison",
    alt: "Ten tasks compared with specialist methods, showing inputs, model outputs, and magnified details.",
  },
  framework: {
    title: "Model architecture",
    alt: "Lorikeet’s panoramic understanding and prompt-conditioned generation pathways.",
  },
};

const updateSelection = (group, selected) => {
  group.querySelectorAll("button").forEach((button) => {
    button.setAttribute("aria-pressed", String(button === selected));
  });
};

function bindWipe(stage) {
  const [before, after] = stage.querySelectorAll(".wipe-image");
  const contour = stage.querySelector(".wipe-overlay");
  const [leftLabel, rightLabel] = stage.querySelectorAll(".wipe-label");
  const range = stage.querySelector(".wipe-range");
  let position = range.valueAsNumber;
  let stageWidth = 0;
  let span;
  let leftLabelEnd = 0;
  let rightLabelStart = 0;

  function refresh(value = position) {
    position = value;
    const activeWidth = Math.min(stageWidth, span ?? stageWidth);
    const edge = (stageWidth - activeWidth) / 2 + activeWidth * value / 100;
    const offset = stageWidth ? edge / stageWidth * 100 : value;
    const leftPercent = Math.round(value);
    stage.style.setProperty("--split", `${offset}%`);
    stage.toggleAttribute("data-fully-before", value === 0);
    stage.toggleAttribute("data-fully-after", value === 100);
    stage.toggleAttribute("data-left-hidden", !stage.hasAttribute("data-single") && edge < leftLabelEnd);
    stage.toggleAttribute("data-right-hidden", edge > rightLabelStart);
    if (range.valueAsNumber !== leftPercent) range.valueAsNumber = leftPercent;
    const valueText = `${leftPercent}% ${leftLabel.textContent}, ${100 - leftPercent}% ${rightLabel.textContent}`;
    if (range.getAttribute("aria-valuetext") !== valueText) range.setAttribute("aria-valuetext", valueText);
  }

  function measure() {
    stageWidth = stage.clientWidth;
    leftLabelEnd = leftLabel.offsetLeft + leftLabel.offsetWidth + 10;
    rightLabelStart = rightLabel.offsetLeft - 10;
    refresh();
  }

  function move(clientX) {
    const bounds = stage.getBoundingClientRect();
    const activeWidth = Math.min(bounds.width, span ?? bounds.width);
    const start = bounds.left + (bounds.width - activeWidth) / 2;
    range.valueAsNumber = Math.round((clientX - start) / activeWidth * 100);
    refresh(range.valueAsNumber);
  }

  range.addEventListener("input", () => refresh(range.valueAsNumber));
  range.addEventListener("pointerdown", (event) => {
    if (event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    range.focus({ preventScroll: true });
    range.setPointerCapture(event.pointerId);
    move(event.clientX);
  });
  range.addEventListener("pointermove", (event) => {
    if (range.hasPointerCapture(event.pointerId)) move(event.clientX);
  });
  new ResizeObserver(measure).observe(stage);
  document.fonts.ready.then(measure);
  measure();

  return {
    getSplit: () => position,
    setSplit: refresh,
    setSpan(width) {
      span = width;
      if (width === undefined) stage.style.removeProperty("--sphere-radius");
      else stage.style.setProperty("--sphere-radius", `${width / 2}px`);
      refresh();
    },
    show(left, right, { split, outline, resetSplit = false } = {}) {
      const source = resultPath(left.file);
      const sameInput = before.getAttribute("src") === source && !stage.hasAttribute("data-single");
      stage.toggleAttribute("data-single", !right);
      if (before.getAttribute("src") !== source) before.src = source;
      before.alt = left.alt;
      leftLabel.textContent = left.label;
      if (right) {
        const rightSource = resultPath(right.file);
        if (after.getAttribute("src") !== rightSource) after.src = rightSource;
        after.alt = right.alt;
        rightLabel.textContent = right.label;
      }
      contour.hidden = !outline;
      if (outline && contour.getAttribute("src") !== resultPath(outline)) contour.src = resultPath(outline);
      if (split !== undefined && (!sameInput || resetSplit)) position = split;
      range.setAttribute("aria-label", `Compare ${leftLabel.textContent} with ${rightLabel.textContent}`);
      measure();
    },
  };
}

const dialog = document.querySelector("#detail");
const detailTitle = document.querySelector("#detail-title");
const detailBody = document.querySelector("#detail-body");

function openDetail(title, content) {
  detailTitle.textContent = title;
  detailBody.replaceChildren(...content);
  dialog.showModal();
  dialog.scrollTop = 0;
}

function createElement(tag, className, text) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  if (text) element.textContent = text;
  return element;
}

function createImage(src, alt) {
  const image = document.createElement("img");
  image.src = src;
  image.alt = alt;
  image.decoding = "async";
  return image;
}

function selectControl(name, options) {
  const label = createElement("label", "", name);
  const select = document.createElement("select");
  for (const [value, text] of Object.entries(options)) {
    select.add(new Option(text, value));
  }
  label.append(select);
  return { label, select };
}

const resultStage = document.querySelector("#result-stage");
const resultGuide = document.querySelector("#result-guide");
const resultPanorama = document.documentElement.dataset.panorama === "results" ? createPanoramaStage(resultStage, {
  compare: true,
  controlsHost: document.querySelector("#result-motion"),
  onSphereSize: (width) => resultWipe.setSpan(width),
  onInteraction: () => resultPlayback.pause(),
  onUnavailable: () => resultPlayback.pause(),
}) : null;
const resultWipe = bindWipe(resultStage);
const resultPlayback = bindResultPlayback(resultStage, resultWipe, resultPanorama);
const resultTask = document.querySelector("#result-task");
const resultExample = document.querySelector("#result-example");
const resultView = document.querySelector("#result-view");
const resultCompare = document.querySelector("#result-compare");
const resultName = document.querySelector("#result-name");
const resultComparisonHint = document.querySelector("#result-comparison-hint");
const maskKey = document.querySelector("#mask-key");
const resultOptions = document.querySelector("#result-options");
const captionComparison = document.querySelector("#caption-comparison");
const captionPair = document.querySelector("#caption-pair");
const resultPrompt = document.querySelector("#result-prompt");
const resultPromptText = document.querySelector("#result-prompt-text");

let comparisonEnabled = !resultPanorama;
let currentExamples;
const tasksByKey = new Map();

function bindResultPlayback(stage, wipe, panorama) {
  const button = document.querySelector("#result-playback");
  const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const playing = { rotation: !reducedMotion.matches, comparison: !reducedMotion.matches };
  let animation;
  let sweep = [20, 80];
  let onScreen = false;
  let frame;

  function refresh() {
    cancelAnimationFrame(frame);
    button.hidden = !animation;
    if (!animation) return;

    const running = playing[animation];
    const purpose = animation === "rotation" ? "rotation" : "divider motion";
    const label = `${running ? "Pause" : "Play"} ${purpose}`;
    button.setAttribute("aria-label", label);
    button.title = label;
    button.toggleAttribute("data-playing", running);
    if (!running || !onScreen || document.hidden) return;

    const initialSplit = wipe.getSplit();
    const [start, end] = sweep;
    const center = (start + end) / 2;
    const amplitude = (end - start) / 2;
    const period = 5500;
    const phase = Math.asin(Math.max(-1, Math.min(1, (initialSplit - center) / amplitude)));
    let elapsed = 0;
    let previous;

    function animate(now) {
      const delta = previous === undefined ? 0 : Math.min(now - previous, 50);
      previous = now;
      if (animation === "rotation") {
        if (stage.dataset.projection === "sphere") panorama.rotate(delta * 0.00014, 0);
      } else {
        elapsed += delta;
        const target = center + amplitude * Math.sin(phase + elapsed * 2 * Math.PI / period);
        const progress = Math.min(1, elapsed / 480);
        const ease = progress * progress * (3 - 2 * progress);
        wipe.setSplit(initialSplit + (target - initialSplit) * ease);
      }
      frame = requestAnimationFrame(animate);
    }
    frame = requestAnimationFrame(animate);
  }

  button.addEventListener("click", () => {
    if (!animation) return;
    playing[animation] = !playing[animation];
    refresh();
  });
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    refresh();
  }).observe(stage);
  document.addEventListener("visibilitychange", refresh);
  reducedMotion.addEventListener("change", (event) => {
    if (!event.matches) return;
    playing.rotation = false;
    playing.comparison = false;
    refresh();
  });

  return {
    select(kind, range = [20, 80], restart = false) {
      animation = kind;
      sweep = range;
      if (restart && kind === "comparison") playing.comparison = !reducedMotion.matches;
      refresh();
    },
    pause() {
      if (!animation || !playing[animation]) return;
      playing[animation] = false;
      refresh();
    },
  };
}

function showCaptions(example) {
  captionPair.replaceChildren(...Object.entries(example.captions).map(([method, caption]) => {
    const card = createElement("article", "caption-card");
    const body = createElement("p");
    let cursor = 0;
    for (const span of caption.spans) {
      body.append(
        caption.text.slice(cursor, span.start),
        createElement("mark", `caption-${span.kind}`, caption.text.slice(span.start, span.end)),
      );
      cursor = span.end;
    }
    body.append(caption.text.slice(cursor));
    card.append(createElement("h4", "", method), body);
    return card;
  }));
}

function showResult(example) {
  resultName.textContent = `${example.title} · ${example.name}`;
  captionComparison.hidden = !example.captions;
  resultPrompt.hidden = !example.prompt;
  resultPrompt.open = false;
  resultPromptText.textContent = example.prompt || "";
  resultCompare.hidden = !example.views;
  resultStage.toggleAttribute("data-caption-photo", Boolean(example.captions));
  if (example.captions) showCaptions(example);

  const overviewSplit = example.views?.panorama?.split ?? 50;
  const camera = example.camera ?? [
    example.key === "demo-stitching" ? -112 : (overviewSplit / 100 - 0.5) * 360,
    12,
  ];
  resultPanorama?.setHome(...camera);
  const preview = Boolean(example.sphereSweep && comparisonEnabled);
  const desiredView = preview ? "sphere" : resultView.value || (resultPanorama ? "sphere" : "detail");
  const viewChoices = resultPanorama?.available ? [["sphere", "Sphere"], ["inside", "Inside"]] : [];
  viewChoices.push(["erp", "Flat ERP"]);
  if (example.views?.detail) viewChoices.push(["detail", "Detail"]);
  resultView.replaceChildren(...viewChoices.map(([key, title]) => new Option(title, key)));
  if (viewChoices.some(([key]) => key === desiredView)) resultView.value = desiredView;

  let leftLayer;
  let rightLayer;
  function updateView(restart = false) {
    const mode = resultView.value;
    const spherical = mode === "inside" || mode === "sphere";
    const view = example.views?.[mode === "detail" ? "detail" : "panorama"];
    const comparing = comparisonEnabled && Boolean(view);
    const animation = comparing ? "comparison" : mode === "sphere" ? "rotation" : null;
    const outline = comparing ? view.outline : undefined;
    resultCompare.setAttribute("aria-pressed", String(comparing));
    resultOptions.replaceChildren();
    resultOptions.hidden = !comparing;
    resultGuide.hidden = !spherical && !comparing;
    resultComparisonHint.textContent = [spherical && "Drag to rotate", comparing && "Slide the divider to compare"].filter(Boolean).join(" · ");
    maskKey.hidden = !outline;
    maskKey.dataset.maskKind = example.title === "Outpainting" ? "observed" : "missing";
    resultStage.toggleAttribute("data-flat-erp", mode !== "detail");

    if (!view) {
      const photo = { file: example.captionPhoto, label: "Input panorama", alt: `Input panorama for ${example.name.toLowerCase()}` };
      resultWipe.show(photo);
      resultPanorama?.show(mode, photo.file);
      resultPlayback.select(animation);
      return;
    }

    const leftOptions = Object.fromEntries(Object.entries(view.left).filter(([key]) => !spherical || key !== "fisheye"));
    leftLayer = Object.hasOwn(leftOptions, leftLayer) ? leftLayer : view.initialLeft || Object.keys(leftOptions)[0];
    rightLayer = Object.hasOwn(view.right, rightLayer) ? rightLayer : view.initialRight || Object.keys(view.right)[0];

    function renderLayers(split) {
      const photo = (key, label) => ({ file: (view.prefix || "") + key, label, alt: `${label} for ${example.name.toLowerCase()}` });
      const output = photo(rightLayer, view.right[rightLayer]);
      const left = comparing ? photo(leftLayer, view.left[leftLayer]) : output;
      const right = comparing ? output : null;
      resultWipe.show(left, right, { split, outline, resetSplit: split !== undefined });
      resultPanorama?.show(mode, left.file, right?.file, outline);
    }

    if (comparing) {
      for (const [name, options, active, setLayer] of [
        ["Left layer", leftOptions, leftLayer, (value) => { leftLayer = value; }],
        ["Right layer", view.right, rightLayer, (value) => { rightLayer = value; }],
      ]) {
        const { label, select } = selectControl(name, options);
        select.value = active;
        select.disabled = select.options.length === 1;
        select.addEventListener("change", () => {
          setLayer(select.value);
          renderLayers();
        });
        resultOptions.append(label);
      }
    }
    renderLayers(spherical ? 50 : view.split);
    resultPlayback.select(animation, mode === "sphere" ? example.sphereSweep : undefined, restart);
  }

  resultView.onchange = () => updateView();
  resultCompare.onclick = () => {
    comparisonEnabled = !comparisonEnabled;
    updateView();
  };
  updateView(preview);
}

function studyCase(task, data) {
  const example = { ...data, title: task.title };
  if (!data.layers) return example;
  const view = (scale, split) => {
    const prefix = `${data.key}-${scale}-`;
    return {
      prefix,
      split,
      left: data.layers,
      right: data.layers,
      initialLeft: data.baseline,
      initialRight: "lorikeet",
      outline: data.maskOutline ? `${prefix}outline` : undefined,
    };
  };
  example.views = data.detail
    ? { detail: view("detail", 50), panorama: view("full", data.split) }
    : { panorama: view("full", data.split) };
  return example;
}

function showCases(taskKey, caseKey) {
  const task = tasksByKey.get(taskKey);
  resultTask.value = taskKey;
  currentExamples = additionalCases[taskKey].map((data) => studyCase(task, data));
  if (task.views) currentExamples.push({ ...task, key: `demo-${taskKey}` });
  resultExample.replaceChildren(...currentExamples.map(({ name, key }) => new Option(name, key)));
  if (currentExamples.some(({ key }) => key === caseKey)) resultExample.value = caseKey;
  showResult(currentExamples[resultExample.selectedIndex]);
}

for (const [category, tasks] of Object.entries(results)) {
  const group = document.createElement("optgroup");
  group.label = category[0].toUpperCase() + category.slice(1);
  for (const task of tasks) {
    tasksByKey.set(task.key, task);
    group.append(new Option(task.title, task.key));
  }
  resultTask.append(group);
}
resultTask.addEventListener("change", () => showCases(resultTask.value));
resultExample.addEventListener("change", () => showResult(currentExamples[resultExample.selectedIndex]));
const resultDivider = resultStage.querySelector(".wipe-range");
for (const event of ["focus", "pointerdown", "input"]) {
  resultDivider.addEventListener(event, resultPlayback.pause);
}
const resultLinks = [...document.querySelectorAll("[data-result-task]")];
function showLinkedCase(link) {
  comparisonEnabled = true;
  const { resultTask, resultCase } = link.dataset;
  showCases(resultTask, resultCase);
}

const linkedCase = resultLinks.find((link) => link.dataset.resultCase === pageOptions.get("case"));
if (linkedCase) showLinkedCase(linkedCase);
else showCases("stitching", resultPanorama ? "demo-stitching" : undefined);
document.querySelector("#result-controls").hidden = false;

for (const link of resultLinks) {
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    showLinkedCase(link);
  });
}

const sectionNavigation = document.querySelector("#main-nav");
const navigationToggle = document.querySelector(".nav-toggle");
const sectionLinks = [...sectionNavigation.querySelectorAll("a")];
navigationToggle.addEventListener("click", () => {
  navigationToggle.setAttribute("aria-expanded", String(navigationToggle.getAttribute("aria-expanded") !== "true"));
});
document.addEventListener("click", (event) => {
  if (navigationToggle.contains(event.target)) return;
  navigationToggle.setAttribute("aria-expanded", "false");
});
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape" || navigationToggle.getAttribute("aria-expanded") !== "true") return;
  navigationToggle.setAttribute("aria-expanded", "false");
  navigationToggle.focus();
});

const overviewSection = document.querySelector("#overview");
const linkedSections = sectionLinks.map((link) => ({
  link,
  section: document.querySelector(link.hash),
}));
let navFrame;
let currentSection = sectionLinks[0];

function updateCurrentSection() {
  navFrame = undefined;
  const heroEdge = overviewSection.getBoundingClientRect().bottom;
  const threshold = document.body.hasAttribute("data-hero-nav") ? 86 : 128;
  document.body.toggleAttribute("data-hero-nav", heroEdge > threshold);
  const guide = Math.min(140, innerHeight * .24);
  let current = linkedSections[0].link;
  let nearest = -Infinity;
  for (const { link, section } of linkedSections) {
    const top = section.getBoundingClientRect().top;
    if (top <= guide && top > nearest) {
      nearest = top;
      current = link;
    }
  }
  if (scrollY > 0 && Math.ceil(scrollY + innerHeight) >= document.documentElement.scrollHeight - 2) {
    current = linkedSections.at(-1).link;
  }
  if (current !== currentSection) {
    currentSection.removeAttribute("aria-current");
    current.setAttribute("aria-current", "location");
    currentSection = current;
  }
}

function queueSectionUpdate() {
  if (!navFrame) navFrame = requestAnimationFrame(updateCurrentSection);
}

addEventListener("scroll", queueSectionUpdate, { passive: true });
addEventListener("resize", queueSectionUpdate);
addEventListener("load", queueSectionUpdate);
queueSectionUpdate();

document.querySelectorAll("[data-figure]").forEach((link) => {
  link.setAttribute("aria-haspopup", "dialog");
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    const { title, alt } = figures[link.dataset.figure];
    const figure = createElement("figure", "detail-solo");
    const fullSize = createElement("a", "text-link detail-open", "Open full-size image ↗");
    fullSize.href = link.href;
    fullSize.target = "_blank";
    fullSize.rel = "noopener";
    figure.append(createImage(link.href, alt));
    openDetail(title, [fullSize, figure]);
  });
});

const citationCopy = document.querySelector("#citation-copy");
const citationSource = document.querySelector("#citation-source");
const citationStatus = document.querySelector("#citation-status");
citationCopy.hidden = false;
citationCopy.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(citationSource.textContent.trim());
    citationStatus.textContent = "BibTeX copied.";
  } catch {
    const range = document.createRange();
    range.selectNodeContents(citationSource);
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    citationStatus.textContent = "BibTeX selected. Press Ctrl+C or ⌘C to copy.";
  }
  citationStatus.hidden = false;
});


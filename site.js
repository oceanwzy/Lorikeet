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
      name: "Dual-fisheye demo",
      thumb: "stitched",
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
      thumb: "sr-result-panorama",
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
      thumb: "panorama",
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
      thumb: "inpainting-result",
      description: "Fill masked areas within an existing panorama.",
      views: { panorama: { ...compare("inpainting-input", "Masked input", "inpainting-result", "Lorikeet", 80), outline: "inpainting-outline" } },
    },
    {
      key: "outpainting",
      title: "Outpainting",
      name: "Demo room",
      thumb: "outpainting-result",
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
  let leftLabelEnd = 0;
  let rightLabelStart = 0;

  function refresh(value = position) {
    position = value;
    const edge = stageWidth * value / 100;
    const leftPercent = Math.round(value);
    stage.style.setProperty("--split", `${value}%`);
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
    range.valueAsNumber = Math.round((clientX - bounds.left) / bounds.width * 100);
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

const resultWipe = bindWipe(document.querySelector(".result-wipe"));
const resultBody = document.querySelector(".result-body");
const resultCases = document.querySelector("#result-cases");
const resultName = document.querySelector("#result-name");
const resultToolbar = document.querySelector("#result-toolbar");
const maskKey = document.querySelector("#mask-key");
const resultOptions = document.querySelector("#result-options");
const resultAnnotation = document.querySelector("#result-annotation");
const resultNoteLabel = document.querySelector("#result-note-label");
const resultNote = document.querySelector("#result-note");
const captionComparison = document.querySelector("#caption-comparison");
const captionPair = document.querySelector("#caption-pair");
const resultPrompt = document.querySelector("#result-prompt");
const resultPromptText = document.querySelector("#result-prompt-text");

function showCaptions(example) {
  resultWipe.show({
    file: example.captionPhoto,
    label: "Input panorama",
    alt: `Input panorama for ${example.name.toLowerCase()}`,
  });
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
  resultToolbar.hidden = !example.views;
  resultAnnotation.hidden = !example.views;
  captionComparison.hidden = !example.captions;
  resultOptions.replaceChildren();
  resultPrompt.hidden = !example.look || !example.prompt;
  resultPrompt.open = false;
  resultPromptText.textContent = example.prompt || "";

  if (!example.views) {
    showCaptions(example);
    return;
  }

  const noteLabel = example.look ? "Look for" : example.prompt ? "Prompt" : "";
  resultNoteLabel.hidden = !noteLabel;
  resultNoteLabel.textContent = noteLabel;
  resultNote.textContent = example.look || (example.prompt ? `“${example.prompt}”` : example.description);

  const [firstView] = Object.keys(example.views);
  let view = example.views[firstView];
  const leftControl = Object.keys(view.left).length > 1 ? selectControl("Left layer", view.left) : null;
  const rightControl = Object.keys(view.right).length > 1 ? selectControl("Right layer", view.right) : null;
  if (leftControl && view.initialLeft) leftControl.select.value = view.initialLeft;
  if (rightControl) rightControl.select.value = view.initialRight;

  function updateLayers(split) {
    const left = leftControl?.select.value ?? Object.keys(view.left)[0];
    const right = rightControl?.select.value ?? Object.keys(view.right)[0];
    const prefix = view.prefix || "";
    maskKey.hidden = !view.outline;
    maskKey.dataset.maskKind = example.key.startsWith("outpainting") ? "observed" : "missing";
    resultWipe.show(
      { file: prefix + left, label: view.left[left], alt: `${view.left[left]} for ${example.title.toLowerCase()}` },
      { file: prefix + right, label: view.right[right], alt: `${view.right[right]} for ${example.title.toLowerCase()}` },
      { split, outline: view.outline },
    );
  }

  if (example.views.detail) {
    const views = createElement("div", "segmented view-modes");
    views.setAttribute("role", "group");
    views.setAttribute("aria-label", "Image view");
    for (const [key, label] of [["detail", "Detail"], ["panorama", "Full panorama"]]) {
      const button = createElement("button", "", label);
      button.type = "button";
      button.dataset.view = key;
      button.setAttribute("aria-pressed", String(firstView === key));
      button.addEventListener("click", () => {
        if (example.views[key] === view) return;
        view = example.views[key];
        updateSelection(views, button);
        updateLayers(view.split);
      });
      views.append(button);
    }
    resultOptions.append(views);
  }

  for (const control of [leftControl, rightControl].filter(Boolean)) {
    control.select.addEventListener("change", () => updateLayers());
    resultOptions.append(control.label);
  }

  updateLayers(view.split);
}

function studyCase(task, data) {
  const example = { ...data, title: task.title, thumb: `${data.key}-thumb` };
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

function showCases(task) {
  const examples = additionalCases[task.key].map((data) => studyCase(task, data));
  if (task.thumb) examples.push({ ...task, key: `demo-${task.key}` });
  resultCases.replaceChildren(...examples.map((example, index) => {
    const button = createElement("button", "result-case");
    button.type = "button";
    button.dataset.case = example.key;
    button.setAttribute("aria-pressed", String(index === 0));
    button.setAttribute("aria-controls", "result-name");
    const thumbnail = createImage(resultPath(example.thumb), "");
    thumbnail.loading = "lazy";
    button.append(thumbnail, createElement("span", "", example.name));
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-pressed") === "true") return;
      updateSelection(resultCases, button);
      showResult(example);
    });
    return button;
  }));
  showResult(examples[0]);
}

const categoryButtons = Array.from(document.querySelectorAll("#result-menu [data-group]"));
for (const category of categoryButtons) {
  const taskList = document.getElementById(category.getAttribute("aria-controls"));
  const tasks = results[category.dataset.group];
  let activeTask = tasks[0];
  const buttons = tasks.map((task, index) => {
    const button = createElement("button", "result-task", task.title);
    button.type = "button";
    button.dataset.task = task.key;
    button.setAttribute("aria-pressed", String(index === 0));
    button.setAttribute("aria-controls", "result-name");
    button.addEventListener("click", () => {
      if (button.getAttribute("aria-pressed") === "true") return;
      activeTask = task;
      updateSelection(taskList, button);
      showCases(task);
    });
    return button;
  });
  taskList.append(...buttons);
  category.addEventListener("click", () => {
    if (category.getAttribute("aria-expanded") === "true") return;
    for (const other of categoryButtons) {
      const active = other === category;
      other.setAttribute("aria-expanded", String(active));
      document.getElementById(other.getAttribute("aria-controls")).hidden = !active;
    }
    resultBody.dataset.activeGroup = category.dataset.group;
    showCases(activeTask);
  });
}
showCases(results.photography[0]);

for (const link of document.querySelectorAll("[data-result-task]")) {
  link.addEventListener("click", (event) => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const { activeGroup, resultTask, resultCase } = link.dataset;
    categoryButtons.find((button) => button.dataset.group === activeGroup).click();
    document.querySelector(`[data-task="${resultTask}"]`).click();
    resultCases.querySelector(`[data-case="${resultCase}"]`).click();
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

function updateCurrentSection() {
  navFrame = undefined;
  document.body.toggleAttribute("data-hero-nav", overviewSection.getBoundingClientRect().bottom > 110);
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
  for (const link of sectionLinks) {
    if (link === current) link.setAttribute("aria-current", "location");
    else link.removeAttribute("aria-current");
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


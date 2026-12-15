(() => {
  const hero = document.querySelector(".hero");
  const media = hero.querySelector(".hero-media");
  const canvas = hero.querySelector(".hero-mosaic");
  const context = canvas.getContext("2d", { alpha: false });
  if (!context) return;

  const panorama = hero.querySelector(".hero-panorama");
  const trails = hero.querySelector(".mosaic-trails");
  const trailContext = trails.getContext("2d");
  const hoverLabel = hero.querySelector(".mosaic-hover");
  const sceneCaption = sceneExamples.perception.find(({ id }) => id === "understanding").quote;
  const captionFont = '"DM Sans", Arial, sans-serif';
  const precisePointer = matchMedia("(hover: hover) and (pointer: fine)");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const files = {
    stitched: "stitched",
    normals: "normals",
    depth: "depth",
    instances: "instances",
    lowres: "sr-input-panorama",
    sr: "sr-result-panorama",
    inpainting: "inpainting-result",
    inpaintingInput: "inpainting-input",
    inpaintingMask: "inpainting-outline",
    outpainting: "outpainting-result",
    outpaintingInput: "outpainting-input",
    outpaintingMask: "outpainting-outline",
    addition: "scene-addition",
    erasure: "scene-erasure",
  };
  const images = { rgb: panorama };
  const textures = {};
  const columns = 24;
  const rows = 12;
  const detailColumns = 3;
  const detailRows = 2;
  const srDetails = [
    { column: 1, row: 4, crop: [229, 193, 93, 62] }, // Window frame and lamp.
    { column: 17, row: 7, crop: [863, 262, 96, 64] }, // Book spines.
    { column: 3, row: 8, crop: [333, 369, 120, 80] }, // Hexagonal floor tiles.
  ];
  const routeTime = 5900;
  const flipTime = 1450;
  const tailTime = 730;
  const waveLayers = ["stitched", "depth", "sr", "inpainting", "normals", "outpainting", "instances", "addition", "erasure", "understanding"];
  const taskNames = {
    rgb: "RGB panorama",
    stitched: "Stitching",
    lowres: "Low-resolution input",
    sr: "Super-resolution",
    inpainting: "Inpainting",
    inpaintingInput: "Masked input",
    outpainting: "Outpainting",
    outpaintingInput: "Partial input",
    understanding: "Scene understanding",
    normals: "Surface normals",
    depth: "Depth estimation",
    instances: "Instance segmentation",
    addition: "Object addition",
    erasure: "Object erasure",
  };
  // The 24 × 12 map follows the room: windows, lamp, curved wall, chairs, floor and cabinet.
  const layout = [
    "RRRRRRRR SSSSSSS NNNNNNNNN",
    "RRRRRRRR SSSSSSS NNNNNNNNN",
    "RRRRRRRRR SSSSSS NNNNNNNNN",
    "RRRRRRRRR SSSSSSS NNNNNNNN",
    "RRRRRRRR EE SSSSSSS NNNNNNN",
    "DDRRRRRR EEE SSSSSS NNNNNII",
    "DDDDDDRR EEEE SSSSS IIIIIII",
    "DDDDDDDD EEEEEEE S IIIIIIII",
    "DDDDDDDD EEEEEEEE IIIIIIII",
    "DDDDDDDD EEEEEEEE IIIIIIII",
    "DDDDDDDD EEEEEEEE IIIIIIII",
    "DDDDDDDD EEEEEEEE IIIIIIII",
  ].map((row) => row.replaceAll(" ", ""));
  const taskInputs = { sr: "lowres", inpainting: "inpaintingInput", outpainting: "outpaintingInput" };
  const maskTextures = {
    inpaintingMask: ["inpainting", "inpaintingInput"],
    outpaintingMask: ["outpainting", "outpaintingInput"],
  };
  const highlight = getComputedStyle(hero).getPropertyValue("--accent-light-rgb").trim();
  let visible = true;
  let ready = false;
  let frame = 0;
  let tiles = [];
  let width = 0;
  let height = 0;
  let waveInterval = 0;
  let elapsed = 0;
  let lastFrame = null;
  let hover = null;

  const routeLeft = .75;
  const routeRight = columns - .88;
  const routeTop = 1.75;
  const routeBottom = rows - 1.72;
  const cornerRadius = 2.08;
  const horizontalLength = routeRight - cornerRadius - routeLeft;
  const cornerLength = Math.PI * cornerRadius / 2;
  const verticalLength = routeBottom - routeTop - 2 * cornerRadius;
  const routeLength = 2 * horizontalLength + 2 * cornerLength + verticalLength;

  // Run clockwise along the top, right and bottom edges, rounding the two corners.
  function routePoint(fraction) {
    let distance = fraction * routeLength;
    if (distance < horizontalLength) return { x: routeLeft + distance, y: routeTop };

    distance -= horizontalLength;
    if (distance < cornerLength) {
      const angle = distance / cornerRadius;
      return {
        x: routeRight - cornerRadius + Math.sin(angle) * cornerRadius,
        y: routeTop + cornerRadius * (1 - Math.cos(angle)),
      };
    }

    distance -= cornerLength;
    if (distance < verticalLength) return { x: routeRight, y: routeTop + cornerRadius + distance };

    distance -= verticalLength;
    if (distance < cornerLength) {
      const angle = distance / cornerRadius;
      return {
        x: routeRight - cornerRadius * (1 - Math.cos(angle)),
        y: routeBottom - cornerRadius + Math.sin(angle) * cornerRadius,
      };
    }
    return { x: routeRight - cornerRadius - (distance - cornerLength), y: routeBottom };
  }

  const routeSamples = Array.from({ length: 193 }, (_, index) => routePoint(index / 192));

  function relayFold(x, y) {
    let nearest = 0;
    let distanceSquared = Infinity;
    for (let index = 0; index < routeSamples.length; index++) {
      const point = routeSamples[index];
      const distance = (x + .5 - point.x) ** 2 + (y + .5 - point.y) ** 2;
      if (distance < distanceSquared) {
        nearest = index;
        distanceSquared = distance;
      }
    }
    // Tiles farther from the route follow with a short delay.
    const delay = routeTime * nearest / (routeSamples.length - 1) + 96 * Math.sqrt(distanceSquared);
    const before = routeSamples[Math.max(0, nearest - 1)];
    const after = routeSamples[Math.min(routeSamples.length - 1, nearest + 1)];
    return { delay, vertical: Math.abs(after.y - before.y) > Math.abs(after.x - before.x), direction: after.x < before.x ? -1 : 1 };
  }

  function prismFold(x, y) {
    const across = (x + .5) / columns;
    const down = (y + .5) / rows;
    const panel = Math.floor(across * 3);
    const offset = across * 3 - panel;
    const reversed = panel === 1;
    const acrossPanel = reversed ? 1 - offset : offset;
    const delay = panel * 1270 + 2050 * (.7 * acrossPanel + .3 * down);
    return { delay, vertical: false, direction: reversed ? -1 : 1 };
  }

  function rippleFold(x, y) {
    const dx = x + .5 - columns * .51;
    const dy = y + .5 - rows * .49;
    const distance = Math.hypot(dx * .81, dy);
    return { delay: distance * 486, vertical: Math.abs(dy) > Math.abs(dx), direction: dx < 0 ? -1 : 1 };
  }

  function cascadeFold(x, y) {
    const across = (x + .5) / columns;
    const down = (y + .5) / rows;
    const delay = 2900 * down + 2400 * Math.sin(across * Math.PI / 2) ** 1.5;
    return { delay, vertical: true, direction: 1 };
  }

  function clockFold(x, y, sweep) {
    const dx = x + .5 - columns / 2;
    const dy = y + .5 - rows / 2;
    const angle = (Math.atan2(dx, -dy) + Math.PI * 2) % (Math.PI * 2);
    return { delay: angle / (Math.PI * 2) * sweep, vertical: Math.abs(dx) > Math.abs(dy), direction: dy > 0 ? -1 : 1 };
  }

  function wallFold(x, y, sweep) {
    const rowOffset = .46 * y / (rows - 1);
    const delay = (x + rowOffset) / (columns - 1 + .46) * sweep;
    return { delay, vertical: false, direction: 1 };
  }

  function pageFold(x, y, sweep) {
    const across = 1 - x / (columns - 1);
    const up = 1 - y / (rows - 1);
    const delay = (.82 * across + .18 * up ** 2) * sweep;
    return { delay, vertical: false, direction: -1 };
  }

  function gateFold(x, y, sweep) {
    const dx = (2 * x + 1) / columns - 1;
    const down = y / (rows - 1);
    const delay = (.87 * Math.abs(dx) ** 1.15 + .13 * down) * sweep;
    return { delay, vertical: false, direction: Math.sign(dx) };
  }

  const duetPairs = ["RI", "ND", "SE"];

  function duetFold(x, y, sweep, region) {
    const beat = duetPairs.findIndex((pair) => pair.includes(region));
    const across = x / (columns - 1);
    const down = y / (rows - 1);
    const delay = (beat * .36 + .28 * (.55 * down + .45 * Math.abs(across - .5))) * sweep;
    return { delay, vertical: beat === 1, direction: across < .5 ? -1 : 1 };
  }

  const patterns = {
    clock: { fold: clockFold, sweep: 6100 },
    tiles: { fold: wallFold, sweep: 6400, lighting: .48 },
    page: { fold: pageFold, sweep: 6000, lighting: .57 },
    gate: { fold: gateFold, sweep: 5900, lighting: .76 },
    duet: { fold: duetFold, sweep: 6000, lighting: .88 },
    relay: { fold: relayFold },
    prism: { fold: prismFold },
    ripple: { fold: rippleFold },
    cascade: { fold: cascadeFold },
  };
  const requestedPattern = new URLSearchParams(location.search).get("mosaic");
  const pattern = Object.hasOwn(patterns, requestedPattern) ? requestedPattern : "clock";

  function buildTiles() {
    const { fold, sweep } = patterns[pattern];
    // Each comparison face occupies whole tiles in the existing grid.
    const panels = srDetails.flatMap((detail) => ["lowres", "sr"].map((side, index) => {
      const column = detail.column + index * detailColumns;
      const x = Math.round(column * width / columns);
      const y = Math.round(detail.row * height / rows);
      return {
        detail, side, column, x, y,
        w: Math.round((column + detailColumns) * width / columns) - x,
        h: Math.round((detail.row + detailRows) * height / rows) - y,
      };
    }));
    tiles = layout.flatMap((row, y) => [...row].map((region, x) => {
      const left = Math.round(x * width / columns);
      const top = Math.round(y * height / rows);
      const w = Math.round((x + 1) * width / columns) - left;
      const h = Math.round((y + 1) * height / rows) - top;
      const panel = panels.find(({ column, detail }) => x >= column && x < column + detailColumns &&
        y >= detail.row && y < detail.row + detailRows);
      return {
        x: left, y: top, w, h, row: y, column: x, region, ...fold(x, y, sweep, region),
        panel, face: null, progress: null, lit: false,
      };
    }));
    const delays = tiles.map((tile) => tile.delay);
    const first = Math.min(...delays);
    const last = Math.max(...delays);
    for (const tile of tiles) tile.delay -= first;
    // Start a new wave halfway through the preceding one, including its last flip.
    waveInterval = (last - first + flipTime) / 2;
    // Keep the two sides of each SR comparison in view together as the wave passes.
    const maxOffset = waveInterval - flipTime;
    for (const detail of srDetails) {
      const group = tiles.filter(({ panel }) => panel?.detail === detail);
      const center = group.reduce((sum, tile) => sum + tile.delay, 0) / group.length;
      for (const tile of group) {
        const offset = (center - tile.delay) * .82;
        tile.srDelay = tile.delay + Math.max(-maxOffset, Math.min(maxOffset, offset));
      }
    }
  }

  function waveLayer(index) {
    const count = waveLayers.length;
    return waveLayers[((index % count) + count) % count];
  }

  function paintWaves(time) {
    for (const tile of tiles) {
      let wave = Math.floor((time - tile.delay) / waveInterval);
      if (tile.panel) {
        if (time < wave * waveInterval + delayForWave(tile, wave)) wave--;
        else if (time >= (wave + 1) * waveInterval + delayForWave(tile, wave + 1)) wave++;
      }
      const sinceArrival = time - (tile.panel ? delayForWave(tile, wave) : tile.delay);
      const progress = Math.min(1, (sinceArrival - wave * waveInterval) / flipTime);
      paintTile(tile, waveLayer(wave - 1), waveLayer(wave), progress);
    }
  }

  function delayForWave(tile, wave) {
    return waveLayer(wave) === "sr" || waveLayer(wave - 1) === "sr" ? tile.srDelay : tile.delay;
  }

  function tileImage({ x, y, w, h, panel }, layer) {
    const detailSource = panel && (layer === "sr" || layer === "lowres") &&
      panel.detail[layer === "sr" ? panel.side : layer];
    const source = detailSource || textures[layer] || images[layer] || panorama;
    const scaleX = (source.naturalWidth ?? source.width) / (detailSource ? panel.w : width);
    const scaleY = (source.naturalHeight ?? source.height) / (detailSource ? panel.h : height);
    const sx = (detailSource ? x - panel.x : x) * scaleX;
    const sy = (detailSource ? y - panel.y : y) * scaleY;
    context.drawImage(source, sx, sy, w * scaleX, h * scaleY, x, y, w, h);
  }

  function tileEdges({ x, y, w, h }) {
    const edge = Math.min(1, w * .033);
    context.fillStyle = "#10253881";
    context.fillRect(x, y + h - edge, w, edge);
    context.fillRect(x + w - edge, y, edge, h);
    context.fillStyle = "#e5f6ff32";
    context.fillRect(x, y, w, edge);
    context.fillRect(x, y, edge, h);
  }

  function paintFlip(tile, from, to, progress, vertical, direction, lighting) {
    const { x, y, w, h } = tile;
    const eased = .5 - Math.cos(progress * Math.PI) / 2;
    const angle = eased * Math.PI;
    const face = Math.cos(angle);
    const crest = Math.sin(angle);
    const compression = Math.max(.045, Math.abs(face));
    const visibleLayer = face >= 0 ? from : to;
    const input = taskInputs[to];
    const fromBackground = from === "understanding" ? "rgb" : from;
    const toBackground = to === "understanding" ? "rgb" : to;

    // Keep the panorama registered behind the face. Annotations belong to the turning surface.
    const showingInput = input && eased < .28;
    tileImage(tile, input && !showingInput ? input : fromBackground);
    context.globalAlpha = showingInput ? eased / .28
      : input ? Math.min(1, Math.max(0, (eased - .46) / .47)) : eased;
    tileImage(tile, showingInput ? input : toBackground);
    context.globalAlpha = 1;
    const shadow = crest * lighting;
    context.fillStyle = `rgb(10 19 35 / ${.36 * shadow})`;
    context.fillRect(x, y, w, h);
    tileEdges(tile);

    const centerX = x + w / 2;
    const centerY = y + h / 2;
    const tilt = .24 * face * shadow * direction;
    context.save();
    context.beginPath();
    context.rect(x, y, w, h);
    context.clip();
    context.translate(centerX, centerY);
    if (vertical) context.transform(1, 0, -tilt, compression, 0, 0);
    else context.transform(compression, tilt, 0, 1, 0, 0);
    context.translate(-centerX, -centerY);
    tileImage(tile, visibleLayer);
    if (face > 0 && input) {
      context.globalAlpha = Math.min(1, eased * 4);
      tileImage(tile, input);
      context.globalAlpha = 1;
    }

    const sheen = vertical ? context.createLinearGradient(x, y, x + w * .3, y + h)
      : context.createLinearGradient(x, y, x + w, y + h * .3);
    sheen.addColorStop(0, `rgb(${highlight} / ${.81 * shadow})`);
    sheen.addColorStop(.52, "#eaffff00");
    sheen.addColorStop(1, `rgb(12 30 49 / ${.42 * shadow})`);
    context.fillStyle = sheen;
    context.fillRect(x, y, w, h);
    context.fillStyle = `rgb(${highlight} / ${.92 * shadow})`;
    if (vertical) context.fillRect(x, y, w, Math.min(h, 1.8 / compression));
    else context.fillRect(x, y, Math.min(w, 1.8 / compression), h);
    context.restore();
  }

  function paintHover(tile, layer, amount, turning) {
    const { x, y, w, h } = tile;
    const dx = hover.x - tile.column - .5;
    const dy = hover.y - tile.row - .5;
    if (!turning) {
      context.save();
      context.beginPath();
      context.rect(x + 1, y + 1, w - 2, h - 2);
      context.clip();
      context.translate(x + w / 2, y + h / 2);
      const scale = 1 + .085 * amount;
      context.transform(scale, dx * .052 * amount, dy * .052 * amount, scale, 0, 0);
      context.translate(-x - w / 2, -y - h / 2);
      const input = taskInputs[layer];
      if (input) context.globalAlpha = Math.min(1, amount * 1.36);
      tileImage(tile, tile.panel && layer === "sr" ? layer : input ?? layer);
      context.restore();
    }
    context.fillStyle = `rgb(${highlight} / ${.22 * amount})`;
    context.fillRect(x + 1, y + 1, w - 2, h - 2);
    context.strokeStyle = `rgb(${highlight} / ${.93 * amount})`;
    context.lineWidth = Math.max(.7, Math.min(w, h) * .035);
    context.strokeRect(x + 1, y + 1, w - 2, h - 2);
  }

  function paintTile(tile, from, to, progress) {
    const face = progress < .5 ? from : to;
    const turning = from !== to && progress > 0 && progress < 1 && !motion.matches;
    const distance = hover ? Math.hypot(hover.x - tile.column - .5, hover.y - tile.row - .5) : Infinity;
    const intensity = hover ? Math.max(0, 1 - distance / 2.75) ** 1.55 * hover.amount : 0;
    const flip = turning ? progress : null;
    if (!intensity && !tile.lit && tile.face === face && tile.progress === flip) return;

    if (turning) {
      paintFlip(tile, from, to, progress, tile.vertical, tile.direction, patterns[pattern].lighting ?? 1);
    } else {
      tileImage(tile, face);
      tileEdges(tile);
    }
    if (intensity) paintHover(tile, face, intensity, turning);
    tile.face = face;
    tile.progress = flip;
    tile.lit = intensity > 0;
  }

  function trailPoint(age) {
    const point = routePoint(age / routeTime);
    return { x: point.x * width / columns, y: point.y * height / rows };
  }

  function paintTrails(time) {
    if (!trailContext) return;
    trailContext.clearRect(0, 0, width, height);
    if (pattern !== "relay" || motion.matches) return;

    const scale = Math.min(width / columns, height / rows);
    const oldest = Math.ceil((time - routeTime - tailTime) / waveInterval);
    const newest = Math.floor(time / waveInterval);
    trailContext.lineCap = "round";
    for (let wave = oldest; wave <= newest; wave++) {
      const age = time - wave * waveInterval;
      const start = Math.max(0, age - tailTime);
      const end = Math.min(routeTime, age);
      const first = trailPoint(start);
      const tip = trailPoint(end);
      const fade = Math.min(1, age / 210, (routeTime + tailTime - age) / tailTime);
      const gradient = trailContext.createLinearGradient(first.x, first.y, tip.x, tip.y);
      gradient.addColorStop(0, `rgb(${highlight} / 0)`);
      gradient.addColorStop(.42, `rgb(${highlight} / ${.28 * fade})`);
      gradient.addColorStop(.72, `rgb(${highlight} / ${.46 * fade})`);
      gradient.addColorStop(1, `rgb(${highlight} / 0)`);
      trailContext.beginPath();
      trailContext.moveTo(first.x, first.y);
      for (let time = start; time < end;) {
        time = Math.min(end, time + 36);
        const point = trailPoint(time);
        trailContext.lineTo(point.x, point.y);
      }
      trailContext.strokeStyle = gradient;
      trailContext.lineWidth = Math.max(1, scale * .042);
      trailContext.stroke();
    }
  }

  function buildTextures(compact, pixelRatio) {
    for (const detail of srDetails) {
      for (const [layer, label] of [["lowres", "LR"], ["sr", "SR"]]) {
        const texture = detail[layer] ?? document.createElement("canvas");
        texture.width = Math.max(1, Math.round(width * detailColumns / columns));
        texture.height = Math.max(1, Math.round(height * detailRows / rows));
        const surface = texture.getContext("2d");
        surface.drawImage(images[layer], ...detail.crop, 0, 0, texture.width, texture.height);
        const lowres = layer === "lowres";
        const edge = Math.max(1.15 * pixelRatio, texture.width * .019);
        const inset = Math.max(3 * pixelRatio, texture.width * .06);
        const fontSize = Math.max(9 * pixelRatio, texture.width * .088);
        surface.lineWidth = edge * 3;
        surface.strokeStyle = "#152827";
        surface.strokeRect(edge, edge, texture.width - 2 * edge, texture.height - 2 * edge);
        surface.lineWidth = edge;
        surface.strokeStyle = lowres ? "#f8c482" : "#dffaf0";
        surface.setLineDash(lowres ? [3 * pixelRatio, 2 * pixelRatio] : []);
        surface.strokeRect(edge, edge, texture.width - 2 * edge, texture.height - 2 * edge);
        surface.setLineDash([]);
        surface.textBaseline = "top";
        surface.font = `650 ${fontSize}px "DM Sans", sans-serif`;
        const badgeWidth = surface.measureText(label).width + inset;
        surface.fillStyle = "#12232ded";
        surface.fillRect(edge + 1, edge + 1, badgeWidth, fontSize * 1.3);
        surface.fillStyle = lowres ? "#ffd296" : "#eafdf7";
        surface.fillText(label, edge + 1 + inset / 2, edge + 1 + fontSize * .1);
        detail[layer] = texture;
      }
    }

    for (const [mask, layers] of Object.entries(maskTextures)) {
      const outline = images[mask];
      if (!outline) continue;
      for (const layer of layers) {
        if (textures[layer]) continue;
        const texture = document.createElement("canvas");
        texture.width = outline.naturalWidth;
        texture.height = outline.naturalHeight;
        const surface = texture.getContext("2d");
        surface.drawImage(images[layer], 0, 0, texture.width, texture.height);
        surface.filter = "brightness(1.9)";
        surface.drawImage(outline, 0, 0);
        textures[layer] = texture;
      }
    }

    const texture = textures.understanding ?? document.createElement("canvas");
    texture.width = width;
    texture.height = height;
    const surface = texture.getContext("2d");
    surface.drawImage(panorama, 0, 0, width, height);
    // Put the whole-image caption on the tile faces, along the bottom of the panorama.
    const inset = Math.round(width * (compact ? 1 : 3) / columns);
    const bottom = Math.round(height * (compact ? 12 : 11) / rows);
    const bandWidth = width - 2 * inset;
    const padding = Math.round(Math.max(9 * pixelRatio, .015 * width));
    const fontSize = Math.round(Math.max(14 * pixelRatio, .015 * width));
    const labelSize = Math.round(Math.max(9 * pixelRatio, .008 * width));
    const lineHeight = Math.round(fontSize * 1.24);
    const lines = [];
    const words = `“${sceneCaption}”`.split(" ");
    let line = "";
    const bodyFont = `600 ${fontSize}px ${captionFont}`;
    surface.font = bodyFont;
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word;
      if (line && surface.measureText(candidate).width > bandWidth - padding * 2) {
        lines.push(line);
        line = word;
      } else {
        line = candidate;
      }
    }
    lines.push(line);
    if (!compact && lines.length === 2) {
      const midpoint = surface.measureText(words.join(" ")).width / 2;
      let split = 1;
      while (split < words.length - 1 && surface.measureText(words.slice(0, split).join(" ")).width < midpoint - fontSize) split++;
      lines.splice(0, 2, words.slice(0, split).join(" "), words.slice(split).join(" "));
    }
    const textHeight = labelSize * 1.6 + lines.length * lineHeight;
    const tileHeight = height / rows;
    const captionRows = Math.max(compact ? 4 : 2, Math.ceil((textHeight + 9 * pixelRatio) / tileHeight));
    const top = Math.max(0, Math.round(bottom - captionRows * tileHeight));
    const textTop = Math.round(top + (bottom - top - textHeight) / 2);
    const bodyTop = Math.round(textTop + labelSize * 1.6);
    surface.textBaseline = "top";
    surface.fillStyle = `rgb(${highlight})`;
    surface.font = `600 ${labelSize}px ${captionFont}`;
    surface.fillText("Panorama caption", inset + padding, textTop);
    surface.fillStyle = "#fff";
    surface.font = bodyFont;
    for (const [index, text] of lines.entries()) {
      surface.fillText(text, inset + padding, bodyTop + index * lineHeight);
    }
    textures.understanding = texture;
  }

  function updateOverlays() {
    const showLabel = Boolean(hover?.active);
    hoverLabel.toggleAttribute("data-visible", showLabel);
    if (showLabel) {
      const tile = tiles[Math.floor(hover.y) * columns + Math.floor(hover.x)];
      const layer = tile?.face ?? "rgb";
      const label = layer === "sr" && tile.panel?.side === "lowres"
        ? taskNames.lowres : taskNames[layer];
      if (hoverLabel.textContent !== label) {
        hoverLabel.textContent = label;
      }
    }
  }

  function paint(time) {
    frame = 0;
    if (!ready || !tiles.length) return;
    const running = canPlay();
    if (running && lastFrame !== null) elapsed += time - lastFrame;
    lastFrame = running ? time : null;

    let hoverSettling = false;
    if (hover) {
      const target = Number(hover.active);
      hover.amount += (target - hover.amount) * .28;
      hoverSettling = Math.abs(target - hover.amount) > .012;
      if (!hoverSettling) hover.amount = target;
    }

    // Open on two waves already partway across the panorama.
    const waveTime = elapsed + waveInterval * .42;
    if (motion.matches) {
      const wave = Math.floor(elapsed / waveInterval);
      for (const tile of tiles) {
        const layer = waveLayer(wave - Number(tile.column >= columns / 2));
        paintTile(tile, layer, layer, 0);
      }
    } else {
      paintWaves(waveTime);
    }

    paintTrails(waveTime);
    updateOverlays();
    if (hover && !hover.active && !hoverSettling) hover = null;
    if (running || hoverSettling) queueFrame();
  }

  function queueFrame() {
    if (!frame && ready) frame = requestAnimationFrame(paint);
  }

  function resize() {
    const bounds = media.getBoundingClientRect();
    if (!ready || !bounds.width || !bounds.height) return;
    const scale = Math.min(devicePixelRatio || 1, 1.5, 1800 / bounds.width);
    const newWidth = Math.round(bounds.width * scale);
    const newHeight = Math.round(bounds.height * scale);
    if (width === newWidth && height === newHeight) return;
    width = canvas.width = trails.width = newWidth;
    height = canvas.height = trails.height = newHeight;
    buildTextures(bounds.width <= 820, scale);
    buildTiles();
    queueFrame();
  }

  function canPlay() {
    return ready && visible && !document.hidden && !motion.matches;
  }

  function syncPlayback() {
    if (!canPlay()) lastFrame = null;
    queueFrame();
  }

  function clearHover() {
    if (!hover) return;
    hover.active = false;
    queueFrame();
  }

  hero.addEventListener("pointermove", (event) => {
    if (!ready || motion.matches || !precisePointer.matches || event.pointerType === "touch") return;
    const bounds = media.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    if (x < 0 || x >= 1 || y < 0 || y >= 1 || event.target.closest("a")) {
      clearHover();
      return;
    }
    hover = { x: x * columns, y: y * rows, amount: hover?.amount ?? 0, active: true };
    hoverLabel.style.left = `${x * 100}%`;
    hoverLabel.style.top = `${y * 100}%`;
    hoverLabel.toggleAttribute("data-left", x > .72);
    hoverLabel.toggleAttribute("data-above", y > .78);
    queueFrame();
  }, { passive: true });
  hero.addEventListener("pointerleave", clearHover);
  precisePointer.addEventListener("change", clearHover);

  motion.addEventListener("change", () => {
    if (motion.matches) clearHover();
    syncPlayback();
  });
  document.addEventListener("visibilitychange", syncPlayback);

  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .08;
    if (!visible) clearHover();
    syncPlayback();
  }, { threshold: .08 }).observe(hero);
  new ResizeObserver(resize).observe(media);

  Promise.all([
    panorama.decode(),
    document.fonts.load('600 24px "DM Sans"').catch(() => []),
    ...Object.entries(files).map(([layer, file]) => {
      const image = new Image();
      image.src = resultPath(file);
      return image.decode().then(() => {
        images[layer] = image;
      }).catch(() => {
        if (!Object.hasOwn(maskTextures, layer)) images[layer] = panorama;
      });
    }),
  ]).then(() => {
    ready = true;
    resize();
    hero.setAttribute("data-mosaic-ready", "");
    syncPlayback();
  }, () => {});
})();

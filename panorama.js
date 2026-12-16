const panoramaModes = [["inside", "Inside"], ["sphere", "Sphere"], ["erp", "Flat ERP"]];

function projectionButtons(options, selected, available, change) {
  const group = document.createElement("div");
  group.className = "segmented panorama-modes";
  group.setAttribute("role", "group");
  group.setAttribute("aria-label", "Projection");
  for (const [mode, label] of options) {
    const button = document.createElement("button");
    const spherical = mode === "inside" || mode === "sphere";
    button.type = "button";
    button.textContent = label;
    button.dataset.projectionMode = mode;
    button.disabled = spherical && !available;
    if (button.disabled) button.title = "Open the HTTP preview to use spherical views";
    button.setAttribute("aria-pressed", String(mode === selected));
    button.addEventListener("click", () => {
      updateSelection(group, button);
      change(mode);
    });
    group.append(button);
  }
  return group;
}

function panoramaRenderer(canvas) {
  const gl = canvas.getContext("webgl", { antialias: false, premultipliedAlpha: false });
  if (!gl) return null;

  const vertex = `
    attribute vec2 corner;
    void main() { gl_Position = vec4(corner, 0.0, 1.0); }
  `;
  const fragment = `
    #ifdef GL_FRAGMENT_PRECISION_HIGH
    precision highp float;
    #else
    precision mediump float;
    #endif
    uniform vec2 viewport;
    uniform vec2 angles;
    uniform float zoom;
    uniform bool sphere;
    uniform bool showOutline;
    uniform sampler2D panorama;
    uniform sampler2D outline;
    const float pi = 3.14159265359;

    float gridDistance(float angle, float spacing) {
      return abs(fract(angle / spacing + 0.5) - 0.5) * spacing;
    }

    void main() {
      vec2 plane = (gl_FragCoord.xy * 2.0 - viewport) / viewport.y;
      vec3 direction;
      float light = 1.0;
      if (sphere) {
        vec2 disc = plane / (0.9 * zoom);
        float radius = dot(disc, disc);
        if (radius > 1.0) { gl_FragColor = vec4(0.0); return; }
        direction = vec3(disc, sqrt(1.0 - radius));
        light = 0.74 + 0.26 * direction.z;
      } else {
        direction = normalize(vec3(plane * (0.60 / zoom), 1.0));
      }

      float cy = cos(angles.x), sy = sin(angles.x);
      float cp = cos(angles.y), sp = sin(angles.y);
      float y = direction.y * cp + direction.z * sp;
      float z = direction.z * cp - direction.y * sp;
      float x = direction.x * cy + z * sy;
      z = z * cy - direction.x * sy;
      float longitude = atan(x, z);
      float latitude = asin(clamp(y, -1.0, 1.0));
      vec2 uv = vec2(fract(0.5 + longitude / (2.0 * pi)), 0.5 - latitude / pi);
      vec3 color = texture2D(panorama, uv).rgb;
      if (showOutline) {
        vec4 edge = texture2D(outline, uv);
        color = mix(color, edge.rgb, edge.a);
      }
      color *= light;
      if (sphere) {
        float parallelRadius = length(vec2(x, z));
        float meridian = gridDistance(longitude, pi / 4.0) * parallelRadius;
        float parallel = gridDistance(latitude, pi / 6.0);
        float pixelsFromGrid = min(meridian, parallel) * viewport.y * 0.45 * zoom;
        float poleFade = smoothstep(0.025, 0.16, parallelRadius);
        float edge = (1.0 - smoothstep(0.65, 1.55, pixelsFromGrid)) * poleFade;
        float line = (1.0 - smoothstep(0.22, 0.95, pixelsFromGrid)) * poleFade;
        color = mix(color, vec3(0.12, 0.19, 0.16), edge * 0.16);
        color = mix(color, vec3(0.91, 0.97, 0.94), line * 0.32);
      }
      gl_FragColor = vec4(color, 1.0);
    }
  `;

  const program = gl.createProgram();
  function attach(type, source) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, vertex);
  attach(gl.FRAGMENT_SHADER, fragment);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);

  const buffer = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);

  const locations = Object.fromEntries(
    ["viewport", "angles", "zoom", "sphere", "showOutline"]
      .map((name) => [name, gl.getUniformLocation(program, name)]),
  );
  const textures = ["panorama", "outline"].map((name, unit) => {
    const texture = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array(4));
    gl.uniform1i(gl.getUniformLocation(program, name), unit);
    return texture;
  });

  return {
    release() {
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    },
    upload(images) {
      for (const [unit, image] of images.entries()) {
        if (!image) continue;
        gl.activeTexture(gl.TEXTURE0 + unit);
        gl.bindTexture(gl.TEXTURE_2D, textures[unit]);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
      }
    },
    paint({ yaw, pitch, zoom, mode, outline }) {
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.uniform2f(locations.viewport, canvas.width, canvas.height);
      gl.uniform2f(locations.angles, yaw, pitch);
      gl.uniform1f(locations.zoom, zoom);
      gl.uniform1i(locations.sphere, Number(mode === "sphere"));
      gl.uniform1i(locations.showOutline, Number(outline));
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    },
    kind: "webgl",
  };
}

function canvasPanoramaRenderer(canvas) {
  const context = canvas.getContext("2d");
  if (!context) return null;
  const source = document.createElement("canvas");
  const sampler = source.getContext("2d", { willReadFrequently: true });
  if (!sampler) return null;
  const layers = new WeakMap();
  let images;
  let frame;
  let projection;
  let rayX, rayY, rayZ, light, sampleX, sampleY, shade;

  function texture(image) {
    if (!image) return undefined;
    if (layers.has(image)) return layers.get(image);
    source.width = image.naturalWidth;
    source.height = image.naturalHeight;
    sampler.drawImage(image, 0, 0);
    const pixels = sampler.getImageData(0, 0, source.width, source.height);
    layers.set(image, pixels);
    return pixels;
  }

  function project(width, height, sphere, zoom, yaw, pitch) {
    const geometry = projection && frame?.width === width && frame.height === height && projection.sphere === sphere && projection.zoom === zoom;
    if (geometry && yaw === projection.yaw && pitch === projection.pitch) return;
    const size = width * height;
    if (frame?.width !== width || frame.height !== height) {
      frame = context.createImageData(width, height);
      rayX = new Float32Array(size);
      rayY = new Float32Array(size);
      rayZ = new Float32Array(size);
      light = new Float32Array(size);
      sampleX = new Float32Array(size);
      sampleY = new Float32Array(size);
      shade = new Float32Array(size);
    }
    projection = { sphere, zoom, yaw, pitch };
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const scale = sphere ? 1 / (.45 * height * zoom) : 1.2 / (height * zoom);
    const gridRadius = .45 * height * zoom;
    const gridDistance = (angle, spacing) => Math.abs(angle - Math.round(angle / spacing) * spacing);

    for (let row = 0, index = 0; row < height; row++) {
      const py = (height / 2 - row - .5) * scale;
      for (let column = 0; column < width; column++, index++) {
        if (!geometry) {
          const px = (column + .5 - width / 2) * scale;
          const distance = px * px + py * py;
          if (sphere && distance > 1) {
            light[index] = 0;
            continue;
          }
          const normalization = sphere ? 1 : 1 / Math.sqrt(1 + distance);
          rayX[index] = px * normalization;
          rayY[index] = py * normalization;
          rayZ[index] = sphere ? Math.sqrt(1 - distance) : normalization;
          light[index] = sphere ? .74 + .26 * rayZ[index] : 1;
        }
        if (!light[index]) continue;
        const y = rayY[index] * cp + rayZ[index] * sp;
        const forward = rayZ[index] * cp - rayY[index] * sp;
        const x = rayX[index] * cy + forward * sy;
        const z = forward * cy - rayX[index] * sy;
        const longitude = Math.atan2(x, z);
        const latitude = Math.asin(Math.max(-1, Math.min(1, y)));
        sampleX[index] = .5 + longitude / (2 * Math.PI);
        sampleY[index] = .5 - latitude / Math.PI;
        if (sphere) {
          const parallelRadius = Math.sqrt(Math.max(0, 1 - y * y));
          const meridian = gridDistance(longitude, Math.PI / 4) * parallelRadius;
          const parallel = gridDistance(latitude, Math.PI / 6);
          const distance = Math.min(meridian, parallel) * gridRadius;
          shade[index] = .30 * Math.max(0, 1 - distance) * Math.min(1, parallelRadius / .16);
        }
      }
    }
  }

  function pixelOffset(texture, u, v) {
    const x = Math.min(texture.width - 1, (u * texture.width) | 0);
    const y = Math.min(texture.height - 1, (v * texture.height) | 0);
    return (y * texture.width + x) * 4;
  }

  return {
    kind: "canvas",
    upload(input) {
      images = input.map(texture);
    },
    paint({ yaw, pitch, zoom, mode, outline }) {
      const width = canvas.width, height = canvas.height;
      const sphere = mode === "sphere";
      const [layer, edge] = images;
      project(width, height, sphere, zoom, yaw, pitch);
      for (let row = 0, index = 0; row < height; row++) {
        for (let col = 0; col < width; col++, index++) {
          const dest = index * 4;
          if (!light[index]) {
            frame.data[dest + 3] = 0;
            continue;
          }
          const u = sampleX[index], v = sampleY[index];
          const pixel = pixelOffset(layer, u, v);
          const contour = outline && edge ? pixelOffset(edge, u, v) : 0;
          const alpha = outline && edge ? edge.data[contour + 3] / 255 : 0;
          const grid = sphere ? shade[index] : 0;
          for (let channel = 0; channel < 3; channel++) {
            const rgb = layer.data[pixel + channel];
            const color = (alpha ? rgb + (edge.data[contour + channel] - rgb) * alpha : rgb) * light[index];
            frame.data[dest + channel] = color + (238 - color) * grid;
          }
          frame.data[dest + 3] = 255;
        }
      }
      context.putImageData(frame, 0, 0);
    },
  };
}

function createPanoramaStage(stage, { controlsHost = stage, onSphereSize, onInteraction, onUnavailable, compare = false } = {}) {
  const status = stage.querySelector(".panorama-status");
  function createLayers(createRenderer) {
    const layers = [];
    for (let index = 0; index < (compare ? 2 : 1); index++) {
      const canvas = document.createElement("canvas");
      const renderer = createRenderer(canvas);
      if (!renderer) {
        layers.forEach(({ renderer }) => renderer.release?.());
        return [];
      }
      layers.push({ canvas, renderer });
    }
    return layers;
  }
  let layers = location.protocol === "file:" ? [] : createLayers(panoramaRenderer);
  if (!layers.length && location.protocol !== "file:") layers = createLayers(canvasPanoramaRenderer);
  if (!layers.length) return { available: false, show() {}, setHome() {} };
  let canvas = layers[0].canvas;

  const actions = document.createElement("div");
  actions.className = "panorama-actions";
  actions.hidden = true;
  actions.setAttribute("role", "group");
  actions.setAttribute("aria-label", "Panorama camera controls");
  controlsHost.append(actions);

  let home = { yaw: 0, pitch: 0 };
  let { yaw, pitch } = home;
  let zoom = 1;
  let mode;
  let frame;
  let request = 0;
  let current;
  let lastSelection;
  let sphereSize;
  let lastPaint = 0;
  let drawn;
  const pointers = new Map();
  const imageCache = new Map();
  const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

  function schedulePaint() {
    if (!stage.hasAttribute("data-projection") || frame !== undefined) return;
    frame = requestAnimationFrame(paint);
  }

  function paint(timestamp = performance.now()) {
    cancelAnimationFrame(frame);
    frame = undefined;
    if (!stage.hasAttribute("data-projection") || !stage.clientWidth || !stage.clientHeight) return;
    const software = layers[0].renderer.kind === "canvas";
    if (software && timestamp >= lastPaint && timestamp - lastPaint < 29) {
      schedulePaint();
      return;
    }
    lastPaint = timestamp;
    const scale = software ? Math.min(1, 490 / stage.clientWidth) : Math.min(devicePixelRatio || 1, 1.4, 1600 / stage.clientWidth);
    const width = Math.round(stage.clientWidth * scale);
    const height = Math.round(stage.clientHeight * scale);
    if (drawn && drawn.width === width && drawn.height === height && drawn.mode === mode &&
        drawn.yaw === yaw && drawn.pitch === pitch && drawn.zoom === zoom && drawn.files === current) return;
    setSphereSize(mode === "sphere" ? stage.clientHeight * 0.9 * zoom : undefined);
    for (const [index, layer] of layers.entries()) {
      if (!current[index]) continue;
      if (layer.canvas.width !== width) layer.canvas.width = width;
      if (layer.canvas.height !== height) layer.canvas.height = height;
      layer.renderer.paint({ yaw, pitch, zoom, mode, outline: Boolean(current[2]) });
    }
    drawn = { width, height, mode, yaw, pitch, zoom, files: current };
  }

  function rotate(x, y) {
    yaw = (yaw + x) % (Math.PI * 2);
    pitch = clamp(pitch + y, -1.48, 1.48);
    schedulePaint();
  }

  function setSphereSize(size) {
    if (size === sphereSize) return;
    sphereSize = size;
    onSphereSize?.(size);
  }

  function hideProjection() {
    stage.removeAttribute("data-projection");
    actions.hidden = true;
    setSphereSize(undefined);
  }

  function setStatus(message) {
    if (!status) return;
    status.textContent = message;
    status.hidden = !message;
  }

  function changeZoom(factor) {
    zoom = clamp(zoom * factor, 0.65, mode === "sphere" ? 1.55 : 3);
    schedulePaint();
  }

  function reset() {
    ({ yaw, pitch } = home);
    zoom = 1;
    schedulePaint();
  }

  const controls = [
    ["−", "Zoom out", () => changeZoom(1 / 1.2)],
    ["+", "Zoom in", () => changeZoom(1.2)],
    ["Reset", "Reset camera", reset],
  ];
  for (const [label, description, action] of controls) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = label;
    button.setAttribute("aria-label", description);
    button.addEventListener("click", () => {
      onInteraction?.();
      action();
    });
    actions.append(button);
  }

  function pointerDistance() {
    const [first, second] = pointers.values();
    return Math.hypot(second.x - first.x, second.y - first.y);
  }
  function startDrag(event) {
    if (event.button !== 0 || pointers.size === 2) return;
    onInteraction?.();
    canvas.focus({ preventScroll: true });
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
  }
  function moveDrag(event) {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    const pinching = pointers.size === 2;
    const distance = pinching ? pointerDistance() : 0;
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (pinching) {
      if (distance > 0) changeZoom(pointerDistance() / distance);
      return;
    }
    const sensitivity = 1.7 / (Math.max(stage.clientHeight, 180) * zoom);
    rotate((previous.x - event.clientX) * sensitivity, (event.clientY - previous.y) * sensitivity);
  }
  function zoomWithWheel(event) {
    if (document.activeElement !== canvas) return;
    event.preventDefault();
    onInteraction?.();
    changeZoom(Math.exp(clamp(-event.deltaY * 0.0018, -0.35, 0.35)));
  }
  const keys = {
    ArrowLeft: () => rotate(-0.13, 0), ArrowRight: () => rotate(0.13, 0),
    ArrowUp: () => rotate(0, 0.13), ArrowDown: () => rotate(0, -0.13),
    "+": controls[1][2], "=": controls[1][2], "-": controls[0][2], Home: reset,
  };
  function keyboardCamera(event) {
    if (!Object.hasOwn(keys, event.key)) return;
    event.preventDefault();
    onInteraction?.();
    keys[event.key]();
  }
  function recoverProjection() {
    request++;
    hideProjection();
    const fallback = createLayers(canvasPanoramaRenderer);
    if (!fallback.length) {
      setStatus("Interactive view is unavailable. Showing the flat panorama.");
      onUnavailable?.();
      return;
    }
    layers.forEach(({ canvas, renderer }) => {
      canvas.removeEventListener("webglcontextlost", recoverProjection);
      canvas.remove();
      renderer.release?.();
    });
    layers = fallback;
    canvas = layers[0].canvas;
    current = undefined;
    drawn = undefined;
    lastPaint = 0;
    pointers.clear();
    bindCanvasControls();
    if (lastSelection) show(...lastSelection);
  }

  function bindCanvasControls() {
    for (const { canvas, renderer } of layers) {
      canvas.className = "panorama-canvas";
      if (renderer.kind === "webgl") canvas.addEventListener("webglcontextlost", recoverProjection);
    }
    const overlay = layers[1]?.canvas;
    if (overlay) {
      overlay.classList.add("panorama-canvas-right");
      overlay.setAttribute("aria-hidden", "true");
    }
    stage.prepend(...layers.map(({ canvas }) => canvas));
    stage.dataset.renderer = layers[0].renderer.kind;
    canvas.tabIndex = 0;
    canvas.setAttribute("aria-label", "Interactive panorama. Drag or use arrow keys to look around. Use plus and minus to zoom.");
    canvas.addEventListener("pointerdown", startDrag);
    canvas.addEventListener("pointermove", moveDrag);
    for (const action of ["pointerup", "pointercancel", "lostpointercapture"]) {
      canvas.addEventListener(action, (event) => pointers.delete(event.pointerId));
    }
    canvas.addEventListener("wheel", zoomWithWheel, { passive: false });
    canvas.addEventListener("keydown", keyboardCamera);
  }
  bindCanvasControls();
  new ResizeObserver(schedulePaint).observe(stage);

  function getImage(file) {
    if (!file) return null;
    if (!imageCache.has(file)) {
      const image = new Image();
      image.src = resultPath(file);
      if (imageCache.size >= 12) imageCache.delete(imageCache.keys().next().value);
      const decoded = image.decode().then(() => image).catch((error) => {
        if (imageCache.get(file) === decoded) imageCache.delete(file);
        throw error;
      });
      imageCache.set(file, decoded);
    }
    return imageCache.get(file);
  }

  async function show(projection, left, right, outline) {
    lastSelection = [projection, left, right, outline];
    const id = ++request;
    if (projection !== "inside" && projection !== "sphere") {
      hideProjection();
      setStatus("");
      return;
    }
    const files = [left, right, outline];
    if (mode !== projection) zoom = 1;
    mode = projection;
    if (files.some((file, index) => file !== current?.[index])) {
      hideProjection();
      setStatus("Loading panorama…");
      try {
        const images = await Promise.all(files.map(getImage));
        if (id !== request) return;
        for (const [index, { renderer }] of layers.entries()) {
          if (images[index]) renderer.upload([images[index], images[2]]);
        }
        current = files;
      } catch {
        if (id === request) {
          hideProjection();
          setStatus("Could not load the interactive panorama. Switch views or try the example again.");
          onUnavailable?.();
        }
        return;
      }
    }
    stage.dataset.projection = mode;
    actions.hidden = false;
    setStatus("");
    schedulePaint();
  }

  return {
    available: true,
    rotate,
    show,
    setHome(longitude, latitude = 0) {
      home = { yaw: longitude * Math.PI / 180, pitch: latitude * Math.PI / 180 };
      reset();
    },
  };
}

function mountOpeningPanorama() {
  if (document.documentElement.dataset.panorama !== "overview") return;
  const section = document.querySelector("#opening-panorama");
  const toolbar = document.querySelector("#opening-panorama-controls");
  const stage = document.querySelector("#opening-panorama-stage");
  const caption = document.querySelector("#opening-panorama-caption");
  const fallback = stage.querySelector(".panorama-fallback");
  const sceneCaption = sceneExamples.perception.find(({ quote }) => quote).quote;
  const roomOutputs = Object.values(sceneExamples).flatMap((examples) => (
    examples.filter(({ output }) => output).map(({ name, output, outline }) => ({ name, file: output.file, outline }))
  ));
  const scenes = [
    {
      name: "Living room",
      longitude: -112,
      layers: [
        { name: "Input panorama", file: scenePanorama.file },
        ...roomOutputs,
        { name: "Scene caption", file: scenePanorama.file, quote: sceneCaption },
      ],
    },
    ...[
      ["stitching", "dji-0319-f000178", "Pavilion", -58],
      ["instances", "seg-007952", "City block", 24],
    ].map(([task, key, name, longitude]) => {
      const example = additionalCases[task].find((item) => item.key === key);
      return {
        name,
        longitude,
        layers: Object.entries(example.layers).map(([layer, label]) => ({ name: label, file: `${key}-full-${layer}` })),
      };
    }),
  ];
  const sceneControl = selectControl("Scene", Object.fromEntries(scenes.map(({ name }, index) => [index, name])));
  const layerControl = selectControl("View", {});
  const viewer = createPanoramaStage(stage);
  let mode = viewer.available ? "inside" : "erp";

  function showLayer() {
    const scene = scenes[Number(sceneControl.select.value)];
    const layer = scene.layers[Number(layerControl.select.value)];
    fallback.src = resultPath(layer.file);
    fallback.alt = `${layer.name} for ${scene.name.toLowerCase()}`;
    caption.textContent = layer.quote ? `“${layer.quote}” — Lorikeet` : (
      mode === "erp" ? "Full equirectangular panorama" : "Drag to rotate · Use + and − to zoom"
    );
    viewer.show(mode, layer.file, undefined, layer.outline);
  }

  function showScene() {
    const scene = scenes[Number(sceneControl.select.value)];
    layerControl.select.replaceChildren(...scene.layers.map(({ name }, index) => new Option(name, index)));
    viewer.setHome(scene.longitude, -3);
    showLayer();
  }

  const modes = projectionButtons(panoramaModes, mode, viewer.available, (projection) => {
    mode = projection;
    showLayer();
  });
  layerControl.select.addEventListener("change", showLayer);
  sceneControl.select.addEventListener("change", showScene);
  toolbar.append(sceneControl.label, layerControl.label, modes);
  section.hidden = false;
  const demoLink = document.querySelector(".hero-actions .project-button-primary");
  demoLink.href = "#opening-panorama";
  demoLink.firstChild.nodeValue = "Explore in 360° ";
  showScene();
}

document.addEventListener("DOMContentLoaded", mountOpeningPanorama);

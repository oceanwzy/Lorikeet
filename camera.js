(() => {
  const diagram = document.querySelector(".capture-diagram");
  const canvas = diagram.querySelector(".capture-rays");
  const context = canvas.getContext("2d");
  if (!context) return;

  const compact = matchMedia("(max-width: 680px)");
  const scene = diagram.querySelector(".capture-scene");
  const output = diagram.querySelector(".capture-result");
  const channels = [
    { lens: ".camera-center-top", layer: ".capture-top", color: "#378e87" },
    { lens: ".camera-center-bottom", layer: ".capture-bottom", color: "#b9713e" },
  ].map(({ lens, layer, color }) => ({
    lens: diagram.querySelector(lens),
    view: diagram.querySelector(".capture-view" + layer),
    strip: diagram.querySelector(".capture-strip" + layer),
    color,
  }));

  function draw() {
    const bounds = canvas.getBoundingClientRect();
    if (!bounds.width || !bounds.height) return;

    const pixelRatio = Math.min(devicePixelRatio || 1, 2);
    canvas.width = Math.round(bounds.width * pixelRatio);
    canvas.height = Math.round(bounds.height * pixelRatio);
    context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    context.lineCap = "round";
    context.lineJoin = "round";

    function point(element, x, y) {
      const rect = element.getBoundingClientRect();
      return { x: rect.left + rect.width * x - bounds.left, y: rect.top + rect.height * y - bounds.top };
    }

    function connect(from, to, color, arrow = false, width = 1.15) {
      const bend = (from.x + to.x) / 2;
      context.beginPath();
      context.moveTo(from.x, from.y);
      context.bezierCurveTo(bend, from.y, bend, to.y, to.x, to.y);
      if (arrow) {
        context.moveTo(to.x - 4, to.y - 2.6);
        context.lineTo(to.x, to.y);
        context.lineTo(to.x - 4, to.y + 2.6);
      }
      context.strokeStyle = color;
      context.lineWidth = width;
      context.stroke();
    }

    for (const [index, { lens, view, strip, color }] of channels.entries()) {
      const origin = point(lens, .5, .5);
      const viewInput = point(view, 0, .5);
      if (compact.matches) {
        const sceneEdge = point(scene, 0, 1);
        const leadX = origin.x + index * 7;
        const side = Math.max(1, Math.min(sceneEdge.x, viewInput.x) - 6 - index * 5);
        const below = sceneEdge.y + 6 + index * 6;
        const turn = Math.min(4, (viewInput.x - side) / 2);
        context.beginPath();
        context.moveTo(origin.x, origin.y);
        context.quadraticCurveTo(leadX, origin.y + 5, leadX, origin.y + 11);
        context.lineTo(leadX, below - 5);
        context.quadraticCurveTo(leadX, below, leadX - 5, below);
        context.lineTo(side + turn, below);
        context.quadraticCurveTo(side, below, side, below + turn);
        context.lineTo(side, viewInput.y - turn);
        context.quadraticCurveTo(side, viewInput.y, side + turn, viewInput.y);
        context.lineTo(viewInput.x, viewInput.y);
        context.strokeStyle = color;
        context.lineWidth = .95;
        context.stroke();
        const projectionEdge = point(strip, 1, index ? .27 : .76);
        const panoramaSide = point(output, 1, index ? .55 : .44);
        const mergeX = projectionEdge.x + 6 + index * 5;
        context.beginPath();
        context.moveTo(projectionEdge.x, projectionEdge.y);
        context.quadraticCurveTo(mergeX, projectionEdge.y, mergeX, projectionEdge.y + 7);
        context.lineTo(mergeX, panoramaSide.y - 7);
        context.quadraticCurveTo(mergeX, panoramaSide.y, panoramaSide.x, panoramaSide.y);
        context.stroke();
      } else {
        connect(origin, viewInput, "#172b29a8", false, 2);
        connect(origin, viewInput, index ? "#ffd7b0" : "#b6f5e4");
        const end = point(output, 0, index ? .55 : .44);
        connect(point(strip, 1, index ? .13 : .87), { x: end.x - 2, y: end.y }, color, true);
      }
      const projected = point(strip, 0, .5);
      connect(point(view, 1, .5), { x: projected.x - 2, y: projected.y }, color, true);
    }
  }

  new ResizeObserver(draw).observe(diagram);
})();

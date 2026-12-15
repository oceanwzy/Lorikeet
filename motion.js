(() => {
  const hero = document.querySelector(".hero");
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  const precisePointer = matchMedia("(hover: hover) and (pointer: fine)");

  let targetX = 0;
  let targetY = 0;
  let x = 0;
  let y = 0;
  let frame = 0;
  let lastTime;

  function moveLight(time) {
    const ease = 1 - Math.exp(-(time - (lastTime ?? time - 16)) / 110);
    lastTime = time;
    x += (targetX - x) * ease;
    y += (targetY - y) * ease;
    const settling = Math.abs(targetX - x) + Math.abs(targetY - y) > .03;
    if (!settling) {
      x = targetX;
      y = targetY;
      lastTime = undefined;
    }
    hero.style.setProperty("--pan-x", `${x.toFixed(2)}px`);
    hero.style.setProperty("--pan-y", `${y.toFixed(2)}px`);
    frame = settling ? requestAnimationFrame(moveLight) : 0;
  }

  function queueMovement() {
    if (!frame) frame = requestAnimationFrame(moveLight);
  }

  function resetLight() {
    targetX = 0;
    targetY = 0;
    if (!motion.matches && precisePointer.matches) {
      queueMovement();
      return;
    }
    cancelAnimationFrame(frame);
    x = y = frame = 0;
    lastTime = undefined;
    hero.style.removeProperty("--pan-x");
    hero.style.removeProperty("--pan-y");
  }

  hero.addEventListener("pointermove", (event) => {
    if (motion.matches || !precisePointer.matches || event.pointerType === "touch") return;
    const bounds = hero.getBoundingClientRect();
    targetX = (0.5 - (event.clientX - bounds.left) / bounds.width) * 44;
    targetY = (0.5 - (event.clientY - bounds.top) / bounds.height) * 30;
    queueMovement();
  }, { passive: true });
  hero.addEventListener("pointerleave", resetLight);
  motion.addEventListener("change", resetLight);
  precisePointer.addEventListener("change", resetLight);

  const reveal = new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      if (!motion.matches) {
        target.animate([
          { opacity: .48, transform: "translateY(15px)" },
          { opacity: 1, transform: "translateY(0)" },
        ], { duration: 520, easing: "cubic-bezier(.21,.72,.28,1)" });
      }
      reveal.unobserve(target);
    }
  }, { threshold: .12 });
  document.querySelectorAll("[data-reveal]").forEach((section) => reveal.observe(section));
})();

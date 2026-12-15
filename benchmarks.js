// Scores and evaluation setups from Table 1 of the Lorikeet manuscript.
(() => {
  const benchmarks = [
    {
      name: "Stitching",
      group: "photography",
      protocol: "4,424 test panoramas from rendered and real-world scenes. SSIM (overlap) measures the region shared by the two fisheye views.",
      columns: ["PSNR ↑", "SSIM ↑", "WS-SSIM ↑", "SSIM (overlap) ↑"],
      rows: [
        ["WSSN", "20.48 0.7937 0.7713 0.8046"],
        ["PixelStitch", "22.64 0.7039 0.7025 0.8453"],
        ["Lorikeet", "29.76 0.8894 0.8758 0.8816"],
      ],
    },
    {
      name: "Super-resolution",
      group: "photography",
      protocol: "4,424 test panoramas. OSRLLDM was retrained and OmniSSR was evaluated zero-shot. DF denotes dual-fisheye input.",
      columns: ["WS-PSNR ↑", "WS-SSIM ↑", "FID ↓", "LPIPS ↓", "DISTS ↓"],
      rows: [
        ["OmniSSR", "29.819 0.8870 2.047 0.0776 0.0708"],
        ["OSRLLDM", "29.680 0.8613 4.691 0.0947 0.0830"],
        ["Lorikeet (ERP)", "29.685 0.8638 1.793 0.0361 0.0251"],
        ["Lorikeet (DF)", "27.497 0.8284 2.478 0.0478 0.0299"],
      ],
    },
    {
      name: "Depth",
      group: "perception",
      protocol: "811 held-out PanoInfinigen panoramas. All methods use per-image median scale alignment over 0.1–50 m. Ensembles combine three samples.",
      columns: ["AbsRel ↓", "RMSE ↓", "δ₁ ↑", "δ₂ ↑", "δ₃ ↑"],
      rows: [
        ["PanDA", "0.1066 2.5575 0.8902 0.9624 0.9824"],
        ["VGGT-360", "0.1131 2.5111 0.8925 0.9593 0.9797"],
        ["MTPano", "0.1104 2.5072 0.9032 0.9649 0.9827"],
        ["DAP", "0.1101 2.8836 0.9091 0.9674 0.9843"],
        ["Lorikeet (ERP, single)", "0.1072 2.6950 0.9227 0.9680 0.9842"],
        ["Lorikeet (DF, single)", "0.1164 2.7735 0.9211 0.9666 0.9813"],
        ["Lorikeet (ERP, ensemble)", "0.0967 2.4320 0.9321 0.9736 0.9858"],
        ["Lorikeet (DF, ensemble)", "0.1036 2.5066 0.9294 0.9718 0.9842"],
      ],
    },
    {
      name: "Surface normals",
      group: "perception",
      protocol: "811 held-out PanoInfinigen panoramas. Threshold columns report the fraction of pixels within each angular error threshold.",
      columns: ["Mean error (°) ↓", "<11.25° ↑", "<22.5° ↑", "<30° ↑"],
      rows: [
        ["PanoNormal", "18.038 0.5038 0.7104 0.7954"],
        ["MTPano", "17.465 0.4998 0.7396 0.8197"],
        ["Lorikeet (ERP)", "14.295 0.6418 0.8121 0.8658"],
        ["Lorikeet (DF)", "14.428 0.6370 0.8092 0.8642"],
      ],
    },
    {
      name: "Instances",
      group: "perception",
      protocol: "1,530 street-view panoramas. Scores are averaged over images, except for point-sampled mIoU, which is averaged over instances.",
      columns: ["mIoU (pt) ↑", "mBO ↑", "mBO (seam) ↑", "mBO (wrap) ↑", "mBO (polar) ↑", "P@0.5 ↑", "R@0.5 ↑", "RQ ↑", "SQ ↑", "PQ ↑"],
      rows: [
        ["Mask2Former", "0.461 0.530 0.659 0.706 0.570 0.781 0.592 0.668 0.799 0.538"],
        ["MultiPanoWise", "0.404 0.457 0.569 0.612 0.500 0.284 0.403 0.319 0.732 0.247"],
        ["gen2seg", "0.471 0.533 0.649 0.694 0.572 0.359 0.520 0.422 0.765 0.329"],
        ["Lorikeet (ERP)", "0.468 0.534 0.684 0.742 0.592 0.770 0.569 0.649 0.821 0.540"],
        ["Lorikeet (DF)", "0.464 0.531 0.682 0.740 0.592 0.766 0.566 0.646 0.821 0.537"],
      ],
    },
    {
      name: "Understanding",
      group: "perception",
      protocol: "350 panoramas evaluated across six orientations. C measures caption consistency and R@1 measures retrieval accuracy.",
      columns: ["Consistency (C) ↑", "R@1 (%) ↑"],
      rows: [
        ["Janus-Pro-7B", "0.8344 36.23"],
        ["Qwen3-VL-30B-A3B", "0.8786 49.83"],
        ["Free360", "0.7544 28.86"],
        ["Qwen3.8-27B", "0.8407 41.94"],
        ["Lorikeet", "0.9055 46.17"],
      ],
    },
    {
      name: "Inpainting",
      group: "editing",
      protocol: "3,376 test panoramas from rendered and real-world scenes. The metrics distinguish the full image, missing region, and known region.",
      columns: ["PSNR (full) ↑", "SSIM (full) ↑", "LPIPS (full) ↓", "PSNR (missing) ↑", "SSIM (missing) ↑", "LPIPS (missing) ↓", "PSNR (known) ↑", "SSIM (known) ↑"],
      rows: [
        ["PanoDiffusion", "18.19 0.6075 0.2739 12.87 0.3364 0.4212 23.62 0.6893"],
        ["PAR", "18.80 0.7087 0.1972 12.76 0.3511 0.3603 28.25 0.8142"],
        ["Canvas360", "22.67 0.8148 0.1133 16.79 0.4939 0.2256 31.04 0.9068"],
        ["Lorikeet", "24.19 0.8450 0.0879 18.04 0.5243 0.1828 33.63 0.9364"],
      ],
    },
    {
      name: "Outpainting",
      group: "editing",
      protocol: "3,376 test panoramas from rendered and real-world scenes. The metrics distinguish the full image, missing region, and known region.",
      columns: ["PSNR (full) ↑", "SSIM (full) ↑", "LPIPS (full) ↓", "PSNR (missing) ↑", "SSIM (missing) ↑", "LPIPS (missing) ↓", "PSNR (known) ↑", "SSIM (known) ↑"],
      rows: [
        ["PanoDiffusion", "10.47 0.3399 0.6526 9.60 0.2760 0.6779 18.09 0.5765"],
        ["PAR", "12.36 0.4460 0.5403 11.41 0.3714 0.5653 24.26 0.7136"],
        ["Canvas360", "13.71 0.4869 0.4747 12.73 0.3970 0.4976 28.79 0.8538"],
        ["Lorikeet", "14.34 0.4991 0.4225 13.34 0.4059 0.4427 30.68 0.8877"],
      ],
    },
  ];

  const card = document.querySelector("#benchmark-card");
  const taskPicker = document.querySelector("#benchmark-tasks");
  const protocol = document.querySelector("#benchmark-protocol");
  const table = document.querySelector("#benchmark-table");

  function showBenchmark(benchmark, button) {
    const { name, group, columns, rows } = benchmark;
    const scores = rows.map(([, row]) => row.split(" "));
    const bestScores = columns.map((column, index) => {
      const values = scores.map((row) => Number(row[index]));
      return column.endsWith("↓") ? Math.min(...values) : Math.max(...values);
    });

    updateSelection(taskPicker, button);
    card.dataset.activeGroup = group;
    protocol.textContent = benchmark.protocol;
    table.replaceChildren();
    table.createCaption().textContent = `${name} benchmark results`;
    const headings = table.createTHead().insertRow();
    for (const label of ["Method", ...columns]) {
      const heading = createElement("th", "", label);
      heading.scope = "col";
      headings.append(heading);
    }
    const body = table.createTBody();
    rows.forEach(([method], rowIndex) => {
      const row = body.insertRow();
      row.toggleAttribute("data-lorikeet", method.startsWith("Lorikeet"));
      const heading = createElement("th", "", method);
      heading.scope = "row";
      row.append(heading);
      scores[rowIndex].forEach((score, columnIndex) => {
        const cell = row.insertCell();
        cell.textContent = score;
        cell.toggleAttribute("data-best", Number(score) === bestScores[columnIndex]);
      });
    });
    table.parentElement.scrollLeft = 0;
  }

  const buttons = benchmarks.map((benchmark) => {
    const button = createElement("button", "", benchmark.name);
    button.type = "button";
    button.setAttribute("aria-controls", table.id);
    button.addEventListener("click", () => showBenchmark(benchmark, button));
    return button;
  });
  taskPicker.append(...buttons);
  showBenchmark(benchmarks[0], buttons[0]);
})();

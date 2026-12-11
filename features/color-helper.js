// Color Helper feature module.
// Uses an inline SVG <feColorMatrix> filter applied to <body> so color-blind users
// get Daltonization color correction (or a demo simulation for normal-vision viewers).

(function registerColorHelperFeature(globalScope) {
  const SVG_NS = "http://www.w3.org/2000/svg";
  const SVG_ID = "vaani-color-helper-svg";
  const FILTER_ID = "vaani-color-filter";
  const STYLE_ID = "vaani-color-helper-style";

  const IDENTITY_3X3 = [
    1, 0, 0,
    0, 1, 0,
    0, 0, 1
  ];

  // Standard Vienot (sRGB) simulation matrices: what each color-blindness type sees.
  const SIMULATION_MATRICES = {
    protanopia: [
      0.567, 0.433, 0.000,
      0.558, 0.442, 0.000,
      0.000, 0.242, 0.758
    ],
    deuteranopia: [
      0.625, 0.375, 0.000,
      0.700, 0.300, 0.000,
      0.000, 0.300, 0.700
    ],
    tritanopia: [
      0.950, 0.050, 0.000,
      0.000, 0.433, 0.567,
      0.000, 0.475, 0.525
    ]
  };

  // Error-projection matrices for Daltonization: shifts the lost color difference
  // into the color channels the viewer can distinguish.
  const ERROR_SHIFT_MATRICES = {
    // Lost red error -> shifted into green and blue
    protanopia: [
      0.0, 0.0, 0.0,
      0.7, 1.0, 0.0,
      0.7, 0.0, 1.0
    ],
    // Lost green error -> shifted into red and blue
    deuteranopia: [
      1.0, 0.7, 0.0,
      0.0, 0.0, 0.0,
      0.0, 0.7, 1.0
    ],
    // Lost blue error -> shifted into red and green
    tritanopia: [
      1.0, 0.0, 0.7,
      0.0, 1.0, 0.7,
      0.0, 0.0, 0.0
    ]
  };

  // Multiply two 3x3 row-major matrices.
  function multiply3x3(a, b) {
    const out = new Array(9).fill(0);
    for (let row = 0; row < 3; row += 1) {
      for (let col = 0; col < 3; col += 1) {
        out[row * 3 + col] =
          a[row * 3 + 0] * b[0 * 3 + col] +
          a[row * 3 + 1] * b[1 * 3 + col] +
          a[row * 3 + 2] * b[2 * 3 + col];
      }
    }
    return out;
  }

  // Daltonization matrix: D = I + E * (I - S)
  // Step 1: (I - S) finds the color information lost to color blindness.
  // Step 2: E shifts that lost information into visible channels.
  // Step 3: Adding it back to I makes confusing colors separable while keeping grays neutral.
  function buildCorrectionMatrix(type) {
    const sim = SIMULATION_MATRICES[type];
    const errShift = ERROR_SHIFT_MATRICES[type];
    if (!sim || !errShift) {
      return IDENTITY_3X3;
    }

    const lost = IDENTITY_3X3.map((val, idx) => val - sim[idx]);
    const shifted = multiply3x3(errShift, lost);
    return IDENTITY_3X3.map((val, idx) => val + shifted[idx]);
  }

  // Linearly blend between original colors (Identity) and target matrix using intensity (0..100).
  function blendMatrix(target3x3, intensityPercent) {
    const t = Math.min(1, Math.max(0, Number(intensityPercent) / 100));
    return IDENTITY_3X3.map((idVal, idx) => idVal * (1 - t) + target3x3[idx] * t);
  }

  // Convert a 3x3 matrix into the 20-number string expected by <feColorMatrix type="matrix">.
  function toFeColorMatrixValues(m) {
    const f = (n) => n.toFixed(4);
    return [
      f(m[0]), f(m[1]), f(m[2]), "0", "0",
      f(m[3]), f(m[4]), f(m[5]), "0", "0",
      f(m[6]), f(m[7]), f(m[8]), "0", "0",
      "0",     "0",     "0",     "1", "0"
    ].join(" ");
  }

  // Create the hidden SVG filter and CSS style rule once.
  function ensureFilterElements() {
    const root = document.documentElement;
    if (!root) {
      return null;
    }

    let svg = document.getElementById(SVG_ID);
    let matrixEl = svg ? svg.querySelector("feColorMatrix") : null;

    if (!svg) {
      svg = document.createElementNS(SVG_NS, "svg");
      svg.id = SVG_ID;
      svg.setAttribute("aria-hidden", "true");
      // Keep out of layout without display:none (Chrome skips display:none SVG filters).
      svg.style.cssText =
        "position:fixed;width:0;height:0;left:-9999px;top:-9999px;overflow:hidden;pointer-events:none;visibility:hidden;";

      const defs = document.createElementNS(SVG_NS, "defs");
      const filter = document.createElementNS(SVG_NS, "filter");
      filter.id = FILTER_ID;
      filter.setAttribute("color-interpolation-filters", "sRGB");

      matrixEl = document.createElementNS(SVG_NS, "feColorMatrix");
      matrixEl.setAttribute("type", "matrix");
      matrixEl.setAttribute("values", toFeColorMatrixValues(IDENTITY_3X3));

      filter.appendChild(matrixEl);
      defs.appendChild(filter);
      svg.appendChild(defs);

      // Append to <html> (sibling of <body>) so <body> filter does not re-filter the SVG.
      root.appendChild(svg);
    }

    if (!document.getElementById(STYLE_ID)) {
      const styleEl = document.createElement("style");
      styleEl.id = STYLE_ID;
      // Apply filter to body rather than html so overlays mounted on <html> (like Reading Ruler)
      // keep true fixed positioning and retain their original highlight tint.
      styleEl.textContent = `
        body {
          filter: url("#${FILTER_ID}") !important;
        }
      `;
      (document.head || root).appendChild(styleEl);
    }

    return matrixEl;
  }

  function apply(colorSettings) {
    if (!colorSettings || colorSettings.type === "off") {
      remove();
      return;
    }

    const intensity = Number(colorSettings.intensity ?? 80);
    if (intensity <= 0) {
      remove();
      return;
    }

    const targetMatrix = colorSettings.simulate
      ? SIMULATION_MATRICES[colorSettings.type]
      : buildCorrectionMatrix(colorSettings.type);

    if (!targetMatrix) {
      remove();
      return;
    }

    const matrixEl = ensureFilterElements();
    if (!matrixEl) {
      return;
    }

    const blended = blendMatrix(targetMatrix, intensity);
    matrixEl.setAttribute("values", toFeColorMatrixValues(blended));
  }

  // Remove the SVG filter and CSS rule completely.
  function remove() {
    const existingStyle = document.getElementById(STYLE_ID);
    if (existingStyle) {
      existingStyle.remove();
    }

    const existingSvg = document.getElementById(SVG_ID);
    if (existingSvg) {
      existingSvg.remove();
    }
  }

  globalScope.VaaniFeatures = globalScope.VaaniFeatures || {};
  globalScope.VaaniFeatures.colorHelper = { apply, remove };
})(globalThis);

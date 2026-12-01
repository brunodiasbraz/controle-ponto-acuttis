// Tema de Natal. O servidor só inclui este script quando CHRISTMAS_THEME=true no .env.
(() => {
  const root = document.documentElement;
  root.classList.add("christmas");

  const layer = document.createElement("div");
  layer.className = "xmas-layer";
  layer.setAttribute("aria-hidden", "true");

  // Varal de luzes
  const colors = ["#ff4d5a", "#ffd54a", "#4cd47b", "#4db8ff", "#ff8a3d", "#d77bff"];
  const garland = document.createElement("div");
  garland.className = "xmas-garland";
  const bulbCount = Math.max(12, Math.round(window.innerWidth / 48));
  for (let i = 0; i < bulbCount; i += 1) {
    const bulb = document.createElement("span");
    bulb.className = "xmas-bulb";
    bulb.style.setProperty("--c", colors[i % colors.length]);
    bulb.style.setProperty("--d", `${(i % 4) * 0.4}s`);
    garland.append(bulb);
  }
  layer.append(garland);

  // Bolas penduradas nas laterais
  const ornaments = [
    // Ficam na margem lateral, fora da área do conteúdo.
    { side: "left", pos: "14px", len: "34px", c: "#c8323c" },
    { side: "right", pos: "14px", len: "18px", c: "#1f7a4c" },
  ];
  ornaments.forEach((o, i) => {
    const el = document.createElement("span");
    el.className = "xmas-ornament";
    el.style[o.side] = o.pos;
    el.style.setProperty("--len", o.len);
    el.style.setProperty("--c", o.c);
    el.style.setProperty("--d", `${i * -1.1}s`);
    layer.append(el);
  });

  // Flocos de neve
  const flakes = ["❄", "❅", "❆", "•"];
  const flakeCount = window.innerWidth < 640 ? 18 : 36;
  const rand = (min, max) => min + Math.random() * (max - min);
  for (let i = 0; i < flakeCount; i += 1) {
    const flake = document.createElement("span");
    flake.className = "xmas-flake";
    flake.textContent = flakes[i % flakes.length];
    flake.style.setProperty("--x", `${rand(0, 100)}vw`);
    flake.style.setProperty("--s", `${rand(0.6, 1.4)}rem`);
    flake.style.setProperty("--o", rand(0.45, 0.95).toFixed(2));
    flake.style.setProperty("--t", `${rand(9, 18)}s`);
    flake.style.setProperty("--d", `${rand(-18, 0)}s`);
    flake.style.setProperty("--drift", `${rand(-40, 40)}px`);
    layer.append(flake);
  }

  // Arvorezinha no canto
  layer.insertAdjacentHTML(
    "beforeend",
    `<svg class="xmas-tree" viewBox="0 0 110 150" xmlns="http://www.w3.org/2000/svg">
      <rect x="47" y="122" width="16" height="22" rx="2" fill="#7a4a2a"/>
      <polygon points="55,22 20,72 90,72" fill="#1f7a4c"/>
      <polygon points="55,45 12,100 98,100" fill="#1a6b42"/>
      <polygon points="55,70 4,128 106,128" fill="#155c38"/>
      <path d="M26 66 Q55 80 84 64 M18 94 Q55 110 92 92 M10 122 Q55 138 100 120" stroke="#e8b64c" stroke-width="2" fill="none" opacity=".8"/>
      <circle cx="40" cy="60" r="4" fill="#ff4d5a"/><circle cx="70" cy="66" r="4" fill="#4db8ff"/>
      <circle cx="30" cy="92" r="4" fill="#ffd54a"/><circle cx="62" cy="98" r="4" fill="#ff4d5a"/>
      <circle cx="84" cy="90" r="4" fill="#d77bff"/><circle cx="22" cy="120" r="4" fill="#4db8ff"/>
      <circle cx="50" cy="124" r="4" fill="#ffd54a"/><circle cx="88" cy="118" r="4" fill="#ff4d5a"/>
      <polygon class="xmas-star" points="55,2 59,12 70,12 61,18 64,29 55,22 46,29 49,18 40,12 51,12" fill="#ffd54a"/>
      <rect x="66" y="132" width="20" height="16" rx="2" fill="#c8323c"/><rect x="74" y="132" width="4" height="16" fill="#ffd54a"/>
      <rect x="22" y="136" width="18" height="12" rx="2" fill="#4db8ff"/><rect x="29" y="136" width="4" height="12" fill="#fff"/>
    </svg>`,
  );

  const mount = () => {
    document.body.append(layer);
    // Selo "Boas festas" ao lado do título do painel
    const eyebrow = document.querySelector("#dashboard-app .eyebrow");
    if (eyebrow && !eyebrow.querySelector(".xmas-greeting")) {
      const tag = document.createElement("span");
      tag.className = "xmas-greeting";
      tag.textContent = "BOAS FESTAS";
      eyebrow.append(tag);
    }
  };
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount, { once: true });
})();

// Tema de Natal. O servidor só inclui este script quando CHRISTMAS_THEME=true no .env.
// Dentro disso, cada usuário escolhe (neste navegador) se quer ver o tema:
// pela opção em Configurações › Aparência ou pelo aviso exibido ao abrir o painel.
(() => {
  const root = document.documentElement;
  const prefsKey = "controle-ponto.christmas";
  const readPrefs = () => {
    try {
      const saved = JSON.parse(localStorage.getItem(prefsKey) || "{}");
      return { enabled: saved.enabled !== false, hideNotice: saved.hideNotice === true };
    } catch {
      return { enabled: true, hideNotice: false };
    }
  };
  const savePrefs = (changes) => {
    try {
      localStorage.setItem(prefsKey, JSON.stringify({ ...readPrefs(), ...changes }));
    } catch {}
  };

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

  // Clique na árvore: letreiro "Feliz Natal" iluminado por 5 segundos
  const bulbColors = ["#ff4d5a", "#ffd54a", "#4cd47b", "#4db8ff", "#d77bff"];
  let greeting;
  let greetingTimer;
  const showGreeting = () => {
    greeting?.remove();
    clearTimeout(greetingTimer);
    greeting = document.createElement("div");
    greeting.className = "xmas-hello";
    greeting.setAttribute("role", "status");
    const frame = document.createElement("div");
    frame.className = "xmas-hello-frame";
    // Lâmpadas da moldura (em cima, embaixo e nas laterais)
    const rows = { top: 16, bottom: 16, left: 4, right: 4 };
    Object.entries(rows).forEach(([side, count]) => {
      const strip = document.createElement("div");
      strip.className = `xmas-hello-bulbs xmas-hello-${side}`;
      for (let i = 0; i < count; i += 1) {
        const bulb = document.createElement("span");
        bulb.style.setProperty("--c", bulbColors[i % bulbColors.length]);
        bulb.className = i % 2 ? "odd" : "even";
        strip.append(bulb);
      }
      frame.append(strip);
    });
    // Letras em neon, cada uma piscando em seu ritmo
    const text = document.createElement("div");
    text.className = "xmas-hello-text";
    text.setAttribute("aria-label", "Feliz Natal");
    [..."Feliz Natal"].forEach((char, i) => {
      const letter = document.createElement("span");
      letter.textContent = char === " " ? "\u00a0" : char;
      letter.setAttribute("aria-hidden", "true");
      letter.style.setProperty("--c", bulbColors[i % bulbColors.length]);
      letter.style.setProperty("--d", `${(i * 0.17).toFixed(2)}s`);
      text.append(letter);
    });
    frame.append(text);
    const sub = document.createElement("div");
    sub.className = "xmas-hello-sub";
    sub.textContent = "✦ e um próspero Ano Novo ✦";
    frame.append(sub);
    greeting.append(frame);
    // Estrelinhas saindo do centro
    for (let i = 0; i < 28; i += 1) {
      const spark = document.createElement("span");
      spark.className = "xmas-spark";
      spark.textContent = i % 3 ? "✦" : "✧";
      const angle = (i / 28) * Math.PI * 2;
      const dist = rand(160, 380);
      spark.style.setProperty("--tx", `${Math.cos(angle) * dist}px`);
      spark.style.setProperty("--ty", `${Math.sin(angle) * dist * 0.7}px`);
      spark.style.setProperty("--c", bulbColors[i % bulbColors.length]);
      spark.style.setProperty("--d", `${rand(0, 0.6).toFixed(2)}s`);
      greeting.append(spark);
    }
    document.body.append(greeting);
    greetingTimer = setTimeout(() => greeting?.remove(), 5000);
  };
  const tree = layer.querySelector(".xmas-tree");
  tree.addEventListener("click", showGreeting);

  let toggle;
  const setEnabled = (enabled) => {
    savePrefs({ enabled });
    root.classList.toggle("christmas", enabled);
    if (enabled) document.body.append(layer);
    else {
      layer.remove();
      greeting?.remove();
    }
    if (toggle) toggle.checked = enabled;
  };

  // Opção em Configurações › Aparência
  const mountSetting = () => {
    const panel = document.querySelector("#panel-appearance");
    if (!panel) return;
    panel.insertAdjacentHTML(
      "beforeend",
      `<div class="mb-3">
        <div class="form-check form-switch">
          <input id="christmas-theme-toggle" class="form-check-input" type="checkbox" role="switch" />
          <label for="christmas-theme-toggle" class="form-check-label">Tema de Natal 🎄</label>
        </div>
        <div class="form-text">Luzes, neve e enfeites natalinos. A escolha é salva neste navegador.</div>
      </div>`,
    );
    toggle = panel.querySelector("#christmas-theme-toggle");
    toggle.checked = readPrefs().enabled;
    toggle.addEventListener("change", () => setEnabled(toggle.checked));
  };

  // Aviso ao abrir o painel, com opção de desativar
  const mountNotice = () => {
    const dashboard = document.querySelector("#dashboard-app");
    if (!dashboard) return;
    document.body.insertAdjacentHTML(
      "beforeend",
      `<dialog id="christmas-dialog" class="day-dialog christmas-dialog" aria-labelledby="christmas-dialog-title">
        <form method="dialog" class="p-4 text-center">
          <div class="christmas-dialog-icon" aria-hidden="true">🎄</div>
          <div class="eyebrow">BOAS FESTAS</div>
          <h2 id="christmas-dialog-title" class="h5">O tema de Natal está ativo</h2>
          <p class="text-secondary small mb-3">Se preferir o visual de sempre, você pode desativar agora. Dá para mudar depois em Configurações › Aparência.</p>
          <div class="form-check d-inline-block text-start mb-3">
            <input id="christmas-dialog-hide" class="form-check-input" type="checkbox" />
            <label for="christmas-dialog-hide" class="form-check-label small">Não mostrar este aviso novamente</label>
          </div>
          <div class="d-flex justify-content-center gap-2">
            <button id="christmas-dialog-disable" class="btn btn-outline-secondary" type="button">Desativar tema</button>
            <button id="christmas-dialog-keep" class="btn btn-primary" type="button">Manter tema</button>
          </div>
        </form>
      </dialog>`,
    );
    const dialog = document.querySelector("#christmas-dialog");
    const hide = dialog.querySelector("#christmas-dialog-hide");
    const close = () => {
      if (hide.checked) savePrefs({ hideNotice: true });
      dialog.close();
    };
    dialog.querySelector("#christmas-dialog-keep").addEventListener("click", close);
    dialog.querySelector("#christmas-dialog-disable").addEventListener("click", () => {
      setEnabled(false);
      close();
    });
    dialog.addEventListener("cancel", () => { if (hide.checked) savePrefs({ hideNotice: true }); });

    // Mostra uma vez por abertura da página, quando o painel fica visível.
    let shown = false;
    const maybeShow = () => {
      const prefs = readPrefs();
      if (shown || dashboard.hidden || !prefs.enabled || prefs.hideNotice) return;
      shown = true;
      observer.disconnect();
      dialog.showModal();
    };
    const observer = new MutationObserver(maybeShow);
    observer.observe(dashboard, { attributes: true, attributeFilter: ["hidden"] });
    maybeShow();
  };

  const mount = () => {
    // Selo "Boas festas" ao lado do título do painel (o CSS o esconde com o tema desligado)
    const eyebrow = document.querySelector("#dashboard-app .eyebrow");
    if (eyebrow && !eyebrow.querySelector(".xmas-greeting")) {
      const tag = document.createElement("span");
      tag.className = "xmas-greeting";
      tag.textContent = "BOAS FESTAS";
      eyebrow.append(tag);
    }
    if (readPrefs().enabled) setEnabled(true);
    mountSetting();
    mountNotice();
  };
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount, { once: true });
})();

// Tema de Ano Novo. O servidor só inclui este script quando NEW_YEAR_THEME=true no .env.
// Dentro disso, cada usuário escolhe (neste navegador) se quer ver o tema:
// pela opção em Configurações › Aparência ou pelo aviso exibido ao abrir o painel.
(() => {
  const root = document.documentElement;
  const prefsKey = "controle-ponto.newyear";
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
  const rand = (min, max) => min + Math.random() * (max - min);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

  // Ano celebrado: no segundo semestre é o próximo; no primeiro, o que já começou.
  const celebration = () => {
    const now = new Date();
    const year = now.getFullYear() + (now.getMonth() >= 6 ? 1 : 0);
    const remaining = Math.max(0, Math.ceil((new Date(year, 0, 1) - now) / 1000));
    return { year, remaining };
  };
  const countdownText = (seconds) => {
    const days = Math.floor(seconds / 86400);
    const clock = [Math.floor(seconds / 3600) % 24, Math.floor(seconds / 60) % 60, seconds % 60]
      .map((part) => String(part).padStart(2, "0"))
      .join(":");
    return days ? `${days} ${days === 1 ? "dia" : "dias"} e ${clock}` : clock;
  };

  // ---------- Fogos e confetes (canvas) ----------
  const canvas = document.createElement("canvas");
  canvas.className = "ny-canvas";
  canvas.setAttribute("aria-hidden", "true");
  const ctx = canvas.getContext("2d");
  // No fundo claro, cores mais fechadas; no escuro, tons luminosos.
  const palettes = {
    light: ["#e09a00", "#2f86d6", "#e0447a", "#8a5be0", "#00a596"],
    dark: ["#ffd76a", "#8fc7ff", "#ff7fa5", "#c3a1ff", "#6fe3d2", "#fff3cf"],
  };
  let width = 0;
  let height = 0;
  let frame = 0;
  let lastTime = 0;
  let nextAmbient = 0;
  let showUntil = 0;
  let nextShow = 0;
  let rockets = [];
  let sparks = [];
  let confetti = [];

  const isShow = () => performance.now() < showUntil;
  const isDark = () => isShow() || root.dataset.theme === "dark";
  const palette = () => (isDark() ? palettes.dark : palettes.light);

  const resize = () => {
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  };
  const newConfetti = (y) => ({
    x: rand(0, width),
    y,
    size: rand(4, 8),
    speed: rand(18, 42),
    sway: rand(0, Math.PI * 2),
    spin: rand(1, 3),
    color: Math.floor(rand(0, 5)),
  });
  const launch = (big) => {
    // Fora do espetáculo a maioria sobe pelas laterais, para não cobrir o conteúdo.
    const aside = Math.random() < 0.65;
    const x = big || !aside ? rand(0.06, 0.94) : pick([rand(0.02, 0.16), rand(0.84, 0.98)]);
    const targetY = height * (big ? rand(0.08, 0.5) : rand(0.08, 0.55));
    rockets.push({ x: x * width, y: height + 10, targetY, big, color: pick(palette()) });
  };
  const explode = ({ x, y, big, color }) => {
    const count = big ? 90 : 48;
    const power = big ? rand(190, 330) : rand(110, 190);
    const ring = Math.random() < 0.3;
    const second = pick(palette());
    for (let i = 0; i < count; i += 1) {
      const angle = (i / count) * Math.PI * 2 + rand(-0.05, 0.05);
      const speed = power * (ring ? rand(0.92, 1) : Math.sqrt(rand(0.04, 1)));
      const life = big ? rand(1.1, 2) : rand(0.8, 1.4);
      sparks.push({
        x, y, big, life, age: 0,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        color: i % 3 ? color : second,
      });
    }
  };

  const draw = (time) => {
    frame = requestAnimationFrame(draw);
    const dt = Math.min((time - lastTime) / 1000 || 0, 0.05);
    lastTime = time;
    const show = isShow();
    canvas.classList.toggle("ny-canvas-show", show);
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = isDark() ? "lighter" : "source-over";
    ctx.lineCap = "round";

    if (show && time > nextShow) {
      launch(true);
      nextShow = time + rand(90, 240);
    } else if (!show && time > nextAmbient) {
      launch(false);
      if (width >= 640 && Math.random() < 0.35) launch(false);
      nextAmbient = time + (width < 640 ? rand(1400, 2600) : rand(700, 1600));
    }

    const colors = palette();
    confetti.forEach((piece) => {
      piece.y += piece.speed * dt;
      piece.sway += piece.spin * dt;
      if (piece.y > height + 10) Object.assign(piece, newConfetti(-10));
      ctx.save();
      ctx.translate(piece.x + Math.sin(piece.sway) * 14, piece.y);
      ctx.rotate(piece.sway);
      ctx.scale(1, Math.cos(piece.sway * 1.7));
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = colors[piece.color];
      ctx.fillRect(-piece.size / 2, -piece.size / 4, piece.size, piece.size / 2);
      ctx.restore();
    });

    rockets = rockets.filter((rocket) => {
      const speed = Math.max(140, (rocket.y - rocket.targetY) * 2.4);
      rocket.y -= speed * dt;
      ctx.globalAlpha = rocket.big ? 0.9 : 0.5;
      ctx.strokeStyle = rocket.color;
      ctx.lineWidth = rocket.big ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.moveTo(rocket.x, rocket.y);
      ctx.lineTo(rocket.x, rocket.y + Math.min(28, speed * 0.05));
      ctx.stroke();
      if (rocket.y > rocket.targetY) return true;
      explode(rocket);
      return false;
    });

    const drag = Math.exp(-1.5 * dt);
    sparks = sparks.filter((spark) => {
      spark.age += dt;
      if (spark.age >= spark.life) return false;
      spark.vx *= drag;
      spark.vy = spark.vy * drag + 60 * dt;
      spark.x += spark.vx * dt;
      spark.y += spark.vy * dt;
      ctx.globalAlpha = (1 - spark.age / spark.life) * (spark.big ? 1 : 0.9);
      ctx.strokeStyle = spark.color;
      ctx.lineWidth = spark.big ? 2.4 : 2;
      ctx.beginPath();
      ctx.moveTo(spark.x, spark.y);
      ctx.lineTo(spark.x - spark.vx * 0.07, spark.y - spark.vy * 0.07);
      ctx.stroke();
      return true;
    });
    ctx.globalAlpha = 1;
  };

  const stopCanvas = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    rockets = [];
    sparks = [];
    canvas.classList.remove("ny-canvas-show");
    canvas.remove();
  };
  const startCanvas = () => {
    if (frame || reducedMotion.matches || document.hidden || !root.classList.contains("newyear")) return;
    document.body.append(canvas);
    resize();
    confetti = Array.from({ length: width < 640 ? 14 : 30 }, () => newConfetti(rand(0, height)));
    lastTime = performance.now();
    nextAmbient = lastTime + 400;
    frame = requestAnimationFrame(draw);
  };
  window.addEventListener("resize", () => { if (frame) resize(); });
  document.addEventListener("visibilitychange", () => (document.hidden ? stopCanvas() : startCanvas()));
  reducedMotion.addEventListener("change", () => (reducedMotion.matches ? stopCanvas() : startCanvas()));

  // ---------- Enfeites ----------
  // Globo espelhado: ladrilhos sobre uma esfera, com brilho vindo do alto à esquerda.
  const ballTiles = () => {
    const rows = 11;
    const cols = 11;
    const tiles = [];
    const point = (row, col) => {
      const lat = (row / rows - 0.5) * Math.PI;
      const lon = (col / cols - 0.5) * Math.PI;
      return [50 + 48 * Math.cos(lat) * Math.sin(lon), 50 + 48 * Math.sin(lat)];
    };
    for (let row = 0; row < rows; row += 1) {
      for (let col = 0; col < cols; col += 1) {
        const corners = [point(row, col), point(row, col + 1), point(row + 1, col + 1), point(row + 1, col)];
        const [x, y] = point(row + 0.5, col + 0.5);
        const light = 82 - Math.hypot(x - 34, y - 28) * 0.85 + ((row * 7 + col * 13) % 9) * 3 - 12;
        tiles.push(`<path d="M${corners.map((c) => c.map((v) => v.toFixed(1)).join(" ")).join("L")}Z" fill="hsl(${36 + light / 12} 68% ${Math.max(14, light).toFixed(0)}%)"/>`);
      }
    }
    return tiles.join("");
  };
  // Letras convertidas em curvas a partir da fonte Elsie Swash Caps (SIL Open Font License 1.1).
  const words = {
    feliz: "M6.2 -64.1 6.5 -65.9Q13 -63.5 19.2 -63.5Q25.5 -63.5 32.2 -65.2Q38.9 -67 43.7 -67Q48.5 -67 51.4 -64.4Q54.2 -61.8 54.2 -58.1Q54.2 -54.3 52.1 -52.1Q49.9 -49.9 47.1 -49.9Q44.3 -49.9 42.3 -51.6Q40.3 -53.3 40.3 -56.2Q40.3 -59 41.8 -60.5Q43.3 -62.1 46.2 -62.1Q49.2 -62.1 50.2 -59Q50.5 -58.2 51.3 -58.2Q52.1 -58.2 52.1 -59.1Q52.1 -61.3 49.9 -63.2Q47.6 -65.2 43.5 -65.2Q39.4 -65.2 32.5 -63.5Q25.5 -61.7 19.1 -61.7Q12.6 -61.7 6.2 -64.1ZM12.5 -1.6V-63.4H22.9V-33.7H27.2Q34.4 -33.7 37.1 -36.5Q39.8 -39.2 39.8 -46.5H41.5V-19H39.8Q39.8 -26.4 37.1 -29.2Q34.4 -32.1 27.2 -32.1H22.9V-1.6H31.2V0H5.2V-1.6ZM82.8 -48Q90.3 -48 95.4 -44.8Q100.4 -41.6 100.4 -35.2Q100.4 -25.3 89.1 -23Q83.4 -21.9 74.9 -21.9H70.2V-19Q70.2 -10.9 73.6 -5.9Q76.9 -0.8 83.4 -0.8Q89.8 -0.8 93.5 -4.6Q97.1 -8.4 98.6 -14.4L100.4 -14.2Q98.8 -6.9 94 -2.5Q89.1 2 81.7 2Q71.3 2 65.9 -4.9Q60.5 -11.7 60.5 -23Q60.5 -34.3 66.3 -41.2Q72.1 -48 82.8 -48ZM70.2 -23.7H73.7Q81.8 -23.7 85.1 -25.3Q88.3 -26.9 89.5 -29.2Q90.7 -31.6 90.7 -35.9Q90.7 -40.2 88.6 -43.2Q86.4 -46.3 82 -46.3Q77.6 -46.3 74.9 -43.2Q72.1 -40 71.2 -35.8Q70.2 -31.6 70.2 -26.5ZM123.7 -1.5H130.3V0H108.2V-1.5H114.8V-67.5H107.7V-69H109.8Q117.6 -69 123.7 -70.3ZM153 -1.5H159.6V0H137.5V-1.5H144.1V-44.5H137V-46H139.1Q146.9 -46 153 -47.3ZM144.1 -57Q142.4 -58.6 142.4 -61.1Q142.4 -63.6 144.1 -65.3Q145.7 -67 148.2 -67Q150.7 -67 152.4 -65.3Q154.1 -63.6 154.1 -61.1Q154.1 -58.6 152.4 -57Q150.7 -55.3 148.2 -55.3Q145.7 -55.3 144.1 -57ZM204.7 -46.6 205.1 -45.9 177.4 -1.5H177.5Q189.9 0.4 194.2 0.4Q198.4 0.4 201.7 -1.5Q205 -3.3 205 -7.3Q205 -8.2 204.2 -8.2Q203.3 -8.2 203.2 -7.3Q202.6 -4.7 199.2 -4.7Q197 -4.7 195.7 -6.2Q194.4 -7.8 194.4 -10.1Q194.4 -12.3 196.1 -13.9Q197.7 -15.4 200.4 -15.4Q203 -15.4 204.9 -13.4Q206.9 -11.3 206.9 -8.3Q206.9 -3 203.2 -0.5Q199.4 2 194.6 2Q189.8 2 183.1 0.9Q176.4 -0.1 173 -0.1Q169.6 -0.1 166.8 0.6L166.4 -0.1L194 -44.5Q181.7 -46.4 178.6 -46.4Q175.5 -46.4 172.8 -44.8Q170 -43.1 170 -39.7Q170 -38.8 170.9 -38.8Q171.7 -38.8 171.8 -39.7Q172.4 -42.3 175.8 -42.3Q178 -42.3 179.3 -40.8Q180.6 -39.2 180.6 -37Q180.6 -34.7 178.9 -33.2Q177.3 -31.6 174.7 -31.6Q172 -31.6 170.1 -33.7Q168.1 -35.7 168.1 -38.7Q168.1 -43.4 171.3 -45.7Q174.5 -48 178.9 -48Q183.2 -48 189.2 -47Q195.1 -45.9 198.5 -45.9Q201.9 -45.9 204.7 -46.6Z",
    ano: "M24.1 -48Q36 -48 39.9 -42.7Q43.7 -37.3 43.7 -24V-6.3Q43.7 -2.2 45.5 -2.2Q49.2 -2.2 50.4 -13.7L52.2 -13.5Q50.7 2 42.1 2Q39.6 2 38.2 0.2Q36.9 -1.6 36.5 -3.8Q36.2 -5.9 36.2 -9.1H35.6Q34.3 -3.8 30.3 -0.9Q26.3 2 20.1 2Q13.8 2 9.1 -1.4Q4.4 -4.7 4.4 -11Q4.4 -15.7 7.1 -18.8Q12.7 -25.2 32.5 -25.2Q33.6 -25.2 34.8 -25.2V-30.1Q34.8 -38 32.1 -42Q29.4 -46 22.8 -46Q16.1 -46 13 -43.3Q9.9 -40.6 9.9 -37.7Q9.9 -36.8 10.8 -36.8Q11.6 -36.8 11.7 -37.7Q12.3 -40.3 15.7 -40.3Q17.9 -40.3 19.2 -38.8Q20.5 -37.2 20.5 -35Q20.5 -32.7 18.9 -31.2Q17.2 -29.6 14.6 -29.6Q11.9 -29.6 9.9 -31.7Q8 -33.7 8 -36.7Q8 -42.3 12.7 -45.2Q17.4 -48 24.1 -48ZM34.8 -16.7V-23.4Q33.8 -23.4 31.7 -23.4Q29.5 -23.4 26.6 -23.1Q23.6 -22.8 20.5 -21.6Q14.1 -19.3 14.1 -11.4Q14.1 -6.6 16.4 -3.7Q18.7 -0.8 23.8 -0.8Q28.9 -0.8 31.9 -5.4Q34.8 -10 34.8 -16.7ZM78.6 -1.5V0H56.5V-1.5H63.1V-44.5H56V-46H58.1Q66 -46 72.2 -47.3V-37.3H72.8Q74.5 -42.1 78.5 -45Q82.6 -48 87.6 -48Q96.3 -48 99.5 -42.9Q102.7 -37.7 102.7 -27.5V-1.5H109.3V0H87.2V-1.5H93.8V-26.1Q93.8 -37.4 92.1 -41Q91.3 -42.6 89.7 -43.9Q88 -45.2 84.8 -45.2Q81.6 -45.2 78.8 -42.9Q75.9 -40.6 74.5 -36.6Q72 -29.5 72 -19.6V-1.5ZM154.8 -5Q149 2 138.6 2Q128.2 2 122.4 -5Q116.6 -12 116.6 -23Q116.6 -34 122.4 -41Q128.2 -48 138.6 -48Q149 -48 154.8 -41Q160.6 -34 160.6 -23Q160.6 -12 154.8 -5ZM150.7 -16.3Q150.9 -19.2 150.9 -23Q150.9 -26.8 150.7 -29.7Q150.5 -32.6 149.8 -35.9Q149 -39.2 147.8 -41.4Q146.5 -43.5 144.2 -44.9Q141.8 -46.3 138.6 -46.3Q135.4 -46.3 133.1 -44.9Q130.7 -43.5 129.5 -41.4Q128.2 -39.2 127.5 -35.9Q126.7 -32.6 126.5 -29.7Q126.3 -26.8 126.3 -23Q126.3 -19.2 126.5 -16.3Q126.7 -13.4 127.5 -10.1Q128.2 -6.8 129.5 -4.7Q130.7 -2.5 133.1 -1.1Q135.4 0.3 138.6 0.3Q141.8 0.3 144.2 -1.1Q146.5 -2.5 147.8 -4.7Q149 -6.8 149.8 -10.1Q150.5 -13.4 150.7 -16.3Z",
    novo: "M53.7 -50.7V0.7H52.1Q48.8 0.7 46.8 -1.4Q44.7 -3.5 41.3 -9.4L14.9 -54.8H14.5V-8Q14.5 -3.2 12 -0.6Q9.5 2 5.8 2Q2.2 2 0 -0.2Q-2.2 -2.3 -2.2 -5.1Q-2.2 -7.9 -0.5 -9.9Q1.2 -11.9 4 -11.9Q6.8 -11.9 8.4 -10.4Q10 -8.8 10 -6.6Q10 -3.2 6.9 -2Q6.1 -1.7 6.1 -0.9Q6.1 -0.1 7.6 -0.1Q9 -0.1 10.8 -2Q12.5 -4 12.5 -8V-58.9Q9.8 -63.5 2 -63.5V-65H12.4Q17.2 -65 19.6 -63.4Q22.1 -61.7 24.6 -57.5L51.1 -12H51.7V-50.7Q51.7 -58 49 -60.7Q46.2 -63.4 38.9 -63.4H38.2V-65H66.8V-63.4Q59.5 -63.4 56.6 -60.7Q53.7 -57.9 53.7 -50.7ZM109.7 -5Q103.9 2 93.5 2Q83.1 2 77.3 -5Q71.5 -12 71.5 -23Q71.5 -34 77.3 -41Q83.1 -48 93.5 -48Q103.9 -48 109.7 -41Q115.5 -34 115.5 -23Q115.5 -12 109.7 -5ZM105.6 -16.3Q105.8 -19.2 105.8 -23Q105.8 -26.8 105.6 -29.7Q105.4 -32.6 104.7 -35.9Q103.9 -39.2 102.7 -41.4Q101.4 -43.5 99.1 -44.9Q96.7 -46.3 93.5 -46.3Q90.3 -46.3 88 -44.9Q85.6 -43.5 84.4 -41.4Q83.1 -39.2 82.4 -35.9Q81.6 -32.6 81.4 -29.7Q81.2 -26.8 81.2 -23Q81.2 -19.2 81.4 -16.3Q81.6 -13.4 82.4 -10.1Q83.1 -6.8 84.4 -4.7Q85.6 -2.5 88 -1.1Q90.3 0.3 93.5 0.3Q96.7 0.3 99.1 -1.1Q101.4 -2.5 102.7 -4.7Q103.9 -6.8 104.7 -10.1Q105.4 -13.4 105.6 -16.3ZM164.9 -32Q164.9 -46.2 157 -46.2Q156 -46.2 156 -45.4Q156 -44.6 156.9 -44.4Q159.7 -43.8 159.7 -41.2Q159.6 -38.5 158.2 -37.2Q156.7 -35.9 154.4 -35.9Q152 -35.9 150.4 -37.5Q148.9 -39.1 148.9 -41.7Q148.9 -44.3 151 -46.2Q153.1 -48 156.1 -48Q166.7 -48 166.7 -32.4Q166.7 -24.2 164.1 -16.2Q161.4 -8.3 156.9 -3.2Q152.3 2 147.2 2Q138.7 2 133.8 -9.2Q128.8 -20.4 128.8 -38.9V-44.5H121.7V-46H123.8Q131.7 -46 137.9 -47.3V-41.2Q137.9 -27.1 140.6 -15.7Q142 -9.8 144.6 -6.2Q147.2 -2.5 150.6 -2.5Q153.9 -2.5 157.2 -7Q160.6 -11.4 162.8 -18.4Q164.9 -25.3 164.9 -32ZM214.8 -5Q209 2 198.6 2Q188.2 2 182.4 -5Q176.6 -12 176.6 -23Q176.6 -34 182.4 -41Q188.2 -48 198.6 -48Q209 -48 214.8 -41Q220.6 -34 220.6 -23Q220.6 -12 214.8 -5ZM210.7 -16.3Q210.9 -19.2 210.9 -23Q210.9 -26.8 210.7 -29.7Q210.5 -32.6 209.8 -35.9Q209 -39.2 207.8 -41.4Q206.5 -43.5 204.2 -44.9Q201.8 -46.3 198.6 -46.3Q195.4 -46.3 193.1 -44.9Q190.7 -43.5 189.5 -41.4Q188.2 -39.2 187.5 -35.9Q186.7 -32.6 186.5 -29.7Q186.3 -26.8 186.3 -23Q186.3 -19.2 186.5 -16.3Q186.7 -13.4 187.5 -10.1Q188.2 -6.8 189.5 -4.7Q190.7 -2.5 193.1 -1.1Q195.4 0.3 198.6 0.3Q201.8 0.3 204.2 -1.1Q206.5 -2.5 207.8 -4.7Q209 -6.8 209.8 -10.1Q210.5 -13.4 210.7 -16.3Z",
  };
  const sprite = document.createElement("div");
  sprite.className = "ny-sprite";
  sprite.setAttribute("aria-hidden", "true");
  sprite.innerHTML = `<svg width="0" height="0"><defs>
    <linearGradient id="ny-g-gold" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff0c4"/><stop offset=".45" stop-color="#dfae5b"/><stop offset="1" stop-color="#8a5a1c"/></linearGradient>
    <linearGradient id="ny-g-cone" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#8a5a1c"/><stop offset=".35" stop-color="#ffe6a6"/><stop offset=".6" stop-color="#d79f43"/><stop offset="1" stop-color="#6d4312"/></linearGradient>
    <linearGradient id="ny-g-wine" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#c98a26"/><stop offset=".4" stop-color="#ffe08a"/><stop offset="1" stop-color="#b87718"/></linearGradient>
    <symbol id="ny-ball" viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" fill="#4a2f0c"/><g stroke="#5a3a10" stroke-width=".7">${ballTiles()}</g><path d="M32 14 L34 25 L45 27 L34 29 L32 40 L30 29 L19 27 L30 25Z" fill="#fff"/></symbol>
    <symbol id="ny-flute" viewBox="0 0 70 230">
      <path d="M12 6 C6 70 10 128 35 138 C60 128 64 70 58 6Z" fill="#dcecff" fill-opacity=".16" stroke="#f3e3bd" stroke-width="1.6"/>
      <path d="M11 44 C10 92 15 126 35 133 C55 126 60 92 59 44Z" fill="url(#ny-g-wine)"/><ellipse cx="35" cy="44" rx="24" ry="4" fill="#fff3c9"/>
      <path d="M35 138 V214" stroke="#ecd9ac" stroke-width="4"/><ellipse cx="35" cy="218" rx="25" ry="6" fill="#ecd9ac" fill-opacity=".55" stroke="#f3e3bd"/>
      <path d="M18 16 C15 60 17 95 24 112" stroke="#fff" stroke-opacity=".65" stroke-width="3" fill="none" stroke-linecap="round"/>
      <g fill="#fff"><circle cx="30" cy="110" r="1.8"/><circle cx="38" cy="94" r="1.5"/><circle cx="33" cy="78" r="2"/><circle cx="42" cy="66" r="1.6"/><circle cx="36" cy="55" r="1.8"/><circle cx="46" cy="84" r="1.4"/></g>
    </symbol>
    <symbol id="ny-hat" viewBox="0 0 120 150">
      <path d="M60 14 L106 124 Q60 144 14 124Z" fill="url(#ny-g-cone)"/>
      <g fill="#fff8df">${Array.from({ length: 46 }, (_, i) => { const t = 0.12 + ((i * 37) % 86) / 100; const x = 60 + (((i * 53) % 100) / 50 - 1) * 42 * t; return `<circle cx="${x.toFixed(1)}" cy="${(14 + t * 112).toFixed(1)}" r="${0.7 + (i % 3) * 0.5}" opacity="${0.45 + (i % 4) * 0.15}"/>`; }).join("")}</g>
      <g stroke="url(#ny-g-gold)" stroke-width="3" stroke-linecap="round">${Array.from({ length: 25 }, (_, i) => { const x = 12 + i * 4; const y = 124 + 10 * (1 - ((x - 60) / 48) ** 2); return `<path d="M${x} ${y.toFixed(1)} l${i % 2 ? 3 : -3} ${10 + (i % 3) * 3}"/>`; }).join("")}
      ${Array.from({ length: 12 }, (_, i) => { const r = (i / 12) * Math.PI * 2; return `<path d="M60 14 L${(60 + Math.cos(r) * 13).toFixed(1)} ${(14 + Math.sin(r) * 13).toFixed(1)}"/>`; }).join("")}</g>
    </symbol>
    <symbol id="ny-cork" viewBox="0 0 60 70"><path d="M17 30 L14 62 Q30 70 46 62 L43 30Z" fill="#c99558"/><path d="M8 20 Q8 6 30 6 Q52 6 52 20 Q52 33 30 33 Q8 33 8 20Z" fill="url(#ny-g-gold)"/><path d="M14 30 L20 58 L30 33 L40 58 L46 30 M15 58 H45" fill="none" stroke="#f2d493" stroke-width="2"/></symbol>
    <symbol id="ny-ribbon" viewBox="0 0 300 180">
      <path d="M300 22 C250 0 214 28 226 66 C238 104 186 116 150 104 C100 88 50 112 4 172 L40 178 C70 138 108 122 142 128 C196 146 268 122 252 66 C246 42 270 34 300 50Z" fill="url(#ny-g-cone)"/>
      <path d="M300 28 C256 10 224 32 234 66 M150 110 C104 96 60 120 16 172" stroke="#fff3cf" stroke-opacity=".7" stroke-width="1.6" fill="none"/>
    </symbol>
    <symbol id="ny-lettering" viewBox="0 0 330 224">
      <g fill="none" stroke-linecap="round" stroke-width="2.4">
        <path class="ny-word-feliz" stroke="currentColor" d="M66 14 C40 -2 8 12 10 38 C12 58 38 58 38 40 C38 28 22 28 23 39 M236 69 C262 78 300 66 298 38 C296 18 270 20 272 38 C274 50 288 48 286 39"/>
        <path stroke="url(#ny-g-gold)" d="M56 208 C22 214 4 190 14 168 C22 150 46 156 42 173 C39 184 26 180 29 171 M150 214 C200 226 300 222 312 178 C320 146 282 136 276 160 C272 178 294 182 296 168"/>
      </g>
      <g fill="currentColor" class="ny-word-feliz"><path transform="translate(48 72)" d="${words.feliz}"/></g>
      <g fill="url(#ny-g-gold)"><path transform="translate(86 137)" d="${words.ano}"/><path transform="translate(50 205)" d="${words.novo}"/></g>
    </symbol>
    <symbol id="ny-lettering-line" viewBox="0 0 748 102">
      <g fill="none" stroke-linecap="round" stroke-width="2.4">
        <path stroke="currentColor" d="M66 18 C40 2 8 16 10 42 C12 62 38 62 38 44 C38 32 22 32 23 43"/>
        <path stroke="url(#ny-g-gold)" transform="translate(427 -129)" d="M150 214 C200 226 300 222 312 178 C320 146 282 136 276 160 C272 178 294 182 296 168"/>
      </g>
      <path fill="currentColor" transform="translate(48 76)" d="${words.feliz}"/>
      <g fill="url(#ny-g-gold)"><path transform="translate(283 76)" d="${words.ano}"/><path transform="translate(477 76)" d="${words.novo}"/></g>
    </symbol>
  </defs></svg>`;
  const art = (name, className = "") => `<svg class="ny-art ny-art-${name} ${className}" aria-hidden="true"><use href="#ny-${name}"/></svg>`;
  const scenery = `${art("ball", "ny-ball-a")}${art("ball", "ny-ball-b")}${art("flute")}${art("cork")}${art("hat")}${art("ribbon")}`;

  // Globos nas margens da página, atrás do conteúdo.
  const decor = document.createElement("div");
  decor.className = "ny-decor";
  decor.setAttribute("aria-hidden", "true");
  decor.innerHTML = ["a", "b", "c", "d"].map((id) => `<div class="ny-hang ny-hang-${id}">${art("ball")}</div>`).join("") + art("ribbon", "ny-corner-ribbon");

  const glass = (color) => `
    <path d="M-13 -62 L13 -62 Q14 -22 0 -16 Q-14 -22 -13 -62Z" fill="#dcecf8" fill-opacity=".55" stroke="#9db8cd" stroke-width="1.5"/>
    <path d="M-12.6 -48 L12.6 -48 Q12 -23 0 -18 Q-12 -23 -12.6 -48Z" fill="${color}"/>
    <path d="M0 -16 V14 M-11 15 H11" stroke="#9db8cd" stroke-width="2.5" stroke-linecap="round"/>
    <g fill="#fff"><circle class="ny-bubble" cx="-4" cy="-26" r="1.6"/><circle class="ny-bubble" cx="3" cy="-24" r="1.3"/><circle class="ny-bubble" cx="6" cy="-30" r="1.5"/></g>`;
  const toast = document.createElement("button");
  toast.type = "button";
  toast.className = "ny-toast";
  toast.title = "Clique para brindar";
  toast.setAttribute("aria-label", "Brindar ao Ano Novo");
  toast.innerHTML = `<svg viewBox="0 0 120 120" aria-hidden="true">
    <g transform="translate(36 96) rotate(14)"><g class="ny-glass ny-glass-left">${glass("#f2c14e")}</g></g>
    <g transform="translate(84 96) rotate(-14)"><g class="ny-glass ny-glass-right">${glass("#eab543")}</g></g>
    <path class="ny-clink" d="M60 24 V10 M49 27 L41 16 M71 27 L79 16" stroke="#e0a526" stroke-width="3" stroke-linecap="round"/>
  </svg>`;

  // ---------- Mensagem em tela cheia ----------
  let greeting;
  let greetingTimer;
  const hideGreeting = () => {
    clearTimeout(greetingTimer);
    greeting?.remove();
    greeting = undefined;
    showUntil = 0;
  };
  const updateGreeting = () => {
    const line = greeting?.querySelector(".ny-hello-count");
    if (!line) return;
    const { remaining } = celebration();
    line.textContent = remaining ? `Faltam ${countdownText(remaining)}` : "O ano novo chegou!";
  };
  const showGreeting = () => {
    hideGreeting();
    const { year } = celebration();
    const duration = 7000;
    greeting = document.createElement("div");
    greeting.className = "ny-hello";
    greeting.innerHTML = `
      <p class="visually-hidden" role="status"></p>
      <div class="ny-hello-scene" aria-hidden="true">${scenery}</div>
      <div class="ny-hello-content" aria-hidden="true">
        ${art("lettering")}
        <div class="ny-hello-year">${year}</div>
        <div class="ny-hello-sub">Que seja um ano leve e feliz.</div>
        <div class="ny-hello-count"></div>
      </div>`;
    document.body.append(greeting);
    greeting.querySelector("[role=status]").textContent = `Feliz Ano Novo! Que ${year} seja um ano leve e feliz.`;
    updateGreeting();
    showUntil = performance.now() + duration - 900;
    nextShow = 0;
    greetingTimer = setTimeout(hideGreeting, duration);
  };
  toast.addEventListener("click", showGreeting);
  document.addEventListener("keydown", (event) => { if (event.key === "Escape" && greeting) hideGreeting(); });

  // ---------- Contagem regressiva ----------
  const banner = document.createElement("button");
  banner.type = "button";
  banner.className = "ny-banner";
  banner.title = "Clique para brindar";
  banner.setAttribute("aria-label", "Feliz Ano Novo! Que seja um ano leve e feliz. Clique para brindar.");
  banner.innerHTML = `${scenery}
    <span class="ny-banner-content">
      ${art("lettering-line")}
      <span class="ny-banner-text"><span class="ny-banner-wish">Que seja um ano leve e feliz.</span><span class="ny-banner-count"></span></span>
    </span>`;
  banner.addEventListener("click", showGreeting);
  const bannerCount = banner.querySelector(".ny-banner-count");
  let ticker;
  let lastRemaining = 0;
  const tick = () => {
    const { year, remaining } = celebration();
    bannerCount.textContent = remaining ? `${year} em ${countdownText(remaining)}` : `Feliz ${year}!`;
    updateGreeting();
    // Virada com o painel aberto: comemora sozinho.
    if (lastRemaining && !remaining && !document.hidden) showGreeting();
    lastRemaining = remaining;
  };

  let toggle;
  const applyTheme = (enabled) => {
    root.classList.toggle("newyear", enabled);
    clearInterval(ticker);
    if (enabled) {
      document.body.append(sprite, decor, toast);
      document.querySelector("#dashboard-app")?.prepend(banner);
      lastRemaining = 0;
      tick();
      ticker = setInterval(tick, 1000);
      startCanvas();
    } else {
      hideGreeting();
      stopCanvas();
      sprite.remove();
      decor.remove();
      banner.remove();
      toast.remove();
    }
    if (toggle) toggle.checked = enabled;
  };
  const setEnabled = (enabled) => {
    savePrefs({ enabled });
    applyTheme(enabled);
  };

  // Opção em Configurações › Aparência
  const mountSetting = () => {
    const panel = document.querySelector("#panel-appearance");
    if (!panel) return;
    panel.insertAdjacentHTML(
      "beforeend",
      `<div class="mb-3">
        <div class="form-check form-switch">
          <input id="newyear-theme-toggle" class="form-check-input" type="checkbox" role="switch" />
          <label for="newyear-theme-toggle" class="form-check-label">Tema de Ano Novo 🎆</label>
        </div>
        <div class="form-text">Fogos, confetes e contagem regressiva. A escolha é salva neste navegador.</div>
      </div>`,
    );
    toggle = panel.querySelector("#newyear-theme-toggle");
    toggle.checked = readPrefs().enabled;
    toggle.addEventListener("change", () => setEnabled(toggle.checked));
  };

  // Aviso ao abrir o painel, com opção de desativar
  const mountNotice = () => {
    const dashboard = document.querySelector("#dashboard-app");
    if (!dashboard) return;
    document.body.insertAdjacentHTML(
      "beforeend",
      `<dialog id="newyear-dialog" class="day-dialog newyear-dialog" aria-labelledby="newyear-dialog-title">
        <form method="dialog" class="p-4 text-center">
          <div class="newyear-dialog-icon" aria-hidden="true">🥂</div>
          <h2 id="newyear-dialog-title" class="h5">O tema de Ano Novo está ativo</h2>
          <p class="text-secondary small mb-3">Clique nas taças ou no letreiro para brindar. Se preferir o visual de sempre, desative agora ou depois em Configurações › Aparência.</p>
          <div class="form-check d-inline-block text-start mb-3">
            <input id="newyear-dialog-hide" class="form-check-input" type="checkbox" />
            <label for="newyear-dialog-hide" class="form-check-label small">Não mostrar este aviso novamente</label>
          </div>
          <div class="d-flex justify-content-center gap-2">
            <button id="newyear-dialog-disable" class="btn btn-outline-secondary" type="button">Desativar tema</button>
            <button id="newyear-dialog-keep" class="btn btn-primary" type="button">Manter tema</button>
          </div>
        </form>
      </dialog>`,
    );
    const dialog = document.querySelector("#newyear-dialog");
    const hide = dialog.querySelector("#newyear-dialog-hide");
    dialog.querySelector("#newyear-dialog-keep").addEventListener("click", () => dialog.close());
    dialog.querySelector("#newyear-dialog-disable").addEventListener("click", () => {
      setEnabled(false);
      dialog.close();
    });
    dialog.addEventListener("close", () => { if (hide.checked) savePrefs({ hideNotice: true }); });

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
    mountSetting();
    if (readPrefs().enabled) applyTheme(true);
    mountNotice();
  };
  if (document.body) mount();
  else document.addEventListener("DOMContentLoaded", mount, { once: true });
})();

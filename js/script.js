const canvas = document.getElementById("starfield");
const ctx = canvas.getContext("2d", { alpha: false });

const THEMES = {
  LIGHT: "light",
  DARK: "dark"
};
const DEVICE_MODES = {
  DESKTOP: "desktop",
  MOBILE: "mobile"
};
const THEME_STATE_KEY = "miguel-site-theme";
const SKY_BACKGROUND = "#DFF5FF";
const SPACE_BACKGROUND = "#0A0E17";
const CLOUD_DENSITY = 0.000018;
const MIN_CLOUDS = 14;
const MAX_CLOUDS = 34;
const STAR_DENSITY = 0.00036;
const MIN_STARS = 110;
const MAX_STARS = 640;
const TWINKLE_RATIO = 0.82;
const LARGE_STAR_RATIO = 0.16;
const GIANT_STAR_RATIO = 0.035;
const COLORED_STAR_RATIO = 0.1;
const STAR_ACCENT_COLORS = ["#ffee00", "#fcc2cf", "#ff00ff", "#00e1ff"];
const HOVER_RADIUS_MIN = 86;
const HOVER_RADIUS_MAX = 153;
const TRAIL_LIFETIME = 1000;
const TRAIL_STRENGTH = 0.48;
const TRAIL_SAMPLE_DISTANCE = 10;
const MAX_TRAIL_POINTS = 48;
const SCROLL_PARALLAX_FACTOR = 0.12;
const SCROLL_ANIMATION_PAUSE_DURATION = 150;
const MOBILE_VIEWPORT_RESIZE_TOLERANCE = 2;
const CLOUD_DEPTH_LAYERS = [0.22, 0.38, 0.56, 0.74, 0.92];
const CLOUD_DEPTH_JITTER = 0.045;
const STAR_DEPTH_LAYERS = [0.18, 0.34, 0.58, 0.84, 1];
const STAR_DEPTH_JITTER = 0.035;
const SPACESHIP_BOTTOM_THRESHOLD = 6;
const SPACESHIP_FLIGHT_DURATION = 12000;
const SPACESHIP_BOOST_DURATION = 3400;
const SPACESHIP_BOOST_RATE = 1.85;
const EARTH_STAR_MASK_PADDING = 6;
const SITE_ROOT = new URL("../", document.currentScript?.src || window.location.href);
const assetPath = (path) => new URL(path, SITE_ROOT).href;
const HISTORY_CITY_IMAGES = {
  Badajoz: [
    { file: "alcazaba.png", alt: "Badajoz Alcazaba at sunset" },
    { file: "puerta palma.jpeg", alt: "Puerta de Palmas in Badajoz" },
    { file: "rio.jpeg", alt: "Guadiana river in Badajoz" }
  ],
  Sevilla: [
    { file: "torre del oro.jpeg", alt: "Torre del Oro in Sevilla" },
    { file: "portada.jpeg", alt: "Sevilla street view" },
    { file: "fachada.jpeg", alt: "Historic facade in Sevilla" },
    { file: "catedral.jpeg", alt: "Sevilla cathedral" },
    { file: "edificio.jpeg", alt: "Building in Sevilla" },
    { file: "feria.jpeg", alt: "Feria scene in Sevilla" }
  ],
  Milano: [
    { file: "duomo.jpg", alt: "Duomo di Milano" },
    { file: "duomo_full.jpeg", alt: "Full view of the Duomo di Milano" },
    { file: "duomo_side.jpeg", alt: "Side view of the Duomo di Milano" },
    { file: "galerias_center.jpeg", alt: "Central gallery in Milano" },
    { file: "galerias_corridor.jpeg", alt: "Gallery corridor in Milano" },
    { file: "galerias_front.jpeg", alt: "Front of the Galleria Vittorio Emanuele II in Milano" },
    { file: "galerias_mid.jpeg", alt: "Galleria Vittorio Emanuele II interior in Milano" },
    { file: "galerias_mid_corridor.jpeg", alt: "Mid-corridor view of the Galleria Vittorio Emanuele II" },
    { file: "galerias_out.jpeg", alt: "Outside the Galleria Vittorio Emanuele II in Milano" },
    { file: "galerias_outside.jpeg", alt: "Exterior of the Galleria Vittorio Emanuele II in Milano" },
    { file: "games.jpeg", alt: "Games scene in Milano" },
    { file: "opera.jpeg", alt: "Opera house in Milano" }
  ],
  Lugano: [
    { file: "uni.jpeg", alt: "University building in Lugano" },
    { file: "noche.jpeg", alt: "Lugano at night" },
    { file: "nevado.jpeg", alt: "Snowy Lugano view" },
    { file: "noche 2.jpeg", alt: "Night lights in Lugano" },
    { file: "patos.jpeg", alt: "Ducks by the water in Lugano" },
    { file: "corno.jpeg", alt: "Mountain view near Lugano" },
    { file: "otono.jpeg", alt: "Autumn in Lugano" },
    { file: "grulla.jpeg", alt: "Bird by the water in Lugano" },
    { file: "morcote.jpeg", alt: "Morcote near Lugano" },
    { file: "carretera.jpeg", alt: "Road near Lugano" },
    { file: "parque.jpeg", alt: "Park in Lugano" },
    { file: "rio.jpeg", alt: "Waterfront in Lugano" }
  ]
};
const BACKGROUND_MUSIC_SRC = assetPath("assets/research/misc/sounds/Starbyte Run.mp3");
const BACKGROUND_MUSIC_VOLUME = 0.14;
const BACKGROUND_MUSIC_STATE_KEY = "miguel-site-background-music";
const BACKGROUND_MUSIC_COOKIE_MAX_AGE = 60 * 60 * 24 * 30;
const PAGE_TRANSITION_DURATION = 1400;
const CLOUD_ASSETS = [
  { src: assetPath("assets/research/misc/cloud1.png"), weight: 0.58 },
  { src: assetPath("assets/research/misc/cloud2.png"), weight: 0.24 },
  { src: assetPath("assets/research/misc/cloud3.png"), weight: 0.18 }
];
const THEME_ASSETS = {
  [THEMES.LIGHT]: {
    portal: assetPath("assets/research/misc/sun.png"),
    toggle: assetPath("assets/research/misc/earth.png")
  },
  [THEMES.DARK]: {
    portal: assetPath("assets/research/misc/earth.png"),
    toggle: assetPath("assets/research/misc/sun.png")
  }
};
const sunImage = new Image();
sunImage.src = THEME_ASSETS[THEMES.LIGHT].portal;
const cloudImages = CLOUD_ASSETS.map((asset) => {
  const image = new Image();
  image.src = asset.src;
  return {
    ...asset,
    image
  };
});

let clouds = [];
let stars = [];
let width = 0;
let height = 0;
let dpr = 1;
let mobileStableViewportWidth = 0;
let mobileStableViewportHeight = 0;
let animationFrameId = null;
let currentTheme = THEMES.LIGHT;
let sceneTime = 0;
let lastAnimationTime = null;
let scrollPauseUntil = 0;
let pointer = {
  active: false,
  x: 0,
  y: 0
};
let pointerTrail = [];
let parallax = {
  y: 0
};
const motionPreference = window.matchMedia("(prefers-reduced-motion: reduce)");
let prefersReducedMotion = motionPreference.matches;
const historyPaper = document.querySelector(".paper-history");
const studyCarousel = Boolean(document.querySelector(".paper-study"));
const projectSection = document.getElementById("running-projects");
const isCV = document.body.classList.contains("cv-page");
const supportsStaticBackdrop = Boolean(historyPaper || studyCarousel || projectSection || isCV);
const useStaticBackdrop = () => prefersReducedMotion && supportsStaticBackdrop;
const navTools = document.querySelector(".nav-tools") || document.body;
let spaceshipBoostTimeoutId = null;
let spaceshipFlightComplete = false;
let spaceshipFlightActive = false;
let spaceshipFlightProgress = 0;
let spaceshipFlightLastTime = null;
let musicIsPlaying = false;
let musicPlayer = null;
let musicResumeTime = 0;
let musicResumeApplied = false;

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function randomBetween(min, max) {
  return min + Math.random() * (max - min);
}

function pickCloudDepth() {
  const layer = CLOUD_DEPTH_LAYERS[Math.floor(Math.random() * CLOUD_DEPTH_LAYERS.length)];
  return clamp(layer + randomBetween(-CLOUD_DEPTH_JITTER, CLOUD_DEPTH_JITTER), 0.16, 1);
}

function pickCloudImage() {
  const roll = Math.random();
  let cursor = 0;

  for (const cloud of cloudImages) {
    cursor += cloud.weight;

    if (roll <= cursor) {
      return cloud.image;
    }
  }

  return cloudImages[0].image;
}

function pickStarSize() {
  const roll = Math.random();

  if (roll < GIANT_STAR_RATIO) {
    return "giant";
  }

  if (roll < GIANT_STAR_RATIO + LARGE_STAR_RATIO) {
    return "large";
  }

  return "small";
}

function pickStarDepth() {
  const layer = STAR_DEPTH_LAYERS[Math.floor(Math.random() * STAR_DEPTH_LAYERS.length)];
  return clamp(layer + randomBetween(-STAR_DEPTH_JITTER, STAR_DEPTH_JITTER), 0.16, 1);
}

function pickStarColor() {
  if (Math.random() >= COLORED_STAR_RATIO) {
    return null;
  }

  return STAR_ACCENT_COLORS[Math.floor(Math.random() * STAR_ACCENT_COLORS.length)];
}

function createClouds() {
  const count = clamp(
    Math.round(window.innerWidth * window.innerHeight * CLOUD_DENSITY),
    MIN_CLOUDS,
    MAX_CLOUDS
  );

  clouds = Array.from({ length: count }, () => {
    const depth = pickCloudDepth();
    const cloudWidth = Math.round(randomBetween(180, 430) * (0.62 + depth * 0.58));

    return {
      x: randomBetween(-cloudWidth, width + cloudWidth),
      y: randomBetween(-height * 0.06, height * 0.9),
      depth,
      width: cloudWidth,
      speed: randomBetween(0.002, 0.014) * (0.54 + depth),
      image: pickCloudImage()
    };
  });
}

function createStars() {
  const count = clamp(
    Math.round(window.innerWidth * window.innerHeight * STAR_DENSITY),
    MIN_STARS,
    MAX_STARS
  );

  stars = Array.from({ length: count }, () => {
    const size = pickStarSize();
    const twinkles = Math.random() < TWINKLE_RATIO;
    const isGiant = size === "giant";

    return {
      x: Math.floor(Math.random() * width),
      y: Math.floor(Math.random() * height),
      depth: pickStarDepth(),
      size,
      twinkles,
      color: pickStarColor(),
      baseAlpha: randomBetween(0.46, isGiant ? 0.78 : 0.86),
      phase: randomBetween(0, Math.PI * 2),
      speed: randomBetween(0.0011, 0.003),
      amplitude: twinkles ? randomBetween(0.14, isGiant ? 0.34 : 0.28) : 0
    };
  });
}

function getCanvasViewportSize() {
  const rawWidth = Math.round(window.innerWidth);
  const rawHeight = Math.round(window.innerHeight);

  if (getDeviceMode() !== DEVICE_MODES.MOBILE) {
    mobileStableViewportWidth = 0;
    mobileStableViewportHeight = 0;
    return {
      width: rawWidth,
      height: rawHeight
    };
  }

  const isNewMobileWidth =
    mobileStableViewportWidth === 0 ||
    Math.abs(rawWidth - mobileStableViewportWidth) > MOBILE_VIEWPORT_RESIZE_TOLERANCE;

  if (isNewMobileWidth) {
    mobileStableViewportWidth = rawWidth;
    mobileStableViewportHeight = rawHeight;
  } else {
    mobileStableViewportHeight = Math.max(mobileStableViewportHeight, rawHeight);
  }

  return {
    width: rawWidth,
    height: mobileStableViewportHeight
  };
}

function resizeCanvas() {
  const previousWidth = width;
  const previousHeight = height;
  const viewportSize = getCanvasViewportSize();
  const shouldRebuildScene =
    clouds.length === 0 ||
    stars.length === 0 ||
    Math.abs(viewportSize.width - previousWidth) > MOBILE_VIEWPORT_RESIZE_TOLERANCE ||
    (
      getDeviceMode() !== DEVICE_MODES.MOBILE &&
      Math.abs(viewportSize.height - previousHeight) > MOBILE_VIEWPORT_RESIZE_TOLERANCE
    );

  dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, 2));
  width = viewportSize.width;
  height = viewportSize.height;

  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  canvas.style.width = `${width}px`;
  canvas.style.height = `${height}px`;

  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;

  if (shouldRebuildScene) {
    createClouds();
    createStars();
  }
}

function wrapPosition(value, max) {
  return ((value % max) + max) % max;
}

function getStarAlpha(star, time) {
  if (!star.twinkles) {
    return star.baseAlpha;
  }

  const primaryPulse = Math.sin(time * star.speed + star.phase);
  const secondaryPulse = Math.sin(time * star.speed * 0.37 + star.phase * 1.9);
  const twinkle = primaryPulse * star.amplitude + secondaryPulse * star.amplitude * 0.28;

  return clamp(star.baseAlpha + twinkle, 0.18, 1);
}

function getRenderedStar(star) {
  return {
    ...star,
    y: wrapPosition(star.y + parallax.y * star.depth, height)
  };
}

function getPointInfluence(star, point, radius) {
  const dx = star.x - point.x;
  const dy = star.y - point.y;
  if (Math.abs(dx) >= radius || Math.abs(dy) >= radius) return 0;
  const distance = Math.hypot(dx, dy);

  if (distance >= radius) {
    return 0;
  }

  const proximity = 1 - distance / radius;
  return proximity * proximity * (3 - 2 * proximity);
}

function getHoverInfluence(star, time) {
  const radius = clamp(Math.min(width, height) * 0.16, HOVER_RADIUS_MIN, HOVER_RADIUS_MAX);
  // Keep the nearest stars lit when the cursor stops, then fade the trail.
  let influence = projectSection && pointer.active ? getPointInfluence(star, pointer, radius) : 0;

  for (const point of pointerTrail) {
    const age = time - point.time;

    if (age >= TRAIL_LIFETIME) {
      continue;
    }

    const fade = 1 - age / TRAIL_LIFETIME;
    const trailInfluence = getPointInfluence(star, point, radius) * fade * TRAIL_STRENGTH;
    influence = Math.max(influence, trailInfluence);
  }

  return influence;
}

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  const number = Number.parseInt(value, 16);

  return {
    r: (number >> 16) & 255,
    g: (number >> 8) & 255,
    b: number & 255
  };
}

function rgbaFromHex(hex, alpha) {
  const { r, g, b } = hexToRgb(hex);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

function drawSkyBackground() {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, "#bfeeff");
  gradient.addColorStop(0.5, "#e9f9ff");
  gradient.addColorStop(1, "#ffffff");

  ctx.globalAlpha = 1;
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, width, height);
}

function drawCloud(cloud, time) {
  const renderedWidth = cloud.width;
  const renderedHeight = renderedWidth * (369 / 677);
  const drift = time * cloud.speed;
  const x = wrapPosition(cloud.x + drift, width + renderedWidth * 2) - renderedWidth;
  const rawY = cloud.y + Math.sin(time * 0.00012 + cloud.depth * 8) * (6 + cloud.depth * 8);
  const y = wrapPosition(rawY + renderedHeight, height + renderedHeight * 2) - renderedHeight;

  ctx.globalAlpha = 1;

  if (cloud.image.complete && cloud.image.naturalWidth > 0) {
    ctx.drawImage(cloud.image, x, y, renderedWidth, renderedHeight);
  } else {
    ctx.fillStyle = "rgba(255, 255, 255, 0.62)";
    ctx.beginPath();
    ctx.ellipse(
      x + renderedWidth * 0.5,
      y + renderedHeight * 0.55,
      renderedWidth * 0.42,
      renderedHeight * 0.26,
      0,
      0,
      Math.PI * 2
    );
    ctx.fill();
  }

  ctx.globalAlpha = 1;
}

function drawCanvasSun() {
  if (!earthPortal || !sunImage.complete || sunImage.naturalWidth === 0) {
    return;
  }

  const rect = earthPortal.getBoundingClientRect();

  if (
    rect.right < 0 ||
    rect.bottom < 0 ||
    rect.left > width ||
    rect.top > height
  ) {
    return;
  }

  const focus = Number.parseFloat(
    earthPortal.style.getPropertyValue("--portal-focus")
  ) || 0;

  ctx.globalAlpha = 0.32 + focus * 0.38;
  ctx.filter = `brightness(${1 + focus * 0.3}) drop-shadow(0 0 ${10 + focus * 16}px rgba(255, 184, 64, 0.36))`;
  ctx.drawImage(sunImage, rect.left, rect.top, rect.width, rect.height);
  ctx.filter = "none";
  ctx.globalAlpha = 1;
}

function drawStarGlow(star, alpha, influence) {
  if (influence <= 0) {
    return;
  }

  const glowRadius = 7 + influence * 22;
  const gradient = ctx.createRadialGradient(star.x, star.y, 0, star.x, star.y, glowRadius);

  if (star.color) {
    gradient.addColorStop(0, rgbaFromHex(star.color, 0.34 * alpha * influence));
    gradient.addColorStop(0.34, rgbaFromHex(star.color, 0.16 * alpha * influence));
    gradient.addColorStop(1, rgbaFromHex(star.color, 0));
  } else {
    gradient.addColorStop(0, `rgba(234, 246, 255, ${0.34 * alpha * influence})`);
    gradient.addColorStop(0.34, `rgba(143, 199, 255, ${0.16 * alpha * influence})`);
    gradient.addColorStop(1, "rgba(143, 199, 255, 0)");
  }

  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(star.x, star.y, glowRadius, 0, Math.PI * 2);
  ctx.fill();
}

function drawPixel(x, y, color, alpha, size = 1) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.fillRect(x - size / 2, y - size / 2, size, size);
}

function drawStar(star, time) {
  const renderedStar = getRenderedStar(star);
  const influence = getHoverInfluence(renderedStar, time);
  const alpha = clamp(getStarAlpha(star, time) + influence * 0.74, 0.18, 1);
  const x = Math.round(renderedStar.x);
  const y = Math.round(renderedStar.y);
  const coreColor = renderedStar.color || "#f7fbff";
  const armColor = renderedStar.color || "#d9ecff";
  const size = renderedStar.size === "giant" ? 2 + influence * 2.4 : 1 + influence * 1.8;
  const near = renderedStar.size === "small" ? 1 : 2;
  const far = renderedStar.size === "giant" ? 5 : 3;

  drawStarGlow(renderedStar, alpha, influence);
  drawPixel(x, y, coreColor, alpha, size);
  drawPixel(x - near, y, armColor, alpha * 0.82, size);
  drawPixel(x + near, y, armColor, alpha * 0.82, size);
  drawPixel(x, y - near, armColor, alpha * 0.82, size);
  drawPixel(x, y + near, armColor, alpha * 0.82, size);

  if (renderedStar.size !== "small") {
    drawPixel(x - far, y, "#8fc7ff", alpha * 0.46, 1);
    drawPixel(x + far, y, "#8fc7ff", alpha * 0.46, 1);
    drawPixel(x, y - far, "#8fc7ff", alpha * 0.46, 1);
    drawPixel(x, y + far, "#8fc7ff", alpha * 0.46, 1);
  }

  ctx.globalAlpha = 1;
}

function drawSpaceBackground() {
  ctx.globalAlpha = 1;
  ctx.fillStyle = SPACE_BACKGROUND;
  ctx.fillRect(0, 0, width, height);
}

function updateCanvasParallax() {
  // Follow the browser's scroll momentum directly, without a catch-up animation.
  parallax.y = getDeviceMode() === DEVICE_MODES.MOBILE
    ? 0
    : -window.scrollY * SCROLL_PARALLAX_FACTOR;
}

function maskPortalStars() {
  if (!earthPortal) {
    return;
  }

  const rect = earthPortal.getBoundingClientRect();

  if (
    rect.right < 0 ||
    rect.bottom < 0 ||
    rect.left > width ||
    rect.top > height
  ) {
    return;
  }

  ctx.globalAlpha = 1;
  ctx.fillStyle = SPACE_BACKGROUND;
  ctx.beginPath();
  ctx.ellipse(
    rect.left + rect.width / 2,
    rect.top + rect.height / 2,
    rect.width / 2 + EARTH_STAR_MASK_PADDING,
    rect.height / 2 + EARTH_STAR_MASK_PADDING,
    0,
    0,
    Math.PI * 2
  );
  ctx.fill();
}

function renderLightScene(time) {
  drawSkyBackground();
  drawCanvasSun();

  for (const cloud of clouds) {
    drawCloud(cloud, time);
  }
}

function renderDarkScene(time) {
  drawSpaceBackground();
  pointerTrail = pointerTrail.filter((point) => time - point.time < TRAIL_LIFETIME);

  for (const star of stars) {
    drawStar(star, time);
  }

  maskPortalStars();
}

function renderScene(time) {
  if (currentTheme === THEMES.DARK) {
    updateCanvasParallax();
    renderDarkScene(time);
    return;
  }

  renderLightScene(time);
}

function animate(time) {
  // Keep the subtle sky at 20 fps behind the ICLR card. The card's tilt,
  // reflection and carousel still run at the display's refresh rate.
  if (historyPaper?.hasAttribute("aria-current") && lastAnimationTime !== null && time - lastAnimationTime < 1000 / 20 - 1) {
    animationFrameId = requestAnimationFrame(animate);
    return;
  }
  // Idle skies need fewer repaints than a scroll, pointer trail or flight.
  if (projectSection && !spaceshipFlightActive && !pointerTrail.length &&
      time >= scrollPauseUntil && lastAnimationTime !== null && time - lastAnimationTime < 1000 / 30 - 1) {
    animationFrameId = requestAnimationFrame(animate);
    return;
  }
  const isScrollPaused = time < scrollPauseUntil;
  const shouldAnimateDuringScroll = currentTheme === THEMES.LIGHT;
  const elapsed = lastAnimationTime === null ? 0 : time - lastAnimationTime;
  lastAnimationTime = time;

  updateSpaceshipFlight(time);

  if (!isScrollPaused || shouldAnimateDuringScroll) {
    sceneTime += elapsed;
  }

  // Keep scroll positions and the portal mask current even while twinkling is paused.
  renderScene(sceneTime);
  animationFrameId = requestAnimationFrame(animate);
}

// Recorded mechanical keypresses; audio starts only after a user gesture.
function createTypingSound() {
  const button = document.querySelector(".typing-sound-toggle");
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!button || !AudioContextClass) return () => {};
  // Each visit starts silent; the keyboard control explicitly enables sound.
  let enabled = false;
  let context;
  let buffers = [];
  let loading = false;
  let previousSample = -1;
  let output;
  let lastTap = -Infinity;

  function updateButton() {
    button.textContent = enabled ? "KEYS ON" : "KEYS OFF";
    button.setAttribute("aria-pressed", String(enabled));
    button.title = enabled ? "Mute keyboard sounds" : "Enable keyboard sounds";
  }

  function unlock() {
    if (!enabled) return;
    try {
      if (!context) {
        context = new AudioContextClass();
        output = context.createGain();
        output.gain.value = 0.22;
        output.connect(context.destination);
      }
      if (!loading && !buffers.length) {
        loading = true;
        Promise.all([1, 2, 3].map(async (number) => {
          try {
            const response = await fetch(`/assets/audio/keyboard/mx-blue-${number}.mp3`);
            if (!response.ok) return null;
            return await context.decodeAudioData(await response.arrayBuffer());
          } catch { return null; }
        })).then((decoded) => {
          buffers = decoded.filter(Boolean);
          loading = false;
        });
      }
      if (context.state === "suspended") context.resume().catch(() => {});
    } catch {
      // Audio is optional; text continues if a device or browser rejects it.
    }
  }

  button.hidden = false;
  updateButton();
  button.addEventListener("click", () => {
    enabled = !enabled;
    if (output) output.gain.value = enabled ? 0.22 : 0;
    updateButton();
    if (enabled) unlock();
  });
  const onGesture = (event) => {
    if (!button.contains(event.target)) unlock();
  };
  document.addEventListener("pointerdown", onGesture, { passive: true });
  document.addEventListener("keydown", onGesture);

  return () => {
    if (!enabled || document.hidden || context?.state !== "running" || !buffers.length) return;
    const now = context.currentTime;
    // Concurrent cards share the sound, preventing a pile-up or catch-up burst.
    if (now - lastTap < 0.055) return;
    lastTap = now;
    const source = context.createBufferSource();
    // Rotate between different physical keys without repeating one back-to-back.
    const sample = buffers.length > 1
      ? (previousSample + 1 + Math.floor(Math.random() * (buffers.length - 1))) % buffers.length : 0;
    previousSample = sample;
    source.buffer = buffers[sample];
    source.playbackRate.value = 0.97 + Math.random() * 0.06;
    source.connect(output);
    source.onended = () => source.disconnect();
    source.start(now);
  };
}

// Reveal text once per visit without changing content, line wrapping or links.
function initTextReveals() {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  if (motion.matches || !("IntersectionObserver" in window) ||
      !window.CSS?.highlights || !("Highlight" in window)) return;

  const playTypingSound = createTypingSound();
  const mask = new Highlight();
  CSS.highlights.set("homepage-typewriter", mask);
  const pending = new Map();
  const active = new Set();
  let frame = null;
  const WORD_MEAN_MS = 85;
  const WORD_JITTER_MS = 12;
  const ROW_STAGGER_MS = 650;

  function sampleWordInterval() {
    // Box–Muller: standard normal noise, with a small timing weight.
    const normal = Math.sqrt(-2 * Math.log(1 - Math.random())) *
      Math.cos(2 * Math.PI * Math.random());
    return clamp(WORD_MEAN_MS + normal * WORD_JITTER_MS, 40, 130);
  }

  function finish(item) {
    item.element.dataset.textReveal = "complete";
    item.parts.forEach(({ range }) => mask.delete(range));
    pending.delete(item.element);
    active.delete(item);
    observer.unobserve(item.element);
  }

  function tick(now) {
    active.forEach((item) => {
      item.started ??= now;
      const elapsed = now - item.started - item.delay;
      const previouslyRevealed = item.revealed;
      while (item.revealed < item.wordTimes.length && elapsed >= item.wordTimes[item.revealed]) {
        item.revealed += 1;
      }
      if (item.revealed > previouslyRevealed) {
        const bounds = item.element.getBoundingClientRect();
        if (bounds.bottom > 0 && bounds.top < window.innerHeight &&
            bounds.right > 0 && bounds.left < window.innerWidth) playTypingSound();
      }
      const visible = item.wordEnds[item.revealed - 1] || 0;
      item.parts.forEach(({ node, range, start, length }) => {
        range.setStart(node, clamp(visible - start, 0, length));
      });
      if (item.revealed >= item.wordEnds.length) finish(item);
    });
    frame = active.size ? requestAnimationFrame(tick) : null;
  }

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (!entry.isIntersecting) return;
      const item = pending.get(entry.target);
      if (!item) return;
      // Measure the displayed row at entry so responsive layouts and horizontal
      // card scrollers stagger by their current on-screen position.
      const box = item.element.closest(".panel, .contact-link, .section-heading") || item.element;
      const section = item.element.closest(".section");
      const bounds = box.getBoundingClientRect();
      const sectionBounds = section.getBoundingClientRect();
      const availableWidth = Math.min(sectionBounds.width, window.innerWidth);
      item.delay = Math.round(clamp((bounds.left - Math.max(0, sectionBounds.left)) / availableWidth, 0, 1) * ROW_STAGGER_MS);
      item.element.dataset.textReveal = "typing";
      active.add(item);
      observer.unobserve(entry.target);
    });
    if (active.size && frame === null) frame = requestAnimationFrame(tick);
  }, { rootMargin: "0px 0px -24px 0px", threshold: 0 });

  // Keep the portfolio readable on arrival, including direct section links.
  const selector = projectSection ? "h2" : "h2, h3, h4, p, li, .card-link, .contact-meta, .contact-title, .contact-copy, .contact-cta, .about-me-flight-link";
  document.querySelectorAll(".pixel-page .section:not(.hero):not(.topic-showcase)").forEach((section) => {
    // Visitors returning from an app should see all three choices immediately.
    if (section === projectSection) return;
    section.querySelectorAll(selector).forEach((element) => {
      // A paragraph owns its inline formatting; don't animate descendants twice.
      if (element.parentElement.closest(selector) || element.closest('[aria-hidden="true"]')) return;
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      const parts = [];
      let text = "";
      let node;
      while ((node = walker.nextNode())) {
        if (node.parentElement.closest('[aria-hidden="true"]')) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        mask.add(range);
        parts.push({ node, range, start: text.length, length: node.textContent.length });
        text += node.textContent;
      }
      // Tokenize the full block, preserving punctuation and words split by
      // inline emphasis. Every step reveals a whole word plus its whitespace.
      const wordEnds = [...text.matchAll(/\S+\s*/gu)].map(match => match.index + match[0].length);
      if (!wordEnds.length) {
        parts.forEach(({ range }) => mask.delete(range));
        return;
      }
      // Sample each word once, so its timing is independent of frame rate.
      let totalTime = 0;
      const wordTimes = wordEnds.map(() => (totalTime += sampleWordInterval()));
      const item = { element, parts, wordEnds, wordTimes, revealed: 0, delay: 0 };
      element.dataset.textReveal = "pending";
      pending.set(element, item);
      observer.observe(element);
    });
  });

  // Keyboard navigation reveals the focused card immediately.
  document.addEventListener("focusin", (event) => {
    const target = event.target.closest("a, button, .panel") || event.target;
    pending.forEach((item) => {
      if (target.contains(item.element) || item.element.contains(target)) finish(item);
    });
  });
  const revealAll = () => {
    pending.forEach(finish);
    observer.disconnect();
    if (frame !== null) cancelAnimationFrame(frame);
    frame = null;
    CSS.highlights.delete("homepage-typewriter");
  };
  motion.addEventListener("change", (event) => { if (event.matches) revealAll(); });
  window.addEventListener("beforeprint", revealAll, { once: true });
}

function isAtScrollBottom() {
  const scrollBottom = window.scrollY + window.innerHeight;
  const pageBottom = document.documentElement.scrollHeight;

  return scrollBottom >= pageBottom - SPACESHIP_BOTTOM_THRESHOLD;
}

function updateSpaceshipVisibility() {
  if (isAtScrollBottom()) {
    startSpaceshipFlight();
  }
}

function startSpaceshipFlight() {
  if (!spaceship || spaceshipFlightActive || spaceshipFlightComplete) {
    return;
  }

  if (prefersReducedMotion) {
    spaceshipFlightComplete = true;
    return;
  }

  spaceshipFlightActive = true;
  spaceshipFlightProgress = 0;
  spaceshipFlightLastTime = null;
  spaceship.style.transform = "translate3d(0, 0, 0)";
  updateSpaceshipThemeLabel();
  document.body.classList.add("spaceship-visible");
}

function updateSpaceshipFlight(time) {
  if (!spaceship || !spaceshipFlightActive || prefersReducedMotion) {
    return;
  }

  if (spaceshipFlightLastTime === null) {
    spaceshipFlightLastTime = time;
    return;
  }

  const elapsed = time - spaceshipFlightLastTime;
  const speed = document.body.classList.contains("spaceship-boost")
    ? SPACESHIP_BOOST_RATE
    : 1;
  spaceshipFlightLastTime = time;
  spaceshipFlightProgress = clamp(
    spaceshipFlightProgress + (elapsed * speed) / SPACESHIP_FLIGHT_DURATION,
    0,
    1
  );

  const direction = currentTheme === THEMES.LIGHT ? -1 : 1;
  const distance = window.innerWidth + spaceship.offsetWidth * 2.7;
  spaceship.style.transform = `translate3d(${Math.round(direction * distance * spaceshipFlightProgress)}px, 0, 0)`;

  if (spaceshipFlightProgress >= 1) {
    handleSpaceshipFlightEnd();
  }
}

function boostSpaceship() {
  if (!spaceship || !spaceshipFlightActive || spaceshipFlightComplete) {
    return;
  }

  document.body.classList.add("spaceship-boost");
  window.clearTimeout(spaceshipBoostTimeoutId);
  spaceshipBoostTimeoutId = window.setTimeout(() => {
    document.body.classList.remove("spaceship-boost");
  }, SPACESHIP_BOOST_DURATION);
}

function handleSpaceshipFlightEnd() {
  if (!spaceship) {
    return;
  }

  spaceshipFlightComplete = true;
  spaceshipFlightActive = false;
  spaceshipFlightLastTime = null;
  document.body.classList.remove("spaceship-visible", "spaceship-boost");
  window.clearTimeout(spaceshipBoostTimeoutId);
  spaceship.style.transform = "translate3d(0, 0, 0)";
}

function updateSpaceshipThemeLabel() {
  if (!spaceship) {
    return;
  }

  const flyerName = currentTheme === THEMES.LIGHT ? "Wingull" : "spaceship";
  spaceship.setAttribute("aria-label", `Boost ${flyerName}`);
  spaceship.title = `Boost ${flyerName}`;
}

function updateMusicToggle() {
  if (!musicToggle) {
    return;
  }

  musicToggle.classList.toggle("is-playing", musicIsPlaying);
  musicToggle.setAttribute("aria-pressed", String(musicIsPlaying));

  const label = musicIsPlaying ? "Pause Starbyte Run" : "Play Starbyte Run";
  musicToggle.setAttribute("aria-label", label);
  musicToggle.setAttribute("title", label);
}

function createMusicToggleButton() {
  const existingButton = document.querySelector(".music-toggle");

  if (existingButton) {
    return existingButton;
  }

  const button = document.createElement("button");
  button.className = "music-toggle";
  button.type = "button";
  button.setAttribute("aria-label", "Play Starbyte Run");
  button.setAttribute("aria-pressed", "false");
  button.title = "Play Starbyte Run";

  const moon = document.createElement("img");
  moon.className = "music-toggle-icon";
  moon.src = assetPath("assets/research/misc/moon.png");
  moon.alt = "";
  moon.setAttribute("aria-hidden", "true");

  button.append(moon);
  navTools.append(button);

  return button;
}

function getSavedTheme() {
  try {
    const savedTheme = window.localStorage?.getItem(THEME_STATE_KEY);

    if (Object.values(THEMES).includes(savedTheme)) {
      return savedTheme;
    }
  } catch {
    // Keep the device default theme.
  }

  return null;
}

function saveTheme(theme) {
  try {
    window.localStorage?.setItem(THEME_STATE_KEY, theme);
  } catch {
    // Theme persistence is a nicety; the UI still works without it.
  }
}

function createThemeToggleButton() {
  const existingButton = document.querySelector(".theme-toggle");

  if (existingButton) {
    return existingButton;
  }

  const button = document.createElement("button");
  button.className = "theme-toggle";
  button.type = "button";

  const icon = document.createElement("img");
  icon.className = "theme-toggle-icon";
  icon.alt = "";
  icon.setAttribute("aria-hidden", "true");

  button.append(icon);
  navTools.append(button);

  return button;
}

function updateThemeToggle() {
  if (!themeToggle) {
    return;
  }

  const isDark = currentTheme === THEMES.DARK;
  const nextThemeLabel = isDark ? "light" : "dark";
  const label = `Switch to ${nextThemeLabel} theme`;
  const icon = themeToggle.querySelector(".theme-toggle-icon");

  themeToggle.setAttribute("aria-label", label);
  themeToggle.setAttribute("aria-pressed", String(isDark));
  themeToggle.title = label;

  if (icon) {
    icon.src = THEME_ASSETS[currentTheme].toggle;
  }
}

function updatePortalThemeImage() {
  const portalImage = earthPortal?.querySelector("img");

  if (portalImage) {
    portalImage.src = THEME_ASSETS[currentTheme].portal;
  }
}

function updateAboutMeFlightLink() {
  if (!aboutMeFlightLink) {
    return;
  }

  const destination = currentTheme === THEMES.DARK ? "earth" : "sun";
  const label = `Fly to the ${destination}!`;
  aboutMeFlightLink.textContent = label;
}

function applyTheme(theme, shouldSave = true) {
  currentTheme = Object.values(THEMES).includes(theme) ? theme : THEMES.LIGHT;
  document.documentElement.dataset.theme = currentTheme;
  updatePortalThemeImage();
  updateAboutMeFlightLink();
  updateThemeToggle();
  updateSpaceshipThemeLabel();
  pointerTrail = [];
  renderScene(sceneTime);

  if (shouldSave) {
    saveTheme(currentTheme);
  }
}

function toggleTheme() {
  applyTheme(currentTheme === THEMES.DARK ? THEMES.LIGHT : THEMES.DARK);
}

function getDeviceMode() {
  const coarsePointer = window.matchMedia("(pointer: coarse)").matches;
  const noHover = window.matchMedia("(hover: none)").matches;
  const narrowViewport = window.matchMedia("(max-width: 760px)").matches;
  const likelyTouchMobile = coarsePointer && noHover;

  return likelyTouchMobile || narrowViewport
    ? DEVICE_MODES.MOBILE
    : DEVICE_MODES.DESKTOP;
}

function updateDeviceMode() {
  document.documentElement.dataset.device = getDeviceMode();
}

function getDefaultTheme() {
  return getDeviceMode() === DEVICE_MODES.MOBILE
    ? THEMES.LIGHT
    : THEMES.DARK;
}

function getSavedMusicState() {
  let storedState = "";

  try {
    storedState = window.localStorage?.getItem(BACKGROUND_MUSIC_STATE_KEY) || "";
  } catch {
    storedState = "";
  }

  if (!storedState) {
    const cookiePrefix = `${BACKGROUND_MUSIC_STATE_KEY}=`;
    const cookie = document.cookie
      .split("; ")
      .find((value) => value.startsWith(cookiePrefix));

    storedState = cookie ? decodeURIComponent(cookie.slice(cookiePrefix.length)) : "";
  }

  try {
    return JSON.parse(storedState) || {};
  } catch {
    return {};
  }
}

function saveMusicState(isPlaying = musicIsPlaying, time = getMusicCurrentTime()) {
  const serializedState = JSON.stringify({
    isPlaying,
    time
  });

  try {
    window.localStorage?.setItem(BACKGROUND_MUSIC_STATE_KEY, serializedState);
  } catch {
    // Fall back to a cookie below.
  }

  document.cookie = `${BACKGROUND_MUSIC_STATE_KEY}=${encodeURIComponent(serializedState)}; max-age=${BACKGROUND_MUSIC_COOKIE_MAX_AGE}; path=/; SameSite=Lax`;
}

function getMusicCurrentTime() {
  if (!musicPlayer) {
    return musicResumeTime || 0;
  }

  return musicPlayer.currentTime || 0;
}

function getMusicPlayerContainer() {
  let playerContainer = document.querySelector(".audio-background-player");

  if (!playerContainer) {
    playerContainer = document.createElement("div");
    playerContainer.className = "audio-background-player";
    document.body.append(playerContainer);
  }

  return playerContainer;
}

function createMusicPlayer() {
  if (musicPlayer) {
    return;
  }

  const playerContainer = getMusicPlayerContainer();
  const audio = document.createElement("audio");
  audio.src = BACKGROUND_MUSIC_SRC;
  audio.loop = true;
  audio.preload = "auto";
  audio.volume = BACKGROUND_MUSIC_VOLUME;

  playerContainer.replaceChildren(audio);
  musicPlayer = audio;
}

function startBackgroundMusic() {
  createMusicPlayer();
  musicPlayer.volume = BACKGROUND_MUSIC_VOLUME;

  if (!musicResumeApplied && musicResumeTime > 0) {
    musicPlayer.currentTime = musicResumeTime;
    musicResumeApplied = true;
  }

  const playPromise = musicPlayer.play();
  saveMusicState(true);

  if (playPromise) {
    playPromise.catch(() => {
      musicIsPlaying = false;
      saveMusicState(false);
      updateMusicToggle();
    });
  }
}

function stopBackgroundMusic() {
  if (musicPlayer) {
    musicPlayer.pause();
  }

  saveMusicState(false);
}

function toggleBackgroundMusic() {
  if (musicIsPlaying) {
    stopBackgroundMusic();
    musicIsPlaying = false;
  } else {
    startBackgroundMusic();
    musicIsPlaying = true;
  }

  updateMusicToggle();
}

function handleScroll() {
  scrollPauseUntil = performance.now() + SCROLL_ANIMATION_PAUSE_DURATION;
  updateSpaceshipVisibility();
  updateEarthPortalFocus();
}

function handleResize() {
  if (animationFrameId) {
    cancelAnimationFrame(animationFrameId);
  }

  updateDeviceMode();
  resizeCanvas();
  updateSpaceshipVisibility();
  updateEarthPortalFocus();
  renderScene(sceneTime);
  if (!useStaticBackdrop()) animationFrameId = requestAnimationFrame(animate);
}

function handlePointerMove(event) {
  if (currentTheme !== THEMES.DARK || useStaticBackdrop()) {
    return;
  }

  const previous = pointerTrail[pointerTrail.length - 1] || pointer;
  const dx = event.clientX - previous.x;
  const dy = event.clientY - previous.y;
  const hasMoved = !pointer.active || Math.hypot(dx, dy) >= TRAIL_SAMPLE_DISTANCE;

  pointer = {
    active: true,
    x: event.clientX,
    y: event.clientY
  };

  if (hasMoved) {
    if (projectSection && pointerTrail.length >= MAX_TRAIL_POINTS) pointerTrail.shift();
    pointerTrail.push({
      x: pointer.x,
      y: pointer.y,
      time: sceneTime
    });
  }
}

function handlePointerLeave() {
  pointer.active = false;
}

const navToggle = document.querySelector(".nav-toggle");
const navItems = document.querySelectorAll(".nav-links a");
const spaceship = document.querySelector(".spaceship");
const musicToggle = createMusicToggleButton();
const themeToggle = createThemeToggleButton();
const earthPortal = document.querySelector(".earth-portal");
const aboutMeFlightLink = document.querySelector(".about-me-flight-link");
const aboutMePortalSection = document.querySelector(".about-me-portal-section");
const paperCards = document.querySelectorAll(".paper-card");
const researchCards = document.querySelectorAll(".research-card");

// Keep the full-resolution figures off the initial load and direct project jumps.
const nearResearch = 'IntersectionObserver' in window && new IntersectionObserver(entries => {
  for (const { target, isIntersecting } of entries) {
    if (!isIntersecting) continue;
    target.src = target.dataset.src;
    nearResearch.unobserve(target);
  }
}, { rootMargin: '320px 0px' });
document.querySelectorAll('.research-preview[data-src]').forEach(image => {
  if (nearResearch) nearResearch.observe(image);
  else image.src = image.dataset.src;
});

function closeNavigation() {
  document.body.classList.remove("nav-open");
  navToggle?.setAttribute("aria-expanded", "false");
}

if (navToggle) {
  window.matchMedia("(max-width: 960px)").addEventListener("change", closeNavigation);
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape" || !document.body.classList.contains("nav-open")) return;
    closeNavigation();
    navToggle.focus();
  });
  navToggle.addEventListener("click", () => {
    const isOpen = document.body.classList.toggle("nav-open");
    navToggle.setAttribute("aria-expanded", String(isOpen));
  });
}

navItems.forEach(link => link.addEventListener("click", closeNavigation));

const year = document.getElementById("year");

if (year) {
  year.textContent = new Date().getFullYear();
}

if (spaceship) {
  updateSpaceshipThemeLabel();
  spaceship.addEventListener("click", boostSpaceship);
}

if (musicToggle) {
  const savedMusicState = getSavedMusicState();
  musicIsPlaying = savedMusicState.isPlaying === true;
  musicResumeTime = Number(savedMusicState.time) || 0;
  createMusicPlayer();
  musicToggle.addEventListener("click", toggleBackgroundMusic);
  updateMusicToggle();

  if (musicIsPlaying) {
    startBackgroundMusic();
  }
}

if (themeToggle) {
  themeToggle.addEventListener("click", toggleTheme);
}

window.addEventListener("pageshow", () => {
  document.body.classList.remove("page-transitioning");
});

window.addEventListener("pagehide", () => {
  saveMusicState(musicIsPlaying);
  document.body.classList.remove("page-transitioning");
});

function handleEarthPortalClick(event) {
  if (!earthPortal || prefersReducedMotion || event.detail === 0) {
    return;
  }

  const topElement = document.elementFromPoint(event.clientX, event.clientY);

  if (!topElement || !earthPortal.contains(topElement)) {
    event.preventDefault();
    return;
  }

  event.preventDefault();
  document.body.classList.add("page-transitioning");
  window.setTimeout(() => {
    window.location.href = earthPortal.href;
  }, PAGE_TRANSITION_DURATION);
}

function updateEarthPortalFocus() {
  if (!earthPortal || !aboutMePortalSection) {
    return;
  }

  const rect = aboutMePortalSection.getBoundingClientRect();
  const sectionCenter = rect.top + rect.height / 2;
  const viewportCenter = window.innerHeight / 2;
  const maxDistance = window.innerHeight * 0.82;
  const distance = Math.abs(sectionCenter - viewportCenter);
  const proximity = 1 - clamp(distance / maxDistance, 0, 1);
  const focus = proximity * proximity * (3 - 2 * proximity);

  earthPortal.style.setProperty("--portal-focus", focus.toFixed(3));
}

if (earthPortal) {
  earthPortal.addEventListener("click", handleEarthPortalClick);
  updateEarthPortalFocus();
}

function setCardTilt(card, x, y, strength = 16, follow = 0) {
  const dx = x - 0.5;
  const dy = y - 0.5;
  const tiltY = dx * strength;
  const tiltX = -dy * strength;

  card.style.setProperty("--tilt-x", `${tiltX.toFixed(2)}deg`);
  card.style.setProperty("--tilt-y", `${tiltY.toFixed(2)}deg`);
  card.style.setProperty("--follow-x", `${(dx * follow).toFixed(1)}px`);
  card.style.setProperty("--follow-y", `${(dy * follow * 0.72).toFixed(1)}px`);
  card.style.setProperty("--pointer-x", `${(x * 100).toFixed(1)}%`);
  card.style.setProperty("--pointer-y", `${(y * 100).toFixed(1)}%`);
}

function enablePointerTilt(card, strength = 16) {
  const slide = card.closest(".paper-slide");
  const pointerSurface = slide || card;

  pointerSurface.addEventListener("pointermove", (event) => {
    if (prefersReducedMotion || event.pointerType === "touch") {
      return;
    }

    // The slide stays still while the card rotates, so the pointer does not
    // feed its own movement back into the tilt calculation.
    const rect = pointerSurface.getBoundingClientRect();
    const x = clamp((event.clientX - rect.left) / rect.width, 0, 1);
    const y = clamp((event.clientY - rect.top) / rect.height, 0, 1);
    const featured = slide?.classList.contains("is-active");
    setCardTilt(card, x, y, slide ? (featured ? 40 : 25) : strength,
      slide ? (featured ? 30 : 14) : 0);
  });

  pointerSurface.addEventListener("pointerleave", () => clearCardTilt(card));
}

function clearCardTilt(card) {
  [
    "--tilt-x",
    "--tilt-y",
    "--follow-x",
    "--follow-y",
    "--pointer-x",
    "--pointer-y"
  ].forEach((property) => card.style.removeProperty(property));
}

const paperTooltip = paperCards.length ? document.createElement("div") : null;
let activePaperTooltipCard = null;
let paperTooltipHideTimer = null;

const PAPER_TOOLTIP_HIDE_DELAY = 1_500;
const PAPER_POSTER_HIDE_DELAY = 20_000;

if (paperTooltip) {
  paperTooltip.className = "paper-tooltip";
  paperTooltip.setAttribute("aria-hidden", "true");
  document.body.appendChild(paperTooltip);
  paperTooltip.addEventListener("pointerenter", clearPaperTooltipHideTimer);
  paperTooltip.addEventListener("pointerleave", () => {
    if (activePaperTooltipCard) {
      schedulePaperTooltipHide(activePaperTooltipCard);
    }
  });
  paperTooltip.addEventListener("focusin", clearPaperTooltipHideTimer);
  paperTooltip.addEventListener("focusout", (event) => {
    if (!paperTooltip.contains(event.relatedTarget) && activePaperTooltipCard) {
      schedulePaperTooltipHide(activePaperTooltipCard);
    }
  });
}

function scrollPaperTooltip(event) {
  if (!paperTooltip?.classList.contains("is-visible") || !activePaperTooltipCard) {
    return;
  }

  if (!paperTooltip.contains(event.target) && !activePaperTooltipCard.contains(event.target)) {
    return;
  }

  const abstract = paperTooltip.querySelector(".paper-tooltip-text");
  if (!abstract || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) {
    return;
  }

  event.preventDefault();
  const unit = event.deltaMode === 1
    ? Number.parseFloat(getComputedStyle(abstract).lineHeight) || 24
    : event.deltaMode === 2 ? abstract.clientHeight : 1;
  abstract.scrollTop += event.deltaY * unit;
}

if (paperTooltip) {
  document.addEventListener("wheel", scrollPaperTooltip, { passive: false });
}

function getPaperDescription(card) {
  return (card.querySelector(".paper-abstract") || card
    .querySelector(".paper-card-body > p:not(.meta, .venue)")
  )?.textContent
    .replace(/\s+/g, " ")
    .trim();
}

function getPaperTooltipDetails(card) {
  const poster = card.dataset.poster || card.querySelector(".paper-poster")?.getAttribute("src");
  const posterPdf = card.dataset.posterPdf || (poster && isPdfPoster(poster) ? poster : "");

  return {
    description: getPaperDescription(card),
    poster,
    posterPdf,
    posterRatio: card.dataset.posterRatio,
    title: card.querySelector("h3")?.textContent.replace(/\s+/g, " ").trim()
  };
}

function createAbstractParagraphs(text) {
  return [text.replace(/\s+/g, " ").trim()].filter(Boolean);
}

function isPdfPoster(src) {
  return /\.pdf(?:[?#].*)?$/i.test(src);
}

function isPaperTooltipEnabled() {
  return getDeviceMode() === DEVICE_MODES.DESKTOP;
}

function syncPaperTooltipAvailability() {
  if (!paperTooltip || isPaperTooltipEnabled()) {
    return;
  }

  clearPaperTooltipHideTimer();
  paperTooltip.classList.remove("is-visible");
  paperTooltip.setAttribute("aria-hidden", "true");
  activePaperTooltipCard = null;
}

function setPaperTooltipContent(details) {
  if (!paperTooltip) {
    return;
  }

  const fragment = document.createDocumentFragment();

  const hasPoster = Boolean(details.poster);
  const label = document.createElement("div");
  label.className = "paper-tooltip-label";
  label.textContent = hasPoster && details.description ? "Poster & abstract" : hasPoster ? "Poster" : "Abstract";
  fragment.appendChild(label);

  if (details.title) {
    const title = document.createElement("div");
    title.className = "paper-tooltip-title";
    title.textContent = details.title;
    fragment.appendChild(title);
  }

  paperTooltip.classList.toggle("has-poster", hasPoster);
  paperTooltip.style.removeProperty("--poster-ratio");
  if (details.posterRatio) {
    paperTooltip.style.setProperty("--poster-ratio", details.posterRatio);
  }

  if (hasPoster) {
    if (!isPdfPoster(details.poster)) {
      const poster = document.createElement("img");
      poster.className = "paper-tooltip-poster";
      poster.src = details.poster;
      poster.alt = "";
      poster.loading = "lazy";
      fragment.appendChild(poster);
    }
    if (details.posterPdf) {
      const actions = document.createElement("div");
      actions.className = "paper-tooltip-actions";

      const posterLink = document.createElement("a");
      posterLink.href = details.posterPdf;
      posterLink.target = "_blank";
      posterLink.rel = "noopener noreferrer";
      posterLink.textContent = "Open poster PDF";
      actions.appendChild(posterLink);
      fragment.appendChild(actions);
    }
  }

  if (details.description) {
    const description = document.createElement("div");
    description.className = "paper-tooltip-text";
    description.tabIndex = 0;
    description.setAttribute("role", "region");
    description.setAttribute("aria-label", "Paper abstract");
    createAbstractParagraphs(details.description).forEach((paragraphText) => {
      const paragraph = document.createElement("p");
      paragraph.textContent = paragraphText;
      description.appendChild(paragraph);
    });
    fragment.appendChild(description);
  }
  paperTooltip.replaceChildren(fragment);
}

function syncPaperTooltipTheme(card) {
  if (!paperTooltip) {
    return;
  }

  const styles = getComputedStyle(card);
  const textColor = styles.getPropertyValue("--paper-text").trim();
  paperTooltip.style.setProperty("--tooltip-panel", styles.getPropertyValue("--paper-panel"));
  paperTooltip.style.setProperty("--tooltip-panel-strong", styles.getPropertyValue("--paper-panel-strong"));
  paperTooltip.style.setProperty("--tooltip-border", styles.getPropertyValue("--paper-metal"));
  paperTooltip.style.setProperty("--tooltip-text", textColor);
  paperTooltip.style.setProperty("--tooltip-muted", styles.getPropertyValue("--paper-muted"));
  paperTooltip.style.setProperty("--tooltip-holo", styles.getPropertyValue("--paper-holo-a"));
  paperTooltip.style.setProperty("--tooltip-holo-soft", styles.getPropertyValue("--paper-holo-soft-b"));
  paperTooltip.style.setProperty(
    "--tooltip-readable-panel",
    textColor === "#1d1605" ? "rgba(255, 248, 217, 0.9)" : "rgba(7, 8, 18, 0.62)"
  );
}

function positionPaperTooltip() {
  if (!paperTooltip || !activePaperTooltipCard || !isPaperTooltipEnabled()) {
    return;
  }

  const topicHero = activePaperTooltipCard
    .closest(".research-topic-page")
    ?.querySelector(".topic-hero");
  if (topicHero) {
    paperTooltip.style.setProperty("--topic-panel-right", `${topicHero.getBoundingClientRect().right}px`);
  }

  const cardRect = activePaperTooltipCard.getBoundingClientRect();
  const cardCenter = cardRect.top + cardRect.height / 2;
  const focus = clamp(cardCenter / window.innerHeight, 0.18, 0.82);

  paperTooltip.style.setProperty("--drawer-focus", focus.toFixed(3));
}

function showPaperTooltip(card) {
  if (!paperTooltip || !isPaperTooltipEnabled()) {
    return;
  }

  const slide = card.closest(".paper-slide");

  if (slide && !slide.classList.contains("is-active")) {
    if (activePaperTooltipCard) {
      hidePaperTooltip(activePaperTooltipCard);
    }
    return;
  }

  clearPaperTooltipHideTimer();

  if (card === activePaperTooltipCard && paperTooltip.classList.contains("is-visible")) {
    return;
  }

  const details = getPaperTooltipDetails(card);

  if (!details.description && !details.poster) {
    return;
  }

  activePaperTooltipCard = card;
  setPaperTooltipContent(details);
  syncPaperTooltipTheme(card);
  positionPaperTooltip();
  paperTooltip.classList.toggle("is-featured-tooltip", Boolean(card.closest(".paper-slide.is-active")));
  paperTooltip.classList.add("is-visible");
  paperTooltip.setAttribute("aria-hidden", "false");
  window.requestAnimationFrame(positionPaperTooltip);
}

function hidePaperTooltip(card) {
  if (!paperTooltip || card !== activePaperTooltipCard) {
    return;
  }

  clearPaperTooltipHideTimer();
  paperTooltip.classList.remove("is-visible");
  paperTooltip.setAttribute("aria-hidden", "true");
  activePaperTooltipCard = null;
}

function clearPaperTooltipHideTimer() {
  if (paperTooltipHideTimer === null) {
    return;
  }

  window.clearTimeout(paperTooltipHideTimer);
  paperTooltipHideTimer = null;
}

function schedulePaperTooltipHide(card) {
  if (!paperTooltip || card !== activePaperTooltipCard) {
    return;
  }

  if (paperTooltipHideTimer !== null) {
    return;
  }

  const delay = getPaperTooltipDetails(card).poster
    ? PAPER_POSTER_HIDE_DELAY
    : PAPER_TOOLTIP_HIDE_DELAY;
  paperTooltipHideTimer = window.setTimeout(() => {
    hidePaperTooltip(card);
  }, delay);
}

function releasePaperCard(card) {
  hidePaperTooltip(card);
  clearCardTilt(card);
  card.blur();
}

function tuneHistoryCollageCrop(image, index) {
  const naturalRatio = image.naturalWidth / image.naturalHeight;
  const cropRatio = clamp(1 + (naturalRatio - 1) * 0.18, 0.92, 1.12);

  image.style.setProperty("--tile-ratio", cropRatio.toFixed(3));
  image.dataset.crop = naturalRatio > 1.16
    ? "landscape"
    : naturalRatio < 0.86
      ? "portrait"
      : "square";

  if (index === 0) {
    image.dataset.tile = "feature";
  } else if (index % 5 === 0) {
    image.dataset.tile = "large";
  } else if (index % 3 === 0) {
    image.dataset.tile = "wide";
  } else {
    image.dataset.tile = "standard";
  }
}

function whenHistoryImageReady(image, index) {
  const tune = () => tuneHistoryCollageCrop(image, index);

  if (image.complete && image.naturalWidth) {
    tune();
    return Promise.resolve();
  }

  return new Promise((resolve) => {
    image.addEventListener(
      "load",
      () => {
        tune();
        resolve();
      },
      { once: true }
    );
    image.addEventListener(
      "error",
      () => {
        image.dataset.crop = "square";
        image.style.setProperty("--tile-ratio", "1");
        resolve();
      },
      { once: true }
    );
  });
}

function shuffleHistoryImages(images) {
  const shuffled = [...images];

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const randomIndex = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[randomIndex]] = [shuffled[randomIndex], shuffled[index]];
  }

  return shuffled;
}

function assignHistoryTileRole(image, index) {
  if (index === 0) {
    image.dataset.tile = "feature";
  } else if (index % 5 === 0) {
    image.dataset.tile = "large";
  } else if (index % 3 === 0) {
    image.dataset.tile = "wide";
  } else {
    image.dataset.tile = "standard";
  }
}

function setHistoryPreviewImage(previewImage, image, fallbackAlt) {
  if (!previewImage || !image?.src) {
    return;
  }

  previewImage.src = image.src;
  previewImage.alt = image.alt || fallbackAlt;
}

function getHistoryCollageColumnCount(grid, imageCount) {
  const width = grid.clientWidth;

  if (width < 560 || imageCount <= 2) {
    return 2;
  }

  if (imageCount <= 5) {
    return 3;
  }

  return width > 920 ? 4 : 3;
}

function layoutHistoryCollage(grid, shouldShuffle = false) {
  const images = shouldShuffle
    ? shuffleHistoryImages(Array.from(grid.querySelectorAll("img")))
    : Array.from(grid.querySelectorAll("img"));

  if (!images.length || grid.hidden || grid.clientWidth === 0) {
    return images;
  }

  const columnCount = getHistoryCollageColumnCount(grid, images.length);
  const gap = Number.parseFloat(getComputedStyle(grid).gap) || 8;
  const columnWidth = (grid.clientWidth - gap * (columnCount - 1)) / columnCount;
  const columnHeights = Array.from({ length: columnCount }, () => 0);
  const columns = Array.from({ length: columnCount }, () => {
    const column = document.createElement("div");
    column.className = "history-collage-column";
    return column;
  });

  images.forEach((image, index) => {
    const ratio = Number.parseFloat(image.style.getPropertyValue("--tile-ratio")) || 1;
    const targetColumn = columnHeights.indexOf(Math.min(...columnHeights));

    assignHistoryTileRole(image, index);
    columns[targetColumn].appendChild(image);
    columnHeights[targetColumn] += columnWidth / ratio + gap;
  });

  grid.style.setProperty("--collage-columns", String(columnCount));
  grid.replaceChildren(...columns);
  grid.classList.add("is-packed");

  return images;
}

function layoutHistoryCollages() {
  document
    .querySelectorAll(".history-collage.has-collage[open] .history-collage-grid")
    .forEach(layoutHistoryCollage);
}

function initHistoryCollages() {
  document.querySelectorAll(".history-collage[data-history-city]").forEach((details) => {
    const city = details.dataset.historyCity;
    const placeholder = details.dataset.historyPlaceholder;
    const fallbackAlt = details.dataset.historyAlt || city || "City photo";
    const summary = details.querySelector("summary");
    const previewImage = summary?.querySelector("img");
    const grid = details.querySelector(".history-collage-grid");
    const images = (HISTORY_CITY_IMAGES[city] || []).map((image) => ({
      ...image,
      src: assetPath(`assets/about/${city}/${image.file}`)
    }));
    const hasCollage = images.length > 1;
    const randomizedImages = shuffleHistoryImages(images);
    const preview = randomizedImages[0] || {
      src: placeholder,
      alt: fallbackAlt
    };

    setHistoryPreviewImage(previewImage, preview, fallbackAlt);

    if (grid) {
      const gridImages = randomizedImages.map((image, index) => {
        const gridImage = document.createElement("img");
        gridImage.src = image.src;
        gridImage.alt = image.alt || fallbackAlt;
        assignHistoryTileRole(gridImage, index);
        return gridImage;
      });

      grid.replaceChildren(...gridImages);
      grid.hidden = !hasCollage;
      grid.dataset.ready = "false";

      Promise.all(gridImages.map(whenHistoryImageReady)).then(() => {
        grid.dataset.ready = "true";

        if (details.open) {
          layoutHistoryCollage(grid);
        }
      });
    }

    details.dataset.imageCount = String(images.length);
    details.classList.toggle("has-collage", hasCollage);
    details.classList.toggle("no-collage", !hasCollage);

    if (!hasCollage) {
      details.removeAttribute("open");
    }

    summary?.addEventListener("click", (event) => {
      if (event.target.closest("a")) {
        return;
      }

      if (!details.classList.contains("has-collage")) {
        event.preventDefault();
      }
    });

    summary?.addEventListener("keydown", (event) => {
      if (!["Enter", " "].includes(event.key) || event.target.closest("a")) {
        return;
      }

      if (!details.classList.contains("has-collage")) {
        event.preventDefault();
      }
    });

    details.addEventListener("toggle", () => {
      if (!details.classList.contains("has-collage") && details.open) {
        details.open = false;
        return;
      }

      if (details.open && grid) {
        window.requestAnimationFrame(() => {
          if (grid.dataset.ready === "true") {
            const arrangedImages = layoutHistoryCollage(grid, true);
            setHistoryPreviewImage(previewImage, arrangedImages[0], fallbackAlt);
          }
        });
      }
    });
  });
}

function handlePaperTooltipMove(event) {
  if (!paperTooltip || !isPaperTooltipEnabled()) {
    return;
  }

  const targetCard = document
    .elementFromPoint(event.clientX, event.clientY)
    ?.closest(".paper-card");

  if (!targetCard) {
    return;
  }

  if (targetCard !== activePaperTooltipCard) {
    showPaperTooltip(targetCard);
  }
}

paperCards.forEach((card) => {
  const cardLink = card.querySelector(".paper-links a[href]");

  if (cardLink) {
    const cardTitle = card.querySelector("h3")?.textContent.trim();

    card.classList.add("has-card-link");
    card.setAttribute("tabindex", "0");
    card.setAttribute("role", "link");
    card.setAttribute(
      "aria-label",
      cardTitle ? `Open ${cardTitle}` : cardLink.textContent.trim()
    );

    card.addEventListener("click", (event) => {
      if (event.target.closest("a")) {
        return;
      }

      if (cardLink.target === "_blank") {
        releasePaperCard(card);
        window.open(cardLink.href, "_blank", "noopener,noreferrer");
        return;
      }

      releasePaperCard(card);
      window.location.href = cardLink.href;
    });

    card.addEventListener("keydown", (event) => {
      if (event.target.closest("a") || !["Enter", " "].includes(event.key)) {
        return;
      }

      event.preventDefault();
      card.click();
    });
  }

  card.addEventListener("pointerenter", () => showPaperTooltip(card));
  card.addEventListener("pointerleave", () => schedulePaperTooltipHide(card));
  card.addEventListener("mouseover", () => showPaperTooltip(card));
  card.addEventListener("mouseout", (event) => {
    if (!card.contains(event.relatedTarget)) {
      schedulePaperTooltipHide(card);
    }
  });
  card.addEventListener("focus", () => showPaperTooltip(card));
  card.addEventListener("blur", () => schedulePaperTooltipHide(card));
});

function initTopicPaperCarousel() {
  const page = document.querySelector(".research-topic-page .research-page");
  const papers = page?.querySelector(".topic-papers");
  const grid = papers?.querySelector(".paper-grid");
  const cards = grid ? [...grid.querySelectorAll(":scope > .paper-card")] : [];

  if (!page || !papers || !grid || !cards.length) {
    return;
  }

  const paperDate = (card) => card.dataset.publicationDate
    || card.querySelector(".paper-card-year")?.textContent.trim()
    || card.querySelector(".meta")?.textContent.match(/\b(?:19|20)\d{2}\b/)?.[0]
    || "0000";
  cards.sort((a, b) => paperDate(b).localeCompare(paperDate(a)));
  grid.append(...cards);

  const toolbar = document.createElement("div");
  toolbar.className = "paper-carousel-toolbar";

  const label = document.createElement("span");
  label.textContent = cards.length === 1 ? "Featured paper" : "Browse papers";
  const position = document.createElement("span");
  position.className = "paper-carousel-position";
  position.setAttribute("aria-live", "polite");
  label.appendChild(position);

  const actions = document.createElement("div");
  actions.className = "paper-carousel-actions";
  actions.setAttribute("aria-label", "Browse papers");
  const arrows = [-1, 1].map((direction) => {
    const button = document.createElement("button");
    button.className = "paper-carousel-arrow";
    button.type = "button";
    button.textContent = direction < 0 ? "←" : "→";
    button.setAttribute("aria-label", direction < 0 ? "Previous paper" : "Next paper");
    button.addEventListener("click", () => select(activeIndex + direction));
    actions.appendChild(button);
    return button;
  });
  actions.hidden = cards.length === 1;
  toolbar.append(label, actions);

  const viewport = document.createElement("div");
  viewport.className = "paper-carousel-viewport";
  viewport.setAttribute("role", "region");
  viewport.setAttribute("aria-label", "Research papers");
  grid.before(toolbar, viewport);
  viewport.appendChild(grid);

  const slides = cards.map((card) => {
    const slide = document.createElement("div");
    slide.className = "paper-slide";
    const float = document.createElement("div");
    float.className = "paper-float";
    grid.appendChild(slide);
    slide.appendChild(float);
    float.appendChild(card);
    card.dataset.originalLabel = card.getAttribute("aria-label") || card.querySelector("h3")?.textContent.trim() || "Open paper";
    return slide;
  });

  const intro = papers.querySelector(".topic-intro");
  if (intro && "popover" in HTMLElement.prototype) {
    const introToggle = document.createElement("button");
    introToggle.type = "button";
    introToggle.className = "topic-intro-toggle";
    introToggle.textContent = "About this research";
    intro.id = "paper-topic-introduction";
    introToggle.setAttribute("popovertarget", intro.id);
    intro.before(introToggle);
    const compactIntro = window.matchMedia("(max-height: 820px)");
    const syncIntro = () => {
      introToggle.hidden = !compactIntro.matches;
      if (compactIntro.matches) {
        intro.setAttribute("popover", "auto");
      } else {
        if (intro.matches(":popover-open")) intro.hidePopover();
        intro.removeAttribute("popover");
      }
    };
    compactIntro.addEventListener("change", syncIntro);
    syncIntro();
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let activeIndex = 0;
  let suppressClickUntil = 0;
  let touchStart = null;

  function positionTrack(animate = false) {
    const isCollection = cards.some((card) => card.classList.contains("paper-card-attacks"));
    const widthFraction = window.innerWidth <= (isCollection ? 960 : 760)
      ? (isCollection ? 0.9 : 0.68)
      : 0.48;
    const clearance = isCollection ? (window.innerWidth <= 960 ? 60 : 100) : 20;
    const cardWidth = Math.max(156, Math.min(
      isCollection ? 384 : 354,
      Math.max(0, viewport.clientHeight - clearance) * 63 / 88,
      viewport.clientWidth * widthFraction
    ));
    const gap = Math.max(10, Math.min(26, viewport.clientWidth * 0.026));
    const offset = viewport.clientWidth / 2 - (activeIndex * (cardWidth + gap) + cardWidth / 2);
    grid.classList.toggle("is-animated", animate && !reducedMotion.matches);
    grid.style.setProperty("--paper-slide-width", `${cardWidth}px`);
    grid.style.setProperty("--paper-gap", `${gap}px`);
    grid.style.setProperty("--paper-track-x", `${offset}px`);
  }

  function setActive(index, animate = false) {
    activeIndex = index;
    cards.forEach((card, cardIndex) => {
      const isActive = cardIndex === index;
      const title = card.querySelector("h3")?.textContent.trim() || `paper ${cardIndex + 1}`;
      slides[cardIndex].classList.toggle("is-active", isActive);
      if (studyCarousel) card.tabIndex = isActive ? 0 : -1;
      card.setAttribute("role", isActive ? "link" : "button");
      card.setAttribute("aria-label", isActive ? card.dataset.originalLabel : `Show paper ${cardIndex + 1}: ${title}`);
      if (isActive) {
        card.setAttribute("aria-current", "true");
      } else {
        card.removeAttribute("aria-current");
      }
    });
    position.textContent = ` ${String(index + 1).padStart(2, "0")} / ${String(cards.length).padStart(2, "0")}`;
    arrows[0].disabled = index === 0;
    arrows[1].disabled = index === cards.length - 1;
    positionTrack(animate);
  }

  function select(index) {
    if (index < 0 || index >= cards.length || index === activeIndex) {
      return;
    }
    if (activePaperTooltipCard) {
      hidePaperTooltip(activePaperTooltipCard);
    }
    setActive(index, true);
  }

  viewport.addEventListener("click", (event) => {
    if (performance.now() < suppressClickUntil) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    const card = event.target.closest(".paper-card");
    const index = cards.indexOf(card);
    if (index < 0 || index === activeIndex) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    select(index);
  }, true);

  viewport.addEventListener("keydown", (event) => {
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      select(activeIndex + (event.key === "ArrowLeft" ? -1 : 1));
      if (studyCarousel) cards[activeIndex].focus({ preventScroll: true });
      return;
    }
    const card = event.target.closest(".paper-card");
    const index = cards.indexOf(card);
    if (index >= 0 && index !== activeIndex && ["Enter", " "].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      select(index);
    }
  }, true);

  viewport.addEventListener("pointerdown", (event) => {
    if (event.pointerType === "touch") {
      touchStart = { x: event.clientX, y: event.clientY };
    }
  }, { passive: true });
  viewport.addEventListener("pointerup", (event) => {
    if (!touchStart || event.pointerType !== "touch") {
      return;
    }
    const dx = event.clientX - touchStart.x;
    const dy = event.clientY - touchStart.y;
    touchStart = null;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      suppressClickUntil = performance.now() + 450;
      select(activeIndex + (dx < 0 ? 1 : -1));
    }
  }, { passive: true });
  viewport.addEventListener("pointercancel", () => { touchStart = null; });

  setActive(activeIndex);
  document.body.classList.add("paper-carousel-ready");
  if ("ResizeObserver" in window) {
    new ResizeObserver(() => positionTrack()).observe(viewport);
  } else {
    window.addEventListener("resize", () => positionTrack(), { passive: true });
  }
}

if (paperTooltip) {
  document.addEventListener("mousemove", handlePaperTooltipMove);
}

initHistoryCollages();

initTopicPaperCarousel();
paperCards.forEach((card) => enablePointerTilt(card));
if (!isCV) initTextReveals();
updateSpaceshipVisibility();
updateEarthPortalFocus();

window.addEventListener("resize", handleResize, { passive: true });
window.addEventListener("scroll", handleScroll, { passive: true });
window.addEventListener("resize", layoutHistoryCollages, { passive: true });
window.addEventListener("resize", () => {
  syncPaperTooltipAvailability();
  positionPaperTooltip();
}, { passive: true });
window.addEventListener("scroll", positionPaperTooltip, { passive: true });
window.addEventListener("pointermove", handlePointerMove, { passive: true });
window.addEventListener("pointerleave", handlePointerLeave, { passive: true });
if (projectSection) {
  // A tap on a phone can arrive without a preceding pointermove.
  window.addEventListener("pointerdown", handlePointerMove, { passive: true });
  window.addEventListener("pointerup", event => {
    if (event.pointerType !== "mouse") handlePointerLeave();
  }, { passive: true });
  window.addEventListener("pointercancel", handlePointerLeave, { passive: true });
  document.documentElement.addEventListener("pointerleave", handlePointerLeave, { passive: true });
}
window.addEventListener("blur", handlePointerLeave);

updateDeviceMode();
resizeCanvas();
applyTheme(getSavedTheme() || getDefaultTheme(), false);
if (!useStaticBackdrop()) animationFrameId = requestAnimationFrame(animate);
if (supportsStaticBackdrop) {
  // The daytime backdrop needs one final draw once its cloud sprites load.
  window.addEventListener("load", () => {
    if (prefersReducedMotion) renderScene(sceneTime);
  });
  motionPreference.addEventListener("change", () => {
    prefersReducedMotion = motionPreference.matches;
    paperCards.forEach(clearCardTilt);
    pointerTrail = [];
    pointer.active = false;
    lastAnimationTime = null;
    handleResize();
  });
}

// A single, local practice question. Full rounds and saved progress stay in Verb Sprint.
const tryVerb = document.querySelector("#try-verb");
if (tryVerb) {
  const sample = document.getElementById("sample-verb");
  const options = sample.querySelectorAll("button");
  tryVerb.hidden = false;
  tryVerb.addEventListener("click", () => {
    sample.hidden = !sample.hidden;
    tryVerb.setAttribute("aria-expanded", String(!sample.hidden));
    tryVerb.textContent = sample.hidden ? "Try a verb →" : "Close exercise ↑";
  });
  options.forEach(option => option.addEventListener("click", () => {
    options.forEach(button => button.setAttribute("aria-pressed", String(button === option)));
    sample.querySelector("output").textContent = option.textContent === "vanno"
      ? "Esatto! Loro vanno in palestra."
      : "Quasi! Try again.";
  }));
}

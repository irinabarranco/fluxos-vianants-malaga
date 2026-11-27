const CYCLE_DURATION = 30_000;
const WALKER_DURATION_MIN = 1_450;
const WALKER_DURATION_MAX = 1_900;

const districts = [
  { id: "carranque", total: 25, seed: 103, tones: ["#6e6e6b", "#7d7d79", "#5e5e5b"] },
  { id: "san-miguel", total: 19, seed: 211, tones: ["#747470", "#60605d", "#858580"] },
  { id: "la-merced", total: 133, seed: 307, tones: ["#6a6a67", "#7a7a76", "#595956"] },
  { id: "centro-historico", total: 300, seed: 419, tones: ["#666663", "#787874", "#565653"] }
];

const playButton = document.querySelector("#toggle-play");
const playLabel = document.querySelector("#play-label");
const cycleClock = document.querySelector("#cycle-clock");
const speedButtons = [...document.querySelectorAll(".speed-button")];

let speed = 1;
let playing = true;
let virtualTime = 0;
let previousFrame = null;

function randomGenerator(seed) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function createEvents(district) {
  const random = randomGenerator(district.seed);
  const durations = Array.from({ length: district.total }, () =>
    WALKER_DURATION_MIN + random() * (WALKER_DURATION_MAX - WALKER_DURATION_MIN)
  );
  const latestStart = CYCLE_DURATION - WALKER_DURATION_MAX - 100;
  const weights = Array.from({ length: district.total }, () => 0.4 + random() * 1.2);
  const weightTotal = weights.reduce((sum, weight) => sum + weight, 0);
  let elapsedWeight = 0;

  return weights.map((weight, index) => {
    const start = 100 + (elapsedWeight / weightTotal) * latestStart;
    elapsedWeight += weight;
    return {
      start,
      duration: durations[index],
      direction: random() > 0.5 ? 1 : -1,
      height: 77 + random() * 34,
      width: 43 + random() * 10,
      opacity: 0.74 + random() * 0.2,
      tone: district.tones[Math.floor(random() * district.tones.length)],
      bodyShape: Math.floor(random() * 3),
      strideOffset: -Math.floor(random() * 650),
      node: null
    };
  });
}

function createWalker(event) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 100 180");
  svg.setAttribute("preserveAspectRatio", "none");
  svg.setAttribute("aria-hidden", "true");
  svg.classList.add("walker");
  svg.style.height = `${event.height}px`;
  svg.style.width = `${event.width}px`;
  svg.style.opacity = event.opacity;
  svg.style.color = event.tone;
  svg.style.filter = "drop-shadow(0 1px 1px rgba(0, 0, 0, 0.08))";
  svg.style.setProperty("--stride-delay", `${event.strideOffset}ms`);

  const bodyShapes = [
    "M44 47 Q53 44 64 49 L68 57 L71 78 Q70 84 67 91 L64 111 L37 111 Q39 98 37 88 L34 73 L37 57 Q39 50 44 47Z",
    "M43 47 Q53 45 66 50 L70 58 L73 78 Q72 85 68 92 L66 111 L35 111 Q38 98 36 87 L33 73 L37 57 Q39 50 43 47Z",
    "M45 47 Q53 45 62 48 L66 56 L69 78 Q68 85 65 91 L63 111 L39 111 Q40 98 38 88 L35 73 L38 57 Q40 50 45 47Z"
  ];

  svg.innerHTML = `
    <g class="limb limb-back" style="transform-origin: 48px 108px" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M48 108 Q43 126 43 144" stroke-width="11"/>
      <g class="joint" style="transform-origin: 43px 144px">
        <path d="M43 144 Q39 159 43 169" stroke-width="8.5"/>
        <path d="M43 169 Q49 173 58 171" stroke-width="5"/>
      </g>
    </g>
    <g class="limb limb-front" style="transform-origin: 55px 108px" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M55 108 Q61 126 60 145" stroke-width="11"/>
      <g class="joint" style="transform-origin: 60px 145px">
        <path d="M60 145 Q65 159 62 169" stroke-width="8.5"/>
        <path d="M62 169 Q67 173 76 171" stroke-width="5"/>
      </g>
    </g>
    <g class="limb limb-back" style="transform-origin: 43px 57px" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M43 57 Q35 68 36 82" stroke-width="8.5"/>
      <g class="joint" style="transform-origin: 36px 82px">
        <path d="M36 82 Q34 93 39 101" stroke-width="6.5"/>
      </g>
    </g>
    <path d="${bodyShapes[event.bodyShape]}" fill="currentColor"/>
    <g class="limb limb-front" style="transform-origin: 64px 58px" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" fill="none">
      <path d="M64 58 Q72 69 70 82" stroke-width="8.5"/>
      <g class="joint" style="transform-origin: 70px 82px">
        <path d="M70 82 Q72 93 67 101" stroke-width="6.5"/>
      </g>
    </g>
    <path d="M50 12 Q60 9 67 16 Q71 21 69 26 L76 30 L69 33 Q68 40 61 44 L57 48 L45 46 L48 39 Q42 35 42 27 Q41 17 50 12Z" fill="currentColor"/>
  `;
  return svg;
}

function initializeDistrict(district) {
  const panel = document.querySelector(`[data-district="${district.id}"]`);
  district.panel = panel;
  district.stage = panel.querySelector(".flow-stage");
  district.currentCount = panel.querySelector(".count-current");
  district.events = createEvents(district);
  panel.querySelector(".count-total").textContent = String(district.total);
}

districts.forEach(initializeDistrict);

function setPlaying(nextPlaying) {
  playing = nextPlaying;
  document.documentElement.classList.toggle("is-paused", !playing);
  playButton.classList.toggle("is-playing", playing);
  playButton.setAttribute("aria-label", playing ? "Pausa l'animació" : "Reprodueix l'animació");
  playLabel.textContent = playing ? "Pausa" : "Reproduir";
}

playButton.addEventListener("click", () => setPlaying(!playing));

document.querySelector("#reset").addEventListener("click", () => {
  virtualTime = 0;
  previousFrame = null;
  setPlaying(true);
  updateAnimation();
});

speedButtons.forEach((button) => {
  button.addEventListener("click", () => {
    speed = Number(button.dataset.speed);
    speedButtons.forEach((item) => {
      const selected = item === button;
      item.classList.toggle("is-selected", selected);
      item.setAttribute("aria-pressed", String(selected));
    });
    document.querySelectorAll(".walker").forEach((walker) => {
      walker.style.setProperty("--stride-duration", `${620 / speed}ms`);
    });
  });
});

document.querySelectorAll(".expand-button").forEach((button) => {
  button.addEventListener("click", () => {
    const panel = button.closest(".district-panel");
    const shouldExpand = !panel.classList.contains("is-expanded");
    document.querySelectorAll(".district-panel").forEach((item) => {
      item.classList.remove("is-expanded");
      item.querySelector(".expand-button").setAttribute("aria-expanded", "false");
    });
    if (shouldExpand) {
      panel.classList.add("is-expanded");
      button.setAttribute("aria-expanded", "true");
    }
  });
});

function updateDistrict(district) {
  const stageWidth = district.stage.clientWidth;
  const stageHeight = district.stage.clientHeight;
  const baseline = stageHeight * 0.86;
  let passed = 0;

  for (const event of district.events) {
    const end = event.start + event.duration;
    if (virtualTime >= end) {
      passed += 1;
      if (event.node) event.node.style.display = "none";
      continue;
    }

    if (virtualTime < event.start) {
      if (event.node) event.node.style.display = "none";
      continue;
    }

    if (!event.node) {
      event.node = createWalker(event);
      district.stage.appendChild(event.node);
    }

    const progress = (virtualTime - event.start) / event.duration;
    const height = Math.min(event.height, stageHeight * 0.78);
    const scale = height / event.height;
    const width = event.width * scale;
    const distance = stageWidth + width * 2;
    const x = event.direction === 1
      ? -width + progress * distance
      : stageWidth + width - progress * distance;
    const y = baseline - height;

    event.node.style.display = "block";
    event.node.style.height = `${height}px`;
    event.node.style.width = `${width}px`;
    event.node.style.transform = `translate3d(${x}px, ${y}px, 0) scaleX(${event.direction})`;
    event.node.style.setProperty("--stride-duration", `${620 / speed}ms`);
  }

  district.currentCount.textContent = String(passed);
}

function updateAnimation() {
  districts.forEach(updateDistrict);
  const seconds = Math.floor(virtualTime / 1000);
  cycleClock.textContent = `00:${String(seconds).padStart(2, "0")}`;
}

function animate(timestamp) {
  if (previousFrame === null) previousFrame = timestamp;
  const delta = timestamp - previousFrame;
  previousFrame = timestamp;

  if (playing) {
    virtualTime = (virtualTime + delta * speed) % CYCLE_DURATION;
    updateAnimation();
  }
  requestAnimationFrame(animate);
}

updateAnimation();
requestAnimationFrame(animate);

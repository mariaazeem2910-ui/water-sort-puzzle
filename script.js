const COLORS = [
  "#ff5252",
  "#42a5f5",
  "#ffd740",
  "#66bb6a",
  "#ba68c8",
  "#ff9800"
];

const CAPACITY = 4;

let state = null;
let selectedTube = null;
let history = [];
let initialTubes = [];
let completed = false;
let isPouring = false;

function shuffle(array) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }

  return array;
}

function generatePuzzle(level) {
  const colorCount = Math.min(
    3 + Math.floor((level - 1) / 2),
    COLORS.length
  );

  const colors = COLORS.slice(0, colorCount);

  let tubes;

  // Avoid starting with already completed tubes.
  do {
    const water = [];

    colors.forEach(color => {
      for (let i = 0; i < CAPACITY; i++) {
        water.push(color);
      }
    });

    shuffle(water);

    tubes = [];

    for (let i = 0; i < colorCount; i++) {
      tubes.push(water.slice(i * 4, i * 4 + 4));
    }

    tubes.push([]);
    tubes.push([]);

  } while (
    tubes.some(t =>
      t.length === CAPACITY &&
      t.every(c => c === t[0])
    )
  );

  return tubes;
}

function saveGame() {
  try {
    localStorage.setItem("waterSortSave", JSON.stringify({
      level: state.level,
      tubes: state.tubes,
      moves: state.moves,
      history,
      initialTubes,
      completed
    }));
  } catch (error) {
    console.log("Could not save game.");
  }
}

function loadGame() {
  try {
    const saved = JSON.parse(
      localStorage.getItem("waterSortSave")
    );

    if (
      saved &&
      Number.isInteger(saved.level) &&
      saved.level >= 1 &&
      Array.isArray(saved.tubes) &&
      saved.tubes.length >= 5 &&
      saved.tubes.every(t =>
        Array.isArray(t) &&
        t.length <= CAPACITY &&
        t.every(c => COLORS.includes(c))
      ) &&
      Number.isInteger(saved.moves) &&
      saved.moves >= 0
    ) {
      state = {
        level: saved.level,
        tubes: saved.tubes,
        moves: saved.moves
      };

      history = Array.isArray(saved.history)
        ? saved.history
        : [];

      initialTubes = Array.isArray(saved.initialTubes)
        ? saved.initialTubes
        : JSON.parse(JSON.stringify(saved.tubes));

      completed = Boolean(saved.completed);

      return true;
    }
  } catch (error) {
    console.log("Starting a new puzzle.");
  }

  return false;
}

function startLevel(level) {
  state = {
    level,
    tubes: generatePuzzle(level),
    moves: 0
  };

  initialTubes = JSON.parse(
    JSON.stringify(state.tubes)
  );

  history = [];
  selectedTube = null;
  completed = false;

  document.getElementById("winOverlay")
    .classList.add("hidden");

  saveGame();
  render();
}

function formatLevel() {
  return "Level " + state.level;
}

function showToast(message) {
  const toast = document.getElementById("toast");

  toast.textContent = message;
  toast.classList.add("show");

  clearTimeout(showToast.timer);

  showToast.timer = setTimeout(() => {
    toast.classList.remove("show");
  }, 1800);
}

function render() {
  document.getElementById("level").textContent =
    formatLevel();

  document.getElementById("moveCount").textContent =
    state.moves;

  document.getElementById("undoBtn").disabled =
    history.length === 0 || completed;

  const container = document.getElementById("tubeContainer");

  container.innerHTML = state.tubes.map((tube, index) => {
    const layers = tube.map(color => `
      <div class="water-layer"
        style="--water-color:${color}">
      </div>
    `).join("");

    return `
      <button
        type="button"
        class="tube ${selectedTube === index ? "selected" : ""}"
        data-index="${index}"
        aria-label="Tube ${index + 1}, ${tube.length} water units"
        aria-pressed="${selectedTube === index}">

        <div class="liquid-stack">
          ${layers}
        </div>

      </button>
    `;
  }).join("");
}

function isSolved() {
  return state.tubes.every(tube => {
    return tube.length === 0 ||
      (
        tube.length === CAPACITY &&
        tube.every(color => color === tube[0])
      );
  });
}

function showWin() {
  completed = true;

  document.getElementById("finalMoves").textContent =
    state.moves;

  document.getElementById("winOverlay")
    .classList.remove("hidden");

  saveGame();
  render();
}

function saveHistory() {
  history.push({
    tubes: JSON.parse(JSON.stringify(state.tubes)),
    moves: state.moves
  });

  // Keep undo history manageable.
  if (history.length > 100) {
    history.shift();
  }
}


async function pourWater(from, to) {
  if (isPouring) return false;

  const source = state.tubes[from];
  const destination = state.tubes[to];

  if (!source.length || destination.length >= CAPACITY) {
    return false;
  }

  const color = source[source.length - 1];

  const destinationColor = destination.length
    ? destination[destination.length - 1]
    : null;

  if (
    destinationColor !== null &&
    destinationColor !== color
  ) {
    return false;
  }

  let count = 0;

  for (let i = source.length - 1; i >= 0; i--) {
    if (source[i] === color) {
      count++;
    } else {
      break;
    }
  }

  const amount = Math.min(
    count,
    CAPACITY - destination.length
  );

  const sourceElement = document.querySelector(
    `.tube[data-index="${from}"]`
  );

  const destinationElement = document.querySelector(
    `.tube[data-index="${to}"]`
  );

  if (!sourceElement || !destinationElement) {
    return false;
  }

  isPouring = true;

  const sourceRect = sourceElement.getBoundingClientRect();
  const destinationRect =
    destinationElement.getBoundingClientRect();

  const startX = sourceRect.left + sourceRect.width / 2;
  const startY = sourceRect.top + 20;

  const endX = destinationRect.left + destinationRect.width / 2;
  const endY = destinationRect.top + 20;

  


// Calculate the pouring direction.
const tiltDirection = endX > startX ? 18 : -18;

// Tilt the source tube around its bottom edge.
const tiltAnimation = sourceElement.animate(
  [
    {
      transform: "translateY(-12px) rotate(0deg)"
    },
    {
      transform: `translateY(-12px) rotate(${tiltDirection}deg)`
    }
  ],
  {
    duration: 650,
    easing: "ease-in-out",
    fill: "forwards"
  }
);

// Create an SVG layer for the curved water stream.
const svgNS = "http://www.w3.org/2000/svg";

const svg = document.createElementNS(svgNS, "svg");
svg.classList.add("pour-svg");

svg.setAttribute(
  "viewBox",
  `0 0 ${window.innerWidth} ${window.innerHeight}`
);

const path = document.createElementNS(svgNS, "path");

const dx = endX - startX;
const controlX = startX + dx / 2;
const controlY = Math.min(startY, endY) - 65;

const pathData =
  `M ${startX} ${startY} Q ${controlX} ${controlY} ${endX} ${endY}`;

path.setAttribute("d", pathData);
path.setAttribute("fill", "none");
path.setAttribute("stroke", color);
path.setAttribute("stroke-width", "9");
path.setAttribute("stroke-linecap", "round");

path.style.filter = `drop-shadow(0 0 5px ${color})`;

svg.appendChild(path);
document.body.appendChild(svg);

// Animate the curved stream.
const pathLength = path.getTotalLength();

path.style.strokeDasharray = pathLength;
path.style.strokeDashoffset = pathLength;

const flowAnimation = path.animate(
  [
    {
      strokeDashoffset: pathLength,
      opacity: 0
    },
    {
      strokeDashoffset: 0,
      opacity: 1
    },
    {
      strokeDashoffset: 0,
      opacity: 0
    }
  ],
  {
    duration: 650,
    easing: "ease-in-out",
    fill: "forwards"
  }
);

try {
  await Promise.all([
    tiltAnimation.finished,
    flowAnimation.finished
  ]);
} finally {
  svg.remove();
}


  // Move the actual water blocks.
  saveHistory();

  const poured = source.splice(
    source.length - amount,
    amount
  );

  destination.push(...poured);

  state.moves++;
  selectedTube = null;
  isPouring = false;

  render();
  saveGame();

  if (isSolved()) {
    setTimeout(showWin, 350);
  }

  return true;
}


  

async function selectTube(index) {
  if (isPouring) return;
  if (completed) return;

  if (selectedTube === null) {
    if (state.tubes[index].length === 0) {
      showToast("Select a tube with water first!");
      return;
    }

    selectedTube = index;
    render();
    return;
  }

  if (selectedTube === index) {
    selectedTube = null;
    render();
    return;
  }

const success = await pourWater(selectedTube, index);  
  if (!success) {
    if (state.tubes[index].length > 0) {
      selectedTube = index;
      showToast("Choose a matching color or empty tube!");
    } else {
      selectedTube = null;
      showToast("Cannot pour into that tube!");
    }

    render();
  }
}

// Tap a tube.
document.getElementById("tubeContainer")
  .addEventListener("click", event => {
    const tube = event.target.closest("button[data-index]");

    if (!tube) return;

    selectTube(Number(tube.dataset.index));
  });

// Undo previous move.
document.getElementById("undoBtn")
  .addEventListener("click", () => {
    if (isPouring) return;
    if (!history.length || completed) return;

    const previous = history.pop();

    state.tubes = previous.tubes;
    state.moves = previous.moves;

    selectedTube = null;

    render();
    saveGame();
    showToast("Move undone!");
  });

// Restart current puzzle.
document.getElementById("restartBtn")
  .addEventListener("click", () => {
    if (isPouring) return;
    state.tubes = JSON.parse(
      JSON.stringify(initialTubes)
    );

    state.moves = 0;
    history = [];
    selectedTube = null;
    completed = false;

    document.getElementById("winOverlay")
      .classList.add("hidden");

    render();
    saveGame();

    showToast("Puzzle restarted!");
  });

// Go to the next level.
document.getElementById("nextBtn")
  .addEventListener("click", () => {
    startLevel(state.level + 1);
  });

// Start or restore game.
if (!loadGame()) {
  startLevel(1);
} else {
  render();

  if (completed) {
    document.getElementById("winOverlay")
      .classList.remove("hidden");
  }
}

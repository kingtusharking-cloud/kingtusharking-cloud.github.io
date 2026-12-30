/* Tushar Singh portfolio. Plain JavaScript, no libraries. */
(function () {
  "use strict";

  document.documentElement.classList.add("js");

  const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* ---------- Mobile menu ---------- */
  const menuToggle = document.getElementById("menuToggle");
  const siteNav = document.getElementById("siteNav");

  function setMenu(open) {
    menuToggle.setAttribute("aria-expanded", String(open));
    siteNav.classList.toggle("open", open);
  }

  menuToggle.addEventListener("click", () => {
    setMenu(menuToggle.getAttribute("aria-expanded") !== "true");
  });

  siteNav.addEventListener("click", (event) => {
    if (event.target.closest("a")) setMenu(false);
  });

  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && siteNav.classList.contains("open")) {
      setMenu(false);
      menuToggle.focus();
    }
  });

  document.addEventListener("click", (event) => {
    if (!event.target.closest(".site-header")) setMenu(false);
  });

  /* ---------- Scroll: header, progress bar, timeline, active link ---------- */
  const header = document.getElementById("siteHeader");
  const progressBar = document.getElementById("progressBar");
  const timeline = document.getElementById("timeline");
  const navLinks = Array.from(siteNav.querySelectorAll("a"));
  const sections = navLinks.map((link) => document.querySelector(link.getAttribute("href")));
  let ticking = false;

  function onScroll() {
    const y = window.scrollY;
    const viewport = window.innerHeight;
    const scrollable = document.documentElement.scrollHeight - viewport;

    header.classList.toggle("scrolled", y > 20);
    progressBar.style.transform = "scaleX(" + (scrollable > 0 ? Math.min(y / scrollable, 1) : 0) + ")";

    if (timeline) {
      const box = timeline.getBoundingClientRect();
      const fill = box.height > 0
        ? Math.min(Math.max((viewport * 0.65 - box.top) / box.height, 0), 1)
        : 0;
      timeline.style.setProperty("--fill", fill.toFixed(3));
    }

    let current = -1;
    sections.forEach((section, index) => {
      if (section && section.getBoundingClientRect().top <= viewport * 0.4) current = index;
    });
    // At the very bottom, always mark the last section
    if (scrollable > 0 && y >= scrollable - 2) current = sections.length - 1;

    navLinks.forEach((link, index) => {
      if (index === current) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    });

    ticking = false;
  }

  function requestScrollUpdate() {
    if (!ticking) {
      ticking = true;
      window.requestAnimationFrame(onScroll);
    }
  }

  window.addEventListener("scroll", requestScrollUpdate, { passive: true });
  window.addEventListener("resize", requestScrollUpdate);
  onScroll();

  /* ---------- Reveal on scroll and score count-up ---------- */
  function countUp(element) {
    const target = parseFloat(element.dataset.count);
    const decimals = Number(element.dataset.decimals || 0);
    const suffix = element.dataset.suffix || "";
    const duration = 1200;
    let start = null;

    function frame(time) {
      if (start === null) start = time;
      const t = Math.min((time - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      element.textContent = (target * eased).toFixed(decimals) + suffix;
      if (t < 1) window.requestAnimationFrame(frame);
    }
    window.requestAnimationFrame(frame);
  }

  const revealItems = document.querySelectorAll(".reveal");

  if ("IntersectionObserver" in window) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add("visible");
        if (!reducedMotionQuery.matches) entry.target.querySelectorAll("[data-count]").forEach(countUp);
        observer.unobserve(entry.target);
      });
    }, { threshold: 0.15 });

    revealItems.forEach((item) => observer.observe(item));
  } else {
    revealItems.forEach((item) => item.classList.add("visible"));
  }

  /* ---------- Chessboard: playable knight and knight's tour ---------- */
  const board = document.getElementById("board");
  const knight = document.getElementById("knight");
  const trail = document.getElementById("trail");
  const tourButton = document.getElementById("tourButton");
  const resetButton = document.getElementById("resetButton");
  const chessStatus = document.getElementById("chessStatus");

  const SIZE = 8;
  const START = 62; // g1. Squares are numbered 0 to 63 from the top left (a8).
  const JUMPS = [[1, 2], [2, 1], [2, -1], [1, -2], [-1, -2], [-2, -1], [-2, 1], [-1, 2]];
  const TOUR_LABEL = tourButton.textContent;

  const squares = [];
  let position = START;
  let path = [START];
  let timer = null;

  const column = (i) => i % SIZE;
  const row = (i) => Math.floor(i / SIZE);
  const squareName = (i) => "abcdefgh"[column(i)] + (SIZE - row(i));

  function movesFrom(i) {
    return JUMPS
      .map(([dx, dy]) => [column(i) + dx, row(i) + dy])
      .filter(([x, y]) => x >= 0 && x < SIZE && y >= 0 && y < SIZE)
      .map(([x, y]) => y * SIZE + x);
  }

  function render() {
    const legal = timer ? [] : movesFrom(position);
    const visited = new Set(path);

    squares.forEach((square, i) => {
      const isLegal = legal.includes(i);
      square.classList.toggle("legal", isLegal);
      square.classList.toggle("visited", visited.has(i));
      square.tabIndex = isLegal ? 0 : -1;
      square.setAttribute("aria-disabled", String(!isLegal));
      square.setAttribute("aria-label",
        (isLegal ? "Move knight to " : "") + squareName(i) + (i === position ? ", knight is here" : ""));
    });

    knight.style.transform = "translate(" + column(position) * 100 + "%, " + row(position) * 100 + "%)";
    trail.setAttribute("points", path.map((i) => (column(i) + 0.5) + "," + (row(i) + 0.5)).join(" "));
  }

  function announce() {
    const count = new Set(path).size;
    chessStatus.textContent = count === SIZE * SIZE
      ? "Tour complete: all 64 squares visited."
      : "Knight on " + squareName(position) + ". " + count + " of 64 squares visited.";
  }

  function moveTo(i) {
    position = i;
    path.push(i);
    render();
  }

  /* Warnsdorff's rule (try the most restricted square first) with bounded backtracking */
  function findTour(start) {
    const MAX_STEPS = 200000;
    const seen = new Array(SIZE * SIZE).fill(false);
    const route = [start];
    let steps = 0;
    seen[start] = true;
    const degree = (i) => movesFrom(i).filter((n) => !seen[n]).length;

    function search(current) {
      if (route.length === SIZE * SIZE) return true;
      steps += 1;
      if (steps > MAX_STEPS) return false;
      const next = movesFrom(current)
        .filter((n) => !seen[n])
        .sort((a, b) => degree(a) - degree(b));

      for (const n of next) {
        seen[n] = true;
        route.push(n);
        if (search(n)) return true;
        seen[n] = false;
        route.pop();
        if (steps > MAX_STEPS) return false;
      }
      return false;
    }

    return search(start) ? route : null;
  }

  function stopTour() {
    window.clearInterval(timer);
    timer = null;
    tourButton.textContent = TOUR_LABEL;
  }

  function startTour() {
    const route = findTour(position);
    if (!route) {
      chessStatus.textContent = "Could not find a complete tour from " + squareName(position) + ". Try another square.";
      return;
    }
    path = [position];

    if (reducedMotionQuery.matches) {
      // Show the finished tour without animating it
      path = route;
      position = route[route.length - 1];
      render();
      announce();
      return;
    }

    let step = 1;
    tourButton.textContent = "Stop the tour";
    chessStatus.textContent = "Touring the board.";
    timer = window.setInterval(() => {
      moveTo(route[step]);
      step += 1;
      if (step === route.length) {
        stopTour();
        render();
        announce();
      }
    }, 300);
    render();
  }

  for (let i = 0; i < SIZE * SIZE; i += 1) {
    const square = document.createElement("button");
    square.type = "button";
    square.className = "square" + ((row(i) + column(i)) % 2 === 0 ? " light" : "");
    square.addEventListener("click", (event) => {
      if (timer || !movesFrom(position).includes(i)) return;
      moveTo(i);
      announce();
      // Keyboard users: carry focus on to the next possible move
      if (event.detail === 0) {
        const next = board.querySelector(".square.legal");
        if (next) next.focus();
      }
    });
    squares.push(square);
    board.appendChild(square);
  }

  tourButton.addEventListener("click", () => {
    if (timer) {
      stopTour();
      render();
      announce();
    } else {
      startTour();
    }
  });

  resetButton.addEventListener("click", () => {
    stopTour();
    position = START;
    path = [START];
    render();
    chessStatus.textContent = "Board reset. Knight on g1.";
  });

  render();

  /* ---------- Footer year ---------- */
  document.getElementById("year").textContent = new Date().getFullYear();
})();

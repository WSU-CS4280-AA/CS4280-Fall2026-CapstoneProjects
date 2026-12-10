// CS 4280 Capstone Showcase: shell.
// Renders the home page and the project pages from src/data/projects.json, and
// runs the selected project in a same-origin iframe once the visitor launches it.

import "@fontsource-variable/inter";
import "@fontsource-variable/jetbrains-mono";
import "./style.css";
import data from "../data/projects.json";

const { course, projects } = data;
const $ = (sel) => document.querySelector(sel);

/** Small element helper: h("p", { class: "x" }, "text", child, ...) */
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "style" && typeof v === "object") Object.assign(el.style, v);
    else if (k.startsWith("--")) el.style.setProperty(k, v);
    else el.setAttribute(k, v === true ? "" : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

const number = (i) => String(i + 1).padStart(2, "0");
const surnames = (team) => team.map((p) => p.name.split(" ").slice(-1)[0]).join(" · ");
const initials = (name) =>
  name
    .split(/[\s-]+/)
    .filter(Boolean)
    .map((w) => w[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

/* ---------- WebGPU check ---------- */

const webgpu = (async () => {
  if (!("gpu" in navigator)) return false;
  try {
    return Boolean(await navigator.gpu.requestAdapter());
  } catch {
    return false;
  }
})();

/* ---------- Static course text ---------- */

for (const el of document.querySelectorAll("[data-course]")) {
  el.textContent = course[el.dataset.course] ?? "";
}

$("#stats").append(
  ...course.stats.map((s) => h("div", {}, h("dd", {}, s.value), h("dt", {}, s.label))),
);

const moduleTitle = Object.fromEntries(course.modules.map((m) => [m.n, m.title]));

$("#modules").append(
  ...course.modules.map((m) =>
    h(
      "li",
      { id: `m${m.n}` },
      h("span", { class: "module-n" }, `M${m.n}`),
      h("h3", {}, m.title),
      h("p", {}, m.text),
    ),
  ),
);

$("#project-grid").append(
  ...projects.map((p, i) =>
    h(
      "li",
      { class: "card", "--accent": p.accent },
      h(
        "a",
        { href: `#/p/${p.slug}` },
        h(
          "div",
          { class: "card-media" },
          h("img", { src: p.poster, alt: "", loading: i < 2 ? "eager" : "lazy" }),
          h("span", { class: "card-open" }, "Open scene →"),
        ),
        h(
          "div",
          { class: "card-meta" },
          h("span", { class: "card-num" }, `${number(i)} / ${number(projects.length - 1)}`),
          h("span", { class: "card-team" }, surnames(p.team)),
        ),
        h("h3", {}, p.title),
        h("p", {}, p.tagline),
      ),
    ),
  ),
);

$("#switcher").append(
  ...projects.map((p) =>
    h(
      "a",
      { href: `#/p/${p.slug}`, "data-slug": p.slug, "--dot": p.accent },
      h("span", { class: "dot", "aria-hidden": "true" }),
      p.title,
    ),
  ),
);

/* ---------- The scene frame ---------- */

const frame = $("#frame");
const poster = $("#frame-poster");
const cover = $("#frame-cover");
const statusEl = $("#frame-status");
const stage = $("#stage");
const stopBtn = $("#stop");
const fullBtn = $("#fullscreen");
let current = null;

function setStatus(text, live = false) {
  statusEl.textContent = text;
  statusEl.classList.toggle("live", live);
}

/** Tear down the running scene, if any, so its GPU device and loops go away. */
function stopScene() {
  frame.querySelector("iframe")?.remove();
  frame.querySelector(".frame-loading")?.remove();
  poster.hidden = false;
  cover.hidden = false;
  stopBtn.hidden = true;
  fullBtn.hidden = true;
  setStatus("Not running");
  if (document.fullscreenElement) document.exitFullscreen();
}

function launchScene() {
  if (!current) return;
  stopScene();
  cover.hidden = true;

  const loading = h("div", { class: "frame-loading" }, "Loading scene");
  const iframe = h("iframe", {
    src: current.page,
    title: `${current.title}, live WebGPU scene`,
    allow: "fullscreen; pointer-lock; gamepad",
    allowfullscreen: true,
  });
  iframe.addEventListener("load", () => {
    poster.hidden = true;
    loading.classList.add("done");
    setTimeout(() => loading.remove(), 600);
    // Hand keyboard focus to the scene so WASD and friends work right away.
    iframe.contentWindow?.focus();
    setStatus("Running live in your browser", true);
  });
  frame.append(iframe, loading);
  stopBtn.hidden = false;
  fullBtn.hidden = false;
  setStatus("Loading");
}

$("#launch").addEventListener("click", launchScene);
stopBtn.addEventListener("click", stopScene);
fullBtn.addEventListener("click", () => {
  if (document.fullscreenElement) document.exitFullscreen();
  else stage.requestFullscreen?.();
  frame.querySelector("iframe")?.contentWindow?.focus();
});
// Clicking anywhere on a running scene gives it the keyboard back.
frame.addEventListener("pointerdown", () => frame.querySelector("iframe")?.contentWindow?.focus());

/* ---------- Project page ---------- */

function renderProject(p) {
  const i = projects.indexOf(p);
  current = p;
  document.body.style.setProperty("--accent", p.accent);
  document.title = `${p.title} · ${course.code} Capstone Showcase`;

  for (const a of document.querySelectorAll("#switcher a")) {
    if (a.dataset.slug === p.slug) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  }

  poster.src = p.poster;
  $("#guide-start").textContent = p.start;
  $("#project-number").textContent = `Project ${number(i)}`;
  $("#project-title").textContent = p.title;
  $("#project-tagline").textContent = p.tagline;
  $("#project-premise").textContent = p.premise;

  const controlRow = (c) =>
    h(
      "li",
      {},
      h(
        "span",
        { class: "keys" },
        c.keys.map((k) => (c.panel ? h("span", { class: "panel-item" }, k) : h("kbd", {}, k))),
      ),
      h("span", { class: "action" }, c.action),
    );
  const panel = p.controls.filter((c) => c.panel);
  $("#project-controls").replaceChildren(...p.controls.filter((c) => !c.panel).map(controlRow));
  $("#panel-controls").replaceChildren(...panel.map(controlRow));
  $("#panel-section").hidden = !panel.length;
  $("#guide-note").hidden = !p.needsKeyboard;

  $("#project-tech").replaceChildren(
    ...p.techniques.map((t, n) =>
      h(
        "li",
        {},
        h("span", { class: "tech-n" }, number(n)),
        h("h3", {}, t.name),
        h("p", {}, t.detail),
        h(
          "p",
          { class: "tech-tags" },
          t.modules.map((m) =>
            h("a", { href: `#/course/m${m}`, title: moduleTitle[m] }, `M${m} · ${moduleTitle[m]}`),
          ),
        ),
      ),
    ),
  );

  $("#project-team").replaceChildren(
    ...p.team.map((m) =>
      h(
        "li",
        { class: "person" },
        h(
          "span",
          { class: "avatar", "aria-hidden": "true" },
          m.photo ? h("img", { src: m.photo, alt: "" }) : initials(m.name),
        ),
        h("p", { class: "person-name" }, m.name),
        h("p", { class: "person-role" }, m.role),
        m.links?.length
          ? h(
              "p",
              { class: "person-links" },
              m.links.map((l) => h("a", { href: l.url, target: "_blank", rel: "noopener" }, `${l.label} ↗`)),
            )
          : null,
      ),
    ),
  );

  const short = p.commit.slice(0, 7);
  $("#project-source").replaceChildren(
    "Source: ",
    h("a", { href: `${p.repo}/tree/${p.commit}`, target: "_blank", rel: "noopener" }, "the team's repository"),
    " at commit ",
    h("code", {}, short),
    ". Shown as submitted; any changes made for this page are listed in the repository's SHOWCASE.md.",
  );

  stopScene();
  webgpu.then((ok) => {
    $("#frame-nogpu").hidden = ok;
    $("#launch").hidden = !ok;
    $("#frame-touch").hidden = !ok || !current?.needsKeyboard;
    if (!ok) setStatus("WebGPU not available");
  });
}

/* ---------- Routing ---------- */

function route() {
  const hash = location.hash.replace(/^#/, "") || "/";
  const match = hash.match(/^\/p\/([\w-]+)/);
  const project = match && projects.find((p) => p.slug === match[1]);

  document.body.dataset.page = project ? "project" : "home";
  $('[data-view="home"]').hidden = Boolean(project);
  $('[data-view="project"]').hidden = !project;
  for (const a of document.querySelectorAll(".topnav a")) a.removeAttribute("aria-current");

  if (project) {
    renderProject(project);
    $('[data-nav="projects"]').setAttribute("aria-current", "true");
    window.scrollTo({ top: 0, behavior: "instant" });
    return;
  }

  current = null;
  stopScene();
  document.body.style.removeProperty("--accent");
  document.title = `${course.code} Capstone Showcase · Real-time WebGPU scenes built by students`;
  if (hash.startsWith("/course")) {
    $('[data-nav="course"]').setAttribute("aria-current", "true");
    const target = document.getElementById(hash.split("/")[2] ?? "") ?? $("#course");
    for (const li of document.querySelectorAll("#modules li")) li.classList.toggle("hit", li === target);
    requestAnimationFrame(() => target.scrollIntoView({ block: target.id === "course" ? "start" : "center" }));
  } else if (hash === "/projects") {
    $('[data-nav="projects"]').setAttribute("aria-current", "true");
    requestAnimationFrame(() => $("#projects").scrollIntoView());
  } else {
    $('[data-nav="projects"]').setAttribute("aria-current", "true");
    window.scrollTo({ top: 0, behavior: "instant" });
  }
}

window.addEventListener("hashchange", route);

// The hash is the route, so the skip link moves focus itself instead of setting it.
$(".skip").addEventListener("click", (e) => {
  e.preventDefault();
  $("#main").focus();
});

// Following a home-page link again fires no hashchange, so scroll there anyway.
document.addEventListener("click", (e) => {
  const href = e.target.closest?.("a")?.getAttribute("href");
  if (href?.startsWith("#/") && href === location.hash && !href.startsWith("#/p/")) route();
});

route();

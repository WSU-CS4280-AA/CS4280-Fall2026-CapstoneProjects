import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

const root = path.dirname(fileURLToPath(import.meta.url));

// Every project page, keyed by project id. These ids match src/data/projects.json.
// To add a project: copy its repo snapshot into projects/<id>/ and add a line here.
const projectPages = {
  group1: "projects/group1/src/assignments/a7-capstone/index.html",
  group2: "projects/group2/src/assignments/A7-Capstone/index.html",
  group3: "projects/group3/src/assignments/a7-capstone/index.html",
  group4: "projects/group4/src/assignments/a7-capstone/index.html",
};

/** The project id ("group1", ...) a file belongs to, or null for the shell. */
function projectOf(file) {
  const match = file?.replaceAll("\\", "/").match(/\/projects\/([^/]+)\//);
  return match ? match[1] : null;
}

/**
 * Lets each student project keep its code exactly as written:
 *  - "@/..." imports resolve to that project's own src/ (each repo had its own "@").
 *  - "/style.css" in a project page points to that project's own style.css.
 *  - each project page gets a small stylesheet so its canvas fills the frame.
 */
function studentProjects() {
  return {
    name: "student-projects",
    enforce: "pre",

    async resolveId(source, importer) {
      if (!source.startsWith("@/")) return null;
      const project = projectOf(importer);
      if (!project) return null;
      const target = path.join(root, "projects", project, "src", source.slice(2));
      return this.resolve(target, importer, { skipSelf: true });
    },

    transformIndexHtml: {
      order: "pre",
      handler(html, ctx) {
        const file = ctx.filename ?? path.join(root, ctx.path);
        const project = projectOf(file);
        if (!project) return html;
        const projectStyle = path
          .relative(path.dirname(file), path.join(root, "projects", project, "src/style.css"))
          .replaceAll("\\", "/");
        return html
          .replace(/href="\/style\.css"/g, `href="${projectStyle}"`)
          .replace("</head>", `  <link rel="stylesheet" href="/src/frames/${project}.css" />\n</head>`);
      },
    },

    // Group 1 loads droidShaders.wgsl at run time with fetch(new URL(..., import.meta.url)),
    // which Vite can't see. Ship it next to the built scripts so the fetch finds it.
    generateBundle() {
      this.emitFile({
        type: "asset",
        fileName: "assets/droidShaders.wgsl",
        source: readFileSync(
          path.join(root, "projects/group1/src/assignments/a7-capstone/droidShaders.wgsl"),
          "utf8",
        ),
      });
    },
  };
}

export default defineConfig({
  root,
  plugins: [studentProjects()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
    chunkSizeWarningLimit: 4000,
    rollupOptions: {
      input: {
        index: path.join(root, "index.html"),
        ...Object.fromEntries(
          Object.entries(projectPages).map(([id, page]) => [id, path.join(root, page)]),
        ),
      },
    },
  },
});

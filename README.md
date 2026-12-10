# CS 4280 Capstone Showcase

A one-page site that shows the CS 4280 capstone projects, running live in the
browser with WebGPU. It's one Vite project that builds one static site.

## Run it

```sh
npm install
npm run dev       # http://localhost:5173
npm run build     # builds the site into dist/
npm run preview   # serves dist/ locally
```

WebGPU needs a recent Chrome or Edge. Browsers allow it on `localhost` and on
HTTPS only.

## Layout

```
index.html             the showcase page
src/shell/             its script (main.js) and styles (style.css)
src/data/projects.json all text on the site: course blurb, projects, teams, controls
src/frames/groupN.css  makes each project's canvas fill the frame
public/posters/        cover image for each project (1600 × 900 JPEG)
projects/groupN/       each team's code, as submitted (see SHOWCASE.md)
vite.config.js         builds the showcase and all project pages together
netlify.toml           Netlify build settings
```

Each project runs in a same-origin iframe, so each keeps its own page, CSS, and
global state. It doesn't load until the visitor presses **Launch scene**, and
**Stop** removes it so its GPU work stops.

## Common edits

- **Text, team names, roles, controls:** edit `src/data/projects.json`.
  Add a `"photo"` to a team member (an image in `public/people/`) to show it in
  place of their initials, and `"links": [{ "label": "GitHub", "url": "..." }]`
  for their links.
- **Controls:** add `"panel": true` to a control that is in the scene's own panel
  rather than on the keyboard or mouse. Set `"needsKeyboard": true` on a project
  that can't be played by touch; phones then show a "Best on a computer" note.
- **Techniques:** each project lists 6–8 entries as
  `{ "name", "detail", "modules": ["08"] }`. The module numbers must match
  `course.modules` in the same file, which follows `lecture-notes/m01`–`m13`.
  Only list what the code actually does.
- **Add a project next year:** copy the scene into `projects/<id>/`, add its
  page to `projectPages` in `vite.config.js`, add an entry to `projects.json`,
  add `src/frames/<id>.css`, and add a poster to `public/posters/`.
- **Change a student's code:** keep each change small, mark it with a
  `Showcase:` comment, and list it in `SHOWCASE.md`.

## Deploy

Connect the repository to Netlify. `netlify.toml` sets the build command and
publish folder, so there is nothing else to configure.

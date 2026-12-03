# Dudu Editor: notes for Claude

Dudu Editor is a video editor for short vertical videos. It runs on this Mac at http://localhost:5180 (`npm run editor`), and its videos are made with Remotion. The person using it may not be a developer: write in plain language, no jargon, no em dashes.

## Setting it up
If the person asks to set it up, or `node_modules` is missing, follow SETUP.md step by step.

## Read before every request
1. **EDITOR_RULES.md**: how the editor must always work, whoever uses it (keep their edits, do every item of a request, storyboard and montage rules, quality check).
2. **preferences/<user>.md**: the person's own style (the user is set in editor.config.json). EDITOR_RULES.md wins on how to work; the preferences win on style.
3. **storyboard/storyboard_best_practices.md** before any storyboard.

## How requests work
- The **Ask Claude** button, the Storyboard and the Montage save requests in `projects/<name>/requests.json`.
- Route A: the editor runs them itself with Claude Code in this folder (`editor/server/requests.ts`). Route B: they wait until the person pastes the "do my requests" prompt from the editor in Claude Code Desktop (the Code tab of the Claude desktop app) on this folder; then read every open request in `projects/*/requests.json`, do each one, and mark it done the way requests.ts does.
- A "batch" request holds several items: do every one and say how many you did. Finish with one short plain sentence for the person.

## Never break these
- Never delete or change the person's own media files. Copy what you need into `public/media/`.
- Keep every edit the person made by hand. Reload `projects/<name>/project.json` right before writing it, and write it in one go.
- Ask before installing anything, and before anything that costs money (say the price). Use only the tools ticked in the video's plan.json "providers".
- Never ask for, print or store an API key or a password. Keys live in `~/.zshenv`.

## Where things are
- Editor page: `editor/src` (App.tsx, Workflow.tsx = Plan and Storyboard, Library.tsx = Build panel, TimelinePanel.tsx, Inspector.tsx, Setup.tsx). Its local server: `editor/server` (api.ts, requests.ts).
- Video code (Remotion): `src` (Timeline.tsx, schema.ts, graphics/, effects/, brand.ts with the safe zones). Library of every animation: `ANIMATION_LIBRARY.md` (the Build tab and 📚 Library read it).
- Projects: `projects/<name>/` (project.json, plan.json, storyboard.md, requests.json). Exports: `exports/<name>/`.
- Tools the person added: `custom_tools.json`, scripts in `scripts/tools/` (how to write one: `scripts/tools/README.md`).
- Free sounds, music and pictures: `python3 scripts/openverse.py search audio|images "<words>"`, then `get audio|images <number>` (safe licences only; credit line in public/openverse/SOURCES.md).

## How to test a change
- `npm run typecheck` must end with no error. Then open the editor and check the change in the real page.
- Never change code while an export is running.

## Change log
What the editor can do is described in README.md ("How it works") and in the editor's own Help (the ? button). Changes made to this copy are added here, newest last, one dated line each (what changed and where).
- Version 1.0: first public version.
- 2026-12-01: the cover is a 1 second block in front of 0:00 on the timeline (layers at -1 to 0 s, never part of the video, saved as the cover picture on export; editor/src/CoverStudio.tsx, editor/server/cover.ts, scripts/cover_cutout.swift). Cover tab replaces the old cover buttons. Ask Claude has three choices: Selected element(s), Other video change, Cover picture. Make my cover with AI: Title, Subtitle, Little icon, Other requests, paste pictures. French words in editor/src/i18n_fr/cover.ts.
- 2026-12-01: My projects cards show each video's cover (GET /api/project-cover in editor/server/cover.ts; Projects.tsx); Duplicate names the copy <name>_v2, _v3. Settings shows its two main tabs as big cards, Editor language sits inside Your personal preferences (Settings.tsx). A picture dropped on a video row of the Build timeline becomes a video part of its own (3 s, like a clip; src/tracks/VideoTrack.tsx, TimelinePanel.tsx), on any other row it stays a picture over part of the screen.

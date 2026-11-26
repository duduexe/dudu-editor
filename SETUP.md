# Set up Dudu Editor on a Mac

For Claude: follow these steps one by one for the person in front of you. They may not be a developer and may never have used the Terminal: use plain words, one step at a time, and wait for them when a step needs their hands. Check first, and only install what is missing. Ask them before every install and say in plain words what it is for and how long it takes. Never delete or change their files. Never ask for, print or store a password or an API key.

You may be running in **Claude Code Desktop** (the Code tab of the Claude desktop app, opened on this folder) or in **Claude Code in the Terminal**. Both work, and they are the only two ways this editor supports. You run the commands yourself; the person only says yes, types their Mac password when Homebrew asks for it, and signs in once.

## 1. Check what is there
Run each line and note what is missing:
- `sw_vers -productVersion` (macOS; the editor needs a Mac for now)
- `xcode-select -p` (Apple's Command Line Tools; a new Mac often has none, see 3a)
- `node --version` (needs 18 or newer: runs the editor)
- `ffmpeg -version` (makes the app icon, reads sound levels and video sizes)
- `~/.local/bin/claude --version || claude --version` (the Terminal version of Claude Code, only needed for route A in step 2)
- `python3 --version` (only for the optional extras in step 5)
- `pwd` and `ls` (you should be inside the editor folder: it has package.json, SETUP.md and the `editor` folder)

Then tell them in two or three plain lines what is already there, what you will install, and why.

## 2. How Claude will work with the editor (ask them)
The editor has an "Ask Claude" button. Claude can answer it in two ways. Explain both in plain words and ask which one they want (they can change it later in the editor, Setup tab):
- **A. Claude works by itself on this Mac (recommended).** The editor starts Claude Code in the background each time they press a button; the answer comes back into the editor by itself. Needs the Terminal version of Claude Code and one sign-in (step 3d). Uses their normal Claude plan.
- **B. Claude Code Desktop.** Requests wait in the editor; the editor gives them a short "do my requests" prompt (Copy button) to paste in the Code tab of the Claude desktop app, opened on this folder. Claude does them there. Nothing more to install for requests (a paid tool with a key still needs the Terminal version of Claude Code).
- **Both.** The editor asks each time which one to use. Like A, it needs the Terminal version of Claude Code and one sign-in.

Both need a Claude plan that includes Claude Code (Pro, Max, Team or Enterprise; not the free plan). No API key is needed for either route.

## 3. Install what is missing (ask first each time)
Do these in this order. Say how long each takes before you start, so they do not think it is stuck.

### 3a. Apple's Command Line Tools (a new Mac often does not have them)
- Check: `xcode-select -p`. If it prints a folder, they are there: go to 3b.
- If not: they are Apple's free basic tools (Homebrew and Node need them). Ask, then run `xcode-select --install`. This opens an **Apple window**; it does not install anything by itself. Tell them: "A window from Apple opened (it may be behind other windows). Click Install, then Agree. It takes 5 to 15 minutes. Tell me when it says the software was installed."
- Check again with `xcode-select -p` before going on. Do not run `python3` or `git` before this is done: on a new Mac they only open the same Apple window again.

### 3b. Homebrew (only if Node.js or ffmpeg is missing)
- Check: `/opt/homebrew/bin/brew --version || /usr/local/bin/brew --version`
- If missing, it needs the Mac password, which you cannot type for them. Open a Terminal window with the official line already running:
  `osascript -e 'tell application "Terminal" to activate' -e 'tell application "Terminal" to do script "/bin/bash -c \"$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)\""'`
  Tell them: "Type your Mac password (nothing shows while you type) and press Enter. If it asks to press Enter or Return to continue, press it. Tell me when it says Installation successful." Then wait.
- After Homebrew is installed, your own command window does not know where it is yet. Start every following command with the Homebrew setup line, in the same command:
  `eval "$(/opt/homebrew/bin/brew shellenv 2>/dev/null || /usr/local/bin/brew shellenv)" && <command>`
  (Apple chip Macs use /opt/homebrew, older Intel Macs /usr/local.)
- So their own Terminal and the editor icon find it too, ask, then add it to `~/.zprofile` (only if it is not there yet): `grep -q "brew shellenv" ~/.zprofile 2>/dev/null || echo 'eval "$(/opt/homebrew/bin/brew shellenv)"' >> ~/.zprofile` (on an Intel Mac, `/usr/local/bin/brew`).

### 3c. Node.js and ffmpeg
- Node.js: `brew install node` (about 2 minutes)
- ffmpeg: `brew install ffmpeg` (about 3 to 5 minutes)

### 3d. Claude Code in the Terminal (route A only)
The Claude desktop app keeps its own copy of Claude Code hidden inside itself, which the editor cannot use, so route A needs the Terminal version too, even for people who use the desktop app. It uses the same Claude account.
- If `claude --version` failed in step 1: explain this in one or two sentences and ask "May I install the Terminal version of Claude Code? It is Anthropic's official installer and takes about a minute." On yes: `curl -fsSL https://claude.ai/install.sh | bash`
- Check: `~/.local/bin/claude --version` shows a version number. If not, run `~/.local/bin/claude doctor` and explain what it says in plain words.
- Signed in? `~/.local/bin/claude -p "Reply with the word ok" --output-format json`. If the answer contains "ok", it is done.
- If it says not logged in, the person signs in once. Open a Terminal window for them with Claude already started:
  `osascript -e 'tell application "Terminal" to activate' -e 'tell application "Terminal" to do script "~/.local/bin/claude"'`
  Then guide them, one line at a time:
  1. "A Terminal window opened. If it asks about a theme or trusting the folder, press Enter."
  2. "Choose to log in with your Claude account. A browser page opens: log in and press Authorize."
  3. "Back in the Terminal, when you see a box where you can type, type /exit and press Enter. You can close that window."
  4. Wait until they say it is done, then run the check line again.
- If the sign-in says their plan does not include Claude Code, tell them plainly: they can still use route B with a plan that includes it, or edit by hand without Claude.

## 4. The editor itself
- In this folder: `npm install` (downloads the parts the editor is built from, about 400 MB, 1 to 3 minutes). Run it with the Homebrew line in front if you installed Homebrew in this session.
- Check: `npm run typecheck` ends with no error.
- If npm says it skipped install scripts (newer npm versions ask first), approve the two the editor needs and install again: `npm install-scripts approve esbuild fsevents && npm install`.
- Test an export once, so the video engine downloads its small browser now rather than during their first real export (about 100 MB, 1 minute): `node scripts/export.mjs timeline.json --draft`. A file `exports/<date>_timeline_draft_v01.mp4` should appear; open it for them.
- The app icon: `zsh scripts/make_app.sh` puts "Dudu Editor" in the Applications folder of their home folder and on the Desktop. The icon opens the editor in Google Chrome as its own window if Chrome is there, otherwise in their usual browser.
- Or start it by hand: double-click `Start Dudu Editor.command` in this folder (the first time, macOS may block it: right-click it, then Open on older macOS; on macOS 15 and newer, System Settings › Privacy & Security › Open Anyway), or run `npm run editor` and open http://localhost:5180

## 5. Optional extras (offer them, all free)
Say what each one gives and its size, and install only what they want:
- **Speech-to-text on this Mac** (automatic captions from what they say, about 1 GB, 5 to 10 minutes, nothing leaves the Mac): `zsh scripts/setup_transcribe_mac.sh`. Needs Python 3.10 or newer (`brew install python@3.12` if `python3 --version` is older).
- **Face tracking** (zoom cuts on the face, captions just under the face): `python3 -m pip install --user opencv-python numpy` (about 100 MB).
- **Free sounds and music**: nothing to install. Claude finds free ones with safe licences when asked (`python3 scripts/openverse.py search audio "<words>"`).

## 6. Check, then a first video
- Open the editor for them: `open ~/"Applications/Dudu Editor.app"` (or the Desktop icon).
- Ask them to open the **Setup** tab: every line they need should have a green tick. They choose route A, B or Both there (the same choice as step 2).
- Ask them to make a first video: in the project menu at the top (next to **My projects**) choose **+ New project…**, then **Create**, then **Add media** to bring in a clip. Then press **Ask Claude** with a small request (for example "add a title at the start"). With route A the answer comes back by itself in about a minute; with route B they paste the short prompt the editor gives them (Copy button) in the Code tab of the Claude desktop app.
- Tell them in one plain sentence what you installed, that from now on they open the editor with its icon (no Terminal needed), and where their videos are saved (the `projects` folder; finished videos in `exports`).

## Adding their own paid tools (only if they ask)
Pictures, videos, voices or music from a paid service (for example a picture generator) are added by the person in the editor: at the bottom of the **Setup** tab, **Add a tool from another company, with a key**: the name, the address of the company's API documentation, the key, and what it makes. The tool then shows up in every place where a tool is picked (each video's plan, Settings, the cover maker). With route A and a video open, the script is written by itself; otherwise they press **Write its script with Claude** on the tool's card, or paste the line the card gives in a Terminal: Claude writes `scripts/tools/<id>.mjs` by following `scripts/tools/README.md`, without any paid call. Keys are saved only in `~/.zshenv` on their Mac, never in this folder. Every paid run asks the person first, with the price.

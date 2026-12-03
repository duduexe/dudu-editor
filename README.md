# Dudu Editor

A video editor for short vertical videos (reels, TikToks, Shorts) that runs on your own Mac, in your browser. You edit on a timeline like in any editor, and you can ask Claude to do the work for you: plan the video, write the storyboard, cut the silences, add captions, titles, animations, transitions and sounds. Over 350 ready-made animations and effects are inside, the same ones as in the [Reel Library](https://duduexe.github.io/ai-lab/06_reel_library/).

Your videos stay on your Mac. Claude works through your own Claude plan. No API key and no paid tool is needed.

**Guides (PDF, English and French):** setup and how to make your first video, with pictures, on the [download page](https://duduexe.github.io/ai-lab/10_dudu_editor/). The editor itself can be switched to French in **Settings**.

## What you need
- A Mac.
- A Claude plan that includes Claude Code (Pro, Max, Team or Enterprise). No API key.
- The Claude desktop app ([claude.com/download](https://claude.com/download)), signed in. You do not need to know the Terminal.
- About 2 GB of free space (more if you add speech-to-text).

## Get it
- Press the green **Code** button on this page, then **Download ZIP**. Open the zip and move the folder into your home folder (for example `/Users/yourname`). It may be called `dudu-editor-main`: you can rename it to `dudu-editor`, but do it before the setup and do not move or rename it afterwards (the app icon would stop working).
- Or let Claude do it: in the Claude desktop app, open **Code**, choose your home folder and paste:
  > Download Dudu Editor from https://github.com/duduexe/dudu-editor into my home folder, then set it up by following its SETUP.md. Ask me before you install anything.

## Set it up (about 15 to 30 minutes)
1. Put the folder in your home folder (skip this if Claude downloaded it).
2. Open the Claude desktop app and go to **Code**. Choose the `dudu-editor` folder as the folder to work in.
3. Paste this and press Enter:

   > Set up Dudu Editor by following SETUP.md. Ask me before you install anything.

4. Claude checks your Mac, asks before each install, and asks how you want to work with Claude (step 2 of SETUP.md).
5. At the end, open **Dudu Editor** from your Desktop or Applications.

Already use Claude Code in the Terminal? Open a Terminal in this folder, type `claude` and paste the same sentence.

Dudu Editor works with Claude Code only: in the Claude desktop app (Code tab) or in the Terminal. Claude Projects on claude.ai are not supported, because they cannot open the editor folder on your Mac.

## How it works
- **My videos:** each video is a folder in `projects/`. Finished videos go to `exports/`.
- **Plan › Storyboard › Build:** describe your video, let Claude write the storyboard, then build it on the timeline, by hand or with **Ask Claude**.
- **📚 Library:** every animation, effect, filter and style, with a live preview. Pick one or ask Claude to use it.
- **Settings:** your own style (platform, caption style, title styles, colours, fonts, sound). Claude follows it in every video. A brand kit can be added too.
- **Setup:** how Claude works with the editor, the optional extras, and your own tools.

## Your own tools (optional)
Want pictures, voices or music from a paid service? Add it yourself at the bottom of the **Setup** tab, in **Add a tool from another company, with a key** (name, the address of its API documentation, your key, and what it makes). It then appears everywhere you choose a tool, and Claude writes the small script that uses it. Your key stays on your Mac (`~/.zshenv`), never in this folder. Every paid run asks you first, with the price.

## Sounds and music
37 starter sound effects come with the editor (pops, risers, reveals, paper, crowd "wow", short voices), made with ElevenLabs and free to use in your videos (see [CREDITS.md](CREDITS.md)). No music is included. Add your own files in the Build tab (**+ Add**), or ask Claude for free ones: it searches Openverse and keeps only safe licences, with the credit line when one is needed.

## Good to know
- Everything happens on your Mac at http://localhost:5180. Close the editor window when you are done.
- `EDITOR_RULES.md` is how Claude must always work in this editor; `preferences/` holds your own style (made the first time you open Settings). Both are plain text you can read.
- Help inside the editor: the **?** button.

## Licence
Free to use, with credit to Dudu.exe ([@dudu.experiments](https://www.instagram.com/dudu.experiments/)). The videos you make are yours, also paid ones (sponsored posts, monetised accounts, client work). What is not allowed: selling the editor, a changed version of it, or a paid service built on it. PolyForm Noncommercial 1.0.0, see [LICENSE.md](LICENSE.md). Fonts, emoji and Remotion keep their own licences: [CREDITS.md](CREDITS.md).

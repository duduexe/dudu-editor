// "Ask Claude" requests: from the editing page they asks for a new or changed
// AI animation at a moment of the video. Requests are kept in projects/<name>/requests.json.
// Automatic: the page server starts Claude Code on them Mac (`claude -p`) in this folder, one request
// at a time; it edits the project and the page shows the result. Manual (or when the automatic run
// fails): the request waits in the list until they says "do my requests" in the Claude chat.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {choicesFile, readChoices, renderPrefsMd, syncPrefsMd, userOf, type Choices} from './prefs';
export {choicesFile, readChoices, type Choices};
import {spawn} from 'node:child_process';
import {claimRun, closeRun} from './tower';
import {claudeProjectsOn} from './config';

// The separate parts of a montage.
export const montageParts = ['cut', 'captions', 'text', 'animations', 'zooms', 'sound'] as const;
export type MontagePart = (typeof montageParts)[number];
const partText: Record<MontagePart, string> = {
  cut: 'the cutting (the person’s clips on the video track with the cuts of the storyboard, blanks and repeated takes removed)',
  captions: 'the captions in their caption style',
  text: 'titles, pop words and other on-screen text',
  animations: 'animations (graphics, full-screen video animations, generated pictures or videos, transitions)',
  zooms: 'the look of the footage (zooms, video effects, filters, lights)',
  sound: 'sound (sound effects and music)',
};
// What a saved montage built. Older projects saved "scope" instead of parts.
export const partsBuilt = (state: {parts?: MontagePart[]; scope?: string} | null): MontagePart[] =>
  state?.parts ?? (state?.scope === 'cut' ? ['cut'] : state?.scope === 'captions' ? ['cut', 'captions'] : state ? [...montageParts] : []);

export type Req = {
  id: string;
  created: string;
  mode: 'auto' | 'manual';
  // draft: kept in their list, not sent yet ("Add to my list"); "Send all together" turns the drafts into one batch.
  status: 'queued' | 'working' | 'done' | 'failed' | 'waiting' | 'draft';
  start: number;
  end: number;
  // storyboard: write or change projects/<name>/storyboard.md from the plan; montage: first edit from the storyboard.
  // batch: several of their requests done in one Claude run (items).
  // question: the Help tab (an answer only, no change); cover: Picture Cover made or improved with AI.
  kind: 'graphic' | 'video' | 'change' | 'other' | 'storyboard' | 'montage' | 'background' | 'batch' | 'question' | 'cover' | 'brandkit' | 'postcaption' | 'toolscript';
  items?: Req[];
  // background: their new background picture or video (inside public/), if any.
  image?: string;
  targetId?: string;
  targetLabel?: string;
  template?: string;
  description: string;
  // montage only: what to build (everything, cutting only, cutting + captions), and for
  // "Update the video montage" the storyboard of the montage before and what that montage built.
  // The parts of the storyboard to build (ticks in the montage pop-up). Empty = everything.
  parts?: MontagePart[];
  update?: boolean;
  prevStoryboard?: string;
  prevParts?: MontagePart[];
  // Lines Claude added to their preferences or the editor rules during this request ("What Claude learned", 2026-10-28).
  learned?: {file: 'preferences' | 'rules'; line: string}[];
  result?: string;
  // The model(s) the run really used, read from Claude's answer.
  model?: string;
  log?: string;
  backup?: string;
};

const file = (projectDir: string) => path.join(projectDir, 'requests.json');
export const readRequests = (projectDir: string): Req[] => (fs.existsSync(file(projectDir)) ? JSON.parse(fs.readFileSync(file(projectDir), 'utf8')) : []);
// Every request keeps its own id (2026-11-13 bug: requests sent in the same millisecond got the same id; the copy
// never left the queue and the first one ran again and again). A repeated id gets a few extra letters.
export const writeRequests = (projectDir: string, list: Req[]) => {
  const seen = new Set<string>();
  for (const r of list) {
    while (seen.has(r.id)) r.id = `${r.id}${Math.random().toString(36).slice(2, 5)}`;
    seen.add(r.id);
  }
  fs.writeFileSync(file(projectDir), JSON.stringify(list, null, 1));
};
const update = (projectDir: string, id: string, patch: Partial<Req>) => {
  const list = readRequests(projectDir);
  const r = list.find((x) => x.id === id);
  if (r) Object.assign(r, patch);
  writeRequests(projectDir, list);
};

// Plan of a new video (the page's "1 Plan" tab): projects/<name>/plan.json.
export type Plan = {
  format: 'instagram' | 'tiktok' | 'youtube' | 'original';
  footageFolder: string;
  // All their media folders for this video; footageFolder is the first one, for older code.
  footageFolders?: string[];
  footage: string[];
  graphics: string;
  instructions: string;
  wants?: string[];
  providers?: Record<string, string[]>;
  captionStyle?: string;
  transcribe?: 'mac' | 'cloud';
  layout?: 'full' | 'horizontal';
  // the user the storyboard starts from what is already in the Build tab (project.json), not from scratch.
  fromBuild?: boolean;
  // the user the iCloud project folder (phone/Video Files/<phoneProject>/Output) its exports are copied to.
  phoneProject?: string;
};
export const readPlan = (projectDir: string): Plan => {
  const f = path.join(projectDir, 'plan.json');
  // A new video starts from their personal preferences in Settings (platform), the user.
  const root = path.dirname(path.dirname(projectDir));
  const c = readChoices(root);
  // An older video keeps the shape it was made in, whatever the preference says now.
  let wide = c.platform === 'youtube';
  try {
    const t = JSON.parse(fs.readFileSync(path.join(projectDir, 'project.json'), 'utf8'));
    wide = t.format.width > t.format.height;
  } catch {
    // No project file yet: the preference decides.
  }
  const base: Plan = {format: wide ? 'youtube' : c.platform === 'tiktok' ? 'tiktok' : 'instagram', footageFolder: '', footage: [], graphics: '', instructions: ''};
  return fs.existsSync(f) ? {...base, ...JSON.parse(fs.readFileSync(f, 'utf8'))} : base;
};

// Rules that every request reads first: EDITOR_RULES.md = how the editor must always work, for
// anyone using it; preferences/<user>_choices.json = the style and wishes of the person using it (see prefs.ts).
// A tool's own Picture Cover steps come from data, never from the code (public video editor, 2026-11-20; before, Higgsfield
// was built in, the user). A tool in tools.json or custom_tools.json may carry "coverRun": {"allowedTools": [the
// connector tools and commands the run may use], "steps": [the numbered steps; {example} = the saved style example]}.
// A fresh copy has no tools.json, so no tool steps and no extra permissions.
type CoverRun = {allowedTools?: string[]; steps?: string[]};
type CoverTool = {id: string; name?: string; coverApproved?: string; coverRun?: CoverRun};
const readJsonList = (file: string, key?: string): CoverTool[] => {
  try {
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    const list = key ? j?.[key] : j;
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
};
// The tool a cover request names: "Tool id: <id>." (written by the cover maker), else the start of "Tool: ..." (older requests).
const coverToolOf = (root: string, description: string): CoverTool | undefined => {
  const tools = [...readJsonList(path.join(root, 'tools.json'), 'tools'), ...readJsonList(path.join(root, 'custom_tools.json'))].filter((t) => t?.coverRun?.steps?.length);
  const id = /Tool id: ([\w-]+)/.exec(description)?.[1];
  if (id) return tools.find((t) => t.id === id);
  const named = (/Tool: ([^\n]*)/.exec(description)?.[1] ?? '').toLowerCase();
  return tools.find((t) => (t.coverApproved && named.startsWith(t.coverApproved.toLowerCase())) || named.startsWith((t.name ?? t.id).toLowerCase()));
};
const coverAllowedTools = (root: string, r: {kind: string; description: string}) => {
  if (r.kind !== 'cover') return '';
  const list = (coverToolOf(root, r.description)?.coverRun?.allowedTools ?? []).filter((x) => typeof x === 'string' && /^[\w.:*()\- ]+$/.test(x));
  return list.length ? `,${list.join(',')}` : '';
};

// "My cover style": the same recipe every time, so every video gets a cover that looks like the
// others. Kept per person in preferences/<user>_cover_style.md (a few "Key: value" lines, a blank line, then the recipe);
// without that file a neutral recipe from the person’s brand colours and title style is used.
export type CoverStyle = {summary: string; example: string; background: string; font: string; recipe: string; own: boolean};
const NEUTRAL_COVER_RECIPE = [
  'COVER STYLE, the same every time:',
  '- Background: a clean background in the brand colours of the preferences (src/brand.ts when none are set), simple and not busy.',
  '- The person: cut out from THEIR photo (same face, hair, skin, clothes and expression; never change the face), a thick clean white outline around them, centred, from the waist or chest up, taking about the top two thirds; the head well below the top edge.',
  '- Title: in the lower third, centred, two to three short lines, big bold letters in the title style of the preferences, on a rounded panel so it reads well; the small line under it smaller, in an accent brand colour.',
  '- A small topic icon in a simple flat sticker style near the title.',
  '- Text spelled EXACTLY as given, nothing else written anywhere. Nothing important in the bottom 20% or the right 15% (app buttons). Tall 9:16.',
].join('\n');
export const readCoverStyle = (root: string): CoverStyle => {
  const f = path.join(root, 'preferences', `${userOf(root)}_cover_style.md`);
  const none: CoverStyle = {summary: 'In the same cover style every time: you cut out with a white outline, your title big and bold in your title style, and a small icon.', example: '', background: '', font: '', recipe: NEUTRAL_COVER_RECIPE, own: false};
  if (!fs.existsSync(f)) return none;
  const text = fs.readFileSync(f, 'utf8');
  const [head, ...rest] = text.split(/\n\s*\n/);
  const key = (k: string) => (head.match(new RegExp(`^${k}:\\s*(.+)$`, 'im'))?.[1] ?? '').trim();
  const file = (k: string) => {
    const v = key(k);
    return v && fs.existsSync(path.join(root, v)) ? v : '';
  };
  return {summary: key('Summary') || none.summary, example: file('Style example'), background: file('Background'), font: key('Title font'), recipe: rest.join('\n\n').trim() || NEUTRAL_COVER_RECIPE, own: true};
};

const rulesFirst = (root: string) =>
  `Before anything else, read EDITOR_RULES.md (how this editor must always work, for anyone) and preferences/${userOf(root)}.md (the personal preferences of the person using it: reference video, platform, caption style, title styles, brand colours, sound, tools, each with its exact settings). That .md is a readable copy of preferences/${userOf(root)}_choices.json, which is the master: never edit the .md. EDITOR_RULES.md wins on how to work; the preferences win on style; what a video's plan or request asks for wins over both. Placement: elements always stay inside the safe zones of the video's platform (src/brand.ts safeZones), mostly on the left, away from the app buttons on the right. When the person gives new feedback that matters for later: about how the editor works for anyone, add one dated line to EDITOR_RULES.md; about their own style, add one dated line ("- YYYY-MM-DD: ...") to the matching "notes" field of preferences/${userOf(root)}_choices.json (reference, platform, captions, titles, look, sound, other), or change the matching setting there. Never write the person’s name. Tools for generated media (pictures, videos, sounds, music, voice): in a video, use ONLY the tools ticked in its plan.json "providers" (a list per kind; "claude" = made by you with code, free; "library" = the person’s own files; the paid tools are listed in tools.json and custom_tools.json). tool_rules.json (the person’s preferences) only sets the order among the ticked tools: "preferred" is tried first when it is ticked, and is not used when it is not ticked ("best" = no preference: pick the best ticked tool for the task). mode "preferred-then-best": if the first tool does not work (not connected, no credits left, error), use the best other ticked tool. mode "preferred-only": never switch by yourself; instead end your answer with a line "ASK: <tool> did not work (<why>). Use <next best tool> instead? Price: <price>". The editor shows that line as a pop-up with Yes / No. If no tool works, say "None of the tools worked" and why for each. Paid runs: unless the request already says the price was approved, do not run them and spend nothing; do the free work you can, then end with one "ASK: ..." line giving each tool, how many items and the total price for the whole request, so the person approves it all at once. Scripts for paid tools: the "script" named for the tool in tools.json, else scripts/tools/<id>.mjs; a tool with a key but no script is written first by following scripts/tools/README.md. Never ask for API keys.`;

// Instructions for the storyboard and the first montage (the page's "2 Storyboard" tab).
const workflowPrompt = (root: string, projectName: string, r: Req) => {
  const dir = `projects/${projectName}`;
  const common = [
    `You are working on the user's short video in the Remotion editor at ${root}. Read README.md first.`,
    rulesFirst(root),
    `The person’s plan for this video is in ${dir}/plan.json: format (instagram, tiktok, youtube or original size), footageFolders (the folders on this computer with their raw clips and other media for this video; footageFolder = the first one, older plans only have footageFolder), footage (clips already added to the editor, paths inside public/) and instructions (what they want, including the animations; older plans may also have a separate graphics field). wants (when present) = the kinds of things they ticked for this video (for example AI graphics animations, sound FX): use those kinds, not the others, and pick them from ANIMATION_LIBRARY.md (the library of everything this editor has), naming each one as the library names it. captionStyle (when present) = the caption look they picked for this video ("preferences" or missing = the default caption style of their preferences file); use it in the storyboard Notes and the montage. ${claudeProjectsOn(root) ? 'transcribe = where the person’s clips are transcribed: "mac" = with the speech-to-text tool on this computer if it is set up (never install it without asking), "cloud" = only in the cloud by their Claude Project chat (if the transcripts are missing and you run on this computer, stop and say so in one sentence).' : 'Transcription: the person’s clips are transcribed on this computer with the speech-to-text tool if it is set up (never install it without asking: if it is missing, say so in one sentence and offer to set it up); ignore a transcribe value of "cloud".'} providers (when present) = for each kind of generated media, the tools they allow in this video (see the tools rule above). layout = how the filmed clips fill the vertical video: "full" (default) = set props.frame {mode: "full"} on each clip; "horizontal" = props.frame {mode: "horizontal", y: 960, background: a brand colour, blur: false} so each clip shows in a 16:9 band (1080x608), with titles and graphics placed above or below the band.`,
    'Plain language for the user, no jargon, no em-dashes. Never delete or change anything in the user\'s own media folders; copy what you need into this folder.',
    // A montage of pictures only.
    'Pictures only: the clips and folders may hold only pictures (jpg, png, heic, webp), with no filmed video and nothing said. That is a normal video: nothing to transcribe or cut; each picture becomes a scene (on the video track, about 1 to 3 seconds each, longer for the key ones), with moves and zooms on the picture (slow push-in, pan), transitions, titles and pop text from their instructions, and music or sound when they ticked it. The "What you say" column then holds the text on screen (or "music only"). Mixed folders: use the pictures between and over the filmed clips.',
    // Montage on the beat.
    `Music on the beat: when the video has music (an audio item on a music track of ${dir}/project.json, a file in public/music, or a music file named in plan.json, its folders or the instructions), first run \`node scripts/beats.mjs --project ${projectName}\` (music already on the timeline) or \`node scripts/beats.mjs <music file> --out ${dir}/beats.json\` (music not on it yet). It writes ${dir}/beats.json: tempo, every beat, downbeats (the first beat of each bar), drops (where the music gets much louder) and accents (the strongest hits), in music-file seconds and, with --project, in timeline seconds. Then cut, zoom, pop text and place transitions ON the beats (the nearest beat, within about 0.15 s), and put the big moments (hook, title, reveal, change of scene, the best picture) on downbeats and drops. When someone speaks, their words win: never cut a word or a sentence in half to hit a beat; move the cut to the nearest beat in a pause instead. Pictures-only videos follow the beats fully (one picture per beat, per 2 beats or per bar, faster on drops). Say the tempo and how you used the beats in one line of the storyboard Notes. If beats.mjs fails, say so in one sentence and go on without it.`,
  ];
  // "Start from what is already in the Build tab" (Plan tab tick, the user).
  const fromBuild = !!readPlan(path.join(root, dir)).fromBuild;
  if (r.kind === 'storyboard')
    return [
      ...common,
      r.description
        ? `The person read the storyboard in ${dir}/storyboard.md and asks for these changes: """${r.description}""". Change the storyboard accordingly and keep the rest. When the changes are numbered, do every one of them, and in your last sentence say how many you did (for example "all 20 changes").`
        : `Write the storyboard of the video in ${dir}/storyboard.md.`,
      fromBuild && !r.description
        ? `START FROM WHAT IS ALREADY IN THE BUILD TAB (plan.json fromBuild is true): ${dir}/project.json already holds a video the person started. Read it first: every clip on the video layers (which media, which part of it, where on the timeline), the captions, texts, graphics, effects, pictures, sounds, music and zooms, with their times. The Scenes table describes that video as it is now, scene by scene, with its real times on the timeline, what is said (from the captions, or the transcripts), and what is already on screen and heard. Keep all of it. Then, only where their instructions and the ticked wants ask for more (or a scene clearly needs it), add new things and start each one with "New:" in its cell, so they see what would change. In the Notes, say in one line what was already there and what you added. Their clips and folders can still be used for new scenes.`
        : '',
      'How to work:',
      '- If the person’s clips are not transcribed yet, transcribe them (on this Mac, if tools/transcribe_mac exists: scripts/transcribe_mac.sh <file> <out.json>, free; else scripts/transcribe_cloud.py or the method in README.md) so you know exactly what is said.',
      '- The storyboard is Markdown with TABLES (rule: always a table, never a numbered list). ONE "## Scenes" table with one row per scene (rule: never repeat the same content in a separate Hook table; the first row is the hook, mark it with "Hook:" at the start of its Animation / graphics cell) and these columns: # | Time in the reel | Uploaded media used | What you say | Animation / graphics | Sound / zoom. "Uploaded media used" names the media from the editor as the person knows it (Video 1, Screen recording, Picture, Music...) with the part kept in seconds (2026-10-28). In the cells: the time range, a short quote of what is said, which take to keep (when the person repeats a sentence, the last good take) and the cuts, and the animation, picture, sound or zoom (graphic types in src/graphics/registry.ts, library in editor/src/catalog.json, and their graphics wishes). No "|" inside a cell, no line breaks inside a cell.',
      '- Read storyboard/storyboard_best_practices.md and plan a dynamic video: something new on screen every 2 to 3 seconds, a real animation (not only text) in most scenes, layouts that change with the story, the effects of the reference video in the preferences file reused where they fit.',
      '- When the person asks to change one row ("Row ..."), change that row and keep its # unless they ask otherwise.',
      '- Whenever a scene has text on screen (title, pop word, label, pill, card, bubble), say in the Animation / graphics cell which font and size it uses, e.g. "Text: Poppins 130, light lilac". Sizes are pixels on the video (1080 × 1920, or 1920 × 1080 when the format is youtube). Use their saved text styles in presets.json ("My text styles") and the fonts in src/brand.ts.',
      '- End with the total length and a short "## Notes" list. The Notes always say which caption style is chosen (template, font, size, colour, position, pop words) and the other option they could pick. Mark words you are unsure you heard right with ⚠.',
      `- Do not change ${dir}/project.json yet.`,
      '- Never write the user\'s name in the storyboard: say "you" (for example "Approved by you").',
      '- Finish with ONE short plain sentence for the user (no markdown).',
    ].filter(Boolean).join("\n");
  const asked = r.parts?.length ? r.parts : montageParts;
  const everything = asked.length === montageParts.length;
  const scopeText = everything
    ? `EVERYTHING in the storyboard: ${montageParts.map((p) => partText[p]).join('; ')}.`
    : `ONLY these parts this time: ${asked.map((p) => partText[p]).join('; ')}. Do not add or change anything of these other parts: ${montageParts.filter((p) => !asked.includes(p)).map((p) => partText[p]).join('; ')}.`;
  if (r.update)
    return [
      ...common,
      `"Update the video montage": bring the video in ${dir}/project.json in line with the storyboard in ${dir}/storyboard.md. Build ${scopeText}`,
      r.prevStoryboard ? `The storyboard of the last montage is ${r.prevStoryboard}. Compare it with ${dir}/storyboard.md: change the video only where they differ (scenes added, removed, moved or changed, new words said, new animations), and move each scene's video, captions, animations and sounds together.` : 'There is no copy of the storyboard of the last montage: compare the video with the storyboard and change what does not match.',
      r.prevParts && r.prevParts.length < montageParts.length ? `The last montage built only: ${r.prevParts.map((p) => partText[p]).join('; ')}. Add now what this update asks for and is not there yet.` : '',
      r.description ? `The person’s note: """${r.description}"""` : '',
      'Keep every edit the person made by hand in the editor (moves, colours, text, timings): change only what the storyboard changes ask for. Follow the brand and the safe zones as in the first montage.',
      `- Check your work: run \`npx tsc --noEmit -p .\` and render a still of each changed scene with \`npx remotion still src/index.ts Timeline renders/update_check.png --props=${dir}/project.json --frame=<frame> --scale=0.4\`.`,
      '- Write the project file in one go at the end. Finish with ONE short plain sentence for the user saying what changed (no markdown).',
    ]
      .filter(Boolean)
      .join('\n');
  return [
    ...common,
    `Make the first montage of the video in ${dir}/project.json, following the storyboard in ${dir}/storyboard.md${r.description ? ` and their note: """${r.description}"""` : ''}.`,
    `What to build: ${scopeText}${!everything ? ' The rest of the storyboard comes later, when they press "Update the video montage". Skip the steps below that are about the parts not asked for.' : ''}`,
    fromBuild
      ? `The storyboard was made from what was already in the Build tab (plan.json fromBuild is true): ${dir}/project.json already holds their own edit. Build on it: keep every clip, cut, caption, text, graphic, sound and hand edit that is there, and add or change only what the storyboard marks "New:" (or what differs from the video now). Never start the video again from empty.`
      : '',
    'How to work:',
    '- The video is 1080 × 1920, or 1920 × 1080 when plan.json says youtube; project.json format already has the right size, keep it (see "YouTube format" in EDITOR_RULES.md). Keep captions and graphics inside the safe zone of the format in plan.json (Instagram when it says original).',
    '- Put the person’s clips on the video track with the cuts of the storyboard (blanks and repeated takes removed, keep the last good take: scripts/cut_silences.py), then the captions (scripts/captions_to_timeline.py, their caption style), then the animations, sounds and zooms of each scene.',
    '- Follow the brand: only the 7 kit colours in src/brand.ts, never change the colours of the person’s footage, music only if they asked for it (very low).',
    `- Check your work: run \`npx tsc --noEmit -p .\` and render a few stills with \`npx remotion still src/index.ts Timeline renders/montage_check.png --props=${dir}/project.json --frame=<frame> --scale=0.4\`; fix anything that looks wrong.`,
    '- Every scene that the storyboard gives an animation gets that animation, really built and moving (reuse the effects of the reference video in the preferences file; write a new graphic when none fits). Never leave one out and only call it "missing".',
    '- Write the project file in one go at the end (the editing page reloads it by itself).',
    '- Quality check before you finish: go through the storyboard row by row and tick that every text, animation, sound and zoom is in the project at the right time, captions use the caption style of the preferences file, and nothing sits under the app buttons. Fix what is not there.',
    '- Finish with ONE short plain sentence for the user saying what you made (no markdown); if something could not be done, say exactly what and why.',
  ].filter(Boolean).join("\n");
};

// AI background removal or replacement (the page's Background tab).
const backgroundPrompt = (root: string, projectName: string, r: Req) =>
  [
    `You are editing the user's short video in the Remotion editor at ${root}. Read README.md first.`,
    rulesFirst(root),
    `Project file: projects/${projectName}/project.json. The person asks, from the Background tab, to ${r.image ? `REPLACE the background behind them with public/${r.image}` : 'REMOVE the background behind them (the layers under the clip show through)'} on video clip id "${r.targetId}" from ${r.start.toFixed(2)} s to ${r.end.toFixed(2)} s on the timeline.`,
    r.description ? `The person’s words:"""${r.description}"""` : '',
    '',
    'How to work:',
    '- Cut the person out with AI: scripts/cutout_person_sharp.py (Robust Video Matting, model models/rvm_mobilenetv3_fp32.onnx) on that part of the clip (source time = clip.trimStart + (time - clip.start) * speed), making a see-through .webm in public/cutouts/ named YYMMDD_<project>_bg_cutout_vNN.webm. If the model file or the Python package onnxruntime is missing, do NOT install anything: stop and finish with one sentence telling the user what is missing so they can ask Claude in the chat.',
    "- The script calls ffmpeg; if ffmpeg is not installed on this Mac, use Remotion's own (`npx remotion ffmpeg`) by adapting the call in a copy of the script.",
    "- Split the clip at the start and end times if the range is only part of it. On that part, show the cut-out instead of the plain clip (same video layer with src = the cut-out, trimStart 0), and keep the clip's sound playing exactly as before.",
    r.image ? `- Put the picture public/${r.image} on a layer under the cut-out for the same time, filling the whole video frame (cover).` : '- Leave nothing behind the person: the layers under the clip, or the background colour, show through.',
    '- Never change the colours of the person’s footage. Keep every other edit in the project as it is.',
    `- Check your work: run \`npx tsc --noEmit -p .\` and render a still in the middle with \`npx remotion still src/index.ts Timeline renders/bg_check.png --props=projects/${projectName}/project.json --frame=<frame> --scale=0.4\`; look at the edges of the hair and arms.`,
    '- Write the project file in one go at the end. Finish with ONE short plain sentence for the user (no markdown).',
  ]
    .filter(Boolean)
    .join('\n');

// The instructions Claude Code gets for one request.
export const promptFor = (root: string, projectName: string, r: Req, coverNoted = false): string => {
  // Cover block: say what the layers at negative times are, once per run.
  if (!coverNoted && r.kind !== 'question') {
    let block = false;
    try {
      block = /"start":\s*-/.test(fs.readFileSync(path.join(root, 'projects', projectName, 'project.json'), 'utf8'));
    } catch {
      // no project file yet
    }
    if (block)
      return [
        `NOTE: in projects/${projectName}/project.json, layers with a start below 0 (from -1 to 0 s) are the COVER BLOCK: the cover picture, shown in the editor in front of 0:00, never part of the video (renders of the video never draw them; export saves the block as the cover picture). Rows "cover" (background picture) and "cover-you" (the person cut out; props outline and outlineColor = the line around them), and title copies "cover-title-N" on the text rows; "coverBlock" holds the cover choices. When the request is about the cover (or the white line is before 0 s, request start below 0), change only these layers: keep them inside -1 to 0 s, still (animIn and animOut "none"). Otherwise never move, delete or shift them, and never move video layers below 0 s.`,
        promptFor(root, projectName, r, true),
      ].join('\n');
  }
  if (r.kind === 'batch')
    return [
      `The user sent ${r.items?.length ?? 0} requests together. Do them all in this one run, one after the other, and keep everything else as it is.`,
      ...(r.items ?? []).map((it, i) => `\n===== Request ${i + 1} of ${r.items?.length} =====\n${promptFor(root, projectName, it)}`),
      '\nAt the very end, finish with ONE short plain sentence for the user that covers all the requests (no markdown).',
    ].join('\n');
  if (r.kind === 'storyboard' || r.kind === 'montage') return workflowPrompt(root, projectName, r);
  if (r.kind === 'background') return backgroundPrompt(root, projectName, r);
  // Help tab: a question about the editor or the video, answered in plain words, nothing changed.
  if (r.kind === 'question')
    return [
      `The user of the video editor at ${root} asks a question from the Help tab (project projects/${projectName}). Read README.md and CLAUDE.md if you need to.`,
      rulesFirst(root),
      `Their question: """${r.description}"""`,
      'Answer in plain words for someone without technical knowledge, short (at most 8 lines), no markdown headings, no em-dashes. If you do not know, say so. Do NOT change any file.',
    ].join('\n');
  // Brand kit: fill the personal preferences from the files in preferences/brand_kit/.
  if (r.kind === 'brandkit')
    return [
      `The user of the video editor at ${root} added a brand kit and wants their personal preferences filled from it.`,
      rulesFirst(root),
      `- Read every file in preferences/brand_kit/ (pictures, PDFs, text, links written in text files). Their note: """${r.description || '(none)'}"""`,
      `- Then update preferences/${userOf(root)}_choices.json (the master of their preferences; the editor rewrites the readable .md copy). Fill what the kit gives: "colors" (name + hex, the brand colours), "caption" (caption style: font, weight, size, colour, highlight colour in wordHighlight), "titles" (a list of parts, each {id, name, props} with font, fontFile, weight, size, colour, shadow... as in the existing parts), "platform", and short lines in the "notes" of the matching section (reference, platform, captions, titles, look, sound, other) for rules that fit no setting. Keep every existing setting the kit says nothing about. Keep the JSON valid.`,
      '- Fonts: for each font the kit names, check if this editor has it: built in (Poppins, Classic, Noto Sans, Poppins, Fredoka, Kristi, Gochi Hand, Kristi, DejaVu Serif) or a font file in public/assets/fonts/ (including user/, user/added/ and free/, the free Google Fonts listed in free/fonts.json). Use a font that is there; for each one that is missing, write one line "MISSING FONT: <name> (<where the kit says to get it, if it says>)" in your answer, and use the closest available font in the meantime. Never download fonts.',
      '- Change no video project. Finish with a short plain list of what you filled in (no markdown headings), then the MISSING FONT lines if any.',
    ].join('\n');
  // Setup tab: the script for a paid tool.
  if (r.kind === 'toolscript')
    return [`You are adding a paid tool to the editor at ${root}.`, rulesFirst(root), 'Follow scripts/tools/README.md exactly.', `The tool: ${r.description}`].join('\n');
  // Picture Cover with AI.
  // Trial versions: other opening titles for trial reels, written into "trialTitles".
  if (r.kind === 'postcaption' && r.description.startsWith('TRIAL TITLES'))
    return [
      `You are writing other opening titles for the user's short video in the editor at ${root}, to test as Instagram trial reels (the same video posted with a different title at the start).`,
      rulesFirst(root),
      `Project: projects/${projectName}/project.json. What is said in the video is in its captions track (and storyboard.md if there is one); the post caption is in "postCaption".`,
      `The request: """${r.description}"""`,
      // Simpler: "a simple title and subtitle that appears all at once in replacement of the existing one. Short and catchy."
      '- Write as many trials as the Count says. Each trial is ONE simple title and ONE subtitle that replace the title now; both appear on screen at once. Short and catchy: the title 2 to 4 words (at most about 22 letters), the subtitle 2 to 6 words (at most about 32 letters). No line breaks, no timings, no symbols other than normal punctuation, no emojis. Same language as the video, same casing style as the title now (all capitals stays all capitals). The subtitle adds to the title (the tool, the result or the who), never repeats it. Each trial tries a clearly different hook angle (a number, a question, a bold promise, curiosity, a result). Never promise what the video does not show.',
      '- Reload project.json right before you write it. Add the trials to the top-level "trialTitles" list (create it if missing; keep the trials already there): one object per trial, {"id": "<6 random letters>", "title": "...", "subtitle": "..."}. Change nothing else.',
      '- Finish with ONE short plain sentence for the user (no markdown).',
    ].join('\n');
  if (r.kind === 'postcaption' && r.description.startsWith('COMMENT DM'))
    return [
      `You are writing the reply message of the user's short video in the editor at ${root}: the private message (DM) people receive automatically when they comment a keyword under the post (a comment-to-DM tool such as ManyChat).`,
      rulesFirst(root),
      `Project: projects/${projectName}/project.json. What is said in the video is in its captions track (and storyboard.md if there is one); the post caption is in "postCaption".`,
      `The request: """${r.description}"""`,
      '- Write a short, warm DM in the same language as the video: thank them for commenting, give what the video promised (the guide, the link, the template, the steps), and one friendly last line (for example follow for more). 2 to 5 short lines, one or two emojis, no hashtags. Never invent facts or links: where a link is needed and not known, write [link].',
      '- Reload project.json right before you write it. Put the message in the top-level "commentDm" field; if it already has text, keep it and add yours under it after a blank line. If "commentKeyword" is empty, set it to the keyword of the request, or one short uppercase word that fits the video and the caption. Change nothing else.',
      '- Finish with ONE short plain sentence for the user (no markdown).',
    ].join('\n');
  if (r.kind === 'postcaption')
    return [
      `You are writing the Video Caption of the user's short video in the editor at ${root}: the text they paste under their post (not the words shown on the video).`,
      rulesFirst(root),
      `Project: projects/${projectName}/project.json. What is said in the video is in its captions track (and storyboard.md if there is one).`,
      `Their wish: """${r.description}"""`,
      '- Write a short caption based on what is really said in the video, in the same language, with a few emojis and a few relevant hashtags at the end. Never invent facts.',
      '- Reload project.json right before you write it. Put the caption in the top-level "postCaption" field. If that field already has text, keep that text and add yours under it after a blank line. Change nothing else in the project.',
      '- Finish with ONE short plain sentence for the user (no markdown).',
    ].join('\n');
  if (r.kind === 'cover' && r.description.startsWith('STYLE COVER')) {
    const st = readCoverStyle(root);
    // "NO SAVED STYLE": no saved cover recipe or style example, only their words and pictures.
    const noStyle = r.description.includes('NO SAVED STYLE');
    const example = st.example && !noStyle ? `the style example ${st.example}` : '';
    const own = coverToolOf(root, r.description);
    return [
      `You are making the Picture Cover of the user's short video in the editor at ${root}, in their saved cover style.`,
      rulesFirst(root),
      `Project: projects/${projectName}/project.json; its "cover" field is {time} or {image} (a picture inside public/).`,
      `The request: """${r.description}"""`,
      noStyle
        ? '- No saved cover style for this one: follow only the title, subtitle, little icon, other requests and pictures in the request. Make it clean and readable: the person big and sharp, the title big, the subtitle smaller under it, the little icon small near the title; keep text out of the bottom 20% and the right 15%.'
        : st.recipe,
      '- "More wishes" or "Other requests" in the request win over the recipe where they differ. Supporting pictures (logos, screenshots) are things to show in the cover, small, near the title or the icon, never over the person\'s face.',
      ...(own
        ? [
            `${own.name ?? own.id} (the price is approved: the button showed it). Steps:`,
            ...(own.coverRun?.steps ?? []).map((s) => s.split('{example}').join(example || 'the style example (none saved: skip it)')),
          ]
        : [
            `- Use ONLY the tool named in the request. "claude" = make it yourself, free: cut the person out with scripts/cutout_person.py (or scripts/mac_vision_cutout.swift), add the white outline, ${st.background ? `background ${st.background}` : 'a background following the recipe'}, the title ${st.font ? `in the real ${st.font} font ` : ''}with the exact title style of the preferences, the icon drawn as SVG, rendered with \`npx remotion still\` or a script. A paid tool: follow the price rule above (ASK first with the total price) unless the request says the price is approved; with a script (scripts/tools/<id>.mjs or the one in tools.json) give the person’s photo${example ? `, ${example}` : ''} and the supporting pictures as references, tall 9:16.`,
            '- Save as public/covers/YYMMDD_<project>_cover_style_vNN.png (next free number; never overwrite).',
          ]),
      '- Look at the picture. If a title word is misspelled, the face looks like someone else, or text sits in the bottom 20% or the right 15%, still keep the file but say so in your last sentence so the person can press the button again.',
      '- Set the project cover to {"image": "covers/<file>"} (keep "time" if it was there) and change nothing else in the project.',
      '- Finish with ONE short plain sentence for the user giving the price used (no markdown).',
    ].join('\n');
  }
  if (r.kind === 'cover')
    return [
      `You are making the Picture Cover of the user's short video in the editor at ${root}. Read README.md first.`,
      rulesFirst(root),
      `Project: projects/${projectName}/project.json; its "cover" field is {time} (a frame of the video) or {image} (a picture inside public/).`,
      `Their request: """${r.description}"""`,
      '- Make one picture the shape of the video in project.json format (1080 x 1920 tall, or 1920 x 1080 horizontal for YouTube; with a paid tool’s script, the "script" named for it in tools.json, else scripts/tools/<id>.mjs, ask for 9:16 or 16:9), saved as public/covers/YYMMDD_<project>_cover_ai_vNN.png (never overwrite an older one). If their words ask to change or keep the current cover, start from it (the picture, or the frame at cover.time rendered with `npx remotion still`) and change only what they ask; otherwise make a new one. Keep the brand colours (src/brand.ts) and put text on the left side, inside the safe zone.',
      '- If the request lists pictures to use, use them (for example a photo of the person or a logo); they are files inside public/.',
      '- Use only the tool they picked; "claude" = draw it yourself with code (for example an SVG or a Remotion still), free. A paid tool: follow the price rule above (ASK first).',
      '- Then set the project cover to {"image": "covers/<file>"} (keep "time" if it was there) and change nothing else in the project.',
      '- Finish with ONE short plain sentence for the user (no markdown).',
    ].join('\n');
  const kind = {graphic: 'a new GRAPHIC animation (an overlay on top of the video)', video: 'a new VIDEO animation (a full-screen animation made with the person’s footage)', change: 'a CHANGE to the selected element(s) (an animation, text, clip, caption or sound already on the timeline)', other: 'an OTHER change to the video (for example a cut, captions, sounds, zoom, timing, the footage edit, or a new animation when they ask for one)'}[r.kind];
  return [
    `You are editing the user's short video in the Remotion editor at ${root}.`,
    rulesFirst(root),
    `Project file: projects/${projectName}/project.json (format: src/schema.ts; read README.md first, especially "Editing page additions").`,
    `The person asked, from the editing page, for ${kind} from ${r.start.toFixed(2)} s to ${r.end.toFixed(2)} s on the timeline.`,
    // Several selected: change every one of them the same way.
    r.targetId ? (r.targetId.includes(',') ? `The items to change have ids ${r.targetId.split(',').map((x) => `"${x}"`).join(', ')} (${r.targetLabel ?? ''}): apply the request to EVERY one of them.` : `The item to change has id "${r.targetId}" (${r.targetLabel ?? ''}).`) : '',
    r.template ? `Start from this library template (editor/src/catalog.json entry id): ${r.template}.` : '',
    `The person’s words:"""${r.description || '(no description: pick what fits the captions spoken at that moment)'}"""`,
    '',
    'How to work:',
    '- Read the captions around that time in the project file to know what is said there.',
    '- Use an existing graphic type (src/graphics/registry.ts) when one fits; adapt its props (text, pictures) to this video. Only write a new component if nothing fits, then register it in src/schema.ts and src/graphics/registry.ts.',
    '- Graphics go on a "graphics" track, full-screen video animations on the "effects" track; set start and duration to the requested times. For a change, edit the given item.',
    '- Video animations play the person’s footage: set src to the video clip under that time and trimStart to the matching time in the clip (clip.trimStart + (time - clip.start) * speed).',
    "- For an OTHER change: do exactly what the person describes in the project file (cuts, captions, sounds, zooms...). Keep everything else as it is; if a cut moves later items, move captions, sounds and animations with it.",
    '- Follow the brand: only the 7 kit colours in src/brand.ts, keep things inside the safe zones (src/brand.ts), no demoLabel. Never change the colours of the person’s footage. Never touch files outside this folder, never delete anything in the user\'s own media folders.',
    '- Check your work: run `npx tsc --noEmit -p .`, then render one still in the middle of the animation with `npx remotion still src/index.ts Timeline renders/request_check.png --props=projects/' +
      projectName +
      '/project.json --frame=<frame> --scale=0.4` and look at it; fix anything that looks wrong.',
    '- Every scene that the storyboard gives an animation gets that animation, really built and moving (reuse the effects of the reference video in the preferences file; write a new graphic when none fits). Never leave one out and only call it "missing".',
    '- Write the project file in one go at the end (the editing page reloads it by itself).',
    '- Quality check before you finish: go through the storyboard row by row and tick that every text, animation, sound and zoom is in the project at the right time, captions use the caption style of the preferences file, and nothing sits under the app buttons. Fix what is not there.',
    '- Finish with ONE short plain sentence for the user saying what you made (no markdown); if something could not be done, say exactly what and why.',
  ]
    .filter(Boolean)
    .join('\n');
};

let running: string | null = null;

// Only for runs the editor starts itself (not the prompt pasted in a Claude chat): the editor writes the claim and the
// Activity log line (tower.ts), so the the builder skips its own session steps and just does the request.
const editorRunNote =
  'You are working inside the editor. The editor started this run from its Ask Claude, Storyboard or Montage button, and the editor itself writes the claim in the vault and the Activity log line for this run. So skip the session start reading, claims, handoff lines, the conversation note and /close-session: just do the request below, following the editor rules.';

// Starts the next queued request of a project, if nothing is running.
export const runNext = (root: string, projectsDir: string, projectName: string, onDone: () => void) => {
  if (running) return;
  const dir = path.join(projectsDir, projectName);
  const list = readRequests(dir);
  const next = list.find((r) => r.status === 'queued');
  if (!next) return;
  // Gives an old repeated id its own letters first, so this run updates this request and no other one.
  writeRequests(dir, list);
  running = next.id;
  // A copy of the project before the change, so the page can undo it.
  const backup = path.join(dir, 'versions', `before_request_${next.id}.json`);
  fs.mkdirSync(path.dirname(backup), {recursive: true});
  fs.copyFileSync(path.join(dir, 'project.json'), backup);
  update(dir, next.id, {status: 'working', backup: path.relative(root, backup), log: ''});
  // studio setup: a claim in the vault while Claude works, an Activity log line at the end.
  const startedAt = Date.now();
  const claim = claimRun(projectName, next);
  // Their preferences and the editor rules before the run, to show what Claude added ("What Claude learned").
  syncPrefsMd(root);
  const ruleFiles = {preferences: path.join(root, 'preferences', `${userOf(root)}.md`), rules: path.join(root, 'EDITOR_RULES.md')};
  const readLines = (p: string) => (fs.existsSync(p) ? fs.readFileSync(p, 'utf8').split('\n') : []);
  // Fresh copy (2026-11-26): no <user>_choices.json yet, so no readable copy either; compare with the copy the neutral
  // start would make, or every line of the file would show as learned.
  const before = {
    preferences: fs.existsSync(ruleFiles.preferences) ? readLines(ruleFiles.preferences) : renderPrefsMd(root).split('\n'),
    rules: readLines(ruleFiles.rules),
  };
  // Every editor run works as the the builder, the user's video editor, when its job card
  // (.claude/agents/video-producer.md) is there. Without it (another computer) Claude Code runs with no agent.
  const agent = fs.existsSync(path.join(root, '.claude', 'agents', 'video-producer.md'));
  const args = [
    '-p',
    agent ? `${editorRunNote}\n\n${promptFor(root, projectName, next)}` : promptFor(root, projectName, next),
    '--output-format',
    'json',
    ...(agent ? ['--agent', 'video-producer'] : []),
    // Every editor run (montage, storyboard, Ask Claude) on Opus, effort high, not the default model.
    '--model',
    'opus',
    '--effort',
    'high',
    '--permission-mode',
    'acceptEdits',
    '--allowedTools',
    `Read,Edit,Write,Glob,Grep,Bash(npx tsc:*),Bash(npx remotion still:*),Bash(node:*),Bash(python3:*),Bash(ls:*),Bash(cat:*),Bash(cp:*),Bash(mkdir:*),Bash(ffmpeg:*),Bash(ffprobe:*),Bash(zsh scripts/transcribe_mac.sh:*),Bash(scripts/transcribe_mac.sh:*)${next.kind === 'toolscript' ? ',WebFetch,WebSearch' : ''}${coverAllowedTools(root, next)}`,
  ];
  // Their raw clips folder (Plan tab, often in iCloud) is outside the editor folder: Claude may read and copy from it
  //.
  const plan = readPlan(dir);
  for (const f of new Set(plan.footageFolders?.length ? plan.footageFolders : [plan.footageFolder])) if (f && fs.existsSync(f)) args.push('--add-dir', f);
  // A key saved after this copy of the editor started (~/.zshenv) still reaches Claude.
  try {
    for (const m of fs.readFileSync(path.join(os.homedir(), '.zshenv'), 'utf8').matchAll(/^export ([A-Z][A-Z0-9_]*)='([^']*)'$/gm)) process.env[m[1]] = m[2];
  } catch {
    // no saved keys yet
  }
  const p = spawn('claude', args, {cwd: root, stdio: ['ignore', 'pipe', 'pipe'], env: {...process.env, PATH: `${process.env.HOME}/.local/bin:${process.env.PATH}`}});
  let out = '';
  let err = '';
  // A whole montage can take more than 20 minutes.
  const limit = next.kind === 'montage' || next.kind === 'storyboard' ? 90 : 30;
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    p.kill('SIGTERM');
  }, limit * 60 * 1000);
  p.stdout.on('data', (b: Buffer) => (out += b.toString()));
  p.stderr.on('data', (b: Buffer) => (err = (err + b.toString()).slice(-4000)));
  const finish = (ok: boolean, text: string) => {
    clearTimeout(timer);
    // Claude saves feedback in the master file; the readable copy is rewritten before comparing.
    syncPrefsMd(root);
    const learned = (['preferences', 'rules'] as const).flatMap((k) => {
      const old = new Set(before[k]);
      return readLines(ruleFiles[k])
        .filter((l) => l.trim() && !old.has(l))
        .map((line) => ({file: k, line}));
    });
    if (learned.length) update(dir, next.id, {learned});
    // A failed automatic run waits in the list for the chat (manual), so nothing is lost.
    update(dir, next.id, ok ? {status: 'done', result: text} : {status: 'waiting', mode: 'manual', result: text, log: err.slice(-2000)});
    closeRun(projectName, next, claim, {ok, text, minutes: (Date.now() - startedAt) / 60000});
    running = null;
    onDone();
    runNext(root, projectsDir, projectName, onDone);
  };
  p.on('error', () => finish(false, 'Claude Code is not installed or not connected on this Mac.'));
  p.on('close', (code) => {
    let j: {is_error?: boolean; result?: string; modelUsage?: Record<string, unknown>} = {};
    try {
      j = JSON.parse(out.slice(out.indexOf('{')));
    } catch {
      // not JSON: treated as a failure below
    }
    const models = Object.keys(j.modelUsage ?? {});
    if (models.length) update(dir, next.id, {model: models.join(', ')});
    if (code === 0 && j.result && !j.is_error) return finish(true, j.result.trim());
    const why = timedOut
      ? `Claude was still working after ${limit} minutes, so the run was stopped. What it made so far is kept; send it again to let Claude carry on.`
      : /authenticate|login|OAuth/i.test(`${j.result ?? ''} ${err}`)
      ? 'Claude Code on your Mac needs you to sign in once: open Terminal, type claude and press Enter, then type /login and follow the steps.'
      : `The automatic run stopped (${(j.result ?? err).slice(0, 200)}).`;
    finish(false, why);
  });
};

export const isRunning = () => running;

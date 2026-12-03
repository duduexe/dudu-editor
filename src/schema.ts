import {z} from 'zod';
import {barChartSchema} from './graphics/BarChart';
import {brushHighlightSchema} from './graphics/BrushHighlight';
import {bigNumberSchema} from './graphics/BigNumber';
import {lineChartSchema} from './graphics/LineChart';
import {pieChartSchema} from './graphics/PieChart';
import {bigWordSchema} from './graphics/BigWord';
import {calloutSchema} from './graphics/Callout';
import {hookHeadlineSchema} from './graphics/HookHeadline';
import {kineticLineSchema} from './graphics/KineticLine';
import {promptBoxSchema} from './graphics/PromptBox';
import {searchBarSchema} from './graphics/SearchBar';
import {shrinkToDotSchema} from './graphics/ShrinkToDot';
import {strikeThroughSchema} from './graphics/StrikeThrough';
import {phoneMessagesSchema} from './graphics/PhoneMessages';
import {togglesSchema} from './graphics/Toggles';
import {calendarSchema} from './graphics/Calendar';
import {exeWindowSchema} from './graphics/ExeWindow';
import {fileCardSchema} from './graphics/FileCard';
import {toolPillsSchema} from './graphics/ToolPills';
import {checklistSchema} from './graphics/Checklist';
import {flowchartSchema} from './graphics/Flowchart';
import {mapRouteSchema} from './graphics/MapRoute';
import {angledScreenSchema} from './graphics/AngledScreen';
import {editorBuildSchema} from './graphics/EditorBuild';
import {transitionSchema} from './graphics/Transition';
import {screenTransitionSchema} from './graphics/ScreenTransition';
import {stickerOutlineSchema} from './graphics/StickerOutline';
import {insetClipSchema} from './graphics/InsetClip';
import {clockSchema} from './graphics/Clock';
import {tapedPhotoSchema} from './graphics/TapedPhoto';
import {paperNoteSchema} from './graphics/PaperNote';
import {thoughtBubbleSchema} from './graphics/ThoughtBubble';
import {folderFilesSchema} from './graphics/FolderFiles';
import {floatingCardsSchema} from './graphics/FloatingCards';
import {disagreeSchema} from './graphics/Disagree';
import {releasePageSchema} from './graphics/ReleasePage';
import {reelEffectSchema} from './graphics/ReelEffect';
import {motionAnimSchema} from './graphics/MotionAnim';
import {lottieAnimSchema} from './graphics/LottieAnim';
import {textSchema} from './graphics/Text';
import {pictureSchema} from './graphics/Picture';
import {relightSchema} from './graphics/Relight';
import {textStyleSchema} from './textStyle';
import {filterSchema} from './looks';
import {videoFxSchema} from './graphics/VideoFx';
import {zoomMoveSchema} from './graphics/Zoom';
import {voiceZoneSchema} from './graphics/VoiceZone';
import {retroPopupSchema} from './graphics/RetroPopup';
import {twoSizeHeadlineSchema} from './graphics/TwoSizeHeadline';
import {curvedTextSchema} from './graphics/CurvedText';
import {commandGridSchema} from './graphics/CommandGrid';
import {lightningStrikeSchema} from './graphics/LightningStrike';
import {maskSchema} from './mask';
import {keySchema} from './greenScreen';
import {animSchema} from './clipAnim';

// Times are in seconds. Frames are computed from format.fps at render time.
const timing = {
  id: z.string().min(1),
  // Below 0 = the cover block in front of the video: never drawn in a render of the video.
  start: z.number().min(-5),
  duration: z.number().positive(),
};

// A zoom cut: the footage jumps (or glides, smooth: true) closer around a point,
// usually the face, then jumps back. Only the footage is scaled, never graphics or captions.
export const zoomSchema = z.object({
  start: z.number().min(0),
  end: z.number().min(0),
  scale: z.number().min(1).max(2).default(1.2),
  x: z.number().default(540).describe('Point to zoom on, in px of the 1080x1920 frame (face centre).'),
  y: z.number().default(760),
  smooth: z.boolean().default(false).describe('false = hard cut in and out, true = quick glide.'),
});

// A voice effect (echo, robot, deeper...): the page server makes a changed copy of the sound once,
// and that copy plays instead of the original sound.
export const voiceFxSchema = z.object({
  effect: z.string(),
  src: z.string().describe('The changed sound inside public/, made by the page server (media/voice/...).'),
});

export const videoItemSchema = z.object({
  ...timing,
  props: z.object({
    src: z.string().min(1).describe('Path inside public/, e.g. raw/clip.mp4'),
    trimStart: z.number().min(0).default(0),
    volume: z.number().min(0).max(2).default(1),
    speed: z.number().min(0.1).max(10).default(1).describe('Playback speed. 1.1 = 10% faster. The item duration is the time on the timeline.'),
    zooms: z.array(zoomSchema).default([]).describe('Zoom cuts (punch-ins) on this clip. Times are in seconds on the timeline.'),
    voiceFx: voiceFxSchema.optional(),
    mask: maskSchema.optional().describe('Only the part of the clip inside this shape shows (src/mask.ts).'),
    key: keySchema.optional().describe('Green screen: the screen colour becomes see-through (src/greenScreen.tsx).'),
    split: z
      .object({
        shift: z.number().default(400).describe('How far up their footage moves, in px (negative = down), so their face sits in their half.'),
        panel: z.string().default('#452785').describe('Colour of the panel, where the animation or screen recording goes.'),
        top: z.number().default(960).describe('The line between the two halves, in px from the top (960 = two equal halves).'),
        side: z.enum(['bottom', 'top']).default('bottom').describe('Where the panel is. "top" = panel above, their footage below.'),
      })
      .optional()
      .describe('Split screen: their footage in one half, a plain panel in the other for graphics on the tracks above.'),
    frame: z
      .object({
        mode: z
          .enum(['full', 'horizontal', 'overlay'])
          .default('full')
          .describe('"full" = fills the whole vertical frame (cropped if the clip is wide); "horizontal" = a 16:9 band (1080x608) showing a wide clip whole; "overlay" = the clip shows whole in a see-through 16:9 box over the video layers under it, on a video layer above their main video (track id "video-over").',
          ),
        y: z.number().default(960).describe('Horizontal and overlay: centre of the band or box, in px from the top.'),
        x: z.number().default(540).describe('Overlay only: centre of the box, in px from the left.'),
        width: z.number().default(1080).describe('Overlay only: width of the box in px (its height is width x 9 / 16).'),
        radius: z.number().min(0).default(0).describe('Overlay only: rounded corners in px.'),
        background: z.string().default('#452785').describe('Horizontal only: colour above and below the band.'),
        blur: z.boolean().default(false).describe('Horizontal only: a blurred copy of the clip fills above and below the band instead of the colour.'),
        // Frame presets (design learning 3, 2026-11-08): a ready-made brand frame around the overlay box, and them
        // own video under it blurred, so the cutaway or screen recording stands out.
        look: z.enum(['none', 'taped', 'notebook', 'exe']).default('none').describe('Overlay only: frame around the box. taped = light paper frame with a strip of tape; notebook = lined notebook page; exe = program window with a lime title bar.'),
        blurUnder: z.boolean().default(false).describe('Overlay only: the video layers under the box are blurred (their own footage as a soft background).'),
      })
      .optional()
      .describe('Layout of the main video. Missing = the clip is shown whole, centred (old behaviour).'),
  }),
  anim: animSchema.optional().describe('In / Out / Combo animation of the clip.'),
});

// Where a graphic sits after it was moved or resized on the editing page's preview:
// moved by (x, y) px and scaled around (ox, oy), the graphic's own centre.
export const layoutSchema = z.object({
  x: z.number().default(0),
  y: z.number().default(0),
  scale: z.number().positive().default(1),
  rotation: z.number().default(0),
  ox: z.number().default(540),
  oy: z.number().default(960),
});
const graphic = {...timing, layout: layoutSchema.optional(), anim: animSchema.optional()};

// Every graphic type is registered here. Add a new one with z.object({type: z.literal('...'), ...}).
export const graphicItemSchema = z.discriminatedUnion('type', [
  z.object({...graphic, type: z.literal('promptBox'), props: promptBoxSchema}),
  z.object({...graphic, type: z.literal('searchBar'), props: searchBarSchema}),
  z.object({...graphic, type: z.literal('bigWord'), props: bigWordSchema}),
  z.object({...graphic, type: z.literal('kineticLine'), props: kineticLineSchema}),
  z.object({...graphic, type: z.literal('strikeThrough'), props: strikeThroughSchema}),
  z.object({...graphic, type: z.literal('shrinkToDot'), props: shrinkToDotSchema}),
  z.object({...graphic, type: z.literal('hookHeadline'), props: hookHeadlineSchema}),
  z.object({...graphic, type: z.literal('callout'), props: calloutSchema}),
  z.object({...graphic, type: z.literal('bigNumber'), props: bigNumberSchema}),
  z.object({...graphic, type: z.literal('barChart'), props: barChartSchema}),
  z.object({...graphic, type: z.literal('lineChart'), props: lineChartSchema}),
  z.object({...graphic, type: z.literal('pieChart'), props: pieChartSchema}),
  z.object({...graphic, type: z.literal('brushHighlight'), props: brushHighlightSchema}),
  z.object({...graphic, type: z.literal('phoneMessages'), props: phoneMessagesSchema}),
  z.object({...graphic, type: z.literal('toggles'), props: togglesSchema}),
  z.object({...graphic, type: z.literal('calendar'), props: calendarSchema}),
  z.object({...graphic, type: z.literal('exeWindow'), props: exeWindowSchema}),
  z.object({...graphic, type: z.literal('fileCard'), props: fileCardSchema}),
  z.object({...graphic, type: z.literal('toolPills'), props: toolPillsSchema}),
  z.object({...graphic, type: z.literal('checklist'), props: checklistSchema}),
  z.object({...graphic, type: z.literal('flowchart'), props: flowchartSchema}),
  z.object({...graphic, type: z.literal('mapRoute'), props: mapRouteSchema}),
  z.object({...graphic, type: z.literal('angledScreen'), props: angledScreenSchema}),
  z.object({...graphic, type: z.literal('editorBuild'), props: editorBuildSchema}),
  z.object({...graphic, type: z.literal('transition'), props: transitionSchema}),
  z.object({...graphic, type: z.literal('screenTransition'), props: screenTransitionSchema}),
  z.object({...graphic, type: z.literal('stickerOutline'), props: stickerOutlineSchema}),
  z.object({...graphic, type: z.literal('insetClip'), props: insetClipSchema}),
  z.object({...graphic, type: z.literal('clock'), props: clockSchema}),
  z.object({...graphic, type: z.literal('tapedPhoto'), props: tapedPhotoSchema}),
  z.object({...graphic, type: z.literal('paperNote'), props: paperNoteSchema}),
  z.object({...graphic, type: z.literal('thoughtBubble'), props: thoughtBubbleSchema}),
  z.object({...graphic, type: z.literal('folderFiles'), props: folderFilesSchema}),
  z.object({...graphic, type: z.literal('floatingCards'), props: floatingCardsSchema}),
  z.object({...graphic, type: z.literal('disagree'), props: disagreeSchema}),
  z.object({...graphic, type: z.literal('releasePage'), props: releasePageSchema}),
  z.object({...graphic, type: z.literal('reelEffect'), props: reelEffectSchema}),
  z.object({...graphic, type: z.literal('motionAnim'), props: motionAnimSchema}),
  z.object({...graphic, type: z.literal('lottie'), props: lottieAnimSchema}),
  z.object({...graphic, type: z.literal('text'), props: textSchema}),
  z.object({...graphic, type: z.literal('picture'), props: pictureSchema}),
  z.object({...graphic, type: z.literal('relight'), props: relightSchema}),
  z.object({...graphic, type: z.literal('filter'), props: filterSchema}),
  z.object({...graphic, type: z.literal('videoFx'), props: videoFxSchema}),
  z.object({...graphic, type: z.literal('zoom'), props: zoomMoveSchema}),
  z.object({...graphic, type: z.literal('voiceZone'), props: voiceZoneSchema}),
  // Design learnings 1, 2, 5 and 6 (2026-11-08)
  z.object({...graphic, type: z.literal('retroPopup'), props: retroPopupSchema}),
  z.object({...graphic, type: z.literal('twoSizeHeadline'), props: twoSizeHeadlineSchema}),
  z.object({...graphic, type: z.literal('curvedText'), props: curvedTextSchema}),
  z.object({...graphic, type: z.literal('commandGrid'), props: commandGridSchema}),
  // 2026-12-01: lightning bolt with flash, sparks and crackles (video 261130_reel_video_2)
  z.object({...graphic, type: z.literal('lightningStrike'), props: lightningStrikeSchema}),
]);

// Types that change the look of the footage instead of sitting on it as a graphic.
export const lookTypes = ['relight', 'filter', 'videoFx', 'zoom', 'voiceZone'] as const;

// A highlighted caption word: its own colour, size and style.
export const highlightStyles = ['colour', 'box', 'stroke', 'glow', 'underline', 'shadow'] as const;
export const wordHighlightSchema = z.object({
  color: z.string().default('#EF9C54'),
  scale: z.number().min(0.5).max(3).default(1.15).describe('Size compared to the other words.'),
  style: z.enum(highlightStyles).default('colour'),
  effectColor: z.string().default('#452785').describe('Box, stroke, glow or underline colour.'),
  font: z.string().default('').describe('Empty = same font as the caption.'),
  fontFile: z.string().default(''),
  weight: z.number().optional(),
});
export type WordHighlight = z.infer<typeof wordHighlightSchema>;

export const captionItemSchema = z.object({
  ...timing,
  props: z.object({
    text: z.string(),
    pop: z.array(z.string()).default([]).describe('Words shown bigger in Sunset.'),
    words: z
      .array(
        z.object({
          text: z.string(),
          at: z.number().min(0).describe('Seconds after the caption starts.'),
          until: z.number().min(0).describe('Seconds after the caption starts when the word disappears.'),
          hl: wordHighlightSchema.optional().describe('This word is highlighted (picked in the captions panel).'),
          look: z.enum(['bold', 'serif', 'small']).optional().describe('Mixed template only: bold sans, big italic serif, or small italic serif. Empty = chosen automatically.'),
        }),
      )
      .default([])
      .describe('One word at a time: each word pops in at `at`, disappears at `until`. Empty = the whole line appears at once.'),
    fontSize: z.number().default(64),
    bottom: z.number().default(680).describe('Distance of the caption from the bottom edge in px. Raised or lowered so it never covers the face.'),
    under: z.number().optional().describe('y in px where the caption starts, just under the face (scripts/captions_under_face.py). Wins over bottom.'),
    free: z.boolean().optional().describe('true = moved by hand: may go below the app\'s bottom safe zone.'),
    dx: z.number().optional().describe('Moved sideways by hand, in px (+ = right).'),
    style: z.record(z.string(), z.any()).optional().describe('This line only: a full caption style that replaces the track style (captions panel, "apply to all" unticked).'),
  }),
});
// One style for all captions of a track (set on the editing page, "apply to all captions").
// template word = one word at a time, sentence = the whole line pops in,
// mixed = the line builds up word by word in mixed sizes and fonts (bold sans + italic serif).
export const captionStyleSchema = textStyleSchema.extend({
  template: z.enum(['word', 'sentence', 'mixed']).default('word'),
  font: z.string().default('"Classic", "Noto Sans"'),
  weight: z.number().default(700),
  size: z.number().min(8).default(64),
  letterSpacing: z.number().default(-1),
  highlightCurrent: z.boolean().default(false).describe('Sentence template: colour the word being spoken.'),
  highlightColor: z.string().default('#EF9C54'),
  wordHighlight: wordHighlightSchema.optional().describe('The style the captions panel uses for new highlights.'),
  bottom: z.number().optional().describe('Distance from the bottom edge in px for all captions. Empty = each caption keeps its own.'),
  free: z.boolean().optional().describe('true = placed by hand: may go below the app\'s bottom safe zone.'),
  softShadow: z.boolean().default(true).describe('The soft Ink shadow of the Dudu caption style.'),
});
export type CaptionStyle = z.infer<typeof captionStyleSchema>;

// Sound effects, music and voice sounds. Files go in public/sounds/.
export const audioItemSchema = z.object({
  ...timing,
  props: z.object({
    src: z.string().min(1).describe('Path inside public/, e.g. sounds/261023_sfx_pop_small_v01.wav'),
    volume: z.number().min(0).max(2).default(1),
    trimStart: z.number().min(0).default(0).describe('Skip this many seconds at the start of the file.'),
    fadeIn: z.number().min(0).default(0),
    fadeOut: z.number().min(0).default(0),
    loop: z.boolean().default(false).describe('Repeat the file until the item ends (music).'),
    duckTo: z.number().min(0).max(2).optional().describe('Older files: fixed volume while the user speaks. Replaced by duck.'),
    duckFade: z.number().min(0.1).max(3).default(1).describe('Seconds the music takes to come back up after they stops talking (it goes down in 40 % of that).'),
    duck: z.number().min(0).max(1).optional().describe('While the user speaks the sound plays at this share of its volume (0.4 = 40 %), so the volume slider always works.'),
    voiceFx: voiceFxSchema.optional(),
    speed: z.number().min(0.1).max(10).default(1).describe('Playback speed, like the video clip it came from (1.05 = 5% faster).'),
    fromClip: z.string().optional().describe('Sound taken out of this video clip (Clip sound layer); the clip itself is then silent.'),
  }),
});

export const trackSchema = z.discriminatedUnion('kind', [
  z.object({id: z.string(), hidden: z.boolean().default(false), muted: z.boolean().default(false), kind: z.literal('video'), items: z.array(videoItemSchema)}),
  z.object({id: z.string(), hidden: z.boolean().default(false), muted: z.boolean().default(false), kind: z.literal('graphics'), items: z.array(graphicItemSchema)}),
  z.object({id: z.string(), hidden: z.boolean().default(false), muted: z.boolean().default(false), kind: z.literal('captions'), items: z.array(captionItemSchema), style: captionStyleSchema.optional()}),
  z.object({id: z.string(), hidden: z.boolean().default(false), muted: z.boolean().default(false), kind: z.literal('audio'), items: z.array(audioItemSchema)}),
]);

export const timelineSchema = z.object({
  version: z.literal(1),
  format: z.object({
    width: z.number().int().positive(),
    height: z.number().int().positive(),
    fps: z.number().positive(),
  }),
  tracks: z.array(trackSchema),
  // The cover picture of the post: one frame of the video (time in seconds) or their own picture (image, in public/).
  cover: z
    .object({
      time: z.number().min(0).optional().describe('Seconds into the video of the frame used as the cover.'),
      image: z.string().optional().describe('Their own cover picture (path in public/), used instead of a frame.'),
    })
    .optional(),
  // The text and hashtags they pastes under their post (Video Caption window). Not drawn on the video.
  postCaption: z.string().optional(),
  // The message people get in their DMs when they comment the keyword (comment-to-DM tools such as ManyChat). Not drawn on the video.
  commentKeyword: z.string().optional(),
  commentDm: z.string().optional(),
  // Trial versions: other opening titles to test as trial reels. Each trial is one
  // short title and one subtitle that replace the opening title, shown all at once; "made" = the copy project made from it.
  // "lines" = the old way (one text per line found in the first seconds), kept so older projects still open.
  trialTitles: z.array(z.object({id: z.string(), title: z.string().optional(), subtitle: z.string().optional(), lines: z.array(z.string()).optional(), made: z.string().optional()})).optional(),
  trialOf: z.string().optional().describe('Set on a trial copy: the project it was made from.'),
  // true = no background colour, for exports with a transparent background (overlays).
  transparent: z.boolean().default(false),
  // Export options (set by scripts/export.mjs, normally not written by hand).
  platform: z.enum(['tiktok', 'instagram', 'youtube']).default('tiktok').describe('Captions are kept above this app\'s bottom safe zone.'),
  hideCaptions: z.boolean().default(false).describe('true = no captions track (for adding captions in the app).'),
  coverFirstFrame: z.string().optional().describe('Exports only: picture (path in public/) shown on the very first frame, so Finder, Photos and the Files app show the cover as the video picture.'),
  showSafeZones: z.boolean().default(false).describe('Draft check: draws the app\'s buttons area in see-through red.'),
  safeZonesBoth: z.boolean().default(false).describe('With showSafeZones: draw the TikTok and the Instagram zones together.'),
});

export type Timeline = z.infer<typeof timelineSchema>;
export type GraphicItem = z.infer<typeof graphicItemSchema>;
export type VideoItem = z.infer<typeof videoItemSchema>;
export type CaptionItem = z.infer<typeof captionItemSchema>;
export type AudioItem = z.infer<typeof audioItemSchema>;
export type Zoom = z.infer<typeof zoomSchema>;

export const timelineEnd = (t: Timeline) =>
  Math.max(1 / t.format.fps, ...t.tracks.flatMap((tr) => tr.items.map((i) => i.start + i.duration)));

import React from 'react';
import {z} from 'zod';
import {AbsoluteFill} from 'remotion';
import {CloneRoom, CubeSpin, GridDive, InfiniteZoom, LiquidGlass, MagnifyingLens, OutOfFrame, Portal, ScreenInScreen, TitleOrbit} from '../effects/EffectsA';
import {
  AssistantBeside,
  BeforeAfter,
  DepthUI,
  PhoneFan,
  PullBackReveal,
  ReelFan,
  RibbonWrap,
  Shatter,
  ShutterStrike,
  Spotlight,
  TileTunnel,
  TypewriterWall,
  Vertigo,
  ZoomThrough,
} from '../effects/EffectsB';
import {CommentBubble, DigitalZoom, DoodleBoil, GreenScreen, HeadlineWall, PaperCut, PhoneMockup, StickyText, UiWorld} from '../effects/EffectsC';
import {AngelHalo, ClaudeWidget, GlassFollowers, GuidePhone, GuideStep, KissOut, PhoneCarousel, PhoneExample, GithubGuide, PriceTags, SparkleBurst} from '../effects/EffectsD';
import {ArrowNote, BrainsLink, CloudsDrift, CoordinatorPop, HeartsUp, JobSplit, LaptopClose, MemoryCards, PillsToBox, ProjectsWidget, QuestionWiggle, SunsetRun, ToolsConnect, WaitlistCard, WowCrowd, ProjectsDemo, QuestionMarks} from '../effects/EffectsE';
import {EffectProps, Pill, SpeedContext} from '../effects/common';
import {CardsToFolder, ClaudeChat, ClutteredApp, CodeVsApp, ComingSoonSign, CubeSpinCut, DrawMark, FileTree, MarkerLine, PriceTag, ShushSecret, SortMeExe} from '../effects/EffectsF';
import {BodyOver, FaceBubble, FilesOut, KissBrand, PlanCard} from '../effects/EffectsG';
import {DayScheduleCard, DealerCards} from '../effects/EffectsI';
import {ShrinkToFrame} from '../effects/EffectsJ';
import {ButtonCover, HandSign} from '../effects/EffectsK';
import {GlassHookTitle, GlassPriceTags, CenterFlow, HeadOver, GlassPhone, LoaderCounter, GlassIconTiles, OptionWheelGlass, LaptopGlass, PaperCollage, GlassThought, LibraryDemo, GlassChatUpload, GlassDownloadAll, GlassSkillCard, GlassBioCard, GlassCommentReply, GlassSign, GlassFollowCard, ColorFade, GlassChartGrow} from '../effects/EffectsM';
import {SplitStepChat, SplitStepDownloadAll, SplitStepSkill} from '../effects/EffectsN';
import {GlassTiltCard, GlassToolTile, GtaPosterScene, GtaSunsetTitle, GtaSwipe} from '../effects/EffectsO';
import {GlassLogoTile, GlassShredder, MacDock, RecordingPanel, SpaceGauge} from '../effects/EffectsP';
import {CrashTestJingle, PaperCrashJingle, TvFastForward, WhiteboardThumb, WhiteboardTitle} from '../effects/EffectsQ';
import {DuduPresenter} from '../effects/DuduRig';
import {BalloonTitle, DuduIntro, StepPillFlip} from '../effects/EffectsR';
import {DuduPhoneSteps} from '../effects/EffectsS';
import {DuduOutro} from '../effects/EffectsT';
import {CaptionPill} from '../effects/EffectsU';
import {ChatNoEdit, ClaudeAnimates, ClaudeCuts, CountUp, EditingBar, FanCovers, GetEditor, PillStack, PreviewWall, RecPuff, TagTrio, VideoChatSwap} from '../effects/EffectsV';
import {BlendText, Brackets, ChartGrow, CouchWall, CoverStory, CrayonWorld, DeliveryProp, EffectListCard, FlashEffect, FloatUp, GlassType, OrbitAround, PhotoWall3D, ProgressPills, SceneBuild, ScrunchIntro, ShoeKick, SpeedEffect, SpiderWeb} from '../effects/EffectsH';

// Reel effects library (2026-10-23): one full-screen effect per item, drawn over the video track.
// Names 1-20 follow the list in @charliehills' Instagram post "20 video effects for Claude";
// the five extras follow the command names seen in his second reel. All visuals are our own.
// Guide: guides/261023_reel_effects_library_v01.md
export const reelEffectNames = [
  'gridDive', 'titleOrbit', 'magnifyingLens', 'portal', 'cloneRoom', 'infiniteZoom', 'cubeSpin', 'liquidGlass', 'screenInScreen', 'frameBreak',
  'tileTunnel', 'depthUI', 'vertigo', 'phoneFan', 'shatter', 'spotlight', 'pullBackReveal', 'ribbonWrap', 'zoomThrough', 'headPopOut',
  'assistantBeside', 'typewriterWall', 'reelFan', 'shutterStrike', 'beforeAfter',
  // batch 2 (2026-10-24), names from tenfoldmarc's "16 video effects claude can create"
  'headlineWall', 'greenScreen', 'digitalZoom', 'paperCut', 'uiWorld', 'doodleBoil', 'stickyText', 'commentBubble', 'phoneMockup',
  // batch 3 (2026-10-26), made for the video "Claude can edit your videos"
  'phoneCarousel', 'glassFollowers', 'claudeWidget', 'priceTags', 'guideStep', 'guidePhone', 'sparkleBurst', 'kissOut', 'angelHalo', 'phoneExample', 'githubGuide',
  // batch 4 (2026-10-28), made for the video "Claude Projects"
  'projectsWidget', 'heartsUp', 'questionWiggle', 'arrowNote', 'coordinatorPop', 'jobSplit', 'cloudsDrift', 'laptopClose', 'sunsetRun', 'brainsLink', 'memoryCards', 'pillsToBox', 'toolsConnect', 'wowCrowd', 'waitlistCard', 'projectsDemo',
  // 2026-10-29
  'questionMarks',
  // batch 5 (2026-11-02), made for the video "Sort Me"
  'priceTag', 'codeVsApp', 'cardsToFolder', 'sortMeExe', 'fileTree', 'markerLine', 'clutteredApp', 'claudeChat', 'cubeSpinCut', 'drawMark',
  'shushSecret', 'comingSoonSign', 'filesOut',
  // 2026-11-03
  'kissBrand', 'planCard', 'faceBubble', 'bodyOver',
  // 2026-11-04: the "Idea only" rows of the library, built on the demo talking clip
  'chartGrow', 'glassType', 'orbitAround', 'coverStory', 'couchWall', 'flashEffect', 'floatUp', 'speedEffect', 'spiderWeb', 'scrunchIntro',
  'shoeKick', 'sceneBuild', 'blendText', 'effectListCard', 'photoWall3d', 'crayonWorld',
  // 2026-11-04 montage additions (graphics animations)
  'brackets', 'progressPills', 'deliveryProp',
  // 2026-11-04: seen in a reel by coursecreator360, our own version
  'dealerCards', 'dayScheduleCard',
  // 2026-11-04: full-screen video shrinks into a framed window on a coloured screen
  'shrinkToFrame',
  // 2026-11-07, made for the Reel Library phone video: a clean button over a cut-off one, a hand writing the sign-off
  'buttonCover', 'handSign',
  // 2026-11-12, glass set made for the video "Reel Library 2" (src/effects/EffectsM.tsx)
  'glassHookTitle', 'glassPriceTags', 'centerFlowCards', 'headOver', 'glassPhone', 'loaderCounter', 'glassIconTiles', 'optionWheelGlass', 'laptopGlass', 'paperCollage', 'glassThought', 'libraryDemo', 'glassChatUpload', 'glassDownloadAll', 'glassSkillCard', 'glassBioCard', 'glassCommentReply', 'glassSign', 'glassFollowCard', 'colorFade',
  // 2026-11-13, Chart Grow in frosted glass (Reel Library 2, in place of Dealer Cards)
  'glassChartGrow',
  // 2026-11-13, split steps for the top half of a split screen (Reel Library 2, src/effects/EffectsN.tsx)
  'splitStepChat', 'splitStepDownloadAll', 'splitStepSkill',
  // 2026-11-15, GTA6 video edits set (video 261115_Genjutsu, src/effects/EffectsO.tsx)
  'gtaPosterScene', 'gtaSunsetTitle', 'gtaSwipe', 'glassToolTile', 'glassTiltCard',
  // 2026-11-17, screen recording panel with camera moves, frames and step pills (video 261117_SortMyMedia, src/effects/EffectsP.tsx)
  'recordingPanel', 'glassShredder', 'spaceGauge', 'macDock',
  // 2026-11-18, one glass tile with a logo (video 261117_SortMyMedia, "Add the apple logo here")
  'glassLogoTile',
  // 2026-11-20, show opener jingle and TV fast-forward (video 261120_Whiteboard, src/effects/EffectsQ.tsx)
  'crashTestJingle', 'tvFastForward',
  // 2026-11-20, hook title written by a whiteboard marker and wiped off by an eraser (video 261120_Whiteboard)
  'whiteboardTitle',
  // 2026-11-20, Claude's Whiteboard tile opening into a board thumbnail that gets drawn on (video 261120_Whiteboard)
  'whiteboardThumb',
  // 2026-11-20, paper cut crash test jingle from two Gemini pictures cut into moving pieces (video 261120_Whiteboard)
  'paperCrashJingle',
  // 2026-11-22, Dudu the avatar and the video 261122_Reel_Analysis (src/effects/DuduRig.tsx, EffectsR.tsx, EffectsS.tsx, EffectsT.tsx)
  'duduPresenter', 'balloonTitle', 'stepPillFlip', 'duduIntro', 'duduPhoneSteps', 'duduOutro',
  // 2026-11-22, a glass pill under the captions that hugs each line (video 261122_Reel_Analysis, src/effects/EffectsU.tsx)
  'captionPill',
  // 2026-11-30, video "Free Video Editor with Claude" (261130_reel_video_2, src/effects/EffectsV.tsx)
  'tagTrio', 'fanCovers', 'chatNoEdit', 'videoChatSwap', 'recPuff', 'pillStack', 'editingBar', 'countUp', 'previewWall', 'getEditor',
  // 2026-12-01, glass scissors with the Claude spark snipping the pauses out of a film strip of their clips (same video, row 16)
  'claudeCuts',
  // 2026-12-01, Claude types animation code and the animation builds live in a preview beside it (same video, row 16)
  'claudeAnimates',
] as const;

// AI animations are split in two: Video animations need the person's face or body to work
// (they copy or reshape the footage, use their cut-out, or follow their face); every other effect is a Graphics
// animation that can be laid over any video.
export const videoAnimEffects = new Set<string>([
  'gridDive', 'titleOrbit', 'magnifyingLens', 'portal', 'cloneRoom', 'infiniteZoom', 'cubeSpin', 'screenInScreen', 'frameBreak', 'tileTunnel',
  'depthUI', 'vertigo', 'phoneFan', 'shatter', 'spotlight', 'pullBackReveal', 'ribbonWrap', 'zoomThrough', 'headPopOut', 'assistantBeside',
  'typewriterWall', 'reelFan', 'shutterStrike', 'beforeAfter', 'headlineWall', 'greenScreen', 'digitalZoom', 'paperCut', 'uiWorld', 'doodleBoil',
  'stickyText', 'phoneMockup', 'phoneCarousel', 'glassFollowers', 'guideStep', 'sparkleBurst', 'angelHalo', 'wowCrowd', 'cubeSpinCut', 'faceBubble', 'bodyOver',
  'glassType', 'orbitAround', 'coverStory', 'couchWall', 'floatUp', 'speedEffect', 'scrunchIntro', 'shoeKick', 'sceneBuild', 'blendText', 'effectListCard', 'photoWall3d', 'crayonWorld', 'shrinkToFrame',
  'headOver', 'laptopGlass', 'paperCollage', 'glassFollowCard', 'gtaPosterScene',
]);

export const reelEffectSchema = z.object({
  effect: z.enum(reelEffectNames),
  src: z.string().default('media/influencer/261104_influencer_talking_clip_v01.mp4').describe('The talking clip inside public/.'),
  cutout: z.string().default('').describe('Same clip with the person cut out (.webm from scripts/cutout_person.py). Needed by effects that put things behind you.'),
  trimStart: z.number().min(0).default(0),
  nextSrc: z.string().default('').describe('Second clip for transitions (cube spin, shatter, zoom-through). Empty = same clip.'),
  nextTrimStart: z.number().min(0).default(0),
  face: z.array(z.tuple([z.number(), z.number(), z.number(), z.number()])).default([]).describe('[seconds, x, y, width] of the face, from scripts/face_track.py.'),
  text: z.string().default(''),
  label: z.string().default(''),
  images: z.array(z.string()).default([]).describe('Pictures for grid, phones, reel covers or snapshots.'),
  still: z.string().default('').describe('Still frame at the moment of the break (shatter).'),
  demoLabel: z.string().default('').describe('Name tag shown in preview renders only.'),
  speed: z.number().min(0.1).max(10).default(1).describe('Speed of the footage copy, the same as the clip on the video layer (1.05 = 5% faster).'),
});

const map: Record<(typeof reelEffectNames)[number], React.FC<EffectProps>> = {
  gridDive: GridDive,
  titleOrbit: TitleOrbit,
  magnifyingLens: MagnifyingLens,
  portal: Portal,
  cloneRoom: CloneRoom,
  infiniteZoom: InfiniteZoom,
  cubeSpin: CubeSpin,
  liquidGlass: LiquidGlass,
  screenInScreen: ScreenInScreen,
  frameBreak: (p) => <OutOfFrame {...p} tilt={-6} polaroid cutAt={-0.15} maxH={1000} />,
  tileTunnel: TileTunnel,
  depthUI: DepthUI,
  vertigo: Vertigo,
  phoneFan: PhoneFan,
  shatter: Shatter,
  spotlight: Spotlight,
  pullBackReveal: PullBackReveal,
  ribbonWrap: RibbonWrap,
  zoomThrough: ZoomThrough,
  headPopOut: (p) => <OutOfFrame {...p} tilt={0} polaroid={false} cutAt={0.42} maxH={620} />,
  assistantBeside: AssistantBeside,
  typewriterWall: TypewriterWall,
  reelFan: ReelFan,
  shutterStrike: ShutterStrike,
  beforeAfter: BeforeAfter,
  headlineWall: HeadlineWall,
  greenScreen: GreenScreen,
  digitalZoom: DigitalZoom,
  paperCut: PaperCut,
  uiWorld: UiWorld,
  doodleBoil: DoodleBoil,
  stickyText: StickyText,
  commentBubble: CommentBubble,
  phoneMockup: PhoneMockup,
  phoneCarousel: PhoneCarousel,
  glassFollowers: GlassFollowers,
  claudeWidget: ClaudeWidget,
  priceTags: PriceTags,
  guideStep: GuideStep,
  guidePhone: GuidePhone,
  sparkleBurst: SparkleBurst,
  kissOut: KissOut,
  angelHalo: AngelHalo,
  phoneExample: PhoneExample,
  githubGuide: GithubGuide,
  projectsWidget: ProjectsWidget,
  heartsUp: HeartsUp,
  questionWiggle: QuestionWiggle,
  arrowNote: ArrowNote,
  coordinatorPop: CoordinatorPop,
  jobSplit: JobSplit,
  cloudsDrift: CloudsDrift,
  laptopClose: LaptopClose,
  sunsetRun: SunsetRun,
  brainsLink: BrainsLink,
  memoryCards: MemoryCards,
  pillsToBox: PillsToBox,
  toolsConnect: ToolsConnect,
  wowCrowd: WowCrowd,
  waitlistCard: WaitlistCard,
  projectsDemo: ProjectsDemo,
  questionMarks: QuestionMarks,
  priceTag: PriceTag,
  codeVsApp: CodeVsApp,
  cardsToFolder: CardsToFolder,
  sortMeExe: SortMeExe,
  fileTree: FileTree,
  markerLine: MarkerLine,
  clutteredApp: ClutteredApp,
  claudeChat: ClaudeChat,
  cubeSpinCut: CubeSpinCut,
  drawMark: DrawMark,
  shushSecret: ShushSecret,
  comingSoonSign: ComingSoonSign,
  filesOut: FilesOut,
  kissBrand: KissBrand,
  planCard: PlanCard,
  faceBubble: FaceBubble,
  bodyOver: BodyOver,
  chartGrow: ChartGrow,
  glassType: GlassType,
  orbitAround: OrbitAround,
  coverStory: CoverStory,
  couchWall: CouchWall,
  flashEffect: FlashEffect,
  floatUp: FloatUp,
  speedEffect: SpeedEffect,
  spiderWeb: SpiderWeb,
  scrunchIntro: ScrunchIntro,
  shoeKick: ShoeKick,
  sceneBuild: SceneBuild,
  blendText: BlendText,
  effectListCard: EffectListCard,
  photoWall3d: PhotoWall3D,
  crayonWorld: CrayonWorld,
  brackets: Brackets,
  progressPills: ProgressPills,
  deliveryProp: DeliveryProp,
  dealerCards: DealerCards,
  shrinkToFrame: ShrinkToFrame,
  dayScheduleCard: DayScheduleCard,
  buttonCover: ButtonCover,
  handSign: HandSign,
  glassHookTitle: GlassHookTitle,
  glassPriceTags: GlassPriceTags,
  centerFlowCards: CenterFlow,
  headOver: HeadOver,
  glassPhone: GlassPhone,
  loaderCounter: LoaderCounter,
  glassIconTiles: GlassIconTiles,
  optionWheelGlass: OptionWheelGlass,
  laptopGlass: LaptopGlass,
  paperCollage: PaperCollage,
  glassThought: GlassThought,
  libraryDemo: LibraryDemo,
  glassChatUpload: GlassChatUpload,
  glassDownloadAll: GlassDownloadAll,
  glassSkillCard: GlassSkillCard,
  glassBioCard: GlassBioCard,
  glassCommentReply: GlassCommentReply,
  glassSign: GlassSign,
  glassFollowCard: GlassFollowCard,
  colorFade: ColorFade,
  glassChartGrow: GlassChartGrow,
  splitStepChat: SplitStepChat,
  splitStepDownloadAll: SplitStepDownloadAll,
  splitStepSkill: SplitStepSkill,
  gtaPosterScene: GtaPosterScene,
  gtaSunsetTitle: GtaSunsetTitle,
  gtaSwipe: GtaSwipe,
  glassToolTile: GlassToolTile,
  glassTiltCard: GlassTiltCard,
  recordingPanel: RecordingPanel,
  glassShredder: GlassShredder,
  spaceGauge: SpaceGauge,
  macDock: MacDock,
  glassLogoTile: GlassLogoTile,
  crashTestJingle: CrashTestJingle,
  tvFastForward: TvFastForward,
  whiteboardTitle: WhiteboardTitle,
  whiteboardThumb: WhiteboardThumb,
  paperCrashJingle: PaperCrashJingle,
  duduPresenter: DuduPresenter,
  balloonTitle: BalloonTitle,
  stepPillFlip: StepPillFlip,
  duduIntro: DuduIntro,
  duduPhoneSteps: DuduPhoneSteps,
  duduOutro: DuduOutro,
  captionPill: CaptionPill,
  tagTrio: TagTrio,
  fanCovers: FanCovers,
  chatNoEdit: ChatNoEdit,
  videoChatSwap: VideoChatSwap,
  recPuff: RecPuff,
  pillStack: PillStack,
  editingBar: EditingBar,
  countUp: CountUp,
  previewWall: PreviewWall,
  getEditor: GetEditor,
  claudeCuts: ClaudeCuts,
  claudeAnimates: ClaudeAnimates,
};

export const ReelEffect: React.FC<z.infer<typeof reelEffectSchema>> = ({effect, demoLabel, speed, ...props}) => {
  const Effect = map[effect];
  return (
    <SpeedContext.Provider value={speed ?? 1}>
      <AbsoluteFill style={{overflow: 'hidden'}}>
        <Effect {...props} />
        {demoLabel ? <Pill text={demoLabel} style={{left: 60, top: 150, fontSize: 34}} /> : null}
      </AbsoluteFill>
    </SpeedContext.Provider>
  );
};

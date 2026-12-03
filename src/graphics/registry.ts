import React from 'react';
import type {GraphicItem} from '../schema';
import {BarChart} from './BarChart';
import {BigNumber} from './BigNumber';
import {BrushHighlight} from './BrushHighlight';
import {LineChart} from './LineChart';
import {PieChart} from './PieChart';
import {BigWord} from './BigWord';
import {Callout} from './Callout';
import {HookHeadline} from './HookHeadline';
import {KineticLine} from './KineticLine';
import {PromptBox} from './PromptBox';
import {SearchBar} from './SearchBar';
import {ShrinkToDot} from './ShrinkToDot';
import {StrikeThrough} from './StrikeThrough';
import {PhoneMessages} from './PhoneMessages';
import {Toggles} from './Toggles';
import {Calendar} from './Calendar';
import {ExeWindow} from './ExeWindow';
import {FileCard} from './FileCard';
import {ToolPills} from './ToolPills';
import {Checklist} from './Checklist';
import {Flowchart} from './Flowchart';
import {MapRoute} from './MapRoute';
import {AngledScreen} from './AngledScreen';
import {EditorBuild} from './EditorBuild';
import {Transition} from './Transition';
import {ScreenTransition} from './ScreenTransition';
import {StickerOutline} from './StickerOutline';
import {InsetClip} from './InsetClip';
import {Clock} from './Clock';
import {TapedPhoto} from './TapedPhoto';
import {PaperNote} from './PaperNote';
import {ThoughtBubble} from './ThoughtBubble';
import {FolderFiles} from './FolderFiles';
import {FloatingCards} from './FloatingCards';
import {Disagree} from './Disagree';
import {ReleasePage} from './ReleasePage';
import {ReelEffect} from './ReelEffect';
import {MotionAnim} from './MotionAnim';
import {LottieAnim} from './LottieAnim';
import {Text} from './Text';
import {Picture} from './Picture';
import {Relight} from './Relight';
import {Filter} from './Filter';
import {VideoFx} from './VideoFx';
import {ZoomMove} from './Zoom';
import {VoiceZone} from './VoiceZone';
import {RetroPopup} from './RetroPopup';
import {TwoSizeHeadline} from './TwoSizeHeadline';
import {CurvedText} from './CurvedText';
import {CommandGrid} from './CommandGrid';
import {LightningStrike} from './LightningStrike';

// Maps the "type" field in timeline.json to a component. One line per graphic.
export const graphicComponents: {[K in GraphicItem['type']]: React.FC<Extract<GraphicItem, {type: K}>['props']>} = {
  promptBox: PromptBox,
  searchBar: SearchBar,
  bigWord: BigWord,
  kineticLine: KineticLine,
  strikeThrough: StrikeThrough,
  shrinkToDot: ShrinkToDot,
  hookHeadline: HookHeadline,
  callout: Callout,
  bigNumber: BigNumber,
  barChart: BarChart,
  lineChart: LineChart,
  pieChart: PieChart,
  brushHighlight: BrushHighlight,
  phoneMessages: PhoneMessages,
  toggles: Toggles,
  calendar: Calendar,
  exeWindow: ExeWindow,
  fileCard: FileCard,
  toolPills: ToolPills,
  checklist: Checklist,
  flowchart: Flowchart,
  mapRoute: MapRoute,
  angledScreen: AngledScreen,
  editorBuild: EditorBuild,
  transition: Transition,
  screenTransition: ScreenTransition,
  stickerOutline: StickerOutline,
  insetClip: InsetClip,
  clock: Clock,
  tapedPhoto: TapedPhoto,
  paperNote: PaperNote,
  thoughtBubble: ThoughtBubble,
  folderFiles: FolderFiles,
  floatingCards: FloatingCards,
  disagree: Disagree,
  releasePage: ReleasePage,
  reelEffect: ReelEffect,
  motionAnim: MotionAnim,
  lottie: LottieAnim,
  text: Text,
  picture: Picture,
  relight: Relight,
  filter: Filter,
  videoFx: VideoFx,
  zoom: ZoomMove,
  voiceZone: VoiceZone,
  retroPopup: RetroPopup,
  twoSizeHeadline: TwoSizeHeadline,
  curvedText: CurvedText,
  commandGrid: CommandGrid,
  lightningStrike: LightningStrike,
};

import {z} from 'zod';

// Voice effect on part of the video: while this block is on the timeline, their voice
// plays with the effect (echo, robot, deeper...) without splitting the clip. The page server makes the
// changed sound of each video under the block once (sources: video src -> changed sound), and the video
// layer switches to it for this time only (applied in VideoTrack). This item draws nothing itself.
export const voiceZoneSchema = z.object({
  effect: z.string().default('echo'),
  fade: z.number().min(0).max(1).default(0.05).describe('Seconds to blend from their normal voice into the effect and back.'),
  sources: z.record(z.string(), z.string()).default({}).describe('For each video under the block (src inside public/): its changed sound (media/voice/...).'),
});
export type VoiceZoneProps = z.infer<typeof voiceZoneSchema>;

export const VoiceZone: React.FC<VoiceZoneProps> = () => null;

import {createContext} from 'react';
import type {GraphicItem} from './schema';

// Filters and video effects that change the footage itself. Collected once from the visible graphics
// layers and read by the video layer, which applies the ones active at the current time.
export type FootageLook = Extract<GraphicItem, {type: 'filter' | 'videoFx' | 'zoom' | 'voiceZone'}>;
export const LookContext = createContext<FootageLook[]>([]);

// Start (seconds) of the graphic item being drawn. Looks that start with the video (at 0) appear at
// once instead of blending in, so the first frames are not the untouched footage.
export const ItemStartContext = createContext(1);
export const startsWithVideo = (start: number) => start < 0.02;

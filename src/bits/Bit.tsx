// Slot for extra animation packs. Empty in this version: no kinds, never matches, draws nothing.
// src/graphics/MotionAnim.tsx asks this file whether an animation kind belongs to a pack.
import type React from 'react';

export const bitKinds: string[] = [];
export const isBit = (_kind: string) => false;
export const Bit: React.FC<Record<string, unknown>> = () => null;

import React from 'react';
import {fonts} from '../brand';

// Kristi draws a font-maker logo instead of "%" and "-" (seen on renders, 2026-10-21),
// so these characters fall back to the bold UI font.
const UNSAFE = /([%-])/;

export const HandText: React.FC<{text: string}> = ({text}) => (
  <>
    {text.split(UNSAFE).map((part, i) =>
      UNSAFE.test(part) ? (
        <span key={i} style={{fontFamily: fonts.ui, fontWeight: 800, fontSize: '0.55em'}}>
          {part}
        </span>
      ) : (
        part
      ),
    )}
  </>
);

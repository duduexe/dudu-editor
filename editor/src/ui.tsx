import React, {useState} from 'react';
import {colors} from '../../src/brand';
import {useSwatches} from './prefs';

export const fmt = (s: number) => {
  if (s < -0.001) return 'Cover'; // the cover block in front of 0:00
  const m = Math.floor(s / 60);
  const sec = s - m * 60;
  return `${String(m).padStart(2, '0')}:${sec.toFixed(1).padStart(4, '0')}`;
};

export const kitColors = [colors.veryLightLilac, colors.veryLightPink, colors.lightLilac, colors.lilac, colors.sunset, colors.bubblegum, colors.ink, '#FFFFFF', '#000000'];

export const Section: React.FC<{title: string; children: React.ReactNode; open?: boolean; toggle?: {on: boolean; set: (on: boolean) => void}}> = ({title, children, open = true, toggle}) => {
  const [o, setO] = useState(open);
  const shown = toggle ? toggle.on && o : o;
  return (
    <div className="section">
      <div className="section-head" onClick={() => setO(!o)}>
        {toggle ? (
          <input
            type="checkbox"
            checked={toggle.on}
            onClick={(e) => e.stopPropagation()}
            onChange={(e) => {
              toggle.set(e.target.checked);
              if (e.target.checked) setO(true);
            }}
          />
        ) : null}
        <span>{title}</span>
        <span className="chev">{o ? '▾' : '▸'}</span>
      </div>
      {shown ? <div className="section-body">{children}</div> : null}
    </div>
  );
};

export const Row: React.FC<{label: string; children: React.ReactNode; hint?: string}> = ({label, children, hint}) => (
  <div className="row" title={hint}>
    <span className="row-label">{label}</span>
    <div className="row-ctl">{children}</div>
  </div>
);

export const Slider: React.FC<{value: number; min: number; max: number; step?: number; onChange: (v: number) => void; unit?: string; show?: (v: number) => string}> = ({value, min, max, step = 1, onChange, unit, show}) => (
  <div className="slider">
    <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    {show ? (
      <span className="num">{show(value)}</span>
    ) : (
      <input
        className="num"
        type="number"
        step={step}
        value={Math.round(value * 1000) / 1000}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (!Number.isNaN(v)) onChange(v);
        }}
      />
    )}
    {unit ? <span className="unit">{unit}</span> : null}
  </div>
);

export const Num: React.FC<{value: number; onChange: (v: number) => void; step?: number; min?: number}> = ({value, onChange, step = 0.1, min}) => (
  <input
    className="num wide"
    type="number"
    step={step}
    min={min}
    value={Math.round(value * 1000) / 1000}
    onChange={(e) => {
      const v = Number(e.target.value);
      if (!Number.isNaN(v)) onChange(min !== undefined ? Math.max(min, v) : v);
    }}
  />
);

export const Color: React.FC<{value: string; onChange: (v: string) => void}> = ({value, onChange}) => (
  <div className="colors">
    {useSwatches().map((c) => (
      <button key={c} className={`swatch${value.toLowerCase() === c.toLowerCase() ? ' on' : ''}`} style={{background: c}} title={c} onClick={() => onChange(c)} />
    ))}
    <input type="color" value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#ffffff'} onChange={(e) => onChange(e.target.value.toUpperCase())} title="Any colour" />
  </div>
);

export const Seg = <T extends string>({value, options, onChange}: {value: T; options: {v: T; label: string}[]; onChange: (v: T) => void}) => (
  <div className="seg">
    {options.map((o) => (
      <button key={o.v} className={o.v === value ? 'on' : ''} onClick={() => onChange(o.v)}>
        {o.label}
      </button>
    ))}
  </div>
);

export const Toggle: React.FC<{value: boolean; onChange: (v: boolean) => void; label?: string}> = ({value, onChange, label}) => (
  <label className="check">
    <input type="checkbox" checked={value} onChange={(e) => onChange(e.target.checked)} /> {label}
  </label>
);

// Volume shown in decibels like CapCut (1 = 0 dB).
export const toDb = (v: number) => (v <= 0.0001 ? '-∞ dB' : `${(20 * Math.log10(v)).toFixed(1)} dB`);

// A small ⓘ next to a title: the explanation shows when the pointer is on it (the user instructions in a
// little icon on hover instead of always on the page).
// Near the right edge of the window the explanation opens to the left, so it is never cut off.
export const Info: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [left, setLeft] = React.useState(false);
  const place = (e: React.SyntheticEvent<HTMLSpanElement>) => setLeft(e.currentTarget.getBoundingClientRect().left > window.innerWidth - 380);
  return (
    <span className={`info${left ? ' open-left' : ''}`} tabIndex={0} aria-label="Explanation" onMouseEnter={place} onFocus={place}>
      ⓘ<span className="info-pop">{children}</span>
    </span>
  );
};

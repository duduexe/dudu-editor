import React, {useEffect, useRef, useState} from 'react';
import {relightPresets} from '../../src/graphics/Relight';
import {animCombo, animIn, animOut, type Anim} from '../../src/clipAnim';
import {adjustInfo, adjustKeys, filterGroups, filterPresets} from '../../src/looks';
import {videoFxList} from '../../src/graphics/VideoFx';
import {api, edit, frameH, frameW, mediaDuration, set, useStore} from './store';
import {overFrame} from './TimelinePanel';
import {FilterThumb, setAnim, useStill} from './LooksTabs';
import {addPreset, askName, pickFilter, pickTextStyle, removePreset, usePresets} from './presets';
import {TextAnimPicker} from './TextAnimPicker';
import {addFontFile} from './fonts';
import {putChoices, useChoices} from './prefs';
import {addDrop, applySpeed, extractSound, find, label, round, type SpeedMode} from './ops';
import type {Item, Props, Track} from './types';
import {Color, Num, Row, Section, Seg, Slider, Toggle, fmt, toDb} from './ui';

// Fonts that are always there (public/assets/fonts). Their own fonts are added from them Fonts folder.
export const builtInFonts = [
  {family: 'Poppins', label: 'Poppins'},
  {family: '"Classic", "Noto Sans"', label: 'Classic (caption font)'},
  {family: 'Noto Sans', label: 'Noto Sans'},
  {family: 'Poppins', label: 'Poppins'},
  {family: 'Fredoka', label: 'Fredoka'},
  {family: 'Kristi', label: 'Kristi'},
  {family: 'Gochi Hand', label: 'Gochi Hand'},
  {family: 'Kristi', label: 'Kristi'},
  {family: 'DejaVu Serif', label: 'DejaVu Serif'},
  {family: 'Instrument Serif Italic', label: 'Instrument Serif Italic (secondary subtitle)'},
  {family: 'TeX Gyre Heros Condensed', label: 'TeX Gyre Heros Condensed (secondary subtitle)'},
];

const css = (family: string) => (family.includes('"') || family.includes(',') ? family : `"${family}"`);

const hexA = (hex: string, a: number) => {
  const m = /^#([0-9a-f]{6})$/i.exec(hex);
  if (!m) return hex;
  const n = parseInt(m[1], 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${Math.round(a * 100) / 100})`;
};
const splitA = (c: string): [string, number] => {
  const m = /^rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)$/i.exec(c.trim());
  if (!m) return [c, 1];
  const hex = '#' + [m[1], m[2], m[3]].map((x) => Number(x).toString(16).padStart(2, '0')).join('').toUpperCase();
  return [hex, m[4] !== undefined ? Number(m[4]) : 1];
};

export const FontPicker: React.FC<{value: string; onPick: (family: string, file: string) => void; up?: boolean}> = ({value, onPick, up}) => {
  const userFonts = useStore((s) => s.userFonts);
  const [open, setOpen] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  // Built-in fonts first, then hers grouped by the subfolders of them Fonts folder.
  // Each built-in font once (2026-11-26: the public copy swaps paid fonts for free ones, so Poppins and Kristi came twice).
  const all = [
    ...builtInFonts.filter((f, i) => builtInFonts.findIndex((g) => g.family === f.family) === i).map((f) => ({...f, file: '', group: 'Built in'})),
    ...[...userFonts].sort((a, b) => (a.group ?? '').localeCompare(b.group ?? '') || a.family.localeCompare(b.family)).map((f) => ({family: f.family, label: f.family, file: f.file, group: `Your fonts: ${f.group || 'Fonts'}`})),
  ];
  const cur = all.find((f) => f.family === value);
  return (
    <div className="fontpick">
      <button className="fontpick-btn" style={{fontFamily: css(value)}} onClick={() => setOpen(!open)}>
        {cur?.label ?? value} ▾
      </button>
      {open ? (
        <div className={`fontpick-list${up ? ' up' : ''}`}>
          {all.map((f, i) => (
            <React.Fragment key={f.label + f.group}>
            {i === 0 || all[i - 1].group !== f.group ? <div className="fontpick-group">{f.group}</div> : null}
            <div
              className={`fontpick-item${f.family === value ? ' on' : ''}`}
              style={{fontFamily: css(f.family)}}
              onClick={() => {
                onPick(f.family, f.file);
                setOpen(false);
              }}
            >
              {f.label}
            </div>
            </React.Fragment>
          ))}
          <div className="fontpick-add" onClick={() => file.current?.click()} title="A .ttf, .otf, .woff or .woff2 file from your computer">
            + Add a font file…
          </div>
        </div>
      ) : null}
      <input
        ref={file}
        type="file"
        accept=".ttf,.otf,.woff,.woff2"
        hidden
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (!f) return;
          try {
            const added = await addFontFile(f);
            onPick(added.family, added.file);
            setOpen(false);
          } catch (err) {
            alert((err as Error).message);
          }
        }}
      />
    </div>
  );
};

// Text styling controls, used for free text and for the captions style.
export const TextStyleEditor: React.FC<{style: Props; change: (fn: (s: Props) => void, key: string) => void; caption?: boolean; noPresets?: boolean}> = ({style: s, change, caption, noPresets}) => {
  const stroke = s.stroke ?? {};
  const glow = s.glow ?? {};
  const shadow = s.shadow ?? {};
  const bg = s.background ?? {};
  const [shHex, shA] = splitA(shadow.color ?? 'rgba(42,26,60,0.6)');
  const sub = (k: string, patch: Props) => change((st) => void (st[k] = {...(st[k] ?? {}), ...patch}), `${k}-${Object.keys(patch).join()}`);
  const mine = usePresets().textStyles;
  return (
    <>
      {noPresets ? null : (
      <Section title="My text styles">
        {mine.length ? (
          <div className="my-presets">
            {mine.map((m) => (
              <span key={m.id} className="my-preset">
                <button
                  title="Use this style"
                  style={{fontFamily: m.props.font?.includes(',') ? m.props.font : `"${m.props.font ?? 'Poppins'}"`, fontWeight: m.props.weight, color: m.props.color}}
                  onClick={() => change((st) => Object.assign(st, structuredClone(m.props)), `preset-${m.id}`)}
                >
                  {m.name}
                </button>
                <button className="x" title="Remove from my styles" onClick={() => confirm(`Remove "${m.name}" from your styles?`) && removePreset('textStyles', m.id)}>
                  ×
                </button>
              </span>
            ))}
          </div>
        ) : (
          <p className="note">Styles you save appear here, in every project.</p>
        )}
        <button
          onClick={() => {
            const n = askName('text style', String(s.font ?? 'My style').replace(/["]/g, '').split(',')[0]);
            if (n) void addPreset('textStyles', n, pickTextStyle(s));
          }}
        >
          Save this style…
        </button>
      </Section>
      )}
      <Section title="Basic">
        <Row label="Font">
          <FontPicker
            value={s.font ?? (caption ? '"Classic", "Noto Sans"' : 'Poppins')}
            onPick={(family, file) =>
              change((st) => {
                st.font = family;
                st.fontFile = file;
              }, 'font')
            }
          />
        </Row>
        <Row label="Weight">
          <select value={s.weight ?? (caption ? 700 : 800)} onChange={(e) => change((st) => void (st.weight = Number(e.target.value)), 'weight')}>
            {[300, 400, 500, 600, 700, 800, 900].map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </Row>
        <Row label="Size">
          <Slider value={s.size ?? (caption ? 64 : 96)} min={16} max={400} onChange={(v) => change((st) => void (st.size = v), 'size')} />
        </Row>
        <Row label="Colour">
          <Color value={s.color ?? '#F3EDFF'} onChange={(v) => change((st) => void (st.color = v), 'color')} />
        </Row>
        <Row label="Align">
          <Seg
            value={s.align ?? 'center'}
            options={[
              {v: 'left', label: 'Left'},
              {v: 'center', label: 'Centre'},
              {v: 'right', label: 'Right'},
            ]}
            onChange={(v) => change((st) => void (st.align = v), 'align')}
          />
        </Row>
        <Row label="Letter spacing">
          <Slider value={s.letterSpacing ?? (caption ? -1 : 0)} min={-10} max={40} onChange={(v) => change((st) => void (st.letterSpacing = v), 'ls')} unit="px" />
        </Row>
        <Row label="Line spacing">
          <Slider value={s.lineHeight ?? 1.15} min={0.7} max={2.5} step={0.05} onChange={(v) => change((st) => void (st.lineHeight = v), 'lh')} />
        </Row>
        <Row label="Capitals">
          <Toggle value={!!s.uppercase} onChange={(v) => change((st) => void (st.uppercase = v), 'upper')} label="ALL CAPS" />
        </Row>
      </Section>
      <Section title="Stroke" toggle={{on: !!stroke.on, set: (on) => sub('stroke', {on})}}>
        <Row label="Thickness">
          <Slider value={stroke.width ?? 6} min={0} max={30} onChange={(v) => sub('stroke', {width: v})} unit="px" />
        </Row>
        <Row label="Colour">
          <Color value={stroke.color ?? '#452785'} onChange={(v) => sub('stroke', {color: v})} />
        </Row>
      </Section>
      <Section title="Glow" toggle={{on: !!glow.on, set: (on) => sub('glow', {on})}}>
        <Row label="Colour">
          <Color value={glow.color ?? '#C5A1F4'} onChange={(v) => sub('glow', {color: v})} />
        </Row>
        <Row label="Range">
          <Slider value={glow.size ?? 24} min={0} max={100} onChange={(v) => sub('glow', {size: v})} unit="px" />
        </Row>
        <Row label="Intensity">
          <Slider value={glow.strength ?? 2} min={1} max={4} onChange={(v) => sub('glow', {strength: v})} />
        </Row>
      </Section>
      <Section title="Shadow" toggle={{on: !!shadow.on, set: (on) => sub('shadow', {on})}}>
        <Row label="Colour">
          <Color value={shHex} onChange={(v) => sub('shadow', {color: hexA(v, shA)})} />
        </Row>
        <Row label="Strength">
          <Slider value={shA} min={0} max={1} step={0.05} onChange={(v) => sub('shadow', {color: hexA(shHex, v)})} />
        </Row>
        <Row label="Blur">
          <Slider value={shadow.blur ?? 20} min={0} max={80} onChange={(v) => sub('shadow', {blur: v})} unit="px" />
        </Row>
        <Row label="Distance x">
          <Slider value={shadow.x ?? 0} min={-60} max={60} onChange={(v) => sub('shadow', {x: v})} unit="px" />
        </Row>
        <Row label="Distance y">
          <Slider value={shadow.y ?? 6} min={-60} max={60} onChange={(v) => sub('shadow', {y: v})} unit="px" />
        </Row>
      </Section>
      <Section title="Background box" open={false} toggle={{on: !!bg.on, set: (on) => sub('background', {on})}}>
        <Row label="Colour">
          <Color value={bg.color ?? '#F3EDFF'} onChange={(v) => sub('background', {color: v})} />
        </Row>
        <Row label="Padding">
          <Slider value={bg.padding ?? 24} min={0} max={80} onChange={(v) => sub('background', {padding: v})} unit="px" />
        </Row>
        <Row label="Corners">
          <Slider value={bg.radius ?? 20} min={0} max={80} onChange={(v) => sub('background', {radius: v})} unit="px" />
        </Row>
      </Section>
    </>
  );
};

const VolumeRows: React.FC<{p: Props; up: (fn: (p: Props) => void, key: string) => void; audio?: boolean}> = ({p, up, audio}) => (
  <Section title="Audio">
    <Row label="Volume">
      <Slider value={p.volume ?? 1} min={0} max={2} step={0.01} onChange={(v) => up((x) => void (x.volume = v), 'vol')} show={toDb} />
    </Row>
    {audio ? (
      <>
        <Row label="Fade in">
          <Slider value={p.fadeIn ?? 0} min={0} max={10} step={0.1} onChange={(v) => up((x) => void (x.fadeIn = v), 'fi')} unit="s" />
        </Row>
        <Row label="Fade out">
          <Slider value={p.fadeOut ?? 0} min={0} max={10} step={0.1} onChange={(v) => up((x) => void (x.fadeOut = v), 'fo')} unit="s" />
        </Row>
        <Row label="Repeat" hint="Repeat the file until the item ends (for music)">
          <Toggle value={!!p.loop} onChange={(v) => up((x) => void (x.loop = v), 'loop')} label="Loop" />
        </Row>
        <Row label="Under voice" hint="Lowers the volume while you speak (uses the caption words)">
          <Toggle
            value={p.duck !== undefined || p.duckTo !== undefined}
            onChange={(v) =>
              up((x) => {
                delete x.duckTo;
                if (v) x.duck = 0.4;
                else delete x.duck;
              }, 'duck')
            }
            label="Lower while I speak"
          />
        </Row>
        {p.duck !== undefined || p.duckTo !== undefined ? (
          <Row label="While I speak" hint="Share of the volume above while you speak">
            <Slider
              value={Math.round((p.duck ?? Math.min(1, (p.duckTo ?? 0) / Math.max(0.01, p.volume ?? 1))) * 100)}
              min={0}
              max={100}
              onChange={(v) =>
                up((x) => {
                  delete x.duckTo;
                  x.duck = v / 100;
                }, 'duckv')
              }
              unit="%"
            />
          </Row>
        ) : null}
        {p.duck !== undefined || p.duckTo !== undefined ? (
          <Row label="Fade" hint="How gently the music goes down and comes back up around your voice">
            <Slider value={p.duckFade ?? 1} min={0.1} max={3} step={0.1} onChange={(v) => up((x) => void (x.duckFade = v), 'duckf')} unit="s" />
          </Row>
        ) : null}
      </>
    ) : null}
    <Row label="Skip start" hint="Seconds skipped at the start of the file">
      <Num value={p.trimStart ?? 0} min={0} onChange={(v) => up((x) => void (x.trimStart = v), 'trim')} />
    </Row>
  </Section>
);

const GenericProps: React.FC<{p: Props; up: (fn: (p: Props) => void, key: string) => void}> = ({p, up}) => (
  <Section title="Settings">
    {Object.entries(p).map(([k, v]) => {
      if (typeof v === 'number') return <Row key={k} label={k}><Num value={v} onChange={(n) => up((x) => void (x[k] = n), k)} step={1} /></Row>;
      if (typeof v === 'boolean') return <Row key={k} label={k}><Toggle value={v} onChange={(b) => up((x) => void (x[k] = b), k)} /></Row>;
      if (typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) return <Row key={k} label={k}><Color value={v} onChange={(c) => up((x) => void (x[k] = c), k)} /></Row>;
      if (typeof v === 'string')
        return (
          <Row key={k} label={k}>
            {v.length > 40 ? <textarea value={v} rows={3} onChange={(e) => up((x) => void (x[k] = e.target.value), k)} /> : <input value={v} onChange={(e) => up((x) => void (x[k] = e.target.value), k)} />}
          </Row>
        );
      return <JsonField key={k} name={k} value={v} onSet={(nv) => up((x) => void (x[k] = nv), k)} />;
    })}
  </Section>
);

const JsonField: React.FC<{name: string; value: unknown; onSet: (v: unknown) => void}> = ({name, value, onSet}) => {
  const [text, setText] = useState(JSON.stringify(value, null, 1));
  const [bad, setBad] = useState(false);
  return (
    <Row label={name}>
      <textarea
        className={`json${bad ? ' bad' : ''}`}
        rows={Math.min(8, text.split('\n').length)}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          try {
            onSet(JSON.parse(text));
            setBad(false);
          } catch {
            setBad(true);
          }
        }}
      />
    </Row>
  );
};

// "Save as my preference": they likes an element and says why; a dated line with its settings
// goes into their preferences file (Settings › My preferences), which Claude reads before every video.
const SavePreference: React.FC<{track: Track; item: Item}> = ({track, item}) => {
  const [open, setOpen] = useState(false);
  const [why, setWhy] = useState('');
  const [done, setDone] = useState('');
  const what = label(track, item);
  const settings = () => {
    const src = track.kind === 'captions' ? {captionStyle: track.style ?? {}, template: item.props.template} : {type: item.type, props: item.props, layout: item.layout};
    const s = JSON.stringify(src, (k, v) => (k === 'words' || k === 'src' ? undefined : v));
    return s.length > 700 ? `${s.slice(0, 700)}…` : s;
  };
  if (!open)
    return (
      <div className="save-pref">
        <button onClick={() => setOpen(true)} title="Claude reuses what you like in your next videos">
          ✎ Add a note to my preferences
        </button>
        {done ? <span className="note">{done}</span> : null}
      </div>
    );
  return (
    <div className="save-pref open">
      <p className="note">What do you like about this {track.kind === 'captions' ? 'caption style' : 'element'}? Claude will reuse it in your next videos.</p>
      <textarea rows={2} autoFocus placeholder="For example: always use this pill for prices, same colours and size" value={why} onChange={(e) => setWhy(e.target.value)} />
      <div className="sb-row-edit-btns">
        <button
          className="big-btn"
          disabled={!why.trim()}
          onClick={async () => {
            const section = track.kind === 'captions' ? 'captions' : item.type === 'text' ? 'titles' : 'other';
            await api('/api/preferences/add', {method: 'POST', body: JSON.stringify({section, text: `${why.trim()} (saved from "${what}"; its settings: ${settings()})`})});
            setOpen(false);
            setWhy('');
            setDone('Saved in your personal preferences ✓');
            setTimeout(() => setDone(''), 3000);
          }}
        >
          Save
        </button>
        <button onClick={() => setOpen(false)}>Cancel</button>
      </div>
    </div>
  );
};

// Favourite or preferred style: they styles captions or a text in the editor, then keeps it.
// Favourite = one more style to pick from. Preferred = the default Claude uses (Settings › Your personal preferences).
const StyleKeeper: React.FC<{track: Track; item: Item}> = ({track, item}) => {
  const c = useChoices();
  const [done, setDone] = useState('');
  const [part, setPart] = useState('');
  const say = (t: string) => {
    setDone(t);
    setTimeout(() => setDone(''), 3000);
  };
  if (track.kind === 'captions') {
    const style = structuredClone(item.props.style ?? track.style ?? {}) as Props;
    return (
      <div className="style-keeper">
        <button
          onClick={() => {
            const n = askName('favourite caption style', 'My captions');
            if (!n) return;
            putChoices({captionFavourites: [...(c.captionFavourites ?? []).filter((f) => f.name !== n), {id: Date.now().toString(36), name: n, style}]});
            say('Added to your favourite caption styles ✓');
          }}
        >
          ♡ Add as favourite
        </button>
        <button
          onClick={() => {
            if (!confirm('Use this caption look as your preferred caption style for every new video?')) return;
            putChoices({caption: style});
            say('Your preferred caption style ✓');
          }}
        >
          ★ Add as preferred style
        </button>
        {done ? <span className="note">{done}</span> : null}
      </div>
    );
  }
  if (item.type !== 'text') return null;
  const parts = c.titles ?? [];
  const style = pickTextStyle(item.props.style ?? {});
  return (
    <div className="style-keeper">
      <button
        onClick={() => {
          const n = askName('text style', String(style.font ?? 'My style').replace(/["]/g, '').split(',')[0]);
          if (n) void addPreset('textStyles', n, style).then(() => say('Added to My text styles ✓'));
        }}
      >
        ♡ Add as favourite
      </button>
      <select
        value={part}
        onChange={(e) => {
          const v = e.target.value;
          setPart('');
          if (!v) return;
          if (v === '+new') {
            const n = askName('title part', 'Pop words');
            if (n) putChoices({titles: [...parts, {id: Date.now().toString(36), name: n, props: style}]});
            if (n) say(`Your preferred style for “${n}” ✓`);
            return;
          }
          const t = parts.find((x) => x.id === v);
          if (t && confirm(`Use this look as your preferred style for “${t.name}”?`)) {
            putChoices({titles: parts.map((x) => (x.id === v ? {...x, props: style} : x))});
            say(`Your preferred style for “${t.name}” ✓`);
          }
        }}
      >
        <option value="">★ Add as preferred style for…</option>
        {parts.map((t) => (
          <option key={t.id} value={t.id}>
            {t.name}
          </option>
        ))}
        <option value="+new">A new part…</option>
      </select>
      {done ? <span className="note">{done}</span> : null}
    </div>
  );
};

export const Inspector: React.FC = () => {
  const timeline = useStore((s) => s.timeline);
  const selected = useStore((s) => s.selected);
  const f = find(timeline, selected);
  if (!timeline) return <div className="inspector" />;
  if (!f) return <Help />;
  const {track, item} = f;
  const at = (fn: (t: Track, i: Item) => void, key: string) =>
    edit((t) => {
      const ff = find(t, selected);
      if (ff) fn(ff.track, ff.item);
    }, `${item.id}-${key}`);
  const up = (fn: (p: Props) => void, key: string) => at((_t, i) => fn(i.props), key);

  return (
    <div className="inspector">
      <div className="insp-title">{label(track, item)}</div>
      <SavePreference key={item.id} track={track} item={item} />
      <StyleKeeper track={track} item={item} />
      <Section title="Timing">
        <Row label="Starts at">
          <Num value={item.start} min={0} onChange={(v) => at((_t, i) => void (i.start = round(v)), 'start')} />
          <span className="unit">s</span>
        </Row>
        <Row label="Length">
          <Num value={item.duration} min={0.1} onChange={(v) => at((_t, i) => void (i.duration = round(v)), 'dur')} />
          <span className="unit">s ({fmt(item.start)} → {fmt(item.start + item.duration)})</span>
        </Row>
      </Section>

      {track.kind === 'video' ? <VideoSettings item={item} at={at} up={up} /> : null}
      {track.kind === 'video' ? <MaskSection item={item} up={up} /> : null}
      {track.kind === 'audio' ? <VolumeRows p={item.props} up={up} audio /> : null}
      {track.kind === 'video' || track.kind === 'audio' ? <VoiceSection item={item} up={up} /> : null}
      {item.type === 'filter' ? <FilterSettings item={item} up={up} /> : null}
      {item.type === 'videoFx' ? <VideoFxSettings item={item} up={up} /> : null}
      {item.type === 'screenTransition' ? <ScreenTransitionSettings item={item} up={up} /> : null}
      {item.type === 'zoom' ? <ZoomSettings item={item} up={up} /> : null}
      {item.type === 'voiceZone' ? <VoiceZoneSettings item={item} up={up} /> : null}
      {track.kind === 'captions' ? <CaptionSettings track={track} item={item} at={at} /> : null}
      {item.type === 'text' ? <TextSettings item={item} up={up} /> : null}
      {item.type === 'relight' ? <RelightSettings item={item} up={up} /> : null}
      {item.type === 'picture' ? (
        <Section title="Picture">
          <Row label="Width"><Slider value={item.props.width ?? 640} min={40} max={1600} onChange={(v) => up((p) => void (p.width = v), 'w')} unit="px" /></Row>
          <Row label="Corners"><Slider value={item.props.radius ?? 24} min={0} max={200} onChange={(v) => up((p) => void (p.radius = v), 'r')} unit="px" /></Row>
          <Row label="Border"><Slider value={item.props.border ?? 0} min={0} max={40} onChange={(v) => up((p) => void (p.border = v), 'b')} unit="px" /></Row>
          <Row label="Border colour"><Color value={item.props.borderColor ?? '#F3EDFF'} onChange={(v) => up((p) => void (p.borderColor = v), 'bc')} /></Row>
          <Row label="Shadow"><Toggle value={item.props.shadow ?? true} onChange={(v) => up((p) => void (p.shadow = v), 'sh')} /></Row>
          <Row label="Line around it"><Slider value={item.props.outline ?? 0} min={0} max={60} onChange={(v) => up((p) => void (p.outline = v), 'ol')} unit="px" /></Row>
          <Row label="Line colour"><Color value={item.props.outlineColor ?? '#FFFFFF'} onChange={(v) => up((p) => void (p.outlineColor = v), 'oc')} /></Row>
        </Section>
      ) : null}
      {track.kind === 'video' || (track.kind === 'graphics' && !['text', 'relight', 'filter', 'videoFx', 'zoom', 'voiceZone', 'screenTransition'].includes(item.type ?? '')) ? <AnimSection item={item} sel={selected} /> : null}
      {track.kind === 'graphics' && !['text', 'relight', 'picture', 'filter', 'videoFx', 'zoom', 'voiceZone', 'screenTransition'].includes(item.type ?? '') ? <GenericProps p={item.props} up={up} /> : null}

      {track.kind === 'graphics' && !['relight', 'filter', 'videoFx', 'zoom', 'voiceZone', 'screenTransition'].includes(item.type ?? '') ? (
        <Section title="Position and size" open={!!item.layout}>
          <p className="note">Drag it on the video, pull a corner to resize, the top dot to rotate.</p>
          <Row label="Move x"><Num value={item.layout?.x ?? 0} step={1} onChange={(v) => at((_t, i) => void (i.layout = {...(i.layout ?? {x: 0, y: 0, scale: 1, rotation: 0, ox: 540, oy: 960}), x: v}), 'lx')} /></Row>
          <Row label="Move y"><Num value={item.layout?.y ?? 0} step={1} onChange={(v) => at((_t, i) => void (i.layout = {...(i.layout ?? {x: 0, y: 0, scale: 1, rotation: 0, ox: 540, oy: 960}), y: v}), 'ly')} /></Row>
          <Row label="Size"><Slider value={Math.round((item.layout?.scale ?? 1) * 100)} min={10} max={400} onChange={(v) => at((_t, i) => void (i.layout = {...(i.layout ?? {x: 0, y: 0, scale: 1, rotation: 0, ox: 540, oy: 960}), scale: v / 100}), 'ls')} unit="%" /></Row>
          <Row label="Rotation"><Slider value={item.layout?.rotation ?? 0} min={-180} max={180} onChange={(v) => at((_t, i) => void (i.layout = {...(i.layout ?? {x: 0, y: 0, scale: 1, rotation: 0, ox: 540, oy: 960}), rotation: v}), 'lr')} unit="°" /></Row>
          <button onClick={() => at((_t, i) => void delete i.layout, 'lreset')}>Reset position and size</button>
        </Section>
      ) : null}
    </div>
  );
};

const speeds = [0.5, 0.75, 1, 1.1, 1.25, 1.5, 2];
// What follows a speed change: this clip only, video + captions, or everything.
let speedMode: SpeedMode = 'captions';
// Sound in its own layer: the clip's sound (or the sound of every clip of this layer) moves to a
// "Clip sound" layer, so it can be cut, moved, faded or turned down on its own.
const ClipSound: React.FC<{item: Item}> = ({item}) => {
  const [msg, setMsg] = useState('');
  const timeline = useStore((s) => s.timeline);
  const track = timeline?.tracks.find((tr) => tr.items.some((i) => i.id === item.id));
  const taken = !!timeline?.tracks.some((tr) => tr.kind === 'audio' && tr.items.some((i) => (i.props as {fromClip?: string}).fromClip === item.id));
  if (!track || track.kind !== 'video') return null;
  const run = (all: boolean) => {
    let n = 0;
    edit((t) => void (n = extractSound(t, track.id, all ? track.items.map((i) => i.id) : [item.id])));
    setMsg(n ? `Done: the sound of ${n} clip${n > 1 ? 's is' : ' is'} on the “Clip sound” layer. Cmd+Z undoes it.` : 'Nothing to move: those clips are silent or their sound is already on its own layer.');
  };
  return (
    <Section title="Sound in its own layer" open={false}>
      {taken ? <p className="note">The sound of this clip is already on the “Clip sound” layer; the clip itself is silent.</p> : null}
      <p className="note">Moves the sound to a “Clip sound” layer on the timeline, at the same place and speed, so you can cut, move, fade or turn it down on its own. The clip itself goes silent.</p>
      <button disabled={taken} onClick={() => run(false)}>
        Move the sound of this clip
      </button>
      <button onClick={() => run(true)}>Move the sound of every clip on this layer</button>
      {msg ? <p className="note ok">{msg}</p> : null}
    </Section>
  );
};

const VideoSettings: React.FC<{item: Item; at: (fn: (t: Track, i: Item) => void, key: string) => void; up: (fn: (p: Props) => void, key: string) => void}> = ({item, at, up}) => {
  const [mode, setModeState] = useState<SpeedMode>(speedMode);
  const setMode = (m: SpeedMode) => {
    speedMode = m;
    setModeState(m);
  };
  const setSpeed = (v: number) =>
    edit((t) => {
      const tr = t.tracks.find((x) => x.items.some((i) => i.id === item.id));
      if (tr) applySpeed(t, tr.id, item.id, v, mode, mediaDuration(item.props.src));
    }, `${item.id}-speed-${mode}`);
  // The whole video: the same speed for every clip of this track, from the last clip to the first.
  const setAll = (v: number) =>
    edit((t) => {
      const tr = t.tracks.find((x) => x.items.some((i) => i.id === item.id));
      if (!tr) return;
      for (const c of [...tr.items].sort((a, b) => b.start - a.start)) applySpeed(t, tr.id, c.id, v, mode === 'clip' ? 'captions' : mode, mediaDuration(c.props.src));
    });
  // Layout of the main video: full vertical frame, or a horizontal band.
  const fr = item.props.frame ?? null;
  const layoutMode = fr?.mode ?? 'auto';
  const setFrame = (patch: Props | null, all = false) =>
    edit((t) => {
      const tr = t.tracks.find((x) => x.items.some((i) => i.id === item.id));
      if (!tr) return;
      for (const c of all ? tr.items : tr.items.filter((i) => i.id === item.id)) {
        if (patch === null) delete c.props.frame;
        else c.props.frame = {mode: 'full', y: 960, background: '#452785', blur: false, ...(all ? (item.props.frame ?? {}) : (c.props.frame ?? {})), ...patch};
      }
    }, all ? undefined : `${item.id}-frame`);
  // "Over my video": a clip on their main video layer moves to its own layer above it (same time, silent at first),
  // so their main video keeps playing under it. A clip already on such a layer only changes its layout.
  const putOver = () => {
    let sel: ReturnType<typeof addDrop> = null;
    edit((t) => {
      const tr = t.tracks.find((x) => x.items.some((i) => i.id === item.id));
      const c = tr?.items.find((i) => i.id === item.id);
      if (!tr || !c) return;
      if (tr.id.startsWith('video-over')) {
        c.props.frame = overFrame();
        return;
      }
      tr.items = tr.items.filter((i) => i !== c);
      sel = addDrop(t, {kind: 'video', lane: 'video-over', label: label(tr, c), item: {...c, props: {...c.props, volume: 0, frame: overFrame()}}}, c.start);
    });
    if (sel) set({selected: sel});
  };
  return (
    <>
      {frameH() > frameW() || layoutMode === 'overlay' ? <Section title="Layout">
        {/* Chips that wrap, so every choice shows in a narrow panel. */}
        <div className="chips layout-chips">
          {[
            {v: 'auto', label: 'As it is'},
            ...(frameH() > frameW()
              ? [
                  {v: 'full', label: 'Full screen (vertical)'},
                  {v: 'horizontal', label: 'Horizontal band'},
                ]
              : []),
            {v: 'overlay', label: '⤒ Over my video'},
          ].map((o) => (
            <button
              key={o.v}
              className={layoutMode === o.v ? 'on' : ''}
              onClick={() => (o.v === 'overlay' ? putOver() : o.v === 'auto' ? setFrame(null) : setFrame({mode: o.v}))}
            >
              {o.label}
            </button>
          ))}
        </div>
        <p className="note">
          {layoutMode === 'overlay'
            ? 'The clip shows whole in a wide box over the video under it, which stays visible around the box. Put it on a layer above your main video (the "⤒ Over my video" button in Media does that).'
            : layoutMode === 'horizontal'
              ? 'The clip shows in a wide 16:9 band. A vertical clip is cropped to its middle; a wide clip shows whole.'
              : layoutMode === 'full'
                ? 'The clip fills the whole vertical frame. A wide clip is cropped at its sides.'
                : 'The clip is shown whole, centred (a wide clip gets bars above and below).'}
        </p>
        {fr?.mode === 'overlay' ? (
          <>
            <Row label="Size" hint="Width of the box">
              <Slider value={fr.width ?? frameW()} min={200} max={frameW()} onChange={(v) => setFrame({width: v})} unit="px" />
            </Row>
            <Row label="Left-right" hint="Where the middle of the box sits, from the left">
              <Slider value={fr.x ?? frameW() / 2} min={0} max={frameW()} onChange={(v) => setFrame({x: v})} unit="px" />
            </Row>
            <Row label="Up-down" hint="Where the middle of the box sits, from the top">
              <Slider value={fr.y ?? frameH() / 2} min={0} max={frameH()} onChange={(v) => setFrame({y: v})} unit="px" />
            </Row>
            <Row label="Corners">
              <Slider value={fr.radius ?? 0} min={0} max={80} onChange={(v) => setFrame({radius: v})} unit="px" />
            </Row>
            {/* Frame presets and a blurred background (design learning 3, 2026-11-08). */}
            <Row label="Frame" hint="A ready-made frame around the box, in your brand colours">
              <select value={fr.look ?? 'none'} onChange={(e) => setFrame({look: e.target.value})}>
                <option value="none">No frame</option>
                <option value="taped">Taped photo</option>
                <option value="notebook">Notebook page</option>
                <option value="exe">Program window (.exe)</option>
              </select>
            </Row>
            <Row label="Behind the box" hint="Blurs your video under the box, so the box stands out">
              <Toggle value={!!fr.blurUnder} onChange={(v) => setFrame({blurUnder: v})} label="Blur my video" />
            </Row>
            <button onClick={() => setFrame({x: frameW() / 2, y: frameH() / 2})}>Centre it</button>
          </>
        ) : null}
        {fr?.mode === 'horizontal' ? (
          <>
            <Row label="Band height" hint="Where the middle of the band sits, from the top">
              <Slider value={fr.y ?? 960} min={304} max={1616} onChange={(v) => setFrame({y: v})} unit="px" />
            </Row>
            <Row label="Around it">
              <Toggle value={!!fr.blur} onChange={(v) => setFrame({blur: v})} label="Blurred copy of the clip" />
            </Row>
            {!fr.blur ? (
              <Row label="Colour">
                <Color value={fr.background ?? '#452785'} onChange={(v) => setFrame({background: v})} />
              </Row>
            ) : null}
          </>
        ) : null}
        {fr ? <button onClick={() => setFrame({}, true)}>Use this layout for every clip</button> : null}
      </Section> : null}
      <Section title="Speed">
        <Row label="Also follows" hint="What moves with the clip when its speed changes">
          <Seg
            value={mode}
            options={[
              {v: 'clip', label: 'Nothing'},
              {v: 'captions', label: 'Video + captions'},
              {v: 'all', label: 'Everything'},
            ]}
            onChange={(v) => setMode(v as SpeedMode)}
          />
        </Row>
        <div className="chips">
          {speeds.map((s) => (
            <button key={s} className={(item.props.speed ?? 1) === s ? 'on' : ''} onClick={() => setSpeed(s)}>
              {s}x
            </button>
          ))}
        </div>
        <Row label="Speed">
          <Slider value={item.props.speed ?? 1} min={0.25} max={4} step={0.05} onChange={setSpeed} unit="x" />
        </Row>
        <p className="note">
          {mode === 'clip'
            ? 'The clip gets shorter or longer on the timeline. Things after it do not move.'
            : mode === 'captions'
              ? 'The clips after it and all captions move with it; captions inside the clip stay on your words. Animations and sounds stay where they are.'
              : 'Everything after it moves with it, and what is inside the clip is stretched with it.'}
        </p>
        <button onClick={() => setAll(item.props.speed ?? 1)} title="Gives every clip of this track the speed of this clip">
          Use {item.props.speed ?? 1}x for the whole video
        </button>
      </Section>
      <VolumeRows p={item.props} up={up} />
      <ClipSound item={item} />
      {item.props.zooms?.length ? (
        <Section title={`Zoom cuts (${item.props.zooms.length})`} open={false}>
          {item.props.zooms.map((z: {start: number; end: number; scale: number}, n: number) => (
            <div className="zoomrow" key={n}>
              {fmt(z.start)} → {fmt(z.end)} at {Math.round(z.scale * 100)}%
              <button onClick={() => up((p) => void p.zooms.splice(n, 1), `z${n}`)}>×</button>
            </div>
          ))}
          <button onClick={() => up((p) => void (p.zooms = []), 'zall')}>Remove all zoom cuts</button>
        </Section>
      ) : null}
    </>
  );
};

const TextSettings: React.FC<{item: Item; up: (fn: (p: Props) => void, key: string) => void}> = ({item, up}) => (
  <>
    <Section title="Text">
      <textarea className="bigtext" rows={3} value={item.props.text ?? ''} onChange={(e) => up((p) => void (p.text = e.target.value), 'text')} />
      <Row label="Box width">
        <Slider value={item.props.width ?? 880} min={100} max={1080} onChange={(v) => up((p) => void (p.width = v), 'width')} unit="px" />
      </Row>
    </Section>
    <TextStyleEditor style={item.props.style ?? {}} change={(fn, key) => up((p) => fn((p.style = p.style ?? {})), key)} />
    <Section title="Animation">
      <TextAnimPicker p={item.props} up={up} />
      <Row label="Speed">
        <Slider value={item.props.animDuration ?? 0.35} min={0.05} max={2} step={0.05} onChange={(v) => up((p) => void (p.animDuration = v), 'ad')} unit="s" />
      </Row>
    </Section>
  </>
);

// The look of standard captions: template, height, the soft shadow and the full text style.
// `change` edits one style object (the track's, or one line's own).
export const CaptionStyleControls: React.FC<{style: Props; change: (fn: (s: Props) => void, key: string) => void; bottom: number; onReset?: () => void; noPresets?: boolean}> = ({style, change, bottom, onReset, noPresets}) => (
  <>
    <Section title="Template">
      <Seg
        value={style.template ?? 'word'}
        options={[
          {v: 'word', label: 'One word pops'},
          {v: 'sentence', label: 'Whole sentence pops'},
          {v: 'mixed', label: 'Mixed fonts'},
        ]}
        onChange={(v) => change((s) => void (s.template = v), 'tpl')}
      />
      {style.template === 'sentence' ? (
        <>
          <Row label="Spoken word">
            <Toggle value={!!style.highlightCurrent} onChange={(v) => change((s) => void (s.highlightCurrent = v), 'hl')} label="Colour it" />
          </Row>
          {style.highlightCurrent ? (
            <Row label="Its colour">
              <Color value={style.highlightColor ?? '#EF9C54'} onChange={(v) => change((s) => void (s.highlightColor = v), 'hlc')} />
            </Row>
          ) : null}
        </>
      ) : null}
      <Row label="Height" hint="Distance from the bottom. You can also drag the captions on the video.">
        <Slider value={style.bottom ?? bottom} min={0} max={1800} onChange={(v) => change((s) => void (s.bottom = v), 'bottom')} unit="px" />
      </Row>
      <Row label="Soft shadow" hint="A soft dark shadow behind the captions, so they read on any background">
        <Toggle value={style.softShadow ?? true} onChange={(v) => change((s) => void (s.softShadow = v), 'soft')} />
      </Row>
      {onReset ? <button onClick={onReset}>Back to the standard caption look</button> : null}
    </Section>
    <TextStyleEditor style={style} change={change} caption noPresets={noPresets} />
  </>
);

const CaptionSettings: React.FC<{track: Track; item: Item; at: (fn: (t: Track, i: Item) => void, key: string) => void}> = ({track, item, at}) => {
  const style = item.props.style ?? track.style ?? {};
  // Scope: change only this caption, or the captions picked together on the timeline
  // (Cmd-click), instead of all captions. Each picked caption gets its own look.
  const multi = useStore((s) => s.multi);
  const [only, setOnly] = useState(false);
  const pickedIds = [...new Set([item.id, ...multi.filter((id) => track.items.some((x) => x.id === id))])];
  const change = (fn: (s: Props) => void, key: string) =>
    only
      ? edit((t) => {
          const tr = t.tracks.find((x) => x.id === track.id);
          if (!tr) return;
          for (const c of tr.items) {
            if (!pickedIds.includes(c.id)) continue;
            if (!c.props.style) c.props.style = structuredClone(tr.style ?? {size: c.props.fontSize ?? 64});
            fn(c.props.style);
          }
        }, `cs-${item.id}-${key}`)
      : at((tr, i) => {
          // A line with its own look is changed on its own; otherwise all captions change.
          if (i.props.style) return fn(i.props.style);
          if (!tr.style) tr.style = {size: tr.items[0]?.props.fontSize ?? 64};
          fn(tr.style);
        }, `cs-${key}`);
  const setText = (text: string) =>
    at((_t, i) => {
      i.props.text = text;
      const parts = text.split(/\s+/).filter(Boolean);
      const words = i.props.words ?? [];
      if (words.length === parts.length) words.forEach((w: {text: string}, n: number) => (w.text = parts[n]));
      else if (words.length) {
        // Different number of words: spread them evenly over the caption.
        const step = i.duration / Math.max(1, parts.length);
        i.props.words = parts.map((p, n) => ({text: p, at: round(n * step), until: round((n + 1) * step)}));
      }
    }, 'ctext');
  return (
    <>
      <Section title="This caption">
        <textarea className="bigtext" rows={2} value={item.props.text ?? ''} onChange={(e) => setText(e.target.value)} />
        <p className="note">Highlighted words and the caption look are in the Captions tab on the left.</p>
      </Section>
      <Row label="Change">
        <Seg
          value={only ? 'only' : 'all'}
          options={[
            {v: 'all', label: item.props.style ? 'This line' : 'All captions'},
            {v: 'only', label: pickedIds.length > 1 ? `Selected only (${pickedIds.length})` : 'This caption only'},
          ]}
          onChange={(v) => setOnly(v === 'only')}
        />
      </Row>
      <div className="apply-all">
        {only ? `Changes only the ${pickedIds.length > 1 ? pickedIds.length + ' selected captions' : 'caption you picked'} (Cmd-click captions on the timeline to pick more)` : item.props.style ? 'This line has its own look' : 'Everything below changes all standard captions'}
      </div>
      <CaptionStyleControls
        style={style}
        change={change}
        bottom={item.props.bottom ?? 680}
        onReset={item.props.style ? () => at((_t, i) => void delete i.props.style, 'csline') : track.style ? () => at((tr) => void delete tr.style, 'csreset') : undefined}
      />
    </>
  );
};

const RelightSettings: React.FC<{item: Item; up: (fn: (p: Props) => void, key: string) => void}> = ({item, up}) => {
  const p = item.props;
  const lights: Props[] = p.lights ?? [];
  return (
    <>
      <Section title="Light presets">
        <div className="tiles small">
          {Object.entries(relightPresets).map(([k, pr]) => (
            <button
              key={k}
              className={`light-tile${p.preset === k ? ' on' : ''}`}
              style={{background: lightPreview(pr.lights, pr.darken)}}
              onClick={() =>
                up((x) => {
                  x.preset = k;
                  x.lights = structuredClone(pr.lights);
                  x.darken = pr.darken;
                  x.vignette = pr.vignette;
                  x.warmth = pr.warmth;
                }, 'preset')
              }
            >
              {pr.label}
            </button>
          ))}
        </div>
        <p className="note">An approximation of CapCut's relight: coloured light added over the video. It changes how your footage looks, so it is only there when you add it.</p>
      </Section>
      <Section title="Mood of the whole picture (optional)" open={!!(p.darken || p.vignette || p.warmth)}>
        <Row label="Dim" hint="Darkens the picture so the lights stand out">
          <Slider value={p.darken ?? 0} min={0} max={1} step={0.01} onChange={(v) => up((x) => void (x.darken = v), 'dk')} />
        </Row>
        <Row label="Dark corners">
          <Slider value={p.vignette ?? 0} min={0} max={1} step={0.01} onChange={(v) => up((x) => void (x.vignette = v), 'vg')} />
        </Row>
        <Row label="Warm / cool" hint="Above 0 warmer (orange), below 0 cooler (blue)">
          <Slider value={p.warmth ?? 0} min={-1} max={1} step={0.01} onChange={(v) => up((x) => void (x.warmth = v), 'wm')} />
        </Row>
        <Row label="Fade in/out">
          <Slider value={p.fade ?? 0.3} min={0} max={3} step={0.05} onChange={(v) => up((x) => void (x.fade = v), 'fd')} unit="s" />
        </Row>
      </Section>
      {lights.map((l, n) => (
        <Section key={n} title={`Light ${n + 1}`}>
          <Row label="Colour">
            <Color value={l.color} onChange={(v) => up((x) => void (x.lights[n].color = v), `l${n}c`)} />
          </Row>
          <Row label="Intensity">
            <Slider value={l.intensity} min={0} max={1} step={0.01} onChange={(v) => up((x) => void (x.lights[n].intensity = v), `l${n}i`)} />
          </Row>
          <Row label="Radius">
            <Slider value={l.radius} min={50} max={1600} onChange={(v) => up((x) => void (x.lights[n].radius = v), `l${n}r`)} unit="px" />
          </Row>
          <button onClick={() => up((x) => void x.lights.splice(n, 1), `l${n}del`)}>Remove light {n + 1}</button>
        </Section>
      ))}
      {lights.length < 4 ? (
        <button className="wide-btn" onClick={() => up((x) => void (x.lights = [...(x.lights ?? []), {x: 540, y: 700, color: '#FFB070', intensity: 0.5, radius: 600}]), 'ladd')}>
          + Add a light (drag its numbered dot on the video)
        </button>
      ) : null}
    </>
  );
};

// In / Out / Combo animation of a clip or an overlay (the Effects tab > Animations shows previews).
const AnimSection: React.FC<{item: Item; sel: {trackId: string; itemId: string} | null}> = ({item, sel}) => {
  const a = (item.anim ?? {}) as Anim;
  const opts = (list: readonly (readonly [string, string, ...string[]])[]) => [<option key="" value="">None</option>, ...list.map(([k, l]) => <option key={k} value={k}>{l}</option>)];
  const maxLen = Math.max(0.2, Math.min(5, item.duration / (a.in && a.out ? 2 : 1)));
  return (
    <Section title="Transition (in / out)" open={!!(a.in || a.out || a.combo)}>
      <Row label="In">
        <select value={a.in?.type ?? ''} onChange={(e) => setAnim(sel, 'in', e.target.value || null)}>{opts(animIn)}</select>
      </Row>
      {a.in ? (
        <Row label="In length">
          <Slider value={a.in.duration} min={0.1} max={maxLen} step={0.05} onChange={(v) => setAnim(sel, 'in', a.in!.type, {duration: v})} unit="s" />
        </Row>
      ) : null}
      <Row label="Out">
        <select value={a.out?.type ?? ''} onChange={(e) => setAnim(sel, 'out', e.target.value || null)}>{opts(animOut)}</select>
      </Row>
      {a.out ? (
        <Row label="Out length">
          <Slider value={a.out.duration} min={0.1} max={maxLen} step={0.05} onChange={(v) => setAnim(sel, 'out', a.out!.type, {duration: v})} unit="s" />
        </Row>
      ) : null}
      <Row label="Combo" hint="Plays for the whole item. It replaces In and Out.">
        <select value={a.combo?.type ?? ''} onChange={(e) => setAnim(sel, 'combo', e.target.value || null)}>{opts(animCombo)}</select>
      </Row>
      {a.combo ? (
        <Row label="Combo speed">
          <Slider value={a.combo.speed} min={0.2} max={4} step={0.1} onChange={(v) => setAnim(sel, 'combo', a.combo!.type, {speed: v})} unit="x" />
        </Row>
      ) : null}
      <p className="note">Hover the tiles in Video features › Transitions to preview them.</p>
    </Section>
  );
};

// Voice effects: the page server makes a changed copy of the sound once (a few seconds per minute).
type VoiceOpt = {id: string; label: string; hint: string};
let voiceList: VoiceOpt[] | null = null;
const VoiceSection: React.FC<{item: Item; up: (fn: (p: Props) => void, key: string) => void}> = ({item, up}) => {
  const timeline = useStore((s) => s.timeline);
  // Other pieces of the same video (after a split) can get the same voice effect in one click.
  const siblings = (timeline?.tracks ?? []).flatMap((t) => t.items.filter((i) => i.id !== item.id && i.props?.src === item.props.src));
  const [list, setList] = useState<VoiceOpt[]>(voiceList ?? []);
  const [busy, setBusy] = useState('');
  useEffect(() => {
    if (!voiceList) api<VoiceOpt[]>('/api/voicefx').then((l) => setList((voiceList = l))).catch(() => undefined);
  }, []);
  const cur = item.props.voiceFx?.effect ?? '';
  const pick = async (effect: string) => {
    if (!effect) return up((p) => void delete p.voiceFx, 'voice');
    setBusy(effect);
    try {
      const r = await api<{src: string}>('/api/voicefx', {method: 'POST', body: JSON.stringify({src: item.props.src, effect})});
      up((p) => void (p.voiceFx = {effect, src: r.src}), 'voice');
    } catch (e) {
      alert(`Could not make the voice effect: ${String(e)}`);
    } finally {
      setBusy('');
    }
  };
  return (
    <Section title="Voice effect" open={!!cur}>
      <div className="chips">
        <button className={!cur ? 'on' : ''} onClick={() => pick('')}>
          Original
        </button>
        {list.map((v) => (
          <button key={v.id} className={cur === v.id ? 'on' : ''} title={v.hint} disabled={!!busy} onClick={() => pick(v.id)}>
            {busy === v.id ? '…' : v.label}
          </button>
        ))}
      </div>
      {siblings.length ? (
        <button
          onClick={() =>
            edit((t) => {
              for (const tr of t.tracks)
                for (const i of tr.items)
                  if (i.props?.src === item.props.src) {
                    if (item.props.voiceFx) i.props.voiceFx = {...item.props.voiceFx};
                    else delete i.props.voiceFx;
                  }
            })
          }
        >
          Use on all {siblings.length + 1} clips of this video
        </button>
      ) : null}
      <p className="note">{busy ? 'Making the effect… (a few seconds per minute of sound)' : 'Changes how your voice sounds in this clip. Your original file is not changed; "Original" brings it back.'}</p>
    </Section>
  );
};

// Mask (like CapCut): only the part of the clip inside a shape shows (src/mask.ts).
const maskKinds: [string, string][] = [
  ['', 'None'],
  ['circle', '◯ Circle'],
  ['rect', '▭ Rectangle'],
  ['linear', '⟋ Split'],
  ['band', '☰ Band'],
  ['heart', '♡ Heart'],
  ['star', '☆ Star'],
  ['draw', '✎ Drawn'],
];
const MaskSection: React.FC<{item: Item; up: (fn: (p: Props) => void, key: string) => void}> = ({item, up}) => {
  const m = item.props.mask;
  const set1 = (k: string, v: number | boolean) => up((p) => void (p.mask = {...p.mask, [k]: v}), `mask-${k}`);
  return (
    <Section title="Mask" open={!!m}>
      <div className="chips">
        {maskKinds.map(([k, l]) => (
          <button
            key={k}
            className={(m?.shape ?? '') === k ? 'on' : ''}
            onClick={() =>
              up((p) => {
                if (!k) delete p.mask;
                else p.mask = {x: frameW() / 2, y: (860 * frameH()) / 1920, w: 760, h: k === 'band' ? 600 : 760, rotation: 0, radius: 40, feather: 20, invert: false, paths: [], ...p.mask, shape: k};
              }, 'mask-shape')
            }
          >
            {l}
          </button>
        ))}
      </div>
      {m?.shape === 'draw' ? (
        <>
          <p className="note">{m.paths?.length ? `${m.paths.length} area(s) drawn.` : 'Nothing drawn yet.'} Draw or clear in the Background tab (left).</p>
          <Row label="Soft edge">
            <Slider value={m.feather} min={0} max={120} onChange={(v) => set1('feather', v)} unit="px" />
          </Row>
          <Row label="Hide instead" hint="Hide what you drew and keep the rest">
            <Toggle value={!!m.invert} onChange={(v) => set1('invert', v)} />
          </Row>
        </>
      ) : m ? (
        <>
          <p className="note">Drag the ✥ dot on the video to move the shape.</p>
          <Row label="Left / right">
            <Slider value={m.x} min={-200} max={1280} onChange={(v) => set1('x', v)} unit="px" />
          </Row>
          <Row label="Up / down">
            <Slider value={m.y} min={-200} max={2120} onChange={(v) => set1('y', v)} unit="px" />
          </Row>
          {m.shape !== 'linear' && m.shape !== 'band' ? (
            <Row label="Width">
              <Slider value={m.w} min={20} max={2200} onChange={(v) => set1('w', v)} unit="px" />
            </Row>
          ) : null}
          {m.shape !== 'linear' ? (
            <Row label={m.shape === 'band' ? 'Thickness' : 'Height'}>
              <Slider value={m.h} min={20} max={2200} onChange={(v) => set1('h', v)} unit="px" />
            </Row>
          ) : null}
          <Row label="Rotation">
            <Slider value={m.rotation} min={-180} max={180} onChange={(v) => set1('rotation', v)} unit="°" />
          </Row>
          {m.shape === 'rect' ? (
            <Row label="Round corners">
              <Slider value={m.radius} min={0} max={600} onChange={(v) => set1('radius', v)} unit="px" />
            </Row>
          ) : null}
          <Row label="Soft edge" hint="Blurs the edge of the shape">
            <Slider value={m.feather} min={0} max={300} onChange={(v) => set1('feather', v)} unit="px" />
          </Row>
          <Row label="Invert" hint="Hide the inside of the shape instead">
            <Toggle value={!!m.invert} onChange={(v) => set1('invert', v)} />
          </Row>
          <p className="note">Outside the shape, the layers under this clip (or the background) show through.</p>
        </>
      ) : (
        <p className="note">Show only part of this clip: a circle around your face, a split screen, a heart…</p>
      )}
    </Section>
  );
};

// Voice effect block: the effect plays over the time of the block, on whatever video is under it.
const VoiceZoneSettings: React.FC<{item: Item; up: (fn: (p: Props) => void, key: string) => void}> = ({item, up}) => {
  const [list, setList] = useState<VoiceOpt[]>(voiceList ?? []);
  const making = useVoiceZoneBusy();
  useEffect(() => {
    if (!voiceList) api<VoiceOpt[]>('/api/voicefx').then((l) => setList((voiceList = l))).catch(() => undefined);
  }, []);
  return (
    <Section title="Voice effect">
      <div className="chips">
        {list.map((v) => (
          <button key={v.id} className={item.props.effect === v.id ? 'on' : ''} title={v.hint} onClick={() => up((p) => void ((p.effect = v.id), (p.sources = {})), 'vz-effect')}>
            {v.label}
          </button>
        ))}
      </div>
      <Row label="Blend" hint="How softly your voice goes into the effect and back">
        <Slider value={item.props.fade ?? 0.05} min={0} max={1} step={0.01} onChange={(v) => up((p) => void (p.fade = v), 'vz-fade')} unit="s" />
      </Row>
      <p className="note">
        {making ? 'Making the effect… (a few seconds per minute of sound)' : 'Your voice has this effect only during this block. Stretch or move it on the timeline to choose the moment; your video is not cut.'}
      </p>
    </Section>
  );
};

// Makes the changed sound for every video under a voice effect block that does not have it yet.
let vzBusy = false;
const vzListeners = new Set<() => void>();
const setVzBusy = (b: boolean) => ((vzBusy = b), vzListeners.forEach((l) => l()));
const useVoiceZoneBusy = () => {
  const [, force] = useState(0);
  useEffect(() => {
    const l = () => force((n) => n + 1);
    vzListeners.add(l);
    return () => void vzListeners.delete(l);
  }, []);
  return vzBusy;
};
export const useVoiceZoneSources = () => {
  const timeline = useStore((s) => s.timeline);
  useEffect(() => {
    if (!timeline || vzBusy) return;
    const videos = timeline.tracks.filter((t) => t.kind === 'video').flatMap((t) => t.items);
    const todo: {id: string; effect: string; src: string}[] = [];
    for (const tr of timeline.tracks)
      for (const z of tr.items) {
        if (z.type !== 'voiceZone') continue;
        for (const v of videos)
          if (v.start < z.start + z.duration && z.start < v.start + v.duration && !z.props.sources?.[v.props.src] && !todo.some((x) => x.id === z.id && x.src === v.props.src))
            todo.push({id: z.id, effect: z.props.effect, src: v.props.src});
      }
    if (!todo.length) return;
    setVzBusy(true);
    (async () => {
      for (const x of todo) {
        try {
          const r = await api<{src: string}>('/api/voicefx', {method: 'POST', body: JSON.stringify({src: x.src, effect: x.effect})});
          edit((t) => {
            for (const tr of t.tracks) for (const z of tr.items) if (z.id === x.id && z.props.effect === x.effect) z.props.sources = {...(z.props.sources ?? {}), [x.src]: r.src};
          });
        } catch (e) {
          console.warn('voice effect', e);
        }
      }
      setVzBusy(false);
    })();
  }, [timeline]);
};

const FilterSettings: React.FC<{item: Item; up: (fn: (p: Props) => void, key: string) => void}> = ({item, up}) => {
  const p = item.props;
  const still = useStill();
  const [group, setGroup] = useState(filterPresets[p.preset]?.group ?? 'Featured');
  const mine = usePresets().filters;
  return (
    <>
      <Section title="Filter">
        <div className="chips">
          {mine.length ? (
            <button className={group === 'Mine' ? 'on' : ''} onClick={() => setGroup('Mine')}>
              My filters
            </button>
          ) : null}
          {filterGroups.map((g) => (
            <button key={g} className={g === group ? 'on' : ''} onClick={() => setGroup(g)}>
              {g}
            </button>
          ))}
        </div>
        <div className="tiles small">
          <div className={`tile clickable${p.preset === 'none' ? ' on' : ''}`} onClick={() => up((x) => void (x.preset = 'none'), 'preset')}>
            <FilterThumb preset="none" still={still} />
            <div className="tile-label">Custom</div>
          </div>
          {Object.entries(filterPresets)
            .filter(([, f]) => f.group === group)
            .map(([k, f]) => (
              <div key={k} className={`tile clickable${p.preset === k ? ' on' : ''}`} onClick={() => up((x) => void (x.preset = k), 'preset')}>
                <FilterThumb preset={k} still={still} />
                <div className="tile-label">{f.label}</div>
              </div>
            ))}
          {group === 'Mine'
            ? mine.map((m) => (
                <div key={m.id} className="tile clickable" onClick={() => up((x) => void Object.assign(x, structuredClone(m.props)), `preset-${m.id}`)}>
                  <FilterThumb preset={m.props.preset} still={still} adjust={m.props.adjust} />
                  <div className="tile-label">{m.name}</div>
                  <button className="del" title="Remove from my filters" onClick={(e) => (e.stopPropagation(), confirm(`Remove "${m.name}" from your filters?`) && removePreset('filters', m.id))}>
                    ×
                  </button>
                </div>
              ))
            : null}
        </div>
        <button
          onClick={() => {
            const n = askName('filter', p.preset === 'none' ? 'My filter' : `My ${filterPresets[p.preset]?.label ?? 'filter'}`);
            if (n) void addPreset('filters', n, pickFilter(p));
          }}
        >
          Save as my filter…
        </button>
        {p.preset !== 'none' ? (
          <Row label="Intensity">
            <Slider value={p.intensity ?? 80} min={0} max={100} onChange={(v) => up((x) => void (x.intensity = v), 'int')} />
          </Row>
        ) : null}
        <Row label="Blend in/out">
          <Slider value={p.fade ?? 0.2} min={0} max={3} step={0.05} onChange={(v) => up((x) => void (x.fade = v), 'fade')} unit="s" />
        </Row>
      </Section>
      <Section title={p.preset === 'none' ? 'Custom filter' : 'Adjust'}>
        {adjustKeys.map((k) => (
          <Row key={k} label={adjustInfo[k].label} hint={adjustInfo[k].hint}>
            <Slider value={p.adjust?.[k] ?? 0} min={adjustInfo[k].min} max={adjustInfo[k].max} onChange={(v) => up((x) => void (x.adjust = {...(x.adjust ?? {}), [k]: v}), `adj-${k}`)} />
          </Row>
        ))}
        <button onClick={() => up((x) => void (x.adjust = {}), 'adj-reset')}>Reset the adjustments</button>
        <p className="note">Only your footage changes; text, captions and graphics keep their colours. Stretch or cut this item on the timeline to choose where it applies.</p>
      </Section>
    </>
  );
};

const VideoFxSettings: React.FC<{item: Item; up: (fn: (p: Props) => void, key: string) => void}> = ({item, up}) => {
  const p = item.props;
  return (
    <Section title="Effect">
      <Row label="Effect">
        <select value={p.effect} onChange={(e) => up((x) => void (x.effect = e.target.value), 'fx')}>
          {videoFxList.map(([k, l]) => (
            <option key={k} value={k}>
              {l}
            </option>
          ))}
        </select>
      </Row>
      <Row label="Intensity">
        <Slider value={p.intensity ?? 70} min={0} max={100} onChange={(v) => up((x) => void (x.intensity = v), 'int')} />
      </Row>
      <Row label="Speed">
        <Slider value={p.speed ?? 1} min={0.2} max={4} step={0.1} onChange={(v) => up((x) => void (x.speed = v), 'speed')} unit="x" />
      </Row>
      <Row label="Blend in/out">
        <Slider value={p.fade ?? 0.2} min={0} max={2} step={0.05} onChange={(v) => up((x) => void (x.fade = v), 'fade')} unit="s" />
      </Row>
      {/* Halftone options (design learning 12, 2026-11-08): dot size, one colour, and light dots on plain black for B-roll. */}
      {p.effect === 'halftone' ? (
        <>
          <Row label="Dot size">
            <Slider value={p.size ?? 14} min={4} max={80} onChange={(v) => up((x) => void (x.size = v), 'size')} unit="px" />
          </Row>
          <Row label="Background" hint="Plain black: light dots on black, good for B-roll and screenshots">
            <Seg
              value={p.onBlack ? 'black' : 'paper'}
              options={[
                {v: 'paper', label: 'Paper'},
                {v: 'black', label: 'Plain black'},
              ]}
              onChange={(v) => up((x) => void (x.onBlack = v === 'black'), 'onBlack')}
            />
          </Row>
          <Row label="Dots" hint="Her own colours, or one colour (black on paper, light lilac on black)">
            <Toggle value={!!p.mono} onChange={(v) => up((x) => void (x.mono = v), 'mono')} label="One colour" />
          </Row>
        </>
      ) : null}
    </Section>
  );
};

// Screen transition block: moves the whole picture. Out + In: first half out, second half in.
const ScreenTransitionSettings: React.FC<{item: Item; up: (fn: (p: Props) => void, key: string) => void}> = ({item, up}) => {
  const p = item.props;
  const part = p.part ?? 'outIn';
  return (
    <Section title="Screen transition">
      <p className="note">Moves everything on the screen at once: video, animations, text and captions. {part === 'outIn' ? 'The first half goes out, the second half comes in, so put its middle on a cut.' : part === 'out' ? 'The screen is back as soon as the block ends, so put an In or the next scene right after it.' : 'The screen comes in over the length of the block.'}</p>
      <Seg
        value={part}
        options={[
          {v: 'outIn', label: 'Out + In'},
          {v: 'in', label: 'In'},
          {v: 'out', label: 'Out'},
        ]}
        onChange={(v) => up((x) => void (x.part = v), 'part')}
      />
      {part !== 'in' ? (
        <Row label="Goes out with">
          <select value={p.outType ?? 'fade'} onChange={(e) => up((x) => void (x.outType = e.target.value), 'out')}>
            {animOut.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </Row>
      ) : null}
      {part !== 'out' ? (
        <Row label="Comes in with">
          <select value={p.inType ?? 'fade'} onChange={(e) => up((x) => void (x.inType = e.target.value), 'in')}>
            {animIn.map(([k, l]) => (
              <option key={k} value={k}>
                {l}
              </option>
            ))}
          </select>
        </Row>
      ) : null}
    </Section>
  );
};

const ZoomSettings: React.FC<{item: Item; up: (fn: (p: Props) => void, key: string) => void}> = ({item, up}) => {
  const p = item.props;
  const timeline = useStore((s) => s.timeline);
  // Full-screen video animations that overlap this zoom hide it while they play.
  const covered = (timeline?.tracks ?? [])
    .filter((t) => !t.hidden)
    .flatMap((t) => t.items.filter((i) => i.type === 'reelEffect' && i.start < item.start + item.duration && i.start + i.duration > item.start))
    .map((i) => `${fmt(i.start)}–${fmt(i.start + i.duration)}`);
  return (
    <Section title="Zoom">
      <Seg
        value={p.direction ?? 'in'}
        options={[
          {v: 'in', label: 'Zoom in'},
          {v: 'out', label: 'Zoom out'},
          {v: 'inOut', label: 'In & out'},
        ]}
        onChange={(v) => up((x) => void (x.direction = v), 'dir')}
      />
      <Row label="How close">
        <Slider value={Math.round((p.amount ?? 1.3) * 100)} min={105} max={250} onChange={(v) => up((x) => void (x.amount = v / 100), 'amt')} unit="%" />
      </Row>
      <Row label="Movement">
        <Seg value={p.ease ?? 'smooth'} options={[{v: 'smooth', label: 'Smooth'}, {v: 'linear', label: 'Steady'}, {v: 'speedUp', label: 'Dive'}]} onChange={(v) => up((x) => void (x.ease = v), 'ease')} />
      </Row>
      <Row label="Zoom takes" hint="How long the zoom movement lasts; the rest of the block holds the zoom">
        <Seg
          value={(p.ramp ?? 0) > 0 ? 'ramp' : 'whole'}
          options={[
            {v: 'ramp', label: 'Set time, then hold'},
            {v: 'whole', label: 'The whole block'},
          ]}
          onChange={(v) => up((x) => void (x.ramp = v === 'ramp' ? 2 : 0), 'rampmode')}
        />
      </Row>
      {(p.ramp ?? 0) > 0 ? (
        <Row label="Movement time">
          <Slider value={p.ramp} min={0.3} max={Math.max(0.5, Math.min(10, item.duration))} step={0.1} onChange={(v) => up((x) => void (x.ramp = v), 'ramp')} unit="s" />
        </Row>
      ) : null}
      <p className="note">
        {p.direction === 'out' ? 'Holds close, then pulls back at the end of the block.' : p.direction === 'inOut' ? 'Moves in at the start, holds, moves back out at the end.' : 'Moves in, then holds close until the end of the block.'} Drag the ⊕ dot on the video onto your face (move the white line inside this zoom to see it).
      </p>
      {covered.length ? (
        <p className="note warn">
          ⚠ Full-screen video animations cover part of this zoom ({covered.join(', ')}). They show their own copy of your video, so the zoom is only visible where your plain video shows.
        </p>
      ) : null}
    </Section>
  );
};

export const lightPreview = (lights: {x: number; y: number; color: string}[], darken: number) =>
  [...lights.map((l) => `radial-gradient(circle at ${(l.x / 1080) * 100}% ${(l.y / 1920) * 100}%, ${l.color}, transparent 70%)`), `rgb(${Math.round(90 - darken * 60)},${Math.round(80 - darken * 55)},${Math.round(95 - darken * 60)})`].join(', ');

const Help: React.FC = () => (
  <div className="inspector help">
    <div className="insp-title">Nothing selected</div>
    <p>Click something on the timeline or on the video to change it here.</p>
    <ul>
      <li>
        <b>Space</b> play or pause
      </li>
      <li>
        <b>S</b> or <b>Cmd+B</b> split at the white line
      </li>
      <li>
        <b>Backspace</b> delete, <b>Shift+Backspace</b> delete and close the gap
      </li>
      <li>
        <b>Cmd+D</b> duplicate, <b>Cmd+Z</b> undo, <b>Shift+Cmd+Z</b> redo
      </li>
      <li>
        <b>← →</b> one frame, with <b>Shift</b> one second
      </li>
      <li>
        Hold <b>Alt</b> while dragging to turn off snapping
      </li>
    </ul>
    <p className="note">Every change is saved in the project file straight away. When Claude changes the file, the page shows it within 2 seconds.</p>
  </div>
);

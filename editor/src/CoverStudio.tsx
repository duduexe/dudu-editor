// Cover tab. The cover is a block in front of 0:00 on the video's own timeline ("the cover as
// first frame in the video, but not actually part of the video, and I can just edit it from the normal place"):
// cover layers sit on the normal rows at negative times (store.ts COVER_LEAD), so they clicks, moves and changes
// them like any layer, and Ask Claude works on them too. This tab adds the block and holds the cover-only tools:
// title copied from the video, the main picture (a moment of the video or a picture), remove the background (their own
// background, or their usual light lilac liquid chrome one), a line around their silhouette in any colour.
// Pictures are made by editor/server/cover.ts. Export saves the block as the cover picture (scripts/export.mjs).
// All buttons are the same plain size.
import React, {useEffect, useState} from 'react';
import {COVER_LEAD, api, edit, now, openProject, refreshMedia, save, seek, set, useFrame, usePlatform, useStore} from './store';
import {Color, Slider, Toggle, kitColors} from './ui';
import type {Item, TL, Track} from './types';

type Block = {
  main: {png: string; from: 'frame' | 'picture'; time?: number};
  removeBg: boolean;
  background: string | null; // their own background; null = their usual one when the background is removed
  cutout: string | null; // see-through PNG of the main picture (made when first needed)
  outline: {on: boolean; color: string; width: number};
};
type CoverInfo = {duration: number; coverImage: string; coverTime: number; titles: {track: string; item: Item}[]; defaultBackground: string};
const L = COVER_LEAD;
const fmt = (s: number) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

// Old cover projects (<name>__cover, before 2026-12-01) still open; their bar uses these.
export const backToVideo = async (coverName: string) => {
  await save();
  await openProject(coverName.replace(/__cover$/, ''));
  set({view: 'edit'});
};
export const saveCoverAndBack = async (coverName: string) => {
  await save();
  await api('/api/cover/apply', {method: 'POST', body: JSON.stringify({name: coverName, time: Math.min(Math.max(now(), 0.5), 9)})});
  await backToVideo(coverName);
};

const upload = async (file: File) => {
  const r = await fetch(`/api/upload?filename=${encodeURIComponent(file.name || 'picture.png')}`, {method: 'POST', body: file});
  const m = await r.json();
  if (!r.ok) throw new Error(m.error);
  void refreshMedia();
  return m.src as string;
};

// A graphics row for the cover, right above the main footage row and under every other row, so the title
// (on its own text row) is always in front of their cut-out. Moved there again if it is somewhere else.
const coverRow = (tl: TL, id: string, after?: string): Track => {
  const found = tl.tracks.find((t) => t.id === id);
  const tr: Track = found ?? {id, kind: 'graphics', items: []};
  if (found) tl.tracks.splice(tl.tracks.indexOf(found), 1);
  const prev = after ? tl.tracks.findIndex((t) => t.id === after) : -1;
  const firstVideo = tl.tracks.findIndex((t) => t.kind === 'video');
  tl.tracks.splice((prev >= 0 ? prev : firstVideo) + 1, 0, tr);
  return tr;
};
const pic = (id: string, src: string, W: number, H: number, extra: Record<string, unknown> = {}): Item => ({
  id,
  start: -L,
  duration: L,
  type: 'picture',
  props: {src, width: W, y: H / 2, radius: 0, border: 0, shadow: false, animIn: 'none', still: true, ...extra},
});
const stillTitle = (it: Item, n: number): Item => {
  const props = {...it.props};
  for (const k of ['animIn', 'animOut', 'animLoop']) if (k in props) props[k] = 'none';
  if (it.type === 'text' || it.type === 'picture') props.still = true;
  const {anim: _a, group: _g, ...rest} = it;
  return {...rest, id: `cover-title-${n}`, start: -L, duration: L, props};
};

// Writes the cover choices into the cover layers (one undo step). bg = the background picture to show.
const applyBlock = (cb: Block, bg: string) =>
  edit((tl) => {
    tl.coverBlock = cb;
    const W = tl.format.width;
    const H = tl.format.height;
    const back = coverRow(tl, 'cover');
    const oldBg = back.items.find((i) => i.id === 'cover-bg');
    back.items = back.items.filter((i) => i.start >= 0 && i.id !== 'cover-bg');
    back.items.push(oldBg ? {...oldBg, anim: undefined, props: {...oldBg.props, src: bg, animIn: 'none', still: true}} : pic('cover-bg', bg, W, H));
    const you = coverRow(tl, 'cover-you', 'cover');
    const wanted = !!cb.cutout && (cb.removeBg || cb.outline.on);
    const oldYou = you.items.find((i) => i.id === 'cover-you');
    you.items = you.items.filter((i) => i.start >= 0 && i.id !== 'cover-you');
    if (wanted && cb.cutout) {
      const line = {outline: cb.outline.on ? cb.outline.width : 0, outlineColor: cb.outline.color};
      you.items.push(oldYou ? {...oldYou, anim: undefined, props: {...oldYou.props, src: cb.cutout, animIn: 'none', still: true, ...line}} : pic('cover-you', cb.cutout, W, H, line));
    }
  });

const putTitles = (titles: CoverInfo['titles']) =>
  edit((tl) => {
    for (const tr of tl.tracks) tr.items = tr.items.filter((i) => !i.id.startsWith('cover-title-'));
    titles.forEach((t, n) => tl.tracks.find((tr) => tr.id === t.track)?.items.push(stillTitle(t.item, n + 1)));
  });

const btn: React.CSSProperties = {};

export const CoverStudio: React.FC<{name: string}> = ({name}) => {
  const cb = useStore((s) => s.timeline?.coverBlock as Block | undefined);
  const hasBlock = useStore((s) => !!s.timeline?.tracks.some((tr) => tr.items.some((i) => i.start < 0)));
  const platform = usePlatform();
  const inBlock = useFrame() < 0; // the white line is on the cover block
  const [info, setInfo] = useState<CoverInfo | null>(null);
  const [moment, setMoment] = useState(0.5);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => {
    void api<CoverInfo>(`/api/cover/info?name=${encodeURIComponent(name)}`).then((i) => {
      setInfo(i);
      setMoment(cb?.main.time ?? i.coverTime);
    }, () => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name]);

  const step = async (label: string, fn: () => Promise<void>) => {
    setBusy(label);
    setErr('');
    try {
      await fn();
    } catch (e) {
      setErr(String((e as Error).message));
    }
    setBusy('');
  };
  const fitPic = async (src: string, kind: 'picture' | 'background') => (await api<{png: string}>('/api/cover/fit', {method: 'POST', body: JSON.stringify({name, src, kind})})).png;
  // The background to show: the main picture, or (background removed) their own one, else their usual one.
  const bgOf = async (b: Block) => {
    if (!b.removeBg) return b.main.png;
    if (b.background) return b.background;
    if (info?.defaultBackground) return fitPic(info.defaultBackground, 'background');
    throw new Error('No background yet: upload or paste one.');
  };
  const finish = async (b: Block) => {
    let next = b;
    if ((next.removeBg || next.outline.on) && !next.cutout) {
      setBusy('Cutting you out of the picture (about 15 seconds the first time)…');
      next = {...next, cutout: (await api<{png: string}>('/api/cover/cutout', {method: 'POST', body: JSON.stringify({src: next.main.png})})).png};
    }
    applyBlock(next, await bgOf(next));
    if (now() >= 0) seek(-L / 2);
  };

  // Adds the cover block: a clean frame of the video (or the old cover picture) and the title copied from the video.
  const addBlock = () =>
    step('Adding the cover to your timeline…', async () => {
      await save();
      const main: Block['main'] = info && info.duration > 0
        ? {png: (await api<{png: string}>('/api/cover/frame', {method: 'POST', body: JSON.stringify({name, time: moment})})).png, from: 'frame', time: moment}
        : info?.coverImage
          ? {png: await fitPic(info.coverImage, 'picture'), from: 'picture'}
          : (() => {
              throw new Error('Add your video first, or upload a picture below.');
            })();
      await finish({main, removeBg: false, background: null, cutout: null, outline: {on: false, color: '#FFFFFF', width: 14}});
      if (info?.titles.length) putTitles(info.titles);
    });

  const download = () =>
    step('Making the cover picture…', async () => {
      await save();
      const j = await api<{file: string}>('/api/cover/still', {method: 'POST', body: JSON.stringify({name, platform, full: true})});
      const a = document.createElement('a');
      a.href = `/api/download?file=${encodeURIComponent(j.file)}`;
      a.download = j.file.split('/').pop() ?? 'cover.png';
      a.click();
    });
  const removeBlock = () =>
    edit((tl) => {
      for (const tr of tl.tracks) tr.items = tr.items.filter((i) => i.start >= 0);
      tl.tracks = tl.tracks.filter((tr) => !((tr.id === 'cover' || tr.id === 'cover-you') && !tr.items.length));
      delete tl.coverBlock;
    });

  if (!hasBlock || !cb)
    return (
      <div className="side-panel cover-studio">
        <h2>Picture Cover</h2>
        <p className="note">
          The cover goes in a block in front of 0:00 on your timeline. It is not part of the video: when you export, it is saved as your cover picture. You edit it right there, like any moment of your video.
        </p>
        {info && info.duration > 0 ? (
          <MomentPicker name={name} moment={moment} setMoment={setMoment} max={info.duration} />
        ) : null}
        <button style={btn} disabled={!!busy || !info} onClick={() => void addBlock()}>
          Add the cover to my timeline
        </button>
        <p className="note">It starts from {info && info.duration > 0 ? `the video at ${fmt(moment)}` : 'your current cover picture'}, with your title and subtitle copied from the video.</p>
        {busy ? <div className="cover-busy-line">{busy}</div> : null}
        {err ? <p className="note warn-note">Something went wrong: {err}</p> : null}
      </div>
    );

  const newMain = (m: Block['main']) => finish({...cb, main: m, cutout: null});
  const useMoment = () =>
    step('Taking that moment of the video…', async () => newMain({png: (await api<{png: string}>('/api/cover/frame', {method: 'POST', body: JSON.stringify({name, time: moment})})).png, from: 'frame', time: moment}));
  const mainFromFile = (f: File) => step('Adding your picture…', async () => newMain({png: await fitPic(await upload(f), 'picture'), from: 'picture'}));
  const mainFromCover = () => step('Adding your old cover picture…', async () => newMain({png: await fitPic(info!.coverImage, 'picture'), from: 'picture'}));
  const bgFromFile = (f: File) => step('Adding the background…', async () => finish({...cb, removeBg: true, background: await fitPic(await upload(f), 'background')}));
  const setOutline = (o: Partial<Block['outline']>) => void step('', () => finish({...cb, outline: {...cb.outline, ...o}}));
  const pasted = (e: React.ClipboardEvent, use: (f: File) => void) => {
    const f = Array.from(e.clipboardData.files).find((x) => x.type.startsWith('image/'));
    if (!f) return;
    e.preventDefault();
    e.stopPropagation();
    use(f);
  };
  const swatches = ['#FFFFFF', ...kitColors.filter((c) => c !== '#FFFFFF' && c !== '#000000')];

  return (
    <div className="side-panel cover-studio">
      <h2>Picture Cover</h2>
      <p className="note">
        The cover is the block in front of 0:00 on your timeline. Click its layers to move, resize or change them, like in the video.
      </p>
      <div className="cover-row">
        <button style={btn} onClick={() => seek(-L / 2)} disabled={inBlock}>
          Show the cover
        </button>
        <button style={btn} disabled={!!busy} onClick={() => void download()}>
          Download the cover
        </button>
      </div>
      {busy ? <div className="cover-busy-line">{busy}</div> : null}
      {err ? <p className="note warn-note">Something went wrong: {err}</p> : null}

      <h3>1. Title and subtitle</h3>
      <p className="note">{info?.titles.length ? 'Copied from the first seconds of your video. Change the words in the right panel.' : 'Your video has no title in its first seconds: add text from the Text tab, in the cover block.'}</p>
      <button style={btn} disabled={!info?.titles.length || !!busy} onClick={() => info && putTitles(info.titles)}>
        Copy the title from the video again
      </button>

      <h3>2. Main picture</h3>
      <p className="note">Now: {cb.main.from === 'frame' ? `the video at ${fmt(cb.main.time ?? 0)}` : 'your picture'}.</p>
      {info && info.duration > 0 ? <MomentPicker name={name} moment={moment} setMoment={setMoment} max={info.duration} /> : null}
      <div className="cover-row">
        {info && info.duration > 0 ? (
          <button style={btn} disabled={!!busy} onClick={() => void useMoment()}>
            Use this moment ({fmt(moment)})
          </button>
        ) : null}
        <label className="upload-btn">
          Upload a picture
          <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && void mainFromFile(e.target.files[0])} />
        </label>
        {info?.coverImage ? (
          <button style={btn} disabled={!!busy} onClick={() => void mainFromCover()}>
            Use my old cover picture
          </button>
        ) : null}
      </div>
      <textarea className="wf-text cover-paste" rows={1} placeholder="Or click here and paste a picture (Cmd+V)" value="" onChange={() => undefined} onPaste={(e) => pasted(e, (f) => void mainFromFile(f))} />

      <h3>3. Background</h3>
      <Toggle value={cb.removeBg} onChange={(on) => void step('', () => finish({...cb, removeBg: on}))} label="Remove my background" />
      {cb.removeBg ? (
        <>
          <p className="note">{cb.background ? 'Your own background is behind you.' : 'Your usual cover background (from your preferences) is behind you. Upload or paste another one to change it.'}</p>
          <div className="cover-row">
            <label className="upload-btn">
              Upload a background
              <input type="file" accept="image/*" hidden onChange={(e) => e.target.files?.[0] && void bgFromFile(e.target.files[0])} />
            </label>
            {cb.background && info?.defaultBackground ? (
              <button style={btn} disabled={!!busy} onClick={() => void step('', () => finish({...cb, background: null}))}>
                Use my usual background
              </button>
            ) : null}
          </div>
          <textarea className="wf-text cover-paste" rows={1} placeholder="Or click here and paste a background (Cmd+V)" value="" onChange={() => undefined} onPaste={(e) => pasted(e, (f) => void bgFromFile(f))} />
        </>
      ) : (
        <p className="note">The background of the main picture stays. Tick to cut yourself out (the Mac's own AI, free).</p>
      )}

      <h3>4. Line around you</h3>
      <Toggle value={cb.outline.on} onChange={(on) => setOutline({on})} label="Draw a line around my silhouette" />
      {cb.outline.on ? (
        <>
          <div className="cover-swatches">
            {swatches.map((c) => (
              <button key={c} className={`swatch${cb.outline.color.toLowerCase() === c.toLowerCase() ? ' on' : ''}`} style={{background: c}} title={c} onClick={() => setOutline({color: c})} />
            ))}
            <Color value={cb.outline.color} onChange={(color) => setOutline({color})} />
          </div>
          <Slider value={cb.outline.width} min={2} max={60} onChange={(width) => setOutline({width})} unit="px" />
        </>
      ) : null}

      <h3>5. Anything else</h3>
      <p className="note">Put the white line on the cover block, press Ask Claude and write what to change.</p>
      <p className="note">
        <a href="#" onClick={(e) => (e.preventDefault(), removeBlock())}>Take the cover block off the timeline</a> (Undo brings it back).
      </p>
    </div>
  );
};

// A moment of the video, with a small picture of the footage there.
const MomentPicker: React.FC<{name: string; moment: number; setMoment: (v: number) => void; max: number}> = ({name, moment, setMoment, max}) => (
  <div className="cover-moment">
    <img
      src={`/api/scene-frame?name=${encodeURIComponent(name)}&t=${moment.toFixed(1)}`}
      alt=""
      onError={(e) => ((e.target as HTMLImageElement).style.visibility = 'hidden')}
      onLoad={(e) => ((e.target as HTMLImageElement).style.visibility = 'visible')}
    />
    <div style={{flex: 1}}>
      <span className="note">Moment of the video</span>
      <Slider value={moment} min={0} max={Math.max(0.1, max - 0.05)} step={0.1} onChange={setMoment} show={fmt} />
    </div>
  </div>
);


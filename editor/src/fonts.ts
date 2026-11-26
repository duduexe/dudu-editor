import {api, set} from './store';

// Keeps their own fonts list fresh for the font picker, and loads them so their names show in their own look.
export const loadUserFonts = async () => {
  try {
    const j = await api<{user: {family: string; file: string; group: string}[]}>('/api/fonts');
    for (const f of j.user) {
      const face = new FontFace(f.family, `url('/${f.file}')`);
      face
        .load()
        .then((ff) => (document.fonts as unknown as {add: (f: FontFace) => void}).add(ff))
        .catch(() => undefined);
    }
    set({userFonts: j.user});
  } catch {
    // no fonts folder: the built-in fonts still work
  }
};

// "+ Add a font": a font file from the computer, kept in public/assets/fonts/user/added/.
export const addFontFile = async (file: File) => {
  const r = await fetch(`/api/fonts/add?filename=${encodeURIComponent(file.name)}`, {method: 'POST', body: file});
  const j = (await r.json()) as {family?: string; file?: string; error?: string};
  if (!r.ok || !j.family || !j.file) throw new Error(j.error ?? 'The font could not be added');
  await loadUserFonts();
  return {family: j.family, file: j.file};
};

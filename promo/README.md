# e-Ratibu promo video

A 90-second walkthrough of e-Ratibu, built with [Remotion](https://remotion.dev). Each scene is timed to the voice-over word by word.

- **Voice:** `en-KE-AsiliaNeural`, Microsoft's Kenyan English female neural voice, generated with `edge-tts`.
- **Music:** an original track generated in code (`scripts/music.mjs`), so there are no licensing issues.
- **Screens:** captured from the real app (`scripts/capture.mjs`).

## Re-make it

```bash
npm install
python -m pip install edge-tts           # voice
python scripts/voice.py public/vo        # 1. voice-over + word timings -> src/vo.json
node scripts/music.mjs public/music.wav  # 2. backing track
# 3. screens: run the app (npm run preview in the parent folder, plus npm run server), then:
node scripts/capture.mjs
npm run studio                           # preview and tweak in the browser
npm run render                           # -> out/e-ratibu-promo.mp4
```

On Windows, run the Python script with `PYTHONUTF8=1` set.

## Changing things

- **Words:** edit `scripts/script.json`, then re-run step 1. Scene lengths follow the new audio automatically. Cues like `cue('plan', 'clash')` find words by name, so if you remove a cued word, update that scene in `src/scenes.tsx`.
- **Captions:** set `CAPTIONS = true` in `src/Promo.tsx` for a captioned cut (useful for sound-off feeds).
- **Vertical (9:16) version:** add a second `<Composition>` in `src/Root.tsx` at 1080×1920. The scenes are laid out for 16:9, so they will need repositioning.

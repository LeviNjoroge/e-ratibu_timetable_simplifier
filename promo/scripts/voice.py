# Voice-over: Microsoft neural voice en-KE-AsiliaNeural (Kenyan English, female). Saves word timings for captions.
import asyncio, json, os, sys
import edge_tts
VOICE = 'en-KE-AsiliaNeural'
out = sys.argv[1]
script = json.load(open(os.path.join(os.path.dirname(__file__), 'script.json'), encoding='utf-8'))
async def main():
    meta = []
    for key, text in script:
        audio = bytearray(); words = []
        com = edge_tts.Communicate(text, VOICE, rate='+3%', boundary='WordBoundary')
        async for c in com.stream():
            if c['type'] == 'audio': audio += c['data']
            elif c['type'] == 'WordBoundary':
                words.append({'w': c['text'], 't': round(c['offset'] / 1e7, 3), 'd': round(c['duration'] / 1e7, 3)})
        open(os.path.join(out, f'{key}.mp3'), 'wb').write(audio)
        secs = len(audio) * 8 / 48000
        meta.append({'key': key, 'text': text, 'seconds': round(secs, 3), 'words': words})
        print(f'{key:8} {secs:5.2f}s {len(words)} words')
    json.dump(meta, open(os.path.join(out, '..', '..', 'src', 'vo.json'), 'w', encoding='utf-8'), indent=1)
asyncio.run(main())

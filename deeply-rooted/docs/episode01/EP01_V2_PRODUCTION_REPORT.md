# Episode 01 v2 — production & QC report

**Deliverables** (in `out/episode01_v2/`; v1 and the pilots are kept unchanged)

| File | Format |
|---|---|
| `Deeply_Rooted_Episode01_LongForm_16x9.mp4` | 1920×1080, 30 fps, EN + AR subtitles burned in |
| `Deeply_Rooted_Episode01_ShortsMaster_9x16.mp4` | 1080×1920, 30 fps, EN + AR subtitles laid out for vertical |
| `Deeply_Rooted_Episode01_LongForm_16x9_clean.mp4` / `…ShortsMaster_9x16_clean.mp4` | Clean masters, no subtitles |
| `Deeply_Rooted_Episode01_EN.srt` / `…_AR.srt` | Separate subtitle files (170 cues each) |
| `Deeply_Rooted_Episode01_ContactSheet_16x9.jpg` / `…_9x16.jpg` | One frame from the middle of each of the 30 shots |
| `docs/episode01/EP01_V2_NOTES.md` | What changed and why (points 1–11) |
| `docs/episode01/EP01_SHORTS_GUIDE.md` | 8 Shorts segments with timestamps, hook, message, title and edit notes |

## Quality control (measured on the final files)

| Check | 16:9 | 9:16 |
|---|---|---|
| Resolution / frame rate | 1920×1080 / 30 | 1080×1920 / 30 |
| Frames / duration | 9,919 / 5:30.6 | 9,919 / 5:30.6 |
| Integrated loudness | −15.0 LUFS | −15.0 LUFS |
| Loudness range / sample peak | 3.0 LU / −1.7 dBFS | 3.0 LU / −1.7 dBFS |
| Same narration, sound and timing | ✓ (one shared mix) | ✓ |

- **Ambience continuity:** in the narration pauses, the background level now varies by 3.3 dB (5th–95th percentile; v1: 11.2 dB). The largest step between 0.1 s windows (99th percentile) is 2.4 dB (v1: 11.8 dB). No resets or silences.
- **Narration:** a speech-recognition pass over the new mix reads "…Deeply Rooted. Have you ever looked…". The spoken episode number is gone and nothing else changed. The voice is not stretched or re-timed.
- **Picture:** both contact sheets were reviewed shot by shot.
  - The key subjects are inside the frame in both formats.
  - The subtitles never cover a face.
  - The vertical extension below the picture blends with the scene.
  - The title, verse reference and end card each use their own layout per format.
- **No black frames** except the 0.7 s fade-in and the closing fade-out.

## Actual production and rendering time

| Stage | Time |
|---|---|
| Revision work (feedback review, rewrite of all 30 shots, transitions, soundscape, vertical system, Shorts guide), about 14:50–15:42 UTC on 28 Nov | ≈ 0 h 52 min |
| Subtitle stills (both formats) | 5 min 13 s |
| Audio render and mastering (once, shared) | 2 min 53 s |
| Picture render, 16:9 (Remotion 26 min + paint pass 52 min) | 1 h 17 min 30 s |
| Picture render, 9:16 (Remotion 23 min + paint pass 52 min) | 1 h 15 min 24 s |
| Assembly: concat, 2 clean masters, 2 subtitle burn-ins | 38 min 30 s |
| **Total render compute** | **3 h 19 min 30 s** |
| Contact sheets, QC and this report | ≈ 15 min |

- **Wall clock:** the render ran 15:42–17:56 UTC. A worker restart, followed by the usage-limit pause, stopped it during the third vertical paint chunk. It resumed from the finished chunks at 20:21 and ended at 21:32 UTC. About 5 min of that interrupted chunk was lost and redone. The idle gap (17:56–20:21) is not counted above.
- **Hardware:** CPU only, 4 workers, no GPU, no cloud services.

## Open items for you

1. **Qur'an text (2:216):** check the Arabic against a printed or authenticated muṣḥaf before publishing. This environment could not reach an online muṣḥaf. The English is the Sahih International wording.
2. **"believe" vs "believed" (0:32):** the narration says "believe", the subtitle says "believed". Which one should it be?
3. **Arabic subtitles:** a native-speaker review is still recommended. Two lines were tightened in v2.
4. **Spoken episode number:** it was removed from the narration audio. It can be restored in `placement.json` if you ever want it back.

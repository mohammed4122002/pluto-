"""
Builds every audio asset the Remotion composition uses, plus src/timeline.json.

  python3 scripts/build_audio.py

- Splits the owner-supplied ElevenLabs master (public/audio/source/vo_master_elevenlabs.mp3)
  into one file per line (public/audio/vo_01.wav ... vo_07.wav). Cut points were found from
  the digital-silence joins and the energy envelope of the master (see VO_LINES below).
- Synthesises the effects stems (street bed, footsteps, door/lock/keys) so the cut is
  complete without a sound library. Replace any file in public/audio with a recorded one
  of the same name and re-render; timings live in src/timeline.json.
"""
import json
import os
import subprocess

import numpy as np
from scipy import signal

SR = 48000
DUR = 30.0
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUD = os.path.join(ROOT, "public", "audio")
SRC = os.path.join(AUD, "source", "vo_master_elevenlabs.mp3")
rng = np.random.default_rng(7)

# ---------------------------------------------------------------- voice-over
# (id, text, source in/out seconds in the master, target start in the film)
VO_LINES = [
    # 30-second cut: the recording plays as recorded (its own pauses, no stretching), offset +0.10 s.
    ("vo_01", "أنا بعت كام النهارده؟", 0.00, 1.55, 0.10),
    ("vo_02", "والشهر ده دخلّي كام؟ وهل اللي كسبته غطّى مصاريف المحل؟", 2.50, 6.20, 2.60),
    ("vo_03", "طب الموظفين… كل واحد سجّل كل حاجة؟ ولا في مبيعات راحت من غير ما تتحسب؟", 6.45, 11.32, 6.55),
    ("vo_04", "والمخزون؟ أنا عندي عجز قد إيه؟ والفرق ده حصل منين؟", 11.45, 15.10, 11.55),
    ("vo_05", "طب في الآخر… أنا كسبان فعلًا؟ ولا بخسر وأنا مش واخد بالي؟", 15.15, 19.10, 15.25),
    ("vo_06", "هو أنا مش عارف أدير شغلي… ولا في حاجة بتحصل من ورايا وأنا مش شايفها؟", 19.20, 23.40, 19.30),
    ("vo_07", "قريبًا… كل سؤال هيكون ليه إجابة.", 23.78, 26.48, 23.88),
    ("vo_08", "انتظرونا في…", 26.48, 27.76, 26.58),
    ("vo_09", "PLUTO ERP SYSTEM.", 27.76, 29.70, 27.86),
]

# Picture segments of the 30 s cut: [new_start, new_end, offset]; the shot design
# (camera, acting, walk) is authored on a longer timebase and played at real speed:
# t_design = t + offset. Same table is used by src/lib/time.ts via timeline.json.
SEGMENTS = [
    [0.00, 2.55, 1.90],    # 01 lock-up, face first
    [2.55, 6.50, 2.65],    # 02 side track
    [6.50, 11.50, 9.95],   # 03 three-quarter past a lit storefront
    [11.50, 15.20, 21.95], # 05 face + keys insert (12.00-12.80)
    [15.20, 19.25, 26.25], # 06 close, camera retreating
    [19.25, 26.50, 29.20], # 07 closest + hold, «قريبًا…»
    [26.50, 30.00, 29.50], # 09 black card
]


def extract_vo():
    out = []
    for vid, text, a, b, start in VO_LINES:
        path = os.path.join(AUD, f"{vid}.wav")
        d = b - a
        subprocess.run(
            ["ffmpeg", "-y", "-loglevel", "error", "-i", SRC,
             "-af", f"atrim={a}:{b},asetpts=PTS-STARTPTS,afade=t=in:d=0.02,"
                    f"afade=t=out:st={d-0.04:.3f}:d=0.04,aresample={SR}",
             "-ac", "1", "-c:a", "pcm_s16le", path],
            check=True,
        )
        out.append({"id": vid, "file": f"audio/{vid}.wav", "text": text,
                    "start": start, "duration": round(d, 3)})
    return out


# ---------------------------------------------------------------- helpers
def t(n):
    return np.arange(n) / SR


def write(name, x):
    x = np.asarray(x, dtype=np.float64)
    peak = np.max(np.abs(x)) or 1.0
    if peak > 0.98:
        x = x / peak * 0.98
    pcm = (x * 32767).astype(np.int16)
    path = os.path.join(AUD, name)
    import wave
    with wave.open(path, "wb") as w:
        w.setnchannels(1 if pcm.ndim == 1 else pcm.shape[1])
        w.setsampwidth(2)
        w.setframerate(SR)
        w.writeframes(pcm.tobytes())
    return f"audio/{name}"


def bp(x, lo, hi, order=2):
    sos = signal.butter(order, [lo, hi], btype="band", fs=SR, output="sos")
    return signal.sosfilt(sos, x)


def lp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, btype="low", fs=SR, output="sos"), x)


def hp(x, f, order=2):
    return signal.sosfilt(signal.butter(order, f, btype="high", fs=SR, output="sos"), x)


def rms_norm(x, db):
    r = np.sqrt(np.mean(x ** 2)) or 1.0
    return x / r * 10 ** (db / 20)


# ---------------------------------------------------------------- street bed
def street_bed():
    n = int(DUR * SR)
    tt = t(n)
    white = rng.standard_normal(n)
    brown = np.cumsum(white)
    brown = hp(brown, 25)
    brown /= np.max(np.abs(brown))
    rumble = lp(brown, 260)  # far traffic body
    hiss = bp(rng.standard_normal(n), 700, 2600) * 0.08  # air / far tyres
    swell = 0.75 + 0.25 * np.sin(2 * np.pi * tt / 11.0) * np.sin(2 * np.pi * tt / 4.3 + 1)
    bed = (rumble * 0.9 + hiss) * swell
    # distant shop neon / fridge hum, very low
    bed += 0.012 * np.sin(2 * np.pi * 100 * tt) + 0.006 * np.sin(2 * np.pi * 150 * tt)
    # car passing far behind during shot 03 (18.6s-22.8s), soft, no sharp onset
    c0, c1 = 8.65, 12.85
    m = (tt >= c0) & (tt < c1)
    u = (tt[m] - c0) / (c1 - c0)
    env = np.sin(np.pi * u) ** 2
    car = rng.standard_normal(m.sum())
    lo = lp(car, 500)
    mid = bp(car, 300, 1400) * 0.4
    # crossfade from brighter to darker (approaching -> leaving)
    car = (lo + mid * (1.2 - u)) * env
    bed[m] += car / np.max(np.abs(car)) * 0.55
    bed = rms_norm(bed, -20)
    # gentle stereo decorrelation
    right = np.roll(bed, int(0.011 * SR)) * 0.96 + lp(rng.standard_normal(n), 200) * 0.002
    st = np.stack([bed, right], axis=1)
    return write("street_bed.wav", st)


# ---------------------------------------------------------------- footsteps
def step_times():
    steps = [4.55, 5.13]  # first two steps on the lock shot, cut lands on the 2nd
    cur = steps[-1]
    while cur < 47.4:
        cur += 0.56 + rng.uniform(-0.012, 0.012)
        steps.append(round(cur, 3))
    # slowing down during shot 07
    for gap in (0.6, 0.65, 0.72, 0.8, 0.9, 1.0):
        cur += gap
        steps.append(round(cur, 3))
    return steps  # last step around 52.9s


def one_step(strength=1.0):
    n = int(0.16 * SR)
    tt = t(n)
    heel = rng.standard_normal(n) * np.exp(-tt / 0.012)
    heel = bp(heel, 180, 3200)
    thump = np.sin(2 * np.pi * (70 + 20 * rng.random()) * tt) * np.exp(-tt / 0.028) * 0.9
    toe = np.zeros(n)
    k = int(0.045 * SR)
    toe[k:] = bp(rng.standard_normal(n - k) * np.exp(-tt[: n - k] / 0.008), 400, 5000) * 0.35
    grit = bp(rng.standard_normal(n), 2500, 7000) * np.exp(-tt / 0.03) * 0.08
    s = (heel + thump + toe + grit) * strength
    return s


def steps_30(design_steps):
    out = []
    for a, b, off in SEGMENTS[:-1]:
        for st in design_steps:
            n = st - off
            if a <= n < b:
                out.append(round(n, 3))
    return out


def footsteps(steps):
    n = int(DUR * SR)
    out = np.zeros(n)
    for i, st in enumerate(steps):
        late = st > 19.3
        strength = (0.85 + 0.25 * rng.random()) * (0.75 if late else 1.0)
        if i == len(steps) - 1:
            strength *= 0.7  # last step stays calm
        s = one_step(strength)
        a = int(st * SR)
        b = min(n, a + len(s))
        out[a:b] += s[: b - a]
    out = lp(out, 6000)
    return write("footsteps.wav", out / np.max(np.abs(out)) * 0.8)


# ---------------------------------------------------------------- one-shots
def metal_ting(f0, dur=0.25, decay=0.06):
    n = int(dur * SR)
    tt = t(n)
    partials = [1.0, 2.76, 5.4, 8.93]
    x = sum(np.sin(2 * np.pi * f0 * p * tt + rng.random() * 6) * np.exp(-tt / (decay / (1 + i * 0.6))) / (1 + i)
            for i, p in enumerate(partials))
    x += hp(rng.standard_normal(n), 3000) * np.exp(-tt / 0.003) * 0.6
    return x


def place(buf, x, at):
    a = int(at * SR)
    b = min(len(buf), a + len(x))
    buf[a:b] += x[: b - a]


def door_close():
    n = int(0.9 * SR)
    tt = t(n)
    thud = lp(rng.standard_normal(n), 180) * np.exp(-tt / 0.06) * 3
    thud += np.sin(2 * np.pi * 62 * tt) * np.exp(-tt / 0.07) * 0.6
    glass = bp(rng.standard_normal(n), 1800, 6000) * np.exp(-tt / 0.05) * 0.18
    x = thud + glass
    return write("door_close.wav", x / np.max(np.abs(x)) * 0.7)


def lock_click():
    n = int(0.7 * SR)
    buf = np.zeros(n)
    # key going in: short scrape
    m = int(0.18 * SR)
    sc = bp(rng.standard_normal(m), 2500, 8000) * np.hanning(m) * 0.25
    buf[:m] += sc
    # the single clear click of the cylinder
    place(buf, metal_ting(1650, 0.22, 0.03) * 0.9, 0.30)
    place(buf, lp(rng.standard_normal(int(0.03 * SR)), 900) * np.exp(-t(int(0.03 * SR)) / 0.006) * 1.2, 0.30)
    return write("lock_click.wav", buf / np.max(np.abs(buf)) * 0.75)


def door_tug():
    n = int(0.5 * SR)
    buf = np.zeros(n)
    for at, g in ((0.0, 1.0), (0.06, 0.55), (0.11, 0.3)):
        k = int(0.06 * SR)
        place(buf, lp(rng.standard_normal(k), 700) * np.exp(-t(k) / 0.01) * g, at)
        place(buf, metal_ting(980 + 120 * g, 0.12, 0.02) * 0.25 * g, at)
    return write("door_tug.wav", buf / np.max(np.abs(buf)) * 0.6)


def keys_jingle(name, count, spread, level):
    n = int((spread + 0.4) * SR)
    buf = np.zeros(n)
    times = np.sort(rng.uniform(0, spread, count))
    for k, at in enumerate(times):
        place(buf, metal_ting(rng.uniform(2600, 5200), 0.3, rng.uniform(0.03, 0.08)) * rng.uniform(0.4, 1.0), at)
    buf = hp(buf, 1200)
    return write(name, buf / np.max(np.abs(buf)) * level)


def main():
    os.makedirs(AUD, exist_ok=True)
    vo = extract_vo()
    steps = step_times()
    timeline = {
        "fps": 30,
        "durationInFrames": 900,
        "vo": vo,
        "steps": steps,
        "steps_audio": steps_30(steps),
        "segments": SEGMENTS,
        "stems": {
            "street": street_bed(),
            "footsteps": footsteps(steps_30(steps)),
        },
        "sfx": [
            {"id": "door_close", "file": door_close(), "start": 0.45, "gain_db": -16},
            {"id": "lock_click", "file": lock_click(), "start": 0.90, "gain_db": -14},  # click lands at 1.20
            {"id": "door_tug", "file": door_tug(), "start": 1.80, "gain_db": -17},
            {"id": "keys_pre_cut", "file": keys_jingle("keys_pre_cut.wav", 5, 0.12, 0.7), "start": 11.85, "gain_db": -24},
            {"id": "keys_flip", "file": keys_jingle("keys_flip.wav", 9, 0.22, 0.8), "start": 12.20, "gain_db": -20},
            {"id": "keys_grip", "file": keys_jingle("keys_grip.wav", 3, 0.06, 0.5), "start": 21.10, "gain_db": -30},
        ],
    }
    with open(os.path.join(ROOT, "src", "timeline.json"), "w", encoding="utf-8") as f:
        json.dump(timeline, f, ensure_ascii=False, indent=2)
    print("steps:", len(steps), "last:", steps[-1])
    for v in vo:
        print(v["id"], v["start"], "->", round(v["start"] + v["duration"], 2))


if __name__ == "__main__":
    main()

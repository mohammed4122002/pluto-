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
DUR = 25.0
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUD = os.path.join(ROOT, "public", "audio")
SRC = os.path.join(AUD, "source", "vo_master_elevenlabs.mp3")
rng = np.random.default_rng(7)

# ---------------------------------------------------------------- voice-over
# (id, text, source in/out seconds in the master, target start in the film)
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


# ---------------------------------------------------------------- 25-second plan
TARGET = 25.0
# Spoken phrases inside each line, in master seconds (from the recording's energy envelope).
# «قريبًا…» (23.80–24.45) is removed from the cut.
LINES = [
    ("vo_01", "أنا بعت كام النهارده؟", [(0.05, 1.45)]),
    ("vo_02", "والشهر ده دخلّي كام؟ وهل اللي كسبته غطّى مصاريف المحل؟", [(2.55, 3.75), (4.15, 6.10)]),
    ("vo_03", "طب الموظفين… كل واحد سجّل كل حاجة؟ ولا في مبيعات راحت من غير ما تتحسب؟", [(6.50, 7.35), (7.75, 9.00), (9.25, 11.27)]),
    ("vo_04", "والمخزون؟ أنا عندي عجز قد إيه؟ والفرق ده حصل منين؟", [(11.50, 12.15), (12.45, 13.50), (13.70, 15.07)]),
    ("vo_05", "طب في الآخر… أنا كسبان فعلًا؟ ولا بخسر وأنا مش واخد بالي؟", [(15.20, 16.05), (16.25, 17.25), (17.50, 19.06)]),
    ("vo_06", "هو أنا مش عارف أدير شغلي… ولا في حاجة بتحصل من ورايا وأنا مش شايفها؟", [(19.30, 20.65), (20.95, 23.30)]),
    ("vo_07", "كل سؤال هيكون ليه إجابة.", [(24.60, 26.40)]),
    ("vo_08", "انتظرونا في…", [(26.54, 27.70)]),
    ("vo_09", "PLUTO ERP SYSTEM.", [(27.78, 29.63)]),
]
PAD_IN, PAD_OUT = 0.03, 0.05   # keep consonant attacks / tails
MAX_INNER = 0.20               # in-line pauses are kept, only tightened
GAP = 0.14                     # between sentences
GAP_CARD_IN = 0.15             # end of line 7 → cut to black
GAP_CARD_L8 = 0.12             # cut → «انتظرونا في…»
GAP_L8_L9 = 0.08
HEAD, TAIL = 0.06, 0.40


def line_parts(spans):
    """master pieces to keep: speech spans with padded edges and tightened inner pauses"""
    parts = []
    for i, (a, b) in enumerate(spans):
        a0 = a - (PAD_IN if i == 0 else 0)
        b0 = b + (PAD_OUT if i == len(spans) - 1 else 0)
        if i > 0:
            pa, pb = spans[i - 1][1], a
            keep = min(pb - pa, MAX_INNER)
            parts.append(("pause", pa, pa + keep))
        parts.append(("speech", a0, b0))
    return parts


def plan():
    raw = [sum(p[2] - p[1] for p in line_parts(sp)) for _, _, sp in LINES]
    fixed = HEAD + GAP * 5 + GAP_CARD_IN + GAP_CARD_L8 + GAP_L8_L9 + TAIL
    tempo = sum(raw) / (TARGET - fixed)
    t = HEAD
    out = []
    for i, ((vid, text, spans), r) in enumerate(zip(LINES, raw)):
        d = r / tempo
        out.append({"id": vid, "text": text, "spans": spans, "start": round(t, 3), "duration": round(d, 3)})
        t += d
        if i < 5:
            t += GAP
        elif i == 5:
            t += GAP
        elif i == 6:
            card = t + GAP_CARD_IN
            t = card + GAP_CARD_L8
        elif i == 7:
            t += GAP_L8_L9
    return tempo, out, round(card, 3)


def anchors(vo, tempo):
    """(master_time, film_time) pairs; film time of any master moment = linear between anchors"""
    pts = []
    for v in vo:
        ft = v["start"]
        for kind, a, b in line_parts(v["spans"]):
            pts.append((a, ft))
            ft += (b - a) / tempo
            pts.append((b, ft))
    return pts


def mt(pts, m):
    if m <= pts[0][0]:
        return pts[0][1] + (m - pts[0][0])
    for (a, fa), (b, fb) in zip(pts, pts[1:]):
        if a <= m <= b:
            return fa if b == a else fa + (m - a) * (fb - fa) / (b - a)
    return pts[-1][1] + (m - pts[-1][0])


def extract_vo(vo, tempo):
    for v in vo:
        parts = line_parts(v["spans"])
        chains, labels = [], []
        for i, (kind, a, b) in enumerate(parts):
            if kind == "speech":
                chains.append(f"[0]atrim={a:.3f}:{b:.3f},asetpts=PTS-STARTPTS[p{i}]")
            else:
                chains.append(f"anullsrc=r=44100:cl=mono,atrim=0:{b - a:.3f}[p{i}]")
            labels.append(f"[p{i}]")
        d = v["duration"]
        graph = ";".join(chains) + ";" + "".join(labels) + f"concat=n={len(parts)}:v=0:a=1,atempo={tempo:.4f}," \
            f"afade=t=in:d=0.015,afade=t=out:st={d - 0.03:.3f}:d=0.03,aresample={SR}[out]"
        path = os.path.join(AUD, f"{v['id']}.wav")
        subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", SRC, "-filter_complex", graph, "-map", "[out]",
                        "-ac", "1", "-c:a", "pcm_s16le", path], check=True)
        v["file"] = f"audio/{v['id']}.wav"
        del v["spans"]
    return vo


TEMPO, VO, CARD = plan()
PTS = anchors([dict(v) for v in VO], TEMPO)
M = lambda m: round(mt(PTS, m), 3)  # master time → film time
S = {v["id"]: v["start"] for v in VO}
# picture segments [film_start, film_end, design_offset]; design time = film time + offset
_b2 = 2.0
_b3 = round(S["vo_03"] - 0.05, 3)
_b4 = round(S["vo_04"] - 0.05, 3)
_b5 = round(S["vo_05"] - 0.05, 3)
_b6 = round(S["vo_06"] - 0.05, 3)
SEGMENTS = [
    [0.00, _b2, 1.90],                          # 01 lock-up, face first
    [_b2, _b3, round(5.20 - _b2, 3)],           # 02 side track
    [_b3, _b4, round(16.50 - S["vo_03"], 3)],   # 03 three-quarter past a lit storefront
    [_b4, _b5, round(33.50 - S["vo_04"], 3)],   # 05 face + keys insert
    [_b5, _b6, round(41.50 - S["vo_05"], 3)],   # 06 close, camera retreating
    [_b6, CARD, round(48.50 - S["vo_06"], 3)],  # 07 closest
    [CARD, TARGET, round(56.0 - CARD, 3)],      # 09 black card
]
KEYS_FILM = [round(33.95 - SEGMENTS[3][2], 3), round(34.75 - SEGMENTS[3][2], 3)]
FILM = {
    "tempo": round(TEMPO, 4),
    "card": CARD,
    "cuts": [_b2, _b3, _b4, KEYS_FILM[0], KEYS_FILM[1], _b5, _b6],
    "keys": KEYS_FILM,
    "l6pause": [M(20.65), M(20.95)],
    "tension": [M(19.30), M(23.30)],
    "heart": M(20.95),
    "hope": M(24.60),
    "l8": S["vo_08"],
    "l9": S["vo_09"],
    "car": [round(18.6 - SEGMENTS[2][2], 3), round(18.6 - SEGMENTS[2][2] + 4.2, 3)],
    "chunks": [
        [M(a), M(b), txt] for a, b, txt in [
            (0.05, 1.45, 'أنا بعت كام النهارده؟'),
            (2.55, 3.75, 'والشهر ده دخلّي كام؟'),
            (4.15, 6.10, 'وهل اللي كسبته غطّى مصاريف المحل؟'),
            (6.50, 7.35, 'طب الموظفين…'),
            (7.75, 9.00, 'كل واحد سجّل كل حاجة؟'),
            (9.25, 11.27, 'ولا في مبيعات راحت من غير ما تتحسب؟'),
            (11.50, 12.15, 'والمخزون؟'),
            (12.45, 13.50, 'أنا عندي عجز قد إيه؟'),
            (13.70, 15.07, 'والفرق ده حصل منين؟'),
            (15.20, 16.05, 'طب في الآخر…'),
            (16.25, 17.25, 'أنا كسبان فعلًا؟'),
            (17.50, 19.06, 'ولا بخسر وأنا مش واخد بالي؟'),
            (19.30, 20.65, 'هو أنا مش عارف أدير شغلي…'),
            (20.95, 23.30, 'ولا في حاجة بتحصل من ورايا وأنا مش شايفها؟'),
            (24.60, 26.40, 'كل سؤال هيكون ليه إجابة.'),
        ]
    ],
    "thoughts": [
        [M(0.55), M(2.30), "receipt"],
        [M(4.15), M(6.20), "money"],
        [max(M(12.45), KEYS_FILM[1] + 0.05), M(15.00), "box"],
        [M(16.25), M(19.00), "chart"],
        [M(20.95), M(23.35), "eye"],
        [M(24.62), round(CARD - 0.1, 3), "bulb"],
    ],
}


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
    c0, c1 = FILM["car"]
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
        late = st > SEGMENTS[5][0]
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


# ---------------------------------------------------------------- design FX
def whoosh(name="whoosh.wav", dur=0.45):
    n = int(dur * SR)
    tt = t(n)
    env = np.sin(np.pi * np.clip(tt / dur, 0, 1)) ** 2.2
    x = rng.standard_normal(n) * env
    # sweep: blend from dark to bright band as it passes
    lo = bp(x, 200, 1200)
    hi = bp(x, 1200, 5000)
    w = np.clip(tt / dur, 0, 1)
    y = lo * (1 - w) + hi * w * 0.6
    return write(name, y / np.max(np.abs(y)) * 0.7)


def pop(name="pop.wav"):
    n = int(0.18 * SR)
    tt = t(n)
    f = 900 * np.exp(-tt / 0.03) + 420
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) * np.exp(-tt / 0.035)
    y += bp(rng.standard_normal(n), 2000, 6000) * np.exp(-tt / 0.004) * 0.3
    return write(name, y / np.max(np.abs(y)) * 0.7)


def heartbeat(name="heartbeat.wav", beats=3, period=0.82):
    n = int((beats * period + 0.4) * SR)
    y = np.zeros(n)
    k = int(0.25 * SR)
    tt = t(k)
    thump = np.sin(2 * np.pi * 52 * tt) * np.exp(-tt / 0.07) + lp(rng.standard_normal(k), 120) * np.exp(-tt / 0.04) * 0.6
    for b in range(beats):
        place(y, thump, b * period)
        place(y, thump * 0.65, b * period + 0.22)
    return write(name, y / np.max(np.abs(y)) * 0.8)


def riser(name="riser.wav", dur=1.9):
    n = int(dur * SR)
    tt = t(n)
    u = tt / dur
    f = 140 + 520 * u ** 2
    ph = 2 * np.pi * np.cumsum(f) / SR
    tone = (np.sin(ph) + 0.5 * np.sin(2 * ph * 1.003)) * u ** 1.6
    air = bp(rng.standard_normal(n), 1500, 7000) * u ** 2.4 * 0.35
    y = (tone * 0.5 + air) * (1 - np.clip((u - 0.97) / 0.03, 0, 1))
    return write(name, y / np.max(np.abs(y)) * 0.7)


def boom(name="boom.wav", dur=2.2):
    n = int(dur * SR)
    tt = t(n)
    f = 38 + 50 * np.exp(-tt / 0.12)
    ph = 2 * np.pi * np.cumsum(f) / SR
    y = np.sin(ph) * np.exp(-tt / 0.6)
    y += lp(rng.standard_normal(n), 300) * np.exp(-tt / 0.15) * 0.5
    y += bp(rng.standard_normal(n), 3000, 9000) * np.exp(-tt / 0.02) * 0.15
    return write(name, y / np.max(np.abs(y)) * 0.85)


def shimmer(name="shimmer.wav", dur=1.6):
    n = int(dur * SR)
    buf = np.zeros(n)
    for i, f0 in enumerate([1318.5, 1567.98, 1975.5, 2637.0, 3135.9]):
        place(buf, metal_ting(f0, 1.2, 0.35) * (0.8 - i * 0.1), i * 0.06)
    buf = hp(buf, 900)
    return write(name, buf / np.max(np.abs(buf)) * 0.6)


def main():
    os.makedirs(AUD, exist_ok=True)
    vo = extract_vo([dict(v) for v in VO], TEMPO)
    steps = step_times()
    timeline = {
        "fps": 30,
        "durationInFrames": int(round(TARGET * 30)),
        "film": FILM,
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
            {"id": "keys_pre_cut", "file": keys_jingle("keys_pre_cut.wav", 5, 0.12, 0.7), "start": round(KEYS_FILM[0] - 0.15, 3), "gain_db": -24},
            {"id": "keys_flip", "file": keys_jingle("keys_flip.wav", 9, 0.22, 0.8), "start": round(KEYS_FILM[0] + 0.2, 3), "gain_db": -20},
            {"id": "keys_grip", "file": keys_jingle("keys_grip.wav", 3, 0.06, 0.5), "start": round(50.3 - SEGMENTS[5][2], 3), "gain_db": -30},
            # design FX for the captions / thought bubbles / transitions (kept well under the VO)
            *[{"id": f"whoosh_{i}", "file": whoosh(), "start": round(c - 0.3, 2), "gain_db": -27} for i, c in enumerate([_b2, _b3, _b4, _b5, _b6])],
            *[{"id": f"pop_{i}", "file": pop(), "start": c, "gain_db": -25} for i, c in enumerate([round(th[0], 3) for th in FILM["thoughts"]])],
            {"id": "heartbeat", "file": heartbeat(), "start": FILM["heart"], "gain_db": -16, "dur": 3.0},
            {"id": "riser", "file": riser(), "start": round(CARD - 1.9, 3), "gain_db": -24, "dur": 1.95},
            {"id": "boom", "file": boom(), "start": CARD, "gain_db": -13, "dur": 2.3},
            {"id": "shimmer", "file": shimmer(), "start": S["vo_09"], "gain_db": -23, "dur": 1.7},
        ],
    }
    with open(os.path.join(ROOT, "src", "timeline.json"), "w", encoding="utf-8") as f:
        json.dump(timeline, f, ensure_ascii=False, indent=2)
    print("tempo:", round(TEMPO, 4), "card:", CARD, "segments:", SEGMENTS)
    for v in vo:
        print(v["id"], v["start"], "->", round(v["start"] + v["duration"], 2))


if __name__ == "__main__":
    main()

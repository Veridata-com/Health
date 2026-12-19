#!/usr/bin/env python3
"""
Synthesizes the Vitalic sound set, so no recording or licence is needed:
a wooden plate tick, a sand pour, a rising chime and an ice crack.
Writes 16-bit mono WAV files into apps/mobile/assets/sounds. Needs numpy.
"""
import pathlib
import wave

import numpy as np

RATE = 44100
OUT = pathlib.Path(__file__).resolve().parent.parent / "apps/mobile/assets/sounds"
rng = np.random.default_rng(7)


def t(seconds):
    return np.arange(int(RATE * seconds)) / RATE


def env(n, attack=0.002, decay=0.1):
    x = np.arange(n) / RATE
    return np.minimum(1, x / attack) * np.exp(-x / decay)


def lowpass(x, alpha):
    y = np.empty_like(x)
    acc = 0.0
    for i, v in enumerate(x):
        acc += alpha * (v - acc)
        y[i] = acc
    return y


def write(name, x, gain=0.6):
    x = x / (np.max(np.abs(x)) or 1) * gain
    data = (x * 32767).astype(np.int16)
    with wave.open(str(OUT / f"{name}.wav"), "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(RATE)
        w.writeframes(data.tobytes())


def tick():
    s = t(0.09)
    body = np.sin(2 * np.pi * 820 * s) * env(len(s), 0.001, 0.018) + 0.5 * np.sin(2 * np.pi * 1640 * s) * env(len(s), 0.001, 0.008)
    click = rng.normal(0, 1, len(s)) * env(len(s), 0.0005, 0.003)
    return body + 0.3 * click


def pour():
    s = t(1.1)
    noise = lowpass(rng.normal(0, 1, len(s)), 0.25) - lowpass(rng.normal(0, 1, len(s)), 0.02)
    grains = (rng.random(len(s)) < 0.004) * rng.normal(0, 3, len(s))
    shape = np.minimum(1, s / 0.15) * np.minimum(1, (1.1 - s) / 0.35)
    return (noise + lowpass(grains, 0.5)) * shape


def chime():
    out = np.zeros(int(RATE * 1.2))
    for i, f in enumerate([659.25, 830.61, 987.77]):  # E5, G#5, B5: a bright major triad, rising
        start = int(RATE * 0.11 * i)
        s = t(1.2 - 0.11 * i)
        note = (np.sin(2 * np.pi * f * s) + 0.3 * np.sin(2 * np.pi * 2 * f * s)) * env(len(s), 0.004, 0.35)
        out[start:start + len(note)] += note
    return out


def crack():
    s = t(0.35)
    n = rng.normal(0, 1, len(s))
    hp = n - lowpass(n, 0.3)
    bursts = sum(env(len(s), 0.0005, 0.02) * np.roll(np.ones(len(s)), 0) * (s >= d) for d in (0.0, 0.04, 0.09))
    ring = np.sin(2 * np.pi * 2600 * s) * env(len(s), 0.001, 0.06)
    return hp * bursts + 0.25 * ring


OUT.mkdir(parents=True, exist_ok=True)
write("tick", tick(), 0.5)
write("pour", pour(), 0.35)
write("chime", chime(), 0.5)
write("crack", crack(), 0.45)
print("Sounds written to", OUT)

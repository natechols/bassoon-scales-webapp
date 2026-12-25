#!/usr/bin/env python3
"""Build the straight-tone bassoon samples in ../straight.

Usage: make_samples.py bassoon-mp3.js [midi ...]

Get bassoon-mp3.js (Musyng Kite, CC BY-SA 3.0) from
https://github.com/gleitz/midi-js-soundfonts/blob/gh-pages/MusyngKite/bassoon-mp3.js
Needs numpy, and ffmpeg on the PATH. With no note numbers it builds all 68, which
takes a few minutes.

For each note this takes the steady part of the sample, bends time so the pitch holds
exactly still at A=440, evens out the loudness of each harmonic so that no vibrato is
left, and keeps the breath noise underneath.
"""
import base64
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

RATE = 44100
OUT = Path(__file__).resolve().parent.parent / "straight"
NAMES = "C Db D Eb E F Gb G Ab A Bb B".split()
FIRST, LAST = 22, 89   # an octave either side of low B-flat to high F
TOP_SOURCE = 79        # the soundfont is silent above this G


def ffmpeg(args, data):
    return subprocess.run(["ffmpeg", "-v", "error", *args], input=data, stdout=subprocess.PIPE, check=True).stdout


def decode(mp3):
    raw = ffmpeg(["-i", "-", "-ac", "1", "-ar", str(RATE), "-f", "f32le", "-"], mp3)
    return np.frombuffer(raw, "f4").astype(float)


def save(midi, y):
    pcm = ["-f", "f32le", "-ar", str(RATE), "-ac", "1", "-i", "-"]
    ffmpeg(["-y", *pcm, "-b:a", "80k", str(OUT / f"{midi}.mp3")], y.astype("f4").tobytes())


def hertz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def level(midi):
    """Loudness: even up to B3, then 2 dB softer per octave."""
    return 0.12 * 10 ** (-2 * max(0, midi - 59) / 12 / 20)


def smooth(z, seconds):
    k = np.hanning(int(seconds * RATE) | 1)
    k /= k.sum()
    n = 1 << int(np.ceil(np.log2(len(z) + len(k))))
    kf, c = np.fft.fft(k, n), len(k) // 2

    def run(v):
        return np.fft.ifft(np.fft.fft(v, n) * kf)[c:c + len(z)]
    return run(z) / run(np.ones(len(z))).real


def resample(x, positions):
    up = 8
    fine = np.fft.irfft(np.fft.rfft(x), len(x) * up) * up
    return np.interp(positions * up, np.arange(len(fine)), fine)


def hold_pitch(x, f0, window):
    """Bend time so that the note stays exactly at f0."""
    t = np.arange(len(x)) / RATE
    num = den = 0
    for h in range(1, 11):
        z = smooth(x * np.exp(-2j * np.pi * h * f0 * t), window)
        drift = np.gradient(np.unwrap(np.angle(z))) * RATE / 2 / np.pi / h
        weight = smooth(abs(z) ** 2, window).real * h
        num, den = num + weight * drift, den + weight
    ideal = np.cumsum(1 + num / den / f0) / RATE
    ideal -= ideal[0]
    n = int(ideal[-1] * RATE)
    return resample(x, np.interp(np.arange(n) / RATE, ideal, np.arange(len(x))))


def straighten(x, midi):
    f0 = hertz(midi)
    start, length = (1.0, 2.0) if midi >= 57 else (0.65, 2.4)   # high notes settle later
    x = x[int((start - 0.15) * RATE):int(3.1 * RATE)]
    for window in (0.08, 0.06, 0.05):
        x = hold_pitch(x, f0, max(window, 2.2 / f0))
    t = np.arange(len(x)) / RATE
    breath, tone = x.copy(), np.zeros(len(x))
    for h in range(1, int(min(300, 14000 / f0)) + 1):
        wave = np.exp(2j * np.pi * h * f0 * t)
        z = smooth(x * wave.conj(), max(0.05, 2.2 / f0))
        breath -= 2 * (z * wave).real
        loud = smooth(abs(z), 0.7).real
        phase = smooth(z / np.maximum(abs(z), 1e-12), 0.7)
        tone += 2 * (loud * phase / np.maximum(abs(phase), 1e-9) * wave).real
    y = (tone + breath)[int(0.15 * RATE):]
    return (y / np.sqrt(smooth(y ** 2, 0.3).real) * level(midi))[:int(length * RATE)]


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    font = dict(re.findall(r'"([A-G]b?\d)":\s*"data:audio/mp3;base64,([^"]+)"', Path(sys.argv[1]).read_text()))
    OUT.mkdir(exist_ok=True)
    for midi in map(int, sys.argv[2:] or range(FIRST, LAST + 1)):
        source = min(midi, TOP_SOURCE)
        y = straighten(decode(base64.b64decode(font[NAMES[source % 12] + str(source // 12 - 1)])), source)
        if midi > source:
            ratio = 2 ** ((midi - source) / 12)
            spectrum = np.fft.rfft(y)
            spectrum[np.fft.rfftfreq(len(y), 1 / RATE) > 20000 / ratio] = 0
            y = np.fft.irfft(spectrum, len(y))
            y = resample(y, np.arange(0, len(y) - 1, ratio)) * level(midi) / level(source)
        save(midi, y)
        print(midi, f"{len(y) / RATE:.2f}s")


if __name__ == "__main__":
    main()

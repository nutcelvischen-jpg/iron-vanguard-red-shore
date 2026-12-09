"""
Standalone 16-bit Stereo WAV OST Exporter for IRON VANGUARD: RED SHORE.
Reads composition scores directly from src/music_tracks.js (single source of truth)
and renders 44.1 kHz 16-bit PCM stereo WAV files into assets/music/.
Uses Python stdlib + Node (for reading ES module score) only.
"""

import json
import math
import os
import random
import struct
import subprocess
import time
import wave

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(ROOT, "assets", "music")
SR = 44100
TWO_PI = 2.0 * math.pi


def load_tracks_from_js():
    cmd = [
        "node",
        "-e",
        "import('./src/music_tracks.js').then(m => console.log(JSON.stringify(m.TRACKS)))",
    ]
    proc = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, check=True)
    return json.loads(proc.stdout)


def midi_to_hz(m):
    return 440.0 * (2.0 ** ((m - 69) / 12.0))


def hold_steps(arr, step, total):
    count = 1
    for i in range(1, total):
        if arr[(step + i) % total] == -1:
            count += 1
        else:
            break
    return count


def add_fm_lead(L, R, start_i, dur_s, freq, gain=0.22):
    n = min(len(L) - start_i, int(dur_s * SR))
    if n <= 1:
        return
    sin = math.sin
    inv_sr = 1.0 / SR
    attack = max(1, int(0.012 * SR))
    decay_t = min(dur_s, 0.24)
    mod_phase = 0.0
    car_phase = 0.0
    mod_inc = TWO_PI * (freq * 2.0) * inv_sr
    car_base = TWO_PI * freq * inv_sr
    lg = gain * 0.92
    rg = gain * 0.92
    for k in range(n):
        t = k * inv_sr
        # Decaying FM modulation index (brassy attack -> warm sustain)
        mod_idx = 2.6 * math.exp(-t / max(0.04, decay_t * 0.45)) + 0.45
        mod_phase += mod_inc
        mod_val = sin(mod_phase) * mod_idx
        car_phase += car_base
        # Approximate FM by phase-modulating the triangle/sine carrier
        s = sin(car_phase + mod_val)
        # Mild 16-bit warmth harmonic
        s = 0.85 * s + 0.15 * sin(2.0 * car_phase)
        if k < attack:
            env = k / attack
        else:
            env = math.exp(-(k - attack) / max(1, n - attack) * 2.0)
        v = s * env
        idx = start_i + k
        L[idx] += v * lg
        R[idx] += v * rg


def add_harmony(L, R, start_i, dur_s, freq, gain=0.11):
    n = min(len(L) - start_i, int(dur_s * SR))
    if n <= 1:
        return
    sin = math.sin
    inv_sr = 1.0 / SR
    attack = max(1, int(0.015 * SR))
    # Pan slightly left (-0.24)
    lg = gain * 0.85
    rg = gain * 0.55
    for k in range(n):
        t = k * inv_sr
        p = (freq * t) % 1.0
        # Softened sawtooth (fundamental + 2nd + 3rd harmonic)
        s = 0.65 * sin(TWO_PI * p) + 0.25 * sin(2.0 * TWO_PI * p) + 0.10 * sin(3.0 * TWO_PI * p)
        env = (k / attack) if k < attack else math.exp(-(k - attack) / max(1, n - attack) * 2.2)
        v = s * env
        idx = start_i + k
        L[idx] += v * lg
        R[idx] += v * rg


def add_arp(L, R, start_i, dur_s, freq, gain=0.07):
    n = min(len(L) - start_i, int(min(dur_s * 0.85, 0.11) * SR))
    if n <= 1:
        return
    inv_sr = 1.0 / SR
    # Pan slightly right (+0.26)
    lg = gain * 0.52
    rg = gain * 0.86
    for k in range(n):
        t = k * inv_sr
        p = (freq * t) % 1.0
        s = 1.0 if p < 0.5 else -1.0
        env = 1.0 - (k / n)
        v = s * env * env
        idx = start_i + k
        L[idx] += v * lg
        R[idx] += v * rg


def add_bass(L, R, start_i, dur_s, freq, gain=0.26):
    n = min(len(L) - start_i, int(dur_s * SR))
    if n <= 1:
        return
    sin = math.sin
    inv_sr = 1.0 / SR
    attack = max(1, int(0.008 * SR))
    for k in range(n):
        t = k * inv_sr
        p = (freq * t) % 1.0
        tri = 1.0 - 4.0 * abs(round(p - 0.25) - (p - 0.25))
        # Punchy filtered saw harmonic decay
        bright = math.exp(-t * 14.0)
        s = 0.68 * tri + 0.32 * bright * (2.0 * p - 1.0)
        env = (k / attack) if k < attack else math.exp(-(k - attack) / max(1, n - attack) * 1.9)
        v = s * env * gain
        idx = start_i + k
        L[idx] += v
        R[idx] += v


def add_drum(L, R, start_i, kind, accent, rng):
    sin = math.sin
    inv_sr = 1.0 / SR
    if kind == "kick":
        n = min(len(L) - start_i, int(0.14 * SR))
        amp = 0.42 if accent >= 2 else 0.34
        phase = 0.0
        for k in range(n):
            t = k * inv_sr
            f = 38.0 + (150.0 - 38.0) * math.exp(-t * 28.0)
            phase += TWO_PI * f * inv_sr
            env = math.exp(-t * 26.0)
            v = sin(phase) * env * amp
            idx = start_i + k
            L[idx] += v
            R[idx] += v
        if accent == 3:
            add_drum(L, R, start_i, "crash", 1, rng)
    elif kind == "snare":
        n = min(len(L) - start_i, int(0.13 * SR))
        amp = 0.22 if accent >= 2 else 0.13
        phase = 0.0
        prev = 0.0
        for k in range(n):
            t = k * inv_sr
            f = 85.0 + 105.0 * math.exp(-t * 45.0)
            phase += TWO_PI * f * inv_sr
            tone = sin(phase) * 0.55
            raw = rng.uniform(-1.0, 1.0)
            # Mild high-pass/band-pass feel
            noise = (raw - 0.5 * prev) * 0.65
            prev = raw
            env = math.exp(-t * 28.0)
            v = (tone + noise) * env * amp
            idx = start_i + k
            L[idx] += v
            R[idx] += v
    elif kind == "hat":
        n = min(len(L) - start_i, int(0.042 * SR))
        prev = 0.0
        for k in range(n):
            t = k * inv_sr
            raw = rng.uniform(-1.0, 1.0)
            hp = raw - prev
            prev = raw
            env = math.exp(-t * 85.0)
            v = hp * env * 0.06
            idx = start_i + k
            L[idx] += v * 0.85
            R[idx] += v * 1.15
    elif kind == "tom":
        n = min(len(L) - start_i, int(0.12 * SR))
        phase = 0.0
        for k in range(n):
            t = k * inv_sr
            f = 92.0 + 128.0 * math.exp(-t * 24.0)
            phase += TWO_PI * f * inv_sr
            env = math.exp(-t * 24.0)
            v = sin(phase) * env * 0.22
            idx = start_i + k
            L[idx] += v
            R[idx] += v
    elif kind == "crash":
        n = min(len(L) - start_i, int(0.46 * SR))
        prev = 0.0
        for k in range(n):
            t = k * inv_sr
            raw = rng.uniform(-1.0, 1.0)
            hp = raw - 0.7 * prev
            prev = raw
            env = math.exp(-t * 7.5)
            v = hp * env * 0.13
            idx = start_i + k
            L[idx] += v
            R[idx] += v


def render_track_wav(track, loops, out_path):
    rng = random.Random(42)
    step_dur = 60.0 / track["bpm"] / 4.0
    total_steps = track["steps"]
    tail_sec = 0.8
    total_dur = total_steps * loops * step_dur + tail_sec
    total_samples = int(total_dur * SR)

    L = [0.0] * total_samples
    R = [0.0] * total_samples

    for lp in range(loops):
        for s in range(total_steps):
            t_sec = (lp * total_steps + s) * step_dur
            si = int(t_sec * SR)

            m_lead = track["lead"][s]
            if m_lead > 0:
                d = hold_steps(track["lead"], s, total_steps) * step_dur * 0.94
                add_fm_lead(L, R, si, d, midi_to_hz(m_lead))

            m_harm = track["harmony"][s]
            if m_harm > 0:
                d = hold_steps(track["harmony"], s, total_steps) * step_dur * 0.9
                add_harmony(L, R, si, d, midi_to_hz(m_harm))

            m_bass = track["bass"][s]
            if m_bass > 0:
                d = hold_steps(track["bass"], s, total_steps) * step_dur * 0.88
                add_bass(L, R, si, d, midi_to_hz(m_bass))

            m_arp = track["arp"][s]
            if m_arp > 0:
                add_arp(L, R, si, step_dur, midi_to_hz(m_arp))

            if track["kick"][s] > 0:
                add_drum(L, R, si, "kick", track["kick"][s], rng)
            if track["snare"][s] > 0:
                add_drum(L, R, si, "snare", track["snare"][s], rng)
            if track["hat"][s] > 0:
                add_drum(L, R, si, "hat", track["hat"][s], rng)
            if track["tom"][s] > 0:
                add_drum(L, R, si, "tom", track["tom"][s], rng)

    # Subtle stereo echo (170ms) + fadeout over last 0.6s + soft limiter
    delay_samps = int(0.17 * SR)
    fade_samps = int(0.6 * SR)
    fade_start = total_samples - fade_samps
    tanh = math.tanh

    pcm = bytearray(total_samples * 4)
    peak = 0.0
    sq_sum = 0.0

    for i in range(total_samples):
        dl = L[i - delay_samps] * 0.16 if i >= delay_samps else 0.0
        dr = R[i - delay_samps] * 0.16 if i >= delay_samps else 0.0
        fl = tanh((L[i] + dr) * 1.15)
        fr = tanh((R[i] + dl) * 1.15)
        if i >= fade_start:
            fade = (total_samples - i) / fade_samps
            fl *= fade
            fr *= fade

        ap = max(abs(fl), abs(fr))
        if ap > peak:
            peak = ap
        sq_sum += fl * fl + fr * fr

        il = max(-32767, min(32767, int(fl * 32000)))
        ir = max(-32767, min(32767, int(fr * 32000)))
        struct.pack_into("<hh", pcm, i * 4, il, ir)

    with wave.open(out_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm)

    rms = math.sqrt(sq_sum / (total_samples * 2))
    return total_samples / SR, peak, rms


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    tracks = load_tracks_from_js()
    exports = [
        ("title", "01_red_shore_overture.wav", 2),
        ("stage", "02_jungle_assault.wav", 2),
        ("boss", "03_iron_citadel_boss.wav", 2),
    ]
    t0 = time.time()
    for tid, fname, loops in exports:
        out_path = os.path.join(OUT_DIR, fname)
        dur, peak, rms = render_track_wav(tracks[tid], loops, out_path)
        size_kb = os.path.getsize(out_path) / 1024
        print(
            f"Exported {fname}: {dur:.2f}s | {SR}Hz 16-bit stereo | "
            f"peak={peak:.3f} rms={rms:.3f} | {size_kb:.0f} KB"
        )
    print(f"Done in {time.time() - t0:.2f}s")


if __name__ == "__main__":
    main()

"""
Standalone 16-bit Stereo WAV OST Exporter.
Reads composition scores from <root>/src/music_tracks.js and renders
44.1 kHz 16-bit PCM stereo WAV files into <root>/assets/music/.
"""

import argparse
import json
import math
import os
import random
import struct
import subprocess
import time
import wave

SR = 44100
TWO_PI = 2.0 * math.pi


def load_tracks_from_js(root_dir):
    cmd = [
        "node",
        "-e",
        "import('./src/music_tracks.js').then(m => console.log(JSON.stringify(m.TRACKS)))",
    ]
    proc = subprocess.run(cmd, cwd=root_dir, capture_output=True, text=True, check=True)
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
    lg = rg = gain * 0.92
    for k in range(n):
        t = k * inv_sr
        mod_idx = 2.6 * math.exp(-t / max(0.04, decay_t * 0.45)) + 0.45
        mod_phase += mod_inc
        car_phase += car_base
        s = 0.85 * sin(car_phase + sin(mod_phase) * mod_idx) + 0.15 * sin(2.0 * car_phase)
        env = (k / attack) if k < attack else math.exp(-(k - attack) / max(1, n - attack) * 2.0)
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
    lg, rg = gain * 0.85, gain * 0.55
    for k in range(n):
        t = k * inv_sr
        p = (freq * t) % 1.0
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
    lg, rg = gain * 0.52, gain * 0.86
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
    inv_sr = 1.0 / SR
    attack = max(1, int(0.008 * SR))
    for k in range(n):
        t = k * inv_sr
        p = (freq * t) % 1.0
        tri = 1.0 - 4.0 * abs(round(p - 0.25) - (p - 0.25))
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
            f = 38.0 + 112.0 * math.exp(-t * 28.0)
            phase += TWO_PI * f * inv_sr
            v = sin(phase) * math.exp(-t * 26.0) * amp
            L[start_i + k] += v
            R[start_i + k] += v
        if accent == 3:
            add_drum(L, R, start_i, "crash", 1, rng)
    elif kind == "snare":
        n = min(len(L) - start_i, int(0.13 * SR))
        amp = 0.22 if accent >= 2 else 0.13
        phase = prev = 0.0
        for k in range(n):
            t = k * inv_sr
            f = 85.0 + 105.0 * math.exp(-t * 45.0)
            phase += TWO_PI * f * inv_sr
            raw = rng.uniform(-1.0, 1.0)
            v = (sin(phase) * 0.55 + (raw - 0.5 * prev) * 0.65) * math.exp(-t * 28.0) * amp
            prev = raw
            L[start_i + k] += v
            R[start_i + k] += v
    elif kind == "hat":
        n = min(len(L) - start_i, int(0.042 * SR))
        prev = 0.0
        for k in range(n):
            t = k * inv_sr
            raw = rng.uniform(-1.0, 1.0)
            v = (raw - prev) * math.exp(-t * 85.0) * 0.06
            prev = raw
            L[start_i + k] += v * 0.85
            R[start_i + k] += v * 1.15
    elif kind == "tom":
        n = min(len(L) - start_i, int(0.12 * SR))
        phase = 0.0
        for k in range(n):
            t = k * inv_sr
            phase += TWO_PI * (92.0 + 128.0 * math.exp(-t * 24.0)) * inv_sr
            v = sin(phase) * math.exp(-t * 24.0) * 0.22
            L[start_i + k] += v
            R[start_i + k] += v
    elif kind == "crash":
        n = min(len(L) - start_i, int(0.46 * SR))
        prev = 0.0
        for k in range(n):
            t = k * inv_sr
            raw = rng.uniform(-1.0, 1.0)
            v = (raw - 0.7 * prev) * math.exp(-t * 7.5) * 0.13
            prev = raw
            L[start_i + k] += v
            R[start_i + k] += v


def render_track_wav(track, loops, out_path):
    rng = random.Random(42)
    step_dur = 60.0 / track["bpm"] / 4.0
    total_steps = track["steps"]
    total_samples = int((total_steps * loops * step_dur + 0.8) * SR)
    L = [0.0] * total_samples
    R = [0.0] * total_samples

    for lp in range(loops):
        for s in range(total_steps):
            si = int((lp * total_steps + s) * step_dur * SR)
            if track["lead"][s] > 0:
                add_fm_lead(L, R, si, hold_steps(track["lead"], s, total_steps) * step_dur * 0.94, midi_to_hz(track["lead"][s]))
            if track["harmony"][s] > 0:
                add_harmony(L, R, si, hold_steps(track["harmony"], s, total_steps) * step_dur * 0.9, midi_to_hz(track["harmony"][s]))
            if track["bass"][s] > 0:
                add_bass(L, R, si, hold_steps(track["bass"], s, total_steps) * step_dur * 0.88, midi_to_hz(track["bass"][s]))
            if track["arp"][s] > 0:
                add_arp(L, R, si, step_dur, midi_to_hz(track["arp"][s]))
            for dk in ("kick", "snare", "hat", "tom"):
                if track[dk][s] > 0:
                    add_drum(L, R, si, dk, track[dk][s], rng)

    delay_samps = int(0.17 * SR)
    fade_samps = int(0.6 * SR)
    fade_start = total_samples - fade_samps
    tanh = math.tanh
    pcm = bytearray(total_samples * 4)
    peak = sq_sum = 0.0

    for i in range(total_samples):
        dl = L[i - delay_samps] * 0.16 if i >= delay_samps else 0.0
        dr = R[i - delay_samps] * 0.16 if i >= delay_samps else 0.0
        fl = tanh((L[i] + dr) * 1.15)
        fr = tanh((R[i] + dl) * 1.15)
        if i >= fade_start:
            fade = (total_samples - i) / fade_samps
            fl *= fade
            fr *= fade
        peak = max(peak, abs(fl), abs(fr))
        sq_sum += fl * fl + fr * fr
        struct.pack_into("<hh", pcm, i * 4, max(-32767, min(32767, int(fl * 32000))), max(-32767, min(32767, int(fr * 32000))))

    with wave.open(out_path, "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm)

    return total_samples / SR, peak, math.sqrt(sq_sum / (total_samples * 2))


def export_project(root_dir, loops):
    out_dir = os.path.join(root_dir, "assets", "music")
    os.makedirs(out_dir, exist_ok=True)
    tracks = load_tracks_from_js(root_dir)
    exports = [
        ("title", "01_red_shore_overture.wav"),
        ("stage", "02_jungle_assault.wav"),
        ("boss", "03_iron_citadel_boss.wav"),
    ]
    t0 = time.time()
    for tid, fname in exports:
        if tid not in tracks:
            continue
        dur, peak, rms = render_track_wav(tracks[tid], loops, os.path.join(out_dir, fname))
        print(f"Exported {fname}: {dur:.2f}s | peak={peak:.3f} rms={rms:.3f}")
    print(f"Done in {time.time() - t0:.2f}s")


def main():
    parser = argparse.ArgumentParser(description="Render src/music_tracks.js scores to 44.1kHz stereo WAV files.")
    parser.add_argument("--root", default=".", help="Project root containing src/music_tracks.js (default: current directory)")
    parser.add_argument("--loops", type=int, default=2, help="Number of loops per exported track (default: 2)")
    args = parser.parse_args()
    export_project(os.path.abspath(args.root), args.loops)


if __name__ == "__main__":
    main()

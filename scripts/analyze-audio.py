"""Verify the supplied noise samples, rather than claim a special focus frequency.
Requires Python, numpy and ffmpeg. Writes a reproducible public spectrum report.
"""
import json
import subprocess
from pathlib import Path
import numpy as np

report = {}
for name in ("pink-noise", "white-noise"):
    pcm = subprocess.run(["ffmpeg", "-v", "error", "-i", f"public/audio/{name}.ogg", "-f", "f32le", "-ac", "1", "-ar", "44100", "-"], capture_output=True, check=True).stdout
    samples = np.frombuffer(pcm, dtype="<f4")
    size = 8192
    segments = np.array([samples[i:i + size] for i in range(0, len(samples) - size, size // 2)])
    psd = np.mean(np.abs(np.fft.rfft(segments * np.hanning(size))) ** 2, axis=0)
    frequencies = np.fft.rfftfreq(size, 1 / 44100)
    # Equal weight per logarithmic band avoids a bias toward the many high bins.
    edges = np.geomspace(80, 8000, 49)
    centers, powers = [], []
    for low, high in zip(edges[:-1], edges[1:]):
        band = psd[(frequencies >= low) & (frequencies < high)]
        centers.append(np.sqrt(low * high))
        powers.append(np.mean(band))
    slope = np.polyfit(np.log2(centers), 10 * np.log10(powers), 1)[0]
    report[name] = {"sampleRateHz": 44100, "durationSeconds": round(len(samples) / 44100, 3), "measuredSlopeDbPerOctave": round(float(slope), 2), "idealSlopeDbPerOctave": -3.01 if name == "pink-noise" else 0, "analysisBandHz": [80, 8000], "method": "Welch-style averaged Hann-window FFT, 8192 samples, 50% overlap; linear fit to 48 logarithmic mean-PSD bands. These are encoded audio samples, not laboratory-calibrated signals."}
Path("public/audio/spectrum.json").write_text(json.dumps(report, indent=2), encoding="utf8")
print(json.dumps({name: data["measuredSlopeDbPerOctave"] for name, data in report.items()}))

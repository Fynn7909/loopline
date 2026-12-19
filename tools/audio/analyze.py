#!/usr/bin/env python3
"""Messwerte je Zeitfenster: Pegel (RMS/Spitze in dBFS), Hauptton (FFT-Spitze), Schwerpunkt. Aufruf: analyze.py datei.wav [fenster_s]"""
import sys, wave, numpy as np
w = wave.open(sys.argv[1]); sr = w.getframerate(); ch = w.getnchannels()
x = np.frombuffer(w.readframes(w.getnframes()), dtype=np.int16).astype(np.float32).reshape(-1, ch) / 32768
win = float(sys.argv[2]) if len(sys.argv) > 2 else 1.0
n = int(win * sr); print(f"{len(x)/sr:.1f} s, {sr} Hz, {ch} Kanäle, Spitze gesamt {20*np.log10(np.abs(x).max()+1e-9):.1f} dBFS")
for i in range(0, len(x) - n + 1, n):
    s = x[i:i+n]; m = s.mean(1); rms = np.sqrt((m**2).mean()) + 1e-9
    sp = np.abs(np.fft.rfft(m * np.hanning(len(m)))); fr = np.fft.rfftfreq(len(m), 1/sr)
    lo = fr > 60; pk = fr[lo][sp[lo].argmax()]; cen = (fr * sp).sum() / (sp.sum() + 1e-9)
    l, r = np.sqrt((s[:,0]**2).mean()), np.sqrt((s[:,-1]**2).mean())
    print(f"{i/sr:5.1f}s  rms {20*np.log10(rms):6.1f}  peak {20*np.log10(np.abs(s).max()+1e-9):6.1f}  Hauptton {pk:7.0f} Hz  Schwerpunkt {cen:6.0f} Hz  L-R {20*np.log10((l+1e-9)/(r+1e-9)):+5.1f} dB")

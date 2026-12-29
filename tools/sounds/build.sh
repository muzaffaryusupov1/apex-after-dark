#!/bin/sh
# Turns the raw recordings in assets/source-sounds into the small files the game loads.
# Needs ffmpeg. Run from the project root: sh tools/sounds/build.sh
set -e
from=assets/source-sounds
to=public/sounds
mkdir -p "$to"

# Tyres: the cleanest second of squeal, without engine rumble. The end is faded over the
# beginning, so the file repeats without a gap. WAV, because MP3 adds silence at the edges.
ffmpeg -v error -y -i "$from/tire-squeal.wav" -filter_complex "
  [0]aformat=channel_layouts=mono,highpass=f=800,highpass=f=800,asplit[a][b];
  [a]atrim=8.5:9.45,asetpts=PTS-STARTPTS[body];
  [b]atrim=8.2:8.5,asetpts=PTS-STARTPTS[lead];
  [body][lead]acrossfade=d=0.299:c1=qsin:c2=qsin,loudnorm=I=-18:TP=-2,aresample=32000" \
  -c:a pcm_s16le "$to/tire-squeal.wav"

ffmpeg -v error -y -ss 0.415 -t 1.7 -i "$from/crash-heavy.wav" -ac 1 -ar 44100 \
  -af "afade=t=out:st=0.7:d=1,alimiter=limit=0.9" -b:a 80k "$to/crash-heavy.mp3"
ffmpeg -v error -y -ss 0.185 -t 0.7 -i "$from/hit-light.wav" -ac 1 -ar 44100 \
  -af "afade=t=out:st=0.25:d=0.45,alimiter=limit=0.9" -b:a 80k "$to/hit-light.mp3"

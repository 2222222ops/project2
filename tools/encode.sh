#!/bin/bash
# 编码：一条正片（带配乐）+ 两段"挨打"的插片
set -e
cd "$(dirname "$0")"
OUT=../assets/puppet
mkdir -p "$OUT"

V="-vf scale=1280:794:flags=lanczos -c:v libopenh264 -b:v 1900k -g 60 -pix_fmt yuv420p"
A="-c:a aac -b:a 128k -ar 44100"

# 正片
ffmpeg -loglevel error -y -framerate 30 -i out/film/f%04d.png -i out/film.wav \
  $V $A -shortest -movflags +faststart "$OUT/film.mp4"
printf "%-12s %s\n" film "$(du -h "$OUT/film.mp4" | cut -f1)"

# 失败插片
ffmpeg -loglevel error -y -framerate 30 -i out/05_hit/f%04d.png -i out/fail1.wav \
  $V $A -shortest -movflags +faststart "$OUT/fail1.mp4"
ffmpeg -loglevel error -y -framerate 30 -i out/08_hit2/f%04d.png -i out/fail2.wav \
  $V $A -shortest -movflags +faststart "$OUT/fail2.mp4"
printf "%-12s %s\n" fail1 "$(du -h "$OUT/fail1.mp4" | cut -f1)"
printf "%-12s %s\n" fail2 "$(du -h "$OUT/fail2.mp4" | cut -f1)"

# 首帧当封面
ffmpeg -loglevel error -y -i "$OUT/film.mp4" -vframes 1 -q:v 4 "$OUT/poster.jpg" || true
echo "总大小: $(du -sh "$OUT" | cut -f1)"

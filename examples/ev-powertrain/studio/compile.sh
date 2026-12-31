#!/bin/bash
set -euo pipefail
for p in studio body chassis inverter; do convert "$p.png" -resize '941x1672!' -depth 8 "rgb:$p.rgb"; done
g++ -O3 -march=native -ffast-math -std=c++17 film.cpp -o film

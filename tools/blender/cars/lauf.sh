#!/bin/sh
# Führt ein Bau-Skript mit allen Python-Paketen aus: sh lauf.sh sport.py [argumente]
cd "$(dirname "$0")" && exec uv run -q --no-project --python 3.12 --with numpy,scipy,scikit-image,trimesh,embreex,meshoptimizer,rtree python "$@"

#!/usr/bin/env bash
# Rebuild the Quest-weight GLBs in public/assets/models from the originals in models-src/
# (meshopt simplify + 512px textures + meshopt compression). Needs: (cd tools && npm i @gltf-transform/cli@4)
set -e
cd "$(dirname "$0")/.."
G="npx --prefix tools gltf-transform"
simp() { f=$1; r=$2
  $G simplify models-src/$f.glb /tmp/$f.s.glb --ratio $r --error 0.02
  $G resize /tmp/$f.s.glb /tmp/$f.r.glb --width 512 --height 512 || cp /tmp/$f.s.glb /tmp/$f.r.glb
  $G meshopt /tmp/$f.r.glb public/assets/models/$f.glb; }
simp potted_plant_02 0.12; simp flood_lights 0.04; simp bar_chair_round_01 0.3; simp modern_coffee_table_02 0.3
simp hanging_industrial_lamp 0.35; simp modern_arm_chair_01 0.4; simp coffee_table_round_01 0.6; simp Ottoman_01 0.6

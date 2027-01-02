#!/bin/sh
# Makes the faces in public/faces again. Needs git, npm and Python 3.13; Blender comes as the bpy package. About 1 GB in $PEOPLE_WORK.
set -e
export PEOPLE_WORK="${PEOPLE_WORK:-$HOME/people-work}"; here=$(cd "$(dirname "$0")" && pwd); mkdir -p "$PEOPLE_WORK/npm/ara"; cd "$PEOPLE_WORK"
[ -d mh ] || git clone --depth 1 https://github.com/makehumancommunity/makehuman mh
[ -d npm/ara/package ] || (cd npm/ara && npm pack ara3d-data@1.4.0 && tar xzf ara3d-data-1.4.0.tgz)
[ -d v ] || (python3.13 -m venv v && v/bin/pip install bpy==5.2.6 numpy pillow scipy)
for p in ${1:-base joy divakaran kanal biji josemon sajan vasuchettan suresh saraswathi anish varghese dasan sasi kurian meenakshi amma meera shaji unni vasu goona goonb contractor}; do v/bin/python "$here/export.py" "$here/../../public/faces" "$p"; done

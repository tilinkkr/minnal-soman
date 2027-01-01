# Matching a face to its drawing

These scripts line a Blender face up with its drawing. The results are in `../fit`, so `../run.sh` does not need them. They are working notes more than a finished tool: run them from `$PEOPLE_WORK`, with the files of `tools/people` and this folder copied there, after `../run.sh` has fetched the base human.

- Two Python environments: `v` (bpy, from `run.sh`) and `mp` (`pip install mediapipe pillow numpy`), with `face_landmarker.task` and `selfie_multiclass_256x256.tflite` from MediaPipe beside them. `sk.py` says where each face is on the four drawings; the drawings are not in the repository.
- `lm.py` finds 478 face points and the hair outline on each drawing. `corr.py`, `corr2.py`, `corr3.py` find the same points on the base human.
- `loop.py` fits the camera and the face shape, renders, measures again and repeats.
- `proj.py` carries brows, moustache, stubble and shading from the drawing onto the skin; `hairfit.py` fits the hair; `colour.py` corrects skin and hair colour.
- `skr.py` renders the finished person from the drawing's own angle. `final.py` prints the distance between drawing and render as a percentage of the face's height.

Look at the picture as well as the number: pale eyebrows confuse the point finder (Saraswathi).

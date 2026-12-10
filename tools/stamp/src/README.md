# ADS Render Stamp — source

- `index.html` + `assets.js`: the app (also published as the claude.ai artifact "ADS Render Stamp").
- Build the offline PC file and the installed-app page (needs node_modules from
  `npm i @fontsource/montserrat@5.1.0 pdf-lib@1.17.1 jszip@3.10.1 @techstark/opencv-js@4.10.0-release.1` in `libs/`):
  - `python3 build_offline.py "ADS Render Stamp.html"` → single offline file (fonts, PDF, ZIP and OpenCV inside)
  - `python3 build_offline.py ../index.html pwa` → installed app page; copy `opencv.js` beside it; bump VERSION in `../sw.js`
- `make_frame.py`, `make_watermark*.py`: the approved frame and glass logo (the app's glass logo is drawn at 200% strength; the slider scales it).
- Update log: `CHANGELOG.md` and the UPDATES list near the top of the script in `index.html` (keep both in step).

# Whose sounds these are

`data/alarms.json` holds the recorded warnings of the flight deck: "whoop whoop, pull up", "terrain", "sink rate", "don't sink", "too low, gear / flaps / terrain", "glideslope", "bank angle", "minimums", the height calls and the overspeed clacker.

They come from the `Sounds/mk-viii` folder and `Sounds/overspeed.wav` of FlightGear, the free flight simulator (https://www.flightgear.org), copyright 1999-2017 Curtis L. Olson and the FlightGear team. They are free to use, change and pass on under the GNU General Public License, version 2 or later. The licence text is in `docs/GPL-2.txt`. The only change made here is the packing: 11025 Hz, 8-bit mu-law, one file. `tools/alarms.py` does it and can be run again from the original files, which are in the Debian and Ubuntu package `flightgear-data-base`.

"Windshear" is not part of that set. It was made with SVOX Pico, whose licence is Apache 2.0.

All other horns, bells and chimes are computed by `src/fx/alarm.js` while the game runs.

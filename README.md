# Aldermere kart race

A medieval kart racer for up to eight players, in the browser. Drive with the arrows or WASD, slide with Space, use items with Shift or E. Game controllers work too, in the race and in the menus. Every key and button can be changed under *Controls*. Choose *Race online*, start a room and send its link.

Plain ES modules with no build step: serve this folder with any static web server. Players connect directly to each other with PeerJS.

There are seven courses: Aldermere, Ironhold Castle, Stiltwater Docks, Frostfell, Witchwood, Palm Bazaar and Rainbow road. Their shapes, jumps, boosts and crates are plain data in `js/maps.js`; the scenery is in `js/worlds.js` and `js/town.js`, and the light and weather in `js/sky.js`.

Racing earns coins, which buy gear in the workshop. Coins, gear and button choices are kept in the browser (local storage). Gear and its numbers are in `js/build.js`.

## Credits

- 16-bit music, all CC0, cut to loop:
  - Overdrive, Heavy metal and Final stage: "Super Action Chiptunes" stage 9, "Heavy Metal Chiptunes" stage F and "Retro Sports" final stage by Juhani Junkala (SubspaceAudio), from [12 Music Loops](https://opengameart.org/content/12-music-loops)
  - Lightning: "Level 3" by Juhani Junkala, from [5 Chiptunes (Action)](https://opengameart.org/content/5-chiptunes-action)
  - Dizzy racing: [Dizzy Racing](https://opengameart.org/content/dizzy-racing) by Zane Little Music
- Building kit: Quaternius, Medieval Village MegaKit (CC0)
- three.js and PeerJS (MIT)
- Fonts: Jacquard 24, Pixelify Sans and Jersey 10 (SIL Open Font License)

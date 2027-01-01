# Aldermere kart race

A medieval kart racer for up to eight players, in the browser. Drive with the arrows or WASD, slide with Space, use items with Shift or E. Game controllers work too, in the race and in the menus. Every key and button can be changed under *Controls*. Choose *Race online*, start a room and send its link.

Plain ES modules with no build step: serve this folder with any static web server. Players connect directly to each other with PeerJS.

Racing earns coins, which buy gear in the workshop. Coins, gear and button choices are kept in the browser (local storage). Gear and its numbers are in `js/build.js`.

## Credits

- Building kit: Quaternius, Medieval Village MegaKit (CC0)
- three.js and PeerJS (MIT)
- Fonts: Jacquard 24, Pixelify Sans and Jersey 10 (SIL Open Font License)

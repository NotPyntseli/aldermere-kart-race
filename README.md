# Aldermere kart race

A medieval kart racer for up to eight players, in the browser. Drive with the arrows or WASD, slide with Space, fire your weapon with F or the mouse, use items with Shift or E. Game controllers work too, in the race and in the menus. Choose *Race online*, start a room and send its link.

Plain ES modules with no build step: serve this folder with any static web server. Players connect directly to each other with PeerJS.

Racing earns coins and experience. Coins buy weapons and gear in the workshop, and each level gives a point for the skill tree. Progress is kept in the browser (local storage). Gear, skills and their numbers are all in `js/build.js`.

## Credits

- Building kit: Quaternius, Medieval Village MegaKit (CC0)
- three.js and PeerJS (MIT)
- Fonts: Jacquard 24, Pixelify Sans and Jersey 10 (SIL Open Font License)

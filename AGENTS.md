# Bridge Squad agent notes

For any game-development task, load the `router` skill first and follow the skill it points to.

The relevant skills from `gamedev-skills/awesome-gamedev-agent-skills` are vendored under
`.agents/skills/` with their Apache-2.0 license and notice. This project was built with
`router`, `game-loop`, `threejs-scene-setup`, `threejs-materials-lighting`,
`web-game-playtest`, `game-feel`, `input-systems`, `game-ui-ux`, and `audio-design`.

## Project facts

- Static web game: `index.html`, `src/style.css`, and `src/main.js`.
- three.js is pinned to 0.187.0 and vendored under `vendor/`; there is no build step
  and no CDN dependency.
- Keep the game playable from GitHub Pages and from a plain static server.
- Test with `?autotest=1` for the bot-driven smoke run and inspect screenshots at phone
  and desktop sizes before claiming a visual change works.

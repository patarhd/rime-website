/* Every module in Rime's menu, with the settings it has in the client.
   Used by the home page (names and sentences) and by the menu you can try (everything).

   One module: id (also its picture's name), name, group, on (if it starts switched on), say (one sentence),
   tip (what to do with it on the page), do (a button beside the tip: label, action, and 1 to hold it),
   keys (its key rows in the menu) and set (its settings, top to bottom).

   One setting:
     sl  slider    key, label, from, to, starts at, how it reads ('%', whole, or one decimal)
     sw  switches  [key, label, starts on] ...
     look          a HUD module's own background: its switch's name, starts on, and the least its opacity goes down to
     ch  choice    key, label, names, starts at, how many to a row
     go  button    action, label, 1 if it is the main one
     two buttons   action, label, 1 if main, action, label, 1 if main
     in / no       a line of text: the bright one, the quiet one
     tabs          key, names, a list of settings for each

   The shader has two more: ways, the names of its switch at the top (off, its own, a Java pack), and java, what
   stands under it with the last of them. pic is the name of its picture where that is not its id.
     col, px       the outline's colours, the crosshair's paint grid */

/* The newest Rime, for the menu and the launcher to try. Raise it after a release. */
window.RIME_VERSION = '0.2.73';

window.RIME_MODULES = [
  { id: 'fps', name: 'FPS', group: 'HUD', on: 1, say: 'Frames per second, updated once each second.',
    tip: 'This is how fast your own browser is drawing right now.', keys: [['Toggle key', 'Unbound']],
    set: [['look', 'Background', 1, .2], ['sl', 'text', 'Text size', 1, 1.6, 1, '%'], ['sw', [['label', 'Show "FPS" after the number', 1]]], ['no', 'Use Edit HUD to move it.']] },

  { id: 'keystrokes', name: 'Keystrokes', group: 'HUD', on: 1, say: 'Your movement keys and mouse buttons, lit as you press them.',
    tip: 'Press W, A, S and D, or tap the keys themselves.', keys: [['Toggle key', 'Unbound']],
    set: [['look', 'Background', 1, .2], ['sl', 'scale', 'HUD size', .6, 1.6, 1, '%'],
      ['sw', [['mouse', 'Mouse buttons', 1], ['space', 'Space bar', 0], ['shift', 'Shift', 0]]]] },

  { id: 'crosshair', name: 'Crosshair', group: 'Visual', say: 'Shapes and a custom 15 by 15 pixel design.',
    tip: 'Look at the middle of the picture, then try another style.', keys: [['Toggle key', 'Unbound']],
    set: [['ch', 'style', 'Style', ['Cross', 'Circle', 'Dot', 'Custom'], 0, 4], ['sl', 'size', 'Size', 2, 20, 7, 0], ['sl', 'gap', 'Gap', 0, 14, 4, 0],
      ['sl', 'thick', 'Thickness', 1, 5, 2, 1], ['go', 'pixels', 'Pixel editor'], ['px']] },

  { id: 'clock', name: 'Clock', group: 'HUD', say: 'Local time, 12/24-hour display, seconds, and date.',
    tip: 'Your own time. Add seconds or the date in its settings.', keys: [['Toggle key', 'Unbound']],
    set: [['look', 'Background', 1, .2], ['sw', [['seconds', 'Show seconds', 0], ['h24', '24-hour time', 1], ['date', 'Show date', 0]]]] },

  { id: 'armor_hud', name: 'Armor HUD', group: 'HUD', say: 'Equipped armor, held items, and remaining durability.',
    tip: 'What you wear and hold, with a bar for how much is left.', keys: [['Toggle key', 'Unbound']],
    set: [['in', 'Uses live data from your current world or server.'], ['no', 'Use Edit HUD to move and snap it.']] },

  { id: 'coordinates', name: 'Coordinates', group: 'HUD', say: 'Your player position in the active world.',
    tip: 'Hold W to walk and watch the numbers change.', do: ['Walk', 'walk', 1], keys: [['Toggle key', 'Unbound']],
    set: [['look', 'Background', 1, .2], ['in', 'Uses live data from your current world or server.'], ['no', 'Use Edit HUD to move and snap it.']] },

  { id: 'zoom', name: 'Zoom', group: 'Visual', say: 'Adjust the game camera field of view.',
    tip: 'Hold C to look closer.', do: ['Hold to zoom', 'zoom', 1], keys: [['Toggle key', 'Unbound']],
    set: [['sl', 'fov', 'Field of view when zoomed', 10, 60, 30, 0], ['sl', 'time', 'Seconds to zoom in and out', .1, 1.5, .5, 1], ['key', 'Hold to zoom', 'C'],
      ['no', 'Release the key to restore your normal camera. A longer time makes a slower, calmer zoom.']] },

  { id: 'toggle_sprint', name: 'Toggle Sprint', group: 'Utility', say: 'Sprint automatically while moving forward. Respects game movement rules.',
    tip: 'Hold W: you run straight away, with no second key.', do: ['Walk', 'walk', 1], keys: [['Toggle key', 'Unbound']],
    set: [['in', 'Sprints for you as soon as you walk forward.'],
      ['no', "Rime holds the game's sprint key while you go forward, so even quick taps of W sprint. It lets go when you stop or sneak."]] },

  { id: 'potion_effects', name: 'Potion Effects', group: 'HUD', say: 'Active effects and their remaining durations.',
    tip: 'Two effects, counting down.', keys: [['Toggle key', 'Unbound']],
    set: [['look', 'Background', 1, .2], ['in', 'Uses live data from your current world or server.'], ['no', 'Use Edit HUD to move and snap it.']] },

  { id: 'cps', name: 'CPS', group: 'HUD', say: 'Separate left and right click counters.',
    tip: 'Click in the picture as fast as you can.', keys: [['Toggle key', 'Unbound']],
    set: [['look', 'Background', 1, .2], ['no', 'Use Edit HUD to move it.']] },

  { id: 'memory', name: 'Memory', group: 'HUD', say: 'Current host process working-set memory.',
    tip: 'How much memory Minecraft uses. Here it is only an example number.', keys: [['Toggle key', 'Unbound']],
    set: [['look', 'Background', 1, .2], ['no', 'Use Edit HUD to move it.']] },

  { id: 'stopwatch', name: 'Stopwatch', group: 'HUD', say: 'A session stopwatch with start, pause, and reset.',
    tip: 'Start it here or in its settings.', do: ['Start or pause', 'watch'], keys: [['Toggle key', 'Unbound']],
    set: [['look', 'Background', 1, .2], ['two', 'watch', 'Start / Pause', 1, 'watch0', 'Reset', 0], ['sw', [['running', 'Allow reset while running', 0]]]] },

  { id: 'frame_generation', name: 'Frame Generation', group: 'Visual', say: 'Shows a generated frame between every two real ones.',
    tip: "Smoother motion. A web page can't show this one, so you'll see it in the game.", keys: [['Toggle key', 'Unbound']],
    set: [['sw', [['auto', 'Only below my refresh rate', 0]]], ['in', 'Starts when you launch Minecraft from Rime.'],
      ['no', 'Rime builds each extra frame itself from the two frames around it. The real frame is shown about half a frame later than without it.']] },

  { id: 'builderz', name: 'builderZ', group: 'Utility', say: 'A saved build shown as see-through blocks, to build it block by block.',
    tip: 'A house that is not there yet, and a list of the blocks it needs.', keys: [['Panel key', 'Unbound']],
    set: [['two', 'none', 'Change build', 0, 'none', 'Move and turn it', 1], ['two', 'ghost', 'Hide / Show', 0, 'none', 'Open builds folder', 0], ['in', 'Starter build 1: 498 blocks.'],
      ['no', 'Import builds: drop .mcstructure, .schematic, .schem or .litematic files into the builds folder, then Change build.'],
      ['sl', 'solid', 'How solid', .1, 1, .85, '%'], ['sw', [['lines', 'Block lines', 1]]]] },

  { id: 'minimap', name: 'Minimap', group: 'HUD', say: 'The land around you from above, with your own waypoints.',
    tip: 'Walk with W, A, S and D and the land moves with you.', do: ['Walk', 'walk', 1], keys: [['Toggle key', 'Unbound']],
    set: [['tabs', 'tab', ['Map', 'Look', 'Marks'], [
      [['ch', 'reach', 'Reach', ['Near', 'Normal', 'Far', 'Farthest'], 1, 4], ['sl', 'size', 'Size', 90, 260, 150, 0],
        ['sw', [['turn', 'Turn with me', 0], ['coords', 'Coordinates', 1], ['biome', 'Biome', 1]]]],
      [['ch', 'style', 'Style', ['Rime', 'Classic'], 0, 2], ['ch', 'detail', 'Detail', ['Plain', 'Shaded', 'Rich'], 1, 3], ['ch', 'frame', 'Frame', ['Plain', 'Accent', 'Bold'], 0, 3],
        ['sw', [['round', 'Round', 1], ['letters', 'N E S W', 0], ['chunks', 'Chunk lines', 0]]]],
      [['sw', [['mobs', 'Mobs', 0], ['players', 'Players', 0], ['marks', 'Waypoints', 1]]], ['no', 'Red: mobs that attack. Green: other mobs. White: players. Many servers forbid this kind of radar, so check their rules.']]]]] },

  { id: 'waypoints', name: 'Waypoints', group: 'Utility', say: 'Your own marks in each world and server, shown in the world with how far they are.',
    tip: 'Home is across the lake. Walk and the distance changes.', do: ['Walk', 'walk', 1], keys: [['Add waypoint key', 'Unbound'], ['List key', 'Unbound']],
    set: [['go', 'none', 'Open my waypoints', 1], ['go', 'none', 'Add one where I stand'], ['ch', 'size', 'Marks in the world', ['Small', 'Normal', 'Large'], 1, 3],
      ['ch', 'range', 'Show within', ['Any', '250m', '1km', '5km'], 0, 4],
      ['sw', [['world', 'Show in the world', 1], ['names', 'Names', 1], ['dist', 'Distance', 1], ['shrink', 'Smaller when far', 1], ['beams', 'Beams', 1], ['death', 'Mark where I die', 1], ['chat', 'Add from chat', 1]]]] },

  { id: 'kill_effects', name: 'Kill Effects', group: 'Visual', say: 'Lightning, fireworks and more where someone dies. Only you see them.',
    tip: 'Press Preview, then pick another effect.', do: ['Preview', 'kill'], keys: [['Toggle key', 'Unbound']],
    set: [['ch', 'effect', 'Effect', ['Lightning', 'Explosion', 'Totem', 'Fireworks', 'Flames', 'Hearts', 'Squid rocket', 'Ender', 'Random'], 3, 3], ['go', 'kill', 'Preview', 1],
      ['ch', 'who', 'Show for', ['My kills', 'Any death'], 0, 2], ['sw', [['mobs', 'Mobs too', 0], ['sounds', 'Sounds', 1]]], ['sl', 'volume', 'Volume', 0, 1, 1, '%'],
      ['no', 'Only you see and hear these: nothing is sent to the server. This page plays them without sound.']] },

  { id: 'hit_effects', name: 'Hit Effects', group: 'Visual', say: 'Particles where your hits land, and trails behind what you throw or shoot.',
    tip: 'Click anywhere in the picture.', do: ['Preview', 'hit'], keys: [['Toggle key', 'Unbound']],
    set: [['sw', [['burst', 'On hit', 1]]], ['ch', 'style', '', ['Crits', 'Flames', 'Hearts', 'Sparkle', 'Totem', 'Ender'], 0, 3],
      ['sw', [['trail', 'Trails', 1]]], ['ch', 'kind', '', ['Flame', 'Sparkle', 'Ender', 'Smoke', 'Hearts', 'Totem'], 0, 3], ['go', 'hit', 'Preview', 1],
      ['no', 'Only you see these: nothing is sent to the server.']] },

  { id: 'combo', name: 'Combo', group: 'HUD', say: 'Your hits in a row, and how far the last one reached.',
    tip: 'Click in the picture. It ends when you are hit, or after three seconds.', do: ['Take a hit', 'hurt'], keys: [['Toggle key', 'Unbound']],
    set: [['look', 'Background', 1, .2], ['sw', [['reach', 'Show reach', 1]]], ['no', 'Counts your hits in a row. It ends when you are hit, or after three seconds without one.']] },

  { id: 'tab_list', name: 'Tab List', group: 'HUD', say: 'Hold a key to see who is in the world or on the server, with their faces.',
    tip: 'In the game you hold Tab.', do: ['Hold to show', 'tab', 1], keys: [['List key', 'Tab']],
    set: [['look', 'Background', 1, .55], ['sl', 'size', 'Size', .6, 1.4, .85, '%'], ['sw', [['toggle', 'Press to toggle', 0]]],
      ['no', 'The list shows at the top of the screen, with each player\'s face, their names in order, and on a server how long it takes to answer.']] },

  { id: 'hurt_cam', name: 'Hurt Cam', group: 'Visual', say: 'Keeps your view level when you take damage.',
    tip: 'Take a hit with it on, then switch it off and take another.', do: ['Take a hit', 'hurt'], keys: [['Toggle key', 'Unbound']],
    set: [['in', 'Your view no longer tilts when you take damage.'], ['no', 'Your hearts still drop, and the sound still plays.']] },

  { id: 'session_stats', name: 'Session Stats', group: 'HUD', say: 'Your kills, deaths, hits and time played this session.',
    tip: 'Your clicks count as hits here.', keys: [['Toggle key', 'Unbound']],
    set: [['look', 'Background', 1, .2], ['in', 'Kills and hits are your own: something you struck that then died.'], ['no', 'Use Edit HUD to move it.']] },

  { id: 'death_recap', name: 'Death Recap', group: 'HUD', say: 'When you die: where it was, and the blows that did it.',
    tip: 'It shows for ten seconds after you die.', do: ['Show one', 'death'], keys: [['Toggle key', 'Unbound']],
    set: [['look', 'Background', 1, .7], ['in', 'For ten seconds after you die: where it was, and the blows before it.'],
      ['no', 'The blows are read from how your health drops, so it cannot say who struck them.']] },

  { id: 'fps_graph', name: 'Performance Graph', group: 'HUD', say: 'Frame times as a graph, with average and 1% low FPS.',
    tip: 'Your own browser again: a flat line is smooth.', keys: [['Toggle key', 'Unbound']],
    set: [['look', 'Background', 1, .2], ['in', 'The time each frame takes, as a line: a flat line is smooth, spikes are stutters.'], ['no', '1% low is the frame rate of the slowest frames in a hundred.']] },

  { id: 'shader', name: 'Shader', group: 'Visual', say: "Rime's own shader, for Fancy and Simple graphics: warm light, clear water, soft clouds and a starry sky.",
    tip: 'The same spot, with and without it. Try the night too.', do: ['Day or night', 'time'], keys: [['Toggle key', 'Unbound']],
    pic: 'shader-2', ways: ['Off', 'Built-in', 'Java pack'],
    set: [['tabs', 'tab', ['Main', 'Sky', 'Lighting', 'Water', 'Dimensions'], [
      [['sl', 'strength', 'Strength', .2, 1, 1, '%'], ['ch', 'quality', 'Quality', ['Low', 'Medium', 'High', 'Ultra'], 2, 4], ['in', 'High is how Rime is meant to look.'],
        ['no', 'More frames: switch off clouds first, then water.'], ['go', 'shader0', 'Reset all'],
        ['in', 'On this page, the picture follows Strength, Clarity, Contrast, Colour and Night brightness. The rest needs the game.']],
      [['sw', [['clouds', 'Clouds', 1]]], ['sl', 'cover', 'Cloud cover', 0, 2, 1, '%'], ['sl', 'speed', 'Cloud speed', 0, 3, 1, '%'],
        ['sw', [['sky', 'Night sky', 1]]], ['sl', 'stars', 'Star brightness', 0, 2, 1, '%'], ['ch', 'aurora', 'Northern lights', ['Off', 'Cold places', 'Every night'], 1, 3],
        ['sw', [['fog', 'Fog', 0]]], ['sl', 'fogAmount', 'Fog amount', 0, 2, 1, '%'], ['sl', 'clarity', 'Clarity', 0, 2, 1, '%'],
        ['no', "Fog is thin by day, thick and warm when the sun is low, and blue by night. Clarity takes off the game's own haze."]],
      [['sl', 'contrast', 'Contrast', 0, 2, 1, '%'], ['sl', 'colour', 'Colour', 0, 2, 1, '%'], ['sl', 'night', 'Night brightness', .5, 2, 1, '%'],
        ['sw', [['sun', 'Sun shadows', 1], ['soft', 'Soft shadows', 1], ['glow', 'Glow', 1], ['ores', 'Ores & lamps', 1], ['eye', 'Eye adjustment', 1], ['rays', 'Sun rays', 1]]],
        ['sl', 'rayAmount', 'Ray strength', 0, 2, 1, '%'], ['no', 'Sun rays show only under water.']],
      [['sw', [['water', 'Water', 1], ['wet', 'Wet ground in rain', 1], ['sway', 'Plant sway', 1]]]],
      [['sw', [['nether', 'The Nether', 1], ['end', 'The End', 1]]], ['no', "Rime's own look in each of them. Off leaves Minecraft's picture there as it is."]]]]],
    java: [['in', 'No packs yet.'], ['no', 'Import the .zip file of a shader pack, or put it into the packs folder. It shows up here a moment later.'], ['go', 'pack0', 'Import', 1],
      ['two', 'pack0', 'Open folder', 0, 'pack0', 'Refresh', 0], ['in', 'Java packs run in the game, so there is none to pick on this page.']] },

  { id: 'chat_position', name: 'Chat', group: 'HUD', say: "Rime's own chat in place of Minecraft's: clean, smooth, and where you put it.",
    tip: 'Write a line. It only shows here.', do: ['', 'say'], keys: [],
    set: [['look', 'Shade behind each line', 0, .55], ['ch', 'size', 'Text size', ['Smaller', 'As Minecraft', 'Larger', 'Largest'], 1, 2], ['sl', 'stay', 'Seconds a line stays', 3, 30, 10, 0],
      ['sw', [['own', "Rime's own chat box", 1]]], ['key', 'Open chat key', 'T'],
      ['in', 'Use Edit HUD to put it where you like, anywhere above the line you write in.']] },

  { id: 'debug_screen', name: 'Debug Screen', group: 'HUD', say: 'Where you are, what you look at and how the game runs, on one clean screen. F3 shows and hides it.',
    tip: 'What it can read here comes from your browser. Widgets under it step aside.', keys: [['Show and hide key', 'F3']],
    set: [['look', 'Strips behind the lines', 1, .55], ['ch', 'size', 'Text size', ['Smaller', 'As Minecraft', 'Larger', 'Largest'], 1, 2],
      ['sw', [['system', 'This computer', 1], ['target', 'The block you look at', 1]]], ['no', 'The seed is shown in your own worlds only.']] },

  { id: 'pack_changer', name: 'Pack Changer', group: 'Utility', say: 'Change your global resource packs in a world, on a server or in a Realm, without going back to the main menu.',
    tip: "It opens Minecraft's own pack page while you play, so there is nothing to see on this picture.", keys: [],
    set: [['in', 'In a world: pause, open Settings, then Global Resources. Turn packs on and off there as on the main menu.'],
      ['no', 'The packs load as you close Settings. Your world, server or Realm stays open.'], ['no', 'Works on Minecraft 1.26.70 and 1.26.71.']] },

  { id: 'block_outline', name: 'Block Outline', group: 'Visual', say: 'An outline around the block you can reach, in the colour you pick or cycling through them all.',
    tip: 'Look at the block in the middle, then pick a colour.', keys: [],
    set: [['col'], ['sw', [['rgb', 'RGB: every colour in turn', 0]]], ['sl', 'speed', 'RGB speed', .2, 3, 1, '%'], ['sl', 'thick', 'Thickness', 1, 6, 1, 0],
      ['no', "Thickness 1 is Minecraft's own line. Works on Minecraft 1.26.70 and 1.26.71."]] },

  { id: 'toggle_sneak', name: 'Toggle Sneak', group: 'Utility', say: 'Tap your sneak key once to stay sneaking, and again to stand up.',
    tip: 'Tap Shift once. Tap it again to stand up.', do: ['Tap Shift', 'sneak'], keys: [],
    set: [['no', "Rime holds the game's sneak key for you after the tap."], ['no', 'With Keystrokes on, Shift stays lit while you are sneaking this way.']] },

  { id: 'dynamic_lights', name: 'Dynamic Lights', group: 'Visual', say: 'A torch or lantern in your hand lights what is around you. No shader needed.',
    tip: "It's night now, and you are holding a torch.", keys: [],
    set: [['sl', 'bright', 'Brightness', .25, 2, 1, '%'], ['sl', 'reach', 'Reach in blocks', 4, 16, 9, 0], ['sw', [['coloured', 'Coloured light', 1]]],
      ['no', 'Either hand counts. Coloured light makes a soul torch light blue, a copper torch green and a redstone torch red.'],
      ['no', 'Only you see the light: mobs still spawn where the game says it is dark.']] },

  { id: 'game_hud', name: 'Game HUD', group: 'HUD', say: "Move the game's own hearts, hunger, hotbar and more to where you want them.",
    tip: 'Press Edit HUD and drag the hotbar.', do: ['Edit HUD', 'edit'], keys: [],
    set: [['in', "Open Edit HUD and drag the game's hotbar, hearts, armor, hunger, air, paper doll, scoreboard, coordinates and day counter."], ['go', 'gamehud0', 'Put everything back'],
      ['no', 'The game still draws them itself, so items, numbers and animations stay as they are.'], ['no', 'Fitted to Minecraft 1.26.70 and 1.26.71.']] },

  { id: 'menus', name: 'Game Menus', group: 'Visual', on: 1, say: "Rime's own home, worlds, servers, settings and pause menus in place of Minecraft's.",
    tip: "It changes Minecraft's own menus, so there is nothing to see on this picture.", keys: [],
    set: [['sw', [['moving', 'Moving background', 1]]], ['no', "With this off, or where Rime does not know the Minecraft version, Minecraft's own menus show as always."],
      ['no', 'The store, the Dressing Room and what only Minecraft may ask stay its own.'], ['no', 'Fitted to Minecraft 1.26.71.']] },

  { id: 'proximity_chat', name: 'Proximity Chat', group: 'Utility', say: 'Talk to the players near you. Voices come from where they stand and fade with distance.',
    pic: 'proximity_chat-2',
    tip: 'Hold V to talk. G switches to a whisper and back. No mic is used here.', do: ['Hold to talk', 'talk', 1], keys: [],
    set: [['tabs', 'tab', ['Talk', 'Sound', 'Players', 'HUD'], [
      [['key', 'Talk', 'V'], ['key', 'Whisper', 'G'], ['key', 'Mute', 'F9'], ['key', 'Deafen', 'F10'],
        ['in', 'In the game, click a key to change it.'], ['ch', 'sends', 'Microphone', ['Push to talk', 'Open microphone'], 0, 2], ['go', 'none', 'Hear my microphone'],
        ['no', "New, and still in testing. Players within 32 blocks who have it on too hear you, a whisper reaches 8. It goes to them alone, encrypted, and Rime records nothing."]],
      [['sl', 'mine', 'My volume', 0, 2, 1, '%'], ['sw', [['noise', 'Take out noise', 1]]], ['ch', 'walls', 'Room Acoustics', ['Off', 'Natural', 'Strong'], 1, 3],
        ['no', 'Walls and closed doors soften a voice, an open doorway lets it through.'], ['in', 'In the game you also pick your microphone and headphones here.']],
      [['sl', 'alex', 'Alex', 0, 2, 1, '%'], ['sl', 'steve', 'Kai', 0, 2, 1, '%'], ['no', 'Players show here once you have heard them: their volume, mute and block. Kept on your PC only.']],
      [['sw', [['sign', 'My sign and who talks', 1], ['names', 'Names', 1], ['heads', 'Heads', 1]]], ['no', "Switch the names off for a stream: the others' heads go with them."], ['look', 'Background', 1, .2], ['go', 'edit', 'Edit HUD']]]]] },
];

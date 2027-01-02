# Lessons: app

Screens, map, phones, and tests in the browser. How the app is built: [architecture](../architecture.md#the-app).
How to add a lesson: [CLAUDE.md](../../CLAUDE.md#what-we-learned).

## Screens

- **Text needs a `Text` around it, even if it is empty.** `{text && <Text>…}` leaves an empty text in the box, and developer
  mode shows a red note. Write `{!!text && <Text>…}`.
- **Developer mode shows mistakes that the finished website hides.** So `npm run test:screens` walks through the developer
  version. Do the same when you try something by hand.
- **Import each icon and each font weight by its own path.** Otherwise all of them come along, and the app doubles in size.
- **Links to other websites need `NEW_TAB` from `parts.tsx`.** `Link asChild` loses `target` on the way to our buttons.
- **Don't use `dark:`.** It follows the setting of the computer, but the app only has a light look.
- **Cards and things in the street are only drawn again when they change** (`memo`). They keep the action from before, and a
  tap leads to the wrong page. Give them a ref with the newest action.
- **Save a scroll position only while its page is there.** The browser reports the last movement 100 ms later. If the page is
  gone by then, the position is 0, and people come back to the top.

## Map

- **In the browser, MapLibre needs its worker file next to the page,** and `setWorkerUrl`. `npm install` copies the file to
  `public/`. Without it, or with the wrong type from the server, the map stays empty without an error.
- **OpenFreeMap sometimes refuses GitHub's computers.** So the walks use a stand-in, `MAP_SERVICE` in `tests/walk.ts`. To see
  the real map, run them on the website: `WEBSITE=https://beelive.rafiki.guru npm run test:screens`.
- **Emulated iPhones on GitHub can't show a map.** Their graphics crash, even with the example of the map's makers. Ask the
  owner to look at it on a real iPhone.

## Phones

- **Drawings on a phone are single pictures.** There, react-native-svg builds a drawing part by part: 20 homes had 2,400 parts,
  took over a second and up to 800 MB. So `Drawing.tsx` hands them to `expo-image`, except for drawings with words.
- **The box of an SVG needs the shape of its frame.** Phones cut at the box, while browsers also show what is beside it.
- **`renderToHardwareTextureAndroid` belongs on the `Image` itself.** On a plain `View` it does nothing.
- **An emulated Android phone needs `target: google_apis`.** Without it, the phone breaks down in the middle of the walk, and it
  looks like a mistake of the app.

## Tests in the browser

- **Playwright scrolls by itself before it clicks.** So a click doesn't show that the app scrolled. Check the position.
- **Tap once and wait, like a person.** Safari drops a smooth scroll if the same one is asked for again while it runs.
- **Expo's red note is in a shadow root,** `#error-toast`. A normal search in the page doesn't find it.
- **Run Chrome and Safari's engine one after the other.** Side by side on one computer, Safari's engine loses the graphics card
  ("WebGL: context lost"), and walks with the map fail although the app is fine.

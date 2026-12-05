# Orbit — Premium Focus Clock

A responsive, local-first study timer built with React, TypeScript, Vite, Tailwind CSS, and Lucide icons.

## Run locally

```sh
npm install
npm run dev
```

## Production build

```sh
npm run build
```

The static site is written to `dist/`. Render Static Site uses `npm install && npm run build` as its build command and `dist` as its publish directory. No server, API, or environment variables are required.

Timer state, settings, and session history are saved in the browser's local storage. The timer calculates time from timestamps so it remains accurate when a tab is backgrounded or restored.

The focus screen includes a lightweight animated rain-on-glass effect. Optional rainfall ambience is synthesized locally with the Web Audio API; it does not load or stream an external sound file.

Timer digit size and typeface can be adjusted in **Settings → Timer numbers** and are saved locally with the rest of the preferences.

Select **Live clock** from the timer choices to display your device's local time in 24-hour format. If a focus session is running, it continues in the background; use **Return to focus timer** to switch back.

Focus mode scales the clock to the current viewport on both desktop and mobile, then restores the chosen timer size when focus mode closes. Press `F` to toggle it and `Esc` to exit.

## Keyboard shortcuts

- `Space`: start, pause, or resume
- `R`: reset
- `F`: toggle fullscreen focus mode
- `Esc`: exit fullscreen

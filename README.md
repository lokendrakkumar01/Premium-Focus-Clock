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

## Keyboard shortcuts

- `Space`: start, pause, or resume
- `R`: reset
- `F`: toggle fullscreen focus mode
- `Esc`: exit fullscreen

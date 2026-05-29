# drewski2

Chess UI for the Minecraft MCEF browser mod. Fork of [drewski](https://github.com/jrny6996/drewski) with square embed mode for in-game viewports.

## Deploy

Connect this repo to Vercel (or run `npm run build`). The mod loads `https://<your-deployment>/?embed=1`.

## Local dev

```bash
npm install
npm run dev
```

WebSocket server: `ws://macmini:8080/game` (add `127.0.0.1 macmini` to hosts for local testing, or change `App.tsx` / `Lobby.tsx` to `ws://127.0.0.1:8080/game`).

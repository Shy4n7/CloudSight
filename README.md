# CloudSight

**A desktop dashboard for watching CPU use across AWS, Azure and Google Cloud, built with Electron and React.**

![Dashboard showing CPU history and trend for a demo AWS instance](docs/dashboard.png)

*The dashboard with the built-in demo data.*

**Project status:** the app runs on demo data. The three cloud collectors are written and unit tested, but the app does not list your instances yet, so it does not collect live metrics.

## Features

- **One view for three clouds**, with a CPU chart and 7-day trend for each instance
- **Alerts that avoid noise**: a cooldown between notifications, and several normal readings before an alert closes
- **Credentials kept in the system keychain**, not in files or the database
- **Local accounts** with admin and viewer roles, and hashed passwords
- **CSV export** of stored metrics
- **System tray icon** that shows the current alert state

## How it works

```mermaid
flowchart LR
    A[React interface] -->|Safe preload bridge| B[Electron main process]
    B --> C[Collectors: AWS, Azure, GCP]
    B --> D[(SQLite)]
    B --> E[System keychain]
    C --> D
    D --> F[Alert and trend engines]
    F --> G[Tray and notifications]
```

- The interface cannot reach Node.js directly. It can only call the functions listed in `preload.js`.
- Each cloud account is polled separately, so one failure does not stop the others.
- Failed cloud requests are retried with increasing delays.

## Tech stack

Electron, React 19, Vite, Recharts, Tailwind CSS (loaded from its CDN), SQLite (better-sqlite3), keytar, AWS, Azure and Google Cloud SDKs, Jest

## How to run

You need Node.js 20 or newer. On Linux, also install `libsecret`.

```bash
git clone https://github.com/Shy4n7/CloudSight.git
cd CloudSight
npm install
npx electron-builder install-app-deps
npm run dev
```

Sign in with the demo account: `admin` / `admin123`.

To build the Windows installer, run `npm run build`.

### Run the tests

```bash
npm rebuild better-sqlite3
npm test
```

The rebuild is needed because the tests run in Node.js, not Electron. Run `npx electron-builder install-app-deps` again before you start the app.

## Limitations

- **No live metrics yet.** The collectors need a list of instance IDs, and the app always passes an empty list.
- The chart's "Live" labels also appear on demo data.
- Only AWS credentials can be added in Settings.
- Polling, retention and email settings cannot be saved in the app. Set them with environment variables such as `POLLING_INTERVAL_MS`; see `src/main/config.js`.
- The app needs an internet connection for its styles and fonts.
- Set your own `JWT_SECRET` and change the demo password before any real use.

## What I learned

- How to keep Electron's interface and system access apart with a small preload bridge.
- How to make different cloud APIs return the same data shape.
- Good alerts need more than a threshold. Cooldowns and recovery checks stop repeated notifications.
- Native modules must be built for the runtime that loads them, Node.js or Electron.

## License

[MIT](LICENSE)

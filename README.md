# Cricket Scorer

A standalone cricket scoring website inspired by the public CricHeroes workflows. This project lives entirely in the cricket scorer workspace.

## Run locally

Install Node.js 22.13 or later, then run

```powershell
npm start
```

Open [http://127.0.0.1:3000](http://127.0.0.1:3000). The app uses built-in Node modules and needs no dependency installation. On Windows, `node server.mjs` also starts it directly.

Set `PORT` to change the port. Set `HOST` to the address on which the server should listen. For a shared installation, run it on a host your spectators can reach and share that host’s match URL.

The first start creates `data/cricket.sqlite` with illustrative matches, teams and tournaments. Changes persist there. Set `CRICKET_DATA_DIR` to use a different data directory.

## Archive or restore teams and players

List record IDs and their current status.

```powershell
node manage-data.mjs list teams
node manage-data.mjs list players
```

Use an ID from the list to archive or restore a record.

```powershell
node manage-data.mjs archive team TEAM_ID
node manage-data.mjs archive player PLAYER_ID
node manage-data.mjs restore team TEAM_ID
node manage-data.mjs restore player PLAYER_ID
```

Archived records disappear from the directory and new match selections. Existing scorecards and fixtures retain their references. You can pass several IDs of the same type in one command. This tool runs locally and does not permanently delete records.

## Included

- Live match centre with automatic score updates across connected browsers
- Match creation, scheduling, toss selection, playing squads and opening batters
- Ball-by-ball scoring, wides, no balls, byes, leg byes, wickets, fielders, strike rotation, bowler selection, undo and delivery correction
- Innings transitions, targets, results, scorecards, commentary, recorded match highlights, run charts and wagon wheels
- Tournament creation, round-robin fixtures, points tables, net run rate and leaderboards
- Team and player directories, profiles, statistics, follows, and listings for grounds, officials, academies and clubs
- Community posts and cheers, search, local profiles, and a demonstration equipment cart
- Shareable match pages, CSV scorecard export, stream links and a broadcast overlay

## Checks

```powershell
npm test
```

## Scope

The included scores and names are sample data. Local profiles identify workspace members and have no external account integration. Stream links and overlays work with external broadcasting tools. The project does not provide a hosted video streaming service, automatic video clips, real checkout, payments or a live CricHeroes data feed. Those services require separate integrations and deployment.

The stadium photograph is by [Pattav2 on Wikimedia Commons](https://commons.wikimedia.org/wiki/File:MCG_under_lights.jpg), released into the public domain. It is used as an illustrative background.

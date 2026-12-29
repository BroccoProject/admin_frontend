# Brocco admin panel

Angular app for making recipes, roadmaps, ingredients and techniques for the Brocco app.

## Start on your computer

1. In the backend repo: `uv run scripts/dev.py` (starts the local databases and the server)
2. Here: `npm install` once, then `npm start`
3. Open http://localhost:4200 and sign in with `admin@brocco.local` / `brocco-local`

Requests to `/api` and `/media` go to the backend on port 8000, see `proxy.conf.json`.

## Check your changes

- `npx ng build`
- `npx ng test --watch=false`

## Where things are

- `src/styles.scss`: the look of the whole panel, light and dark
- `src/app/ui`: page title, box, status, search, sorting, question dialog
- `src/app/services/api.ts`: all requests to the server and their error messages
- `src/app/pages`: one folder for each screen

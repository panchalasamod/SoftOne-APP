# SoftOneAPP — Angular Task UI

Angular 22 frontend for the SoftOne Tasks assignment.

## Run

```bash
npm install
npm start
```

Open [http://localhost:4200](http://localhost:4200) (or HTTPS if `ssl: true` in `angular.json`).

Default login: `admin` / `admin123`

API URL is configured in [`src/environments/environment.ts`](src/environments/environment.ts).

### HTTPS tip

In `angular.json` under `serve.options`, set `"ssl": true` for HTTPS, and point `environment.ts` at your IIS Express / HTTPS API URL. If HTTPS certs cause issues, keep `"ssl": false` and use matching HTTP ports.

## UI / basic styling

The app uses plain CSS (no Material/Bootstrap) with a shared design system.

### Visual features

- **Design tokens** in [`src/styles.css`](src/styles.css) (`--color-primary`, radii, shadows)
- **Inter** font loaded from Google Fonts
- **Login**: centered card, soft gradient background, focus rings, error alert
- **Tasks page**: side-by-side list + form, toolbar filters, status badges (Open / Reopened / Completed)
- **Priority colors**: higher priorities appear amber/red for quick scanning
- **Completed tasks**: struck-through title
- **Loading**: CSS spinner in list/form headers
- **Empty state**: dashed panel with short guidance
- **Toasts**: slide-in animation for success/error/info messages
- **Responsive**: panels stack under 900px; row actions wrap on small screens

### Screenshots for GitHub deliverable

Capture these after `npm start` and place them under `docs/` (optional):

1. `docs/login.png` — login page
2. `docs/tasks.png` — task list + new/update form side by side

Then link them in this README:

```markdown
![Login](docs/login.png)
![Tasks](docs/tasks.png)
```

## Project layout

```
src/
  styles.css                 # Global tokens + base styles
  app/
    app.css                  # Toast styles
    pages/login/             # Login UI
    pages/tasks/             # Task list + form
```

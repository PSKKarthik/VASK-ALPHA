# QGX Auth UI (Demo)

A minimal dark-themed login + registration page with a large QGX symbol at the top and again below the login section. Forms are demo-only (no backend yet).

## Features
- Black theme with white text and neon accent
- Big QGX logo at top and as a separator below login
- Login: username + password
- Registration: username, password, Gmail-only email, 10-digit phone
- Basic client-side validation + toast messages

## Structure
- `index.html` — Login page
- `register.html` — Registration page
- `forgot-password.html` — Forgot password page
- `dashboard.html` — Blank dashboard page (login redirects here in demo)
- `create.html` — Placeholder page for the Create flow
- `enter-code.html` — Page to enter a code and submit
- `history.html` — Sidebar layout with a single History menu item
- `styles.css` — styling
- `script.js` — validation + small UX helpers

## Run
Open `index.html` (login), `register.html`, or `forgot-password.html` in your browser.

Optionally start a simple local server:

```powershell
# Python 3
python -m http.server 8080
# or Node (npx serve)
npx serve -p 8080
```

Then browse: http://localhost:8080

## Next Steps
- Connect forms to your backend endpoints (login/register)
- Add real validation + error display from API
- Add session handling (JWT/cookies) and protected pages
- Replace "Demo UI" footer note once integrated

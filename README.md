# Daily Brief Agent

A standalone, customizable daily assistant that anyone can install in one line from GitHub, connect to their Gmail & Google Calendar, and run locally on **Mac** or **Windows**.

## Features

- **One-Line Local Install + Desktop Launcher**: Installs locally, builds, creates a Desktop shortcut (`Daily Brief.command` on Mac, `Daily Brief.bat` on Windows), and opens automatically in your browser.
- **Customizable Daily Trigger Time**: Pick your own daily auto-run time (e.g., `08:30`) and timezone.
- **Daily Email Digest to Your Own Phone/Inbox**: When the daily trigger runs, it automatically emails the exact same brief (Urgent To-Dos + Today's Meetings) to your connected Gmail account so you can check it from your phone when away from your laptop.
- **Top Things To Do (P0 → P3)**: Scans recent emails, ranks action items from most urgent to least urgent, highlights deadlines, and links directly to Gmail.
- **Today's Meetings Column**: Clearly shows whether you have meetings scheduled today, with times, organizers, and Join links.
- **Live Email Search**: Ask any question across your Gmail on demand and get a direct answer with clickable source emails.

---

## One-Line Install (Mac & Windows)

### macOS / Linux (Terminal)
```bash
curl -fsSL https://raw.githubusercontent.com/asheshthakur/morningbrief/main/install.sh | bash
```

### Windows (PowerShell)
```powershell
irm https://raw.githubusercontent.com/asheshthakur/morningbrief/main/install.ps1 | iex
```

After installation, a **`Daily Brief`** shortcut is placed on your Desktop — double-click it anytime to launch the app and open `http://localhost:3000`.

---

## Manual Setup

```bash
git clone <your-repo-url>
cd daily-brief-agent
cp .env.example .env
npm install
npm run app
```

---

## Setting Up Google OAuth (For Live Gmail & Calendar)

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create a project.
2. Enable **Gmail API** and **Google Calendar API**.
3. Configure **OAuth consent screen** with scopes:
   - `https://www.googleapis.com/auth/gmail.readonly`
   - `https://www.googleapis.com/auth/gmail.send` *(used to email your daily brief to your own inbox)*
   - `https://www.googleapis.com/auth/calendar.readonly`
   - `https://www.googleapis.com/auth/userinfo.email`
   - `https://www.googleapis.com/auth/userinfo.profile`
4. Create an **OAuth 2.0 Client ID** (Web application) with redirect URI:
   - `http://localhost:3000/api/auth/callback`
5. Either paste the **Client ID** and **Client Secret** into `.env` (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`), or click **Sign in with Google** in the app and enter them once in the UI.

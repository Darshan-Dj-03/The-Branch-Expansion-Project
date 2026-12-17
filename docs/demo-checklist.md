# BranchSync Checkpoint 1 Demo

## First run

1. Install dependencies with `npm install` and start the app with `npm run dev`.
2. Open `http://localhost:5173` in two browser sessions. Each session represents one demo branch; use the branch switcher in the sidebar to choose different identities.
3. Confirm each session shows **Connected**. The connectivity view reports connection to the BranchSync service only.

## Direct messaging

1. In the first session, select the second branch and send a short message.
2. Confirm it appears in both sessions without refreshing.
3. Reply from the second session, reload one session, and confirm conversation history loads.

## Broadcast announcements

1. Open **Announcements** in one session and post a short update.
2. Confirm it appears in the announcement feed in every connected session, with the sender branch and timestamp.
3. Try an empty announcement and one longer than 1,000 characters; the service should reject each invalid payload.
4. Announcement feeds are live-session UI state and clear on reload. The current demo does not persist announcement history.

## Connectivity and recovery

1. Open **Connectivity** and review the current service connection and observed online branch count.
2. Stop the service process. Confirm clients show a reconnecting state and disable message/broadcast sending.
3. Restart the service. Confirm clients reconnect automatically and can send again.

## Before presenting

- Use two separate browser sessions so each has its own selected branch identity.
- Keep messages and announcements non-sensitive. Branch selection is a demo identity switch, not authentication.
- If any step fails, note the browser, branch identities, and visible error for follow-up.

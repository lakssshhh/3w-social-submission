# Social

A responsive public feed inspired by the TaskPlanet Social brief. Built with React, Vite, plain CSS, Express and the native MongoDB driver. The daily rewards are activity counters with no monetary value. Navigation covers Social, Liked, Create and My posts.

## Run locally

Use Node 22.12+ or 24, npm and a running MongoDB instance. Run these commands from the extracted project in PowerShell.

```powershell
cd backend
npm install
Copy-Item .env.example .env
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Paste that generated value into JWT_SECRET in backend/.env. Keep the default URI for local MongoDB or supply an Atlas connection string with /social before the query string. Never commit .env files. Run npm start from backend. Check http://localhost:4000/health.

In a second terminal from the project root run

```powershell
cd frontend
npm install
npm run dev
```

Open http://localhost:5173 and select Sign in → New here? Create account. Choose a unique username, email and password. Sign in after registering. Use another browser profile for the second account.

## Verification

- Run npm test in backend for unit tests and npm run build in frontend for the production build.
- With the API running on port 4000 against a disposable test database, run node smoke.js in backend. It creates two accounts and twelve posts and leaves them in that database. Never run this against production.
- The included GitHub Actions job builds the UI and runs both test suites with a temporary MongoDB service.
- Manually check guest access, text-only, image-only and mixed posts, duplicate likes, comments, search and pagination. Tap Comments to see liker and commenter usernames. Refresh the second browser to see another account's changes.

## Publish

1. Check that [the repository](https://github.com/lakssshhh/3w-social) is public and accessible while signed out.
2. Check the Actions run. Create an Atlas cluster and database user with read/write access to social. Configure network access for the Render service's outbound addresses. Use the driver's connection URI with the database name social and a URL-encoded password.
3. Import the repo on Netlify or Vercel with frontend as root, npm run build and dist output. Record the production origin.
4. Create a Render Blueprint from render.yaml. Set MONGODB_URI and CLIENT_URL to the Atlas URI and frontend origin respectively. The Blueprint generates JWT_SECRET. Alternatively choose a Node web service with root backend, npm install, npm start, Node 22 and a random JWT_SECRET of at least 32 characters.
5. Set VITE_API_URL on the frontend host to the Render HTTPS origin. Omit trailing slashes on both origins. Redeploy the frontend. Verify /health on Render and test both accounts on the public site.
6. Submit the public repository and deployment links through the official Round 1 form after reviewing the live result.

## Design notes

- users holds normalized usernames and emails with unique indexes and salted scrypt password hashes. Login issues a one-day bearer token held in session storage.
- posts embeds compressed WebP data, author, likes and comments with usernames and timestamps. A separate image endpoint avoids sending image bytes with feed metadata. Choose JPEG, PNG or WebP up to 2 MiB and 25 megapixels.
- Cursor pagination uses descending ObjectId with a count and ID tie-breaker for ranked pages. Rankings can change between pages. Refresh to resync. Search matches literal text or author names.
- Reactions update optimistically for the acting user. Daily points use IST and require both a current like made today and a comment today on the same other user's post. Removing a like reverses that credit.
- The two-collection model fits a small community. Embedded reactions grow with engagement and are subject to MongoDB's document size limit. Promotions, wallets and chat are outside this assignment.

# StackDesk on a MacBook Air M2

## 1 · Open the correct folder

1. Download StackDesk-FullStack.zip. Open Finder → Downloads and double-click it once. Keep the original Python project in a separate folder.
2. Open VS Code. Choose File → Open Folder and select StackDesk, the folder containing package.json, app and lib. The legacy subfolder is the original CLI.
3. In VS Code choose Terminal → New Terminal. Alternatively press Command + Space on the Mac, type Terminal and press Return. If using the separate Terminal, type cd followed by a space, drag the extracted folder into the window, then press Return.
4. Check the folder with these two commands.

```sh
pwd
ls package.json package-lock.json
```

If either file is missing, go back to Open Folder. Do not run npm init.

## 2 · Install the tools once

Install [VS Code for Apple Silicon](https://code.visualstudio.com/download) if needed. From [Node.js downloads](https://nodejs.org/en/download) choose Node 24 for macOS ARM64 and run the installer. npm comes with Node. Restart VS Code after installing. Run each line in Terminal.

```sh
node --version
npm --version
git --version
```

Use Node v24.x. If macOS prompts for command line developer tools, install them and rerun git --version. You can also start that installation with `xcode-select --install`. Python, MySQL and Docker are unnecessary for the default demo.

## 3 · Run without accounts

```sh
npm ci
npm run dev
```

Wait for Ready. Open [http://localhost:3000](http://localhost:3000). If port 3000 was occupied, open the Local address printed by Next.js. Keep the terminal open while using the development server. Ctrl+C stops it. On later visits run npm run dev again. Repeat npm ci after changing the lockfile.

Choose **Librarian demo**. The sample state belongs to this tab. Refresh keeps it. Log out returns to the welcome screen. Reset demo restores both example roles. No credentials, credit card or database are needed here.

## 4 · A five-minute walkthrough

1. Open Catalog. Search BK1002. This copy starts with a loan and an existing queue. Check Reservations to see the order.
2. Open Loans and find BK1002. Return the copy. Check Notifications for the first reader. Try to issue it to someone else and read the conflict message.
3. Add a new title with a unique barcode such as MY01. Use an author, category, year and shelf. Leave the optional strings blank. If you already used MY01 choose another barcode.
4. Issue it to M102. Switch to student. Open My loans to check the due date. Search for BK1001 to see the sample overdue loan. Switch back and return that overdue loan. Under Fines record a fictional payment.
5. Open Reports, choose Weekly and download the CSV. Toggle dark mode. Reset the demo to clear your changes. Use the menu button on small screens.

## 5 · Optional cloud data

Follow the database section of [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md). After creating the project and applying the SQL migration, create the local file once. The -n option protects an existing file.

```sh
cp -n .env.example .env.local
```

Open .env.local in VS Code. Paste the project URL, publishable key and server-only transaction pooler URL after their matching equals signs. No spaces or trailing comments. Restart npm run dev. Register, confirm the email and sign in once. Promote the first librarian with the SQL in the deployment guide. The demo buttons still open isolated sample data. The cloud database starts empty. Data in the old desk.db file or browser demo is never copied automatically.

## 6 · Check before publishing

Stop the dev server first, then run the following in sequence.

```sh
npm run lint
npm run typecheck
npm test
npm run build
npm start
```

The PostgreSQL integration test skips unless TEST_DATABASE_URL names an empty disposable database. See README for test details. Open the same local address for the production preview. Stop with Ctrl+C. The optional legacy suite uses Python 3.12 and runs with `python3 -m unittest discover -s legacy -v`.

## 7 · Publish and update

Use the new repository method in [DEPLOYMENT_GUIDE.md](DEPLOYMENT_GUIDE.md). It covers GitHub, Vercel, the public URL and later pushes. After Vercel has deployed the app, shutting down the Mac does not stop it.

## Common local problems

| Symptom | What to do |
|---|---|
| npm command missing | Reopen Terminal after installing Node 24 and check node --version. |
| ENOENT package.json | Open the folder containing the manifest. |
| Port in use | Stop the other app or use npm run dev -- --port 3001. Add that exact origin to Auth redirects if applicable. |
| Empty sign-in form or no cloud controls | A demo-only install shows two role cards. Check both public keys and restart. |
| Storage disabled | Allow session storage or use a regular browser tab. |
| Tables look wide on a phone | Use the stacked rows on phones or swipe horizontally on tablets. |

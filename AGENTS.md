# Low-Bandwidth Rules
- NEVER read or search `node_modules`, `ios/Pods`, `android`, `.expo`, `dist`, `build`, `.git`, lockfiles (`package-lock.json`, `yarn.lock`, `pnpm-lock.yaml`), or `.log`/`.map` files.
- NEVER run `npm install`, `yarn`, `pnpm`, `pod install`, `git log`, or full test suites unless explicitly told.
- If no file path is given, run ONE fast `rg -l` search in `src/` or `app/` to locate the relevant component, then read and edit ONLY that file.
- Keep explanations under 3 short bullet points. Output code edits only.

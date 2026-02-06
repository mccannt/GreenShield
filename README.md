# GreenShield

Playwright-powered Typeform test runner with a lightweight UI.

## Setup

1. Install dependencies:

```bash
npm install
npx playwright install chromium
```

2. Start the UI:

```bash
npm start
```

Open `http://localhost:3000` and run tests.

## CLI usage

```bash
node runner.js --url https://app.greenspacehealth.com/sample/inq --answers random --headless
```

Answer strategies:
- `random`
- `all_yes`
- `all_no`

## Notes
- `all_yes` and `all_no` both pick the first visible option.
- In headless mode, the UI shows live snapshot updates so users can see progress while the test runs.
- If the form structure changes, you may need to adjust selectors in `runner.js`.

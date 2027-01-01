# Contributing to AI Agents Guide

Thank you for wanting to improve this guide. It is a static website built with plain HTML, CSS, and JavaScript, published with GitHub Pages. There is no build step and no framework, so if you can edit a text file, you can contribute.

Live site: https://mugdhoai.github.io/ai-agents-guide/

## Ways to contribute

- Fix an error or an outdated step in a guide.
- Improve wording, structure, or examples on a page.
- Add a new guide for a coding agent, following the pattern of the existing ones.
- Extend the test suite for `script.js`.
- Report a broken link or a page problem by opening an issue.

## Before you start

1. **Star this repository.** The assignment bot checks for it, and it helps other learners find the guide.
2. **Follow [@MugdhoAI](https://github.com/MugdhoAI)** so you see updates and new issues.
3. **Fork this repository** and clone your fork to your machine.

## Claiming an issue

Do not start work on an issue before it is assigned to you. Other contributors may be reading the same issue.

1. Find an open issue you want to work on. Issues labelled `good first issue` are scoped for newcomers.
2. Comment exactly this on the issue:

   `/assign`

3. The bot verifies that you starred the repository and that you are not already assigned to another open issue here, then assigns the issue to you. One open issue per contributor at a time.
4. If the bot cannot verify your star, star the repository, wait a few minutes, and comment `/assign` once more.
5. If you cannot finish, comment `/unassign` on the issue to release it, or ask in the issue if you are stuck and want help first. If an assigned issue has no visible progress for 7 days, it may be unassigned and returned to the pool.

Questions about an issue belong in that issue. Ask before guessing.

## Working locally

You need Git and any modern browser. Python 3 can serve the site locally. Node.js 18 or newer is needed to run the tests.

```bash
git clone https://github.com/<your-username>/ai-agents-guide.git
cd ai-agents-guide
python3 -m http.server 8000
```

Then open http://localhost:8000 in your browser. Opening `index.html` as a file also works for a quick look, but a local server matches how GitHub Pages serves the site.

On Windows, if `python3` is unavailable, try `py -3 -m http.server 8000`. If port 8000 is already in use, run the server on another port, such as `python3 -m http.server 8001`, and open http://localhost:8001 instead. Press Ctrl+C in the terminal to stop the server.

Run the tests before and after your change:

```bash
node test/script.test.js
```

All tests must pass. If your change touches `script.js`, add or update tests in `test/script.test.js` to cover it.

## Making changes

- Create a branch from `main` for each issue, named like `fix/404-skip-link` or `guide/gemini-cli`.
- Keep one pull request to one issue. Small, focused changes are reviewed faster.
- Every page shares the same head, header, navigation, and footer pattern. If you add a page, update the navigation on **all** pages, the guide cards on `index.html`, the table in `README.md`, and `sitemap.xml`.
- Match the existing writing style: plain language, short steps, commands the reader can copy.
- Guide content must be accurate. Setup steps, plan names, prices, and limits change over time, so verify every factual claim against the tool's official documentation and say in your pull request which source you checked.

## Opening a pull request

1. Push your branch to your fork and open a pull request against `main` of this repository.
2. Fill in the pull request template. Link the issue with `Closes #<number>`.
3. Two checks run automatically: the test suite and a link check. Both must be green.
4. The maintainer reviews every pull request. Merging requires the checks to pass **and** an approving review. Address review comments on the same branch; do not open a second pull request for the same fix.
5. Be patient and be kind. Reviews happen in the maintainer's available time.

## Code of conduct

Everyone taking part in this project is expected to follow the [Code of Conduct](CODE_OF_CONDUCT.md).

## Winter of Code Social (WOCS) 2026

This project welcomes Winter of Code Social contributors. Register at https://woc.codesocial.tech with the GitHub account you will open pull requests from, then claim an issue labelled `wocs` plus exactly one of `level 1`, `level 2`, or `level 3` using the `/assign` process above. Wait for assignment before starting, work on one issue at a time, and link it in your pull request with `Closes #<number>`. The maintainer reviews every pull request by hand and applies the exact lowercase `wocs` label and one level label before merging, so points are recorded correctly. Tick the WOCS box in the pull request template if you are contributing through the program.

## AI assistance policy

AI tools may help you explore the codebase, understand an issue, draft code or documentation, and prepare tests. You remain responsible for the contribution: review every line, verify factual claims against primary sources, run the relevant checks, and be able to explain the change in review. Disclose AI assistance in your pull request. Do not submit bulk generated, copied, or unreviewed content, and do not use AI to inflate scope or labels. Pull requests that the author cannot explain or verify may be closed.

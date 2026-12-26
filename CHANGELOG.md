# Changelog

## 2026-12-27

- Follow live system theme changes until the reader saves a choice.
- Copy buttons fall back when the Clipboard API is unavailable, and announce the result to screen readers.
- Close the mobile menu on outside click and when the viewport widens past the mobile breakpoint.
- Highlight the current section in each guide table of contents.
- Add previous and next guide navigation, a favicon, theme colours, and share metadata on every page.
- Label landmarks, type every button, make code blocks keyboard scrollable, and raise muted text contrast past WCAG AA.
- Add a print stylesheet for the guides.
- Grow the test suite from 12 to 22 tests.

## 2026-12-13

- Follow the system dark preference when no theme is saved, a saved choice still wins.
- Expose the theme toggle state with aria-pressed.
- Keep the original copy button label when copy is clicked repeatedly.
- Remove the duplicated skip link on the 404 page, and mark that page noindex.
- Add canonical links to the home page and the four guide pages.
- Grow the script test suite from 4 to 12 tests: system preference, aria-pressed, menu closing, and copy buttons.

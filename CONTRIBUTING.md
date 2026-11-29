# Contributing

## The data stay private

The songs, the Excel files, the shapefiles, the generated tiles and every export of the
database are never committed to this repository. They live in a private working folder and
reach the site only through the Cloudflare D1 database. `tools/check_no_data.py` refuses
data files in every pull request, and the secret scan refuses keys and passwords.

Test data are always made up. Never copy a real song, place or source into a test.

## How to change something

1. Create a branch from `main`.
2. Write the test first, watch it fail, then write the code.
3. Run the checks locally: `npx tsc --noEmit`, `npx vitest run`,
   `uv run --no-project --with pytest pytest tools/tests -q` and `python tools/check_no_data.py`.
4. Open a pull request. The maintainers merge it after the checks pass.

## Code of conduct

This project follows the [Contributor Covenant](CODE_OF_CONDUCT.md).

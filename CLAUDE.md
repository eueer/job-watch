@README.md

# Working in this repository

- Run `npm run build` after any change in `src/` or `static/`. Commit the rebuilt `extension/` folder with it. Never edit `extension/` by hand.
- Run `npm test` for every change, and `npm run test:browser` when behaviour or UI changes.
- Read "Rules to keep" in the README before touching LinkedIn, Naukri or Claude code.
- Never commit `my-settings.json`, an API key or a real person's resume. Use the made-up person in `test/person.mjs`.
- Bump the version in `static/manifest.json`, `package.json` and `package-lock.json` together.
- If you change what is stored or sent, update `store/privacy-policy.md` and run `node store/source/policy.mjs`.
- UI text is plain, short and in sentence case.

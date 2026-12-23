# The website
A static page around `<imgmap-editor>`, made for https://www.maschek.hu/imagemap/. It keeps the last map in the browser, and has an example, help, and strict headers (`_headers`).

```
npm run website        # serves it from the sources, with the headers of the real one
npm run build:website  # writes build/website/
npx playwright test test/website --project=chromium
```

`floor-plan.svg` was drawn for this page, so there are no rights of others in it.

## Setup, once
The page is a Netlify project of its own, and maschek.hu passes the address on to it. All files are under `/imagemap/` in both, so the page works the same on Netlify's address and in previews.

1. In Netlify, add a project from the GitHub repository `maschek/imgmap`. `netlify.toml` has all settings. Pull requests get a preview.
2. Check the page at `https://PROJECT.netlify.app/imagemap/`.
3. In the repository of maschek.hu, delete `content/imagemap/` and add this **after** the other redirects in `netlify.toml`, because the first match counts:

   ```toml
   [[redirects]]
     from = "/imagemap/*"
     to = "https://PROJECT.netlify.app/imagemap/:splat"
     status = 200
     force = true
   ```

   The redirects above it (`download`, `license`, `purchase`, `donate`...) stay as they are.

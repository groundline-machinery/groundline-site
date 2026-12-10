# Groundline Machinery — website source

The complete source of groundlinemachinery.com: the five pages, the content
files, the images and the admin panel.

## Layout

    src/pages/     the five pages (index, equipment, attachments, sell, contact)
    content/       what the admin panel edits: one JSON file per machine,
                   attachment or page
    images/        every photo, served from /images/...
    admin/         Decap CMS at /admin (config.yml + index.html)
    build.mjs      builds dist/ from the above (Node 22, no dependencies)
    netlify.toml   build command and publish directory

## Build

    node build.mjs

Writes `dist/`: the pages with the equipment and attachment listings injected,
a detail page per machine at /equipment/<slug>.html, a page per entry in
content/pages at /p/<slug>.html, plus admin/, images/, robots.txt and
sitemap.xml.

## Editing without the admin panel

Every listing is one JSON file in content/. Add a file, rebuild, deploy. The
admin panel at /admin does the same thing through a form and commits for you.

## Deploying

Netlify project `groundline-machinery`, built from this repository on every
push to main (build command `node build.mjs`, publish directory `dist`).

# Groundline admin — content model and rendering rules

Prepared 2026-12-10. Nothing here is live yet.

## Files

```
content/equipment/<slug>.json      one file per machine
content/attachments/<slug>.json    one file per attachment
content/pages/<slug>.json          one file per extra page
images/                            every uploaded photo (public path /images/...)
src/pages/*.html                   the five approved pages (design untouched)
admin/                             the CMS (Decap) at /admin
build.mjs                          turns content into dist/ (plain Node, no dependencies)
```

The build writes `dist/`: the five pages with listings injected, a detail page per
item, a page per entry in `content/pages`, `admin/`, `images/`, `robots.txt`,
`sitemap.xml`. A bad entry makes the build fail loudly instead of publishing
half a page; Netlify then keeps the previous deploy live.

## Equipment — fields the person fills

| Field | Type | Required | Notes |
|---|---|---|---|
| Title | text | yes | "2019 CAT 320 Excavator". Also becomes the URL slug. |
| Category | pick one | no | Dump Truck, Bulldozer, Grader, Wheel Loader, Excavator, Telehandler, Other |
| Make | text | no | CAT, Komatsu, Volvo, JCB |
| Model | text | no | 320, D65PX-18 |
| Year | number | no | 1950–2030 |
| Hours | number | no | shown as "6,400 h" |
| Condition | pick one | no | Excellent / Good / Fair / Needs work |
| Price | text | no | "$118,000" or "Call for price" (free text so he can write anything) |
| Location | text | no | "Houston, TX" |
| Status | pick one | no | Available / Reserved / Sold. Sold items disappear from the site. |
| Photos | image list | no | first photo is the card image and the detail-page hero |
| Description | markdown | no | blank line between paragraphs, `## Heading`, `- bullet`, `**bold**`, `[text](https://link)` |
| Date added | date | yes | used for ordering, newest first |

## Attachments — fields

Title, Type (Bucket / Thumb / Hammer / Blade / Other), Fits which machine,
Condition, Price, Location, Status, Photos, Description, Date added.

## Pages — fields

Title, small line above the title (eyebrow), intro sentence, page text (markdown),
show on the site (on/off). Every published page gets `/p/<slug>.html` and a link
in the footer of every page.

## How the equipment page renders a list

- The approved "Listings / Machines available now" section keeps its heading and
  intro. Under it, a grid: 3 cards across at desktop, 2 at tablet, 1 on phone
  (`auto-fill minmax(280px,1fr)`, so it fills whatever width it has).
- One card per item, sorted newest date first: 4:3 photo (cover crop), title,
  meta line "2019 · CAT 320 · 6,400 h", then price in amber-capped small caps
  ("Asking $118,000", or "Price / Ask for price" when the price is empty).
  A Reserved or Sold chip sits on the photo. No photo shows a quiet
  "PHOTO COMING" plate instead of a broken image.
- Clicking a card opens `/equipment/<slug>.html`: photo gallery (first photo big,
  up to 8 thumbnails), price, a spec list (make, model, year, hours, condition,
  location, status), the description, and an "Email about this machine" button
  that opens a mail to sales@ with the machine name in the subject.
- Attachments page: same grid, same card, under a new "Listings / Attachments
  available now" section placed between "What we supply" and "Fitment".

## Empty state

With no items, the grid is not rendered and the approved sentence stays exactly
as written: "No machines are listed here yet. Tell us what you need and we source
it to order." (attachments: "No attachments are listed here yet. Tell us the
machine it has to fit and we come back with what is available."). No empty boxes,
no broken layout — verified by screenshot.

## Design

Only two things were added to the approved design: a block of listing/detail CSS
appended inside the existing `<style>` (same tokens: charcoal #1A1D20, amber
#F2A81D, the same borders and type), and the footer page links. The five pages
otherwise stay byte-identical. No external assets; the only outside request is
the Decap script on /admin, which is a tool page, not part of the design.

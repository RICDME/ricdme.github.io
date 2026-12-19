# Old address: forwarding page

The DME&T Office moved from `https://daniyal9394dme.github.io/DME/` to `https://ricdme.github.io/`.

These three files go in a repository named `DME` in the old account (`daniyal9394DME`), published with GitHub Pages
(Settings → Pages → Deploy from a branch → `main`, folder `/ (root)`):

- `index.html` and `404.html`: send every old link to the same page at the new address, keeping everything after it
  (`?obs=1`, `?tfb=…`, `#pgt-…`), so QR codes on posters and links already sent on WhatsApp keep working.
- `sw.js`: replaces the app's old service worker on phones and computers that installed the app, empties its stored
  copies and opens the new address.

Keep this repository for at least a year, until old QR codes and links are no longer in use.

# Semester Final Project: Fadi's Web Project

A responsive static site built with HTML5, CSS3 and JavaScript for a full-stack web course.

## What is in here

- `index.html` - landing page
- `form.html` - contact form with client-side validation and no page reload
- `gallery.html` - image showcase
- `nav.html` - navigation markup kept as a separate file (it is not injected automatically)
- `css/style.css` - layout and theme
- `javascript/script.js` - dark-mode toggle and form handling
- `README.md` - this file

The form writes submitted values with `textContent`, so input is never interpreted as HTML. The dark-mode choice is saved in `localStorage`.

## How to run

Open `index.html` directly, or serve the folder locally:

```bash
python -m http.server 8000
```

Then open http://localhost:8000.

## Author

Fadi Abu Saleh

## License

MIT. See `LICENSE`.

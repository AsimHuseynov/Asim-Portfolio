# Asim Huseynov — Portfolio

Personal portfolio website for Asim Huseynov, a Computer Engineering student. The site uses HTML, CSS, and JavaScript and can be hosted on GitHub Pages without a build step. The About page loads a pinned Three.js ES module from jsDelivr.

## Pages

- **Home** (`index.html`) — name, major, a short introduction, a profile photo placeholder, and a link to Projects.
- **About** (`about.html`) — an interactive 3D personal universe with a profile-photo Sun and five planet panels: Education, Skills, Qualifications, Activities, and Interests. A static CSS scene remains available when WebGL cannot start.
- **Projects** (`projects.html`) — navigation placeholder. Project details come in a later phase.

## Project structure

```
index.html
about.html
projects.html
css/styles.css
css/about-universe.css
js/main.js
js/about-universe.js
assets/favicon.svg
assets/profile-photo.png
```

## Preview locally

Serve the project over HTTP so the About page's ES modules can load. For example, run `python -m http.server 8000` from the project root and open `http://localhost:8000/about.html`. No packages need to be installed.

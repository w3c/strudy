---
Title: Wrong Web IDL type for URLs in Container Timing API
Tracked: 'https://github.com/w3c/container-timing/issues/105'
Repo: 'https://github.com/w3c/container-timing'
---

While crawling [Container Timing API](https://w3c.github.io/container-timing/), wrong Web IDL type for URLs:
* [ ] `attribute url` in interface `ContentfulPaint` uses `DOMString` instead of the [recommended `USVString` for URLs](https://w3ctag.github.io/design-principles/#idl-string-types)
* [ ] `attribute url` in interface `ContentfulPaint` uses `DOMString` instead of the [recommended `USVString` for URLs](https://w3ctag.github.io/design-principles/#idl-string-types)

<sub>Cc @tidoust</sub>

<sub>This issue was detected and reported semi-automatically by [Strudy](https://github.com/w3c/strudy/) based on data collected in [webref](https://github.com/w3c/webref/).</sub>

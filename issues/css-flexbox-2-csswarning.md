---
Title: '[css-flexbox-2] Warning in CSS Flexible Box Layout Module Level 2'
Tracked: 'The definitions have been integrated in css-display-4, so this is more informative. The previous table that extends `display` is actually flagged with an "informative" class and skipped by the crawler. There is no way to make extraction skip purely informative definitions though.'
Repo: 'https://github.com/w3c/csswg-drafts'
---

While crawling [CSS Flexible Box Layout Module Level 2](https://drafts.csswg.org/css-flexbox-2/), the following constructs triggered a warning:
* [ ] value [`flex`](https://drafts.csswg.org/css-flexbox-2/#valdef-display-flex) for `display` - Dangling value
* [ ] value [`inline-flex`](https://drafts.csswg.org/css-flexbox-2/#valdef-display-inline-flex) for `display` - Dangling value

<sub>This issue was detected and reported semi-automatically by [Strudy](https://github.com/w3c/strudy/) based on data collected in [webref](https://github.com/w3c/webref/).</sub>

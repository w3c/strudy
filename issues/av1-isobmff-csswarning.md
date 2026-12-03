---
Title: Warning in AV1 Codec ISO Media File Format Binding
Tracked: https://github.com/AOMediaCodec/av1-isobmff/issues/184
Repo: 'https://github.com/AOMediaCodec/av1-isobmff'
---

While crawling [AV1 Codec ISO Media File Format Binding](https://aomediacodec.github.io/av1-isobmff/), the following constructs triggered a warning:
* [ ] value [`av01`](https://aomediacodec.github.io/av1-isobmff/#valdef-isobmff-brand-av01) for `ISOBMFF Brand` - Dangling value
* [ ] value [`av01`](https://aomediacodec.github.io/av1-isobmff/#valdef-av1sampleentry-av01) for `AV1SampleEntry` - Dangling value
* [ ] value [`av1m`](https://aomediacodec.github.io/av1-isobmff/#valdef-av1multiframesamplegroupentry-av1m) for `AV1MultiFrameSampleGroupEntry` - Dangling value
* [ ] value [`av1M`](https://aomediacodec.github.io/av1-isobmff/#valdef-av1metadatasamplegroupentry-av1m) for `AV1MetadataSampleGroupEntry` - Dangling value

<sub>This issue was detected and reported semi-automatically by [Strudy](https://github.com/w3c/strudy/) based on data collected in [webref](https://github.com/w3c/webref/).</sub>

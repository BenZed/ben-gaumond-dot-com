---
title: Scribbles and Ink
order: 1
artwork:
  label: scribbles
  accent: '& ink.'
recordings:
  pbs-scribbles-ink-s1:
    url: https://pbskids.org/scribblesandink/in-and-out
    src: ./scribbles-and-ink-1.mp4
    poster: ./scribbles-and-ink-1.webp
    width: 576
    height: 370
  pbs-scribbles-ink-s2:
    url: https://pbskids.org/scribblesandink/far-and-away
    src: ./scribbles-and-ink-2.mp4
    poster: ./scribbles-and-ink-2.webp
    width: 576
    height: 370
---

Two drawing games for PBS KIDS, with a different engineering challenge in each release.

:::screen

## Challenge

In and Out had to run across a wide range of devices. Far and Away needed to make it easier for artists to create more content.

## Contribution

For In and Out, I worked around the engine editor's asset serialization constraints so we could load assets dynamically and manage memory at runtime. For Far and Away, we rewrote the original codebase around reusable behaviors and built editor tools so artists could add content themselves.

## Outcome

Both games shipped. I set up Google Analytics for Far and Away and used it to report to PBS KIDS on how the game was being played.

:::

::preview[In and Out]{position="pbs-scribbles-ink-s1"}

::preview[Far and Away]{position="pbs-scribbles-ink-s2"}

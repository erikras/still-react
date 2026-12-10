# @still-react/trmnl

Still's first target backend, with `renderToMarkup`, TRMNL Framework HTML
serialization and validation, and archive upload.

```bash
pnpm add @still-react/react @still-react/trmnl
```

```tsx
import { Screen, Text } from "@still-react/react";
import { renderToMarkup } from "@still-react/trmnl";

const html = renderToMarkup(
  <Screen>
    <Text>Hello, TRMNL</Text>
  </Screen>,
);
```

`renderToMarkup` is exported by this target package, not `@still-react/core`.

## Props and Framework classes

Every prop either compiles to a class TRMNL's Framework defines or is
reported. Nothing is emitted that the Framework CSS would ignore.

- Pixel values compile to the Framework class of exactly that size, never the
  nearest one. Padding, margin, and offsets use the Framework's 4 px scale
  (`padding={24}` is `p--6`); widths and heights are exact up to 128 px
  (`w--[64px]`) and on the scale above that; gaps and radii are exact up to
  50 px. A value with no exact class throws, naming the nearest values that
  have one, so `padding={10}` asks for 8 or 12. Numeric text sizes throw for
  the same reason: TRMNL sizes type by name.
- Unset `align`, `justify`, and `gap` behave as in CSS flexbox: children
  stretch across, pack at the start, and touch, instead of the Framework's
  centered, 10 px apart defaults. Every layout and flex container states all
  three.
- `flex` grows from zero, like CSS `flex: 1`, so siblings split the space
  evenly; `grow` grows from the content's own size.
- A `Box` with `gap`, `align`, or `justify` becomes a flex column.
- A `Screen` whose only child is a `Row` or `Column` emits one layout in that
  direction, carrying the child's padding, gap, alignment, and paint. It
  stays a flex child when the layout cannot carry them, such as a
  `space-between` justify or padding on both.
- Borders draw the Framework `outline` on all four sides, in black or, for
  `borderColor="dark"`, gray: dotted on 1-bit screens and solid on 2- and
  4-bit ones, always with 8 px corners. `light` and `white` borders are
  reported.
- Props the Framework cannot express, such as `letterSpacing` or a
  `Divider` `thickness`, leave the markup unchanged. Pass `onWarning` to hear
  about them:

```tsx
renderToMarkup(<Dashboard />, {
  onWarning: ({ message }) => console.warn(message),
});
```

`still dev` shows these warnings in the terminal and under the preview, and
`still validate` prints them.

See the [GitHub repository](https://github.com/erikras/react-trmnl). Licensed under MIT.

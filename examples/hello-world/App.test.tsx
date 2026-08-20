import { createElement } from "react";
import { describe, expect, it } from "vitest";
import {
  renderToLayout,
  renderToMarkup,
  renderToTree,
} from "@react-trmnl/core";
import {
  Box,
  Column,
  Divider,
  Image,
  Row,
  Screen,
  Text,
} from "@react-trmnl/primitives";
import App from "./App.js";

describe("hello-world example", () => {
  it("renders public primitives to Private Plugin markup", () => {
    expect(
      renderToMarkup(
        createElement(
          Screen,
          null,
          createElement(Text, null, "Hello TRMNL"),
        ),
      ),
    ).toBe(`<div class="layout layout--col">
  <span class="text--base">Hello TRMNL</span>
</div>`);
  });

  it("renders the public Screen and Text primitives through the custom reconciler", () => {
    expect(renderToTree(createElement(App))).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "Hello TRMNL" }],
    });
  });

  it("renders the public Box, Row, and Column primitives", () => {
    function Composition() {
      return (
        <Screen>
          <Box>
            <Column>
              <Row>
                <Text>A</Text>
                <Text>B</Text>
              </Row>
            </Column>
          </Box>
        </Screen>
      );
    }

    expect(renderToTree(createElement(Composition))).toEqual({
      kind: "screen",
      children: [
        {
          kind: "box",
          children: [
            {
              kind: "column",
              children: [
                {
                  kind: "row",
                  children: [
                    { kind: "text", text: "A" },
                    { kind: "text", text: "B" },
                  ],
                },
              ],
            },
          ],
        },
      ],
    });
  });

  it("forwards layout props from the public container primitives", () => {
    function LayoutComposition() {
      return (
        <Screen padding={10}>
          <Row width="50%" height={40} gap={5} align="center">
            <Box width={10} height={10} />
            <Column width={20} height={20} />
          </Row>
        </Screen>
      );
    }

    expect(
      renderToLayout(createElement(LayoutComposition), {
        width: 100,
        height: 80,
      }),
    ).toMatchObject({
      layout: { x: 0, y: 0, width: 100, height: 80 },
      children: [
        {
          kind: "row",
          layout: { x: 10, y: 10, width: 40, height: 40 },
          children: [
            { kind: "box", layout: { x: 10, y: 25, width: 10, height: 10 } },
            { kind: "column", layout: { x: 25, y: 20, width: 20, height: 20 } },
          ],
        },
      ],
    });
  });

  it("forwards text layout and typography props", () => {
    function StyledText() {
      return (
        <Screen>
          <Text
            width={150}
            size={20}
            weight={700}
            lineHeight={24}
            letterSpacing={1}
            maxLines={2}
            overflow="ellipsis"
          >
            A long title
          </Text>
        </Screen>
      );
    }

    expect(renderToTree(createElement(StyledText)).children[0]).toEqual({
      kind: "text",
      text: "A long title",
      props: {
        width: 150,
        size: 20,
        weight: 700,
        lineHeight: 24,
        letterSpacing: 1,
        maxLines: 2,
        overflow: "ellipsis",
      },
    });
  });

  it("renders Divider and forwards SVG visual props", () => {
    function VisualComposition() {
      return (
        <Screen background="white">
          <Box
            width={100}
            height={40}
            background="light"
            borderColor="black"
            borderWidth={2}
            borderRadius={4}
            overflow="hidden"
          />
          <Divider color="dark" thickness={2} marginY={5} />
          <Text color="dark">Label</Text>
        </Screen>
      );
    }

    const element = createElement(VisualComposition);

    expect(renderToTree(element)).toEqual({
      kind: "screen",
      props: { background: "white" },
      children: [
        {
          kind: "box",
          props: {
            width: 100,
            height: 40,
            background: "light",
            borderColor: "black",
            borderWidth: 2,
            borderRadius: 4,
            overflow: "hidden",
          },
          children: [],
        },
        {
          kind: "divider",
          props: { color: "dark", thickness: 2, marginY: 5 },
        },
        {
          kind: "text",
          text: "Label",
          props: { color: "dark" },
        },
      ],
    });
    expect(renderToLayout(element).children[1]).toMatchObject({
      kind: "divider",
      layout: { x: 0, y: 45, width: 800, height: 2 },
    });
  });

  it("renders Image and forwards local source, fit, and layout props", () => {
    function ImageComposition() {
      return (
        <Screen>
          <Image src="./avatar.png" width={96} height={96} fit="cover" />
        </Screen>
      );
    }

    const element = createElement(ImageComposition);

    expect(renderToTree(element)).toEqual({
      kind: "screen",
      children: [
        {
          kind: "image",
          props: {
            src: "./avatar.png",
            width: 96,
            height: 96,
            fit: "cover",
          },
        },
      ],
    });
    expect(renderToLayout(element).children[0]).toMatchObject({
      kind: "image",
      layout: { x: 0, y: 0, width: 96, height: 96 },
    });
  });
});

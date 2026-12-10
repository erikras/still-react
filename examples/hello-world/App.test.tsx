import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToTree } from "@still-react/core";
import { renderToMarkup } from "@still-react/trmnl";
import {
  Box,
  Column,
  Divider,
  Image,
  Row,
  Screen,
  Text,
} from "@still-react/react";
import App from "./App.js";

describe("hello-world example", () => {
  it("renders public primitives to Private Plugin markup", () => {
    expect(
      renderToMarkup(
        createElement(
          Screen,
          null,
          createElement(Text, null, "Hello Still"),
        ),
      ),
    ).toBe(`<div class="layout layout--col layout--stretch-cross layout--justify-start gap--none">
  <span class="text--base">Hello Still</span>
</div>`);
  });

  it("renders the public Screen and Text primitives through the custom reconciler", () => {
    expect(renderToTree(createElement(App))).toEqual({
      kind: "screen",
      children: [{ kind: "text", text: "Hello Still" }],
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

  it("forwards host layout props from the public container primitives", () => {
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

    expect(renderToTree(createElement(LayoutComposition))).toEqual({
      kind: "screen",
      props: { padding: 10 },
      children: [
        {
          kind: "row",
          props: { width: "50%", height: 40, gap: 5, align: "center" },
          children: [
            {
              kind: "box",
              props: { width: 10, height: 10 },
              children: [],
            },
            {
              kind: "column",
              props: { width: 20, height: 20 },
              children: [],
            },
          ],
        },
      ],
    });
  });

  it("forwards text layout and typography props", async () => {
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

    const tree = await renderToTree(createElement(StyledText));

    expect(tree.children[0]).toEqual({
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

  it("renders Divider and forwards visual props", () => {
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
  });

  it("renders Image and forwards its source, fit, and host props", () => {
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
  });
});

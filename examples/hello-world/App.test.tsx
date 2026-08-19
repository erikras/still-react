import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToLayout, renderToTree } from "@react-trmnl/core";
import { Box, Column, Row, Screen, Text } from "@react-trmnl/primitives";
import App from "./App.js";

describe("hello-world example", () => {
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
});

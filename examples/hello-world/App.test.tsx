import { createElement } from "react";
import { describe, expect, it } from "vitest";
import { renderToTree } from "@react-trmnl/core";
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
});

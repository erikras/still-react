import { renderToTree } from "@still-react/core";
import type { ReactElement } from "react";
import { serializeMarkup } from "./markup/serialize.js";

export function renderToMarkup(element: ReactElement): string | Promise<string> {
  const tree = renderToTree(element);
  return tree instanceof Promise
    ? tree.then(serializeMarkup)
    : serializeMarkup(tree);
}

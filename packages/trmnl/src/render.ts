import { renderToTree, type ScreenNode } from "@still-react/core";
import type { ReactElement } from "react";
import { serializeMarkup } from "./markup/serialize.js";
import { unsupportedProps, type MarkupWarning } from "./markup/unsupported.js";

export interface RenderToMarkupOptions {
  /** Called for each prop the TRMNL target ignores. Output is unaffected. */
  onWarning?: (warning: MarkupWarning) => void;
}

export function renderToMarkup(
  element: ReactElement,
  options: RenderToMarkupOptions = {},
): string | Promise<string> {
  const tree = renderToTree(element);
  return tree instanceof Promise ? tree.then(finish) : finish(tree);

  function finish(screen: ScreenNode): string {
    const markup = serializeMarkup(screen);
    if (options.onWarning !== undefined) {
      for (const warning of unsupportedProps(screen)) {
        options.onWarning(warning);
      }
    }
    return markup;
  }
}

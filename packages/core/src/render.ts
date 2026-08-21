import type { ReactElement, ReactNode } from "react";
import type { ScreenNode } from "./host/types.js";
import { serializeMarkup } from "./markup/serialize.js";
import { renderWithReconciler } from "./reconciler/renderer.js";

type AsyncFunctionComponent = (props: unknown) => Promise<ReactNode>;
type AsyncRoot = ReactElement<unknown, AsyncFunctionComponent>;

export function renderToTree(
  element: ReactElement,
): ScreenNode | Promise<ScreenNode> {
  if (isAsyncRoot(element)) {
    return renderAsyncRoot(element);
  }

  return renderWithReconciler(element);
}

export function renderToMarkup(element: ReactElement): string | Promise<string> {
  const tree = renderToTree(element);
  return tree instanceof Promise ? tree.then(serializeMarkup) : serializeMarkup(tree);
}

function isAsyncRoot(element: ReactElement): element is AsyncRoot {
  return (
    typeof element.type === "function" &&
    element.type.constructor.name === "AsyncFunction"
  );
}

async function renderAsyncRoot(element: AsyncRoot): Promise<ScreenNode> {
  const resolved = await element.type(element.props);
  return renderWithReconciler(resolved);
}

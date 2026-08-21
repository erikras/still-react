const CLASS_ATTRIBUTE = /\sclass\s*=\s*(?:"([^"]*)"|'([^']*)')/gu;

export function validateFrameworkMarkup(markup: string): void {
  const classAttributes = [...markup.matchAll(CLASS_ATTRIBUTE)].map(
    (match) => ({
      index: match.index as number,
      tokens: match.slice(1).flatMap((classValue) =>
        classValue === undefined
          ? []
          : classValue.split(/\s+/u).filter(Boolean),
      ),
    }),
  );
  const classTokens = classAttributes.flatMap(({ tokens }) => tokens);

  if (classTokens.filter((token) => token === "layout").length > 1) {
    throw new Error(
      "Framework forbids nested layouts. Nested Row and Column must compile to flex inside a single layout.",
    );
  }

  const layoutAttribute = classAttributes.find(({ tokens }) =>
    tokens.includes("layout"),
  );
  if (
    layoutAttribute !== undefined &&
    titleBarIsInsideLayout(markup, layoutAttribute.index, classAttributes)
  ) {
    throw new Error("Framework forbids a title_bar inside a layout.");
  }

  if (classTokens.some(isPlatformWrapperClass)) {
    throw new Error(
      "Framework plugin markup must not emit view, mashup, or screen wrappers; the platform provides those.",
    );
  }
}

function titleBarIsInsideLayout(
  markup: string,
  layoutAttributeIndex: number,
  classAttributes: { index: number; tokens: string[] }[],
): boolean {
  const layoutStart = markup.lastIndexOf("<div", layoutAttributeIndex);
  const layoutEnd = matchingDivEnd(markup, layoutStart);
  return classAttributes.some(
    ({ index, tokens }) =>
      tokens.includes("title_bar") &&
      index >= layoutStart &&
      index < layoutEnd,
  );
}

function matchingDivEnd(markup: string, layoutStart: number): number {
  const divTag = /<\/?div\b[^>]*>/giu;
  let layoutEnd = markup.length;
  let depth = 0;
  for (const match of markup.slice(layoutStart).matchAll(divTag)) {
    depth += match[0].startsWith("</") ? -1 : 1;
    if (depth === 0) {
      layoutEnd = layoutStart + (match.index as number);
      break;
    }
  }
  return layoutEnd;
}

function isPlatformWrapperClass(token: string): boolean {
  return (
    token === "view" ||
    token.startsWith("view--") ||
    token === "mashup" ||
    token.startsWith("mashup--") ||
    token === "mashup-cell" ||
    token === "screen" ||
    token.startsWith("screen--")
  );
}

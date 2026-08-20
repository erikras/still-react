const CLASS_ATTRIBUTE = /\sclass\s*=\s*(?:"([^"]*)"|'([^']*)')/gu;

export function validateFrameworkMarkup(markup: string): void {
  const classTokens = [...markup.matchAll(CLASS_ATTRIBUTE)].flatMap(
    ([, ...classValues]) =>
      classValues.flatMap((classValue) =>
        classValue === undefined
          ? []
          : classValue.split(/\s+/u).filter(Boolean),
      ),
  );

  if (classTokens.filter((token) => token === "layout").length > 1) {
    throw new Error(
      "Framework forbids nested layouts. Nested Row and Column must compile to flex inside a single layout.",
    );
  }

  if (classTokens.includes("title_bar")) {
    throw new Error("Framework forbids a title_bar inside a layout.");
  }

  if (classTokens.some(isPlatformWrapperClass)) {
    throw new Error(
      "Framework plugin markup must not emit view, mashup, or screen wrappers; the platform provides those.",
    );
  }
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

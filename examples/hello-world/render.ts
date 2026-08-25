import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToMarkup } from "@still-react/trmnl";
import App from "./App.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, "../../out");

async function main() {
  const element = createElement(App);
  const markup = await renderToMarkup(element);

  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, "hello-still.html"), `${markup}\n`, "utf8");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

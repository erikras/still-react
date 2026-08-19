import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToPng, renderToSvg } from "@react-trmnl/core";
import App from "./App.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.resolve(here, "../../out");

async function main() {
  // Once implemented this writes ../../out/hello-trmnl.svg and .png
  const element = createElement(App);
  const svg = await renderToSvg(element);
  const png = await renderToPng(element);

  await mkdir(outDir, { recursive: true });
  await writeFile(path.join(outDir, "hello-trmnl.svg"), svg, "utf8");
  await writeFile(path.join(outDir, "hello-trmnl.png"), png);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

import type { ReactElement } from "react";
import Reconciler from "react-reconciler";
import { LegacyRoot } from "react-reconciler/constants.js";
import { serializeTree } from "../host/serializeTree.js";
import type { RootContainer, ScreenNode } from "../host/types.js";
import type { SyncReconciler } from "./compatibility.js";
import { hostConfig } from "./hostConfig.js";

const reconciler = Reconciler(hostConfig as never) as unknown as SyncReconciler<RootContainer>;

export function renderWithReconciler(element: ReactElement): ScreenNode {
  const rootContainer: RootContainer = { kind: "root", children: [] };
  let renderError: unknown;
  const captureError = (error: unknown) => {
    renderError ??= error;
  };
  const root = reconciler.createContainer(
    rootContainer,
    LegacyRoot,
    null,
    false,
    null,
    "react-trmnl-",
    captureError,
    captureError,
    captureError,
    null,
  );

  reconciler.updateContainerSync(element, root, null, null);
  reconciler.flushSyncWork();

  if (renderError !== undefined) {
    throw renderError;
  }

  return serializeTree(rootContainer);
}

import type { ReactNode } from "react";

type ReconcilerErrorHandler = (error: unknown, errorInfo: unknown) => void;

/**
 * react-reconciler's public types lag its experimental runtime API. Keeping the
 * small version-sensitive surface here prevents those details from spreading
 * through the renderer. Revisit this adapter whenever react-reconciler changes.
 */
export interface SyncReconciler<Container> {
  createContainer(
    containerInfo: Container,
    tag: number,
    hydrationCallbacks: null,
    isStrictMode: boolean,
    concurrentUpdatesByDefaultOverride: null,
    identifierPrefix: string,
    onUncaughtError: ReconcilerErrorHandler,
    onCaughtError: ReconcilerErrorHandler,
    onRecoverableError: ReconcilerErrorHandler,
    transitionCallbacks: null,
  ): unknown;
  updateContainerSync(
    element: ReactNode,
    container: unknown,
    parentComponent: null,
    callback: null,
  ): void;
  flushSyncWork(): void;
}

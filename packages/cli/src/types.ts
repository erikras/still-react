export interface RenderedMarkup {
  durationMs: number;
  logs?: string;
  markup: string;
}

export interface WorkerRequest {
  entryPath: string;
}

export type WorkerResponse =
  | {
      type: "success";
      durationMs: number;
      markup: string;
    }
  | {
      type: "error";
      message: string;
      stack?: string;
    };

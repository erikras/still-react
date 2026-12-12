export interface RenderedMarkup {
  durationMs: number;
  logs?: string;
  markup: string;
  /** Each screen's markup when the entry exports an array; markup is the first. */
  screens?: string[];
  /** Props the TRMNL target ignored. */
  warnings?: string[];
}

export interface WorkerRequest {
  entryPath: string;
}

export type WorkerResponse =
  | {
      type: "success";
      durationMs: number;
      markup: string;
      screens?: string[];
      warnings?: string[];
    }
  | {
      type: "error";
      message: string;
      stack?: string;
    };

export interface HostRequest {
  type: "render";
  id: number;
  entryPath: string;
  generation: number;
}

export type HostResponse =
  | { type: "ready" }
  | {
      type: "success";
      id: number;
      durationMs: number;
      importMs: number;
      markup: string;
      screens?: string[];
      warnings: string[];
    }
  | {
      type: "error";
      id: number;
      message: string;
      stack?: string;
    };

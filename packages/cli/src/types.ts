/** Where the data of the Still Cloud hooks a render called came from. */
export interface CloudData {
  /** Hooks that showed real data. */
  live: string[];
  /** Hooks that showed made-up data. */
  sampled: string[];
  /** Why the account's data is not showing. */
  problem?: string;
}

export interface RenderedMarkup {
  /** Set when the entry called @still-react/cloud hooks. */
  cloud?: CloudData;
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
  /** Whether Still Cloud hooks may show made-up data. */
  samples: boolean;
}

export type WorkerResponse =
  | {
      type: "success";
      cloud?: CloudData;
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
  samples: boolean;
}

export type HostResponse =
  | { type: "ready" }
  | {
      type: "success";
      id: number;
      cloud?: CloudData;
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

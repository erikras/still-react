import type {
  DeviceProfile,
  DitherMode,
  LaidOutScreenNode,
  PngColorMode,
  ScreenNode,
} from "@react-trmnl/core";

export type OutputFormat = "png" | "svg";

export interface CliRenderOptions {
  colorMode?: PngColorMode;
  debug?: boolean;
  device: DeviceProfile;
  dither?: DitherMode;
  threshold?: number;
}

export interface RenderedFrame {
  debugSvg: string;
  durationMs: number;
  layout: LaidOutScreenNode;
  logs?: string;
  png: Buffer;
  svg: string;
  tree: ScreenNode;
}

export interface WorkerRequest {
  entryPath: string;
  options: CliRenderOptions;
}

export type WorkerResponse =
  | {
      type: "success";
      debugSvg: string;
      durationMs: number;
      layout: LaidOutScreenNode;
      png: string;
      svg: string;
      tree: ScreenNode;
    }
  | {
      type: "error";
      message: string;
      stack?: string;
    };

export type HostType = "screen" | "text";

export type RootContainer = {
  kind: "root";
  children: HostInstance[];
};

export type ScreenInstance = {
  kind: "screen";
  children: HostChild[];
};

export type TextInstance = {
  kind: "text";
  children: HostChild[];
};

export type RawTextInstance = {
  kind: "raw-text";
  text: string;
};

export type HostInstance = ScreenInstance | TextInstance;
export type HostChild = HostInstance | RawTextInstance;

export type ScreenNode = {
  kind: "screen";
  children: TextNode[];
};

export type TextNode = {
  kind: "text";
  text: string;
};

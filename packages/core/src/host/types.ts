export type HostType = "screen" | "box" | "row" | "column" | "text";

export type HostProps = Record<string, unknown>;

export type RootContainer = {
  kind: "root";
  children: HostInstance[];
};

type ContainerInstance<Kind extends Exclude<HostType, "text">> = {
  kind: Kind;
  props: HostProps;
  children: HostChild[];
};

export type ScreenInstance = ContainerInstance<"screen">;
export type BoxInstance = ContainerInstance<"box">;
export type RowInstance = ContainerInstance<"row">;
export type ColumnInstance = ContainerInstance<"column">;

export type TextInstance = {
  kind: "text";
  props: HostProps;
  children: HostChild[];
};

export type RawTextInstance = {
  kind: "raw-text";
  text: string;
};

export type HostInstance =
  | ScreenInstance
  | BoxInstance
  | RowInstance
  | ColumnInstance
  | TextInstance;
export type HostChild = HostInstance | RawTextInstance;

type SerializedProps = {
  props?: HostProps;
};

export type ScreenNode = SerializedProps & {
  kind: "screen";
  children: ContainerChildNode[];
};

export type BoxNode = SerializedProps & {
  kind: "box";
  children: ContainerChildNode[];
};

export type RowNode = SerializedProps & {
  kind: "row";
  children: ContainerChildNode[];
};

export type ColumnNode = SerializedProps & {
  kind: "column";
  children: ContainerChildNode[];
};

export type TextNode = SerializedProps & {
  kind: "text";
  text: string;
};

export type ContainerNode = ScreenNode | BoxNode | RowNode | ColumnNode;
export type ContainerChildNode = BoxNode | RowNode | ColumnNode | TextNode;
export type HostNode = ContainerNode | TextNode;

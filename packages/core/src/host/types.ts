export type HostType =
  | "screen"
  | "box"
  | "row"
  | "column"
  | "text"
  | "image"
  | "divider";

export type HostProps = Record<string, unknown>;

export type RootContainer = {
  kind: "root";
  children: HostInstance[];
};

type ChildBearingInstance<
  Kind extends Exclude<HostType, "text" | "image">
> = {
  kind: Kind;
  props: HostProps;
  children: HostChild[];
};

export type ScreenInstance = ChildBearingInstance<"screen">;
export type BoxInstance = ChildBearingInstance<"box">;
export type RowInstance = ChildBearingInstance<"row">;
export type ColumnInstance = ChildBearingInstance<"column">;
export type DividerInstance = ChildBearingInstance<"divider">;

export type TextInstance = {
  kind: "text";
  props: HostProps;
  children: HostChild[];
};

export type ImageInstance = {
  kind: "image";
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
  | TextInstance
  | ImageInstance
  | DividerInstance;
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

export type ImageNode = SerializedProps & {
  kind: "image";
};

export type DividerNode = SerializedProps & {
  kind: "divider";
};

export type ContainerNode = ScreenNode | BoxNode | RowNode | ColumnNode;
export type ContainerChildNode =
  | BoxNode
  | RowNode
  | ColumnNode
  | TextNode
  | ImageNode
  | DividerNode;
export type HostNode = ContainerNode | TextNode | ImageNode | DividerNode;

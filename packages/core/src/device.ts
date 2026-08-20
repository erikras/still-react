export interface DeviceProfile {
  readonly id: string;
  readonly width: number;
  readonly height: number;
  readonly pixelRatio: number;
  readonly colorMode:
    | { readonly type: "mono"; readonly bits: 1 }
    | { readonly type: "grayscale"; readonly bits: 2 };
  /** Default screen luminance from 0 (black) to 255 (white). */
  readonly background: number;
}

export function assertDeviceProfile(
  device: DeviceProfile,
): asserts device is DeviceProfile {
  if (typeof device.id !== "string" || device.id.trim().length === 0) {
    throw new Error("Device profile id must not be empty.");
  }
  if (
    !Number.isSafeInteger(device.width) ||
    device.width <= 0 ||
    !Number.isSafeInteger(device.height) ||
    device.height <= 0
  ) {
    throw new Error("Device width and height must be positive integers.");
  }
  if (!Number.isFinite(device.pixelRatio) || device.pixelRatio <= 0) {
    throw new Error("Device pixelRatio must be a finite number greater than zero.");
  }
  const colorMode = device.colorMode as
    | { type?: unknown; bits?: unknown }
    | null
    | undefined;
  if (
    colorMode === null ||
    colorMode === undefined ||
    ((colorMode.type !== "mono" || colorMode.bits !== 1) &&
      (colorMode.type !== "grayscale" || colorMode.bits !== 2))
  ) {
    throw new Error("Device colorMode must be 1-bit mono or 2-bit grayscale.");
  }
  if (
    !Number.isInteger(device.background) ||
    device.background < 0 ||
    device.background > 255
  ) {
    throw new Error("Device background must be an integer from 0 to 255.");
  }
}

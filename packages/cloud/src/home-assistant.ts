import { liveText, mapLiveArray } from "./live.js";
import type { CloudValue, HomeAssistantEntity } from "./types.js";

export async function fetchHomeAssistant(
  entities: readonly HomeAssistantEntity[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly HomeAssistantEntity[]> {
  return mapLiveArray(entities, toHomeAssistantEntity);
}

function toHomeAssistantEntity(value: unknown): HomeAssistantEntity | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<HomeAssistantEntity>;
  const entityId = liveText(item.entityId);
  if (!entityId) {
    return null;
  }
  return {
    entityId,
    state: liveText(item.state) ?? "",
    friendlyName: liveText(item.friendlyName, entityId) ?? entityId,
  };
}

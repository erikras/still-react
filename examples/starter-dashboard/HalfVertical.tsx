import { Column, Divider, Screen, Text } from "@react-trmnl/primitives";
import { projectStatus } from "./status.js";

export default function HalfVertical() {
  return (
    <Screen background="white" padding={16} gap="small" title="react-trmnl">
      <Text size="small" weight={700} letterSpacing={2} color="dark">
        NEXT
      </Text>
      <Divider color="black" thickness={2} />
      <Column grow={1} justify="center" gap={8}>
        <Text size="large" weight={700}>
          {projectStatus.next}
        </Text>
        <Text size="small" color="dark">
          {projectStatus.updated}
        </Text>
      </Column>
    </Screen>
  );
}

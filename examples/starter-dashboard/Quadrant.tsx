import { Column, Divider, Screen, Text } from "@react-trmnl/primitives";
import { projectStatus } from "./status.js";

export default function Quadrant() {
  return (
    <Screen background="white" padding={12} gap="small">
      <Text size="small" weight={700} letterSpacing={2}>
        NOW
      </Text>
      <Divider color="black" thickness={2} />
      <Column grow={1} justify="center">
        <Text size="base" weight={700}>
          {projectStatus.now}
        </Text>
      </Column>
    </Screen>
  );
}

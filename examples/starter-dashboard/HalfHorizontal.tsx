import { Column, Divider, Row, Screen, Text } from "@react-trmnl/primitives";
import { projectStatus } from "./status.js";

export default function HalfHorizontal() {
  return (
    <Screen background="white" padding={16} gap="small" title="react-trmnl">
      <Row align="center" justify="space-between">
        <Text size="base" weight={700} letterSpacing={2}>
          NOW
        </Text>
        <Text size="small" color="dark">
          HALF H
        </Text>
      </Row>
      <Divider color="black" thickness={2} />
      <Column grow={1} justify="center" gap={6}>
        <Text size="large" weight={700}>
          {projectStatus.now}
        </Text>
        <Text size="small" color="dark">
          Next: {projectStatus.next}
        </Text>
      </Column>
    </Screen>
  );
}

import { Column, Divider, Row, Screen, Text } from "@react-trmnl/primitives";
import { projectStatus } from "./status.js";

export default function Dashboard() {
  return (
    <Screen
      background="white"
      padding={24}
      gap="medium"
      title="react-trmnl"
      subtitle={projectStatus.updated}
    >
      <Row align="center" justify="space-between">
        <Text size="large" weight={700} letterSpacing={2}>
          PROJECT STATUS
        </Text>
        <Text size="base" color="dark">
          800 x 480
        </Text>
      </Row>

      <Divider color="black" thickness={2} />

      <Row grow={1} gap="large">
        <Column grow={1} gap="small">
          <Text size="small" weight={700} letterSpacing={2} color="dark">
            NOW
          </Text>
          <Text size="xlarge" weight={700} lineHeight={36}>
            {projectStatus.now}
          </Text>
        </Column>
        <Divider color="black" thickness={2} />
        <Column grow={1} gap="small">
          <Text size="small" weight={700} letterSpacing={2} color="dark">
            NEXT
          </Text>
          <Text size="xlarge" weight={700} lineHeight={36}>
            {projectStatus.next}
          </Text>
        </Column>
      </Row>

      <Divider color="black" thickness={1} />

      <Column gap={6}>
        <Text size="small" weight={700} letterSpacing={2} color="dark">
          LATER
        </Text>
        <Text size="base" color="dark">
          {projectStatus.later}
        </Text>
      </Column>

      <Row justify="space-between" gap="small">
        {projectStatus.shipped.map((item) => (
          <Text key={item} size="small" color="dark">
            {item}
          </Text>
        ))}
      </Row>
    </Screen>
  );
}

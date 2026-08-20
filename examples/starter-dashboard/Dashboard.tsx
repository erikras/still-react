import { Column, Divider, Row, Screen, Text } from "@react-trmnl/primitives";

export default function Dashboard() {
  return (
    <Screen background="white" padding={32} gap="large">
      <Row align="center" justify="space-between">
        <Text size="large" weight={700} letterSpacing={2}>
          REACT TRMNL
        </Text>
        <Text size="base">STARTER</Text>
      </Row>

      <Divider color="black" thickness={2} />

      <Column grow={1} justify="center" gap={12}>
        <Text size="xxxlarge" weight={700} lineHeight={58}>
          Your dashboard starts here.
        </Text>
        <Text size="large" color="dark">
          Edit examples/starter-dashboard/Dashboard.tsx and save.
        </Text>
      </Column>

      <Row justify="space-between">
        <Text size="base">Live preview enabled</Text>
        <Text size="base" weight={700}>
          800 x 480
        </Text>
      </Row>
    </Screen>
  );
}

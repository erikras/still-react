import { Column, Divider, Row, Screen, Text } from "@react-trmnl/primitives";

export default function Dashboard() {
  return (
    <Screen background="#ffffff" padding={32} gap={20}>
      <Row align="center" justify="space-between">
        <Text size={20} weight={700} letterSpacing={2}>
          REACT TRMNL
        </Text>
        <Text size={16}>STARTER</Text>
      </Row>

      <Divider color="#111111" thickness={2} />

      <Column grow={1} justify="center" gap={12}>
        <Text size={54} weight={700} lineHeight={58}>
          Your dashboard starts here.
        </Text>
        <Text size={22} color="#555555">
          Edit examples/starter-dashboard/Dashboard.tsx and save.
        </Text>
      </Column>

      <Row justify="space-between">
        <Text size={16}>Live preview enabled</Text>
        <Text size={16} weight={700}>
          800 × 480
        </Text>
      </Row>
    </Screen>
  );
}

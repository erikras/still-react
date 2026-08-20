import { Column, Divider, Row, Screen, Text } from "@react-trmnl/primitives";

export default function HalfHorizontal() {
  return (
    <Screen
      align="stretch"
      background="white"
      gap="medium"
      padding={16}
    >
      <Row>
        <Column grow={1} gap={8} justify="space-between">
          <Row align="center" justify="space-between">
            <Text size="large" weight={700}>
              REACT TRMNL
            </Text>
            <Text size="small">HALF HORIZONTAL</Text>
          </Row>
          <Divider color="black" thickness={2} />
          <Column gap={4} justify="center" grow={1}>
            <Text size="xlarge" weight={700}>
              A focused dashboard band.
            </Text>
            <Text size="base" color="dark">
              Compact status, readable at a glance.
            </Text>
          </Column>
        </Column>
        <Divider color="black" thickness={2} />
        <Column align="end" justify="space-between">
          <Text size="small">STARTER</Text>
          <Text size="large" weight={700}>
            800 x 240
          </Text>
        </Column>
      </Row>
    </Screen>
  );
}

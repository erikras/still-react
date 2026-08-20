import { Box, Column, Divider, Row, Screen, Text } from "@react-trmnl/primitives";

export default function Quadrant() {
  return (
    <Screen background="white" gap={8} padding={12}>
      <Row align="center" justify="space-between">
        <Text size="base" weight={700}>
          REACT TRMNL
        </Text>
        <Text size="small">QUADRANT</Text>
      </Row>

      <Divider color="black" thickness={2} />

      <Row align="stretch" gap={8} grow={1}>
        <Column grow={1} justify="center">
          <Text size="small" color="dark">
            STATUS
          </Text>
          <Text size="xlarge" weight={700}>
            READY
          </Text>
        </Column>
        <Box background="light" borderRadius="small" padding={8}>
          <Column align="end" justify="center">
            <Text size="small">STARTER</Text>
            <Text size="base" weight={700}>
              400 x 240
            </Text>
          </Column>
        </Box>
      </Row>
    </Screen>
  );
}

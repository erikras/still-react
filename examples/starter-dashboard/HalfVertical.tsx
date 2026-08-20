import { Box, Column, Divider, Row, Screen, Text } from "@react-trmnl/primitives";

export default function HalfVertical() {
  return (
    <Screen background="white" gap="medium" padding={20}>
      <Row align="center" justify="space-between">
        <Text size="large" weight={700}>
          REACT TRMNL
        </Text>
        <Text size="small">HALF VERTICAL</Text>
      </Row>

      <Divider color="black" thickness={2} />

      <Column gap={8} grow={1} justify="center">
        <Text size="xxlarge" weight={700}>
          Your day, stacked clearly.
        </Text>
        <Text size="base" color="dark">
          A narrow layout for one useful signal.
        </Text>
        <Box background="light" borderRadius="small" padding={12}>
          <Row align="center" justify="space-between">
            <Text size="base">FOCUS</Text>
            <Text size="xlarge" weight={700}>
              READY
            </Text>
          </Row>
        </Box>
      </Column>

      <Row justify="space-between">
        <Text size="small">STARTER</Text>
        <Text size="base" weight={700}>
          400 x 480
        </Text>
      </Row>
    </Screen>
  );
}

import { Column, Divider, Row, Screen, Text } from "@react-trmnl/primitives";
import { projectStatus } from "./status.js";

const GITHUB_REPO_URL = "https://api.github.com/repos/erikras/react-trmnl";
const GITHUB_TIMEOUT_MS = 2500;
const GITHUB_OFFLINE = "github: offline";

type GitHubRepoJson = {
  stargazers_count?: number;
  pushed_at?: string;
};

async function GitHubFooter() {
  const label = await loadGitHubFooterLabel();
  return (
    <Row>
      <Text size="small" color="dark">
        {label}
      </Text>
    </Row>
  );
}

async function loadGitHubFooterLabel(): Promise<string> {
  try {
    const response = await fetch(GITHUB_REPO_URL, {
      headers: { Accept: "application/vnd.github+json" },
      signal: AbortSignal.timeout(GITHUB_TIMEOUT_MS),
    });
    if (!response.ok) {
      return GITHUB_OFFLINE;
    }
    const data = (await response.json()) as GitHubRepoJson;
    const stars = data.stargazers_count;
    const pushed = typeof data.pushed_at === "string" ? data.pushed_at.slice(0, 10) : "";
    if (typeof stars !== "number" || pushed.length !== 10) {
      return GITHUB_OFFLINE;
    }
    return `github: ${stars} stars  pushed ${pushed}`;
  } catch {
    return GITHUB_OFFLINE;
  }
}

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

      <GitHubFooter />
    </Screen>
  );
}

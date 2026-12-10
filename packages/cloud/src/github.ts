import { REQUEST_TIMEOUT_MS, cloudFetch } from "./request.js";
import { asciiSanitize } from "./sanitize.js";
import { liveId, liveText, liveTimestamp, mapLiveArray } from "./live.js";
import type { CloudValue, GitHubNotification, GitHubSource, PullRequest } from "./types.js";

const GITHUB_GRAPHQL_ENDPOINT = "https://api.github.com/graphql";
const DEFAULT_PER_PAGE = 10;

interface GitHubGraphQLResponse {
  data?: unknown;
  errors?: unknown;
}

interface GitHubGraphQLPullRequest {
  number?: unknown;
  title?: unknown;
  isDraft?: unknown;
  reviewDecision?: unknown;
  repository?: unknown;
}

interface GitHubGraphQLData {
  search?: unknown;
}

interface GitHubGraphQLSearch {
  nodes?: unknown;
}

interface GitHubGraphQLRepository {
  name?: unknown;
}

const GITHUB_PULL_REQUESTS_QUERY = `
  query DeskPullRequests($query: String!, $first: Int!) {
    search(query: $query, type: ISSUE, first: $first) {
      nodes {
        ... on PullRequest {
          number
          title
          isDraft
          reviewDecision
          repository {
            name
          }
        }
      }
    }
  }
`;

export async function fetchPullRequests(
  source: GitHubSource,
  cloud: CloudValue | null = null,
): Promise<readonly PullRequest[]> {
  const response = await cloudFetch(cloud)(GITHUB_GRAPHQL_ENDPOINT, {
    method: "POST",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${source.token}`,
      "Content-Type": "application/json",
      "User-Agent": "@still-react/cloud",
    },
    body: JSON.stringify({
      query: GITHUB_PULL_REQUESTS_QUERY,
      variables: {
        query: source.search.replaceAll("+", " "),
        first: source.perPage ?? DEFAULT_PER_PAGE,
      },
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) {
    throw new Error(`GitHub request failed with ${response.status}`);
  }

  const payload = (await response.json()) as GitHubGraphQLResponse;
  if (Array.isArray(payload.errors) && payload.errors.length > 0) {
    throw new Error("GitHub GraphQL returned errors");
  }
  const data = payload.data as GitHubGraphQLData | undefined;
  const search = data?.search as GitHubGraphQLSearch | undefined;
  if (!Array.isArray(search?.nodes)) {
    throw new Error("GitHub returned an invalid pull request search result");
  }

  return search.nodes
    .map(toPullRequest)
    .filter((pullRequest): pullRequest is PullRequest => pullRequest !== null);
}

function toPullRequest(value: unknown): PullRequest | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }

  const item = value as GitHubGraphQLPullRequest;
  const repository = item.repository as GitHubGraphQLRepository | undefined;
  if (
    typeof item.number !== "number" ||
    !Number.isInteger(item.number) ||
    typeof item.title !== "string" ||
    typeof repository?.name !== "string"
  ) {
    return null;
  }

  const repositoryName = asciiSanitize(repository.name);
  if (!repositoryName) {
    return null;
  }

  return {
    number: item.number,
    title: asciiSanitize(item.title) || "Untitled pull request",
    repository: repositoryName,
    state: pullRequestState(item.isDraft, item.reviewDecision),
  };
}

function pullRequestState(
  isDraft: unknown,
  reviewDecision: unknown,
): PullRequest["state"] {
  if (isDraft === true) return "draft";
  switch (reviewDecision) {
    case "CHANGES_REQUESTED":
      return "changes";
    case "APPROVED":
      return "approved";
    case "REVIEW_REQUIRED":
      return "review";
    default:
      return "ready";
  }
}

export async function fetchLivePullRequests(
  pullRequests: readonly PullRequest[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly PullRequest[]> {
  return mapLiveArray(pullRequests, toLivePullRequest);
}

function toLivePullRequest(value: unknown): PullRequest | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<PullRequest>;
  if (typeof item.number !== "number" || !Number.isInteger(item.number) || item.number <= 0) {
    return null;
  }
  const title = liveText(item.title, "Untitled pull request");
  const repository = liveText(item.repository);
  const state =
    item.state === "draft" ||
    item.state === "review" ||
    item.state === "changes" ||
    item.state === "approved" ||
    item.state === "ready"
      ? item.state
      : "ready";
  if (!title || !repository) {
    return null;
  }
  return { number: item.number, title, repository, state };
}

export async function fetchGitHubNotifications(
  notifications: readonly GitHubNotification[] | null | undefined,
  _cloud: CloudValue | null = null,
): Promise<readonly GitHubNotification[]> {
  return mapLiveArray(notifications, toGitHubNotification);
}

function toGitHubNotification(value: unknown): GitHubNotification | null {
  if (typeof value !== "object" || value === null) {
    return null;
  }
  const item = value as Partial<GitHubNotification>;
  const id = liveId(item.id);
  const title = liveText(item.title, "Untitled notification");
  const repository = liveText(item.repository);
  const reason = liveText(item.reason, "subscribed");
  const type = liveText(item.type, "Notice");
  const updatedAt = liveTimestamp(item.updatedAt) ?? "";
  if (!id || !title || !repository || !reason || !type) {
    return null;
  }
  return { id, title, repository, reason, type, updatedAt };
}

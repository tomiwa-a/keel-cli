/* eslint-disable @typescript-eslint/no-explicit-any */
export interface PrWebhookMetadata {
  owner: string;
  repo: string;
  number: number;
  title: string;
  body: string;
  branchName: string;
  commitSha: string;
  action: string;
}

/**
 * Parses a GitHub pull_request webhook event payload and extracts relevant metadata.
 */
export function parsePullRequestWebhook(payload: any): PrWebhookMetadata | null {
  if (!payload || !payload.pull_request || !payload.repository) {
    return null;
  }

  const { pull_request, repository, action } = payload;
  const owner = repository.owner?.login || '';
  const repo = repository.name || '';
  const number = pull_request.number;
  const title = pull_request.title || '';
  const body = pull_request.body || '';
  const branchName = pull_request.head?.ref || '';
  const commitSha = pull_request.head?.sha || '';

  if (!owner || !repo || !number) {
    return null;
  }

  return {
    owner,
    repo,
    number,
    title,
    body,
    branchName,
    commitSha,
    action: action || '',
  };
}

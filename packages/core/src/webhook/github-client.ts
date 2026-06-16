export interface GitHubFile {
  filename: string;
  status: string;
}

/**
 * Fetches the list of changed files for a pull request from GitHub's REST API.
 */
export async function fetchPrChangedFiles(
  owner: string,
  repo: string,
  prNumber: number,
  token?: string,
  apiBaseUrl: string = 'https://api.github.com',
): Promise<string[]> {
  const url = `${apiBaseUrl}/repos/${owner}/${repo}/pulls/${prNumber}/files?per_page=100`;
  const headers: Record<string, string> = {
    Accept: 'application/vnd.github.v3+json',
    'User-Agent': 'Keel-App',
  };

  if (token) {
    headers['Authorization'] = `token ${token}`;
  }

  const response = await fetch(url, { headers });
  if (!response.ok) {
    const errorText = await response.text().catch(() => '');
    throw new Error(
      `Failed to fetch PR files from GitHub API: ${response.status} ${response.statusText}. ${errorText}`,
    );
  }

  const files = (await response.json()) as GitHubFile[];
  return files.map((f) => f.filename);
}

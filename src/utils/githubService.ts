import { accountStorage } from '../accountVault';
import { GitHubUser, GitHubRepo, GitHubPushPayload } from '../types';
import { credentialAttachmentPath } from './attachmentPolicy';

const TOKEN_STORAGE_KEY = 'ming_github_token';
const USER_STORAGE_KEY = 'ming_github_user';
const LAST_REPO_KEY = 'ming_github_last_repo';
export const PROTECTED_GITHUB_EXPORT = 'Protected export: remove credentials before continuing.';

// A narrow local guard against accidental credential publication. It is not
// a complete secret scanner and never sends or logs matching strings.
export function containsLikelyGitHubExportCredential(text: string): boolean {
  return /AIza[\w-]{35}|\bAQ\.[A-Za-z0-9_-]{30,}|\bgh[pousr]_[A-Za-z0-9]{30,}|\bgithub_pat_[A-Za-z0-9_]{40,}|\bsb_secret_[A-Za-z0-9_-]{20,}|-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----/.test(text);
}
function protectedExport(text:string, token:string):boolean {
  const key=token.trim();
  return containsLikelyGitHubExportCredential(text) || (key.length>=8 && text.includes(key));
}
function encodedRepoFile(owner: string, repo: string, path: string): string | null {
  if (!/^[A-Za-z0-9-]+$/.test(owner) || !/^[A-Za-z0-9_.-]+$/.test(repo) || repo === '.' || repo === '..') return null;
  const segments = path.split('/');
  if (segments.some(s => !s || s === '.' || s === '..' || /[\\\u0000-\u001f\u007f]/.test(s))) return null;
  try { return `https://api.github.com/repos/${owner}/${repo}/contents/${segments.map(encodeURIComponent).join('/')}`; }
  catch { return null; }
}

/**
 * Safely encode Unicode strings (including Uyghur, emoji, special chars) to base64
 */
export function unicodeToBase64(str: string): string {
  try {
    const bytes = new TextEncoder().encode(str);
    let binary = '';
    const len = bytes.byteLength;
    for (let i = 0; i < len; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    return btoa(binary);
  } catch {
    return btoa(unescape(encodeURIComponent(str)));
  }
}

/**
 * Get stored GitHub Personal Access Token from browser accountStorage
 */
export function getStoredGitHubToken(): string {
  try {
    return accountStorage.getItem(TOKEN_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

/**
 * Save GitHub Personal Access Token
 */
export function setStoredGitHubToken(token: string): void {
  try {
    accountStorage.setItem(TOKEN_STORAGE_KEY, token.trim());
  } catch {
    console.error('Failed to store GitHub authorization');
  }
}

/**
 * Remove stored GitHub Token and cached user
 */
export function clearStoredGitHubData(): void {
  try {
    accountStorage.removeItem(TOKEN_STORAGE_KEY);
    accountStorage.removeItem(USER_STORAGE_KEY);
    accountStorage.removeItem(LAST_REPO_KEY);
  } catch (e) {
    console.error('Failed to clear GitHub data:', e);
  }
}

/**
 * Get stored cached GitHub User
 */
export function getStoredGitHubUser(): GitHubUser | null {
  try {
    const data = accountStorage.getItem(USER_STORAGE_KEY);
    return data ? JSON.parse(data) : null;
  } catch {
    return null;
  }
}

/**
 * Save cached GitHub User
 */
export function setStoredGitHubUser(user: GitHubUser | null): void {
  try {
    if (user) {
      accountStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    } else {
      accountStorage.removeItem(USER_STORAGE_KEY);
    }
  } catch (e) {
    console.error('Failed to store GitHub user:', e);
  }
}

/**
 * Get stored last selected repository name
 */
export function getStoredLastRepo(): string {
  try {
    return accountStorage.getItem(LAST_REPO_KEY) || '';
  } catch {
    return '';
  }
}

/**
 * Set stored last selected repository name
 */
export function setStoredLastRepo(repo: string): void {
  try {
    accountStorage.setItem(LAST_REPO_KEY, repo);
  } catch (e) {
    console.error('Failed to store last repo:', e);
  }
}

/**
 * Verify Personal Access Token and return authenticated user
 */
export async function verifyGitHubToken(token: string): Promise<{ success: boolean; user?: GitHubUser; error?: string }> {
  if (!token || !token.trim()) {
    return { success: false, error: 'Token is empty' };
  }

  const cleanToken = token.trim();
  try {
    const response = await fetch('https://api.github.com/user', {
      redirect: 'error', cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${cleanToken}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      return {
        success: false,
        error: err.message || `GitHub error: HTTP ${response.status}`,
      };
    }

    const data = await response.json();
    const user: GitHubUser = {
      login: data.login,
      id: data.id,
      avatar_url: data.avatar_url,
      name: data.name,
      html_url: data.html_url,
      public_repos: data.public_repos,
      bio: data.bio,
    };

    setStoredGitHubToken(cleanToken);
    setStoredGitHubUser(user);

    return { success: true, user };
  } catch (err: any) {
    return { success: false, error: err.message || 'Network error connecting to GitHub' };
  }
}

/**
 * Fetch repositories for the authenticated user
 */
export async function fetchUserRepos(token: string): Promise<{ success: boolean; repos: GitHubRepo[]; error?: string }> {
  try {
    const response = await fetch('https://api.github.com/user/repos?per_page=100&sort=updated', {
      redirect: 'error', cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token.trim()}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      return { success: false, repos: [], error: err.message || `HTTP ${response.status}` };
    }

    const data = await response.json();
    const repos: GitHubRepo[] = data.map((r: any) => ({
      id: r.id,
      name: r.name,
      full_name: r.full_name,
      private: r.private,
      html_url: r.html_url,
      description: r.description,
      default_branch: r.default_branch || 'main',
      updated_at: r.updated_at,
    }));

    return { success: true, repos };
  } catch (err: any) {
    return { success: false, repos: [], error: err.message };
  }
}

/**
 * Create a new repository for the authenticated user
 */
export async function createGitHubRepo(
  token: string,
  name: string,
  isPrivate: boolean = true,
  description: string = 'Created via Ming Yardamqim AI Studio'
): Promise<{ success: boolean; repo?: GitHubRepo; error?: string }> {
  if ([name, description].some(text=>protectedExport(text,token))) {
    return { success: false, error: PROTECTED_GITHUB_EXPORT };
  }
  try {
    const response = await fetch('https://api.github.com/user/repos', {
      method: 'POST',
      redirect: 'error', cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token.trim()}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        name: name.trim(),
        private: isPrivate,
        description: description.trim(),
        auto_init: true, // Creates initial commit with README so main branch exists immediately
      }),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      return { success: false, error: err.message || `HTTP ${response.status}` };
    }

    const r = await response.json();
    const repo: GitHubRepo = {
      id: r.id,
      name: r.name,
      full_name: r.full_name,
      private: r.private,
      html_url: r.html_url,
      description: r.description,
      default_branch: r.default_branch || 'main',
    };

    return { success: true, repo };
  } catch (err: any) {
    return { success: false, error: err.message };
  }
}

/**
 * Check if a file already exists in repository to obtain its sha
 */
async function getExistingFileSha(
  token: string,
  owner: string,
  repo: string,
  path: string,
  branch: string
): Promise<string | null> {
  try {
    const cleanPath = path.replace(/^\/+/, '');
    const endpoint = encodedRepoFile(owner, repo, cleanPath);
    if (!endpoint) return null;
    const res = await fetch(`${endpoint}?${new URLSearchParams({ref:branch})}`, {
      redirect: 'error', cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token.trim()}`,
        'X-GitHub-Api-Version': '2022-11-28',
      },
    });

    if (res.ok) {
      const data = await res.json();
      return data.sha || null;
    }
    return null;
  } catch {
    return null;
  }
}

/**
 * Push or update a file on GitHub
 */
export async function pushCodeToGitHub(
  payload: GitHubPushPayload
): Promise<{ success: boolean; url?: string; commitSha?: string; error?: string }> {
  const token = payload.token || getStoredGitHubToken();
  if (!token) {
    return { success: false, error: 'GitHub Token is required' };
  }

  const owner = payload.owner.trim();
  const repo = payload.repo.trim();
  const branch = payload.branch?.trim() || 'main';
  const cleanPath = payload.path.replace(/^\/+/, '').trim();
  const commitMessage = payload.message.trim() || 'feat: add code generated by Ming Yardamqim';
  const endpoint = encodedRepoFile(owner, repo, cleanPath);
  if (!endpoint || /[\u0000-\u001f\u007f]/.test(branch)) return { success: false, error: 'Invalid repository, branch or file path' };
  if (credentialAttachmentPath(cleanPath) || [cleanPath, payload.content, commitMessage, branch].some(text=>protectedExport(text,token))) {
    return { success: false, error: PROTECTED_GITHUB_EXPORT };
  }

  try {
    // 1. Check if file already exists so we can pass sha for update
    let existingSha = payload.sha;
    if (!existingSha) {
      existingSha = (await getExistingFileSha(token, owner, repo, cleanPath, branch)) || undefined;
    }

    // 2. Encode content to Base64
    const base64Content = unicodeToBase64(payload.content);

    // 3. Send PUT request
    const body: any = {
      message: commitMessage,
      content: base64Content,
      branch: branch,
    };
    if (existingSha) {
      body.sha = existingSha;
    }

    const response = await fetch(endpoint, {
      redirect: 'error', cache: 'no-store',
      method: 'PUT',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${token.trim()}`,
        'X-GitHub-Api-Version': '2022-11-28',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const err = await response.json().catch(() => ({}));
      return {
        success: false,
        error: err.message || `Failed to commit file: HTTP ${response.status}`,
      };
    }

    const result = await response.json();
    const fileHtmlUrl = result.content?.html_url || `https://github.com/${owner}/${repo}/blob/${branch}/${cleanPath}`;
    const commitSha = result.commit?.sha;

    // Save last used repo
    setStoredLastRepo(owner + '/' + repo);

    return {
      success: true,
      url: fileHtmlUrl,
      commitSha: commitSha,
    };
  } catch (err: any) {
    return {
      success: false,
      error: err.message || 'Network error pushing to GitHub',
    };
  }
}

/**
 * Detect file extension from language tag
 */
export function detectFileExtension(language: string, defaultName: string = 'index'): string {
  const l = (language || '').toLowerCase().trim();
  const base = defaultName.replace(/\.[a-zA-Z0-9]+$/, '');

  switch (l) {
    case 'python':
    case 'py':
      return `${base}.py`;
    case 'typescript':
    case 'ts':
      return `${base}.ts`;
    case 'react':
    case 'tsx':
      return `${base}.tsx`;
    case 'jsx':
      return `${base}.jsx`;
    case 'javascript':
    case 'js':
      return `${base}.js`;
    case 'html':
    case 'htm':
      return `${base}.html`;
    case 'css':
      return `${base}.css`;
    case 'sql':
      return `${base}.sql`;
    case 'json':
      return `${base}.json`;
    case 'markdown':
    case 'md':
      return `${base}.md`;
    case 'c':
      return `${base}.c`;
    case 'cpp':
    case 'c++':
      return `${base}.cpp`;
    case 'java':
      return `${base}.java`;
    case 'go':
    case 'golang':
      return `${base}.go`;
    case 'rust':
    case 'rs':
      return `${base}.rs`;
    case 'php':
      return `${base}.php`;
    case 'shell':
    case 'bash':
    case 'sh':
      return `${base}.sh`;
    case 'yaml':
    case 'yml':
      return `${base}.yaml`;
    default:
      return `${base}.${l || 'txt'}`;
  }
}

/** Repos whose releases the server may look up with its GITHUB_TOKEN. */
const ALLOWED_OWNER = "darshan-regmi";

export function isAllowedRepo(repo: string): boolean {
  const [owner, name, ...rest] = repo.split("/");
  // "." and ".." are rejected because URL normalisation would rewrite the API path.
  return (
    rest.length === 0 &&
    owner.toLowerCase() === ALLOWED_OWNER &&
    /^[\w.-]+$/.test(name ?? "") &&
    name !== "." &&
    name !== ".."
  );
}

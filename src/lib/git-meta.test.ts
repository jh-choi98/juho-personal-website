import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { simpleGit } from "simple-git";
import { extractGitDates } from "./git-meta";

let repoDir: string;

beforeEach(() => {
  repoDir = mkdtempSync(join(tmpdir(), "git-meta-test-"));
});

afterEach(() => {
  rmSync(repoDir, { recursive: true, force: true });
});

async function initRepo(dir: string) {
  const git = simpleGit({ baseDir: dir });
  await git.init();
  await git.addConfig("user.email", "test@example.com");
  await git.addConfig("user.name", "Tester");
  await git.addConfig("commit.gpgsign", "false");
  return git;
}

describe("extractGitDates", () => {
  it("returns firstCommit < lastCommit when a file has two commits", async () => {
    const git = await initRepo(repoDir);
    const file = "post.md";
    const filepath = join(repoDir, file);

    writeFileSync(filepath, "# v1\n");
    await git.add(file);
    await git.commit("first");

    await new Promise((r) => setTimeout(r, 1100));

    writeFileSync(filepath, "# v2\n");
    await git.add(file);
    await git.commit("second");

    const out = await extractGitDates(file, repoDir);
    expect(out).not.toBe(null);
    expect(out!.firstCommit.getTime()).toBeLessThan(out!.lastCommit.getTime());
  });

  it("returns equal first and last commit dates for a single-commit file", async () => {
    const git = await initRepo(repoDir);
    const file = "post.md";
    writeFileSync(join(repoDir, file), "# only\n");
    await git.add(file);
    await git.commit("only");

    const out = await extractGitDates(file, repoDir);
    expect(out).not.toBe(null);
    expect(out!.firstCommit.getTime()).toBe(out!.lastCommit.getTime());
  });

  it("returns null for a file that has no git history", async () => {
    await initRepo(repoDir);
    writeFileSync(join(repoDir, "untracked.md"), "# untracked\n");

    const out = await extractGitDates("untracked.md", repoDir);
    expect(out).toBe(null);
  });
});

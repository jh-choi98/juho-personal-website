import { simpleGit } from "simple-git";

export async function extractGitDates(
  filepath: string,
  repoDir: string
): Promise<{ firstCommit: Date; lastCommit: Date } | null> {
  try {
    const git = simpleGit({ baseDir: repoDir });
    const log = await git.log({
      file: filepath,
      format: { hash: "%H", date: "%aI" },
    });
    const entries = [...log.all];
    if (entries.length === 0) return null;

    const sorted = entries
      .slice()
      .sort(
        (a, b) =>
          new Date(a.date).getTime() - new Date(b.date).getTime()
      );
    return {
      firstCommit: new Date(sorted[0].date),
      lastCommit: new Date(sorted[sorted.length - 1].date),
    };
  } catch {
    return null;
  }
}

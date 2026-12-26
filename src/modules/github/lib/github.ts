import type { Calendar } from "@/modules/dashboard/lib/metrics";
import { env } from "@/env";
import { Octokit } from "octokit";
import { auth } from "@/lib/auth";
import prisma from "@/lib/db";
import { headers } from "next/headers";
import { publicationLookup } from "./worker-github";
import type { RemoveHook } from "@/modules/repository/lib/connections";
import { githubCredential } from "./credential";

export const getGithubToken = async () => {
  try {
    if (env.NEXT_PUBLIC_DEMO_MODE === "true") {
      return "demo_token";
    }
    const session = await auth.api.getSession({
      headers: await headers(),
    });
    if (!session) {
      throw new Error("No valid session found");
    }
    return await githubCredential(prisma, session.user.id);
  } catch (err) {
    console.log(err);
    throw new Error("Failed to fetch github token");
  }
};

export async function fetchUserContribution(token: string, username: string) {
  if (env.NEXT_PUBLIC_DEMO_MODE === "true") {
    const weeks = [];
    const now = new Date();
    for (let w = 0; w < 52; w++) {
      const days = [];
      for (let d = 0; d < 7; d++) {
        const date = new Date(now);
        date.setDate(now.getDate() - (52 - w) * 7 - (6 - d));
        days.push({
          contributionCount: (w * 3 + d * 7) % 9,
          date: date.toISOString().split("T")[0],
          color: "#216e39",
        });
      }
      weeks.push({ contributionDays: days });
    }
    return {
      totalContributions: weeks
        .flatMap((w) => w.contributionDays)
        .reduce((sum, d) => sum + d.contributionCount, 0),
      weeks,
    };
  }

  const octokit = new Octokit({
    auth: token,
  });

  const query = `
        query($username: String!) {
            user(login: $username) {
            contributionsCollection {
                contributionCalendar {
                totalContributions
                weeks {
                    contributionDays {
                        contributionCount
                        date
                        color
                        }
                    }
                }
            }
        }
    }`;

  try {
    const res = await octokit.graphql<{
      user: { contributionsCollection: { contributionCalendar: Calendar } };
    }>(query, { username });
    return res.user.contributionsCollection.contributionCalendar;
  } catch (err) {
    console.log(err);
    throw new Error("Failed to fetch user contribution");
  }
}

export const getRepositories = async (
  page: number,
  perPage: number,
  userId: string,
) => {
  try {
    if (env.NEXT_PUBLIC_DEMO_MODE === "true") {
      const dbRepos = await prisma.repository.findMany({
        where: { userId, disconnectedAt: null },
        take: perPage,
        skip: (page - 1) * perPage,
        orderBy: { updatedAt: "desc" },
      });
      return dbRepos.map((r) => ({
        id: Number(r.githubId),
        name: r.name,
        full_name: r.fullName,
        description: r.description,
        html_url: r.url,
        language: r.language,
        stargazers_count: Math.floor(Math.random() * 1000),
        topics: ["demo", "prism", "typescript"],
      }));
    }

    const token = await getGithubToken();
    const octokit = new Octokit({ auth: token });

    const { data } = await octokit.rest.repos.listForAuthenticatedUser({
      per_page: perPage,
      page: page,
      type: "owner",
      sort: "updated",
      direction: "desc",
    });
    return data;
  } catch (err) {
    console.log(err);
    throw new Error("Failed to fetch repositories");
  }
};

export async function hookRemover() {
  const client = new Octokit({ auth: await getGithubToken() });
  const remove: RemoveHook = async (
    owner: string,
    repo: string,
    hook_id: number,
  ) => {
    try {
      await client.rest.repos.deleteWebhook({ owner, repo, hook_id });
    } catch (error) {
      if ((error as { status?: number }).status !== 404) throw error;
      // A previous delete may have succeeded before the local commit failed.
      // Confirm hook-list access before treating a missing hook as removed.
      const hooks = await client.paginate(client.rest.repos.listWebhooks, {
        owner,
        repo,
        per_page: 100,
      });
      if (hooks.some((h) => h.id === hook_id)) throw error;
    }
  };
  remove.findPost = async (githubId, prNumber, id) => {
    const lookup = publicationLookup(client, githubId, prNumber);
    const marker = "<!-- prism-review:" + id + " -->";
    const inline = await lookup.findInline(marker);
    if (inline) return { inline: true, id: inline.id, url: inline.html_url };
    const comment = await lookup.find(marker);
    return comment
      ? { inline: false, id: comment.id, url: comment.html_url }
      : null;
  };
  return remove;
}

import type { SiteConfig } from "../lib/types";

export const site: SiteConfig = {
  name: "Juho Choi",
  email: "your.email@example.com",
  location: "City, Country",
  workStatus: "Open to NA SWE roles",
  social: {
    github: "https://github.com/jh-choi98",
    linkedin: null,
    twitter: null,
  },
  tagline: "I build the systems that make AI agents reliable in production.",
  taglineSecondary: null,
  experience: [],
  education: [],
  projects: [],
  categories: {
    engineering: {
      slug: "engineering",
      displayName: "Engineering",
      description: "Engineering notes on AI agents, harness design, and developer tools.",
    },
  },
  externalRepos: [
    {
      url: "https://github.com/jh-choi98/harness-patterns",
      category: "engineering",
      defaultTags: ["ai-ml", "agent-harness", "patterns"],
    },
  ],
  siteUrl: "https://juho-personal-website.pages.dev",
  siteRepoUrl: "https://github.com/jh-choi98/juho-personal-website",
  resumePdfPath: "/resume.pdf",
  analytics: { cloudflareToken: null },
};

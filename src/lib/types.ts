export type Heading = {
  depth: number;
  text: string;
  slug: string;
};

export type Post = {
  slug: string;
  category: string;
  source: "local" | "harness-patterns";

  title: string;
  summary: string;
  tags: string[];
  publishedAt: Date;
  updatedAt: Date | null;
  readingTime: number;

  body: string;
  html: string;
  headings: Heading[];

  editUrl: string;
};

export type CategoryMeta = {
  slug: string;
  displayName: string;
  description: string;
};

export type ExternalRepo = {
  url: string;
  category: string;
  defaultTags: string[];
};

export type Experience = {
  company: string;
  companyUrl?: string;
  role: string;
  period: string;
  impact: string[];
};

export type Education = {
  school: string;
  degree: string;
  period: string;
  notes?: string;
};

export type Project = {
  name: string;
  description: string;
  stack: string[];
  links: { github?: string; demo?: string; post?: string };
  thumbnail?: string;
};

export type SiteConfig = {
  name: string;
  email: string;
  location: string;
  workStatus: string;
  social: {
    github: string;
    linkedin: string | null;
    twitter: string | null;
  };

  tagline: string;
  taglineSecondary: string | null;
  taglineHighlight: string | null;

  about: string | null;
  aboutManifesto: string | null;
  currentlyDoing: string | null;

  experience: Experience[];
  education: Education[];
  projects: Project[];
  skills: Record<string, string[]> | null;

  categories: Record<string, CategoryMeta>;
  externalRepos: ExternalRepo[];

  siteUrl: string;
  siteRepoUrl: string;
  resumePdfPath: string;
  analytics: { cloudflareToken: string | null };
};

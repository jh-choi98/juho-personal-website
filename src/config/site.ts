import type { SiteConfig } from "../lib/types";

export const site: SiteConfig = {
  name: "Juho Choi",
  email: "juho.c98@gmail.com",
  location: "Waterloo, ON, Canada",
  workStatus: "Open to NA SWE roles",
  social: {
    github: "https://github.com/jh-choi98",
    linkedin: "https://www.linkedin.com/in/cjuho/",
    twitter: null,
  },
  tagline: "I build the systems that make AI agents predictable in production.",
  taglineSecondary: null,
  taglineHighlight: "predictable",
  about:
    "5th-year CS + BBA at Waterloo, five engineering roles deep. I've shipped payment infrastructure at Clearco, an AI market-research agent at QuadReal, and data pipelines at Eclipse Automation. On my own time, I wrote a disk-based database engine in Go from scratch. The thread: systems where retries don't lose money and agents don't drift in production. Mostly, I like shipping things people use.",
  aboutManifesto:
    "Most engineering happens in the messy middle: retries that lose money, agents that drift off-script, migrations that touch real users. That's where I build.",
  currentlyDoing: "Researching IoT systems at UW · documenting harness patterns",
  experience: [
    {
      company: "University of Waterloo, Mechanical Engineering Lab",
      role: "Research Assistant",
      period: "Apr 2026 – Present",
      impact: [
        "Supporting full-stack IoT monitoring platforms with real-time data visualization for research operations.",
      ],
    },
    {
      company: "Clearco",
      companyUrl: "https://clear.co",
      role: "Software Engineer",
      period: "Sep 2025 – Dec 2025",
      impact: [
        "Built an automated GoCardless mandate regeneration pipeline in Node.js, decoupling mandate recovery from payment retries to eliminate race conditions across concurrent payment flows.",
        "Engineered a targeted NSF ACH retry flow in TypeScript that preserved daily payment-processing windows and improved cash collection reliability.",
        "Shipped Prisma and PostgreSQL migrations and backfills that restored 600+ legacy records, corrected 16,000+ exchange-rate fields, and resolved 40+ billing discrepancies.",
      ],
    },
    {
      company: "Escape Platforms",
      role: "Software Engineer",
      period: "Apr 2025 – Jul 2025",
      impact: [
        "Built Node.js APIs backed by DynamoDB and caching to reduce latency for interactive map workflows in a real-time application.",
        "Set up GitHub Actions CI/CD for lint, test, and deploy on every PR, reducing release cycle time by over 80%.",
        "Owned end-to-end map feature delivery at a 9-person startup using Flutter and Mapbox; shipped real-time location search serving 100 users.",
      ],
    },
    {
      company: "QuadReal Property Group",
      companyUrl: "https://www.quadreal.com",
      role: "Software Engineer",
      period: "Jan 2025 – Apr 2025",
      impact: [
        "Reduced market-analysis time by 60% by designing and owning an AI market research agent with a Go backend and a React/TypeScript chat interface.",
        "Automated weekly analysis of 100+ market reports via Python, Tesseract OCR, and LlamaIndex, served through an internal AI platform.",
        "Accelerated site-selection decisions for 200 analysts across 1M+ properties by building 6 pages and 4 interactive maps with React, MapLibre, and deck.gl.",
      ],
    },
    {
      company: "Eclipse Automation",
      companyUrl: "https://www.eclipseautomation.com",
      role: "Data Engineer",
      period: "Jan 2024 – Apr 2024",
      impact: [
        "Automated PostgreSQL-to-dbt ELT reporting, eliminating 80% of manual work across 10K+ rows for 20+ analysts.",
      ],
    },
  ],
  education: [
    {
      school: "University of Waterloo",
      degree: "Bachelor of Computer Science",
      period: "Sep 2021 – Aug 2026",
    },
    {
      school: "Wilfrid Laurier University",
      degree: "Bachelor of Business Administration (Finance)",
      period: "Sep 2021 – Aug 2026",
    },
  ],
  skills: {
    Languages: ["Go", "TypeScript", "Python", "SQL"],
    Backend: ["Node.js", "NestJS", "Flask", "Django", "Prisma", "dbt"],
    Frontend: ["React", "Next.js", "Flutter", "Tailwind CSS"],
    Cloud: ["AWS", "GCP", "Docker", "GitHub Actions", "DynamoDB", "n8n"],
  },
  projects: [
    {
      name: "Disk-Based Database Engine",
      description:
        "A disk-based DB engine in Go with B+Tree indexes for O(log N) reads, crash recovery via copy-on-write and fsync, and a SQL parser supporting multi-table queries.",
      stack: ["Go", "B+Tree", "SQL"],
      links: {
        github: "https://github.com/jh-choi98/build-your-own-db-go",
      },
    },
    {
      name: "WAVE",
      description:
        "Full-stack daily journaling app with Google OAuth, localStorage draft auto-save, and chapter-level API caching; serves 40 active users.",
      stack: ["Next.js", "TypeScript", "PostgreSQL", "Drizzle"],
      links: {
        github: "https://github.com/jh-choi98/wave",
      },
    },
  ],
  categories: {
    engineering: {
      slug: "engineering",
      displayName: "Engineering",
      description:
        "Engineering notes on AI agents, harness design, and developer tools.",
    },
  },
  externalRepos: [
    {
      url: "https://github.com/jh-choi98/harness-patterns",
      category: "engineering",
      defaultTags: ["ai-ml", "agent-harness", "patterns"],
    },
  ],
  siteUrl: "https://juhochoi.me",
  siteRepoUrl: "https://github.com/jh-choi98/juho-personal-website",
  resumePdfPath: "/resume.pdf",
  analytics: { cloudflareToken: "3dff599acf7d42efa52e0f09028b37df" },
};

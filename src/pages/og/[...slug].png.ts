import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, resolve } from "node:path";
import satori from "satori";
import { Resvg } from "@resvg/resvg-js";
import { getCollection } from "astro:content";
import type { APIContext } from "astro";
import { site } from "../../config/site";
import type { Post } from "../../lib/types";

type OGEntry = {
  slug: string;
  title: string;
  category: string | null;
};

const here = dirname(fileURLToPath(import.meta.url));
const fontDir = resolve(
  here,
  "../../../node_modules/@fontsource/pretendard/files"
);

let cachedFonts: { regular: Buffer; bold: Buffer } | null = null;

async function loadFonts() {
  if (cachedFonts) return cachedFonts;
  const [regular, bold] = await Promise.all([
    readFile(resolve(fontDir, "pretendard-latin-400-normal.woff")),
    readFile(resolve(fontDir, "pretendard-latin-700-normal.woff")),
  ]);
  cachedFonts = { regular, bold };
  return cachedFonts;
}

async function loadEntries(): Promise<OGEntry[]> {
  const all = await getCollection("posts");
  const posts: OGEntry[] = all.map((entry) => {
    const p = entry.data as unknown as Post;
    return {
      slug: `${p.category}/${p.slug}`,
      title: p.title,
      category:
        site.categories[p.category]?.displayName ?? p.category,
    };
  });
  return [
    ...posts,
    { slug: "home", title: site.name, category: null },
  ];
}

export async function getStaticPaths() {
  const entries = await loadEntries();
  return entries.map((e) => ({
    params: { slug: e.slug },
    props: { entry: e },
  }));
}

export async function GET(context: APIContext) {
  const { entry } = context.props as { entry: OGEntry };
  const fonts = await loadFonts();

  const tree = {
    type: "div",
    props: {
      style: {
        width: "1200px",
        height: "630px",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        backgroundColor: "#191F28",
        padding: "72px",
        fontFamily: "Pretendard",
      },
      children: [
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              justifyContent: "flex-end",
              fontSize: "24px",
              color: "#6B7684",
              letterSpacing: "0.04em",
              textTransform: "uppercase",
            },
            children: entry.category ?? "",
          },
        },
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              fontSize: "80px",
              fontWeight: 700,
              color: "#FFFFFF",
              lineHeight: 1.15,
              letterSpacing: "-0.02em",
            },
            children: entry.title,
          },
        },
        {
          type: "div",
          props: {
            style: {
              display: "flex",
              justifyContent: "flex-end",
              fontSize: "28px",
              fontWeight: 700,
              color: "#FFFFFF",
            },
            children: site.name,
          },
        },
      ],
    },
  };

  const svg = await satori(tree as unknown as Parameters<typeof satori>[0], {
    width: 1200,
    height: 630,
    fonts: [
      {
        name: "Pretendard",
        data: fonts.regular,
        weight: 400,
        style: "normal",
      },
      {
        name: "Pretendard",
        data: fonts.bold,
        weight: 700,
        style: "normal",
      },
    ],
  });

  const png = new Resvg(svg, { fitTo: { mode: "width", value: 1200 } })
    .render()
    .asPng();

  return new Response(png, {
    headers: { "Content-Type": "image/png" },
  });
}

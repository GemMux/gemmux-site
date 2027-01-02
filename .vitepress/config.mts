import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import {
  defineConfig,
  type DefaultTheme,
  type HeadConfig,
  type SiteConfig,
} from "vitepress";
import { withMermaid } from "vitepress-plugin-mermaid";

// Single-point canonical origin constant (switch to https://gemmux.com here + wrangler.jsonc)
const SITE_ORIGIN = (
  process.env.SITE_ORIGIN?.trim() || "https://gemmux.ellery.me"
).replace(/\/$/, "");
const OG_IMAGE_URL = `${SITE_ORIGIN}/og-image.png`;
const currentYear = new Date().getFullYear();
const copyrightHtml = `Copyright © <span data-current-year>${currentYear}</span> GemMux Contributors`;

const enUserGuideSidebar: DefaultTheme.SidebarItem[] = [
  {
    text: "Getting Started",
    items: [
      { text: "What is GemMux", link: "/guide/introduction" },
      { text: "Quick Start", link: "/guide/quick-start" },
    ],
  },
  {
    text: "Configuration",
    items: [
      { text: "Basic Configuration", link: "/config/basic" },
      { text: "Upstream Providers & Models", link: "/config/upstreams" },
      { text: "Budgets, Quotas & Alerts", link: "/config/budgets" },
      { text: "Operations & Scaling", link: "/config/operations" },
    ],
  },
  {
    text: "Client Setup",
    items: [
      { text: "Google gemini-api CLI", link: "/clients/gemini-api-cli" },
      { text: "Google GenAI SDKs", link: "/clients/google-genai-sdk" },
      { text: "Claude Code & Anthropic", link: "/clients/claude-code" },
      { text: "OpenAI SDK & Codex CLI", link: "/clients/openai-and-codex" },
      { text: "Audio, Files & Live Voice", link: "/clients/audio-files-live" },
    ],
  },
  {
    text: "Management & Help",
    items: [
      { text: "Web Console", link: "/management/web-console" },
      {
        text: "Desktop, CLI & Plugins",
        link: "/management/webui-and-plugins",
      },
      { text: "Troubleshooting & FAQ", link: "/management/faq" },
    ],
  },
];

const enArchitectureSidebar: DefaultTheme.SidebarItem[] = [
  {
    text: "Architecture Manual",
    items: [
      { text: "System Architecture", link: "/reference/architecture" },
      {
        text: "Protocol Routing & Fast-Path",
        link: "/reference/protocol-matrix",
      },
      {
        text: "Stateful Affinity, Files & Live",
        link: "/reference/stateful-and-realtime",
      },
      {
        text: "Security, Deposits & Plugins",
        link: "/reference/security-and-plugins",
      },
      {
        text: "Storage Schema & Redis Lua",
        link: "/reference/database-schema",
      },
      { text: "Admin API & Telemetry", link: "/reference/admin-api" },
      { text: "SDK & Release Pipeline", link: "/reference/sdk-and-releasing" },
    ],
  },
];

const zhUserGuideSidebar: DefaultTheme.SidebarItem[] = [
  {
    text: "入门与部署",
    items: [
      { text: "项目简介", link: "/zh/guide/introduction" },
      { text: "快速开始", link: "/zh/guide/quick-start" },
    ],
  },
  {
    text: "配置指南",
    items: [
      { text: "基础配置", link: "/zh/config/basic" },
      { text: "上游渠道与模型", link: "/zh/config/upstreams" },
      { text: "预算、配额与告警", link: "/zh/config/budgets" },
      { text: "运维、备份与扩展", link: "/zh/config/operations" },
    ],
  },
  {
    text: "客户端接入",
    items: [
      { text: "Google gemini-api CLI", link: "/zh/clients/gemini-api-cli" },
      { text: "Google GenAI SDK", link: "/zh/clients/google-genai-sdk" },
      { text: "Claude Code 与 Anthropic", link: "/zh/clients/claude-code" },
      { text: "OpenAI SDK 与 Codex CLI", link: "/zh/clients/openai-and-codex" },
      { text: "语音、大文件与实时音视频", link: "/zh/clients/audio-files-live" },
    ],
  },
  {
    text: "管理与帮助",
    items: [
      { text: "Web 控制台", link: "/zh/management/web-console" },
      {
        text: "桌面端、CLI 与插件",
        link: "/zh/management/webui-and-plugins",
      },
      { text: "常见问题与排错", link: "/zh/management/faq" },
    ],
  },
];

const zhArchitectureSidebar: DefaultTheme.SidebarItem[] = [
  {
    text: "架构手册",
    items: [
      { text: "系统架构总览", link: "/zh/reference/architecture" },
      {
        text: "协议路由与零解析 Fast-Path",
        link: "/zh/reference/protocol-matrix",
      },
      {
        text: "有状态粘性、Files 与 Live 引擎",
        link: "/zh/reference/stateful-and-realtime",
      },
      {
        text: "安全边界、押金账本与插件开发",
        link: "/zh/reference/security-and-plugins",
      },
      {
        text: "存储 Schema 与 Redis Lua",
        link: "/zh/reference/database-schema",
      },
      { text: "Admin API 与可观测性", link: "/zh/reference/admin-api" },
      {
        text: "零依赖 SDK 与发布流水线",
        link: "/zh/reference/sdk-and-releasing",
      },
    ],
  },
];

export default withMermaid(
  defineConfig({
    title: "GemMux",
    description:
      "Lightweight, zero-CGO, multi-protocol, bill-shock-proof API gateway built strictly for Google AI Studio (Gemini Developer API) and Google Cloud Gemini platform (formerly Vertex AI).",
    cleanUrls: true,
    lastUpdated: true,
    srcExclude: ["README.md", "CHANGELOG.md"],
    sitemap: {
      hostname: SITE_ORIGIN,
      transformItems(items) {
        return items
          .filter((item) => !/(?:^|\/)404(?:\.html)?$/.test(item.url))
          .map((item) => {
            if (
              !item.links?.length ||
              item.links.some((link) => link.lang === "x-default")
            ) {
              return item;
            }
            const enLink =
              item.links.find((link) => link.lang === "en-US") ?? item.links[0];
            if (enLink === undefined) {
              return item;
            }
            return {
              ...item,
              links: [...item.links, { lang: "x-default", url: enLink.url }],
            };
          });
      },
    },
    head: [
      ["link", { rel: "icon", type: "image/svg+xml", href: "/favicon.svg" }],
      ["link", { rel: "icon", type: "image/png", href: "/logo.png" }],
      ["link", { rel: "apple-touch-icon", href: "/logo.png" }],
      ["meta", { name: "application-name", content: "GemMux" }],
      [
        "link",
        {
          rel: "alternate",
          type: "application/rss+xml",
          href: `${SITE_ORIGIN}/feed.xml`,
          title: "GemMux Releases (RSS 2.0)",
        },
      ],
      [
        "link",
        {
          rel: "alternate",
          type: "application/atom+xml",
          href: `${SITE_ORIGIN}/atom.xml`,
          title: "GemMux Releases (Atom 1.0)",
        },
      ],
      [
        "link",
        {
          rel: "alternate",
          type: "text/plain",
          href: `${SITE_ORIGIN}/llms.txt`,
          title: "LLMs Documentation Index",
        },
      ],
      ["meta", { name: "theme-color", content: "#2563eb" }],
      ["meta", { property: "og:image", content: OG_IMAGE_URL }],
      ["meta", { property: "og:image:type", content: "image/png" }],
      ["meta", { property: "og:image:width", content: "1280" }],
      ["meta", { property: "og:image:height", content: "640" }],
      [
        "meta",
        {
          property: "og:image:alt",
          content:
            "GemMux — Zero-CGO Multi-Protocol Gateway for Google AI Studio & Google Cloud Gemini platform (formerly Vertex AI)",
        },
      ],
      ["meta", { property: "og:type", content: "website" }],
      ["meta", { property: "og:site_name", content: "GemMux" }],
      ["meta", { name: "twitter:card", content: "summary_large_image" }],
      ["meta", { name: "twitter:image", content: OG_IMAGE_URL }],
    ],
    transformHead({ pageData, title, description }) {
      if (pageData.isNotFound || pageData.relativePath === "404.md") {
        return [["meta", { name: "robots", content: "noindex" }]];
      }

      const rel = pageData.relativePath.replace(/\.md$/, "");
      const isZh = rel === "zh/index" || rel.startsWith("zh/");
      const subPath = isZh ? rel.replace(/^zh\//, "") : rel;
      const isHome = subPath === "index";

      const enPath = isHome ? "/" : `/${subPath}`;
      const zhPath = isHome ? "/zh/" : `/zh/${subPath}`;
      const canonicalUrl = `${SITE_ORIGIN}${isZh ? zhPath : enPath}`;
      const enUrl = `${SITE_ORIGIN}${enPath}`;
      const zhUrl = `${SITE_ORIGIN}${zhPath}`;

      const pageTitle = title || "GemMux";
      const pageDesc =
        (typeof pageData.frontmatter.description === "string" &&
          pageData.frontmatter.description) ||
        description;

      const tags: HeadConfig[] = [
        ["link", { rel: "canonical", href: canonicalUrl }],
        ["link", { rel: "alternate", hreflang: "en-US", href: enUrl }],
        ["link", { rel: "alternate", hreflang: "zh-CN", href: zhUrl }],
        ["link", { rel: "alternate", hreflang: "x-default", href: enUrl }],
        ["meta", { property: "og:title", content: pageTitle }],
        ["meta", { property: "og:description", content: pageDesc }],
        ["meta", { property: "og:url", content: canonicalUrl }],
        ["meta", { property: "og:locale", content: isZh ? "zh_CN" : "en_US" }],
        [
          "meta",
          {
            property: "og:locale:alternate",
            content: isZh ? "en_US" : "zh_CN",
          },
        ],
        ["meta", { name: "twitter:title", content: pageTitle }],
        ["meta", { name: "twitter:description", content: pageDesc }],
      ];

      if (isHome) {
        const websiteId = `${SITE_ORIGIN}/#website`;
        const jsonLd = {
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "WebSite",
              "@id": websiteId,
              name: "GemMux",
              alternateName: [new URL(SITE_ORIGIN).hostname],
              url: `${SITE_ORIGIN}/`,
              inLanguage: isZh ? "zh-CN" : "en-US",
              description: pageDesc,
            },
            {
              "@type": "SoftwareApplication",
              name: "GemMux",
              applicationCategory: "DeveloperApplication",
              operatingSystem: "Linux, macOS, Windows, Docker",
              license: "https://www.apache.org/licenses/LICENSE-2.0",
              url: canonicalUrl,
              image: OG_IMAGE_URL,
              inLanguage: isZh ? "zh-CN" : "en-US",
              codeRepository: "https://github.com/GemMux/GemMux",
              downloadUrl: "https://github.com/GemMux/GemMux/releases",
              softwareRequirements:
                "Docker or standalone zero-CGO 64-bit binary",
              isPartOf: {
                "@id": websiteId,
              },
              offers: {
                "@type": "Offer",
                price: "0",
                priceCurrency: "USD",
              },
              description: pageDesc,
            },
          ],
        };
        tags.push([
          "script",
          { type: "application/ld+json" },
          JSON.stringify(jsonLd),
        ]);
      }

      return tags;
    },
    buildEnd(siteConfig: SiteConfig) {
      generateIndexNowKeyFile(siteConfig);
      generateLlmsArtifacts(siteConfig);
      generateChangelogFeeds(siteConfig);
    },
    themeConfig: {
      logo: {
        light: "/logo-light.svg",
        dark: "/logo-dark.svg",
        alt: "GemMux",
      },
      socialLinks: [
        {
          icon: "rss",
          link: `${SITE_ORIGIN}/feed.xml`,
          ariaLabel: "Release RSS Feed",
        },
        { icon: "github", link: "https://github.com/GemMux/GemMux" },
      ],
      search: {
        provider: "local",
        options: {
          locales: {
            zh: {
              translations: {
                button: {
                  buttonText: "搜索文档",
                  buttonAriaLabel: "搜索文档",
                },
                modal: {
                  noResultsText: "无法找到相关结果",
                  resetButtonTitle: "清除查询条件",
                  footer: {
                    selectText: "选择",
                    navigateText: "切换",
                    closeText: "关闭",
                  },
                },
              },
            },
          },
        },
      },
    },
    locales: {
      root: {
        label: "English",
        lang: "en-US",
        description:
          "Lightweight, zero-CGO, multi-protocol, bill-shock-proof API gateway built strictly for Google AI Studio (Gemini Developer API) and Google Cloud Gemini platform (formerly Vertex AI).",
        themeConfig: {
          nav: [
            { text: "Overview", link: "/guide/introduction" },
            { text: "Quick Start", link: "/guide/quick-start" },
            {
              text: "User Guide",
              link: "/config/basic",
              activeMatch: "^/(config/|management/)",
            },
            {
              text: "Client Setup",
              link: "/clients/gemini-api-cli",
              activeMatch: "^/clients/",
            },
            {
              text: "Architecture",
              link: "/reference/architecture",
              activeMatch: "^/reference/",
            },
          ],
          sidebar: {
            "/guide/": enUserGuideSidebar,
            "/config/": enUserGuideSidebar,
            "/clients/": enUserGuideSidebar,
            "/management/": enUserGuideSidebar,
            "/reference/": enArchitectureSidebar,
          },
          editLink: {
            pattern: "https://github.com/GemMux/gemmux-site/edit/main/:path",
            text: "Edit this page on GitHub",
          },
          footer: {
            message: "Released under the Apache-2.0 License.",
            copyright: copyrightHtml,
          },
          notFound: {
            code: "404",
            title: "Page Not Found",
            quote: "The page you requested could not be found.",
            linkText: "English Docs Home",
            linkLabel: "Go to English Docs Home",
          },
        },
      },
      zh: {
        label: "简体中文",
        lang: "zh-CN",
        link: "/zh/",
        description:
          "专为 Google AI Studio（Gemini Developer API）与 Google Cloud Gemini 平台（原 Vertex AI）打造的轻量级、零 CGO、多协议、防天价账单 API 网关。",
        themeConfig: {
          nav: [
            { text: "项目简介", link: "/zh/guide/introduction" },
            { text: "快速开始", link: "/zh/guide/quick-start" },
            {
              text: "使用手册",
              link: "/zh/config/basic",
              activeMatch: "^/zh/(config/|management/)",
            },
            {
              text: "客户端接入",
              link: "/zh/clients/gemini-api-cli",
              activeMatch: "^/zh/clients/",
            },
            {
              text: "架构手册",
              link: "/zh/reference/architecture",
              activeMatch: "^/zh/reference/",
            },
          ],
          sidebar: {
            "/zh/guide/": zhUserGuideSidebar,
            "/zh/config/": zhUserGuideSidebar,
            "/zh/clients/": zhUserGuideSidebar,
            "/zh/management/": zhUserGuideSidebar,
            "/zh/reference/": zhArchitectureSidebar,
          },
          editLink: {
            pattern: "https://github.com/GemMux/gemmux-site/edit/main/:path",
            text: "在 GitHub 上编辑此页",
          },
          footer: {
            message: "基于 Apache-2.0 开源协议发布。",
            copyright: copyrightHtml,
          },
          docFooter: {
            prev: "上一页",
            next: "下一页",
          },
          outline: {
            label: "本页目录",
          },
          lastUpdated: {
            text: "最后更新于",
          },
          notFound: {
            code: "404",
            title: "页面未找到",
            quote: "未找到你访问的页面。",
            linkText: "简体中文文档首页",
            linkLabel: "前往简体中文文档首页",
          },
        },
      },
    },
    mermaid: {
      theme: "base",
      themeVariables: {
        fontFamily: "var(--vp-font-family-base)",
        fontSize: "14px",
        primaryColor: "#f4f4f5",
        primaryTextColor: "#1e293b",
        primaryBorderColor: "#2563eb",
        secondaryColor: "#eff6ff",
        secondaryTextColor: "#1e293b",
        secondaryBorderColor: "#06b6d4",
        tertiaryColor: "#fafafa",
        tertiaryTextColor: "#1e293b",
        tertiaryBorderColor: "#cbd5e1",
        lineColor: "#475569",
        textColor: "#1e293b",
        mainBkg: "#f4f4f5",
        nodeBorder: "#2563eb",
        clusterBkg: "#fafafa",
        clusterBorder: "#cbd5e1",
        edgeLabelBackground: "#fafafa",
      },
      flowchart: {
        htmlLabels: true,
        nodeSpacing: 16,
        rankSpacing: 28,
        curve: "basis",
        padding: 8,
      },
    },
    vite: {
      build: {
        chunkSizeWarningLimit: 1600,
      },
    },
  }),
);

function generateIndexNowKeyFile(siteConfig: SiteConfig): void {
  const key = process.env.INDEXNOW_KEY?.trim();
  if (!key || !/^[a-zA-Z0-9-]{8,128}$/.test(key)) {
    return;
  }
  writeFileSync(join(siteConfig.outDir, `${key}.txt`), `${key}\n`, "utf-8");
}

function parseMarkdownDoc(
  srcDir: string,
  relLink: string,
): { title: string; description: string; body: string } {
  const normalized = relLink.replace(/^\//, "");
  const filePath = normalized.endsWith("/")
    ? join(srcDir, normalized, "index.md")
    : join(srcDir, `${normalized}.md`);
  const raw = readFileSync(filePath, "utf-8");

  let description = "";
  let content = raw;
  const fmMatch = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n+/);
  if (fmMatch) {
    content = raw.slice(fmMatch[0].length);
    const descMatch = fmMatch[1].match(/^description:\s*["']?(.+?)["']?\s*$/m);
    if (descMatch) {
      description = descMatch[1].trim();
    }
  }

  content = content
    .replace(
      /^:::\s*(tip|info|warning|danger|details)(?:\s+(.*))?$/gim,
      (_, kind: string, label?: string) => {
        const cap = kind.charAt(0).toUpperCase() + kind.slice(1).toLowerCase();
        return label?.trim() ? `> **${cap}: ${label.trim()}**` : `> **${cap}**`;
      },
    )
    .replace(/^:::\s*$/gm, "")
    .trim();

  const titleMatch = content.match(/^#\s+(.+?)(?:\s*\{#.*\})?\s*$/m);
  const title = titleMatch ? titleMatch[1].trim() : relLink;

  return { title, description, body: content };
}

function generateLlmsArtifacts(siteConfig: SiteConfig): void {
  const sections = [...enUserGuideSidebar, ...enArchitectureSidebar];
  const llmsIndexLines: string[] = [
    "# GemMux",
    "",
    "> Lightweight, zero-CGO, multi-protocol, bill-shock-proof API gateway built strictly for Google AI Studio (Gemini Developer API) and Google Cloud Gemini platform (formerly Vertex AI). Features Zero-Parse Fast-Path prefix cache preservation, Smart Dual-Mode OpenAI & Anthropic translation, 55-day stateful affinity with thoughtSignature isolation, fixed-tier deposit budget protection, verbatim Whisper/TTS, Store-and-Forward Files with GCS GC, dual-generation Live WebSockets, and a zero-CGO wazero WASM plugin sandbox.",
    "",
    `- Complete single-file English documentation for LLMs: [llms-full.txt](${SITE_ORIGIN}/llms-full.txt)`,
    `- Release changelog feeds: [RSS 2.0 (${SITE_ORIGIN}/feed.xml)](${SITE_ORIGIN}/feed.xml) | [Atom 1.0 (${SITE_ORIGIN}/atom.xml)](${SITE_ORIGIN}/atom.xml)`,
    `- Source repository: [github.com/GemMux/GemMux](https://github.com/GemMux/GemMux)`,
    `- Documentation repository: [github.com/GemMux/gemmux-site](https://github.com/GemMux/gemmux-site)`,
    `- License: Apache-2.0 (main gateway); MIT (cpa-translator, gemmux-sdk, gemmux-plugins)`,
    "",
  ];

  const fullDocChunks: string[] = [
    "# GemMux — Complete Documentation",
    "",
    `> Canonical documentation source: ${SITE_ORIGIN}`,
    "> License: Apache-2.0 | Repository: https://github.com/GemMux/GemMux",
    "",
  ];

  for (const group of sections) {
    if (!group.text || !group.items?.length) continue;
    llmsIndexLines.push(`## ${group.text}`, "");

    for (const item of group.items) {
      if (!item.link) continue;
      const parsed = parseMarkdownDoc(siteConfig.srcDir, item.link);
      const url = `${SITE_ORIGIN}${item.link}`;
      const label = item.text || parsed.title;
      const summary = parsed.description ? `: ${parsed.description}` : "";
      llmsIndexLines.push(`- [${label}](${url})${summary}`);

      fullDocChunks.push(
        "---",
        "",
        `Source: ${url}`,
        ...(parsed.description ? [`Description: ${parsed.description}`] : []),
        "",
        parsed.body,
        "",
      );
    }
    llmsIndexLines.push("");
  }

  writeFileSync(
    join(siteConfig.outDir, "llms.txt"),
    `${llmsIndexLines.join("\n").trimEnd()}\n`,
    "utf-8",
  );
  writeFileSync(
    join(siteConfig.outDir, "llms-full.txt"),
    `${fullDocChunks.join("\n").trimEnd()}\n`,
    "utf-8",
  );
}

interface ChangelogRelease {
  version: string;
  date: string;
  isoTimestamp: string;
  rfc2822Date: string;
  url: string;
  html: string;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function renderInlineMarkdown(text: string): string {
  const codePlaceholders: string[] = [];
  const withCodeTokens = text.replace(/`([^`]+)`/g, (_, code: string) => {
    const idx = codePlaceholders.length;
    codePlaceholders.push(`<code>${escapeXml(code)}</code>`);
    return `\u0000CODE_${idx}\u0000`;
  });

  const escaped = escapeXml(withCodeTokens)
    .replace(
      /\*\*\[([^\]]+)\]\((https?:\/\/[^)]+)\)\*\*/g,
      '<strong><a href="$2">$1</a></strong>',
    )
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)]+)\)/g, '<a href="$2">$1</a>')
    .replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");

  return escaped.replace(
    /\u0000CODE_(\d+)\u0000/g,
    (_, idx: string) => codePlaceholders[Number(idx)] ?? "",
  );
}

function renderChangelogMarkdownToHtml(markdown: string): string {
  const lines = markdown.trim().split(/\r?\n/);
  const html: string[] = [];
  let inTopList = false;
  let inSubList = false;
  let openTopItem = false;

  const closeSubList = () => {
    if (inSubList) {
      html.push("</ul>");
      inSubList = false;
    }
  };
  const closeTopItem = () => {
    closeSubList();
    if (openTopItem) {
      html.push("</li>");
      openTopItem = false;
    }
  };
  const closeTopList = () => {
    closeTopItem();
    if (inTopList) {
      html.push("</ul>");
      inTopList = false;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.trimEnd();
    if (!line.trim()) continue;

    const headingMatch = line.match(/^###\s+(.+)$/);
    if (headingMatch) {
      closeTopList();
      html.push(`<h3>${renderInlineMarkdown(headingMatch[1].trim())}</h3>`);
      continue;
    }

    const subBulletMatch = line.match(/^\s{2,}-\s+(.+)$/);
    if (subBulletMatch) {
      if (!inTopList) {
        html.push("<ul>");
        inTopList = true;
      }
      if (!openTopItem) {
        html.push("<li>");
        openTopItem = true;
      }
      if (!inSubList) {
        html.push("<ul>");
        inSubList = true;
      }
      html.push(`<li>${renderInlineMarkdown(subBulletMatch[1].trim())}</li>`);
      continue;
    }

    const topBulletMatch = line.match(/^-\s+(.+)$/);
    if (topBulletMatch) {
      closeTopItem();
      if (!inTopList) {
        html.push("<ul>");
        inTopList = true;
      }
      html.push(`<li>${renderInlineMarkdown(topBulletMatch[1].trim())}`);
      openTopItem = true;
      continue;
    }

    closeTopList();
    html.push(`<p>${renderInlineMarkdown(line.trim())}</p>`);
  }

  closeTopList();
  return html.join("\n");
}

function parseChangelogReleases(changelogPath: string): ChangelogRelease[] {
  if (!existsSync(changelogPath)) return [];
  const raw = readFileSync(changelogPath, "utf-8");
  const clean = raw.replace(/^\[[^\]]+\]:\s*https?:\/\/.+$/gm, "").trim();
  const headerRegex =
    /^## \[(\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?)\]\s*-\s*(\d{4}-\d{2}-\d{2})\s*$/gm;
  const matches = [...clean.matchAll(headerRegex)];

  const rawEntries: Array<{ version: string; date: string; body: string }> = [];
  for (let i = 0; i < matches.length; i++) {
    const match = matches[i];
    const version = match[1];
    const date = match[2];
    const bodyStart = (match.index ?? 0) + match[0].length;
    const bodyEnd =
      i + 1 < matches.length
        ? (matches[i + 1].index ?? clean.length)
        : clean.length;
    const body = clean.slice(bodyStart, bodyEnd).trim();
    rawEntries.push({ version, date, body });
  }

  const dateTotals = new Map<string, number>();
  for (const entry of rawEntries) {
    dateTotals.set(entry.date, (dateTotals.get(entry.date) ?? 0) + 1);
  }
  const dateSeen = new Map<string, number>();

  return rawEntries.map((entry) => {
    const seen = dateSeen.get(entry.date) ?? 0;
    dateSeen.set(entry.date, seen + 1);
    const totalOnDate = dateTotals.get(entry.date) ?? 1;
    const rankOnDate = totalOnDate - 1 - seen;
    const hour = Math.min(23, 12 + rankOnDate * 2);
    const timestamp = new Date(
      `${entry.date}T${String(hour).padStart(2, "0")}:00:00Z`,
    );

    return {
      version: entry.version,
      date: entry.date,
      isoTimestamp: timestamp.toISOString(),
      rfc2822Date: timestamp.toUTCString(),
      url: `https://github.com/GemMux/GemMux/releases/tag/v${entry.version}`,
      html: renderChangelogMarkdownToHtml(entry.body),
    };
  });
}

function generateChangelogFeeds(siteConfig: SiteConfig): void {
  const changelogPath = join(siteConfig.srcDir, "CHANGELOG.md");
  const releases = parseChangelogReleases(changelogPath);
  if (releases.length === 0) return;

  const feedTitle = "GemMux Releases";
  const feedDescription =
    "Official release notes and changelog feed for GemMux — Zero-CGO multi-protocol API gateway for Google AI Studio & Google Cloud Gemini platform (formerly Vertex AI).";
  const rssUrl = `${SITE_ORIGIN}/feed.xml`;
  const atomUrl = `${SITE_ORIGIN}/atom.xml`;
  const releasesHtmlUrl = "https://github.com/GemMux/GemMux/releases";

  const rssItems = releases
    .map(
      (rel) => `    <item>
      <title>${escapeXml(`GemMux v${rel.version}`)}</title>
      <link>${escapeXml(rel.url)}</link>
      <guid isPermaLink="true">${escapeXml(rel.url)}</guid>
      <pubDate>${rel.rfc2822Date}</pubDate>
      <description><![CDATA[${rel.html}]]></description>
    </item>`,
    )
    .join("\n");

  const rssXml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${escapeXml(feedTitle)}</title>
    <link>${escapeXml(releasesHtmlUrl)}</link>
    <description>${escapeXml(feedDescription)}</description>
    <language>en-us</language>
    <lastBuildDate>${releases[0].rfc2822Date}</lastBuildDate>
    <atom:link href="${escapeXml(rssUrl)}" rel="self" type="application/rss+xml" />
${rssItems}
  </channel>
</rss>
`;

  const atomEntries = releases
    .map(
      (rel) => `  <entry>
    <title>${escapeXml(`GemMux v${rel.version}`)}</title>
    <link href="${escapeXml(rel.url)}" rel="alternate" type="text/html" />
    <id>${escapeXml(rel.url)}</id>
    <published>${rel.isoTimestamp}</published>
    <updated>${rel.isoTimestamp}</updated>
    <author>
      <name>GemMux</name>
      <uri>${escapeXml(SITE_ORIGIN)}</uri>
    </author>
    <content type="html"><![CDATA[${rel.html}]]></content>
  </entry>`,
    )
    .join("\n");

  const atomXml = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <title>${escapeXml(feedTitle)}</title>
  <subtitle>${escapeXml(feedDescription)}</subtitle>
  <id>${escapeXml(atomUrl)}</id>
  <link href="${escapeXml(atomUrl)}" rel="self" type="application/atom+xml" />
  <link href="${escapeXml(releasesHtmlUrl)}" rel="alternate" type="text/html" />
  <updated>${releases[0].isoTimestamp}</updated>
  <icon>${escapeXml(`${SITE_ORIGIN}/favicon.svg`)}</icon>
${atomEntries}
</feed>
`;

  writeFileSync(join(siteConfig.outDir, "feed.xml"), rssXml, "utf-8");
  writeFileSync(join(siteConfig.outDir, "atom.xml"), atomXml, "utf-8");
}

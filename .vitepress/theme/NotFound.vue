<script setup lang="ts">
import { useData, useRoute, withBase } from "vitepress";
import { computed } from "vue";

const { theme } = useData();
const route = useRoute();

const isZh = computed(
  () => route.path === "/zh" || route.path.startsWith("/zh/"),
);

const code = computed(() => theme.value.notFound?.code ?? "404");

const title = computed(
  () =>
    theme.value.notFound?.title ??
    (isZh.value ? "页面未找到" : "Page Not Found"),
);

const primaryQuote = computed(
  () =>
    theme.value.notFound?.quote ??
    (isZh.value
      ? "未找到你访问的页面。"
      : "The page you requested could not be found."),
);

const secondaryQuote = computed(() =>
  isZh.value
    ? "The page you requested could not be found."
    : "未找到你访问的页面。",
);

const primaryAction = computed(() =>
  isZh.value
    ? {
        href: withBase("/zh/"),
        text: theme.value.notFound?.linkText ?? "简体中文文档首页",
        label: theme.value.notFound?.linkLabel ?? "前往简体中文文档首页",
      }
    : {
        href: withBase("/"),
        text: theme.value.notFound?.linkText ?? "English Docs Home",
        label: theme.value.notFound?.linkLabel ?? "Go to English Docs Home",
      },
);

const secondaryAction = computed(() =>
  isZh.value
    ? {
        href: withBase("/"),
        text: "English Docs Home",
        label: "Go to English Docs Home",
      }
    : {
        href: withBase("/zh/"),
        text: "简体中文文档首页",
        label: "前往简体中文文档首页",
      },
);
</script>

<template>
  <section class="NotFound" aria-labelledby="not-found-title">
    <p class="code">{{ code }}</p>
    <h1 id="not-found-title" class="title">{{ title }}</h1>
    <div class="divider" aria-hidden="true" />
    <p class="quote">{{ primaryQuote }}</p>
    <p class="quote secondary" :lang="isZh ? 'en-US' : 'zh-CN'">
      {{ secondaryQuote }}
    </p>
    <nav class="actions" aria-label="Recovery links / 页面导航">
      <a
        class="link primary"
        :href="primaryAction.href"
        :aria-label="primaryAction.label"
      >
        {{ primaryAction.text }} →
      </a>
      <a
        class="link secondary-link"
        :href="secondaryAction.href"
        :aria-label="secondaryAction.label"
        :lang="isZh ? 'en-US' : 'zh-CN'"
      >
        {{ secondaryAction.text }} →
      </a>
    </nav>
  </section>
</template>

<style scoped>
.NotFound {
  max-width: 640px;
  margin: 0 auto;
  padding: 64px 24px 96px;
  text-align: center;
}

@media (min-width: 768px) {
  .NotFound {
    padding: 96px 32px 144px;
  }
}

.code {
  margin: 0;
  line-height: 1.1;
  font-size: 4rem;
  font-weight: 800;
  letter-spacing: -0.02em;
  color: var(--vp-c-text-1);
}

.title {
  margin: 12px 0 0;
  line-height: 1.35;
  font-size: 1.375rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--vp-c-text-1);
}

.divider {
  margin: 24px auto 20px;
  width: 64px;
  height: 1px;
  background-color: var(--vp-c-divider);
}

.quote {
  margin: 0 auto;
  max-width: 34rem;
  font-size: 1rem;
  line-height: 1.65;
  color: var(--vp-c-text-2);
  text-wrap: balance;
}

.quote.secondary {
  margin-top: 8px;
  font-size: 0.9375rem;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px 16px;
  justify-content: center;
  margin-top: 28px;
}

.link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 9999px;
  padding: 8px 20px;
  font-size: 0.9375rem;
  font-weight: 600;
  line-height: 1.4;
  text-decoration: none;
  transition:
    border-color 0.2s,
    background-color 0.2s,
    color 0.2s;
}

.link.primary {
  border: 1px solid var(--vp-c-brand-1);
  background-color: var(--vp-c-brand-soft);
  color: var(--vp-c-brand-1);
}

.link.primary:hover {
  border-color: var(--vp-c-brand-2);
  background-color: var(--vp-c-bg-soft);
  color: var(--vp-c-brand-1);
}

.link.secondary-link {
  border: 1px solid var(--vp-c-divider);
  background-color: var(--vp-c-bg-soft);
  color: var(--vp-c-text-1);
}

.link.secondary-link:hover {
  border-color: var(--vp-c-brand-1);
  color: var(--vp-c-brand-1);
}
</style>

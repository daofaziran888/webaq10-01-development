<template>
  <div class="app-shell">
    <aside class="app-side">
      <h1 class="app-title">技术通报编辑台</h1>
      <nav class="nav-list">
        <RouterLink v-for="item in navItems" :key="item.path" :to="item.path" class="nav-item">
          {{ item.label }}
        </RouterLink>
      </nav>
    </aside>
    <main class="app-main">
      <header class="app-head">
        <span class="head-desc">编辑内部技术通报，核对数据附表、附图索引与引用文献。</span>
      </header>
      <RouterView :key="$route.path" />
    </main>
  </div>
</template>

<script setup lang="ts">
const navItems = [
  { label: '运营概览', path: '/' },
  { label: '出刊校样', path: '/proofs' },
  { label: '签审与交阅', path: '/circulation' },
  { label: '读者查验', path: '/readers' }, { label: "技术通报", path: "/bulletin" }, { label: "通报范围", path: "/scope" }, { label: "附图索引", path: "/figure" }, { label: "公式编排", path: "/formula" }, { label: "数据附表", path: "/table_data" }, { label: "引用文献", path: "/ref_list" }, { label: "术语对照", path: "/term_dict" }, { label: "修订记录", path: "/revision" }, { label: "签审流程", path: "/approval" }, { label: "发布日志", path: "/publish_log" }, { label: "读者反馈", path: "/feedback" }, { label: "正误记录", path: "/errata" }, { label: "按期编排", path: "/periodical" }, { label: "模板管理", path: "/template" }, { label: "翻译对照", path: "/translation" }, { label: "示意图表", path: "/diagram" }, { label: "体例规范", path: "/style_guide" }, { label: "编务轮换", path: "/shift_log" }]
</script>

window.MEMORY_BOOK_CONFIG = {
  title: "聊天记忆册",
  year: "2026",
  homeTitlePrefix: "我们的",
  theme: "rose", // rose、apricot、sage、lavender、ocean、berry、cocoa、peony
  dataFiles: {
    report: "data/report.json",
    insights: "data/importance-frequency-report.json",
    analysis: "data/couple-year-analysis.json"
  },
  categories: {
    events: "事件",
    agreements: "约定",
    preferences: "偏好",
    todos: "待办",
    topics: "话题",
    highlights: "高光时刻",
    conflicts: "争吵冲突"
  },
  textReplacements: [
    { pattern: /甲（我）/g, replacement: "灿宇" },
    { pattern: /乙（冰洁）/g, replacement: "冰洁" },
    { pattern: /冰洁🐰|冰洁/g, replacement: "冰洁" },
    { pattern: /我们/g, replacement: "\u0000" },
    { pattern: /甲(?!流)/g, replacement: "灿宇" },
    { pattern: /乙/g, replacement: "冰洁" },
    { pattern: /我/g, replacement: "灿宇" },
    { pattern: /\u0000/g, replacement: "我们" }
  ]
};

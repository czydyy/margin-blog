---
layout: guide
title: 投稿指南
permalink: /contribute.html
---

推荐使用 **Markdown** 写文章。拥有仓库写入权限的编辑者可以在 GitHub 网页上新建文件，或直接上传已经写好的稿件。

[上传文章到 GitHub](https://github.com/czydyy/margin-blog/upload/main/_posts){: .read}

## 支持的格式

| 用途 | 格式 | 放在哪里 |
| --- | --- | --- |
| 文章正文 | Markdown（`.md`、`.markdown`）、HTML（`.html`） | `_posts/` |
| 文章插图 | PNG、JPEG、WebP、GIF | `assets/` |
| 随文附件 | PDF、Word（DOCX）、Excel（XLSX）、ZIP | `assets/`，在正文中添加下载链接 |

PDF 和 Office 文档以原文件提供。想让它们出现在文章列表里，可以写一篇 Markdown 导读，在文末附上文件链接。请仅上传可以公开分享的材料。

## 上传一篇文章

1. 按 `年-月-日-短标题.md` 命名文件，例如 `2026-11-29-release-notes.md`。同一天的多篇文章使用不同短标题。文件使用 UTF-8 编码。
2. 复制下面的模板，替换标题、分类、摘要和正文。保留开头两行分隔符之间的文章信息。HTML 稿件也使用同样的文件头，正文从 HTML 片段写起。
3. 点击上方的上传入口，选择文件并提交到 `main`。发布完成后，新文章会按日期出现在首页「更多文章」，并加入 RSS。若通过分支投稿，合并到 `main` 后发布。

```markdown
---
title: "一次发布变更的复盘"
topic: 工程实践
summary: 记录这次变更的影响、排查过程和验证结果。
---

## 背景

在这里写正文。

## 验证结果

在这里记录结论。
```

作者默认会自动识别首次提交该文章的 GitHub 账号与头像；如需自定义署名，可在文件头补充 `author: 自定义名称`。

## 图片、下载和代码

先将材料上传到[素材目录](https://github.com/czydyy/margin-blog/upload/main/assets)，再从文章引用，例如：

```markdown
![发布流程图](../assets/rollout.png)
[下载完整报告（PDF）](../assets/report.pdf)
```

用二级标题划分章节，文章页会据此生成目录。用三个反引号包住代码，并在开头标明语言（例如 `python`），发布时会自动添加语法高亮。

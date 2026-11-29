const story = document.querySelector(".story");
const sidebar = story.querySelector("aside");
const headings = story.querySelectorAll("article h2");
for (const [index, heading] of headings.entries()) {
  if (!heading.id) {
    let id = "section-" + (index + 1);
    while (document.getElementById(id)) id += "-";
    heading.id = id;
  }
  const item = document.createElement("li");
  const link = document.createElement("a");
  link.href = "#" + encodeURIComponent(heading.id);
  link.textContent = heading.textContent;
  item.append(link);
  sidebar.querySelector("ol").append(item);
}
sidebar.hidden = headings.length === 0;

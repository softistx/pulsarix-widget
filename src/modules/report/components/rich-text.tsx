import { Fragment } from "react";
import {
  type MarkdownInline,
  type MarkdownNode,
  parseMarkdown,
} from "../model/markdown.rules";

// The parsed text never changes place, so its position is its key.
const inline = (nodes: MarkdownInline[]) =>
  nodes.map((node, at) => {
    const key = `${at}`;
    switch (node.type) {
      case "text":
        return <Fragment key={key}>{node.text}</Fragment>;
      case "break":
        return <br key={key} />;
      case "bold":
        return <strong key={key}>{inline(node.children)}</strong>;
      case "italic":
        return <em key={key}>{inline(node.children)}</em>;
      case "link":
        return (
          <a
            key={key}
            href={node.href}
            target="_blank"
            rel="noopener noreferrer"
            className="text-primary-text underline"
          >
            {inline(node.children)}
          </a>
        );
      default:
        return null;
    }
  });

const node = (block: MarkdownNode, key: string) => {
  if (block.type === "paragraph")
    return (
      <p key={key} className="m-0">
        {inline(block.children)}
      </p>
    );
  const items = block.items.map((item, at) => {
    const itemKey = `${at}`;
    return <li key={itemKey}>{inline(item)}</li>;
  });
  return block.ordered ? (
    <ol key={key} start={block.start} className="m-0 list-decimal pl-5">
      {items}
    </ol>
  ) : (
    <ul key={key} className="m-0 list-disc pl-5">
      {items}
    </ul>
  );
};

/** A block's light markdown, drawn as elements, never as HTML. */
export function RichText({ source }: { source: string }) {
  return (
    <div className="grid gap-2 break-words text-sm">
      {parseMarkdown(source).map((block, at) => node(block, `${at}`))}
    </div>
  );
}

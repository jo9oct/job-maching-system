import { Fragment, type ReactNode } from "react";
import { cn } from "@/lib/utils";

const renderInline = (text: string): ReactNode[] => {
  const pattern = /\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|\*\*(.+?)\*\*|__([^_]+?)__|\*([^*\n]+?)\*|_([^_\n]+?)_|~~([^~]+?)~~|`([^`]+)`/g;
  const nodes: ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(<Fragment key={key++}>{text.slice(lastIndex, match.index)}</Fragment>);
    }

    if (match[1] && match[2]) {
      nodes.push(
        <a
          key={key++}
          href={match[2]}
          target="_blank"
          rel="noopener noreferrer"
          className="text-primary underline underline-offset-2"
        >
          {match[1]}
        </a>,
      );
    } else if (match[3] || match[4]) {
      nodes.push(<strong key={key++} className="font-semibold text-foreground">{match[3] || match[4]}</strong>);
    } else if (match[5] || match[6]) {
      nodes.push(<em key={key++}>{match[5] || match[6]}</em>);
    } else if (match[7]) {
      nodes.push(<s key={key++}>{match[7]}</s>);
    } else if (match[8]) {
      nodes.push(
        <code key={key++} className="rounded bg-muted px-1 py-0.5 font-mono text-[11px] text-foreground">
          {match[8]}
        </code>,
      );
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(<Fragment key={key}>{text.slice(lastIndex)}</Fragment>);
  }

  return nodes;
};

const startsMarkdownBlock = (line: string) =>
  /^([-*+]\s+|\d+[.)]\s+|>\s?)/.test(line) ||
  /^([-*_])(?:\s*\1){2,}$/.test(line) ||
  /^#{1,6}\s+/.test(line);

export const AiResponse = ({ content, className }: { content: string; className?: string }) => {
  const lines = content
    .replace(/\r/g, "")
    .slice(0, 12000)
    .split("\n");
  const blocks: ReactNode[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index].trim();

    if (!line) {
      index += 1;
      continue;
    }

    const headingMatch = line.match(/^(#{1,6})\s+(.+)$/);
    if (headingMatch) {
      blocks.push(
        <p key={`heading-${index}`} className="mt-2 mb-1 font-semibold text-foreground">
          {renderInline(headingMatch[2])}
        </p>,
      );
      index += 1;
      continue;
    }

    if (/^([-*_])(?:\s*\1){2,}$/.test(line)) {
      blocks.push(<hr key={`hr-${index}`} className="my-2 border-border" />);
      index += 1;
      continue;
    }

    if (/^>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (index < lines.length && /^>\s?/.test(lines[index].trim())) {
        quoteLines.push(lines[index].trim().replace(/^>\s?/, ""));
        index += 1;
      }
      blocks.push(
        <blockquote key={`quote-${index}`} className="my-1 border-l-2 border-primary/50 pl-3 text-muted-foreground">
          {renderInline(quoteLines.join(" "))}
        </blockquote>,
      );
      continue;
    }

    if (/^[-*+]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^[-*+]\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^[-*+]\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ul key={`ul-${index}`} className="my-1.5 ml-1 space-y-1">
          {items.map((item, itemIndex) => (
            <li key={itemIndex} className="flex gap-2">
              <span className="mt-[0.45em] h-1.5 w-1.5 shrink-0 rounded-full bg-primary/70" />
              <span>{renderInline(item)}</span>
            </li>
          ))}
        </ul>,
      );
      continue;
    }

    if (/^\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (index < lines.length && /^\d+[.)]\s+/.test(lines[index].trim())) {
        items.push(lines[index].trim().replace(/^\d+[.)]\s+/, ""));
        index += 1;
      }
      blocks.push(
        <ol key={`ol-${index}`} className="my-1.5 ml-1 space-y-1">
          {items.map((item, itemIndex) => (
            <li key={itemIndex} className="flex gap-2">
              <span className="mt-[1px] flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[10px] font-semibold text-primary">
                {itemIndex + 1}
              </span>
              <span>{renderInline(item)}</span>
            </li>
          ))}
        </ol>,
      );
      continue;
    }

    const paragraphLines: string[] = [];
    while (
      index < lines.length &&
      lines[index].trim() &&
      !startsMarkdownBlock(lines[index].trim())
    ) {
      paragraphLines.push(lines[index].trim());
      index += 1;
    }

    if (paragraphLines.length === 0) {
      blocks.push(<p key={`p-${index}`} className="my-1">{lines[index].trim()}</p>);
      index += 1;
      continue;
    }

    const text = paragraphLines.join(" ");
    const colonIndex = text.indexOf(": ");
    if (colonIndex > 0 && colonIndex < 36) {
      blocks.push(
        <p key={`p-${index}`} className="my-1">
          <strong className="font-semibold text-foreground">{renderInline(text.slice(0, colonIndex + 1))}</strong>{" "}
          {renderInline(text.slice(colonIndex + 2))}
        </p>,
      );
    } else {
      blocks.push(
        <p key={`p-${index}`} className="my-1">
          {renderInline(text)}
        </p>,
      );
    }
  }

  return <div className={cn("space-y-0.5 text-xs leading-relaxed", className)}>{blocks}</div>;
};

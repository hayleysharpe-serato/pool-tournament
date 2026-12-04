import type { ReactNode } from 'react';

/** **bold** inside a line. Everything else stays plain text, so no HTML from the rules is ever rendered. */
function inline(text: string): ReactNode[] {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4 ? (
      <strong key={i}>{part.slice(2, -2)}</strong>
    ) : (
      part
    ),
  );
}

type Block =
  | { kind: 'h2' | 'h3' | 'p'; text: string }
  | { kind: 'list'; items: string[] };

function parse(source: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ kind: 'p', text: paragraph.join(' ') });
    paragraph = [];
  };
  for (const raw of source.split('\n')) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    const heading = /^(#{1,3})\s+(.*)$/.exec(line);
    const bullet = /^[-*]\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ kind: heading[1].length === 1 ? 'h2' : 'h3', text: heading[2] });
    } else if (bullet) {
      flush();
      const last = blocks[blocks.length - 1];
      if (last?.kind === 'list') last.items.push(bullet[1]);
      else blocks.push({ kind: 'list', items: [bullet[1]] });
    } else {
      paragraph.push(line);
    }
  }
  flush();
  return blocks;
}

/** Renders the rules: # and ## headings, - bullets, **bold**, paragraphs. */
export function RulesText({ source }: { source: string }) {
  return (
    <div className="space-y-3 text-base leading-relaxed">
      {parse(source).map((b, i) => {
        switch (b.kind) {
          case 'h2':
            return (
              <h2 key={i} className="pt-2 text-2xl">
                {inline(b.text)}
              </h2>
            );
          case 'h3':
            return (
              <h3 key={i} className="pt-1 text-xl">
                {inline(b.text)}
              </h3>
            );
          case 'list':
            return (
              <ul key={i} className="list-disc space-y-1 pl-6">
                {b.items.map((item, j) => (
                  <li key={j}>{inline(item)}</li>
                ))}
              </ul>
            );
          default:
            return <p key={i}>{inline(b.text)}</p>;
        }
      })}
    </div>
  );
}

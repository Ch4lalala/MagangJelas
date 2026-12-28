const isPoint = (line?: string) => line?.startsWith("- ");

export function Description({
  text,
  lang,
  compact,
}: {
  text: string;
  lang: string;
  compact?: boolean;
}) {
  return (
    <div
      lang={lang}
      className={`flex flex-col ${compact ? "gap-3.5" : "gap-7"}`}
    >
      {text.split(/\n\s*\n/).map((block) => {
        const lines = block.trim().split("\n");
        const heading =
          !isPoint(lines[0]) && isPoint(lines[1]) ? lines[0] : null;
        const body = heading ? lines.slice(1) : lines;

        return (
          <section key={block}>
            {heading && (
              <h2
                className={
                  compact ? "mb-1 font-bold text-small" : "mb-2.5 text-subtitle"
                }
              >
                {heading}
              </h2>
            )}
            {body.every(isPoint) ? (
              <ul className="list-disc pl-6">
                {body.map((line) => (
                  <li key={line}>{line.slice(2)}</li>
                ))}
              </ul>
            ) : (
              <p className="whitespace-pre-line">{body.join("\n")}</p>
            )}
          </section>
        );
      })}
    </div>
  );
}

/**
 * Renders JSON-LD as inert data. `<` is escaped so a string in the database
 * can never close the script element and inject markup.
 */
export function JsonLd({ data }: { data: unknown }) {
  const payload = JSON.stringify(data).replace(/</g, "\\u003c");
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: payload }}
    />
  );
}

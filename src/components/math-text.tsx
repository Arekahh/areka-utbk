import katex from "katex";
import "katex/dist/katex.min.css";

/** Teks hasil impor Pahamify: $rumus$ dirender KaTeX, "[gambar: https://...]" jadi gambar. */
export function MathText({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\$[^$\n]+\$|\[gambar: https:\/\/[^\s\]]+\])/).map((part, i) => {
        if (/^\$[^$\n]+\$$/.test(part)) {
          // trust bawaan KaTeX = false, jadi perintah seperti \href tidak menghasilkan tautan.
          return <span key={i} dangerouslySetInnerHTML={{ __html: katex.renderToString(part.slice(1, -1), { throwOnError: false }) }} />;
        }
        const image = part.match(/^\[gambar: (https:\/\/[^\s\]]+)\]$/);
        // eslint-disable-next-line @next/next/no-img-element
        if (image) return <img key={i} src={image[1]} alt="Gambar soal" referrerPolicy="no-referrer" className="my-2 block max-w-full" />;
        return part;
      })}
    </>
  );
}

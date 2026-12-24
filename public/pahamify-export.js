// Tempel di Console halaman "Pembahasan" Pahamify (satu subtes), tekan Enter, tunggu file terunduh.
(async () => {
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const text = (el) => {
    if (!el) return "";
    const c = el.cloneNode(true);
    c.querySelectorAll(".katex").forEach((k) => k.replaceWith(`$${k.querySelector("annotation")?.textContent ?? k.textContent}$`));
    c.querySelectorAll("img").forEach((i) => i.replaceWith(` [gambar: ${i.getAttribute("data-savepage-src") || i.src}] `));
    c.querySelectorAll("p, br, tr, li").forEach((p) => p.append("\n"));
    return c.textContent.replace(/[ \t\u00a0]+/g, " ").replace(/\n\s*\n+/g, "\n").trim();
  };
  const nav = [...document.querySelectorAll(".nomor-soal-wrapper .content button")];
  if (!nav.length) return alert("Daftar nomor tidak ditemukan. Buka halaman Pembahasan dulu.");
  const questions = [];
  let subject = "";
  for (const b of nav) {
    const number = Number(b.textContent.trim());
    b.click();
    const shown = () => [...document.querySelectorAll("h3")].some((h) => h.textContent.trim() === `${number} / ${nav.length}`);
    for (let i = 0; i < 100 && !shown(); i++) await sleep(100);
    if (!shown()) return alert(`Nomor ${number} tidak termuat. Muat ulang halaman lalu coba lagi.`);
    await sleep(700);
    const view = document.querySelector(".katex-view");
    subject ||= view?.previousElementSibling?.textContent.trim() ?? "";
    const body = view.cloneNode(true);
    const hr = body.querySelector("hr");
    if (hr) { while (hr.nextSibling) hr.nextSibling.remove(); hr.remove(); }
    const buttons = [...document.querySelectorAll("button.w-100.border-rounded.mb-1")];
    const letter = (cls) => { const i = buttons.findIndex((x) => x.classList.contains(cls)); return i < 0 ? "" : "ABCDE"[i] ?? ""; };
    const key = letter("bg-correct");
    const right = b.classList.contains("right-answer");
    const label = [...document.querySelectorAll("span")].find((s) => s.textContent.trim() === "Bab Terkait");
    questions.push({
      number,
      status: right ? "B" : b.classList.contains("wrong-answer") && !/tidak (di)?jawab|belum (di)?jawab/i.test(view.parentElement.textContent) ? "S" : "K",
      question: text(body),
      options: buttons.map(text),
      key,
      mine: right ? key : letter("bg-wrong"),
      topic: text(label?.parentElement?.nextElementSibling),
    });
  }
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([JSON.stringify({ source: "pahamify", subject, questions })], { type: "application/json" }));
  a.download = `pahamify-${subject.replace(/\W+/g, "-").toLowerCase() || "subtes"}.json`;
  a.click();
  alert(`${questions.length} soal diambil (${subject}).`);
})();

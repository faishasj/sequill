/** Resolve null on cancellation; keep the picker input detached. */
export const pickFile = (accept: string): Promise<File | null> =>
  new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = accept;
    input.addEventListener("change", () => resolve(input.files?.[0] ?? null), { once: true });
    input.addEventListener("cancel", () => resolve(null), { once: true });
    input.click();
  });

const read = <T extends string>(file: Blob, as: "text" | "dataUrl"): Promise<T> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as T);
    reader.onerror = () => reject(reader.error);
    if (as === "text") reader.readAsText(file);
    else reader.readAsDataURL(file);
  });

export const readAsText = (file: Blob): Promise<string> => read(file, "text");

export const readAsDataUrl = (file: Blob): Promise<string> => read(file, "dataUrl");

export const downloadFile = (fileName: string, data: Blob | string, type: string): void => {
  const blob = typeof data === "string" ? new Blob([data], { type }) : data;
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  link.rel = "noopener";
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Revoke once the browser has taken the download.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};

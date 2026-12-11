import { open, save } from "@tauri-apps/plugin-dialog";
import { readFile, writeFile, writeTextFile } from "@tauri-apps/plugin-fs";

export interface PickedFile {
  name: string;
  /** Полный путь. В браузере отсутствует. */
  path?: string;
  bytes: Uint8Array;
}

const isTauri = () => "__TAURI_INTERNALS__" in window;

const OPEN_FILTERS = [
  { name: "Документы Vellum, Word и текст", extensions: ["vellum", "dword", "docx", "txt"] },
  { name: "Vellum", extensions: ["vellum"] },
  { name: "Старый формат (.dword)", extensions: ["dword"] },
  { name: "Word", extensions: ["docx"] },
  { name: "Текст", extensions: ["txt"] },
];

const SAVE_FILTERS = [
  { name: "Vellum", extensions: ["vellum"] },
  { name: "Word", extensions: ["docx"] },
];

export function basename(p: string): string {
  return p.split(/[\\/]/).pop() ?? p;
}

/** Диалог открытия файла. В браузере используется обычный input type=file. */
export async function pickOpenFile(): Promise<PickedFile | null> {
  if (isTauri()) {
    const selected = await open({ multiple: false, directory: false, filters: OPEN_FILTERS });
    if (!selected || Array.isArray(selected)) return null;
    const bytes = await readFile(selected);
    return { name: basename(selected), path: selected, bytes };
  }

  return new Promise((resolve) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".vellum,.dword,.docx,.txt";
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) {
        resolve(null);
        return;
      }
      resolve({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) });
    };
    input.click();
  });
}

/** Диалог «Сохранить как». В браузере возвращает имя для загрузки. */
export async function pickSavePath(defaultName: string): Promise<string | null> {
  if (isTauri()) {
    return save({ defaultPath: defaultName, filters: SAVE_FILTERS });
  }
  return defaultName;
}

/** Записывает текст или байты по пути. В браузере запускает загрузку файла. */
export async function writeAt(target: string, data: Uint8Array | string): Promise<void> {
  if (isTauri()) {
    if (typeof data === "string") await writeTextFile(target, data);
    else await writeFile(target, data);
    return;
  }

  const blob =
    typeof data === "string"
      ? new Blob([data], { type: "application/json" })
      : new Blob([data as BlobPart], {
          type: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = basename(target);
  a.click();
  URL.revokeObjectURL(url);
}
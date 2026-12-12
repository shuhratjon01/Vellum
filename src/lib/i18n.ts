import { useSyncExternalStore } from "react";
import { getSettings, subscribeSettings, type Lang } from "./settingsStore";

const ru = {
  back_docs: "Документы",
  theme_to_light: "Светлая тема",
  theme_to_dark: "Тёмная тема",
  settings: "Настройки",

  library_all: "Все документы",
  library_recent: "Недавние",
  library_favorites: "Избранное",
  docs_title: "Документы",
  search_placeholder: "Поиск документов",
  sort_updated: "Дата изменения",
  sort_title: "Название",
  sort_created: "Дата создания",
  open_file: "Открыть файл",
  not_found: "Ничего не найдено",
  try_other_query: "Попробуйте другой запрос",
  mark_favorites_hint: "Отметьте документы звёздочкой в меню карточки",

  new_doc: "Новый документ",
  create_doc: "Создать",
  blank_a4: "Пустой лист A4",
  paper_light: "Светлый",
  paper_dark: "Тёмный",

  confirm_delete_title: "Удалить документ?",
  confirm_delete_text: "«{name}» будет удалён из библиотеки. Это действие нельзя отменить.",
  delete: "Удалить",
  cancel: "Отмена",

  settings_back: "Назад",
  settings_title: "Настройки",
  nav_profile: "Профиль",
  nav_documents: "Документы",
  nav_interface: "Интерфейс",
  nav_agreement: "Соглашение",

  profile_title: "Профиль автора",
  profile_desc:
    "Имя и фамилия подставляются в документы при экспорте. Данные хранятся только на этом компьютере.",
  field_first: "Имя",
  field_last: "Фамилия",

  docs_section_title: "Новые документы",
  docs_custom_label: "Свои параметры для новых документов",
  docs_custom_off_hint: "Применяются стандартные настройки: Calibri, 16 pt, формат .vellum.",
  docs_keep_hint: "Введённые значения сохраняются, даже если параметры выключены.",
  docs_font: "Шрифт",
  docs_size: "Размер шрифта",
  docs_format: "Формат экспорта по умолчанию",
  format_vellum: "Vellum (.vellum)",
  format_docx: "Word (.docx)",

  interface_title: "Язык интерфейса",
  interface_desc: "Тексты в библиотеке и настройках меняются сразу.",
  lang_ru: "Русский",
  lang_en: "English",

  agreement_title: "Пользовательское соглашение",
    card_actions: "Действия",
  menu_open: "Открыть",
  menu_rename: "Переименовать",
  menu_fav_add: "В избранное",
  menu_fav_remove: "Убрать из избранного",
  menu_export: "Экспортировать…",
  menu_delete: "Удалить",
  in_favorites: "В избранном",
  pages_short: "стр.",

  export_title: "Экспорт документа",
  export_name_label: "Название файла",
  export_author_label: "Автор",
  export_author_placeholder: "Не указан",
  export_author_hint: "Подставлено из профиля в настройках. Для этого файла можно указать другого автора.",
  export_author_hint_empty: "Профиль не заполнен. Укажите автора здесь или заполните профиль в настройках.",
  export_format_label: "Формат",
  export_format_vellum_desc: "Сохраняет текст, таблицы, картинки, тему и макет. Открывается в Vellum.",
  export_format_docx_desc: "Для Microsoft Word и других редакторов. Колонтитулы и номера страниц сохраняются.",
  export_default_badge: "по умолчанию",
  export_preview: "Файл: {file}",
  export_submit: "Экспортировать",
  export_saving: "Сохранение…",
  export_err_empty: "Введите название файла",
  export_err_chars: "Недопустимые символы в названии: \\ / : * ? < > |",
  export_err_failed: "Не удалось сохранить файл",
  export_saved: "Сохранено: {file}",
  toolbar_export: "Экспорт…",
  toolbar_export_title: "Экспорт документа (Ctrl+S — сохранить)",
} as const;

export type Key = keyof typeof ru;

const en: Record<Key, string> = {
  back_docs: "Documents",
  theme_to_light: "Light theme",
  theme_to_dark: "Dark theme",
  settings: "Settings",

  library_all: "All documents",
  library_recent: "Recent",
  library_favorites: "Favorites",
  docs_title: "Documents",
  search_placeholder: "Search documents",
  sort_updated: "Modified date",
  sort_title: "Title",
  sort_created: "Created date",
  open_file: "Open file",
  not_found: "Nothing found",
  try_other_query: "Try another query",
  mark_favorites_hint: "Mark documents with a star from the card menu",

  new_doc: "New document",
  create_doc: "Create",
  blank_a4: "Blank A4 sheet",
  paper_light: "Light",
  paper_dark: "Dark",

  confirm_delete_title: "Delete document?",
  confirm_delete_text: "“{name}” will be removed from the library. This action cannot be undone.",
  delete: "Delete",
  cancel: "Cancel",

  settings_back: "Back",
  settings_title: "Settings",
  nav_profile: "Profile",
  nav_documents: "Documents",
  nav_interface: "Interface",
  nav_agreement: "Agreement",

  profile_title: "Author profile",
  profile_desc:
    "First and last name are used in exported documents. The data is stored only on this computer.",
  field_first: "First name",
  field_last: "Last name",

  docs_section_title: "New documents",
  docs_custom_label: "Custom settings for new documents",
  docs_custom_off_hint: "Standard defaults apply: Calibri, 16 pt, .vellum format.",
  docs_keep_hint: "Entered values are kept even when these settings are off.",
  docs_font: "Font",
  docs_size: "Font size",
  docs_format: "Default export format",
  format_vellum: "Vellum (.vellum)",
  format_docx: "Word (.docx)",

  interface_title: "Interface language",
  interface_desc: "Texts in the library and settings change immediately.",
  lang_ru: "Русский",
  lang_en: "English",

  agreement_title: "End user agreement",
    card_actions: "Actions",
  menu_open: "Open",
  menu_rename: "Rename",
  menu_fav_add: "Add to favorites",
  menu_fav_remove: "Remove from favorites",
  menu_export: "Export…",
  menu_delete: "Delete",
  in_favorites: "In favorites",
  pages_short: "pp.",

  export_title: "Export document",
  export_name_label: "File name",
  export_author_label: "Author",
  export_author_placeholder: "Not set",
  export_author_hint: "Taken from the profile in settings. You can enter another author for this file.",
  export_author_hint_empty: "The profile is empty. Enter the author here or fill in the profile in settings.",
  export_format_label: "Format",
  export_format_vellum_desc: "Keeps text, tables, images, theme and layout. Opens in Vellum.",
  export_format_docx_desc: "For Microsoft Word and other editors. Headers, footers and page numbers are kept.",
  export_default_badge: "default",
  export_preview: "File: {file}",
  export_submit: "Export",
  export_saving: "Saving…",
  export_err_empty: "Enter a file name",
  export_err_chars: "Invalid characters in the name: \\ / : * ? < > |",
  export_err_failed: "Could not save the file",
  export_saved: "Saved: {file}",
  toolbar_export: "Export…",
  toolbar_export_title: "Export document (Ctrl+S — save)",
};

const DICT: Record<Lang, Record<Key, string>> = { ru, en };

export function translate(lang: Lang, key: Key, vars?: Record<string, string>): string {
  let text = DICT[lang][key];
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      text = text.replace(`{${name}}`, value);
    }
  }
  return text;
}

/** Возвращает функцию перевода. Компонент перерисовывается при смене языка. */
export function useT(): { t: (key: Key, vars?: Record<string, string>) => string; lang: Lang } {
  const lang = useSyncExternalStore(
    subscribeSettings,
    () => getSettings().interface.lang,
    () => "ru" as Lang
  );
  return {
    lang,
    t: (key, vars) => translate(lang, key, vars),
  };
}

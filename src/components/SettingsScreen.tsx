import { useState, type ReactNode } from "react";
import {
  FONT_OPTIONS,
  SIZE_OPTIONS,
  updateSection,
  useSettings,
  type ExportFormat,
  type Lang,
} from "../lib/settingsStore";
import { useT, type Key } from "../lib/i18n";
import { AGREEMENT } from "../lib/legal";

type SectionId = "profile" | "documents" | "interface" | "agreement";

const SECTIONS: { id: SectionId; labelKey: Key; icon: string }[] = [
  { id: "profile", labelKey: "nav_profile", icon: "◉" },
  { id: "documents", labelKey: "nav_documents", icon: "▤" },
  { id: "interface", labelKey: "nav_interface", icon: "Aa" },
  { id: "agreement", labelKey: "nav_agreement", icon: "§" },
];

interface SettingsScreenProps {
  onBack: () => void;
}

/** Полноэкранные настройки: навигация слева, содержимое раздела справа. */
export function SettingsScreen({ onBack }: SettingsScreenProps) {
  const { t } = useT();
  const [section, setSection] = useState<SectionId>("profile");

  return (
    <div className="settings-screen">
      <header className="settings-top">
        <button type="button" className="ghost-btn" onClick={onBack}>
          ← {t("settings_back")}
        </button>
        <h1 className="settings-title">{t("settings_title")}</h1>
      </header>

      <div className="settings-body">
        <nav className="settings-nav" aria-label={t("settings_title")}>
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              className={`settings-nav-item ${section === s.id ? "active" : ""}`}
              aria-current={section === s.id ? "page" : undefined}
              onClick={() => setSection(s.id)}
            >
              <span className="settings-nav-icon" aria-hidden="true">
                {s.icon}
              </span>
              {t(s.labelKey)}
            </button>
          ))}
        </nav>

        <section className="settings-content" key={section}>
          {section === "profile" && <ProfileSection />}
          {section === "documents" && <DocumentsSection />}
          {section === "interface" && <InterfaceSection />}
          {section === "agreement" && <AgreementSection />}
        </section>
      </div>
    </div>
  );
}

function ProfileSection() {
  const { t } = useT();
  const { profile } = useSettings();

  return (
    <div className="settings-page">
      <h2>{t("profile_title")}</h2>
      <p className="settings-desc">{t("profile_desc")}</p>

      <div className="field-grid">
        <label className="field">
          <span>{t("field_first")}</span>
          <input
            value={profile.firstName}
            maxLength={64}
            onChange={(e) => updateSection("profile", { firstName: e.target.value })}
          />
        </label>
        <label className="field">
          <span>{t("field_last")}</span>
          <input
            value={profile.lastName}
            maxLength={64}
            onChange={(e) => updateSection("profile", { lastName: e.target.value })}
          />
        </label>
      </div>
    </div>
  );
}

function DocumentsSection() {
  const { t } = useT();
  const { documents: d } = useSettings();

  return (
    <div className="settings-page">
      <h2>{t("docs_section_title")}</h2>

      <div className="settings-row">
        <div className="settings-row-text">
          <div className="row-title">{t("docs_custom_label")}</div>
          {!d.customEnabled && <div className="row-hint">{t("docs_custom_off_hint")}</div>}
        </div>
        <Toggle
          label={t("docs_custom_label")}
          checked={d.customEnabled}
          onChange={(v) => updateSection("documents", { customEnabled: v })}
        />
      </div>

      <div className={`collapse ${d.customEnabled ? "open" : ""}`} aria-hidden={!d.customEnabled}>
        <div className="collapse-inner">
          <div className="field-grid">
            <label className="field">
              <span>{t("docs_font")}</span>
              <select
                value={d.font}
                onChange={(e) => updateSection("documents", { font: e.target.value })}
              >
                {FONT_OPTIONS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>{t("docs_size")}</span>
              <select
                value={d.fontSize}
                onChange={(e) => updateSection("documents", { fontSize: Number(e.target.value) })}
              >
                {SIZE_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </label>

            <label className="field">
              <span>{t("docs_format")}</span>
              <select
                value={d.exportFormat}
                onChange={(e) =>
                  updateSection("documents", { exportFormat: e.target.value as ExportFormat })
                }
              >
                <option value="vellum">{t("format_vellum")}</option>
                <option value="docx">{t("format_docx")}</option>
              </select>
            </label>
          </div>

          <p className="row-hint keep-hint">{t("docs_keep_hint")}</p>
        </div>
      </div>
    </div>
  );
}

function InterfaceSection() {
  const { t } = useT();
  const current = useSettings().interface.lang;

  const options: { id: Lang; labelKey: Key }[] = [
    { id: "ru", labelKey: "lang_ru" },
    { id: "en", labelKey: "lang_en" },
  ];

  return (
    <div className="settings-page">
      <h2>{t("interface_title")}</h2>
      <p className="settings-desc">{t("interface_desc")}</p>

      <div className="choice-row" role="radiogroup" aria-label={t("interface_title")}>
        {options.map((o) => (
          <button
            key={o.id}
            type="button"
            role="radio"
            aria-checked={current === o.id}
            className={`choice-btn ${current === o.id ? "active" : ""}`}
            onClick={() => updateSection("interface", { lang: o.id })}
          >
            {t(o.labelKey)}
          </button>
        ))}
      </div>
    </div>
  );
}

function AgreementSection() {
  const { t, lang } = useT();
  const text = AGREEMENT[lang];

  return (
    <div className="settings-page">
      <h2>{t("agreement_title")}</h2>
      <article className="agreement">
        {text.paragraphs.map((p, i) => (
          <p key={i}>{p}</p>
        ))}
        <p className="agreement-easter">{text.easter}</p>
      </article>
    </div>
  );
}

interface ToggleProps {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
}

function Toggle({ label, checked, onChange }: ToggleProps): ReactNode {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      className={`toggle ${checked ? "on" : ""}`}
      onClick={() => onChange(!checked)}
    >
      <span className="toggle-knob" />
    </button>
  );
}

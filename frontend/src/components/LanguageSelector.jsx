import { useTranslation } from "react-i18next";
import { useData } from "../hooks/useData";
import { normalizeLanguage } from "../i18n";
import SettingChoices from "./ui/SettingChoices";

const choices = [
  { code: "en", native: "English", prompt: "Can read this? Tap here" },
  { code: "hi-Latn", native: "Hinglish", prompt: "Ye padh sakte hain? Yahan dabayein" },
  { code: "hi", native: "हिन्दी", prompt: "यह पढ़ सकते हैं? यहाँ दबाएँ" },
];

export default function LanguageSelector({ className = "", tone = "bg-tone-primary" }) {
  const { i18n, t } = useTranslation("common");
  const language = normalizeLanguage(useData((state) => state.language));
  const setLanguage = useData((state) => state.setLanguage);

  const choose = (code) => {
    setLanguage(code);
    i18n.changeLanguage(code);
  };

  return <SettingChoices label={t("language.select")} value={language} onChange={choose} className={className} tone={tone}
    options={choices.map(({ code, native, prompt }) => ({ value: code, lang: code, label: native, description: prompt }))} />;
}

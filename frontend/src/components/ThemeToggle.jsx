import { useTranslation } from "react-i18next";
import { useTheme } from "../context/ThemeContext";
import SettingChoices from "./ui/SettingChoices";

const options = [
  { value: "system", label: "themeSystem", description: "themeSystemDescription" },
  { value: "light", label: "themeLight", description: "themeLightDescription" },
  { value: "dark", label: "themeDark", description: "themeDarkDescription" },
];

export default function ThemeToggle({ className = "", tone = "bg-tone-primary" }) {
  const { t } = useTranslation("website");
  const { theme, setTheme } = useTheme();

  return <SettingChoices label={t("settings.theme")} value={theme} onChange={setTheme} className={className} tone={tone}
    options={options.map(option => ({ ...option, label: t(`settings.${option.label}`), description: t(`settings.${option.description}`) }))} />;
}

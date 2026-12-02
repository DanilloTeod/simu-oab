import { useTheme } from '@/features/themes/ThemeContext';
import styles from './Account.module.css';
import { EmailNoticeSettings } from './EmailNoticeSettings';
import { NotificationSettings } from './NotificationSettings';
import { SettingsGroup } from './SettingsGroup';

export default function Preferences() {
    const { theme, available, setTheme, font, fonts, setFont } = useTheme();
    return (
        <>
            <SettingsGroup id="theme-title" title="Tema do site" description="Só muda as cores. Fica salvo neste navegador.">
                <div className={styles.themes} role="radiogroup" aria-labelledby="theme-title">
                    {available.map(item => (
                        <button
                            key={item.id}
                            type="button"
                            role="radio"
                            aria-checked={theme === item.id}
                            className={`${styles.themeOption} ${theme === item.id ? styles.themeActive : ''}`}
                            onClick={() => setTheme(item.id)}
                        >
                            <span
                                className={styles.themeSwatch}
                                style={{ background: `linear-gradient(135deg, ${item.swatch[0]} 50%, ${item.swatch[1]} 50%)` }}
                                aria-hidden="true"
                            />
                            {item.label}
                        </button>
                    ))}
                </div>
            </SettingsGroup>
            <SettingsGroup id="font-title" title="Fonte do texto" description="Vale para o site todo, inclusive o enunciado das questões.">
                <div className={styles.fonts} role="radiogroup" aria-labelledby="font-title">
                    {fonts.map(item => (
                        <button
                            key={item.id}
                            type="button"
                            role="radio"
                            aria-checked={font === item.id}
                            className={`${styles.fontOption} ${font === item.id ? styles.themeActive : ''}`}
                            onClick={() => setFont(item.id)}
                        >
                            <span className={styles.fontSample} style={{ fontFamily: item.sample }} aria-hidden="true">Aa</span>
                            <span style={{ fontFamily: item.sample }}>{item.label}</span>
                        </button>
                    ))}
                </div>
            </SettingsGroup>
            <SettingsGroup id="notifications-title" title="Notificações" description="Avisos no canto da tela. Fica salvo neste navegador.">
                <NotificationSettings />
            </SettingsGroup>
            <SettingsGroup id="email-notices-title" title="Emails" description="Fica salvo na sua conta.">
                <EmailNoticeSettings />
            </SettingsGroup>
        </>
    );
}

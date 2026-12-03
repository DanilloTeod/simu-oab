// Ícones de traço em SVG inline (sem biblioteca), herdam a cor do texto.
const PATHS = {
    home: <path d="M4 11l8-6 8 6v8H4z" strokeLinejoin="round" />,
    exam: <><rect x="5" y="4" width="14" height="16" rx="2" /><path d="M9 9h6M9 13h6M9 17h3" /></>,
    review: <path d="M4 12a8 8 0 1 0 2.4-5.7M4 4v4h4" />,
    stats: <path d="M5 19V11M12 19V5M19 19v-6" strokeLinecap="round" />,
    history: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4l3 2" /></>,
    admin: <><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" strokeLinejoin="round" /><path d="M9 12l2 2 4-4" /></>,
    account: <><circle cx="12" cy="9" r="4" /><path d="M4 20c1.5-3.5 4.5-5 8-5s6.5 1.5 8 5" /></>,
    moon: <path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z" />,
    bookmark: <path d="M6 4h12v16l-6-4-6 4z" strokeLinejoin="round" />,
    'chevron-left': <path d="M15 5l-7 7 7 7" />,
    'chevron-right': <path d="M9 5l7 7-7 7" />,
    'chevron-down': <path d="M5 9l7 7 7-7" />,
    check: <path d="M5 12l5 5 9-10" />,
    x: <path d="M6 6l12 12M18 6L6 18" />,
    focus: <><path d="M4 9V5h4M16 5h4v4M20 15v4h-4M8 19H4v-4" /><circle cx="12" cy="12" r="2.5" /></>,
    grid: <><rect x="4" y="4" width="6" height="6" rx="1" /><rect x="14" y="4" width="6" height="6" rx="1" /><rect x="4" y="14" width="6" height="6" rx="1" /><rect x="14" y="14" width="6" height="6" rx="1" /></>,
    logout: <path d="M14 4h5v16h-5M10 8l-4 4 4 4M6 12h10" />,
    github: <path d="M9 19c-4 1.5-4-2-6-2.5m12 5v-3.5c0-1 .1-1.4-.5-2 2.8-.3 5.5-1.4 5.5-6a4.6 4.6 0 0 0-1.3-3.2 4.2 4.2 0 0 0-.1-3.2s-1-.3-3.4 1.3a11.6 11.6 0 0 0-6 0C6.8 2.3 5.8 2.6 5.8 2.6a4.2 4.2 0 0 0-.1 3.2A4.6 4.6 0 0 0 4.4 9c0 4.6 2.7 5.7 5.5 6-.6.6-.6 1.2-.5 2v3.5" strokeLinejoin="round" />,
    clock: <><circle cx="12" cy="12" r="8" /><path d="M12 8v4l2.5 1.5" /></>,
    menu: <path d="M4 7h16M4 12h16M4 17h16" />,
    sliders: <><path d="M4 7h10M18 7h2M4 17h4M12 17h8" strokeLinecap="round" /><circle cx="16" cy="7" r="2" /><circle cx="10" cy="17" r="2" /></>,
    lock: <><rect x="5" y="11" width="14" height="9" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
    flag: <path d="M6 21V4M6 4h11l-2 4 2 4H6" strokeLinejoin="round" />,
    users: <><circle cx="9" cy="9" r="3.5" /><path d="M2.5 19c1.2-3 3.6-4.5 6.5-4.5s5.3 1.5 6.5 4.5M15.5 5.7a3.5 3.5 0 0 1 0 6.6M17.5 14.8c1.8.6 3.2 2 4 4.2" strokeLinecap="round" /></>,
    'user-plus': <><circle cx="10" cy="9" r="4" /><path d="M3 20c1.4-3.5 4-5 7-5s5.6 1.5 7 5M19 7v6M16 10h6" strokeLinecap="round" /></>,
    trash: <path d="M4 7h16M10 7V4h4v3M6 7l1 13h10l1-13M10 11v5M14 11v5" strokeLinejoin="round" strokeLinecap="round" />,
    search: <><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" strokeLinecap="round" /></>,
    help: <><circle cx="12" cy="12" r="8" /><path d="M9.6 9.5a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.4M12 16.6v.2" strokeLinecap="round" /></>,
    copy: <><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3" /></>,
    mail: <><rect x="3.5" y="5.5" width="17" height="13" rx="2" /><path d="M4.5 7.5l7.5 5.5 7.5-5.5" strokeLinejoin="round" /></>,
    pencil: <path d="M4 20h4L19.5 8.5a2.1 2.1 0 0 0-3-3L5 17zM14.5 7.5l3 3" strokeLinejoin="round" strokeLinecap="round" />,
    flask: <path d="M9.5 3.5h5M10.5 3.5v6L5.2 18a2 2 0 0 0 1.7 3h10.2a2 2 0 0 0 1.7-3l-5.3-8.5v-6M7.6 14.5h8.8" strokeLinejoin="round" strokeLinecap="round" />,
    send: <path d="M20.5 3.5L10 14M20.5 3.5l-6.5 17-4-6.5-6.5-4z" strokeLinejoin="round" strokeLinecap="round" />,
    share: <><circle cx="17.5" cy="5.5" r="2.5" /><circle cx="6.5" cy="12" r="2.5" /><circle cx="17.5" cy="18.5" r="2.5" /><path d="M8.7 10.7l6.6-3.9M8.7 13.3l6.6 3.9" /></>,
    download: <path d="M12 4v11M7.5 10.5L12 15l4.5-4.5M5 19.5h14" strokeLinecap="round" strokeLinejoin="round" />,
    sparkle: <path d="M12 3.5l1.9 5.1 5.1 1.9-5.1 1.9-1.9 5.1-1.9-5.1-5.1-1.9 5.1-1.9zM18.5 15.5l.8 2 2 .7-2 .8-.8 2-.7-2-2-.8 2-.7z" strokeLinejoin="round" />,
    bolt: <path d="M13 3L5 13.5h6L10 21l8-10.5h-6z" strokeLinejoin="round" />,
    heart: <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" strokeLinejoin="round" />,
    linkedin: <><rect x="3.5" y="3.5" width="17" height="17" rx="3" /><path d="M8 10.5V16M8 7.8v.2M11.5 16v-5.5M11.5 13c0-1.5 1-2.6 2.4-2.6S16 11.3 16 13v3" strokeLinecap="round" /></>,
} as const;

export type IconName = keyof typeof PATHS;

export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
    return (
        <svg
            className={className}
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={1.7}
            aria-hidden="true"
            focusable="false"
        >
            {PATHS[name]}
        </svg>
    );
}

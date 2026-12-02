// Ajustes de "cara de app" no celular que o CSS sozinho não resolve.
//
// 1) --browser-bottom: em alguns navegadores do iPhone (Firefox, Safari em certas
//    versões) a barra do navegador aparece por cima do fim da página sem avisar o
//    CSS. A visualViewport mostra quanto da tela ficou de fato visível; a diferença
//    vira uma variável CSS que sobe a barra de navegação inferior.
// 2) <meta name="theme-color">: a barra do navegador/status acompanha o tema escolhido.

const MAX_TOOLBAR = 120; // mais que isso é o teclado aberto ou zoom: aí não mexe.

export function browserBottomInset(innerHeight: number, viewport: { height: number; offsetTop: number; scale: number }): number {
    if (Math.abs(viewport.scale - 1) > 0.01) return 0;
    const covered = Math.round(innerHeight - viewport.height - viewport.offsetTop);
    return covered > 0 && covered <= MAX_TOOLBAR ? covered : 0;
}

export function watchBrowserBottomInset(): () => void {
    const viewport = window.visualViewport;
    if (!viewport) return () => {};
    const root = document.documentElement;
    let frame = 0;
    const update = () => {
        cancelAnimationFrame(frame);
        frame = requestAnimationFrame(() => {
            const inset = browserBottomInset(window.innerHeight, viewport);
            root.style.setProperty('--browser-bottom', `${inset}px`);
        });
    };
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
        cancelAnimationFrame(frame);
        viewport.removeEventListener('resize', update);
        viewport.removeEventListener('scroll', update);
    };
}

/** Pinta a barra do navegador com a cor do topo do tema atual. */
export function syncThemeColor(): void {
    const color = getComputedStyle(document.documentElement).getPropertyValue('--theme-nav-bg').trim();
    if (!color) return;
    let meta = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
    if (!meta) {
        meta = document.createElement('meta');
        meta.name = 'theme-color';
        document.head.appendChild(meta);
    }
    meta.content = color;
}

/** Aberto pelo ícone da tela de início (app instalado), e não pelo navegador. */
export function isStandalone(): boolean {
    return window.matchMedia?.('(display-mode: standalone)').matches
        || (navigator as Navigator & { standalone?: boolean }).standalone === true;
}

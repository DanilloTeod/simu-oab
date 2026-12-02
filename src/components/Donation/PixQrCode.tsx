import qrcode from 'qrcode-generator';
import { useMemo } from 'react';

/**
 * Desenha o QR code do Pix como um único <path> em SVG.
 * Os quadrados são montados aqui a partir da matriz (sem innerHTML).
 */
export function PixQrCode({ payload, size = 200, label }: { payload: string; size?: number; label: string }) {
    const { path, count } = useMemo(() => {
        const qr = qrcode(0, 'M');
        qr.addData(payload, 'Byte');
        qr.make();
        const total = qr.getModuleCount();
        let d = '';
        for (let row = 0; row < total; row += 1) {
            for (let col = 0; col < total; col += 1) {
                if (qr.isDark(row, col)) d += `M${col} ${row}h1v1h-1z`;
            }
        }
        return { path: d, count: total };
    }, [payload]);

    // Margem de 4 módulos (exigida pelo padrão) e fundo branco em qualquer tema, para a câmera ler.
    const view = count + 8;
    return (
        <svg
            role="img"
            aria-label={label}
            width={size}
            height={size}
            viewBox={`-4 -4 ${view} ${view}`}
            shapeRendering="crispEdges"
        >
            <rect x={-4} y={-4} width={view} height={view} fill="#fff" />
            <path d={path} fill="#000" />
        </svg>
    );
}

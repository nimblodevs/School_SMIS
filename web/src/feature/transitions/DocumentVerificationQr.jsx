import { useMemo } from "react";
import { Link, useInRouterContext } from "react-router-dom";
import { QrCode, ShieldCheck } from "lucide-react";
import QRCode from "qrcode";

function buildQrSvgPath(value) {
  if (!value) return null;
  try {
    const qr = QRCode.create(String(value), { errorCorrectionLevel: "M" });
    const size = qr.modules.size;
    const data = qr.modules.data;
    const margin = 2;
    let d = "";
    for (let row = 0; row < size; row += 1) {
      for (let col = 0; col < size; col += 1) {
        if (data[row * size + col]) {
          d += `M${col + margin},${row + margin}h1v1h-1z`;
        }
      }
    }
    return {
      viewBoxSize: size + margin * 2,
      path: d,
    };
  } catch {
    return null;
  }
}

export function DocumentQrSvg({
  value,
  size = 76,
  label = "Document verification QR code",
  className = "",
}) {
  const matrix = useMemo(() => buildQrSvgPath(value), [value]);
  if (!matrix) return null;

  return (
    <svg
      role="img"
      aria-label={label}
      width={size}
      height={size}
      viewBox={`0 0 ${matrix.viewBoxSize} ${matrix.viewBoxSize}`}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect
        width={matrix.viewBoxSize}
        height={matrix.viewBoxSize}
        fill="#FFFFFF"
      />
      <path d={matrix.path} fill="#146343" />
    </svg>
  );
}

export function DocumentVerificationQr({
  blankMode = false,
  referenceNo = "",
  verificationCode = "",
  verificationUrl = "",
  verificationPath = "",
  compact = false,
}) {
  const inRouter = useInRouterContext();
  const isPopulated = Boolean(!blankMode && verificationUrl && verificationCode);

  if (!isPopulated) {
    return (
      <div
        data-testid="document-qr-placeholder"
        className="mt-5 flex items-center justify-between gap-4 border border-dashed border-stone-300 bg-white/60 px-3.5 py-2.5 text-left"
      >
        <div className="min-w-0">
          <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#57534E]">
            <ShieldCheck aria-hidden="true" className="size-3.5 text-[#146343]" />
            Authenticity Verification QR
          </p>
          <p className="mt-0.5 text-[11px] text-[#57534E]">
            Unique QR verification link &amp; SMIS security code generated automatically upon official issuance.
          </p>
        </div>
        <div className="flex size-16 shrink-0 flex-col items-center justify-center border border-dashed border-stone-400 bg-white text-center text-[#78716C]">
          <QrCode aria-hidden="true" className="size-5 opacity-70" />
          <span className="mt-0.5 text-[8px] font-semibold uppercase tracking-wider">
            QR Seal
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      data-testid="document-qr-block"
      className="mt-5 flex flex-col gap-3 border border-stone-300 bg-white/85 px-3.5 py-2.5 text-left sm:flex-row sm:items-center sm:justify-between"
    >
      <div className="min-w-0 space-y-1">
        <p className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-[#146343]">
          <ShieldCheck aria-hidden="true" className="size-3.5" />
          Digital Authenticity Verification
        </p>
        <p className="text-[11px] text-[#292524]">
          Verification Code:{" "}
          <strong className="font-mono font-bold text-[#1C1917] tabular-nums">
            {verificationCode}
          </strong>
        </p>
        <p className="text-[10px] text-[#57534E]">
          Scan QR code or{" "}
          {verificationPath ? (
            inRouter ? (
              <Link
                to={verificationPath}
                title={verificationUrl}
                className="font-medium text-[#146343] underline decoration-[#146343]/40 underline-offset-2 hover:text-[#0E4A32] print:no-underline"
              >
                Verify online
              </Link>
            ) : (
              <a
                href={verificationPath}
                title={verificationUrl}
                className="font-medium text-[#146343] underline decoration-[#146343]/40 underline-offset-2 hover:text-[#0E4A32] print:no-underline"
              >
                Verify online
              </a>
            )
          ) : (
            <span>{verificationUrl}</span>
          )}{" "}
          at <span className="font-mono">/verify-document</span>
        </p>
      </div>

      <div className="shrink-0 self-start border border-stone-300 bg-white p-1 sm:self-center">
        <DocumentQrSvg
          value={verificationUrl}
          size={compact ? 64 : 74}
          label={`Verification QR code for ${referenceNo || verificationCode}`}
        />
      </div>
    </div>
  );
}

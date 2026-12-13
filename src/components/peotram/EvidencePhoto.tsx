import { useEffect, useState } from "react";
import { signedEvidenceUrl } from "@/lib/storage/private-evidence";

interface EvidencePhotoProps {
  stored: string;
  index: number;
}

/** Thumbnail for private evidence: resolves a short-lived signed URL before rendering. */
export function EvidencePhoto({ stored, index }: EvidencePhotoProps): JSX.Element {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    signedEvidenceUrl(stored).then((signed) => {
      if (!active) return;
      setUrl(signed);
      setFailed(signed === null);
    });
    return () => {
      active = false;
    };
  }, [stored]);

  if (failed) {
    return (
      <span className="w-16 h-16 flex items-center justify-center rounded border text-[10px] text-muted-foreground text-center p-1">
        Foto indisponível
      </span>
    );
  }
  if (!url) return <span className="w-16 h-16 rounded border bg-muted animate-pulse" aria-label="Carregando foto" />;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer">
      <img src={url} alt={`Evidência ${index + 1}`} className="w-16 h-16 object-cover rounded border hover:opacity-80 transition-opacity" />
    </a>
  );
}

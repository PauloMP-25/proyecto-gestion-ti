/**
 * Convierte enlaces públicos de YouTube, Vimeo o Google Drive en URLs de
 * inserción (embed) seguras. Devuelve null si la URL no corresponde a un
 * proveedor HTTPS autorizado.
 */
export function convertirAUrlEmbedSeguro(url: string | null | undefined): string | null {
  if (!url || !url.trim()) {
    return null;
  }
  let parsed: URL;
  try {
    parsed = new URL(url.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== 'https:') {
    return null;
  }

  const host = parsed.hostname.toLowerCase();

  // YouTube (youtube.com/watch?v=..., youtu.be/..., youtube.com/shorts/..., youtube.com/embed/...)
  if (host === 'youtube.com' || host === 'www.youtube.com' || host === 'm.youtube.com') {
    const v = parsed.searchParams.get('v');
    if (v && /^[A-Za-z0-9_-]{6,20}$/.test(v)) {
      return `https://www.youtube-nocookie.com/embed/${v}`;
    }
    const shortsMatch = parsed.pathname.match(/^\/(?:shorts|embed)\/([A-Za-z0-9_-]{6,20})/);
    if (shortsMatch) {
      return `https://www.youtube-nocookie.com/embed/${shortsMatch[1]}`;
    }
    return null;
  }
  if (host === 'youtu.be') {
    const id = parsed.pathname.replace(/^\//, '').split('/')[0];
    if (id && /^[A-Za-z0-9_-]{6,20}$/.test(id)) {
      return `https://www.youtube-nocookie.com/embed/${id}`;
    }
    return null;
  }

  // Vimeo (vimeo.com/12345678 o player.vimeo.com/video/12345678)
  if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
    const match = parsed.pathname.match(/\/(?:video\/)?(\d{5,15})/);
    if (match) {
      return `https://player.vimeo.com/video/${match[1]}`;
    }
    return null;
  }

  // Google Drive (drive.google.com/file/d/<ID>/view)
  if (host === 'drive.google.com') {
    const match = parsed.pathname.match(/\/file\/d\/([A-Za-z0-9_-]{10,80})/);
    if (match) {
      return `https://drive.google.com/file/d/${match[1]}/preview`;
    }
    return null;
  }

  return null;
}

export function formatearTamanoArchivo(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) {
    return '0 B';
  }
  if (bytes < 1024) {
    return `${bytes} B`;
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`;
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

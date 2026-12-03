import { convertirAUrlEmbedSeguro, formatearTamanoArchivo } from './video-embed.util';

describe('video-embed.util', () => {
  it('convierte enlaces de YouTube, Vimeo y Google Drive a URLs embed seguras', () => {
    expect(convertirAUrlEmbedSeguro('https://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );
    expect(convertirAUrlEmbedSeguro('https://youtu.be/dQw4w9WgXcQ')).toBe(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    );
    expect(convertirAUrlEmbedSeguro('https://vimeo.com/123456789')).toBe(
      'https://player.vimeo.com/video/123456789',
    );
    expect(
      convertirAUrlEmbedSeguro('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/view'),
    ).toBe('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrSt/preview');
  });

  it('rechaza URLs inseguras o de dominios no autorizados', () => {
    expect(convertirAUrlEmbedSeguro('javascript:alert(1)')).toBeNull();
    expect(convertirAUrlEmbedSeguro('http://www.youtube.com/watch?v=dQw4w9WgXcQ')).toBeNull();
    expect(convertirAUrlEmbedSeguro('https://malicioso.example.com/video.mp4')).toBeNull();
    expect(convertirAUrlEmbedSeguro('')).toBeNull();
  });

  it('formatea tamaños de archivo de manera legible', () => {
    expect(formatearTamanoArchivo(512)).toBe('512 B');
    expect(formatearTamanoArchivo(2048)).toBe('2.0 KB');
    expect(formatearTamanoArchivo(3 * 1024 * 1024)).toBe('3.00 MB');
  });
});

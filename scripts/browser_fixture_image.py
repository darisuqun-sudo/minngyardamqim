"""Generate and inspect only bounded, synthetic PNGs for browser fixtures.

No additional image-processing dependency: Python's standard library writes
the exact solid-colour test inputs and isolated Chromium decodes downloads.
"""
import struct
import zlib
from pathlib import Path

PNG_SIGNATURE = b'\x89PNG\r\n\x1a\n'


def _chunk(kind, data):
    return (struct.pack('>I', len(data)) + kind + data
            + struct.pack('>I', zlib.crc32(kind + data) & 0xffffffff))


def solid_png(width, height, color):
    if not (1 <= width <= 1024 and 1 <= height <= 1024):
        raise ValueError('Fixture dimensions out of bounds')
    if len(color) not in (3, 4) or any(not isinstance(x, int) or not 0 <= x <= 255 for x in color):
        raise ValueError('Invalid fixture pixel')
    color_type = 2 if len(color) == 3 else 6
    header = struct.pack('>IIBBBBB', width, height, 8, color_type, 0, 0, 0)
    scanline = b'\x00' + bytes(color) * width
    return (PNG_SIGNATURE + _chunk(b'IHDR', header)
            + _chunk(b'IDAT', zlib.compress(scanline * height))
            + _chunk(b'IEND', b''))


def inspect_download_png(page, path, expected_size):
    """Validate real downloaded bytes and decode using the test browser."""
    path = Path(path)
    if not 33 <= path.stat().st_size <= 8 * 1024 * 1024:
        raise ValueError('Invalid fixture download size')
    data = path.read_bytes()
    if data[:16] != PNG_SIGNATURE + b'\x00\x00\x00\rIHDR':
        raise AssertionError('Downloaded image is not a PNG')
    width, height, depth, kind, compression, filters, interlace = struct.unpack('>IIBBBBB', data[16:29])
    assert (width, height) == tuple(expected_size), (width, height, expected_size)
    assert 0 < width <= 4096 and 0 < height <= 4096
    assert depth == 8 and kind in (2, 6) and compression == filters == 0 and interlace in (0, 1)
    assert struct.unpack('>I', data[29:33])[0] == zlib.crc32(data[12:29]) & 0xffffffff
    decoded = page.evaluate("""async bytes => {
        const bitmap = await createImageBitmap(new Blob([new Uint8Array(bytes)], { type: 'image/png' }));
        try {
            const canvas = document.createElement('canvas');
            canvas.width = bitmap.width;
            canvas.height = bitmap.height;
            const context = canvas.getContext('2d');
            context.drawImage(bitmap, 0, 0);
            return { width: bitmap.width, height: bitmap.height, pixel: Array.from(context.getImageData(0, 0, 1, 1).data) };
        } finally { bitmap.close(); }
    }""", list(data))
    assert (decoded['width'], decoded['height']) == (width, height)
    return {'size': (width, height), 'color_type': kind, 'pixel': decoded['pixel']}

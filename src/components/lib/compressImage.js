const MAX_DIMENSION = 1600; // longest side, px
const QUALITY = 0.8; // JPEG quality
const COMPRESSIBLE = ["image/jpeg", "image/png", "image/webp"]; // skip GIF (animation) / HEIC

// Shrinks a photo in the browser before upload. Non-photos, and photos the browser
// can't decode, are returned unchanged — the server-side size cap still applies.
export async function compressImage(file) {
  if (!COMPRESSIBLE.includes(file.type)) return file;

  try {
    // imageOrientation keeps phone photos the right way up
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
    const width = Math.round(bitmap.width * scale);
    const height = Math.round(bitmap.height * scale);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff"; // transparent PNG → white, not black
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    bitmap.close();

    const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
    if (!blob || blob.size >= file.size) return file; // compression didn't help → keep original

    const name = file.name.replace(/\.[^.]+$/, "") + ".jpg";
    return new File([blob], name, { type: "image/jpeg", lastModified: Date.now() });
  } catch {
    return file; // browser can't decode it (e.g. HEIC on Chrome) → upload as-is
  }
}

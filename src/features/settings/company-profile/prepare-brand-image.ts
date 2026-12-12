/** Longest side, in pixels, an uploaded branding image is scaled down to. */
const MAX_DIMENSION = 800;
/** Must stay under the 1,400,000-character limit in company_branding_images_check. */
const MAX_DATA_URL_LENGTH = 1_300_000;

function loadImage(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("That file could not be read as an image."));
    };
    img.src = url;
  });
}

/**
 * Turns an uploaded image into a PNG or JPEG data URL, scaled down so it is
 * small enough to store and embed in PDFs. JPEGs stay JPEG; everything else
 * becomes PNG so transparent signatures and stamps keep their transparency.
 */
export async function prepareBrandImage(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Please choose an image file (PNG or JPG).");
  }

  const img = await loadImage(file);
  const mime = file.type === "image/jpeg" ? "image/jpeg" : "image/png";

  for (let max = MAX_DIMENSION; max >= 200; max = Math.round(max * 0.75)) {
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const width = Math.max(1, Math.round(img.naturalWidth * scale));
    const height = Math.max(1, Math.round(img.naturalHeight * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Your browser could not process the image.");

    if (mime === "image/jpeg") {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);

    const dataUrl = canvas.toDataURL(mime, 0.9);
    if (dataUrl.length <= MAX_DATA_URL_LENGTH) return dataUrl;
  }

  throw new Error("That image is too large. Please use a smaller image.");
}

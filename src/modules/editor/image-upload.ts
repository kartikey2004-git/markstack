export interface UploadedImage {
  url: string;
  alt: string;
  name: string;
}

export const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
export const ALLOWED_IMAGE_TYPES = ["image/png", "image/jpeg", "image/gif", "image/webp"];

export class ImageValidationError extends Error {}

export function validateImageFile(file: { type: string; size: number }): void {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    throw new ImageValidationError("Use a PNG, JPEG, GIF or WebP image.");
  }
  if (file.size > MAX_IMAGE_BYTES) {
    throw new ImageValidationError(
      `Image is too large (max ${MAX_IMAGE_BYTES / 1024 / 1024} MB). Resize or compress it first.`,
    );
  }
}

export async function uploadImage(file: File): Promise<UploadedImage> {
  validateImageFile(file);
  return new Promise((resolve) => {
    setTimeout(() => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const url = e.target?.result as string;
        resolve({
          url,
          alt: file.name,
          name: file.name,
        });
      };
      reader.readAsDataURL(file);
    }, 500);
  });
}

export function createImageMarkdown(image: UploadedImage): string {
  return `![${image.alt}](${image.url})`;
}

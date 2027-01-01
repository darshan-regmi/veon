// The paths the admin pages write. "?", "#" and "%" would change the storage URL.
const NAME = String.raw`[^/\\?#%\x00-\x1f]+`;
const IMAGE = String.raw`${NAME}\.(?:png|jpe?g|gif|webp|avif|svg|bmp|ico|heic)`;
const UPLOAD_PATH = new RegExp(
  String.raw`^(?:apps/[\w-]+/(?:icon_|screenshots/\d+_)${IMAGE}|books/[\w-]+/(?:cover_${IMAGE}|pdf_${NAME}\.pdf))$`,
  "i"
);

export function isAllowedUploadPath(path: unknown): path is string {
  return typeof path === "string" && path.length <= 512 && UPLOAD_PATH.test(path);
}

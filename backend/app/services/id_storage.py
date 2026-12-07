import io
import uuid
from pathlib import Path

from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

from app.core.config import settings

ALLOWED_FORMATS = {"JPEG", "PNG", "WEBP"}

# A tiny file can claim to be a 50,000 x 50,000 image and eat all RAM when opened
# (a "decompression bomb"). 25 MP is plenty for a phone photo of an ID card.
MAX_PIXELS = 25_000_000
Image.MAX_IMAGE_PIXELS = MAX_PIXELS   # Pillow only *errors* above 2x this, so we also check below


def _upload_dir() -> Path:
    path = Path(settings.UPLOAD_DIR).resolve()
    path.mkdir(parents=True, exist_ok=True)
    return path


def read_and_validate_id_image(file: UploadFile) -> Image.Image:
    max_bytes = settings.MAX_UPLOAD_MB * 1024 * 1024

    # read one byte past the limit: if we get it, the file is too big
    data = file.file.read(max_bytes + 1)
    if not data:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The uploaded file is empty")
    if len(data) > max_bytes:
        raise HTTPException(status.HTTP_413_CONTENT_TOO_LARGE,
                            f"Image must be under {settings.MAX_UPLOAD_MB} MB")

    # Check the file's real content, not its name or the Content-Type the client claims.
    try:
        Image.open(io.BytesIO(data)).verify()   # cheap integrity check...
        image = Image.open(io.BytesIO(data))     # ...but verify() makes the object unusable, so reopen
    except (UnidentifiedImageError, OSError, Image.DecompressionBombError):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The file is not a valid image")

    if image.format not in ALLOWED_FORMATS:
        raise HTTPException(status.HTTP_415_UNSUPPORTED_MEDIA_TYPE, "Upload a JPEG, PNG or WEBP image")

    # open() only reads the header, so check the size BEFORE decoding the pixels into memory
    width, height = image.size
    if width * height > MAX_PIXELS:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Image resolution is too large")

    try:
        image.load()
    except (OSError, Image.DecompressionBombError):
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "The file is not a valid image")

    image = ImageOps.exif_transpose(image)   # phone photos are often stored sideways
    return _flatten_to_rgb(image)


def _flatten_to_rgb(image: Image.Image) -> Image.Image:
    """convert("RGB") turns transparent pixels BLACK, so black text on a transparent
    PNG would vanish for OCR. Paste onto white first."""
    if image.mode in ("RGBA", "LA") or (image.mode == "P" and "transparency" in image.info):
        rgba = image.convert("RGBA")
        background = Image.new("RGB", rgba.size, "white")
        background.paste(rgba, mask=rgba.getchannel("A"))
        return background
    return image.convert("RGB")


def save_id_image(image: Image.Image, student_id: int) -> str:
    # Random filename: never use the client's filename (it could be "../../main.py")
    path = _upload_dir() / f"{student_id}_{uuid.uuid4().hex}.png"
    # Re-saving as PNG drops EXIF metadata (GPS location, phone model) and anything hidden in the file
    image.save(path, format="PNG")
    return str(path)


def delete_id_image(path: str | None) -> None:
    if not path:
        return
    file_path = Path(path).resolve()
    # safety: never delete anything outside the upload folder, even if the DB value is wrong
    if file_path.parent == _upload_dir():
        file_path.unlink(missing_ok=True)
import logging

import pytesseract
from PIL import Image, ImageFilter, ImageOps

from app.core.config import settings

logger = logging.getLogger("campus_pantry.ocr")

if settings.TESSERACT_CMD:
    pytesseract.pytesseract.tesseract_cmd = settings.TESSERACT_CMD


def ocr_available() -> bool:
    try:
        pytesseract.get_tesseract_version()
        return True
    except (pytesseract.TesseractNotFoundError, OSError):
        return False


def _preprocess(image: Image.Image) -> Image.Image:
    """Tesseract reads clean, large, high-contrast text best."""
    gray = ImageOps.grayscale(image)
    if gray.width < 1500:   # upscale small phone crops
        ratio = 1500 / gray.width
        gray = gray.resize((1500, int(gray.height * ratio)), Image.LANCZOS)
    gray = ImageOps.autocontrast(gray)       # fixes dim / washed-out photos
    return gray.filter(ImageFilter.SHARPEN)


def extract_text(image: Image.Image) -> str | None:
    """
    Returns the text on the card, or None if OCR is unavailable or failed.
    None is NOT a rejection: the caller sends the student to manual review.
    """
    if not ocr_available():
        logger.warning("Tesseract not installed: ID card sent to manual review")
        return None
    try:
        # psm 6 = "a single block of text", which suits ID cards
        return pytesseract.image_to_string(_preprocess(image), config="--oem 3 --psm 6", timeout=20)
    except (RuntimeError, pytesseract.TesseractError):
        logger.exception("OCR failed")
        return None
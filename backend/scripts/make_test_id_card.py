"""Usage: python scripts/make_test_id_card.py "Test Student" GBU001 [out.png]"""
import sys

from PIL import Image, ImageDraw, ImageFont

name = sys.argv[1] if len(sys.argv) > 1 else "Test Student"
roll = sys.argv[2] if len(sys.argv) > 2 else "GBU001"
out = sys.argv[3] if len(sys.argv) > 3 else "test_id_card.png"

card = Image.new("RGB", (1000, 620), "white")
draw = ImageDraw.Draw(card)
big = ImageFont.truetype("arialbd.ttf", 44)
font = ImageFont.truetype("arial.ttf", 36)

draw.rectangle([0, 0, 1000, 110], fill=(20, 60, 140))
draw.text((40, 30), "GAUTAM BUDDHA UNIVERSITY", font=big, fill="white")
draw.text((40, 170), "STUDENT IDENTITY CARD", font=big, fill="black")
draw.text((40, 270), f"Name: {name}", font=font, fill="black")
draw.text((40, 330), f"Enrollment No: {roll}", font=font, fill="black")
draw.text((40, 390), "Programme: B.Tech CSE", font=font, fill="black")
draw.text((40, 450), "Valid Upto: 31/07/2027", font=font, fill="black")

card.save(out)
print(f"Saved {out}")
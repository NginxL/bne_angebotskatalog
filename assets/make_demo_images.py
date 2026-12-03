"""Draw the demo images in assets/images/ (prototype.md D1).

Generic pictograms and flat scenes, no real logos or photos. Run from the
repository root after changing them: `python assets/make_demo_images.py`
(needs Pillow). `task demo:images` copies them into the upload folder.
"""
from pathlib import Path

from PIL import Image, ImageDraw

OUT = Path(__file__).parent / "images"
SCALE = 2  # drawn larger and scaled down, for smooth edges

GREEN, DARK_GREEN, LIGHT_GREEN = "#2f9e44", "#1b5e20", "#b2f2bb"
SKY, WATER, SUN, SOIL = "#a5d8ff", "#4dabf7", "#fcc419", "#8d6e63"
WHITE, CREAM, INK = "#ffffff", "#fff9db", "#343a40"


def canvas(width, height, background):
    image = Image.new("RGB", (width * SCALE, height * SCALE), background)
    return image, ImageDraw.Draw(image)


def box(*values):
    return [value * SCALE for value in values]


def save(image, name, width, height):
    OUT.mkdir(exist_ok=True)
    image.resize((width, height), Image.LANCZOS).save(OUT / name, optimize=True)


# Logos, 256 x 256: a pictogram on a coloured tile

def logo_leaf():
    image, _ = canvas(256, 256, GREEN)
    leaf = Image.new("RGBA", (256 * SCALE, 256 * SCALE), (0, 0, 0, 0))
    draw = ImageDraw.Draw(leaf)
    draw.ellipse(box(78, 28, 178, 228), fill=WHITE)
    draw.line(box(128, 60, 128, 240), fill=GREEN, width=7 * SCALE)
    leaf = leaf.rotate(-40, resample=Image.BICUBIC)
    image.paste(leaf, (0, 0), leaf)
    save(image, "demo-logo-leaf.png", 256, 256)


def logo_book():
    image, draw = canvas(256, 256, "#1971c2")
    draw.polygon(box(40, 70, 124, 90, 124, 200, 40, 180), fill=WHITE)
    draw.polygon(box(132, 90, 216, 70, 216, 180, 132, 200), fill=WHITE)
    for y in (110, 135, 160):
        draw.line(box(56, y - 6, 110, y + 6), fill="#1971c2", width=4 * SCALE)
        draw.line(box(146, y + 6, 200, y - 6), fill="#1971c2", width=4 * SCALE)
    save(image, "demo-logo-book.png", 256, 256)


def logo_sun_hill():
    image, draw = canvas(256, 256, SKY)
    draw.ellipse(box(120, 40, 200, 120), fill=SUN)
    draw.ellipse(box(-60, 140, 200, 360), fill=GREEN)
    draw.ellipse(box(90, 160, 330, 380), fill=DARK_GREEN)
    save(image, "demo-logo-sun-hill.png", 256, 256)


def logo_tree():
    image, draw = canvas(256, 256, CREAM)
    draw.rectangle(box(116, 150, 140, 220), fill=SOIL)
    draw.ellipse(box(60, 40, 196, 170), fill=GREEN)
    draw.ellipse(box(90, 70, 150, 120), fill=LIGHT_GREEN)
    save(image, "demo-logo-tree.png", 256, 256)


def logo_paw():
    image, draw = canvas(256, 256, "#e8590c")
    draw.ellipse(box(78, 118, 178, 208), fill=WHITE)
    for x, y in ((58, 80), (98, 52), (138, 52), (178, 80)):
        draw.ellipse(box(x - 20, y - 22, x + 20, y + 22), fill=WHITE)
    save(image, "demo-logo-paw.png", 256, 256)


# Offer images, 1200 x 675 (16:9): flat scenes

def offer_forest_path():
    image, draw = canvas(1200, 675, SKY)
    draw.rectangle(box(0, 430, 1200, 675), fill=LIGHT_GREEN)
    draw.polygon(box(520, 675, 680, 675, 620, 430, 580, 430), fill="#d9c2a7")
    for x, height, colour in ((80, 330, DARK_GREEN), (230, 260, GREEN), (380, 300, DARK_GREEN),
                              (820, 290, DARK_GREEN), (960, 340, GREEN), (1110, 280, DARK_GREEN)):
        draw.rectangle(box(x - 12, 430, x + 12, 470), fill=SOIL)
        draw.polygon(box(x - 90, 440, x + 90, 440, x, 440 - height), fill=colour)
    save(image, "demo-offer-forest.png", 1200, 675)


def offer_seedlings():
    image, draw = canvas(1200, 675, CREAM)
    draw.rectangle(box(0, 420, 1200, 675), fill=SOIL)
    for x in range(120, 1200, 160):
        draw.line(box(x, 420, x, 300), fill=GREEN, width=8 * SCALE)
        draw.ellipse(box(x - 70, 270, x, 320), fill=GREEN)
        draw.ellipse(box(x, 250, x + 70, 300), fill=LIGHT_GREEN)
    save(image, "demo-offer-seedlings.png", 1200, 675)


def offer_cinema():
    image, draw = canvas(1200, 675, "#212529")
    draw.rectangle(box(200, 90, 1000, 450), fill=WHITE)
    draw.ellipse(box(520, 180, 680, 340), fill=GREEN)
    draw.polygon(box(570, 215, 570, 305, 645, 260), fill=WHITE)
    for row, y in enumerate((520, 600)):
        for x in range(150 + row * 40, 1100, 110):
            draw.rounded_rectangle(box(x, y, x + 80, y + 55), radius=12 * SCALE, fill="#c92a2a")
    save(image, "demo-offer-cinema.png", 1200, 675)


def offer_exhibition():
    image, draw = canvas(1200, 675, "#f1f3f5")
    draw.rectangle(box(0, 560, 1200, 675), fill="#adb5bd")
    for x, colour in ((130, "#6f4e37"), (500, SUN), (870, GREEN)):
        draw.rectangle(box(x, 150, x + 200, 400), fill=INK)
        draw.rectangle(box(x + 18, 168, x + 182, 382), fill=colour)
    save(image, "demo-offer-exhibition.png", 1200, 675)


def offer_energy():
    image, draw = canvas(1200, 675, SKY)
    draw.ellipse(box(900, 60, 1080, 240), fill=SUN)
    draw.rectangle(box(0, 500, 1200, 675), fill=LIGHT_GREEN)
    for x in (150, 450):
        draw.polygon(box(x, 480, x + 240, 480, x + 200, 360, x + 40, 360), fill="#1864ab")
        draw.rectangle(box(x + 110, 480, x + 130, 520), fill=INK)
    draw.line(box(900, 520, 900, 220), fill=WHITE, width=10 * SCALE)
    for end in ((900, 150), (960, 260), (840, 260)):
        draw.line(box(900, 220, *end), fill=WHITE, width=10 * SCALE)
    save(image, "demo-offer-energy.png", 1200, 675)


def offer_meadow():
    image, draw = canvas(1200, 675, SKY)
    draw.ellipse(box(-200, 380, 1400, 1000), fill=GREEN)
    draw.ellipse(box(120, 90, 260, 230), fill=SUN)
    for x, y, colour in ((250, 520, "#f06595"), (420, 470, WHITE), (640, 540, SUN), (860, 480, "#f06595"),
                         (1010, 560, WHITE), (520, 600, SUN)):
        draw.line(box(x, y, x, y + 50), fill=DARK_GREEN, width=4 * SCALE)
        draw.ellipse(box(x - 18, y - 18, x + 18, y + 18), fill=colour)
    save(image, "demo-offer-meadow.png", 1200, 675)


# Agent photos, 256 x 256: a neutral silhouette

def agent_silhouette(name, background):
    image, draw = canvas(256, 256, background)
    draw.ellipse(box(88, 48, 168, 128), fill=WHITE)
    draw.ellipse(box(48, 140, 208, 300), fill=WHITE)
    save(image, name, 256, 256)


if __name__ == "__main__":
    logo_leaf()
    logo_book()
    logo_sun_hill()
    logo_tree()
    logo_paw()
    offer_forest_path()
    offer_seedlings()
    offer_cinema()
    offer_exhibition()
    offer_energy()
    offer_meadow()
    for number, colour in enumerate(("#5c7cfa", "#20c997", "#f76707", "#be4bdb", "#868e96"), start=1):
        agent_silhouette(f"demo-agent-{number}.png", colour)

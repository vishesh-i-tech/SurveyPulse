import os
from PIL import Image, ImageDraw, ImageFont

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RES_DIR = os.path.join(BASE_DIR, 'android', 'app', 'src', 'main', 'res')
PUBLIC_DIR = os.path.join(BASE_DIR, 'public')
SOURCE_LOGO_PATH = os.path.join(PUBLIC_DIR, 'logo.png')

print(f"Using source logo from: {SOURCE_LOGO_PATH}")
source_im = Image.open(SOURCE_LOGO_PATH).convert('RGBA')

# 1. Update public/logo.png & public/favicon.png
public_logo = source_im.resize((512, 512), Image.Resampling.LANCZOS)
public_logo.save(os.path.join(PUBLIC_DIR, 'logo.png'), 'PNG')
print("Saved public/logo.png (512x512)")

favicon = source_im.resize((64, 64), Image.Resampling.LANCZOS)
favicon.save(os.path.join(PUBLIC_DIR, 'favicon.png'), 'PNG')
print("Saved public/favicon.png (64x64)")

# 2. Android 12+ Splash Icon
splash_icon = source_im.resize((288, 288), Image.Resampling.LANCZOS)
splash_icon_path = os.path.join(RES_DIR, 'drawable', 'splash_icon.png')
splash_icon.save(splash_icon_path, 'PNG')
print(f"Saved {splash_icon_path} (288x288)")

# 3. Adaptive Foreground Icons (108dp canvas with safe zone centered logo)
# Logo occupies ~66% of the 108dp canvas to prevent OEM clipping
DENSITIES_FOREGROUND = {
    'mipmap-mdpi': 108,
    'mipmap-hdpi': 162,
    'mipmap-xhdpi': 216,
    'mipmap-xxhdpi': 324,
    'mipmap-xxxhdpi': 432,
}

for folder, size in DENSITIES_FOREGROUND.items():
    fg = Image.new('RGBA', (size, size), (255, 255, 255, 0))
    logo_size = int(size * 0.65)
    resized_logo = source_im.resize((logo_size, logo_size), Image.Resampling.LANCZOS)
    offset = (size - logo_size) // 2
    fg.paste(resized_logo, (offset, offset), resized_logo)

    out_dir = os.path.join(RES_DIR, folder)
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, 'ic_launcher_foreground.png')
    fg.save(out_path, 'PNG')
    print(f"Saved {out_path} ({size}x{size})")

# 4. Legacy Launcher Icons (Rounded Card / Squircle on white)
# 5. Round Launcher Icons (Circle on white)
DENSITIES_LAUNCHER = {
    'mipmap-mdpi': 48,
    'mipmap-hdpi': 72,
    'mipmap-xhdpi': 96,
    'mipmap-xxhdpi': 144,
    'mipmap-xxxhdpi': 192,
}

for folder, size in DENSITIES_LAUNCHER.items():
    out_dir = os.path.join(RES_DIR, folder)
    os.makedirs(out_dir, exist_ok=True)

    # 4a. Squircle / Rounded rectangle icon (matching Play Store / Website reference)
    icon_sq = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw_sq = ImageDraw.Draw(icon_sq)
    radius = int(size * 0.22)
    # White rounded card background with subtle soft border
    draw_sq.rounded_rectangle([1, 1, size - 2, size - 2], radius=radius, fill=(255, 255, 255, 255), outline=(226, 232, 240, 255), width=1)

    # Inner logo (~72% of card)
    inner_size = int(size * 0.72)
    inner_logo = source_im.resize((inner_size, inner_size), Image.Resampling.LANCZOS)
    offset_inner = (size - inner_size) // 2
    icon_sq.paste(inner_logo, (offset_inner, offset_inner), inner_logo)

    sq_path = os.path.join(out_dir, 'ic_launcher.png')
    icon_sq.save(sq_path, 'PNG')

    # 4b. Round icon (matching circular adaptive icon reference)
    icon_rd = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    draw_rd = ImageDraw.Draw(icon_rd)
    draw_rd.ellipse([1, 1, size - 2, size - 2], fill=(255, 255, 255, 255), outline=(226, 232, 240, 255), width=1)

    inner_size_rd = int(size * 0.68)
    inner_logo_rd = source_im.resize((inner_size_rd, inner_size_rd), Image.Resampling.LANCZOS)
    offset_rd = (size - inner_size_rd) // 2
    icon_rd.paste(inner_logo_rd, (offset_rd, offset_rd), inner_logo_rd)

    rd_path = os.path.join(out_dir, 'ic_launcher_round.png')
    icon_rd.save(rd_path, 'PNG')

    print(f"Saved {sq_path} and {rd_path} ({size}x{size})")

# 6. Splash Screens (Clean white background with centered logo, branding, and progress indicator)
SPLASH_SIZES = {
    'drawable': (480, 320),
    'drawable-port-mdpi': (320, 480),
    'drawable-port-hdpi': (480, 800),
    'drawable-port-xhdpi': (720, 1280),
    'drawable-port-xxhdpi': (960, 1600),
    'drawable-port-xxxhdpi': (1280, 1920),
    'drawable-land-mdpi': (480, 320),
    'drawable-land-hdpi': (800, 480),
    'drawable-land-xhdpi': (1280, 720),
    'drawable-land-xxhdpi': (1600, 960),
    'drawable-land-xxxhdpi': (1920, 1280),
}

def create_splash_screen(width, height):
    im = Image.new('RGBA', (width, height), (255, 255, 255, 255))
    draw = ImageDraw.Draw(im)

    # Scale based on min dimension
    min_dim = min(width, height)
    is_portrait = height >= width

    logo_size = int(min_dim * (0.28 if is_portrait else 0.32))
    logo_size = max(72, min(logo_size, 320))
    resized_logo = source_im.resize((logo_size, logo_size), Image.Resampling.LANCZOS)

    # Center position
    logo_x = (width - logo_size) // 2
    logo_y = (height - logo_size) // 2 - int(logo_size * 0.35)
    im.paste(resized_logo, (logo_x, logo_y), resized_logo)

    # Typography
    font_size_title = max(16, int(logo_size * 0.28))
    font_size_sub = max(10, int(font_size_title * 0.52))

    try:
        font_title = ImageFont.truetype('segoeuib.ttf', font_size_title)
        font_sub = ImageFont.truetype('segoeui.ttf', font_size_sub)
    except:
        font_title = ImageFont.load_default()
        font_sub = ImageFont.load_default()

    text_survey = "Survey"
    text_pulse = "Pulse"
    text_sub = "Smart Survey & Operations"

    # Measure title widths
    bbox_s = draw.textbbox((0, 0), text_survey, font=font_title)
    w_s = bbox_s[2] - bbox_s[0]
    bbox_p = draw.textbbox((0, 0), text_pulse, font=font_title)
    w_p = bbox_p[2] - bbox_p[0]
    w_title = w_s + w_p

    title_x = (width - w_title) // 2
    title_y = logo_y + logo_size + int(logo_size * 0.12)

    # Draw "Survey" in dark navy (#0F172A)
    draw.text((title_x, title_y), text_survey, font=font_title, fill=(15, 23, 42, 255))
    # Draw "Pulse" in electric blue (#2563EB)
    draw.text((title_x + w_s, title_y), text_pulse, font=font_title, fill=(37, 99, 235, 255))

    # Draw subtitle
    bbox_sub = draw.textbbox((0, 0), text_sub, font=font_sub)
    w_sub = bbox_sub[2] - bbox_sub[0]
    sub_x = (width - w_sub) // 2
    sub_y = title_y + (bbox_s[3] - bbox_s[1]) + int(font_size_sub * 0.4)
    draw.text((sub_x, sub_y), text_sub, font=font_sub, fill=(100, 116, 139, 255))

    # Bottom subtle progress indicator (matching design reference)
    bar_width = int(min_dim * 0.26)
    bar_height = max(4, int(min_dim * 0.009))
    bar_x = (width - bar_width) // 2
    bar_y = sub_y + (bbox_sub[3] - bbox_sub[1]) + int(logo_size * 0.35)

    # Track background (light lavender/gray)
    draw.rounded_rectangle(
        [bar_x, bar_y, bar_x + bar_width, bar_y + bar_height],
        radius=bar_height // 2,
        fill=(238, 242, 255, 255)
    )
    # Active indicator (blue gradient representation)
    active_width = int(bar_width * 0.46)
    draw.rounded_rectangle(
        [bar_x, bar_y, bar_x + active_width, bar_y + bar_height],
        radius=bar_height // 2,
        fill=(79, 70, 229, 255)
    )

    return im

for folder, (w, h) in SPLASH_SIZES.items():
    out_dir = os.path.join(RES_DIR, folder)
    os.makedirs(out_dir, exist_ok=True)
    splash_img = create_splash_screen(w, h)
    out_path = os.path.join(out_dir, 'splash.png')
    splash_img.save(out_path, 'PNG')
    print(f"Saved {out_path} ({w}x{h})")

print("All branding assets generated successfully!")

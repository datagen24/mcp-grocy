#!/bin/bash
# Quick script to convert icon.svg to icon.png

set -e

echo "Converting icon.svg to icon.png (256x256)..."

# Check for available tools and use the first one found
if command -v brew &> /dev/null; then
    echo "Homebrew found. Installing librsvg..."
    brew install librsvg
    rsvg-convert -w 256 -h 256 icon.svg -o icon.png
    echo "✅ Icon converted successfully!"
elif command -v convert &> /dev/null; then
    echo "ImageMagick found. Converting..."
    convert -background none -resize 256x256 icon.svg icon.png
    echo "✅ Icon converted successfully!"
elif command -v inkscape &> /dev/null; then
    echo "Inkscape found. Converting..."
    inkscape icon.svg --export-type=png --export-filename=icon.png --export-width=256 --export-height=256
    echo "✅ Icon converted successfully!"
else
    echo "❌ No conversion tool found."
    echo ""
    echo "Please install one of the following:"
    echo "  - librsvg:     brew install librsvg"
    echo "  - ImageMagick: brew install imagemagick"
    echo "  - Inkscape:    brew install --cask inkscape"
    echo ""
    echo "Or use online converter: https://cloudconvert.com/svg-to-png"
    exit 1
fi

# Verify the result
if [ -f "icon.png" ]; then
    echo ""
    echo "File created: icon.png"
    file icon.png
    ls -lh icon.png
else
    echo "❌ Conversion failed - icon.png not created"
    exit 1
fi

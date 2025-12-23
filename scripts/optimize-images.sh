#!/bin/bash
# Image Optimization Script
# Converts PNG persona avatars to optimized WebP format
# Requires: brew install imagemagick

PERSONAS_DIR="public/personas"

echo "🖼️  Starting image optimization..."

for img in "$PERSONAS_DIR"/*.png; do
  if [ -f "$img" ]; then
    name=$(basename "$img" .png)
    output="$PERSONAS_DIR/${name}.webp"
    
    # Get original size
    original_size=$(du -h "$img" | cut -f1)
    
    # Convert to WebP at 200x200, 80% quality
    convert "$img" -resize 200x200 -quality 80 "$output"
    
    # Get new size
    new_size=$(du -h "$output" | cut -f1)
    
    echo "✅ $name.png ($original_size) → $name.webp ($new_size)"
  fi
done

echo ""
echo "🎉 Optimization complete!"
echo "📁 WebP files saved to: $PERSONAS_DIR/"
echo ""
echo "Next steps:"
echo "1. Update personaConfigs.ts to use .webp extensions"
echo "2. Test the app to verify avatars load correctly"
echo "3. Delete original .png files if satisfied"

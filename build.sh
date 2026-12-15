set -eu
mkdir -p dist
cd src
python bundle.py
cp Margin-Rescue-Review.html ../dist/index.html
cat dm-sans-license.txt fraunces-license.txt ocr/LICENSE > ../dist/licences.txt
cp -r ocr ../dist/

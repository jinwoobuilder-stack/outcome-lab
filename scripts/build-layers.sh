#!/bin/bash
# Build Lambda layers for Python dependencies

set -e

echo "Building Lambda layers..."

LAYERS_DIR="lambda/layers"
mkdir -p "$LAYERS_DIR"

# Create Python dependencies layer
echo "Creating Python dependencies layer..."
PYTHON_LAYER_DIR="$LAYERS_DIR/python-deps"
mkdir -p "$PYTHON_LAYER_DIR/python/lib/python3.14/site-packages"

if [ -f "lambda/requirements.txt" ]; then
  pip install -r lambda/requirements.txt -t "$PYTHON_LAYER_DIR/python/lib/python3.14/site-packages/"
  echo "Python layer created successfully"
else
  echo "Warning: lambda/requirements.txt not found"
fi

echo "Layer build complete at $LAYERS_DIR"

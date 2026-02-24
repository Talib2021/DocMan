#!/usr/bin/env python
import sys
import os
import numpy as np
import tensorflow as tf
from PIL import Image
import matplotlib.pyplot as plt

from utils import *
from models.models import *


# ---------------------------
# Validate arguments
# ---------------------------
if len(sys.argv) != 4:
    print("Usage: python enhance.py <task> <input_image> <output_image>")
    sys.exit(1)

task = sys.argv[1]
deg_image_path = sys.argv[2]
save_path = sys.argv[3]

if not os.path.exists(deg_image_path):
    raise FileNotFoundError(f"Input image not found: {deg_image_path}")

# ---------------------------
# Select model + weights
# ---------------------------
if task == 'binarize':
    generator = generator_model(biggest_layer=1024)
    weights_path = "weights/binarization_generator_weights.h5"
elif task == 'deblur':
    generator = generator_model(biggest_layer=1024)
    weights_path = "weights/deblur_weights.h5"
elif task == 'unwatermark':
    generator = generator_model(biggest_layer=512)
    weights_path = "weights/watermark_rem_weights.h5"
else:
    raise ValueError(f"Invalid task: {task}")

if not os.path.exists(weights_path):
    raise FileNotFoundError(f"Weights not found: {weights_path}")

generator.load_weights(weights_path)

# ---------------------------
# GPU setup
# ---------------------------
gpus = tf.config.list_physical_devices('GPU')
if gpus:
    tf.config.experimental.set_memory_growth(gpus[0], True)
    print("TensorFlow using GPU:", gpus[0].name)
else:
    print("WARNING: TensorFlow running on CPU")

# ---------------------------
# Load & preprocess image
# ---------------------------
deg_image = Image.open(deg_image_path).convert('L')
deg_image = deg_image.resize(deg_image.size)
test_image = np.array(deg_image)

h = ((test_image.shape[0] // 256) + 1) * 256
w = ((test_image.shape[1] // 256) + 1) * 256

test_padding = np.ones((h, w))
test_padding[:test_image.shape[0], :test_image.shape[1]] = test_image

test_image_p = split2(test_padding.reshape(1, h, w, 1), 1, h, w)

# ---------------------------
# Run inference
# ---------------------------
predicted_list = []

with tf.device('/GPU:0' if gpus else '/CPU:0'):
    for l in range(test_image_p.shape[0]):
        pred = generator.predict(test_image_p[l].reshape(1, 256, 256, 1), verbose=0)
        predicted_list.append(pred)

predicted_image = np.array(predicted_list)
predicted_image = merge_image2(predicted_image, h, w)
predicted_image = predicted_image[:test_image.shape[0], :test_image.shape[1]]
predicted_image = predicted_image.reshape(predicted_image.shape[0], predicted_image.shape[1])

if task == 'binarize':
    bin_thresh = 0.95
    predicted_image = (predicted_image > bin_thresh).astype(np.uint8) * 255
else:
    predicted_image = np.clip(predicted_image * 255, 0, 255).astype(np.uint8)

# ---------------------------
# Save output
# ---------------------------
save_dir = os.path.dirname(save_path)
if save_dir:
    os.makedirs(save_dir, exist_ok=True)

Image.fromarray(predicted_image).save(save_path)

print("DE-GAN output saved at:", save_path)
